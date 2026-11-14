CREATE TABLE IF NOT EXISTS app_users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider TEXT NOT NULL, provider_subject TEXT NOT NULL, display_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), last_login_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(provider, provider_subject)
);
CREATE TABLE IF NOT EXISTS news_search_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  query TEXT NOT NULL, results_json JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS briefing_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  content_json JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS smalltalk_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  content_json JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS route_search_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL, origin_lat DOUBLE PRECISION NOT NULL, origin_lon DOUBLE PRECISION NOT NULL,
  destination_lat DOUBLE PRECISION NOT NULL, destination_lon DOUBLE PRECISION NOT NULL,
  departure_time TEXT, result_json JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS score_history (
  user_id BIGINT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  score_date DATE NOT NULL, total INTEGER NOT NULL CHECK(total BETWEEN 0 AND 100),
  weather INTEGER CHECK(weather BETWEEN 0 AND 100), traffic INTEGER CHECK(traffic BETWEEN 0 AND 100),
  world INTEGER CHECK(world BETWEEN 0 AND 100), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id, score_date)
);
CREATE TABLE IF NOT EXISTS login_sessions (
  session_hash TEXT PRIMARY KEY,
  provider_subject TEXT NOT NULL, display_name TEXT NOT NULL, picture TEXT,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS login_sessions_expiry ON login_sessions(expires_at);
CREATE INDEX IF NOT EXISTS news_search_logs_user_time ON news_search_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS briefing_logs_user_time ON briefing_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS smalltalk_logs_user_time ON smalltalk_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS route_search_logs_user_time ON route_search_logs(user_id, created_at DESC);
