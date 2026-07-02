import 'envelope.dart';

String eventDedupeKey(ErrorEvent event) {
  final type = event.exception?.type ?? 'Error';
  final message = event.message ?? event.exception?.value ?? '';
  return '$type|${_topFrames(event)}|$message';
}

String _topFrames(ErrorEvent event, [int limit = 3]) {
  final frames = event.exception?.stacktrace?.frames ?? const [];
  return frames
      .skip(frames.length > limit ? frames.length - limit : 0)
      .map((f) => '${f.filename ?? '?'}:${f.lineno ?? 0}:${f.function ?? '?'}')
      .join('|');
}

class RateLimiter {
  RateLimiter(this.maxPerMinute);

  final int maxPerMinute;
  final List<int> _timestamps = [];

  bool tryAcquire([int? nowMs]) {
    final now = nowMs ?? DateTime.now().millisecondsSinceEpoch;
    final windowStart = now - 60000;
    _timestamps.removeWhere((t) => t <= windowStart);
    if (_timestamps.length >= maxPerMinute) {
      return false;
    }
    _timestamps.add(now);
    return true;
  }
}

class DedupeTracker {
  DedupeTracker(this.intervalMs);

  final int intervalMs;
  final Map<String, int> _lastSeen = {};

  bool tryAcquire(String key, [int? nowMs]) {
    final now = nowMs ?? DateTime.now().millisecondsSinceEpoch;
    final last = _lastSeen[key];
    if (last != null && now - last < intervalMs) {
      return false;
    }
    _lastSeen[key] = now;
    if (_lastSeen.length > 1000) {
      _lastSeen.removeWhere((_, t) => now - t >= intervalMs);
    }
    return true;
  }
}
