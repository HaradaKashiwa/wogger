# Wogger Go SDK

Go client for [Wogger](https://github.com/wogger/wogger) error ingest.

## Install

```bash
go get github.com/wogger/wogger/sdk/go
```

## Usage

```go
client, err := wogger.New(wogger.Options{
    DSN:    "https://{publicKey}@{host}/{org}/{app}",
    Secret: os.Getenv("WOGGER_SECRET"),
})
if err != nil {
    log.Fatal(err)
}

client.SetUser(&wogger.User{ID: "user_123"})
_ = client.CaptureException(context.Background(), err, wogger.CaptureContext{
    Tags: map[string]string{"route": "/checkout"},
})
```

## Mock report (no network)

```go
event, transport, err := wogger.MockReport(
    errors.New("boom"),
    wogger.Options{DSN: dsn, Secret: secret},
    wogger.CaptureContext{},
)
fmt.Println(transport.Calls[0].Envelope.Body)
```

Or run the CLI:

```bash
# Mock mode (default)
go run ./cmd/mockreport

# Live ingest, 5 identical reports (issue stacking)
WOGGER_DSN=... WOGGER_SECRET=... go run ./cmd/mockreport -live -count 5
```

## Tests

```bash
go test ./...
```
