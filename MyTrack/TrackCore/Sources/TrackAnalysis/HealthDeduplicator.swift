import Foundation
import TrackModels

/// iPhone ve Apple Watch aynı adımı ayrı ayrı yazar. Zaman çizgisinin her anı yalnızca tek kaynaktan sayılır.
public enum HealthDeduplicator {
    /// Öncelikli kaynak saat; örtüşen diğer örneklerden yalnızca açıkta kalan zaman parçaları,
    /// değerleri süreyle orantılı olarak döner.
    public static func deduplicated(_ samples: [HealthSample]) -> [HealthSample] {
        var out: [HealthSample] = []
        var seen = Set<String>()
        for metric in HealthMetric.allCases {
            let unique = samples.filter { $0.metric == metric && seen.insert($0.uuid).inserted }
            // Aynı kaynağın kendi örnekleri birbirini elemez.
            var bySource = Dictionary(grouping: unique, by: \.sourceBundle).map { $0.value.sorted { $0.start < $1.start } }
            bySource.sort {
                if $0[0].isWatch != $1[0].isWatch { return $0[0].isWatch }
                let a = $0.reduce(0) { $0 + $1.value }, b = $1.reduce(0) { $0 + $1.value }
                return a != b ? a > b : $0[0].sourceBundle < $1[0].sourceBundle
            }
            var cover: [(Double, Double)] = []
            for group in bySource {
                for s in group {
                    let a = s.start.timeIntervalSinceReferenceDate, b = s.end.timeIntervalSinceReferenceDate
                    let len = b - a
                    if len <= 0 {
                        if !contains(cover, a) { out.append(s) }
                        continue
                    }
                    for (x, y) in uncovered(cover, a, b) {
                        var c = s
                        c.start = Date(timeIntervalSinceReferenceDate: x)
                        c.end = Date(timeIntervalSinceReferenceDate: y)
                        c.value = s.value * (y - x) / len
                        out.append(c)
                    }
                }
                cover = union(cover + group.map { ($0.start.timeIntervalSinceReferenceDate, $0.end.timeIntervalSinceReferenceDate) })
            }
        }
        return out.sorted { $0.start < $1.start }
    }

    /// Aralıktaki toplam; sınırda kalan örnekler süre oranında paylaştırılır. Hiç veri yoksa nil (0 değil).
    public static func total(_ samples: [HealthSample], _ metric: HealthMetric, from: Date, to: Date) -> Double? {
        let s = deduplicated(samples.filter { $0.metric == metric && $0.start < to && $0.end >= from })
        guard !s.isEmpty else { return nil }
        return s.reduce(0) { r, x in
            let len = x.end.timeIntervalSince(x.start)
            guard len > 0 else { return r + (x.start >= from ? x.value : 0) }
            return r + x.value * max(0, min(x.end, to).timeIntervalSince(max(x.start, from))) / len
        }
    }

    private static func union(_ v: [(Double, Double)]) -> [(Double, Double)] {
        var out: [(Double, Double)] = []
        for x in v.sorted(by: { $0.0 < $1.0 }) {
            if let l = out.last, x.0 <= l.1 { out[out.count - 1].1 = max(l.1, x.1) } else { out.append(x) }
        }
        return out
    }
    /// b'den önce başlayan ilk aday için ikili arama; `cover` sıralı ve ayrıktır.
    private static func firstIndex(_ c: [(Double, Double)], endingAfter a: Double) -> Int {
        var lo = 0, hi = c.count
        while lo < hi { let m = (lo + hi) / 2; if c[m].1 <= a { lo = m + 1 } else { hi = m } }
        return lo
    }
    private static func uncovered(_ c: [(Double, Double)], _ a: Double, _ b: Double) -> [(Double, Double)] {
        var out: [(Double, Double)] = [], x = a, i = firstIndex(c, endingAfter: a)
        while i < c.count, c[i].0 < b {
            if c[i].0 > x { out.append((x, c[i].0)) }
            x = max(x, c[i].1)
            i += 1
        }
        if x < b { out.append((x, b)) }
        return out
    }
    private static func contains(_ c: [(Double, Double)], _ a: Double) -> Bool {
        let i = firstIndex(c, endingAfter: a)
        return i < c.count && c[i].0 <= a
    }
}
