import Foundation
@testable import TrackModels
@testable import TrackAnalysis

/// Tekrarlanabilir rastgelelik (SplitMix64).
struct SeededRNG: RandomNumberGenerator {
    var s: UInt64
    init(_ seed: UInt64) { s = seed }
    mutating func next() -> UInt64 {
        s &+= 0x9E3779B97F4A7C15
        var z = s
        z = (z ^ (z >> 30)) &* 0xBF58476D1CE4E5B9
        z = (z ^ (z >> 27)) &* 0x94D049BB133111EB
        return z ^ (z >> 31)
    }
    mutating func gauss(_ sd: Double) -> Double {
        let u = Double.random(in: 1e-12..<1, using: &self), v = Double.random(in: 0..<1, using: &self)
        return sd * (-2 * log(u)).squareRoot() * cos(2 * .pi * v)
    }
}

/// Bilinen gerçek bir hareketten zamanla ilintili hata içeren GPS ölçümleri üretir.
struct Simulator {
    var rng: SeededRNG
    var t = Date(timeIntervalSince1970: 1_798_268_400) // 26.12.2026 10:00 TSİ
    var truth = Coordinate(41.0370, 28.9850)
    var altitude = 80.0
    var points: [LocationPoint] = []
    var trueDistance = 0.0
    private var errE = 0.0, errN = 0.0

    init(seed: UInt64 = 1) { rng = SeededRNG(seed) }

    mutating func fix(speed: Double?, accuracy: Double) {
        // Gerçek GPS hatası beyaz gürültü değildir; yavaş gezinir.
        errE = 0.9 * errE + rng.gauss(accuracy * 0.25)
        errN = 0.9 * errN + rng.gauss(accuracy * 0.25)
        let c = Geo.offset(truth, east: errE, north: errN)
        points.append(LocationPoint(timestamp: t, coordinate: c, horizontalAccuracy: accuracy, altitude: altitude + rng.gauss(3),
                                    verticalAccuracy: 6, speed: speed.map { max(0, $0 + rng.gauss(0.15)) }))
    }
    mutating func move(speed: Double, seconds: Double, every: Double, heading: Double = 90, accuracy: Double = 6, climb: Double = 0, record: Bool = true) {
        var left = seconds
        while left > 0 {
            let dt = min(every, left)
            left -= dt
            t += dt
            let h = heading * .pi / 180
            truth = Geo.offset(truth, east: sin(h) * speed * dt, north: cos(h) * speed * dt)
            altitude += climb * dt
            trueDistance += speed * dt
            if record { fix(speed: speed, accuracy: accuracy) }
        }
    }
    mutating func stay(seconds: Double, every: Double, accuracy: Double = 15, record: Bool = true) {
        var left = seconds
        while left > 0 {
            let dt = min(every, left)
            left -= dt
            t += dt
            if record { fix(speed: 0, accuracy: accuracy) }
        }
    }
}

/// Barometre serisi: (hedef yükseklik, geçiş süresi, ardından bekleme).
func barometer(start: Date, session: String = "s", drift: Double = 0.002, seed: UInt64 = 7, noise: Double = 0.08,
               _ steps: [(to: Double, over: Double, hold: Double)]) -> [ElevationSample] {
    var r = SeededRNG(seed), out: [ElevationSample] = [], h = 0.0, t = 0.0
    func add(_ rng: inout SeededRNG) {
        out.append(.init(timestamp: start.addingTimeInterval(t), value: h + drift * t + rng.gauss(noise), session: session))
        t += 2
    }
    for s in steps {
        let from = h, t0 = t
        while t < t0 + s.over { h = from + (s.to - from) * (t - t0) / s.over; add(&r) }
        h = s.to
        let t1 = t
        while t < t1 + s.hold { add(&r) }
    }
    return out
}
