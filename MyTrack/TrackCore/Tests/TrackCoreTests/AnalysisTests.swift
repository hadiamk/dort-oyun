import XCTest
@testable import TrackModels
@testable import TrackAnalysis

final class AnalysisTests: XCTestCase {
    let analyzer = TrackAnalyzer()

    /// Durak → 20 dk araç → 2 sa durak → 15 dk yürüyüş → durak
    func day(seed: UInt64) -> (Simulator, drive: Double, walk: Double) {
        var s = Simulator(seed: seed)
        s.stay(seconds: 900, every: 30)
        s.trueDistance = 0
        s.move(speed: 14, seconds: 600, every: 4)
        s.move(speed: 0, seconds: 90, every: 4)  // kırmızı ışık
        s.move(speed: 16, seconds: 600, every: 4, heading: 0)
        let drive = s.trueDistance
        s.stay(seconds: 7200, every: 60, accuracy: 30)
        s.trueDistance = 0
        s.move(speed: 1.4, seconds: 900, every: 6, heading: 45)
        let walk = s.trueDistance
        s.stay(seconds: 1200, every: 60)
        return (s, drive, walk)
    }

    func testDayStructureAcrossSeeds() {
        for seed in UInt64(1)...20 {
            let (s, drive, walk) = day(seed: seed)
            let o = analyzer.run(.init(raw: s.points))
            XCTAssertEqual(o.trips.count, 2, "seed \(seed)")
            XCTAssertEqual(o.stops.count, 3, "seed \(seed)")
            guard o.trips.count == 2, o.stops.count == 3 else { continue }
            XCTAssertEqual(o.trips[0].trip.distance, drive, accuracy: drive * 0.03)
            XCTAssertEqual(o.trips[1].trip.distance, walk, accuracy: walk * 0.08)
            XCTAssertEqual(o.trips[0].trip.movement, .vehicle)
            XCTAssertEqual(o.trips[1].trip.movement, .walking)
            XCTAssertEqual(o.stops[1].stop.duration, 7200, accuracy: 120)
            XCTAssertEqual(o.trips[0].pauses.count, 1, "kırmızı ışık, seed \(seed)")
            XCTAssertEqual(o.trips[0].trip.maxSpeed!, 16, accuracy: 1)
            XCTAssertEqual(o.trips[0].trip.pausedDuration, 90, accuracy: 15)
        }
    }

    func testLongStayWithDriftNeverCreatesTrip() {
        for seed in UInt64(1)...30 {
            var s = Simulator(seed: seed)
            s.stay(seconds: 8 * 3600, every: 45, accuracy: 35)
            let o = analyzer.run(.init(raw: s.points))
            XCTAssertEqual(o.trips.count, 0, "seed \(seed)")
            XCTAssertEqual(o.stops.count, 1, "seed \(seed)")
        }
    }

    func testSilentLowPowerStayIsInferred() {
        // Sabitken GPS kapalı: varıştan 2 dk sonra 3 saat hiç nokta yok, sonra 120 m ötede uyanış.
        var s = Simulator()
        s.move(speed: 12, seconds: 300, every: 4)
        s.stay(seconds: 120, every: 5)
        s.stay(seconds: 3 * 3600, every: 60, record: false)
        s.move(speed: 1.4, seconds: 86, every: 86, record: false)
        s.move(speed: 1.4, seconds: 600, every: 6)
        let o = analyzer.run(.init(raw: s.points))
        XCTAssertEqual(o.stops.count, 1)
        XCTAssertEqual(o.trips.count, 2)
        XCTAssertEqual(o.stops[0].stop.duration, 3 * 3600 + 120, accuracy: 60)
        XCTAssertTrue(o.stops[0].stop.departureEstimated)
        XCTAssertLessThan(o.trips[1].trip.duration, 800)
    }

    func testSpikesAndJumpsAreRejectedButRawSurvives() {
        var s = Simulator()
        s.move(speed: 1.4, seconds: 1200, every: 5)
        let truth = s.trueDistance
        for i in stride(from: 20, to: 220, by: 25) {
            s.points[i].coordinate = Geo.offset(s.points[i].coordinate, east: 900, north: -1500)
        }
        s.points[100].coordinate = Geo.offset(s.points[100].coordinate, east: 50_000, north: 0)
        for i in s.points.indices { s.points[i].id = Int64(i) }
        let o = analyzer.run(.init(raw: s.points))
        XCTAssertEqual(o.points.count + o.rejected.count, s.points.count)
        XCTAssertGreaterThanOrEqual(o.rejected.count, 9)
        XCTAssertEqual(o.trips.count, 1)
        XCTAssertEqual(o.trips[0].trip.distance, truth, accuracy: truth * 0.08)
        XCTAssertLessThan(o.trips[0].trip.maxSpeed!, 2.5)
    }

    func testWrongFirstFixRecovers() {
        var s = Simulator()
        s.move(speed: 14, seconds: 400, every: 4)
        s.points[0].coordinate = Geo.offset(s.points[0].coordinate, east: 40_000, north: 40_000)
        let o = analyzer.run(.init(raw: s.points))
        XCTAssertEqual(o.trips.count, 1)
        XCTAssertEqual(o.trips.first?.trip.distance ?? 0, 5600, accuracy: 300)
    }

    func testSignalLossIsNotCountedAsMeasuredDistance() {
        var s = Simulator()
        s.move(speed: 15, seconds: 300, every: 4)
        s.move(speed: 15, seconds: 400, every: 4, record: false) // tünel: 6 km
        s.move(speed: 15, seconds: 300, every: 4)
        let o = analyzer.run(.init(raw: s.points))
        XCTAssertEqual(o.trips.count, 1)
        let t = o.trips[0].trip
        XCTAssertEqual(t.distance, 9000, accuracy: 250)
        XCTAssertEqual(t.gapDistance, 6000, accuracy: 120)
        XCTAssertEqual(t.unknownDuration, 404, accuracy: 10)
        XCTAssertEqual(t.averageSpeed!, 15, accuracy: 0.6)
    }

    func testMovementTypesUseAllEvidence() {
        func classify(_ v: Double, _ ev: MovementEvidence) -> Trip {
            var s = Simulator(seed: 3)
            s.move(speed: v, seconds: 900, every: 5)
            return analyzer.run(.init(raw: s.points, evidence: ev)).trips[0].trip
        }
        let t0 = Simulator().t
        func ped(_ perMinute: Int) -> [PedometerSample] {
            (0..<16).map { .init(start: t0 + Double($0) * 60, end: t0 + Double($0 + 1) * 60, steps: perMinute) }
        }
        func act(_ m: MovementType) -> [ActivitySample] { (0..<4).map { .init(start: t0 + Double($0) * 240, type: m, confidence: 2) } }

        let walk = classify(1.4, .init(activities: act(.walking), pedometer: ped(105)))
        XCTAssertEqual(walk.movement, .walking)
        XCTAssertGreaterThan(walk.confidence, 0.75)
        XCTAssertEqual(classify(3.0, .init(activities: act(.running), pedometer: ped(160))).movement, .running)
        XCTAssertEqual(classify(5.0, .init(activities: act(.cycling), pedometer: ped(0))).movement, .cycling)
        XCTAssertEqual(classify(25, .init()).movement, .vehicle)
        // Yavaş trafik: hız yürüyüşe benzer, adım yok ve algılayıcı araç diyor.
        XCTAssertEqual(classify(2.0, .init(activities: act(.vehicle), pedometer: ped(0))).movement, .vehicle)
        // Kanıt yalnız GPS iken güven "yüksek" gösterilmez.
        XCTAssertLessThan(classify(1.4, .init()).confidence, 0.75)
        let w = WorkoutRecord(uuid: "w", activityName: "Bisiklet", movement: .cycling, start: t0, end: t0 + 900, duration: 900, energy: nil, distance: nil, sourceName: "Watch")
        XCTAssertEqual(classify(5.0, .init(workouts: [w])).movement, .cycling)
    }

    func testMixedTripIsSegmented() {
        var s = Simulator()
        s.move(speed: 1.4, seconds: 420, every: 5)
        s.move(speed: 14, seconds: 600, every: 4)
        let o = analyzer.run(.init(raw: s.points))
        XCTAssertEqual(o.trips.count, 1)
        XCTAssertEqual(o.trips[0].segments.map(\.type), [.walking, .vehicle])
        XCTAssertEqual(o.trips[0].trip.movement, .vehicle)
    }

    func testNoisyUrbanWalkDistance() {
        for seed in UInt64(1)...20 {
            var s = Simulator(seed: seed)
            s.stay(seconds: 600, every: 30, accuracy: 30)
            s.trueDistance = 0
            s.move(speed: 1.3, seconds: 1200, every: 6, accuracy: 28)
            let d = s.trueDistance
            s.stay(seconds: 900, every: 30, accuracy: 30)
            let o = analyzer.run(.init(raw: s.points))
            XCTAssertEqual(o.trips.count, 1, "seed \(seed)")
            XCTAssertEqual(o.stops.count, 2, "seed \(seed)")
            XCTAssertEqual(o.trips.first?.trip.distance ?? 0, d, accuracy: d * 0.2, "seed \(seed)")
        }
    }
    func testPhoneOffIsNotAStayOrMeasuredTrip() {
        // 6 saat kapalı telefon, 40 km ötede açılıyor: ne 6 saatlik durak ne de ölçülmüş 40 km.
        var s = Simulator()
        s.move(speed: 14, seconds: 600, every: 4)
        s.t += 6 * 3600
        s.truth = Geo.offset(s.truth, east: 40_000, north: 0)
        s.move(speed: 14, seconds: 600, every: 4)
        let o = analyzer.run(.init(raw: s.points))
        XCTAssertEqual(o.stops.count, 0)
        XCTAssertEqual(o.trips.count, 2)
        XCTAssertEqual(o.trips.reduce(0) { $0 + $1.trip.distance }, 16_800, accuracy: 400)
    }
    func testArrivalInsideGarageWithoutSignal() {
        var s = Simulator()
        s.move(speed: 10, seconds: 600, every: 4)
        s.move(speed: 3, seconds: 60, every: 4, record: false)
        s.stay(seconds: 3600, every: 120, accuracy: 65)
        s.move(speed: 10, seconds: 600, every: 4)
        let o = analyzer.run(.init(raw: s.points))
        XCTAssertEqual(o.trips.count, 2)
        XCTAssertEqual(o.stops.count, 1)
        XCTAssertEqual(o.stops[0].stop.duration, 3600, accuracy: 180)
    }
    func testNeighbouringPlacesStaySeparate() {
        var s = Simulator()
        s.stay(seconds: 1200, every: 30)
        s.move(speed: 1.3, seconds: 230, every: 5)
        s.stay(seconds: 1200, every: 30)
        let o = analyzer.run(.init(raw: s.points))
        XCTAssertEqual(o.stops.count, 2)
        XCTAssertEqual(o.trips.count, 1)
        XCTAssertEqual(o.trips.first?.trip.distance ?? 0, 300, accuracy: 45)
    }
    func testTrafficJamDoesNotSplitTrip() {
        var s = Simulator()
        s.move(speed: 14, seconds: 600, every: 4)
        for _ in 0..<8 { s.move(speed: 0, seconds: 60, every: 4); s.move(speed: 3, seconds: 20, every: 4) }
        s.move(speed: 14, seconds: 600, every: 4)
        let o = analyzer.run(.init(raw: s.points))
        XCTAssertEqual(o.trips.count, 1)
        XCTAssertEqual(o.trips[0].trip.movement, .vehicle)
    }

    // MARK: Kat

    let base = Date(timeIntervalSince1970: 1_798_268_400)
    func stop(_ s: Double) -> Stop { Stop(coordinate: .init(41, 29), arrival: base, departure: base + s, accuracy: 10) }
    func count(_ e: [FloorEvent]?) -> [Int]? { e.map { [$0.reduce(0) { $0 + $1.floorsUp }, $0.reduce(0) { $0 + ($1.floorsDown ?? 0) }] } }

    func testThreeUpThreeDownWithZeroNetChange() {
        for seed in UInt64(1)...20 {
            let b = barometer(start: base, seed: seed, [(0, 0, 300), (9, 45, 5400), (0, 40, 300)])
            let d = b.last!.timestamp.timeIntervalSince(base)
            XCTAssertEqual(count(FloorAnalyzer().analyze(stop: stop(d), barometer: b, pedometer: [], flights: [])), [3, 3], "seed \(seed)")
        }
    }
    func testThinnedBarometerGivesSameFloors() {
        for seed in UInt64(1)...20 {
            let b = barometer(start: base, seed: seed, [(0, 0, 300), (9, 45, 5400), (0, 40, 300), (15, 90, 600)])
            var th = AltitudeThinner()
            let few = b.filter { th.keep($0.timestamp, $0.value) }
            XCTAssertLessThan(few.count, b.count / 5)
            XCTAssertEqual(count(FloorAnalyzer().analyze(stop: stop(b.last!.timestamp.timeIntervalSince(base)), barometer: few, pedometer: [], flights: [])), [8, 3], "seed \(seed)")
        }
    }
    func testFloorByFloorAndElevator() {
        let b = barometer(start: base, [(0, 0, 60), (3, 15, 300), (6, 15, 300), (30, 20, 600), (0, 25, 60)])
        let e = FloorAnalyzer().analyze(stop: stop(3600), barometer: b, pedometer: [], flights: [])
        // Kapsama yetersiz (durak 3600 sn, veri ~1400 sn) → tahmin yok
        XCTAssertNil(e)
        let f = FloorAnalyzer().analyze(stop: stop(b.last!.timestamp.timeIntervalSince(base)), barometer: b, pedometer: [], flights: [])!
        XCTAssertEqual(count(f), [10, 10])
        XCTAssertEqual(f.map(\.likelyElevator), [false, false, true, true])
    }
    func testWeatherDriftAndNoiseAreNotFloors() {
        for seed in UInt64(1)...20 {
            let b = barometer(start: base, drift: 0.004, seed: seed, noise: 0.15, [(0, 0, 21600)])
            XCTAssertEqual(count(FloorAnalyzer().analyze(stop: stop(6 * 3600), barometer: b, pedometer: [], flights: [])), [0, 0], "seed \(seed)")
        }
    }
    func testStairsWithLandingPausesAndSmallMoves() {
        // Her katta 8 sn soluklanma; ardından 1 m'lik (asma kat/koltuk) değişimler kat sayılmaz.
        for seed in UInt64(1)...20 {
            let b = barometer(start: base, seed: seed, [(0, 0, 120), (3, 14, 8), (6, 14, 8), (9, 14, 8), (12, 14, 900), (13, 4, 300), (12, 4, 300), (0, 50, 200)])
            let d = b.last!.timestamp.timeIntervalSince(base)
            XCTAssertEqual(count(FloorAnalyzer().analyze(stop: stop(d), barometer: b, pedometer: [], flights: [])), [4, 4], "seed \(seed)")
        }
    }
    func testFloorFallbacks() {
        let p = [PedometerSample(start: base + 60, end: base + 120, steps: 80, floorsAscended: 2, floorsDescended: 1)]
        XCTAssertEqual(count(FloorAnalyzer().analyze(stop: stop(600), barometer: [], pedometer: p, flights: [])), [2, 1])
        let h = [HealthSample(uuid: "a", metric: .flightsClimbed, start: base + 60, end: base + 120, value: 4, sourceName: "iPhone", sourceBundle: "p")]
        let e = FloorAnalyzer().analyze(stop: stop(600), barometer: [], pedometer: [], flights: h)!
        XCTAssertEqual(e[0].floorsUp, 4)
        XCTAssertNil(e[0].floorsDown, "HealthKit inişi ölçmez; 0 denmemeli")
        XCTAssertNil(FloorAnalyzer().analyze(stop: stop(600), barometer: [], pedometer: [], flights: []), "ölçüm yoksa tahmin yok")
    }

    // MARK: Rakım

    func testClimbSeparatesUpAndDown() {
        var s = Simulator()
        s.move(speed: 1.4, seconds: 900, every: 5, climb: 0.1)
        s.move(speed: 1.4, seconds: 900, every: 5, climb: -0.1)
        let gps = analyzer.run(.init(raw: s.points)).trips[0].trip
        XCTAssertEqual(gps.elevationSource, .gps)
        XCTAssertEqual(gps.ascent!, 90, accuracy: 15)
        XCTAssertEqual(gps.descent!, 90, accuracy: 15)
        XCTAssertEqual(gps.maxAltitude! - gps.minAltitude!, 90, accuracy: 12)
        let b = barometer(start: Simulator().t, [(90, 900, 0), (0, 900, 10)])
        let baro = analyzer.run(.init(raw: s.points, elevation: b)).trips[0].trip
        XCTAssertEqual(baro.elevationSource, .barometer)
        XCTAssertEqual(baro.ascent!, 90, accuracy: 5)
    }
    func testFlatRouteHasNoFakeClimb() {
        var s = Simulator()
        s.move(speed: 14, seconds: 1800, every: 4)
        XCTAssertEqual(analyzer.run(.init(raw: s.points)).trips[0].trip.ascent!, 0, accuracy: 10)
    }

    // MARK: Sağlık

    func testPhoneAndWatchAreNotDoubleCounted() {
        func h(_ id: String, _ a: Double, _ b: Double, _ v: Double, watch: Bool) -> HealthSample {
            .init(uuid: id, metric: .steps, start: base + a, end: base + b, value: v, sourceName: watch ? "Watch" : "iPhone", sourceBundle: watch ? "w" : "p", isWatch: watch)
        }
        let s = [h("1", 0, 600, 1000, watch: false), h("2", 0, 300, 520, watch: true), h("1", 0, 600, 1000, watch: false)]
        // Saat ilk 5 dk'yı kapsar (520), telefonun yalnızca kalan yarısı (500) eklenir; aynı uuid bir kez.
        XCTAssertEqual(HealthDeduplicator.total(s, .steps, from: base, to: base + 600)!, 1020, accuracy: 0.01)
        XCTAssertEqual(HealthDeduplicator.total(s, .steps, from: base + 300, to: base + 600)!, 500, accuracy: 0.01)
        XCTAssertNil(HealthDeduplicator.total(s, .cyclingDistance, from: base, to: base + 600))
    }

    // MARK: Kayıt motoru

    func testRecorderPolicySavesPowerAndWakes() {
        var p = RecorderPolicy(), s = Simulator()
        var stored: [LocationPoint] = []
        func feed(_ pts: ArraySlice<LocationPoint>) { for x in pts where p.ingest(x) { stored.append(x) } }
        p.activity(.init(start: s.t, type: .vehicle, confidence: 2))
        s.move(speed: 14, seconds: 600, every: 1)
        feed(s.points[...])
        XCTAssertEqual(p.state, .moving)
        let gaps = zip(stored, stored.dropFirst()).map { $1.timestamp.timeIntervalSince($0.timestamp) }
        XCTAssertTrue(gaps.dropFirst(3).allSatisfy { (3...5).contains($0) }, "araçta 3–5 sn")

        let n = s.points.count
        p.activity(.init(start: s.t, type: .stationary, confidence: 2))
        s.stay(seconds: 900, every: 1)
        feed(s.points[n...])
        XCTAssertEqual(p.state, .stationary)
        XCTAssertEqual(p.plan.accuracy, .threeKilometers)

        p.activity(.init(start: s.t, type: .walking, confidence: 0))
        XCTAssertEqual(p.state, .stationary, "düşük güvenli bildirim uyandırmaz")
        p.activity(.init(start: s.t, type: .walking, confidence: 2))
        XCTAssertEqual(p.state, .acquiring)
        let m = s.points.count, k = stored.count
        s.move(speed: 1.4, seconds: 600, every: 1)
        feed(s.points[m...])
        XCTAssertEqual(p.state, .moving)
        let wg = zip(stored[(k + 12)...], stored[(k + 13)...]).map { $1.timestamp.timeIntervalSince($0.timestamp) }
        XCTAssertTrue(wg.allSatisfy { (5...10).contains($0) }, "yürüyüşte 5–10 sn")
    }
    func testRecorderGivesUpWithoutSignal() {
        var p = RecorderPolicy()
        let t = Date()
        p.wake(at: t)
        p.tick(t + 100)
        XCTAssertEqual(p.state, .acquiring)
        p.tick(t + 400)
        XCTAssertEqual(p.state, .stationary)
    }
}
