-- 组织（租户）
CREATE TABLE organizations (
  id            TEXT PRIMARY KEY,
  slug          TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  created_at    INTEGER NOT NULL
);

-- 应用
CREATE TABLE applications (
  id              TEXT PRIMARY KEY,
  org_id          TEXT NOT NULL REFERENCES organizations(id),
  slug            TEXT NOT NULL,
  name            TEXT NOT NULL,
  platform        TEXT,
  dsn_public_key  TEXT NOT NULL UNIQUE,
  dsn_secret_key  TEXT NOT NULL,
  retention_days  INTEGER NOT NULL DEFAULT 90,
  sample_rate     REAL NOT NULL DEFAULT 1.0,
  rate_limit_rpm  INTEGER NOT NULL DEFAULT 1000,
  status          TEXT NOT NULL DEFAULT 'active',
  created_at      INTEGER NOT NULL,
  UNIQUE (org_id, slug)
);
CREATE INDEX idx_apps_org ON applications(org_id);
CREATE INDEX idx_apps_dsn ON applications(dsn_public_key);

-- 组织成员
CREATE TABLE org_members (
  id            TEXT PRIMARY KEY,
  org_id        TEXT NOT NULL REFERENCES organizations(id),
  user_id       TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'member',
  created_at    INTEGER NOT NULL,
  UNIQUE (org_id, user_id)
);

-- Issue 分组
CREATE TABLE issues (
  id            TEXT PRIMARY KEY,
  org_id        TEXT NOT NULL,
  app_id        TEXT NOT NULL REFERENCES applications(id),
  fingerprint   TEXT NOT NULL,
  title         TEXT NOT NULL,
  culprit       TEXT,
  level         TEXT NOT NULL DEFAULT 'error',
  status        TEXT NOT NULL DEFAULT 'unresolved',
  first_seen    INTEGER NOT NULL,
  last_seen     INTEGER NOT NULL,
  event_count   INTEGER NOT NULL DEFAULT 1,
  UNIQUE (app_id, fingerprint)
);
CREATE INDEX idx_issues_app_status ON issues(app_id, status, last_seen DESC);
CREATE INDEX idx_issues_org_status ON issues(org_id, status, last_seen DESC);

-- 事件索引
CREATE TABLE events (
  id            TEXT PRIMARY KEY,
  org_id        TEXT NOT NULL,
  app_id        TEXT NOT NULL,
  issue_id      TEXT NOT NULL REFERENCES issues(id),
  r2_key        TEXT NOT NULL,
  timestamp     INTEGER NOT NULL,
  environment   TEXT,
  release       TEXT,
  platform      TEXT,
  level         TEXT,
  message       TEXT,
  request_url   TEXT,
  user_id       TEXT
);
CREATE INDEX idx_events_app_time ON events(app_id, timestamp DESC);
CREATE INDEX idx_events_org_time ON events(org_id, timestamp DESC);
CREATE INDEX idx_events_issue ON events(issue_id, timestamp DESC);

-- Admin API tokens (dev / org-level query auth)
CREATE TABLE org_api_tokens (
  id            TEXT PRIMARY KEY,
  org_id        TEXT NOT NULL REFERENCES organizations(id),
  token_hash    TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  created_at    INTEGER NOT NULL
);
