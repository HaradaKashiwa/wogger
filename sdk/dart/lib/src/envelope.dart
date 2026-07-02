import 'dart:convert';

const envelopeContentType = 'application/x-wogger-envelope';

class SdkInfo {
  const SdkInfo({required this.name, required this.version});

  final String name;
  final String version;

  Map<String, dynamic> toJson() => {'name': name, 'version': version};

  factory SdkInfo.fromJson(Map<String, dynamic> json) => SdkInfo(
        name: json['name'] as String,
        version: json['version'] as String,
      );
}

class EnvelopeMetadata {
  const EnvelopeMetadata({
    required this.eventId,
    required this.sentAt,
    required this.sdk,
    required this.clientId,
  });

  final String eventId;
  final String sentAt;
  final SdkInfo sdk;
  final String clientId;

  Map<String, dynamic> toJson() => {
        'event_id': eventId,
        'sent_at': sentAt,
        'sdk': sdk.toJson(),
        'client_id': clientId,
      };

  factory EnvelopeMetadata.fromJson(Map<String, dynamic> json) =>
      EnvelopeMetadata(
        eventId: json['event_id'] as String,
        sentAt: json['sent_at'] as String,
        sdk: SdkInfo.fromJson(json['sdk'] as Map<String, dynamic>),
        clientId: json['client_id'] as String,
      );
}

class StackFrame {
  const StackFrame({
    this.filename,
    this.function,
    this.lineno,
    this.colno,
    this.inApp = false,
  });

  final String? filename;
  final String? function;
  final int? lineno;
  final int? colno;
  final bool inApp;

  Map<String, dynamic> toJson() => {
        if (filename != null) 'filename': filename,
        if (function != null) 'function': function,
        if (lineno != null) 'lineno': lineno,
        if (colno != null) 'colno': colno,
        if (inApp) 'in_app': inApp,
      };

  factory StackFrame.fromJson(Map<String, dynamic> json) => StackFrame(
        filename: json['filename'] as String?,
        function: json['function'] as String?,
        lineno: json['lineno'] as int?,
        colno: json['colno'] as int?,
        inApp: json['in_app'] as bool? ?? false,
      );
}

class StackTracePayload {
  const StackTracePayload({required this.frames});

  final List<StackFrame> frames;

  Map<String, dynamic> toJson() => {
        'frames': frames.map((frame) => frame.toJson()).toList(),
      };

  factory StackTracePayload.fromJson(Map<String, dynamic> json) =>
      StackTracePayload(
        frames: (json['frames'] as List<dynamic>)
            .map((frame) => StackFrame.fromJson(frame as Map<String, dynamic>))
            .toList(),
      );
}

class ExceptionPayload {
  const ExceptionPayload({this.type, this.value, this.stacktrace});

  final String? type;
  final String? value;
  final StackTracePayload? stacktrace;

  Map<String, dynamic> toJson() => {
        if (type != null) 'type': type,
        if (value != null) 'value': value,
        if (stacktrace != null) 'stacktrace': stacktrace!.toJson(),
      };

  factory ExceptionPayload.fromJson(Map<String, dynamic> json) =>
      ExceptionPayload(
        type: json['type'] as String?,
        value: json['value'] as String?,
        stacktrace: json['stacktrace'] == null
            ? null
            : StackTracePayload.fromJson(
                json['stacktrace'] as Map<String, dynamic>,
              ),
      );
}

class RuntimeContext {
  const RuntimeContext({this.name, this.language, this.version});

  final String? name;
  final String? language;
  final String? version;

  Map<String, dynamic> toJson() => {
        if (name != null) 'name': name,
        if (language != null) 'language': language,
        if (version != null) 'version': version,
      };

  factory RuntimeContext.fromJson(Map<String, dynamic> json) => RuntimeContext(
        name: json['name'] as String?,
        language: json['language'] as String?,
        version: json['version'] as String?,
      );
}

class ClientContext {
  const ClientContext({this.id});

  final String? id;

  Map<String, dynamic> toJson() => {
        if (id != null) 'id': id,
      };

  factory ClientContext.fromJson(Map<String, dynamic> json) => ClientContext(
        id: json['id'] as String?,
      );
}

class EventContexts {
  const EventContexts({this.runtime, this.client});

  final RuntimeContext? runtime;
  final ClientContext? client;

  Map<String, dynamic> toJson() => {
        if (runtime != null) 'runtime': runtime!.toJson(),
        if (client != null) 'client': client!.toJson(),
      };

  factory EventContexts.fromJson(Map<String, dynamic> json) => EventContexts(
        runtime: json['runtime'] == null
            ? null
            : RuntimeContext.fromJson(json['runtime'] as Map<String, dynamic>),
        client: json['client'] == null
            ? null
            : ClientContext.fromJson(json['client'] as Map<String, dynamic>),
      );
}

class ErrorEvent {
  const ErrorEvent({
    required this.eventId,
    required this.timestamp,
    this.clientId,
    this.platform,
    this.environment,
    this.release,
    this.level,
    this.message,
    this.exception,
    this.tags,
    this.contexts,
    this.userId,
    this.sdk,
  });

  final String eventId;
  final String? clientId;
  final String timestamp;
  final String? platform;
  final String? environment;
  final String? release;
  final String? level;
  final String? message;
  final ExceptionPayload? exception;
  final Map<String, String>? tags;
  final EventContexts? contexts;
  final String? userId;
  final SdkInfo? sdk;

  Map<String, dynamic> toJson() => {
        'event_id': eventId,
        if (clientId != null) 'client_id': clientId,
        'timestamp': timestamp,
        if (platform != null) 'platform': platform,
        if (environment != null) 'environment': environment,
        if (release != null) 'release': release,
        if (level != null) 'level': level,
        if (message != null) 'message': message,
        if (exception != null) 'exception': exception!.toJson(),
        if (tags != null) 'tags': tags,
        if (contexts != null) 'contexts': contexts!.toJson(),
        if (userId != null) 'user_id': userId,
        if (sdk != null) 'sdk': sdk!.toJson(),
      };

  factory ErrorEvent.fromJson(Map<String, dynamic> json) => ErrorEvent(
        eventId: json['event_id'] as String,
        clientId: json['client_id'] as String?,
        timestamp: json['timestamp'] as String,
        platform: json['platform'] as String?,
        environment: json['environment'] as String?,
        release: json['release'] as String?,
        level: json['level'] as String?,
        message: json['message'] as String?,
        exception: json['exception'] == null
            ? null
            : ExceptionPayload.fromJson(
                json['exception'] as Map<String, dynamic>,
              ),
        tags: json['tags'] == null
            ? null
            : Map<String, String>.from(json['tags'] as Map),
        contexts: json['contexts'] == null
            ? null
            : EventContexts.fromJson(json['contexts'] as Map<String, dynamic>),
        userId: json['user_id'] as String?,
        sdk: json['sdk'] == null
            ? null
            : SdkInfo.fromJson(json['sdk'] as Map<String, dynamic>),
      );
}

class ParsedEnvelope {
  const ParsedEnvelope({
    required this.metadata,
    required this.event,
    required this.body,
  });

  final EnvelopeMetadata metadata;
  final ErrorEvent event;
  final String body;
}

ParsedEnvelope buildEnvelope(
  ErrorEvent event,
  String clientId,
  SdkInfo sdk, {
  String? eventId,
  String? sentAt,
}) {
  final resolvedEventId = eventId ?? event.eventId;
  final resolvedSentAt = sentAt ?? DateTime.now().toUtc().toIso8601String();

  final metadata = EnvelopeMetadata(
    eventId: resolvedEventId,
    sentAt: resolvedSentAt,
    sdk: sdk,
    clientId: clientId,
  );

  final payload = ErrorEvent(
    eventId: resolvedEventId,
    clientId: event.clientId,
    timestamp: event.timestamp,
    platform: event.platform,
    environment: event.environment,
    release: event.release,
    level: event.level,
    message: event.message,
    exception: event.exception,
    tags: event.tags,
    contexts: event.contexts,
    userId: event.userId,
    sdk: event.sdk,
  );

  final body =
      '${jsonEncode(metadata.toJson())}\n${jsonEncode(payload.toJson())}';

  return ParsedEnvelope(metadata: metadata, event: payload, body: body);
}

ParsedEnvelope parseEnvelope(String body) {
  final newline = body.indexOf('\n');
  if (newline == -1) {
    throw FormatException(
      'invalid envelope: expected metadata and payload separated by newline',
    );
  }

  final metadata = EnvelopeMetadata.fromJson(
    jsonDecode(body.substring(0, newline)) as Map<String, dynamic>,
  );
  final event = ErrorEvent.fromJson(
    jsonDecode(body.substring(newline + 1)) as Map<String, dynamic>,
  );

  return ParsedEnvelope(metadata: metadata, event: event, body: body);
}
