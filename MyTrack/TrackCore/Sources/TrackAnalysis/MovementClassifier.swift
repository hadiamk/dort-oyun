import Foundation
import TrackModels

public struct MovementEvidence: Sendable {
    public var activities: [ActivitySample]
    public var pedometer: [PedometerSample]
    public var workouts: [WorkoutRecord]
    public init(activities: [ActivitySample] = [], pedometer: [PedometerSample] = [], workouts: [WorkoutRecord] = []) {
        self.activities = activities.sorted { $0.start < $1.start }
        self.pedometer = pedometer.sorted { $0.start < $1.start }
        self.workouts = workouts
    }
}

/// GPS hızı, CoreMotion aktivitesi, adım temposu ve antrenman kayıtlarını puanlayarak hareket türünü tahmin eder.
public struct MovementClassifier: Sendable {
    public var window: TimeInterval = 60
    public init() {}
    static let types: [MovementType] = [.walking, .running, .cycling, .vehicle]

    public func classify(_ pts: ArraySlice<RoutePoint>, evidence: MovementEvidence) -> [MovementClassification] {
        guard let first = pts.first, let last = pts.last, last.timestamp > first.timestamp else { return [] }
        struct Win { var start: Date; var end: Date; var scores: [Double]; var certainty: Double; var speed: Double }
        var wins: [Win] = []
        var i = pts.startIndex
        while i < pts.endIndex - 1 {
            let start = pts[i].timestamp
            var j = i + 1
            while j < pts.endIndex - 1, pts[j].timestamp.timeIntervalSince(start) < window { j += 1 }
            let end = pts[j].timestamp
            let (scores, certainty, speed) = score(pts[i...j], start, end, evidence)
            wins.append(Win(start: start, end: end, scores: scores, certainty: certainty, speed: speed))
            i = j
        }
        // Komşu pencerelerle yumuşat: kırmızı ışıkta duran araç "yürüyüş" olmasın.
        var segs: [MovementClassification] = []
        for k in wins.indices {
            var sum = [Double](repeating: 0, count: 4)
            var cert = 0.0, wt = 0.0
            for n in max(0, k - 2)...min(wins.count - 1, k + 2) {
                let w = [1.0, 0.6, 0.3][abs(n - k)] * (wins[n].speed < 0.5 ? 0.3 : 1)
                for t in 0..<4 { sum[t] += wins[n].scores[t] * w }
                cert += wins[n].certainty * w
                wt += w
            }
            let total = sum.reduce(0, +)
            let best = sum.indices.max { sum[$0] < sum[$1] }!
            let share = total > 0 ? sum[best] / total : 0
            let type: MovementType = total > 0 ? Self.types[best] : .unknown
            let conf = share * cert / wt
            if var s = segs.last, s.type == type {
                let a = s.end.timeIntervalSince(s.start), b = wins[k].end.timeIntervalSince(wins[k].start)
                s.confidence = (s.confidence * a + conf * b) / max(a + b, 1)
                s.end = wins[k].end
                segs[segs.count - 1] = s
            } else {
                segs.append(.init(start: wins[k].start, end: wins[k].end, type: type, confidence: conf))
            }
        }
        return absorbShort(segs)
    }

    /// 2 dakikadan kısa parçaları daha uzun komşuya katar.
    private func absorbShort(_ input: [MovementClassification]) -> [MovementClassification] {
        var s = input
        while s.count > 1, let k = s.indices.min(by: { s[$0].end.timeIntervalSince(s[$0].start) < s[$1].end.timeIntervalSince(s[$1].start) }),
              s[k].end.timeIntervalSince(s[k].start) < 120 {
            let left = k > 0 ? s[k - 1].end.timeIntervalSince(s[k - 1].start) : -1
            let right = k < s.count - 1 ? s[k + 1].end.timeIntervalSince(s[k + 1].start) : -1
            if left >= right { s[k - 1].end = s[k].end } else { s[k + 1].start = s[k].start }
            s.remove(at: k)
            var n = 1
            while n < s.count {
                if s[n].type == s[n - 1].type {
                    let a = s[n - 1].end.timeIntervalSince(s[n - 1].start), b = s[n].end.timeIntervalSince(s[n].start)
                    s[n - 1].confidence = (s[n - 1].confidence * a + s[n].confidence * b) / max(a + b, 1)
                    s[n - 1].end = s[n].end
                    s.remove(at: n)
                } else { n += 1 }
            }
        }
        return s
    }

    private func score(_ p: ArraySlice<RoutePoint>, _ start: Date, _ end: Date, _ ev: MovementEvidence) -> ([Double], Double, Double) {
        var speeds: [Double] = []
        for i in (p.startIndex + 1)..<p.endIndex {
            let dt = p[i].timestamp.timeIntervalSince(p[i - 1].timestamp)
            speeds.append(p[i].speed ?? Geo.distance(p[i - 1].coordinate, p[i].coordinate) / max(dt, 0.5))
        }
        speeds.sort()
        let v = speeds[speeds.count / 2]
        let peak = speeds[min(speeds.count - 1, speeds.count * 9 / 10)]
        func ramp(_ x: Double, _ a: Double, _ b: Double) -> Double { max(0, min(1, (x - a) / (b - a))) }
        // GPS hızının her türe uygunluğu
        var s = [
            (1 - ramp(v, 1.9, 2.6)) * (1 - ramp(peak, 3, 5)),
            ramp(v, 1.8, 2.5) * (1 - ramp(v, 4.5, 6)) * (1 - ramp(peak, 6, 8)),
            ramp(v, 2, 4) * (1 - ramp(v, 8, 11)) * (1 - ramp(peak, 12, 15)) * 0.8,
            max(ramp(v, 5, 10), ramp(peak, 8, 13)) + 0.05
        ].map { $0 + 0.02 }
        var certainty = 0.65 // yalnız GPS

        var support = [Double](repeating: 0, count: 4), covered = 0.0
        for k in overlappingActivities(ev.activities, start, end) {
            let a = ev.activities[k]
            let aEnd = k + 1 < ev.activities.count ? ev.activities[k + 1].start : a.start.addingTimeInterval(600)
            let o = min(aEnd, end).timeIntervalSince(max(a.start, start))
            guard o > 0, let t = Self.types.firstIndex(of: a.type) else { continue }
            let w = [0.3, 0.6, 1.0][max(0, min(2, a.confidence))]
            support[t] += w * o
            covered += o
        }
        if covered > 0 {
            let span = max(1, end.timeIntervalSince(start))
            for t in 0..<4 { s[t] *= 1 + 5 * support[t] / span }
            certainty += 0.25 * min(1, covered / span)
        }

        var steps = 0.0, pedCover = 0.0
        for q in ev.pedometer where q.start < end && q.end > start {
            let o = min(q.end, end).timeIntervalSince(max(q.start, start))
            let len = max(1, q.end.timeIntervalSince(q.start))
            // Uzun aralıklar dakikalık tempo hakkında bilgi vermez.
            if len > 600 { continue }
            steps += Double(q.steps) * o / len
            pedCover += o
        }
        if pedCover > 30 {
            let cadence = steps / pedCover * 60
            if cadence > 60 {
                s[0] *= 3
                s[1] *= cadence > 135 ? 4 : 1.2
                s[2] *= 0.3
                s[3] *= 0.2
            } else if cadence < 15, v > 1.0 {
                s[0] *= 0.15
                s[1] *= 0.1
            }
            certainty += 0.1
        }
        for w in ev.workouts where w.start < end && w.end > start {
            if let t = Self.types.firstIndex(of: w.movement) { s[t] *= 8; certainty += 0.1 }
        }
        return (s, min(0.97, certainty), v)
    }

    private func overlappingActivities(_ a: [ActivitySample], _ start: Date, _ end: Date) -> Range<Int> {
        guard !a.isEmpty else { return 0..<0 }
        func lower(_ t: Date) -> Int {
            var lo = 0, hi = a.count
            while lo < hi { let m = (lo + hi) / 2; if a[m].start < t { lo = m + 1 } else { hi = m } }
            return lo
        }
        let from = max(0, lower(start) - 1), to = lower(end)
        return from..<max(from, to)
    }
}
