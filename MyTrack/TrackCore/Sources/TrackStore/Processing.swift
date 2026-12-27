import Foundation
import TrackModels
import TrackAnalysis

extension TrackStore {
    private static let cursorKey = "processed_until"

    /// İşleme imlecini en geç `t` anını içeren durağın başına çeker. Transaction içinde çağrılır.
    func rewind(to t: Date) throws {
        guard let c = try cursor(), c > t else { return }
        try setCursor(try boundary(before: t))
    }
    private func cursor() throws -> Date? {
        try writer.query("SELECT value FROM meta WHERE key=?", [Self.cursorKey]) { Double($0.text(0)).map(Date.init(timeIntervalSince1970:)) }.first ?? nil
    }
    private func setCursor(_ d: Date) throws { try setMeta(Self.cursorKey, String(d.timeIntervalSince1970)) }

    /// Yeniden işlemenin güvenle başlayabileceği an: `t` öncesindeki son durağın başlangıcı.
    private func boundary(before t: Date) throws -> Date {
        try writer.query("SELECT arrival FROM stops WHERE kind='stay' AND arrival<=? ORDER BY arrival DESC LIMIT 1", [t]) { $0.date(0) }.first
            ?? Date(timeIntervalSince1970: 0)
    }

    /// Sonradan gelen kanıt (Sağlık, adımsayar geçmişi, elle düzeltme) için geçmişi yeniden işaretler.
    public func invalidate(from t: Date) throws {
        processing.lock(); defer { processing.unlock() }
        try writer.transaction { try rewind(to: t) }
    }
    public func invalidateAll() throws { try setMeta(Self.cursorKey, nil) }

    public func setOverride(start: Date, end: Date, type: MovementType?) throws {
        processing.lock(); defer { processing.unlock() }
        try writer.transaction {
            try writer.run("DELETE FROM movement_overrides WHERE start<? AND end>?", [end, start])
            if let type { try writer.run("INSERT INTO movement_overrides(start,end,type) VALUES(?,?,?)", [start, end, type.rawValue]) }
            try rewind(to: start)
        }
    }

    /// Yeni ham veriyi işler. Yalnızca son kesinleşmiş duraktan itibarı yeniden hesaplanır; yıllık geçmiş parça parça işlenir.
    public func process(floorHeight: Double = 3.0, aliveUntil: Date? = nil, chunk: TimeInterval = 2 * 86_400) throws {
        processing.lock(); defer { processing.unlock() }
        guard let first = try writer.query("SELECT MIN(ts), MAX(ts) FROM location_points", [], { ($0.optDate(0), $0.optDate(1)) }).first,
              let min = first.0, let max = first.1 else {
            try writer.transaction { try clearDerived(from: .distantPast) }
            return
        }
        var from = Swift.max(min, try cursor() ?? min)
        var span = chunk
        let analyzer = TrackAnalyzer(floorHeight: floorHeight)
        while true {
            var to = from.addingTimeInterval(span)
            // Pencere veri boşluğuna denk gelirse bir sonraki noktayı kapsayana dek büyüt.
            if to < max, let n = try writer.query("SELECT ts FROM location_points WHERE ts>? ORDER BY ts LIMIT 1", [to], { $0.date(0) }).first,
               n.timeIntervalSince(to) > 3600 { to = n.addingTimeInterval(chunk) }
            let isLast = to >= max
            let out = analyzer.run(try input(from, isLast ? .distantFuture : to, aliveUntil: isLast ? aliveUntil : nil))
            // Pencerenin son durağı bir sonraki pencerede tamamlanır.
            let next = isLast ? nil : out.stops.last?.stop.arrival
            if !isLast, next == nil || next! <= from {
                span *= 2
                continue
            }
            try writer.transaction {
                try save(out, from: from, before: next)
                try setCursor(next ?? out.stops.last?.stop.arrival ?? from)
            }
            guard let next else { return }
            from = next
            span = chunk
        }
    }

    private func clearDerived(from t: Date) throws {
        try writer.run("DELETE FROM stops WHERE arrival>=?", [t])
        try writer.run("DELETE FROM route_points WHERE ts>=?", [t])
        try writer.run("DELETE FROM trips WHERE start>=?", [t])
        try writer.run("DELETE FROM rejected_points WHERE ts>=?", [t])
    }

    private func input(_ a: Date, _ b: Date, aliveUntil: Date?) throws -> AnalysisInput {
        let far = b == .distantFuture ? Date(timeIntervalSince1970: 1e11) : b
        let args: [SQLValue?] = [a, far]
        var raw: [LocationPoint] = []
        try writer.forEach("SELECT id,ts,lat,lon,h_acc,alt,v_acc,speed,course,source FROM location_points WHERE ts>=? AND ts<? ORDER BY ts", args) { raw.append(Self.location($0)) }
        return AnalysisInput(
            raw: raw,
            elevation: try writer.query("SELECT ts,kind,value,accuracy,pressure,session FROM elevation_samples WHERE kind='barometricRelative' AND ts>=? AND ts<? ORDER BY ts", args, Self.elevation),
            evidence: MovementEvidence(
                activities: try writer.query("SELECT ts,type,confidence FROM activity_samples WHERE ts>=? AND ts<? ORDER BY ts", [a.addingTimeInterval(-3600), far]) {
                    ActivitySample(start: $0.date(0), type: MovementType(rawValue: $0.text(1)) ?? .unknown, confidence: Int($0.int(2)))
                },
                pedometer: try writer.query("SELECT start,end,steps,distance,floors_up,floors_down FROM pedometer_samples WHERE start>=? AND start<? ORDER BY start", args) {
                    PedometerSample(start: $0.date(0), end: $0.date(1), steps: Int($0.int(2)), distance: $0.optDouble(3),
                                    floorsAscended: $0.optInt(4).map(Int.init), floorsDescended: $0.optInt(5).map(Int.init))
                },
                workouts: try workouts(writer, a, far)),
            flights: try health(writer, .flightsClimbed, a, far),
            visits: try writer.query("SELECT lat,lon,accuracy,arrival,departure FROM visits WHERE departure>=? AND departure<?", args) {
                VisitRecord(coordinate: Coordinate($0.double(0), $0.double(1)), accuracy: $0.double(2), arrival: $0.optDate(3), departure: $0.optDate(4))
            },
            overrides: try writer.query("SELECT start,end,type FROM movement_overrides WHERE end>? AND start<? ORDER BY start", args) {
                MovementClassification(start: $0.date(0), end: $0.date(1), type: MovementType(rawValue: $0.text(2)) ?? .unknown, confidence: 1, isManual: true)
            },
            aliveUntil: aliveUntil, openingArrival: a)
    }

    private func save(_ o: AnalysisOutput, from: Date, before: Date?) throws {
        try clearDerived(from: from)
        func keep(_ d: Date) -> Bool { before.map { d < $0 } ?? true }
        var tripOf: [Int: Int64] = [:]
        for t in o.trips where keep(t.trip.start) {
            let x = t.trip
            let id = try writer.insert("""
                INSERT INTO trips(start,end,start_lat,start_lon,end_lat,end_lon,distance,gap_distance,moving,paused,unknown,avg_speed,max_speed,
                ascent,descent,start_alt,end_alt,min_alt,max_alt,elevation_source,movement,confidence,manual,accuracy)
                VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """, [x.start, x.end, x.startCoordinate.latitude, x.startCoordinate.longitude, x.endCoordinate.latitude, x.endCoordinate.longitude,
                      x.distance, x.gapDistance, x.movingDuration, x.pausedDuration, x.unknownDuration, x.averageSpeed, x.maxSpeed, x.ascent, x.descent,
                      x.startAltitude, x.endAltitude, x.minAltitude, x.maxAltitude, x.elevationSource.rawValue, x.movement.rawValue, x.confidence,
                      x.isManualMovement, x.averageAccuracy])
            for i in t.range { tripOf[i] = id }
            for s in t.segments {
                try writer.run("INSERT INTO movement_classifications(trip_id,start,end,type,confidence,manual) VALUES(?,?,?,?,?,?)",
                               [id, s.start, s.end, s.type.rawValue, s.confidence, s.isManual])
            }
            for p in t.pauses { _ = try insert(p, trip: id, floorsMeasured: false) }
        }
        for s in o.stops where keep(s.stop.arrival) {
            let id = try insert(s.stop, trip: nil, floorsMeasured: s.floors != nil)
            for f in s.floors ?? [] {
                try writer.run("INSERT INTO floor_events(stop_id,start,end,height,up,down,elevator,confidence,method) VALUES(?,?,?,?,?,?,?,?,?)",
                               [id, f.start, f.end, f.heightChange, f.floorsUp, f.floorsDown, f.likelyElevator, f.confidence, f.method.rawValue])
            }
        }
        for (i, p) in o.points.enumerated() where keep(p.timestamp) {
            try writer.run("INSERT OR REPLACE INTO route_points VALUES(?,?,?,?,?,?,?,?,?,?)",
                [p.timestamp, p.rawID, p.coordinate.latitude, p.coordinate.longitude, p.accuracy, p.speed, p.altitude, p.verticalAccuracy, p.gapBefore, tripOf[i]])
        }
        for r in o.rejected {
            try writer.run("INSERT OR REPLACE INTO rejected_points SELECT id,ts,? FROM location_points WHERE id=? AND ts<?",
                           [r.reason.rawValue, r.rawID, before ?? Date(timeIntervalSince1970: 1e11)])
        }
    }

    private func insert(_ s: Stop, trip: Int64?, floorsMeasured: Bool) throws -> Int64 {
        try writer.insert("INSERT INTO stops(kind,trip_id,lat,lon,arrival,departure,accuracy,estimated,open,floors_measured) VALUES(?,?,?,?,?,?,?,?,?,?)",
            [s.kind.rawValue, trip, s.coordinate.latitude, s.coordinate.longitude, s.arrival, s.departure, s.accuracy, s.departureEstimated, s.isOpen, floorsMeasured])
    }
}
