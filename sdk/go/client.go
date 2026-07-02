package wogger

import (
	"context"
	"fmt"
)

// User is the logged-in business user (distinct from anonymous ClientID).
type User struct {
	ID       string
	Email    string
	Username string
}

// Options configures a Wogger client.
type Options struct {
	DSN             string
	Secret          string
	Environment     string
	Release         string
	Platform        string
	Language        string
	RuntimeVersion  string
	SampleRate       float64
	RateLimitRpm     int
	DedupeIntervalMs int64
	ClientID         string
	SDK             SDKInfo
	Transport       Transport
}

func (o *Options) applyDefaults() {
	if o.Platform == "" {
		o.Platform = "go"
	}
	if o.Language == "" {
		o.Language = "go"
	}
	if o.RuntimeVersion == "" {
		o.RuntimeVersion = runtimeVersion()
	}
	if o.SampleRate == 0 {
		o.SampleRate = 1
	}
	if o.SDK.Name == "" {
		o.SDK = SDKInfo{Name: "wogger-go", Version: "0.1.0"}
	}
	if o.ClientID == "" {
		o.ClientID = generateClientID()
	}
	if o.Transport == nil {
		o.Transport = HTTPTransport{}
	}
}

// CaptureContext carries per-event metadata.
type CaptureContext struct {
	Tags     map[string]string
	User     *User
	Level    string
	Contexts *EventContexts
}

// Client reports errors to Wogger ingest.
type Client struct {
	dsn            ParsedDSN
	secret         string
	environment    string
	release        string
	platform       string
	language       string
	runtimeVersion string
	sampleRate       float64
	rateLimiter      *rateLimiter
	dedupeTracker    *dedupeTracker
	sdk              SDKInfo
	transport      Transport
	user           *User
	ClientID       string
}

// New creates a client with the given options.
func New(opts Options) (*Client, error) {
	opts.applyDefaults()
	dsn, err := ParseDSN(opts.DSN)
	if err != nil {
		return nil, err
	}

	return &Client{
		dsn:            dsn,
		secret:         opts.Secret,
		environment:    opts.Environment,
		release:        opts.Release,
		platform:       opts.Platform,
		language:       opts.Language,
		runtimeVersion: opts.RuntimeVersion,
		sampleRate:     opts.SampleRate,
		rateLimiter:    newOptionalRateLimiter(opts.RateLimitRpm),
		dedupeTracker:  newOptionalDedupeTracker(opts.DedupeIntervalMs),
		sdk:            opts.SDK,
		transport:      opts.Transport,
		ClientID:       opts.ClientID,
	}, nil
}

// NewWithMock returns a client wired to MockTransport.
func NewWithMock(opts Options) (*Client, *MockTransport, error) {
	transport := &MockTransport{}
	opts.Transport = transport
	client, err := New(opts)
	if err != nil {
		return nil, nil, err
	}
	return client, transport, nil
}

// SetUser sets the logged-in business user.
func (c *Client) SetUser(user *User) {
	c.user = user
}

// BuildEvent converts an error into a Wogger ErrorEvent without sending it.
func (c *Client) BuildEvent(err error, ctx CaptureContext) ErrorEvent {
	if err == nil {
		err = fmt.Errorf("unknown error")
	}

	level := ctx.Level
	if level == "" {
		level = "error"
	}

	user := ctx.User
	if user == nil {
		user = c.user
	}

	tags := map[string]string{"wogger.client_id": c.ClientID}
	for k, v := range ctx.Tags {
		tags[k] = v
	}

	contexts := ctx.Contexts
	if contexts == nil {
		contexts = &EventContexts{}
	}
	if contexts.Runtime == nil {
		contexts.Runtime = &RuntimeContext{
			Name:     c.platform,
			Language: c.language,
			Version:  c.runtimeVersion,
		}
	}
	if contexts.Client == nil {
		contexts.Client = &ClientContext{ID: c.ClientID}
	}

	event := ErrorEvent{
		EventID:     newEventID(),
		ClientID:    c.ClientID,
		Timestamp:   timeNowRFC3339(),
		Platform:    c.platform,
		Environment: c.environment,
		Release:     c.release,
		Level:       level,
		Message:     err.Error(),
		Exception: &ExceptionPayload{
			Type:       errorType(err),
			Value:      err.Error(),
			Stacktrace: stackFromError(err),
		},
		Tags:     tags,
		Contexts: contexts,
		SDK:      c.sdk,
	}

	if user != nil && user.ID != "" {
		event.UserID = user.ID
	}

	return event
}

// CaptureException reports an error asynchronously.
func (c *Client) CaptureException(ctx context.Context, err error, capCtx CaptureContext) error {
	if !shouldSample(c.sampleRate) {
		return nil
	}
	event := c.BuildEvent(err, capCtx)
	if !c.shouldSendEvent(event) {
		return nil
	}
	return c.SendEvent(ctx, event)
}

// SendEvent posts a pre-built event through the configured transport.
func (c *Client) SendEvent(ctx context.Context, event ErrorEvent) error {
	envelope := BuildEnvelope(event, c.ClientID, c.sdk, "", "")
	headers := map[string]string{
		"Content-Type":  envelopeContentType,
		"X-Wogger-Auth": c.secret,
	}
	return c.transport.Send(ctx, TransportRequest{
		URL:      IngestURL(c.dsn),
		Headers:  headers,
		Envelope: envelope,
	})
}

// MockReport builds and records an event using MockTransport only.
func MockReport(reportErr error, opts Options, capCtx CaptureContext) (ErrorEvent, *MockTransport, error) {
	client, transport, newErr := NewWithMock(opts)
	if newErr != nil {
		return ErrorEvent{}, nil, newErr
	}
	event := client.BuildEvent(reportErr, capCtx)
	if sendErr := client.SendEvent(context.Background(), event); sendErr != nil {
		return ErrorEvent{}, transport, sendErr
	}
	return event, transport, nil
}
