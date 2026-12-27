#if DEBUG
import Foundation
import TrackModels
import TrackStore

/// Yalnızca hata ayıklama derlemesinde, `-demo` ile ve ayrı veritabanında: simülatörde ekranları denemek için.
enum DemoData {
    static func fill(_ store: TrackStore) throws {
        let cal = Calendar.current
        let today = cal.startOfDay(for: Date())
        for back in stride(from: 9, through: 1, by: -1) {
            try day(store, cal.date(byAdding: .day, value: -back, to: today)!, back)
        }
        try store.process()
    }

    private static func day(_ store: TrackStore, _ midnight: Date, _ n: Int) throws {
        var t = midnight.addingTimeInterval(8 * 3600), pts: [LocationPoint] = [], ped: [PedometerSample] = [], act: [ActivitySample] = []
        let home = Coordinate(41.0422, 29.0067), work = Coordinate(41.0776, 29.0230), park = Coordinate(41.0700, 29.0145)
        var here = home
        func fix(_ c: Coordinate, _ v: Double, _ acc: Double) {
            let c2 = Geo.offset(c, east: .random(in: -3...3), north: .random(in: -3...3))
            let alt = 60 + (c.latitude - home.latitude) * 1500 + 15 * sin(c.longitude * 900)
            pts.append(.init(timestamp: t, coordinate: c2, horizontalAccuracy: acc, altitude: alt + .random(in: -1.5...1.5), verticalAccuracy: 6, speed: v, source: .simulated))
        }
        func stay(_ minutes: Double) {
            act.append(.init(start: t, type: .stationary, confidence: 2))
            for _ in 0..<Int(minutes) { t += 60; fix(here, 0, 18) }
        }
        func go(_ to: Coordinate, _ v: Double, _ type: MovementType, _ every: Double) {
            act.append(.init(start: t, type: type, confidence: 2))
            let from = here, d = Geo.distance(from, to), start = t
            var x = 0.0
            while x < d {
                let speed = v * (0.75 + 0.35 * sin(x / 180))
                x = min(d, x + speed * every)
                t += every
                let f = x / d, side = sin(f * .pi * 3) * d * 0.06
                let b = (Geo.bearing(from, to) + 90) * .pi / 180
                here = Geo.offset(Geo.interpolate(from, to, f), east: sin(b) * side, north: cos(b) * side)
                fix(here, speed, 6)
            }
            var m = start
            while m < t { ped.append(.init(start: m, end: m + 60, steps: type == .walking ? 108 : 0)); m += 60 }
        }
        stay(35)
        go(work, 11, .vehicle, 4)
        let arrive = t
        stay(n % 3 == 0 ? 200 : 240)
        go(park, 1.35, .walking, 6)
        stay(40)
        go(work, 4.8, .cycling, 4)
        stay(180)
        go(home, 9, .vehicle, 4)
        stay(90)
        try store.append(pts)
        try store.append(ped)
        try store.append(act)
        var e: [ElevationSample] = []
        for i in 0..<5800 {
            let s = Double(i) * 2, h = s < 120 ? 0 : s < 165 ? (s - 120) / 5 : s < 9000 ? 9 : s < 9040 ? 9 - (s - 9000) * 0.225 : 0
            e.append(.init(timestamp: arrive + s, value: h + .random(in: -0.1...0.1), session: "demo\(n)"))
        }
        try store.append(e)
        try store.upsertHealth(samples: [
            .init(uuid: "s\(n)", metric: .steps, start: midnight + 28_800, end: midnight + 72_000, value: 6400 + Double(n) * 310, sourceName: "Demo", sourceBundle: "demo"),
            .init(uuid: "d\(n)", metric: .walkingRunningDistance, start: midnight + 28_800, end: midnight + 72_000, value: 4700 + Double(n) * 200, sourceName: "Demo", sourceBundle: "demo")
        ])
    }
}
#endif
