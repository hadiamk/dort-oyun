import Foundation
import TrackModels

/// Bir durak boyunca dikey hareketi zaman serisinden çıkarır; net rakım farkına bakmaz.
public struct FloorAnalyzer: Sendable {
    public var floorHeight = 3.0
    /// Hava kaynaklı basınç kayması ~0,002 m/sn'dir; merdiven ~0,2, asansör ~1 m/sn.
    public var minimumRate = 0.08
    public init(floorHeight: Double = 3.0) { self.floorHeight = floorHeight }

    /// Kaynak önceliği: barometre → adımsayar (çıkış+iniş) → HealthKit (yalnız çıkış). Hiçbiri yoksa nil: tahmin üretilmez.
    /// GPS rakımı bina içinde kat ayırt edemeyecek kadar gürültülü olduğundan kat sayımında kullanılmaz.
    public func analyze(stop: Stop, barometer: [ElevationSample], pedometer: [PedometerSample], flights: [HealthSample]) -> [FloorEvent]? {
        let a = stop.arrival, d = stop.departure
        let baro = barometer.filter { $0.kind == .barometricRelative && $0.timestamp >= a && $0.timestamp <= d }
        let runs = ElevationAnalyzer.sessions(baro)
        let covered = runs.reduce(0.0) { $0 + $1.last!.timestamp.timeIntervalSince($1.first!.timestamp) }
        let ped = pedometer.filter { $0.start >= a && $0.end <= d && $0.floorsAscended != nil }

        if covered >= 0.7 * stop.duration {
            var events = runs.flatMap(moves)
            if !ped.isEmpty {
                // Adımsayar merdiveni bağımsız ölçer: toplamlar uyuşuyorsa güven artar, çelişiyorsa azalır.
                let stairs = events.filter { !$0.likelyElevator }
                let up = stairs.reduce(0) { $0 + $1.floorsUp }, down = stairs.reduce(0) { $0 + ($1.floorsDown ?? 0) }
                let pu = ped.reduce(0) { $0 + ($1.floorsAscended ?? 0) }, pd = ped.reduce(0) { $0 + ($1.floorsDescended ?? 0) }
                let agree = abs(up - pu) <= 1 && abs(down - pd) <= 1
                for i in events.indices where !events[i].likelyElevator {
                    events[i].confidence = max(0.2, min(0.95, events[i].confidence + (agree ? 0.1 : -0.2)))
                }
            }
            return events
        }
        if !ped.isEmpty {
            return ped.filter { ($0.floorsAscended ?? 0) + ($0.floorsDescended ?? 0) > 0 }.map {
                FloorEvent(start: $0.start, end: $0.end, heightChange: nil, floorsUp: $0.floorsAscended ?? 0,
                           floorsDown: $0.floorsDescended, confidence: 0.6, method: .pedometer)
            }
        }
        let fl = HealthDeduplicator.deduplicated(flights.filter { $0.metric == .flightsClimbed && $0.start >= a && $0.end <= d })
        if !fl.isEmpty {
            return fl.map { FloorEvent(start: $0.start, end: $0.end, heightChange: nil, floorsUp: Int($0.value.rounded()),
                                       floorsDown: nil, confidence: 0.5, method: .healthKit) }
        }
        return nil
    }

    func moves(_ run: [ElevationSample]) -> [FloorEvent] {
        guard run.count >= 3 else { return [] }
        let v = ElevationAnalyzer.median(run.map(\.value), radius: 1)
        let t = run.map { $0.timestamp.timeIntervalSinceReferenceDate }

        // 1) ~10 sn pencerede dikey hız eşiği aşan anlar, aynı yönde ve ≤20 sn aralıkla birleştirilir (sahanlık).
        struct Span { var s: Int; var e: Int; var sign: Double }
        var spans: [Span] = []
        var j = 0
        for i in 0..<v.count {
            while j < i, t[i] - t[j] > 10 { j += 1 }
            let k = j == i ? max(0, i - 1) : j
            let dt = t[i] - t[k]
            guard dt >= 2 else { continue }
            let rate = (v[i] - v[k]) / dt
            guard abs(rate) >= minimumRate else { continue }
            let sign: Double = rate > 0 ? 1 : -1
            if let l = spans.last, l.sign == sign, t[k] - t[l.e] <= 20 {
                spans[spans.count - 1].e = i
            } else {
                spans.append(Span(s: k, e: i, sign: sign))
            }
        }
        // 2) Her aralığın uçlarını gerçek uç değerlere oturt, yüksekliği ölç.
        return spans.compactMap { sp in
            var s = sp.s, e = sp.e
            for i in sp.s...sp.e {
                if (v[i] - v[s]) * sp.sign < 0 { s = i }
            }
            for i in s...sp.e where (v[i] - v[e]) * sp.sign > 0 { e = i }
            guard e > s else { return nil }
            let h = v[e] - v[s]
            // Bir katın %75'inden azı kat sayılmaz (kapı/klima basınç darbesi, oturup kalkma).
            guard h * sp.sign >= 0.75 * floorHeight else { return nil }
            let floors = Swift.max(1, Int((abs(h) / floorHeight).rounded()))
            let dt = Swift.max(1, t[e] - t[s])
            let rate = abs(h) / dt
            if rate > 12 { return nil } // basınç darbesi
            let residual = abs(abs(h) / floorHeight - Double(floors)) / Double(floors)
            let conf = Swift.max(0.35, 0.8 - residual)
            return FloorEvent(start: run[s].timestamp, end: run[e].timestamp, heightChange: h,
                              floorsUp: h > 0 ? floors : 0, floorsDown: h < 0 ? floors : 0,
                              likelyElevator: rate > 0.6, confidence: conf, method: .barometer)
        }
    }
}
