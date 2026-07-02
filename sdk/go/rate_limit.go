package wogger

import (
	"strconv"
	"sync"
	"time"
)

func newOptionalRateLimiter(maxPerMinute int) *rateLimiter {
	if maxPerMinute <= 0 {
		return nil
	}
	return newRateLimiter(maxPerMinute)
}

func newOptionalDedupeTracker(intervalMs int64) *dedupeTracker {
	if intervalMs <= 0 {
		return nil
	}
	return newDedupeTracker(intervalMs)
}

func (c *Client) shouldSendEvent(event ErrorEvent) bool {
	now := time.Now()
	if c.dedupeTracker != nil && !c.dedupeTracker.tryAcquire(eventDedupeKey(event), now.UnixMilli()) {
		return false
	}
	if c.rateLimiter != nil && !c.rateLimiter.tryAcquire(now) {
		return false
	}
	return true
}

type rateLimiter struct {
	maxPerMinute int
	mu           sync.Mutex
	timestamps   []time.Time
}

func newRateLimiter(maxPerMinute int) *rateLimiter {
	return &rateLimiter{maxPerMinute: maxPerMinute}
}

func (r *rateLimiter) tryAcquire(now time.Time) bool {
	r.mu.Lock()
	defer r.mu.Unlock()

	windowStart := now.Add(-time.Minute)
	filtered := r.timestamps[:0]
	for _, ts := range r.timestamps {
		if ts.After(windowStart) {
			filtered = append(filtered, ts)
		}
	}
	r.timestamps = filtered

	if len(r.timestamps) >= r.maxPerMinute {
		return false
	}
	r.timestamps = append(r.timestamps, now)
	return true
}

type dedupeTracker struct {
	intervalMs int64
	mu         sync.Mutex
	lastSeen   map[string]int64
}

func newDedupeTracker(intervalMs int64) *dedupeTracker {
	return &dedupeTracker{
		intervalMs: intervalMs,
		lastSeen:   make(map[string]int64),
	}
}

func (d *dedupeTracker) tryAcquire(key string, nowMs int64) bool {
	d.mu.Lock()
	defer d.mu.Unlock()

	if last, ok := d.lastSeen[key]; ok && nowMs-last < d.intervalMs {
		return false
	}
	d.lastSeen[key] = nowMs

	if len(d.lastSeen) > 1000 {
		for k, t := range d.lastSeen {
			if nowMs-t >= d.intervalMs {
				delete(d.lastSeen, k)
			}
		}
	}
	return true
}

func eventDedupeKey(event ErrorEvent) string {
	frames := topFrames(event, 3)
	typ := "Error"
	value := event.Message
	if event.Exception != nil {
		if event.Exception.Type != "" {
			typ = event.Exception.Type
		}
		if event.Exception.Value != "" {
			value = event.Exception.Value
		}
	}
	return typ + "|" + frames + "|" + value
}

func topFrames(event ErrorEvent, limit int) string {
	if event.Exception == nil || event.Exception.Stacktrace == nil {
		return ""
	}
	frames := event.Exception.Stacktrace.Frames
	if len(frames) == 0 {
		return ""
	}
	start := len(frames) - limit
	if start < 0 {
		start = 0
	}
	out := ""
	for i := start; i < len(frames); i++ {
		if i > start {
			out += "|"
		}
		f := frames[i]
		out += frameKey(f)
	}
	return out
}

func frameKey(f StackFrame) string {
	fn := f.Function
	if fn == "" {
		fn = "?"
	}
	file := f.Filename
	if file == "" {
		file = "?"
	}
	return file + ":" + strconv.Itoa(f.Lineno) + ":" + fn
}
