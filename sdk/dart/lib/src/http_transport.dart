import 'package:http/http.dart' as http;

import 'transport.dart';

class HttpTransport implements Transport {
  HttpTransport({http.Client? client}) : _client = client ?? http.Client();

  final http.Client _client;

  @override
  Future<void> send(TransportRequest request) async {
    final response = await _client.post(
      Uri.parse(request.url),
      headers: request.headers,
      body: request.envelope.body,
    );

    if (response.statusCode >= 300) {
      throw HttpException(
        'wogger ingest returned ${response.statusCode}',
        uri: Uri.parse(request.url),
      );
    }
  }
}

class HttpException implements Exception {
  const HttpException(this.message, {this.uri});

  final String message;
  final Uri? uri;

  @override
  String toString() => uri == null ? message : '$message ($uri)';
}
