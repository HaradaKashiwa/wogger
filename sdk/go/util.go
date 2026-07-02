package wogger

import (
	"fmt"
	"math/rand"
	"runtime"
	"runtime/debug"
	"time"
)

func runtimeVersion() string {
	return runtime.Version()
}

func shouldSample(rate float64) bool {
	if rate >= 1 {
		return true
	}
	return rand.Float64() <= rate
}

func errorType(err error) string {
	if err == nil {
		return "error"
	}
	return fmt.Sprintf("%T", err)
}

func stackFromError(_ error) *StackTrace {
	stack := ParseGoStack(string(debug.Stack()))
	return &stack
}

func timeNowRFC3339() string {
	return time.Now().UTC().Format(time.RFC3339Nano)
}
