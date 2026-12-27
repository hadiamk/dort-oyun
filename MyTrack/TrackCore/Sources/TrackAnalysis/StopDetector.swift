import Foundation
import TrackModels

public struct StopConfig: Sendable {
    public var radius = 50.0
    public var minimumStay: TimeInterval = 300
    /// Bu kadar uzağa kadar ilk "dışarı" noktası, sessiz (düşük güç) bekleyişten çıkış sayılır.
    public var inferenceDistance = 500.0
    public init() {}
}

public struct StopDetector: Sendable {
    public var config: StopConfig
    public init(config: StopConfig = .init()) { self.config = config }

    struct Cluster {
        var first: Int
        var last: Int
        var center: Coordinate
        var departure: Date
        var estimated: Bool
        var open: Bool
    }

    /// - Parameter aliveUntil: kayıt motorunun "hâlâ hareketsiz" dediği son an; açık durağın süresini uzatır.
    /// - Parameter openingArrival: işleme bir durağın ortasından başlıyorsa önceden hesaplanmış varış anı.
    public func detect(_ pts: [RoutePoint], visits: [VisitRecord] = [], aliveUntil: Date? = nil, openingArrival: Date? = nil) -> [(stop: Stop, range: ClosedRange<Int>)] {
        var clusters: [Cluster] = []
        var i = 0
        while i < pts.count {
            let c = grow(pts, from: i, visits: visits, aliveUntil: aliveUntil)
            if c.departure.timeIntervalSince(pts[i].timestamp) >= config.minimumStay {
                let t = trimEdges(pts, c)
                if t.departure.timeIntervalSince(pts[t.first].timestamp) >= config.minimumStay {
                    clusters.append(t)
                    i = t.last + 1
                    continue
                }
            }
            i += 1
        }
        return merge(clusters, pts).map { c in
            let slice = pts[c.first...c.last]
            // Aynı yerdeki ölçümlerin saçılımı ile bildirilen doğruluktan kötü olanı göster.
            let spread = (slice.reduce(0) { $0 + pow(Geo.distance($1.coordinate, c.center), 2) } / Double(slice.count)).squareRoot()
            let best = slice.map(\.accuracy).min() ?? 0
            let stop = Stop(coordinate: c.center, arrival: arrival(pts, c, openingArrival), departure: c.departure,
                            accuracy: max(spread, best), departureEstimated: c.estimated, isOpen: c.open)
            return (stop, c.first...c.last)
        }
    }

    /// Son hareketli nokta ile ilk sabit nokta arası seyrekse varış, kalan yolun son hızla alınma süresinden bulunur.
    private func arrival(_ pts: [RoutePoint], _ c: Cluster, _ opening: Date?) -> Date {
        let first = pts[c.first].timestamp
        guard c.first > 0 else {
            if let o = opening, o < first, first.timeIntervalSince(o) <= 900 { return o }
            return first
        }
        let prev = pts[c.first - 1]
        let d = Geo.distance(prev.coordinate, c.center)
        guard first.timeIntervalSince(prev.timestamp) > 20, d <= config.inferenceDistance else { return first }
        return min(first, prev.timestamp.addingTimeInterval(d / max(prev.speed ?? 1.4, 1)))
    }

    private func reach(_ p: RoutePoint) -> Double { config.radius + min(50, p.accuracy * 0.5) }

    private func grow(_ pts: [RoutePoint], from s: Int, visits: [VisitRecord], aliveUntil: Date?) -> Cluster {
        var wsum = 0.0, lat = 0.0, lon = 0.0
        func add(_ p: RoutePoint) {
            let w = 1 / (p.accuracy * p.accuracy)
            wsum += w
            lat += p.coordinate.latitude * w
            lon += p.coordinate.longitude * w
        }
        add(pts[s])
        var last = s
        var firstOut: Int?
        var j = s + 1
        while j < pts.count {
            let center = Coordinate(lat / wsum, lon / wsum)
            if Geo.distance(center, pts[j].coordinate) <= reach(pts[j]) {
                // Uzun süre dışarıda kalıp dönmek ayrı bir ziyarettir.
                if let f = firstOut, pts[j].timestamp.timeIntervalSince(pts[f].timestamp) > 120 { break }
                add(pts[j])
                last = j
                firstOut = nil
            } else {
                if firstOut == nil { firstOut = j }
                let f = firstOut!
                // Çıkışı doğrula: en az 3 nokta ve 20 sn, ya da çok uzak iki nokta.
                let elapsed = pts[j].timestamp.timeIntervalSince(pts[f].timestamp)
                if j - f >= 2 && elapsed >= 20 { break }
                if j > f, Geo.distance(center, pts[j].coordinate) > 4 * reach(pts[j]) { break }
            }
            j += 1
        }
        let center = Coordinate(lat / wsum, lon / wsum)
        let lastTime = pts[last].timestamp
        guard let out = firstOut else {
            return Cluster(first: s, last: last, center: center, departure: max(lastTime, aliveUntil ?? lastTime), estimated: false, open: true)
        }
        var departure = lastTime, estimated = false
        let next = pts[out]
        if next.timestamp.timeIntervalSince(lastTime) > 60 {
            let visitEnd = visits.compactMap { v -> Date? in
                guard let d = v.departure, d > lastTime, d <= next.timestamp,
                      Geo.distance(v.coordinate, center) < 150 + v.accuracy else { return nil }
                return d
            }.max()
            let d = Geo.distance(center, next.coordinate)
            if let visitEnd {
                departure = visitEnd
                estimated = true
            } else if d <= config.inferenceDistance {
                departure = max(lastTime, next.timestamp.addingTimeInterval(-d / max(next.speed ?? 1.4, 1.0)))
                estimated = true
            }
        }
        return Cluster(first: s, last: last, center: center, departure: departure, estimated: estimated, open: false)
    }

    /// Dairenin içinde geçilen yaklaşma/uzaklaşma yolunu duraktan çıkarıp yolculuğa bırakır.
    /// Duran cihazın kayan ölçümleri (hız ≈ 0) durakta kalır.
    private func trimEdges(_ pts: [RoutePoint], _ c: Cluster) -> Cluster {
        var c = c
        // Merkezi yalnız duran ölçümlerden yeniden hesapla: yaklaşma noktaları daha hassas olduğundan merkezi kendine çeker.
        let still = pts[c.first...c.last].filter { ($0.speed ?? 0) <= 0.5 }
        if !still.isEmpty {
            var w = 0.0, lat = 0.0, lon = 0.0
            for p in still {
                let k = 1 / pow(max(10, p.accuracy), 2)
                w += k
                lat += p.coordinate.latitude * k
                lon += p.coordinate.longitude * k
            }
            c.center = Coordinate(lat / w, lon / w)
        }
        func inTransit(_ i: Int) -> Bool {
            let p = pts[i], d = Geo.distance(p.coordinate, c.center)
            guard let v = p.speed else { return d > max(25, p.accuracy) }
            return v > 0.5 && d > 5
        }
        var r = c
        while r.first < r.last, inTransit(r.first) { r.first += 1 }
        guard !c.open else { return r }
        while r.last > r.first, inTransit(r.last) { r.last -= 1 }
        if r.last < c.last, !(c.estimated && c.departure > pts[c.last].timestamp) {
            r.departure = pts[r.last].timestamp
            r.estimated = false
            // Son sabit nokta ile ilk hareketli nokta arasında sessizlik varsa ayrılış ikincisine yakındır.
            let next = pts[r.last + 1]
            if next.timestamp.timeIntervalSince(r.departure) > 60 {
                let d = Geo.distance(next.coordinate, c.center)
                r.departure = max(r.departure, next.timestamp.addingTimeInterval(-d / max(next.speed ?? 1.4, 1)))
                r.estimated = true
            }
        }
        return r
    }

    /// Aynı yerin GPS kayması nedeniyle bölünmüş parçalarını birleştirir.
    private func merge(_ cs: [Cluster], _ pts: [RoutePoint]) -> [Cluster] {
        var out: [Cluster] = []
        for c in cs {
            if var p = out.last {
                let between = pts[p.last...c.first]
                let wander = between.map { Geo.distance($0.coordinate, p.center) - $0.accuracy }.max() ?? 0
                let gap = pts[c.first].timestamp.timeIntervalSince(p.departure)
                if Geo.distance(p.center, c.center) <= config.radius * 1.5, wander <= config.radius * 3, gap <= 600 {
                    let n1 = Double(p.last - p.first + 1), n2 = Double(c.last - c.first + 1)
                    p.center = Geo.interpolate(p.center, c.center, n2 / (n1 + n2))
                    p.last = c.last
                    p.departure = c.departure
                    p.estimated = c.estimated
                    p.open = c.open
                    out[out.count - 1] = p
                    continue
                }
            }
            out.append(c)
        }
        return out
    }
}
