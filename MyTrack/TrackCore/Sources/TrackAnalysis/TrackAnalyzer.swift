import Foundation
import TrackModels

public struct AnalysisInput: Sendable {
    public var raw: [LocationPoint]
    public var elevation: [ElevationSample]
    public var evidence: MovementEvidence
    public var flights: [HealthSample]
    public var visits: [VisitRecord]
    public var overrides: [MovementClassification]
    public var aliveUntil: Date?
    public var openingArrival: Date?
    public init(raw: [LocationPoint], elevation: [ElevationSample] = [], evidence: MovementEvidence = .init(),
                flights: [HealthSample] = [], visits: [VisitRecord] = [], overrides: [MovementClassification] = [], aliveUntil: Date? = nil, openingArrival: Date? = nil) {
        self.raw = raw
        self.elevation = elevation
        self.evidence = evidence
        self.flights = flights
        self.visits = visits
        self.overrides = overrides
        self.aliveUntil = aliveUntil
        self.openingArrival = openingArrival
    }
}

public struct AnalyzedTrip: Sendable {
    public var trip: Trip
    public var range: ClosedRange<Int>
    public var segments: [MovementClassification]
    public var pauses: [Stop]
}

public struct AnalyzedStop: Sendable {
    public var stop: Stop
    /// nil: bu durak için dikey ölçüm yok.
    public var floors: [FloorEvent]?
}

public struct AnalysisOutput: Sendable {
    public var points: [RoutePoint]
    public var rejected: [(rawID: Int64, reason: RejectionReason)]
    public var trips: [AnalyzedTrip]
    public var stops: [AnalyzedStop]
}

/// Ham kayıt → filtre → duraklar → yolculuklar → hareket türü, rakım, kat.
public struct TrackAnalyzer: Sendable {
    public var filter = TrajectoryFilter()
    public var stops = StopDetector()
    public var classifier = MovementClassifier()
    public var floors: FloorAnalyzer
    public var minimumTripDistance = 100.0
    public init(floorHeight: Double = 3.0) { floors = FloorAnalyzer(floorHeight: floorHeight) }

    public func run(_ input: AnalysisInput) -> AnalysisOutput {
        let f = filter.run(input.raw)
        let pts = f.points
        let found = stops.detect(pts, visits: input.visits, aliveUntil: input.aliveUntil, openingArrival: input.openingArrival)

        var trips: [AnalyzedTrip] = []
        var cursor = 0
        var previous: Stop?
        for (stop, range) in found {
            // Yolculuk önceki durağın son noktasından bu durağın ilk noktasına kadardır.
            trips += build(pts, from: max(0, cursor - 1), to: range.lowerBound, after: previous, arrival: stop.arrival, input)
            cursor = range.upperBound + 1
            previous = stop
        }
        if cursor < pts.count { trips += build(pts, from: max(0, cursor - 1), to: pts.count - 1, after: previous, arrival: nil, input) }

        let analyzedStops = found.map { s in
            AnalyzedStop(stop: s.stop, floors: floors.analyze(
                stop: s.stop, barometer: Self.slice(input.elevation, s.stop.arrival, s.stop.departure) { $0.timestamp },
                pedometer: input.evidence.pedometer, flights: input.flights))
        }
        return AnalysisOutput(points: pts, rejected: f.rejected, trips: trips, stops: analyzedStops)
    }

    static func slice<T>(_ a: [T], _ from: Date, _ to: Date, _ key: (T) -> Date) -> [T] {
        func lower(_ t: Date) -> Int {
            var lo = 0, hi = a.count
            while lo < hi { let m = (lo + hi) / 2; if key(a[m]) < t { lo = m + 1 } else { hi = m } }
            return lo
        }
        let s = lower(from), e = lower(to.addingTimeInterval(0.001))
        return s < e ? Array(a[s..<e]) : []
    }

    private func build(_ pts: [RoutePoint], from: Int, to: Int, after stop: Stop?, arrival: Date?, _ input: AnalysisInput) -> [AnalyzedTrip] {
        guard to > from else { return [] }
        // Bir saatten uzun ya da neredeyse hiç yer değiştirmeyen sinyalsizlik yolculuğu böler.
        var cuts: [ClosedRange<Int>] = []
        var s = from
        for i in (from + 1)...to where pts[i].gapBefore {
            let isStopExit = stop != nil && i == from + 1
            let dt = pts[i].timestamp.timeIntervalSince(pts[i - 1].timestamp)
            let d = Geo.distance(pts[i].coordinate, pts[i - 1].coordinate)
            if !isStopExit && (dt > 3600 || d / dt < 0.3) {
                if i - 1 > s { cuts.append(s...(i - 1)) }
                s = i
            }
        }
        if to > s { cuts.append(s...to) }
        return cuts.compactMap { trip(pts, $0, departing: $0.lowerBound == from ? stop : nil, arrival: $0.upperBound == to ? arrival : nil, input) }
    }

    private func trip(_ pts: [RoutePoint], _ range: ClosedRange<Int>, departing stop: Stop?, arrival: Date?, _ input: AnalysisInput) -> AnalyzedTrip? {
        var work = Array(pts[range])
        if let stop {
            // Durakta sessiz geçen süre yolculuğa yazılmaz: ilk nokta, ayrılış anında durak merkezindedir.
            work[0].timestamp = max(work[0].timestamp, min(stop.departure, work[1].timestamp.addingTimeInterval(-1)))
            if stop.departureEstimated {
                work[0].coordinate = stop.coordinate
                work[0].speed = nil
                work[0].altitude = nil
                if work[1].timestamp.timeIntervalSince(work[0].timestamp) <= filter.config.gapThreshold { work[1].gapBefore = false }
            }
        }
        if let arrival {
            let n = work.count - 1
            work[n].timestamp = min(work[n].timestamp, max(arrival, work[n - 1].timestamp.addingTimeInterval(1)))
            if work[n].timestamp.timeIntervalSince(work[n - 1].timestamp) <= filter.config.gapThreshold { work[n].gapBefore = false }
        }
        let slice = work[...]
        let m = RouteMetrics.compute(slice)
        let first = work[0], last = work[work.count - 1]
        // GPS kayması yolculuk değildir: hem yol hem yer değiştirme hassasiyetten büyük olmalı.
        let reach = work.map { Geo.distance(first.coordinate, $0.coordinate) - $0.accuracy }.max() ?? 0
        guard m.distance + m.gapDistance >= minimumTripDistance, reach >= minimumTripDistance * 0.7 else { return nil }

        var segs = classifier.classify(slice, evidence: input.evidence)
        for o in input.overrides { segs = Self.apply(o, to: segs) }
        // Baskın tür: süre değil mesafe ağırlıklı.
        var meters: [MovementType: Double] = [:], conf: [MovementType: Double] = [:], manual: [MovementType: Bool] = [:]
        for g in segs {
            let p = work.filter { $0.timestamp >= g.start && $0.timestamp <= g.end }
            let d = max(1, zip(p, p.dropFirst()).reduce(0) { $0 + Geo.distance($1.0.coordinate, $1.1.coordinate) })
            meters[g.type, default: 0] += d
            conf[g.type, default: 0] += d * g.confidence
            if g.isManual { manual[g.type] = true }
        }
        let main = meters.max { $0.value < $1.value }?.key ?? .unknown
        let e = ElevationAnalyzer.analyze(slice, barometer: Self.slice(input.elevation, first.timestamp, last.timestamp) { $0.timestamp })
        let t = Trip(start: first.timestamp, end: last.timestamp, startCoordinate: first.coordinate, endCoordinate: last.coordinate,
                     distance: m.distance, gapDistance: m.gapDistance, movingDuration: m.moving, pausedDuration: m.paused,
                     unknownDuration: m.unknown, averageSpeed: m.moving > 0 ? m.distance / m.moving : nil, maxSpeed: m.maxSpeed,
                     ascent: e.ascent, descent: e.descent, startAltitude: e.start, endAltitude: e.end, minAltitude: e.min,
                     maxAltitude: e.max, elevationSource: e.source, movement: main,
                     confidence: main == .unknown ? 0 : conf[main]! / meters[main]!, isManualMovement: manual[main] ?? false,
                     averageAccuracy: work.reduce(0) { $0 + $1.accuracy } / Double(work.count))
        let pauses = m.pauses.map { r -> Stop in
            let mid = work[(r.lowerBound + r.upperBound) / 2]
            return Stop(kind: .pause, coordinate: mid.coordinate, arrival: work[r.lowerBound].timestamp,
                        departure: work[r.upperBound].timestamp, accuracy: mid.accuracy)
        }
        return AnalyzedTrip(trip: t, range: range, segments: segs, pauses: pauses)
    }

    /// Kullanıcı düzeltmesi, kapsadığı süredeki tahminlerin yerine geçer.
    static func apply(_ o: MovementClassification, to segs: [MovementClassification]) -> [MovementClassification] {
        var out: [MovementClassification] = []
        var hit = false
        for s in segs {
            let a = max(s.start, o.start), b = min(s.end, o.end)
            guard b > a else { out.append(s); continue }
            hit = true
            if s.start < a { var x = s; x.end = a; out.append(x) }
            out.append(.init(start: a, end: b, type: o.type, confidence: 1, isManual: true))
            if s.end > b { var x = s; x.start = b; out.append(x) }
        }
        guard hit else { return segs }
        var merged: [MovementClassification] = []
        for s in out {
            if let l = merged.last, l.isManual, s.isManual, l.type == s.type { merged[merged.count - 1].end = s.end } else { merged.append(s) }
        }
        return merged
    }
}
