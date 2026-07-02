import 'dart:convert';
import 'dart:io';

import 'package:wogger/wogger.dart';

Future<void> main(List<String> args) async {
  final live = args.contains('--live');
  final count = _parseCount(args);

  final dsn = _envOr('WOGGER_DSN', 'https://demo@localhost/acme-corp/web-checkout');
  final secret = _envOr('WOGGER_SECRET', 'demo-secret');
  final message = _envOr('WOGGER_MESSAGE', 'mock report from wogger-dart');

  final reportError = Exception(message);
  final options = WoggerOptions(
    dsn: dsn,
    secret: secret,
    environment: _envOr('WOGGER_ENV', 'development'),
    release: _envOr('WOGGER_RELEASE', 'mock-report'),
    clientId: 'wg_mock_dart',
  );
  var context = CaptureContext(
    tags: {'source': 'mock-report'},
    stackTrace: StackTrace.current,
  );

  if (live) {
    final client = WoggerClient(options);
    client.setUser(const User(id: 'user_mock', email: 'mock@example.com'));
    context = CaptureContext(
      tags: {...?context.tags, 'mode': 'live'},
      stackTrace: context.stackTrace,
    );

    for (var i = 0; i < count; i++) {
      await client.captureException(
        reportError,
        context: CaptureContext(
          tags: {...?context.tags, 'run': '${i + 1}'},
          stackTrace: context.stackTrace,
        ),
      );
      stdout.writeln('[wogger] live report sent ${i + 1}/$count');
    }

    if (count > 1) {
      stdout.writeln('[wogger] done — expect 1 issue with event_count=$count');
    }
    return;
  }

  final created = createMockClient(options);
  context = CaptureContext(
    tags: {...?context.tags, 'mode': 'mock'},
    stackTrace: context.stackTrace,
  );

  ErrorEvent? lastEvent;
  for (var i = 0; i < count; i++) {
    final event = created.client.buildEvent(
      reportError,
      CaptureContext(
        tags: {...?context.tags, 'run': '${i + 1}'},
        stackTrace: context.stackTrace,
      ),
    );
    await created.client.sendEvent(event);
    lastEvent = event;
  }

  stdout.writeln('[wogger] mock report captured (no network)');
  stdout.writeln(
    const JsonEncoder.withIndent('  ').convert({
      'event_id': lastEvent?.eventId,
      'message': lastEvent?.message,
      'count': created.transport.calls.length,
    }),
  );
  stdout.writeln('\n--- envelope ---\n');
  stdout.writeln(created.transport.calls.last.envelope.body);
}

int _parseCount(List<String> args) {
  final eq = args.where((arg) => arg.startsWith('--count=')).cast<String?>().firstOrNull;
  if (eq != null) {
    return _positiveInt(eq.substring('--count='.length), fallback: 1);
  }

  final index = args.indexOf('--count');
  if (index >= 0 && index + 1 < args.length) {
    return _positiveInt(args[index + 1], fallback: 1);
  }

  return 1;
}

int _positiveInt(String value, {required int fallback}) {
  final parsed = int.tryParse(value);
  if (parsed == null || parsed < 1) {
    return fallback;
  }
  return parsed;
}

String _envOr(String key, String fallback) {
  final value = Platform.environment[key];
  if (value != null && value.isNotEmpty) {
    return value;
  }
  return fallback;
}

extension<T> on Iterable<T> {
  T? get firstOrNull {
    final iterator = this.iterator;
    if (!iterator.moveNext()) {
      return null;
    }
    return iterator.current;
  }
}
