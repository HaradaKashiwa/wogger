import 'package:test/test.dart';
import 'package:wogger/wogger.dart';

void main() {
  test('mockReport captures envelope without network', () async {
    final result = await mockReport(
      Exception('boom'),
      WoggerOptions(
        dsn: 'https://pub@ingest.example.com/acme/web',
        secret: 'secret-key',
        clientId: 'wg_test_client',
        sdk: const SdkInfo(name: 'wogger-dart-test', version: '0.0.0'),
      ),
      const CaptureContext(tags: {'source': 'unit-test'}),
    );

    expect(result.event.message, 'Exception: boom');
    expect(result.transport.calls, hasLength(1));

    final call = result.transport.calls.first;
    expect(call.url, 'https://ingest.example.com/api/acme/web/store/');
    expect(call.headers['X-Wogger-Auth'], 'secret-key');
    expect(call.envelope.body, contains('"message":"Exception: boom"'));

    final parsed = parseEnvelope(call.envelope.body);
    expect(parsed.metadata.clientId, 'wg_test_client');
  });

  test('parseDartStack extracts frames', () {
    const stack = '''
#0      main (file:///tmp/main.dart:42:3)
#1      runApp (file:///tmp/app.dart:10:5)
''';

    final frames = parseDartStack(stack).frames;
    expect(frames, hasLength(2));
    expect(frames.first.function, 'runApp');
    expect(frames.first.filename, 'file:///tmp/app.dart');
    expect(frames.first.lineno, 10);
    expect(frames.last.function, 'main');
    expect(frames.last.filename, 'file:///tmp/main.dart');
    expect(frames.last.lineno, 42);
  });

  test('parseDsn extracts org and app slugs', () {
    final dsn = parseDsn('https://pub@ingest.example.com/acme/web');
    expect(dsn.publicKey, 'pub');
    expect(dsn.host, 'ingest.example.com');
    expect(dsn.orgSlug, 'acme');
    expect(dsn.appSlug, 'web');
    expect(ingestUrl(dsn), 'https://ingest.example.com/api/acme/web/store/');
  });
}
