import Foundation
import TrackModels
import TrackAnalysis

public struct Report: Sendable, Equatable {
    public var distance = 0.0
    public var gapDistance = 0.0
    public var moving: TimeInterval = 0
    /// Duraklarda (≥5 dk) aralık içinde geçen süre + yolculuk içi duraklamalar.
    public var stopped: TimeInterval = 0
    public var tripCount = 0
    public var longestTrip: Trip?
    public var longestStop: Stop?
    public var longStopCount = 0
    /// nil: bu aralıkta dikey ölçüm yok.
    public var floorsUp: Int?
    public var floorsDown: Int?
    public var ascent: Double?
    public var descent: Double?
    public var distanceByMovement: [MovementType: Double] = [:]
}

public struct Place: Sendable, Equatable, Identifiable {
    public var coordinate: Coordinate
    public var visits: Int
    public var total: TimeInterval
    public var lastVisit: Date
    public var id: String { "\(coordinate.latitude),\(coordinate.longitude)" }
}

public struct DaySummary: Sendable, Equatable, Identifiable {
    public var day: Date
    public var distance: Double
    public var tripCount: Int
    public var stopCount: Int
    public var id: Date { day }
}

private let tripColumns = """
    id,start,end,start_lat,start_lon,end_lat,end_lon,distance,gap_distance,moving,paused,unknown,avg_speed,max_speed,ascent,descent,
    start_alt,end_alt,min_alt,max_alt,elevation_source,movement,confidence,manual,accuracy
    """
private let stopColumns = "id,kind,trip_id,lat,lon,arrival,departure,accuracy,estimated,open"

extension TrackStore {
    static func location(_ r: Row) -> LocationPoint {
        LocationPoint(id: r.int(0), timestamp: r.date(1), coordinate: Coordinate(r.double(2), r.double(3)), horizontalAccuracy: r.double(4),
                      altitude: r.optDouble(5), verticalAccuracy: r.optDouble(6), speed: r.optDouble(7), course: r.optDouble(8),
                      source: LocationSource(rawValue: r.text(9)) ?? .unknown)
    }
    static func elevation(_ r: Row) -> ElevationSample {
        ElevationSample(timestamp: r.date(0), kind: ElevationKind(rawValue: r.text(1)) ?? .barometricRelative, value: r.double(2),
                        accuracy: r.optDouble(3), pressure: r.optDouble(4), session: r.text(5))
    }
    static func trip(_ r: Row) -> Trip {
        Trip(id: r.int(0), start: r.date(1), end: r.date(2), startCoordinate: Coordinate(r.double(3), r.double(4)),
             endCoordinate: Coordinate(r.double(5), r.double(6)), distance: r.double(7), gapDistance: r.double(8), movingDuration: r.double(9),
             pausedDuration: r.double(10), unknownDuration: r.double(11), averageSpeed: r.optDouble(12), maxSpeed: r.optDouble(13),
             ascent: r.optDouble(14), descent: r.optDouble(15), startAltitude: r.optDouble(16), endAltitude: r.optDouble(17),
             minAltitude: r.optDouble(18), maxAltitude: r.optDouble(19), elevationSource: ElevationSource(rawValue: r.text(20)) ?? .none,
             movement: MovementType(rawValue: r.text(21)) ?? .unknown, confidence: r.double(22), isManualMovement: r.int(23) != 0,
             averageAccuracy: r.double(24))
    }
    static func stop(_ r: Row) -> Stop {
        Stop(id: r.int(0), kind: StopKind(rawValue: r.text(1)) ?? .stay, tripID: r.optInt(2), coordinate: Coordinate(r.double(3), r.double(4)),
             arrival: r.date(5), departure: r.date(6), accuracy: r.double(7), departureEstimated: r.int(8) != 0, isOpen: r.int(9) != 0)
    }
    static func movement(_ r: Row) -> MovementClassification {
        MovementClassification(id: r.int(0), tripID: r.int(1), start: r.date(2), end: r.date(3), type: MovementType(rawValue: r.text(4)) ?? .unknown,
                               confidence: r.double(5), isManual: r.int(6) != 0)
    }

    // MARK: Aralık sorguları

    public func rawPoints(_ a: Date, _ b: Date) throws -> [LocationPoint] {
        try reader.query("SELECT id,ts,lat,lon,h_acc,alt,v_acc,speed,course,source FROM location_points WHERE ts>=? AND ts<=? ORDER BY ts", [a, b], Self.location)
    }
    public func routePoints(_ a: Date, _ b: Date) throws -> [RoutePoint] {
        try reader.query("SELECT ts,raw_id,lat,lon,accuracy,speed,alt,v_acc,gap,trip_id FROM route_points WHERE ts>=? AND ts<=? ORDER BY ts", [a, b]) {
            RoutePoint(rawID: $0.int(1), timestamp: $0.date(0), coordinate: Coordinate($0.double(2), $0.double(3)), accuracy: $0.double(4),
                       speed: $0.optDouble(5), altitude: $0.optDouble(6), verticalAccuracy: $0.optDouble(7), gapBefore: $0.int(8) != 0, tripID: $0.optInt(9))
        }
    }
    public func rejectedCounts(_ a: Date, _ b: Date) throws -> [RejectionReason: Int] {
        Dictionary(uniqueKeysWithValues: try reader.query("SELECT reason,COUNT(*) FROM rejected_points WHERE ts>=? AND ts<=? GROUP BY reason", [a, b]) {
            (RejectionReason(rawValue: $0.text(0)) ?? .invalid, Int($0.int(1)))
        })
    }
    /// Aralığa değen yolculuklar.
    public func trips(_ a: Date, _ b: Date) throws -> [Trip] {
        try reader.query("SELECT \(tripColumns) FROM trips WHERE end>? AND start<? ORDER BY start", [a, b], Self.trip)
    }
    public func trip(id: Int64) throws -> Trip? { try reader.query("SELECT \(tripColumns) FROM trips WHERE id=?", [id], Self.trip).first }
    public func stops(_ a: Date, _ b: Date, minimum: TimeInterval = 0, includePauses: Bool = false) throws -> [Stop] {
        try reader.query("SELECT \(stopColumns) FROM stops WHERE departure>? AND arrival<? AND departure-arrival>=? AND (kind='stay' OR ?) ORDER BY arrival",
                         [a, b, minimum, includePauses], Self.stop)
    }
    public func pauses(tripID: Int64) throws -> [Stop] {
        try reader.query("SELECT \(stopColumns) FROM stops WHERE trip_id=? ORDER BY arrival", [tripID], Self.stop)
    }
    public func classifications(_ a: Date, _ b: Date) throws -> [MovementClassification] {
        try reader.query("SELECT id,trip_id,start,end,type,confidence,manual FROM movement_classifications WHERE end>? AND start<? ORDER BY start", [a, b], Self.movement)
    }
    public func floorEvents(_ a: Date, _ b: Date) throws -> [FloorEvent] {
        try reader.query("SELECT id,stop_id,start,end,height,up,down,elevator,confidence,method FROM floor_events WHERE start>=? AND start<? ORDER BY start", [a, b]) {
            FloorEvent(id: $0.int(0), stopID: $0.int(1), start: $0.date(2), end: $0.date(3), heightChange: $0.optDouble(4), floorsUp: Int($0.int(5)),
                       floorsDown: $0.optInt(6).map(Int.init), likelyElevator: $0.int(7) != 0, confidence: $0.double(8),
                       method: FloorMethod(rawValue: $0.text(9)) ?? .barometer)
        }
    }
    public func elevations(_ a: Date, _ b: Date, kind: ElevationKind = .barometricRelative) throws -> [ElevationSample] {
        try reader.query("SELECT ts,kind,value,accuracy,pressure,session FROM elevation_samples WHERE kind=? AND ts>=? AND ts<=? ORDER BY ts", [kind.rawValue, a, b], Self.elevation)
    }
    public func recorderEvents(limit: Int) throws -> [RecorderEvent] {
        try reader.query("SELECT ts,kind,detail FROM recorder_events ORDER BY ts DESC LIMIT ?", [limit]) {
            RecorderEvent(timestamp: $0.date(0), kind: $0.text(1), detail: $0.optText(2))
        }
    }
    public func counts() throws -> (raw: Int, route: Int, rejected: Int, first: Date?, last: Date?) {
        try reader.query("SELECT (SELECT COUNT(*) FROM location_points),(SELECT COUNT(*) FROM route_points),(SELECT COUNT(*) FROM rejected_points),(SELECT MIN(ts) FROM location_points),(SELECT MAX(ts) FROM location_points)") {
            (Int($0.int(0)), Int($0.int(1)), Int($0.int(2)), $0.optDate(3), $0.optDate(4))
        }[0]
    }

    // MARK: Sağlık

    func health(_ db: SQLiteConnection, _ m: HealthMetric, _ a: Date, _ b: Date) throws -> [HealthSample] {
        // Örnekler en fazla birkaç saat sürer; 1 gün geri bakmak indeksi kullanırken taşanları yakalar.
        try db.query("SELECT uuid,metric,start,end,value,source_name,source_bundle,is_watch FROM health_samples WHERE metric=? AND start>=? AND start<? AND end>=? ORDER BY start",
                     [m.rawValue, a.addingTimeInterval(-86_400), b, a]) {
            HealthSample(uuid: $0.text(0), metric: m, start: $0.date(2), end: $0.date(3), value: $0.double(4), sourceName: $0.text(5),
                         sourceBundle: $0.text(6), isWatch: $0.int(7) != 0)
        }
    }
    func workouts(_ db: SQLiteConnection, _ a: Date, _ b: Date) throws -> [WorkoutRecord] {
        try db.query("SELECT uuid,activity,movement,start,end,duration,energy,distance,source_name FROM workouts WHERE end>? AND start<? ORDER BY start", [a, b]) {
            WorkoutRecord(uuid: $0.text(0), activityName: $0.text(1), movement: MovementType(rawValue: $0.text(2)) ?? .unknown, start: $0.date(3), end: $0.date(4),
                          duration: $0.double(5), energy: $0.optDouble(6), distance: $0.optDouble(7), sourceName: $0.text(8))
        }
    }
    public func workouts(_ a: Date, _ b: Date) throws -> [WorkoutRecord] { try workouts(reader, a, b) }
    /// Kaynaklar arası tekrar ayıklanmış toplam. Bu değer GPS mesafesiyle asla toplanmaz.
    public func healthTotal(_ m: HealthMetric, _ a: Date, _ b: Date) throws -> Double? {
        HealthDeduplicator.total(try health(reader, m, a, b), m, from: a, to: b)
    }
    public func healthSampleCount() throws -> Int { Int(try reader.query("SELECT COUNT(*) FROM health_samples") { $0.int(0) }[0]) }

    // MARK: Raporlar

    /// Yolculuklar başladıkları döneme yazılır; durak süreleri dönem sınırında bölünür.
    public func report(_ a: Date, _ b: Date) throws -> Report {
        var r = Report()
        try reader.forEach("SELECT COUNT(*),TOTAL(distance),TOTAL(gap_distance),TOTAL(moving),TOTAL(paused),SUM(ascent),SUM(descent) FROM trips WHERE start>=? AND start<?", [a, b]) {
            r.tripCount = Int($0.int(0))
            r.distance = $0.double(1)
            r.gapDistance = $0.double(2)
            r.moving = $0.double(3)
            r.stopped = $0.double(4)
            r.ascent = $0.optDouble(5)
            r.descent = $0.optDouble(6)
        }
        r.stopped += try reader.query("SELECT TOTAL(MIN(departure,?)-MAX(arrival,?)) FROM stops WHERE kind='stay' AND departure>? AND arrival<?", [b, a, a, b]) { $0.double(0) }[0]
        r.longestTrip = try reader.query("SELECT \(tripColumns) FROM trips WHERE start>=? AND start<? ORDER BY distance DESC LIMIT 1", [a, b], Self.trip).first
        r.longestStop = try reader.query("SELECT \(stopColumns) FROM stops WHERE kind='stay' AND departure>? AND arrival<? ORDER BY MIN(departure,?)-MAX(arrival,?) DESC LIMIT 1", [a, b, b, a], Self.stop).first
        r.longStopCount = Int(try reader.query("SELECT COUNT(*) FROM stops WHERE kind='stay' AND departure>? AND arrival<? AND departure-arrival>=1800", [a, b]) { $0.int(0) }[0])
        let measured = try reader.query("SELECT COUNT(*) FROM stops WHERE floors_measured=1 AND departure>? AND arrival<?", [a, b]) { $0.int(0) }[0] > 0
        if measured {
            try reader.forEach("SELECT TOTAL(up),TOTAL(down),COUNT(*),COUNT(down) FROM floor_events WHERE start>=? AND start<?", [a, b]) {
                r.floorsUp = Int($0.double(0))
                r.floorsDown = $0.int(2) > 0 && $0.int(3) == 0 ? nil : Int($0.double(1))
            }
        }
        for t in try trips(a, b) where t.start >= a { r.distanceByMovement[t.movement, default: 0] += t.distance }
        return r
    }

    /// Kaydı olan günler, yeniden eskiye.
    public func days(calendar: Calendar, from: Date = .distantPast, to: Date = .distantFuture) throws -> [DaySummary] {
        var out: [Date: DaySummary] = [:]
        func edit(_ t: Date, _ f: (inout DaySummary) -> Void) {
            let d = calendar.startOfDay(for: t)
            f(&out[d, default: DaySummary(day: d, distance: 0, tripCount: 0, stopCount: 0)])
        }
        try reader.forEach("SELECT start,distance FROM trips WHERE start>=? AND start<?", [from, to]) { r in
            edit(r.date(0)) { $0.distance += r.double(1); $0.tripCount += 1 }
        }
        try reader.forEach("SELECT arrival,departure FROM stops WHERE kind='stay' AND departure>=? AND arrival<?", [from, to]) { r in
            var d = max(r.date(0), from)
            let end = min(r.date(1), to)
            repeat {
                edit(d) { $0.stopCount += 1 }
                d = calendar.date(byAdding: .day, value: 1, to: calendar.startOfDay(for: d))!
            } while d < end
        }
        return out.values.sorted { $0.day > $1.day }
    }

    /// Durakları 100 m içinde aynı yer sayarak toplam kalış süresine göre sıralar.
    public func places(_ a: Date, _ b: Date, radius: Double = 100) throws -> [Place] {
        var out: [Place] = []
        var grid: [Int64: [Int]] = [:] // ~200 m'lik hücreler: her durağı tüm yerlerle karşılaştırmamak için
        func cell(_ c: Coordinate) -> (Int64, Int64) {
            (Int64((c.latitude / 0.002).rounded(.down)), Int64((c.longitude / 0.004).rounded(.down)))
        }
        for s in try stops(a, b) {
            let d = min(s.departure, b).timeIntervalSince(max(s.arrival, a))
            let (y, x) = cell(s.coordinate)
            var hit: Int?
            for dy in -1...1 { for dx in -1...1 {
                for i in grid[(y + Int64(dy)) << 32 | ((x + Int64(dx)) & 0xffff_ffff)] ?? [] where Geo.distance(out[i].coordinate, s.coordinate) <= radius { hit = i }
            } }
            if let i = hit {
                out[i].coordinate = Geo.interpolate(out[i].coordinate, s.coordinate, 1 / Double(out[i].visits + 1))
                out[i].visits += 1
                out[i].total += d
                out[i].lastVisit = max(out[i].lastVisit, s.arrival)
            } else {
                grid[y << 32 | (x & 0xffff_ffff), default: []].append(out.count)
                out.append(Place(coordinate: s.coordinate, visits: 1, total: d, lastVisit: s.arrival))
            }
        }
        return out.sorted { $0.total > $1.total }
    }

    /// `from` yakınında başlayıp `to` yakınında biten yolculuklar.
    public func trips(from: Coordinate, to: Coordinate, radius: Double, _ a: Date = .distantPast, _ b: Date = .distantFuture) throws -> [Trip] {
        let dy = radius / 110_000, dx = radius / (110_000 * max(0.05, cos(from.latitude * .pi / 180)))
        return try reader.query("SELECT \(tripColumns) FROM trips WHERE start>=? AND start<? AND start_lat BETWEEN ? AND ? AND start_lon BETWEEN ? AND ? ORDER BY start DESC",
                                [a, b, from.latitude - dy, from.latitude + dy, from.longitude - dx, from.longitude + dx], Self.trip)
            .filter { Geo.distance($0.startCoordinate, from) <= radius && Geo.distance($0.endCoordinate, to) <= radius }
    }

    /// En yüksek güvenilir GPS rakımı. Tek ölçümlük tepeyi almamak için dikey doğruluk sınırı uygulanır.
    public func highestPoint(_ a: Date, _ b: Date) throws -> RoutePoint? {
        let p = try routePoints(a, b).filter { $0.altitude != nil && ($0.verticalAccuracy ?? 99) <= 15 }
        guard p.count >= 5 else { return nil }
        let m = ElevationAnalyzer.median(p.map { $0.altitude! }, radius: 2)
        let i = m.indices.max { m[$0] < m[$1] }!
        var r = p[i]
        r.altitude = m[i]
        return r
    }
}
