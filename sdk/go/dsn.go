package wogger

import (
	"fmt"
	"net/url"
	"strings"
)

// ParsedDSN holds org/app routing extracted from a Wogger DSN URL.
type ParsedDSN struct {
	PublicKey string
	Host      string
	OrgSlug   string
	AppSlug   string
}

// ParseDSN parses https://{publicKey}@{host}/{org}/{app}
func ParseDSN(dsn string) (ParsedDSN, error) {
	parsed, err := url.Parse(dsn)
	if err != nil {
		return ParsedDSN{}, fmt.Errorf("invalid Wogger DSN: %w", err)
	}

	publicKey := parsed.User.Username()
	if publicKey == "" {
		return ParsedDSN{}, fmt.Errorf("invalid Wogger DSN: missing public key")
	}

	segments := strings.Split(strings.Trim(parsed.Path, "/"), "/")
	if len(segments) < 2 || segments[0] == "" || segments[1] == "" {
		return ParsedDSN{}, fmt.Errorf("invalid Wogger DSN path: expected /org/app")
	}

	return ParsedDSN{
		PublicKey: publicKey,
		Host:      parsed.Host,
		OrgSlug:   segments[0],
		AppSlug:   segments[1],
	}, nil
}

// IngestURL returns the store endpoint for the parsed DSN.
func IngestURL(dsn ParsedDSN) string {
	return fmt.Sprintf("https://%s/api/%s/%s/store/", dsn.Host, dsn.OrgSlug, dsn.AppSlug)
}
