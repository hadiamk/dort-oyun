import Foundation
import TrackModels

/// Haritada tek renkle çizilecek kesintisiz parça. Sadeleştirilmiş olsa da özgün dizinleri taşır;
/// böylece animasyon ilerlemesi çizgi üzerinde doğru yere düşer.
public struct RouteLine: Sendable {
    public var type: MovementType
    public var isGap: Bool
    public var indices: [Int]
    public var coordinates: [Coordinate]

    /// (k, oran): çizginin k. ve k+1. köşesi arasında çizilmiş kısım. nil: henüz başlamadı.
    public func progress(_ s: PlaybackState, in track: PlaybackTrack) -> (vertex: Int, fraction: Double)? {
        guard s.index >= indices[0] else { return nil }
        guard s.index < indices[indices.count - 1] else { return (indices.count - 1, 0) }
        var lo = 0, hi = indices.count
        while lo < hi { let m = (lo + hi) / 2; if indices[m] <= s.index { lo = m + 1 } else { hi = m } }
        let k = lo - 1
        let a = indices[k], b = indices[k + 1]
        let total = track.cumulative[b] - track.cumulative[a]
        let f = total > 0 ? (s.distance - track.cumulative[a]) / total : (Double(s.index - a) + s.fraction) / Double(b - a)
        return (k, max(0, min(1, f)))
    }
}

extension PlaybackTrack {
    public func lines(tolerance: Double) -> [RouteLine] {
        let stays = stops.filter { $0.kind == .stay }
        var out: [RouteLine] = []
        var cur: (type: MovementType, gap: Bool, idx: [Int])?
        func flush() {
            guard let c = cur else { return }
            cur = nil
            let coords = c.idx.map { points[$0].coordinate }
            let keep = Geo.simplify(coords, tolerance: tolerance)
            out.append(RouteLine(type: c.type, isGap: c.gap, indices: keep.map { c.idx[$0] }, coordinates: keep.map { coords[$0] }))
        }
        var s = 0
        for i in points.indices.dropLast() {
            let a = points[i], b = points[i + 1]
            while s < stays.count, stays[s].departure <= a.timestamp { s += 1 }
            // Durak içi titreşim çizilmez.
            if s < stays.count, a.timestamp >= stays[s].arrival, b.timestamp <= stays[s].departure { flush(); continue }
            let quietStay = s < stays.count && stays[s].arrival <= a.timestamp && stays[s].departure < b.timestamp
            let gap = b.gapBefore && !(quietStay && Geo.distance(a.coordinate, b.coordinate) < 500)
            let type = movement(at: a.timestamp.addingTimeInterval(b.timestamp.timeIntervalSince(a.timestamp) * 0.9))
            if let c = cur, c.type != type || c.gap != gap { flush() }
            if cur == nil { cur = (type, gap, [i]) }
            cur!.idx.append(i + 1)
        }
        flush()
        return out
    }
}
