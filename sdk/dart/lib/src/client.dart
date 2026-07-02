import 'dsn.dart';
import 'envelope.dart';
import 'http_transport.dart';
import 'id.dart';
import 'rate_limit.dart';
import 'transport.dart';
import 'util.dart';

class User {
  const User({required this.id, this.email, this.username});

  final String id;
  final String? email;
  final String? username;
}

class WoggerOptions {
  WoggerOptions({
    required this.dsn,
    required this.secret,
    this.environment,
    this.release,
    String? platform,
    String? language,
    String? runtimeVersion,
    double? sampleRate,
    int? rateLimitRpm,
    int? dedupeIntervalMs,
    String? clientId,
    SdkInfo? sdk,
    Transport? transport,
  })  : platform = platform ?? 'dart',
        language = language ?? 'dart',
        runtimeVersion = runtimeVersion ?? defaultRuntimeVersion(),
        sampleRate = sampleRate ?? 1,
        rateLimitRpm = rateLimitRpm,
        dedupeIntervalMs = dedupeIntervalMs,
        clientId = clientId ?? generateClientId(),
        sdk = sdk ?? const SdkInfo(name: 'wogger-dart', version: '0.1.0'),
        transport = transport ?? HttpTransport();

  final String dsn;
  final String secret;
  final String? environment;
  final String? release;
  final String platform;
  final String language;
  final String runtimeVersion;
  final double sampleRate;
  final int? rateLimitRpm;
  final int? dedupeIntervalMs;
  final String clientId;
  final SdkInfo sdk;
  final Transport transport;
}

class CaptureContext {
  const CaptureContext({
    this.tags,
    this.user,
    this.level,
    this.contexts,
    this.stackTrace,
  });

  final Map<String, String>? tags;
  final User? user;
  final String? level;
  final EventContexts? contexts;
  final StackTrace? stackTrace;
}

class WoggerClient {
  WoggerClient._({
    required ParsedDsn dsn,
    required this.secret,
    required this.environment,
    required this.release,
    required this.platform,
    required this.language,
    required this.runtimeVersion,
    required this.sampleRate,
    RateLimiter? rateLimiter,
    DedupeTracker? dedupeTracker,
    required this.sdk,
    required this.transport,
    required this.clientId,
  })  : _dsn = dsn,
        _rateLimiter = rateLimiter,
        _dedupeTracker = dedupeTracker;

  factory WoggerClient(WoggerOptions options) {
    return WoggerClient._(
      dsn: parseDsn(options.dsn),
      secret: options.secret,
      environment: options.environment,
      release: options.release,
      platform: options.platform,
      language: options.language,
      runtimeVersion: options.runtimeVersion,
      sampleRate: options.sampleRate,
      rateLimiter: options.rateLimitRpm != null && options.rateLimitRpm! > 0
          ? RateLimiter(options.rateLimitRpm!)
          : null,
      dedupeTracker: options.dedupeIntervalMs != null && options.dedupeIntervalMs! > 0
          ? DedupeTracker(options.dedupeIntervalMs!)
          : null,
      sdk: options.sdk,
      transport: options.transport,
      clientId: options.clientId,
    );
  }

  final ParsedDsn _dsn;
  final RateLimiter? _rateLimiter;
  final DedupeTracker? _dedupeTracker;
  final String secret;
  final String? environment;
  final String? release;
  final String platform;
  final String language;
  final String runtimeVersion;
  final double sampleRate;
  final SdkInfo sdk;
  final Transport transport;
  final String clientId;

  User? _user;

  void setUser(User? user) => _user = user;

  ErrorEvent buildEvent(Object error, [CaptureContext context = const CaptureContext()]) {
    final level = context.level ?? 'error';
    final user = context.user ?? _user;

    final tags = <String, String>{'wogger.client_id': clientId};
    if (context.tags != null) {
      tags.addAll(context.tags!);
    }

    var contexts = context.contexts ?? const EventContexts();
    contexts = EventContexts(
      runtime: contexts.runtime ??
          RuntimeContext(
            name: platform,
            language: language,
            version: runtimeVersion,
          ),
      client: contexts.client ?? ClientContext(id: clientId),
    );

    return ErrorEvent(
      eventId: newEventId(),
      clientId: clientId,
      timestamp: timeNowRfc3339(),
      platform: platform,
      environment: environment,
      release: release,
      level: level,
      message: errorMessage(error),
      exception: ExceptionPayload(
        type: errorType(error),
        value: errorMessage(error),
        stacktrace: stackFromError(error, context.stackTrace),
      ),
      tags: tags,
      contexts: contexts,
      userId: user?.id,
      sdk: sdk,
    );
  }

  bool _shouldSendEvent(ErrorEvent event) {
    final nowMs = DateTime.now().millisecondsSinceEpoch;
    if (_dedupeTracker != null &&
        !_dedupeTracker!.tryAcquire(eventDedupeKey(event), nowMs)) {
      return false;
    }
    if (_rateLimiter != null && !_rateLimiter!.tryAcquire(nowMs)) {
      return false;
    }
    return true;
  }

  Future<void> captureException(
    Object error, {
    CaptureContext context = const CaptureContext(),
  }) async {
    if (!shouldSample(sampleRate)) {
      return;
    }
    final event = buildEvent(error, context);
    if (!_shouldSendEvent(event)) {
      return;
    }
    await sendEvent(event);
  }

  Future<void> sendEvent(ErrorEvent event) async {
    final envelope = buildEnvelope(event, clientId, sdk);
    await transport.send(
      TransportRequest(
        url: ingestUrl(_dsn),
        headers: {
          'Content-Type': envelopeContentType,
          'X-Wogger-Auth': secret,
        },
        envelope: envelope,
      ),
    );
  }
}

({WoggerClient client, MockTransport transport}) createMockClient(
  WoggerOptions options,
) {
  final transport = MockTransport();
  final client = WoggerClient(
    WoggerOptions(
      dsn: options.dsn,
      secret: options.secret,
      environment: options.environment,
      release: options.release,
      platform: options.platform,
      language: options.language,
      runtimeVersion: options.runtimeVersion,
      sampleRate: options.sampleRate,
      rateLimitRpm: options.rateLimitRpm,
      dedupeIntervalMs: options.dedupeIntervalMs,
      clientId: options.clientId,
      sdk: options.sdk,
      transport: transport,
    ),
  );
  return (client: client, transport: transport);
}

Future<({ErrorEvent event, MockTransport transport})> mockReport(
  Object error,
  WoggerOptions options, [
  CaptureContext context = const CaptureContext(),
]) async {
  final created = createMockClient(options);
  final event = created.client.buildEvent(error, context);
  await created.client.sendEvent(event);
  return (event: event, transport: created.transport);
}
