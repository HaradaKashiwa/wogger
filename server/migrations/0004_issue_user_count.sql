-- Distinct users per issue (business user_id or anonymous client_id)
ALTER TABLE issues ADD COLUMN user_count INTEGER NOT NULL DEFAULT 0;

CREATE TABLE issue_users (
  issue_id  TEXT NOT NULL REFERENCES issues(id),
  user_key  TEXT NOT NULL,
  PRIMARY KEY (issue_id, user_key)
);
CREATE INDEX idx_issue_users_issue ON issue_users(issue_id);

INSERT INTO issue_users (issue_id, user_key)
SELECT DISTINCT issue_id, COALESCE(NULLIF(user_id, ''), client_id)
FROM events
WHERE COALESCE(NULLIF(user_id, ''), client_id) IS NOT NULL;

UPDATE issues
SET user_count = (
  SELECT COUNT(*) FROM issue_users WHERE issue_users.issue_id = issues.id
);
