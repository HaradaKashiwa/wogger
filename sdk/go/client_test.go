package wogger_test

import (
	"errors"
	"strings"
	"testing"

	"github.com/wogger/wogger/sdk/go"
)

func TestMockReport(t *testing.T) {
	event, transport, err := wogger.MockReport(
		errors.New("boom"),
		wogger.Options{
			DSN:      "https://pub@ingest.example.com/acme/web",
			Secret:   "secret-key",
			ClientID: "wg_test_client",
			SDK:      wogger.SDKInfo{Name: "wogger-go-test", Version: "0.0.0"},
		},
		wogger.CaptureContext{
			Tags: map[string]string{"source": "unit-test"},
		},
	)
	if err != nil {
		t.Fatalf("MockReport: %v", err)
	}

	if event.Message != "boom" {
		t.Fatalf("expected message boom, got %q", event.Message)
	}
	if len(transport.Calls) != 1 {
		t.Fatalf("expected 1 call, got %d", len(transport.Calls))
	}

	call := transport.Calls[0]
	if call.URL != "https://ingest.example.com/api/acme/web/store/" {
		t.Fatalf("unexpected url: %s", call.URL)
	}
	if call.Headers["X-Wogger-Auth"] != "secret-key" {
		t.Fatalf("unexpected auth header: %s", call.Headers["X-Wogger-Auth"])
	}
	if !strings.Contains(call.Envelope.Body, `"message":"boom"`) {
		t.Fatalf("envelope missing message: %s", call.Envelope.Body)
	}

	parsed, err := wogger.ParseEnvelope(call.Envelope.Body)
	if err != nil {
		t.Fatalf("ParseEnvelope: %v", err)
	}
	if parsed.Metadata.ClientID != "wg_test_client" {
		t.Fatalf("expected client id wg_test_client, got %s", parsed.Metadata.ClientID)
	}
}

func TestParseGoStack(t *testing.T) {
	stack := `goroutine 1 [running]:
main.handler
	/tmp/main.go:42 +0x1a
`
	frames := wogger.ParseGoStack(stack)
	if len(frames.Frames) != 1 {
		t.Fatalf("expected 1 frame, got %d", len(frames.Frames))
	}
	frame := frames.Frames[0]
	if frame.Function != "main.handler" || frame.Filename != "/tmp/main.go" || frame.Lineno != 42 {
		t.Fatalf("unexpected frame: %+v", frame)
	}
}
