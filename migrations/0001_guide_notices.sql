-- Dedicated guide notice database only. A release closes one guide before delivery.
CREATE TABLE IF NOT EXISTS guide_launches (
  guide TEXT PRIMARY KEY NOT NULL CHECK (guide IN ('daily', 'front-desk', 'show-sell')),
  closed_at INTEGER
);
INSERT OR IGNORE INTO guide_launches (guide) VALUES ('daily'), ('front-desk'), ('show-sell');

CREATE TABLE IF NOT EXISTS guide_requests (
  guide TEXT NOT NULL REFERENCES guide_launches(guide),
  email TEXT NOT NULL COLLATE NOCASE CHECK (length(email) BETWEEN 5 AND 254),
  lang TEXT NOT NULL CHECK (lang IN ('en', 'es')),
  requested_at INTEGER NOT NULL,
  claimed_at INTEGER,
  PRIMARY KEY (guide, email)
);

-- Short-lived counters have no link to a request or an email address.
CREATE TABLE IF NOT EXISTS guide_throttle (
  bucket TEXT PRIMARY KEY NOT NULL,
  interval_start INTEGER NOT NULL,
  hits INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS guide_throttle_expiry ON guide_throttle(interval_start);
