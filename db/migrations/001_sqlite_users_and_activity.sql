CREATE TABLE IF NOT EXISTS app_users (
  id INTEGER PRIMARY KEY,
  provider TEXT NOT NULL,
  provider_subject TEXT NOT NULL,
  display_name TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (provider, provider_subject)
);
CREATE TABLE IF NOT EXISTS news_search_logs (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  query TEXT NOT NULL, results_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS briefing_logs (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  content_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS smalltalk_logs (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  content_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS route_search_logs (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL, origin_lat REAL NOT NULL, origin_lon REAL NOT NULL,
  destination_lat REAL NOT NULL, destination_lon REAL NOT NULL, departure_time TEXT,
  result_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS news_search_logs_user_time ON news_search_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS briefing_logs_user_time ON briefing_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS smalltalk_logs_user_time ON smalltalk_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS route_search_logs_user_time ON route_search_logs(user_id, created_at DESC);
