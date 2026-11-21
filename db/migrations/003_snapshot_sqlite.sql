CREATE TABLE IF NOT EXISTS snapshot_settings (
 user_id INTEGER PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
 weather_lat REAL, weather_lon REAL, origin_lat REAL, origin_lon REAL, destination_lat REAL, destination_lon REAL
);
CREATE TABLE IF NOT EXISTS daily_snapshots (
 user_id INTEGER NOT NULL REFERENCES app_users(id) ON DELETE CASCADE, score_date TEXT NOT NULL,
 started_at TEXT NOT NULL, finished_at TEXT,
 status TEXT NOT NULL CHECK(status IN ('pending','ready','unavailable')),
 total INTEGER CHECK(total BETWEEN 0 AND 100), weather INTEGER CHECK(weather BETWEEN 0 AND 100),
 traffic INTEGER CHECK(traffic BETWEEN 0 AND 100), world INTEGER CHECK(world BETWEEN 0 AND 100),
 PRIMARY KEY(user_id,score_date)
);
