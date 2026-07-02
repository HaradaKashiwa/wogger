package wogger

import (
	"context"
)

// TransportRequest is passed to a Transport implementation.
type TransportRequest struct {
	URL      string
	Headers  map[string]string
	Envelope ParsedEnvelope
}

// Transport sends envelopes to Wogger ingest (or a mock recorder).
type Transport interface {
	Send(ctx context.Context, req TransportRequest) error
}

// HTTPTransport posts envelopes over HTTP.
type HTTPTransport struct{}

func (HTTPTransport) Send(ctx context.Context, req TransportRequest) error {
	return sendHTTP(ctx, req.URL, req.Headers, req.Envelope.Body)
}

// MockTransport records envelopes without network I/O.
type MockTransport struct {
	Calls []TransportRequest
}

func (m *MockTransport) Send(_ context.Context, req TransportRequest) error {
	m.Calls = append(m.Calls, TransportRequest{
		URL:     req.URL,
		Headers: copyHeaders(req.Headers),
		Envelope: ParsedEnvelope{
			Metadata: req.Envelope.Metadata,
			Event:    req.Envelope.Event,
			Body:     req.Envelope.Body,
		},
	})
	return nil
}

func (m *MockTransport) Clear() {
	m.Calls = nil
}

func (m *MockTransport) LastEvent() *ErrorEvent {
	if len(m.Calls) == 0 {
		return nil
	}
	event := m.Calls[len(m.Calls)-1].Envelope.Event
	return &event
}

func copyHeaders(headers map[string]string) map[string]string {
	out := make(map[string]string, len(headers))
	for k, v := range headers {
		out[k] = v
	}
	return out
}
