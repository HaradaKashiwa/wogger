import 'envelope.dart';

class TransportRequest {
  const TransportRequest({
    required this.url,
    required this.headers,
    required this.envelope,
  });

  final String url;
  final Map<String, String> headers;
  final ParsedEnvelope envelope;
}

abstract class Transport {
  Future<void> send(TransportRequest request);
}

class MockTransport implements Transport {
  final calls = <TransportRequest>[];

  @override
  Future<void> send(TransportRequest request) async {
    calls.add(
      TransportRequest(
        url: request.url,
        headers: Map<String, String>.from(request.headers),
        envelope: ParsedEnvelope(
          metadata: request.envelope.metadata,
          event: request.envelope.event,
          body: request.envelope.body,
        ),
      ),
    );
  }

  void clear() => calls.clear();

  ErrorEvent? lastEvent() {
    if (calls.isEmpty) {
      return null;
    }
    return calls.last.envelope.event;
  }
}
