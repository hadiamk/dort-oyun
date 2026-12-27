import Foundation
import TrackModels

public struct RouteMetrics: Sendable, Equatable {
    public var distance = 0.0
    public var gapDistance = 0.0
    public var moving: TimeInterval = 0
    public var paused: TimeInterval = 0
    public var unknown: TimeInterval = 0
    public var maxSpeed: Double?
    /// (başlangıç, bitiş) dizinleri: yolculuk içi kısa duraklamalar.
    public var pauses: [ClosedRange<Int>] = []

    /// Noktalar arasındaki segmentleri toplar. Doğruluğun altındaki titreşim mesafeye eklenmez.
    public static func compute(_ pts: ArraySlice<RoutePoint>, minimumPause: TimeInterval = 60) -> RouteMetrics {
        var m = RouteMetrics()
        guard let f = pts.indices.first, pts.count > 1 else { return m }
        var anchor = f
        var pauseStart: Int?
        var speeds: [Double] = []

        func closePause(at i: Int) {
            guard let s = pauseStart else { return }
            pauseStart = nil
            let d = pts[i].timestamp.timeIntervalSince(pts[s].timestamp)
            if d >= minimumPause { m.pauses.append(s...i) }
        }

        for i in (f + 1)..<pts.endIndex {
            let a = pts[i - 1], b = pts[i]
            let dt = b.timestamp.timeIntervalSince(a.timestamp)
            if b.gapBefore {
                closePause(at: i - 1)
                m.distance += Geo.distance(pts[anchor].coordinate, a.coordinate)
                m.gapDistance += Geo.distance(a.coordinate, b.coordinate)
                m.unknown += dt
                anchor = i
                continue
            }
            let d = Geo.distance(pts[anchor].coordinate, b.coordinate)
            if d >= max(5, min(20, b.accuracy * 0.5)) || i == pts.endIndex - 1 {
                m.distance += d
                anchor = i
            }
            let v = b.speed ?? Geo.distance(a.coordinate, b.coordinate) / max(dt, 0.5)
            if v < 0.5 {
                m.paused += dt
                if pauseStart == nil { pauseStart = i - 1 }
            } else {
                m.moving += dt
                closePause(at: i - 1)
            }
            // Maksimum hız: yalnızca iyi doğrulukta, konum farkıyla da desteklenen Doppler hızı.
            if let s = b.speed, b.accuracy <= 30 {
                let implied = (Geo.distance(a.coordinate, b.coordinate) + a.accuracy + b.accuracy) / max(dt, 0.5)
                if s <= implied { speeds.append(s) }
            }
        }
        closePause(at: pts.endIndex - 1)
        // Tek ölçümlük tepe güvenilir değildir: ardışık üç ölçümün ortancalarının en büyüğü.
        if speeds.count >= 3 {
            var best = 0.0
            for i in 2..<speeds.count { best = max(best, speeds[(i - 2)...i].sorted()[1]) }
            m.maxSpeed = best
        }
        return m
    }
}
