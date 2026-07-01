-- Anonymous SDK client / install ID (distinct from business user_id)
ALTER TABLE events ADD COLUMN client_id TEXT;

CREATE INDEX idx_events_app_client ON events(app_id, client_id, timestamp DESC);
