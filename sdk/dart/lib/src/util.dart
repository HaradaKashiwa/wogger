import 'dart:math';

import 'envelope.dart';
import 'runtime_version.dart';
import 'stack.dart';

String timeNowRfc3339() => DateTime.now().toUtc().toIso8601String();

bool shouldSample(double rate) {
  if (rate >= 1) {
    return true;
  }
  return Random().nextDouble() <= rate;
}

String errorType(Object error) => error.runtimeType.toString();

String errorMessage(Object error) {
  if (error is Error) {
    return error.toString();
  }
  return error.toString();
}

StackTracePayload stackFromError(Object error, [StackTrace? stackTrace]) {
  final trace = stackTrace ?? (error is Error ? error.stackTrace : null);
  if (trace == null) {
    return const StackTracePayload(frames: []);
  }
  return parseDartStack(trace.toString());
}

String defaultRuntimeVersion() => runtimeVersion();
