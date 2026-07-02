class ParsedDsn {
  const ParsedDsn({
    required this.publicKey,
    required this.host,
    required this.orgSlug,
    required this.appSlug,
  });

  final String publicKey;
  final String host;
  final String orgSlug;
  final String appSlug;
}

/// Parses `https://{publicKey}@{host}/{org}/{app}`.
ParsedDsn parseDsn(String dsn) {
  final uri = Uri.parse(dsn);
  final publicKey = uri.userInfo.split(':').first;
  if (publicKey.isEmpty) {
    throw FormatException('invalid Wogger DSN: missing public key');
  }

  final segments =
      uri.pathSegments.where((segment) => segment.isNotEmpty).toList();
  if (segments.length < 2) {
    throw FormatException('invalid Wogger DSN path: expected /org/app');
  }

  return ParsedDsn(
    publicKey: publicKey,
    host: uri.host,
    orgSlug: segments[0],
    appSlug: segments[1],
  );
}

String ingestUrl(ParsedDsn dsn) {
  return 'https://${dsn.host}/api/${dsn.orgSlug}/${dsn.appSlug}/store/';
}
