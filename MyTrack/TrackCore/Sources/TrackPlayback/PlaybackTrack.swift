import Foundation
import TrackModels

public struct PlaybackState: Equatable, Sendable {
    public var time: Date
    public var coordinate: Coordinate
    /// m/sn; duraktayken 0, bilinmiyorsa nil.
    public var speed: Double?
    public var altitude: Double?
    public var movement: MovementType
    /// Başlangıçtan beri ölçülen mesafe (boşluklar hariç).
    public var distance: Double
    public var heading: Double?
    public var stop: Stop?
    /// Bu anda kayıt yok; işaretçinin yeri iki bilinen nokta arasında tahmindir.
    public var isGap: Bool
    /// Son geçilen noktanın dizini ve sonraki noktaya oran: rota çizimi için.
    public var index: Int
    public var fraction: Double
}

/// Bir zaman aralığının değişmez oynatma verisi. Durum sorgusu O(log n)'dir; harita ve grafik aynı sorguyu kullanır.
public struct PlaybackTrack: Sendable {
    public let points: [RoutePoint]
    public let stops: [Stop]
    public let segments: [MovementClassification]
    public let cumulative: [Double]
    public var start: Date { points.first!.timestamp }
    public var end: Date { max(points.last!.timestamp, stops.last?.departure ?? .distantPast) }

    /// Nokta yoksa nil. Aralık dışına taşan duraklar kırpılır.
    public init?(points: [RoutePoint], stops: [Stop], segments: [MovementClassification], range: ClosedRange<Date>? = nil) {
        guard !points.isEmpty else { return nil }
        self.points = points
        self.stops = stops.compactMap { s in
            guard let r = range else { return s }
            var c = s
            c.arrival = max(s.arrival, r.lowerBound)
            c.departure = min(s.departure, r.upperBound)
            return c.departure > c.arrival ? c : nil
        }.sorted { $0.arrival < $1.arrival }
        self.segments = segments.sorted { $0.start < $1.start }
        var c = [0.0]
        c.reserveCapacity(points.count)
        var stay = 0
        let stays = self.stops.filter { $0.kind == .stay }
        for i in points.indices.dropFirst() {
            while stay < stays.count, stays[stay].departure <= points[i - 1].timestamp { stay += 1 }
            // Durak içindeki GPS titreşimi mesafe değildir.
            let inside = stay < stays.count && points[i - 1].timestamp >= stays[stay].arrival && points[i].timestamp <= stays[stay].departure
            let skip = points[i].gapBefore || inside
            c.append(c[i - 1] + (skip ? 0 : Geo.distance(points[i - 1].coordinate, points[i].coordinate)))
        }
        cumulative = c
    }

    private func last<T>(_ a: [T], before t: Date, _ key: (T) -> Date) -> Int? {
        var lo = 0, hi = a.count
        while lo < hi { let m = (lo + hi) / 2; if key(a[m]) <= t { lo = m + 1 } else { hi = m } }
        return lo > 0 ? lo - 1 : nil
    }

    public func movement(at t: Date) -> MovementType {
        guard let i = last(segments, before: t, { $0.start }), t <= segments[i].end else { return .unknown }
        return segments[i].type
    }

    public func state(at time: Date) -> PlaybackState {
        let t = min(max(time, start), end)
        let i = last(points, before: t) { $0.timestamp } ?? 0
        let a = points[i]
        var stop: Stop?
        if let k = last(stops, before: t, { $0.arrival }), t < stops[k].departure { stop = stops[k] }

        guard i + 1 < points.count else {
            return PlaybackState(time: t, coordinate: a.coordinate, speed: stop != nil ? 0 : a.speed, altitude: a.altitude,
                                 movement: stop != nil ? .stationary : movement(at: t), distance: cumulative[i], heading: nil,
                                 stop: stop, isGap: false, index: i, fraction: 0)
        }
        let b = points[i + 1]
        var from = a.timestamp
        // Durakta sessiz geçen süre: işaretçi bekler, yolu ayrılış anından itibaren kateder.
        if let k = last(stops, before: b.timestamp, { $0.arrival }), stops[k].kind == .stay,
           stops[k].departure > from, stops[k].departure < b.timestamp { from = stops[k].departure }
        // Seyrek örneklenen varış: işaretçi yolu varış anında bitirir, sonra bekler.
        var until = b.timestamp
        if let k = last(stops, before: b.timestamp, { $0.arrival }), stops[k].kind == .stay,
           stops[k].arrival > from, stops[k].departure >= until { until = stops[k].arrival }
        let span = until.timeIntervalSince(from)
        let f = span > 0 ? max(0, min(1, t.timeIntervalSince(from) / span)) : 0
        let waiting = stop?.kind == .stay
        let gap = b.gapBefore && !waiting && t > from && span > 120
        var altitude = a.altitude
        if let x = a.altitude, let y = b.altitude { altitude = x + (y - x) * f }
        var speed: Double?
        if waiting { speed = 0 }
        else if gap { speed = nil }
        else if let x = a.speed, let y = b.speed { speed = x + (y - x) * f }
        else { speed = Geo.distance(a.coordinate, b.coordinate) / max(span, 1) }
        let moved = Geo.distance(a.coordinate, b.coordinate)
        return PlaybackState(time: t, coordinate: Geo.interpolate(a.coordinate, b.coordinate, f), speed: speed,
                             altitude: altitude, movement: waiting ? .stationary : movement(at: t),
                             distance: cumulative[i] + (cumulative[i + 1] - cumulative[i]) * f,
                             heading: moved > 2 ? Geo.bearing(a.coordinate, b.coordinate) : nil,
                             stop: stop, isGap: gap, index: i, fraction: f)
    }

    /// Haritada dokunulan yere en yakın rota noktası.
    public func nearest(to c: Coordinate) -> (index: Int, distance: Double)? {
        let k = cos(c.latitude * .pi / 180)
        var best = Double.infinity, idx = 0
        for (i, p) in points.enumerated() {
            let y = p.coordinate.latitude - c.latitude, x = (p.coordinate.longitude - c.longitude) * k
            let d = x * x + y * y
            if d < best { best = d; idx = i }
        }
        return (idx, Geo.distance(points[idx].coordinate, c))
    }

    public struct Measurement: Equatable, Sendable {
        public var routeDistance: Double
        public var straightDistance: Double
        public var elapsed: TimeInterval
        public var includesGap: Bool
    }
    public func measure(_ i: Int, _ j: Int) -> Measurement {
        let a = min(i, j), b = max(i, j)
        return Measurement(routeDistance: cumulative[b] - cumulative[a],
                           straightDistance: Geo.distance(points[a].coordinate, points[b].coordinate),
                           elapsed: points[b].timestamp.timeIntervalSince(points[a].timestamp),
                           includesGap: a < b && points[(a + 1)...b].contains { $0.gapBefore })
    }
}
