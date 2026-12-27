import XCTest
@testable import TrackModels
@testable import TrackAnalysis
@testable import TrackStore

final class StoreTests: XCTestCase {
    var dir: URL!
    override func setUpWithError() throws {
        dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    }
    override func tearDown() { try? FileManager.default.removeItem(at: dir) }
    func store(_ n: String = "a.db") throws -> TrackStore { try TrackStore(url: dir.appendingPathComponent(n)) }
    var cal: Calendar { var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(identifier: "Europe/Istanbul")!; return c }
    let far = Date(timeIntervalSince1970: 1e11)

    func days(_ n: Int, seed: UInt64 = 5) -> [LocationPoint] {
        var s = Simulator(seed: seed)
        for _ in 0..<n {
            s.stay(seconds: 1200, every: 60)
            s.move(speed: 13, seconds: 1500, every: 4)
            s.stay(seconds: 8 * 3600, every: 300, accuracy: 25)
            s.move(speed: 13, seconds: 1500, every: 4, heading: 270)
            s.stay(seconds: 53_400, every: 300, accuracy: 25)
        }
        return s.points
    }
    /// Saat/kimlik dışındaki içerik karşılaştırması
    func fingerprint(_ s: TrackStore) throws -> [String] {
        var out: [String] = []
        for t in try s.trips(.distantPast, far) { out.append("T \(t.start.timeIntervalSince1970) \(t.end.timeIntervalSince1970) \(Int(t.distance)) \(t.movement)") }
        for x in try s.stops(.distantPast, far, includePauses: true) { out.append("S \(x.arrival.timeIntervalSince1970) \(x.departure.timeIntervalSince1970) \(x.kind)") }
        return out
    }

    func testIncrementalEqualsFull() throws {
        let pts = days(6)
        let a = try store("a.db"), b = try store("b.db")
        for chunk in stride(from: 0, to: pts.count, by: 337) {
            try a.append(Array(pts[chunk..<min(pts.count, chunk + 337)]))
            try a.process()
        }
        try b.append(pts)
        try b.process()
        XCTAssertEqual(try b.trips(.distantPast, far).count, 12)
        // Yumuşatma, işlemenin başladığı noktadan kurulduğundan metre düzeyinde fark olabilir; yapı aynı olmalı.
        let ta = try a.trips(.distantPast, far), tb = try b.trips(.distantPast, far)
        XCTAssertEqual(ta.count, tb.count)
        for (x, y) in zip(ta, tb) {
            XCTAssertEqual(x.start.timeIntervalSince(y.start), 0, accuracy: 10)
            XCTAssertEqual(x.end.timeIntervalSince(y.end), 0, accuracy: 10)
            XCTAssertEqual(x.distance, y.distance, accuracy: 30)
        }
        XCTAssertEqual(try a.stops(.distantPast, far).count, try b.stops(.distantPast, far).count)
        let c = try b.counts()
        XCTAssertEqual(c.route + c.rejected, c.raw, "her ham nokta ya rotada ya da nedeniyle elenmiş")
        let once = try fingerprint(b)
        try b.process()
        XCTAssertEqual(once, try fingerprint(b), "yeniden işleme çoğaltmaz")
    }

    func testReportsQueriesAndClipping() throws {
        let s = try store()
        try s.append(days(3))
        try s.process()
        let d0 = cal.startOfDay(for: Simulator().t), d1 = cal.date(byAdding: .day, value: 1, to: d0)!, d2 = cal.date(byAdding: .day, value: 2, to: d0)!
        let r = try s.report(d1, d2)
        XCTAssertEqual(r.tripCount, 2)
        XCTAssertEqual(r.distance, 39_000, accuracy: 800)
        XCTAssertEqual(r.stopped + r.moving, 86_400, accuracy: 300, "gün: durak + hareket = 24 saat")
        XCTAssertNil(r.floorsUp, "ölçüm yok → 0 değil nil")
        XCTAssertEqual(r.distanceByMovement.keys.first, .vehicle)
        XCTAssertEqual(try s.stops(d1, d2, minimum: 1800).count, 3, "gece, iş, akşam")
        let p = try s.places(.distantPast, far)
        XCTAssertEqual(p.count, 2)
        XCTAssertEqual(p[0].visits, 4)
        XCTAssertEqual(try s.trips(from: p[0].coordinate, to: p[1].coordinate, radius: 200).count, 3)
        XCTAssertEqual(try s.trips(from: p[1].coordinate, to: p[0].coordinate, radius: 200).count, 3)
        XCTAssertEqual(try s.highestPoint(d1, d2)!.altitude!, 80, accuracy: 10)
        XCTAssertEqual(try s.days(calendar: cal).count, 4)
    }

    func testOverrideSurvivesReprocessing() throws {
        let s = try store()
        try s.append(days(2))
        try s.process()
        let t = try s.trips(.distantPast, far)[1]
        try s.setOverride(start: t.start, end: t.end, type: .cycling)
        try s.process()
        func now() throws -> Trip { try s.trips(.distantPast, far)[1] }
        XCTAssertEqual(try now().movement, .cycling)
        XCTAssertTrue(try now().isManualMovement)
        try s.invalidateAll()
        try s.process()
        XCTAssertEqual(try now().movement, .cycling)
        try s.setOverride(start: t.start, end: t.end, type: nil)
        try s.process()
        XCTAssertEqual(try now().movement, .vehicle)
    }

    func testDuplicatesIgnoredAndHealthImportIdempotent() throws {
        let s = try store()
        let pts = days(1)
        try s.append(pts); try s.append(pts)
        XCTAssertEqual(try s.counts().raw, pts.count)
        let t = Simulator().t
        let h = HealthSample(uuid: "x", metric: .steps, start: t, end: t + 60, value: 100, sourceName: "iPhone", sourceBundle: "p")
        try s.upsertHealth(samples: [h]); try s.upsertHealth(samples: [h])
        XCTAssertEqual(try s.healthTotal(.steps, t, t + 3600), 100)
        try s.upsertHealth(deleted: ["x"])
        XCTAssertNil(try s.healthTotal(.steps, t, t + 3600))
    }

    func testFloorsReachDatabase() throws {
        let s = try store()
        var sim = Simulator()
        let t = sim.t
        sim.stay(seconds: 3600, every: 30)
        try s.append(sim.points)
        try s.append(barometer(start: t, [(0, 0, 600), (9, 45, 1800), (0, 40, 1200)]))
        try s.process()
        let r = try s.report(t - 10, t + 4000)
        XCTAssertEqual(r.floorsUp, 3)
        XCTAssertEqual(r.floorsDown, 3)
    }

    func testBackupRestoreAndDelete() throws {
        let s = try store()
        try s.append(days(3))
        try s.process()
        let before = try fingerprint(s)
        let file = dir.appendingPathComponent("yedek.mytrack")
        try s.backup(to: file)
        try s.deleteEverything()
        XCTAssertEqual(try s.counts().raw, 0)
        try s.restore(from: file)
        XCTAssertEqual(try fingerprint(s), before)
        try s.append([LocationPoint(timestamp: far - 1000, coordinate: .init(41, 29), horizontalAccuracy: 5)])
        XCTAssertNotNil(try s.counts().last, "geri yüklemeden sonra yazılabilir")

        let junk = dir.appendingPathComponent("x.txt")
        try Data("merhaba".utf8).write(to: junk)
        XCTAssertThrowsError(try s.restore(from: junk)) { XCTAssertTrue($0 is StoreError) }

        let d1 = cal.date(byAdding: .day, value: 1, to: cal.startOfDay(for: Simulator().t))!, d2 = d1 + 86_400
        try s.deleteRange(d1, d2)
        try s.process()
        XCTAssertEqual(try s.rawPoints(d1, d2 - 1).count, 0)
        XCTAssertEqual(try s.trips(d1, d2).count, 0)
        XCTAssertGreaterThan(try s.trips(.distantPast, d1).count, 0)
        XCTAssertGreaterThan(try s.trips(d2, far - 5000).count, 0)
    }

    func testExports() throws {
        let s = try store()
        try s.append(days(1))
        try s.process()
        for f in Exporter.Format.allCases {
            let u = dir.appendingPathComponent(f.rawValue)
            try Exporter(store: s).export(f, .distantPast, far, to: u)
            let text = try String(contentsOf: u, encoding: .utf8)
            if f == .gpx {
                XCTAssertEqual(text.components(separatedBy: "<trkseg>").count, text.components(separatedBy: "</trkseg>").count)
                XCTAssertEqual(text.components(separatedBy: "<trkpt").count - 1, try s.counts().route)
                XCTAssertTrue(text.hasSuffix("</gpx>\n"))
            } else {
                let lines = text.split(separator: "\n")
                let cols = lines[0].split(separator: ",", omittingEmptySubsequences: false).count
                XCTAssertTrue(lines.allSatisfy { $0.split(separator: ",", omittingEmptySubsequences: false).count == cols })
                if f == .csvRaw { XCTAssertEqual(lines.count - 1, try s.counts().raw) }
            }
        }
    }

    /// Uçtan uca: 1 Hz GPS → kayıt kararı → veritabanı → analiz. Dururken GPS kapalı, uyanış gecikmeli.
    func testRecorderToDatabaseEndToEnd() throws {
        for seed in UInt64(1)...8 {
            let s = try store("e\(seed).db")
            var sim = Simulator(seed: seed), p = RecorderPolicy(), n = 0
            func flush() throws {
                var keep: [LocationPoint] = []
                for x in sim.points[n...] {
                    // Düşük güç kipinde yalnız kaba (hücresel) konum gelir.
                    var y = x
                    if p.state == .stationary { y.horizontalAccuracy = 1500; y.speed = nil }
                    if p.ingest(y) { keep.append(y) }
                }
                n = sim.points.count
                try s.append(keep)
            }
            p.activity(.init(start: sim.t, type: .walking, confidence: 2))
            sim.move(speed: 1.4, seconds: 900, every: 1, accuracy: 10); try flush()
            p.activity(.init(start: sim.t, type: .stationary, confidence: 2))
            sim.stay(seconds: 3 * 3600, every: 1, accuracy: 20); try flush()
            sim.move(speed: 1.4, seconds: 30, every: 1); try flush()          // algılayıcı 30 sn geç bildirir
            p.activity(.init(start: sim.t, type: .walking, confidence: 2))
            sim.move(speed: 1.4, seconds: 60, every: 1); try flush()
            p.activity(.init(start: sim.t, type: .vehicle, confidence: 2))
            sim.move(speed: 15, seconds: 1200, every: 1); try flush()
            p.activity(.init(start: sim.t, type: .stationary, confidence: 2))
            sim.stay(seconds: 1800, every: 1, accuracy: 20); try flush()
            try s.process(aliveUntil: sim.t)
            let r = try s.report(.distantPast, far)
            XCTAssertEqual(r.tripCount, 2, "seed \(seed)")
            XCTAssertEqual(r.distance, 1260 + 126 + 18_000, accuracy: 500, "seed \(seed)")
            let stays = try s.stops(.distantPast, far)
            XCTAssertEqual(stays.count, 2)
            XCTAssertEqual(stays[0].duration, 3 * 3600, accuracy: 90)
            XCTAssertEqual(stays[1].duration, 1800, accuracy: 60)
            XCTAssertLessThan(try s.counts().raw, 900, "14 bin saniyede nokta sayısı")
        }
    }

    /// Bir yıllık geçmiş: sürekli araç/yürüyüş yoğunluğunda ~365 gün.
    func testYearScale() throws {
        let s = try store()
        let pts = days(365)
        var t = Date()
        for i in stride(from: 0, to: pts.count, by: 20_000) { try s.append(Array(pts[i..<min(pts.count, i + 20_000)])) }
        let write = Date().timeIntervalSince(t); t = Date()
        try s.process()
        let process = Date().timeIntervalSince(t); t = Date()
        let r = try s.report(.distantPast, far)
        let report = Date().timeIntervalSince(t); t = Date()
        let mid = pts[pts.count / 2].timestamp
        _ = try s.routePoints(mid, mid + 86_400)
        let day = Date().timeIntervalSince(t); t = Date()
        try s.append([LocationPoint(timestamp: pts.last!.timestamp + 5, coordinate: pts.last!.coordinate, horizontalAccuracy: 5)])
        try s.process()
        let inc = Date().timeIntervalSince(t)
        print("ÖLÇEK nokta=\(pts.count) yazma=\(write) işleme=\(process) rapor=\(report) gün=\(day) artımlı=\(inc) boyut=\(s.fileSize())")
        XCTAssertEqual(r.tripCount, 730)
        XCTAssertLessThan(report, 1)
        XCTAssertLessThan(day, 0.5)
        XCTAssertLessThan(inc, 1)
    }
}
