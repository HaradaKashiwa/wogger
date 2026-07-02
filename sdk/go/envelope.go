package wogger

import (
	"encoding/json"
	"fmt"
	"strings"
	"time"
)

const envelopeContentType = "application/x-wogger-envelope"

// SDKInfo identifies the reporting SDK.
type SDKInfo struct {
	Name    string `json:"name"`
	Version string `json:"version"`
}

// EnvelopeMetadata is the first JSON line of a Wogger envelope.
type EnvelopeMetadata struct {
	EventID  string  `json:"event_id"`
	SentAt   string  `json:"sent_at"`
	SDK      SDKInfo `json:"sdk"`
	ClientID string  `json:"client_id"`
}

// StackFrame mirrors the shared Wogger event schema.
type StackFrame struct {
	Filename string `json:"filename,omitempty"`
	Function string `json:"function,omitempty"`
	Lineno   int    `json:"lineno,omitempty"`
	Colno    int    `json:"colno,omitempty"`
	InApp    bool   `json:"in_app,omitempty"`
}

// StackTrace groups stack frames (innermost last).
type StackTrace struct {
	Frames []StackFrame `json:"frames"`
}

// ExceptionPayload describes a captured error.
type ExceptionPayload struct {
	Type       string      `json:"type,omitempty"`
	Value      string      `json:"value,omitempty"`
	Stacktrace *StackTrace `json:"stacktrace,omitempty"`
}

// RuntimeContext describes the runtime environment.
type RuntimeContext struct {
	Name     string `json:"name,omitempty"`
	Language string `json:"language,omitempty"`
	Version  string `json:"version,omitempty"`
}

// ClientContext holds anonymous client metadata.
type ClientContext struct {
	ID string `json:"id,omitempty"`
}

// EventContexts is the Sentry-compatible contexts object.
type EventContexts struct {
	Runtime *RuntimeContext `json:"runtime,omitempty"`
	Client  *ClientContext  `json:"client,omitempty"`
}

// ErrorEvent is the payload stored by Wogger ingest.
type ErrorEvent struct {
	EventID     string            `json:"event_id"`
	ClientID    string            `json:"client_id,omitempty"`
	Timestamp   string            `json:"timestamp"`
	Platform    string            `json:"platform,omitempty"`
	Environment string            `json:"environment,omitempty"`
	Release     string            `json:"release,omitempty"`
	Level       string            `json:"level,omitempty"`
	Message     string            `json:"message,omitempty"`
	Exception   *ExceptionPayload `json:"exception,omitempty"`
	Tags        map[string]string `json:"tags,omitempty"`
	Contexts    *EventContexts    `json:"contexts,omitempty"`
	UserID      string            `json:"user_id,omitempty"`
	SDK         SDKInfo           `json:"sdk,omitempty"`
}

// ParsedEnvelope contains metadata, event, and raw body bytes.
type ParsedEnvelope struct {
	Metadata EnvelopeMetadata
	Event    ErrorEvent
	Body     string
}

// BuildEnvelope serializes metadata + event into the ingest format.
func BuildEnvelope(event ErrorEvent, clientID string, sdk SDKInfo, eventID, sentAt string) ParsedEnvelope {
	if eventID == "" {
		eventID = newEventID()
	}
	if sentAt == "" {
		sentAt = time.Now().UTC().Format(time.RFC3339Nano)
	}

	event.EventID = eventID
	metadata := EnvelopeMetadata{
		EventID:  eventID,
		SentAt:   sentAt,
		SDK:      sdk,
		ClientID: clientID,
	}

	metaBytes, _ := json.Marshal(metadata)
	eventBytes, _ := json.Marshal(event)
	body := string(metaBytes) + "\n" + string(eventBytes)

	return ParsedEnvelope{
		Metadata: metadata,
		Event:    event,
		Body:     body,
	}
}

// ParseEnvelope splits a two-line envelope body.
func ParseEnvelope(body string) (ParsedEnvelope, error) {
	newline := strings.IndexByte(body, '\n')
	if newline == -1 {
		return ParsedEnvelope{}, fmt.Errorf("invalid envelope: expected metadata and payload separated by newline")
	}

	var metadata EnvelopeMetadata
	if err := json.Unmarshal([]byte(body[:newline]), &metadata); err != nil {
		return ParsedEnvelope{}, fmt.Errorf("invalid envelope metadata: %w", err)
	}

	var event ErrorEvent
	if err := json.Unmarshal([]byte(body[newline+1:]), &event); err != nil {
		return ParsedEnvelope{}, fmt.Errorf("invalid envelope event: %w", err)
	}

	return ParsedEnvelope{
		Metadata: metadata,
		Event:    event,
		Body:     body,
	}, nil
}
