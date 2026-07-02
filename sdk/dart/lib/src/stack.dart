import 'envelope.dart';

final _dartFrameRe = RegExp(r'^#\d+\s+(.+?)\s+\((.+?):(\d+):(\d+)\)$');

/// Parses Dart / Flutter stack trace text (`StackTrace.toString()`).
StackTracePayload parseDartStack(String stack) {
  final frames = <StackFrame>[];

  for (final rawLine in stack.split('\n')) {
    final line = rawLine.trim();
    if (line.isEmpty || line == '<asynchronous suspension>') {
      continue;
    }

    final match = _dartFrameRe.firstMatch(line);
    if (match == null) {
      continue;
    }

    final filename = match.group(2)!;
    frames.add(
      StackFrame(
        function: match.group(1),
        filename: filename,
        lineno: int.parse(match.group(3)!),
        colno: int.parse(match.group(4)!),
        inApp: !filename.startsWith('dart:'),
      ),
    );
  }

  return StackTracePayload(frames: frames.reversed.toList());
}
