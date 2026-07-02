-- Hourly error buckets for dashboard timelines (UTC hour start, epoch ms)
CREATE TABLE issue_hourly (
  issue_id  TEXT NOT NULL REFERENCES issues(id),
  hour_ts   INTEGER NOT NULL,
  count     INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (issue_id, hour_ts)
);
CREATE INDEX idx_issue_hourly_issue_hour ON issue_hourly(issue_id, hour_ts DESC);

CREATE TABLE app_hourly (
  app_id    TEXT NOT NULL REFERENCES applications(id),
  hour_ts   INTEGER NOT NULL,
  count     INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (app_id, hour_ts)
);
CREATE INDEX idx_app_hourly_app_hour ON app_hourly(app_id, hour_ts DESC);
