package main

import (
	"context"
	"encoding/json"
	"flag"
	"fmt"
	"os"

	"github.com/wogger/wogger/sdk/go"
)

func main() {
	live := flag.Bool("live", false, "send to real ingest instead of mock transport")
	flag.Parse()

	dsn := envOr("WOGGER_DSN", "https://demo@localhost/acme-corp/web-checkout")
	secret := envOr("WOGGER_SECRET", "demo-secret")

	reportErr := fmt.Errorf("mock report from wogger-go")
	opts := wogger.Options{
		DSN:         dsn,
		Secret:      secret,
		Environment: envOr("WOGGER_ENV", "development"),
		Release:     envOr("WOGGER_RELEASE", "mock-report"),
		ClientID:    "wg_mock_go",
	}
	capCtx := wogger.CaptureContext{
		Tags: map[string]string{"source": "mock-report"},
	}

	if *live {
		client, newErr := wogger.New(opts)
		if newErr != nil {
			exitErr(newErr)
		}
		client.SetUser(&wogger.User{ID: "user_mock", Email: "mock@example.com"})
		capCtx.Tags["mode"] = "live"
		if sendErr := client.CaptureException(context.Background(), reportErr, capCtx); sendErr != nil {
			exitErr(sendErr)
		}
		fmt.Println("[wogger] live report sent")
		return
	}

	event, transport, mockErr := wogger.MockReport(reportErr, opts, capCtx)
	if mockErr != nil {
		exitErr(mockErr)
	}

	capCtx.Tags["mode"] = "mock"
	fmt.Println("[wogger] mock report captured (no network)")
	summary, _ := json.MarshalIndent(map[string]string{
		"event_id": event.EventID,
		"message":  event.Message,
	}, "", "  ")
	fmt.Println(string(summary))
	fmt.Print("\n--- envelope ---\n\n")
	fmt.Println(transport.Calls[0].Envelope.Body)
}

func envOr(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func exitErr(err error) {
	fmt.Fprintln(os.Stderr, err)
	os.Exit(1)
}
