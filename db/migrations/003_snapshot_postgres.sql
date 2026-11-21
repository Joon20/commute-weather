CREATE TABLE IF NOT EXISTS snapshot_settings (
 user_id BIGINT PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
 weather_lat DOUBLE PRECISION, weather_lon DOUBLE PRECISION, origin_lat DOUBLE PRECISION, origin_lon DOUBLE PRECISION, destination_lat DOUBLE PRECISION, destination_lon DOUBLE PRECISION
);
CREATE TABLE IF NOT EXISTS daily_snapshots (
 user_id BIGINT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE, score_date DATE NOT NULL,
 started_at TIMESTAMPTZ NOT NULL, finished_at TIMESTAMPTZ,
 status TEXT NOT NULL CHECK(status IN ('pending','ready','unavailable')),
 total INTEGER CHECK(total BETWEEN 0 AND 100), weather INTEGER CHECK(weather BETWEEN 0 AND 100),
 traffic INTEGER CHECK(traffic BETWEEN 0 AND 100), world INTEGER CHECK(world BETWEEN 0 AND 100),
 PRIMARY KEY(user_id,score_date)
);
