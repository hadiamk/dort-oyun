enum Schema {
    static let version = 1
    /// SQLite uygulama kimliği: yedek dosyasının bize ait olduğunu anlamak için ("MyTk").
    static let applicationID = 0x4D79_546B

    static let v1 = """
    -- HAM VERİ: yalnızca eklenir
    CREATE TABLE location_points(
      id INTEGER PRIMARY KEY, ts REAL NOT NULL, lat REAL NOT NULL, lon REAL NOT NULL, h_acc REAL NOT NULL,
      alt REAL, v_acc REAL, speed REAL, course REAL, source TEXT NOT NULL, quality INTEGER NOT NULL);
    CREATE UNIQUE INDEX ix_location_ts ON location_points(ts);
    CREATE TABLE elevation_samples(
      id INTEGER PRIMARY KEY, ts REAL NOT NULL, kind TEXT NOT NULL, value REAL NOT NULL, accuracy REAL, pressure REAL, session TEXT NOT NULL);
    CREATE UNIQUE INDEX ix_elevation_ts ON elevation_samples(kind, ts);
    CREATE TABLE activity_samples(ts REAL PRIMARY KEY, type TEXT NOT NULL, confidence INTEGER NOT NULL) WITHOUT ROWID;
    CREATE TABLE pedometer_samples(
      start REAL PRIMARY KEY, end REAL NOT NULL, steps INTEGER NOT NULL, distance REAL, floors_up INTEGER, floors_down INTEGER) WITHOUT ROWID;
    CREATE TABLE visits(id INTEGER PRIMARY KEY, lat REAL NOT NULL, lon REAL NOT NULL, accuracy REAL NOT NULL, arrival REAL, departure REAL,
      UNIQUE(arrival, departure, lat, lon));
    CREATE TABLE health_samples(
      uuid TEXT PRIMARY KEY, metric TEXT NOT NULL, start REAL NOT NULL, end REAL NOT NULL, value REAL NOT NULL,
      source_name TEXT NOT NULL, source_bundle TEXT NOT NULL, is_watch INTEGER NOT NULL) WITHOUT ROWID;
    CREATE INDEX ix_health_metric ON health_samples(metric, start);
    CREATE TABLE workouts(
      uuid TEXT PRIMARY KEY, activity TEXT NOT NULL, movement TEXT NOT NULL, start REAL NOT NULL, end REAL NOT NULL,
      duration REAL NOT NULL, energy REAL, distance REAL, source_name TEXT NOT NULL) WITHOUT ROWID;
    CREATE INDEX ix_workouts_start ON workouts(start);
    CREATE TABLE recorder_events(id INTEGER PRIMARY KEY, ts REAL NOT NULL, kind TEXT NOT NULL, detail TEXT);
    CREATE INDEX ix_events_ts ON recorder_events(ts);

    -- KULLANICI DÜZELTMELERİ: yeniden işlemede korunur
    CREATE TABLE movement_overrides(id INTEGER PRIMARY KEY, start REAL NOT NULL, end REAL NOT NULL, type TEXT NOT NULL);

    -- İŞLENMİŞ VERİ: ham veriden her zaman yeniden üretilebilir
    CREATE TABLE trips(
      id INTEGER PRIMARY KEY, start REAL NOT NULL, end REAL NOT NULL, start_lat REAL NOT NULL, start_lon REAL NOT NULL,
      end_lat REAL NOT NULL, end_lon REAL NOT NULL, distance REAL NOT NULL, gap_distance REAL NOT NULL, moving REAL NOT NULL,
      paused REAL NOT NULL, unknown REAL NOT NULL, avg_speed REAL, max_speed REAL, ascent REAL, descent REAL, start_alt REAL, end_alt REAL,
      min_alt REAL, max_alt REAL, elevation_source TEXT NOT NULL, movement TEXT NOT NULL, confidence REAL NOT NULL,
      manual INTEGER NOT NULL, accuracy REAL NOT NULL);
    CREATE INDEX ix_trips_start ON trips(start);
    CREATE INDEX ix_trips_end ON trips(end);
    CREATE TABLE route_points(
      ts REAL PRIMARY KEY, raw_id INTEGER NOT NULL, lat REAL NOT NULL, lon REAL NOT NULL, accuracy REAL NOT NULL,
      speed REAL, alt REAL, v_acc REAL, gap INTEGER NOT NULL, trip_id INTEGER REFERENCES trips(id) ON DELETE SET NULL) WITHOUT ROWID;
    CREATE INDEX ix_route_trip ON route_points(trip_id);
    CREATE TABLE rejected_points(raw_id INTEGER PRIMARY KEY, ts REAL NOT NULL, reason TEXT NOT NULL);
    CREATE INDEX ix_rejected_ts ON rejected_points(ts);
    CREATE TABLE stops(
      id INTEGER PRIMARY KEY, kind TEXT NOT NULL, trip_id INTEGER REFERENCES trips(id) ON DELETE CASCADE, lat REAL NOT NULL, lon REAL NOT NULL,
      arrival REAL NOT NULL, departure REAL NOT NULL, accuracy REAL NOT NULL, estimated INTEGER NOT NULL, open INTEGER NOT NULL,
      floors_measured INTEGER NOT NULL);
    CREATE INDEX ix_stops_arrival ON stops(kind, arrival);
    CREATE INDEX ix_stops_departure ON stops(departure);
    CREATE TABLE movement_classifications(
      id INTEGER PRIMARY KEY, trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE, start REAL NOT NULL, end REAL NOT NULL,
      type TEXT NOT NULL, confidence REAL NOT NULL, manual INTEGER NOT NULL);
    CREATE INDEX ix_class_trip ON movement_classifications(trip_id);
    CREATE INDEX ix_class_start ON movement_classifications(start);
    CREATE TABLE floor_events(
      id INTEGER PRIMARY KEY, stop_id INTEGER NOT NULL REFERENCES stops(id) ON DELETE CASCADE, start REAL NOT NULL, end REAL NOT NULL,
      height REAL, up INTEGER NOT NULL, down INTEGER, elevator INTEGER NOT NULL, confidence REAL NOT NULL, method TEXT NOT NULL);
    CREATE INDEX ix_floor_start ON floor_events(start);
    CREATE INDEX ix_floor_stop ON floor_events(stop_id);
    CREATE TABLE meta(key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
    """
}
