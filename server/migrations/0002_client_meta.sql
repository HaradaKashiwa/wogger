-- Client / device metadata (indexed for filters; full contexts stay in R2)
ALTER TABLE events ADD COLUMN client_ip TEXT;
ALTER TABLE events ADD COLUMN runtime TEXT;
ALTER TABLE events ADD COLUMN os_name TEXT;
ALTER TABLE events ADD COLUMN os_version TEXT;
ALTER TABLE events ADD COLUMN browser_name TEXT;
ALTER TABLE events ADD COLUMN browser_version TEXT;
ALTER TABLE events ADD COLUMN device TEXT;
ALTER TABLE events ADD COLUMN locale TEXT;
ALTER TABLE events ADD COLUMN user_agent TEXT;

CREATE INDEX idx_events_app_os ON events(app_id, os_name, timestamp DESC);
CREATE INDEX idx_events_app_runtime ON events(app_id, runtime, timestamp DESC);
