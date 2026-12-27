import Foundation
import TrackModels

public struct ElevationSummary: Sendable, Equatable {
    public var source: ElevationSource = .none
    public var ascent: Double?
    public var descent: Double?
    /// Mutlak rakımlar yalnızca GPS'ten gelir.
    public var start: Double?
    public var end: Double?
    public var min: Double?
    public var max: Double?
}

public enum ElevationAnalyzer {
    /// Eşik (histerezis) altındaki dalgalanmayı gürültü sayarak çıkış ve inişi ayrı toplar.
    public static func climb(_ v: [Double], threshold: Double) -> (up: Double, down: Double) {
        guard var ref = v.first else { return (0, 0) }
        var up = 0.0, down = 0.0
        for x in v {
            if x - ref >= threshold { up += x - ref; ref = x }
            else if ref - x >= threshold { down += ref - x; ref = x }
        }
        return (up, down)
    }

    public static func median(_ v: [Double], radius r: Int) -> [Double] {
        v.indices.map { i in
            let w = v[Swift.max(0, i - r)...Swift.min(v.count - 1, i + r)].sorted()
            return w[w.count / 2]
        }
    }

    public static func analyze(_ pts: ArraySlice<RoutePoint>, barometer: [ElevationSample]) -> ElevationSummary {
        var s = ElevationSummary()
        guard let f = pts.first?.timestamp, let l = pts.last?.timestamp, l > f else { return s }
        let gps = pts.compactMap { p -> Double? in
            guard let a = p.altitude, let acc = p.verticalAccuracy, acc > 0, acc <= 20 else { return nil }
            return a
        }
        if gps.count >= 5 {
            let m = median(gps, radius: 2)
            s.start = m.first
            s.end = m.last
            s.min = m.min()
            s.max = m.max()
        }
        let baro = barometer.filter { $0.kind == .barometricRelative && $0.timestamp >= f && $0.timestamp <= l }
        if let coverage = coverage(baro), coverage / l.timeIntervalSince(f) >= 0.8 {
            var up = 0.0, down = 0.0
            for run in sessions(baro) {
                let c = climb(median(run.map(\.value), radius: 2), threshold: 1.5)
                up += c.up
                down += c.down
            }
            s.source = .barometer
            s.ascent = up
            s.descent = down
        } else if gps.count >= 5, Double(gps.count) >= 0.5 * Double(pts.count) {
            let c = climb(median(gps, radius: 3), threshold: 10)
            s.source = .gps
            s.ascent = c.up
            s.descent = c.down
        }
        return s
    }

    static func sessions(_ b: [ElevationSample]) -> [[ElevationSample]] {
        var out: [[ElevationSample]] = []
        for x in b.sorted(by: { $0.timestamp < $1.timestamp }) {
            if let l = out.last?.last, l.session == x.session, x.timestamp.timeIntervalSince(l.timestamp) <= 120 {
                out[out.count - 1].append(x)
            } else { out.append([x]) }
        }
        return out
    }

    private static func coverage(_ b: [ElevationSample]) -> TimeInterval? {
        guard !b.isEmpty else { return nil }
        return sessions(b).reduce(0) { $0 + $1.last!.timestamp.timeIntervalSince($1.first!.timestamp) }
    }
}
