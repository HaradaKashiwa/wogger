package wogger

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"net/http"
	"time"
)

func sendHTTP(ctx context.Context, url string, headers map[string]string, body string) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewBufferString(body))
	if err != nil {
		return err
	}
	for key, value := range headers {
		req.Header.Set(key, value)
	}

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, resp.Body)

	if resp.StatusCode >= 300 {
		return fmt.Errorf("wogger ingest returned %s", resp.Status)
	}
	return nil
}
