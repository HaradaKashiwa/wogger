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
	count := flag.Int("count", 1, "number of identical reports to send")
	flag.Parse()

	if *count < 1 {
		exitErr(fmt.Errorf("count must be >= 1"))
	}

	dsn := envOr("WOGGER_DSN", "https://demo@localhost/acme-corp/web-checkout")
	secret := envOr("WOGGER_SECRET", "demo-secret")
	message := envOr("WOGGER_MESSAGE", "mock report from wogger-go")

	reportErr := fmt.Errorf("%s", message)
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

		for i := 0; i < *count; i++ {
			capCtx.Tags["run"] = fmt.Sprintf("%d", i+1)
			if sendErr := client.CaptureException(context.Background(), reportErr, capCtx); sendErr != nil {
				exitErr(sendErr)
			}
			fmt.Printf("[wogger] live report sent %d/%d\n", i+1, *count)
		}
		if *count > 1 {
			fmt.Printf("[wogger] done — expect 1 issue with event_count=%d\n", *count)
		}
		return
	}

	client, transport, newErr := wogger.NewWithMock(opts)
	if newErr != nil {
		exitErr(newErr)
	}
	capCtx.Tags["mode"] = "mock"

	var lastEvent wogger.ErrorEvent
	for i := 0; i < *count; i++ {
		capCtx.Tags["run"] = fmt.Sprintf("%d", i+1)
		event := client.BuildEvent(reportErr, capCtx)
		if sendErr := client.SendEvent(context.Background(), event); sendErr != nil {
			exitErr(sendErr)
		}
		lastEvent = event
	}

	fmt.Println("[wogger] mock report captured (no network)")
	summary, _ := json.MarshalIndent(map[string]any{
		"event_id": lastEvent.EventID,
		"message":  lastEvent.Message,
		"count":    len(transport.Calls),
	}, "", "  ")
	fmt.Println(string(summary))
	fmt.Print("\n--- envelope ---\n\n")
	fmt.Println(transport.Calls[len(transport.Calls)-1].Envelope.Body)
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
