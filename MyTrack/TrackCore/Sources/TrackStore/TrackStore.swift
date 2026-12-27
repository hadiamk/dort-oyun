import Foundation
import TrackModels
import TrackAnalysis

public enum StoreError: Error, LocalizedError, Sendable {
    case notABackup, newerVersion, corrupt
    public var errorDescription: String? {
        switch self {
        case .notABackup: return "Bu dosya bir MyTrack yedeği değil."
        case .newerVersion: return "Yedek, uygulamanın daha yeni bir sürümüyle oluşturulmuş."
        case .corrupt: return "Yedek dosyası bozuk."
        }
    }
}

/// Uygulamanın tek veri kapısı. Yazma ve okuma ayrı bağlantılardadır (WAL): uzun raporlar GPS yazmasını bekletmez.
public final class TrackStore: @unchecked Sendable {
    public let url: URL
    let writer: SQLiteConnection
    let reader: SQLiteConnection
    let processing = NSLock()

    public init(url: URL) throws {
        self.url = url
        writer = try SQLiteConnection(path: url.path)
        try writer.script("PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON; PRAGMA temp_store=MEMORY;")
        try Self.migrate(writer)
        reader = try SQLiteConnection(path: url.path)
        try reader.script("PRAGMA query_only=ON; PRAGMA temp_store=MEMORY;")
    }

    static func migrate(_ db: SQLiteConnection) throws {
        let v = try db.query("PRAGMA user_version") { $0.int(0) }[0]
        if v > Int64(Schema.version) { throw StoreError.newerVersion }
        if v < 1 {
            try db.transaction {
                try db.script(Schema.v1)
                try db.script("PRAGMA application_id=\(Schema.applicationID); PRAGMA user_version=1;")
            }
        }
    }

    // MARK: Ham kayıt

    /// Aynı zaman damgalı ölçüm ikinci kez yazılmaz.
    public func append(_ pts: [LocationPoint]) throws {
        guard !pts.isEmpty else { return }
        try writer.transaction {
            for p in pts {
                try writer.run("INSERT OR IGNORE INTO location_points(ts,lat,lon,h_acc,alt,v_acc,speed,course,source,quality) VALUES(?,?,?,?,?,?,?,?,?,?)",
                    [p.timestamp, p.coordinate.latitude, p.coordinate.longitude, p.horizontalAccuracy, p.altitude, p.verticalAccuracy,
                     p.speed, p.course, p.source.rawValue, p.quality.rawValue])
            }
        }
    }
    public func append(_ s: [ElevationSample]) throws {
        guard !s.isEmpty else { return }
        try writer.transaction {
            for x in s {
                try writer.run("INSERT OR IGNORE INTO elevation_samples(ts,kind,value,accuracy,pressure,session) VALUES(?,?,?,?,?,?)",
                    [x.timestamp, x.kind.rawValue, x.value, x.accuracy, x.pressure, x.session])
            }
        }
    }
    public func append(_ s: [ActivitySample]) throws {
        guard !s.isEmpty else { return }
        try writer.transaction {
            for x in s { try writer.run("INSERT OR REPLACE INTO activity_samples VALUES(?,?,?)", [x.start, x.type.rawValue, x.confidence]) }
        }
    }
    public func append(_ s: [PedometerSample]) throws {
        guard !s.isEmpty else { return }
        try writer.transaction {
            for x in s {
                try writer.run("INSERT OR REPLACE INTO pedometer_samples VALUES(?,?,?,?,?,?)",
                    [x.start, x.end, x.steps, x.distance, x.floorsAscended, x.floorsDescended])
            }
        }
    }
    public func append(_ v: VisitRecord) throws {
        try writer.run("INSERT OR IGNORE INTO visits(lat,lon,accuracy,arrival,departure) VALUES(?,?,?,?,?)",
            [v.coordinate.latitude, v.coordinate.longitude, v.accuracy, v.arrival, v.departure])
    }
    public func log(_ e: RecorderEvent) throws {
        try writer.run("INSERT INTO recorder_events(ts,kind,detail) VALUES(?,?,?)", [e.timestamp, e.kind, e.detail])
    }

    /// Sağlık verisi: uuid ile eklenir, tekrar içe aktarma çoğaltmaz; Sağlık'tan silinenler buradan da silinir.
    public func upsertHealth(samples: [HealthSample] = [], workouts: [WorkoutRecord] = [], deleted: [String] = []) throws {
        try writer.transaction {
            for s in samples {
                try writer.run("INSERT OR REPLACE INTO health_samples VALUES(?,?,?,?,?,?,?,?)",
                    [s.uuid, s.metric.rawValue, s.start, s.end, s.value, s.sourceName, s.sourceBundle, s.isWatch])
            }
            for w in workouts {
                try writer.run("INSERT OR REPLACE INTO workouts VALUES(?,?,?,?,?,?,?,?,?)",
                    [w.uuid, w.activityName, w.movement.rawValue, w.start, w.end, w.duration, w.energy, w.distance, w.sourceName])
            }
            for u in deleted {
                try writer.run("DELETE FROM health_samples WHERE uuid=?", [u])
                try writer.run("DELETE FROM workouts WHERE uuid=?", [u])
            }
        }
    }

    /// CoreMotion geçmişinden kaldığı yerden devam etmek için.
    public func lastPedometerEnd() throws -> Date? { try reader.query("SELECT MAX(end) FROM pedometer_samples") { $0.optDate(0) }[0] }
    public func lastActivity() throws -> Date? { try reader.query("SELECT MAX(ts) FROM activity_samples") { $0.optDate(0) }[0] }

    public func meta(_ key: String) throws -> String? {
        try reader.query("SELECT value FROM meta WHERE key=?", [key]) { $0.text(0) }.first
    }
    public func setMeta(_ key: String, _ value: String?) throws {
        if let value { try writer.run("INSERT OR REPLACE INTO meta VALUES(?,?)", [key, value]) }
        else { try writer.run("DELETE FROM meta WHERE key=?", [key]) }
    }

    // MARK: Silme

    /// Aralığa değen ham veriyi siler ve etkilenen işlenmiş kayıtları kaldırır. Çağıran ardından `process` çalıştırmalıdır.
    public func deleteRange(_ from: Date, _ to: Date) throws {
        processing.lock(); defer { processing.unlock() }
        try writer.transaction {
            for t in ["location_points", "elevation_samples", "activity_samples", "recorder_events", "rejected_points", "route_points"] {
                try writer.run("DELETE FROM \(t) WHERE ts>=? AND ts<?", [from, to])
            }
            for t in ["pedometer_samples", "health_samples", "workouts", "movement_overrides", "trips", "floor_events", "movement_classifications"] {
                try writer.run("DELETE FROM \(t) WHERE end>? AND start<?", [from, to])
            }
            try writer.run("DELETE FROM visits WHERE COALESCE(departure,arrival)>? AND COALESCE(arrival,departure)<?", [from, to])
            try writer.run("DELETE FROM stops WHERE departure>? AND arrival<?", [from, to])
            try rewind(to: from)
        }
        try writer.script("PRAGMA wal_checkpoint(TRUNCATE)")
    }

    public func deleteEverything() throws {
        processing.lock(); defer { processing.unlock() }
        try writer.transaction {
            for t in try writer.query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'", [], { $0.text(0) }) {
                try writer.run("DELETE FROM \(t)")
            }
        }
        try writer.script("VACUUM; PRAGMA wal_checkpoint(TRUNCATE)")
    }

    // MARK: Yedek

    public func backup(to dest: URL) throws {
        try? FileManager.default.removeItem(at: dest)
        try writer.run("VACUUM INTO ?", [dest.path])
    }

    /// Yedeği önce doğrular; hatalı dosyada mevcut veri değişmez.
    public func restore(from src: URL) throws {
        processing.lock(); defer { processing.unlock() }
        let source: SQLiteConnection
        do {
            source = try SQLiteConnection(path: src.path)
            let id = try source.query("PRAGMA application_id") { $0.int(0) }.first
            guard id == Int64(Schema.applicationID) else { throw StoreError.notABackup }
        } catch is SQLiteError { throw StoreError.notABackup }
        guard try source.query("PRAGMA integrity_check", [], { $0.text(0) }) == ["ok"] else { throw StoreError.corrupt }
        try Self.migrate(source)
        try writer.replaceContents(from: source)
        try writer.script("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON;")
    }

    public func fileSize() -> Int64 {
        ["", "-wal"].reduce(0) { sum, s in
            let a = try? FileManager.default.attributesOfItem(atPath: url.path + s)
            return sum + ((a?[.size] as? NSNumber)?.int64Value ?? 0)
        }
    }
}
