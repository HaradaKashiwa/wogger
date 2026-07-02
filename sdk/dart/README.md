# Wogger Dart SDK

Dart / Flutter client for [Wogger](https://github.com/wogger/wogger) error ingest.

## Install

Add to `pubspec.yaml`:

```yaml
dependencies:
  wogger:
    git:
      url: https://github.com/wogger/wogger
      path: sdk/dart
```

Or from a local checkout:

```yaml
dependencies:
  wogger:
    path: ../wogger/sdk/dart
```

## Usage

```dart
import 'package:wogger/wogger.dart';

final client = WoggerClient(WoggerOptions(
  dsn: 'https://{publicKey}@{host}/{org}/{app}',
  secret: Platform.environment['WOGGER_SECRET']!,
  platform: 'flutter', // optional, defaults to "dart"
));

client.setUser(const User(id: 'user_123'));

try {
  // ...
} catch (error, stackTrace) {
  await client.captureException(
    error,
    context: CaptureContext(
      stackTrace: stackTrace,
      tags: {'route': '/checkout'},
    ),
  );
}
```

## Mock report (no network)

```dart
final result = await mockReport(
  Exception('boom'),
  WoggerOptions(dsn: dsn, secret: secret),
);
print(result.transport.calls.first.envelope.body);
```

Or run the CLI:

```bash
cd sdk/dart
dart pub get

# Mock mode (default)
dart run wogger:mock_report

# Live ingest, 5 identical reports (issue stacking)
WOGGER_DSN=... WOGGER_SECRET=... dart run wogger:mock_report --live --count 5
```

## Tests

```bash
cd sdk/dart
dart pub get
dart test
```
