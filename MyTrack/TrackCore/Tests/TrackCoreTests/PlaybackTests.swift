import XCTest
@testable import TrackModels
@testable import TrackPlayback

final class PlaybackTests: XCTestCase {
    let t0 = Date(timeIntervalSince1970: 1_798_268_400)
    func pt(_ s: Double, _ east: Double, gap: Bool = false) -> RoutePoint {
        RoutePoint(rawID: 0, timestamp: t0 + s, coordinate: Geo.offset(.init(41, 29), east: east, north: 0), accuracy: 5, speed: 10, altitude: east / 10, gapBefore: gap)
    }

    func testFiveHoursInOneMinute() {
        var c = PlaybackClock(start: t0, end: t0 + 5 * 3600)
        c.setSpeed(c.speed(toFit: 60))
        XCTAssertEqual(c.speed, 300)
        c.play(at: 0)
        var up = 0.0, frames = 0
        while c.isPlaying { up += frames % 50 == 0 ? 0.12 : 1 / 60; c.tick(at: up); frames += 1 } // ara sıra takılan kareler
        XCTAssertEqual(up, 60, accuracy: 0.2)
        XCTAssertTrue(c.isFinished)
    }
    func testSpeedsSeekPause() {
        for s in PlaybackClock.speeds {
            var c = PlaybackClock(start: t0, end: t0 + 100_000, speed: s)
            c.play(at: 5); c.tick(at: 15)
            XCTAssertEqual(c.position.timeIntervalSince(t0), 10 * s, accuracy: 1e-3)
            c.pause(); c.tick(at: 50)
            XCTAssertEqual(c.position.timeIntervalSince(t0), 10 * s, accuracy: 1e-3)
        }
        var c = PlaybackClock(start: t0, end: t0 + 100)
        c.seek(to: t0 + 500); XCTAssertTrue(c.isFinished)
        c.skip(-30); XCTAssertEqual(c.progress, 0.7, accuracy: 1e-6)
        c.restart(); XCTAssertEqual(c.position, t0)
    }
    func testMarkerWaitsAtStopThenContinues() {
        // 100 sn hareket, 100→1000 durak (bu sürede nokta yok), 1010'da devam
        let stop = Stop(coordinate: pt(0, 1000).coordinate, arrival: t0 + 100, departure: t0 + 1000, accuracy: 10)
        let tr = PlaybackTrack(points: [pt(0, 0), pt(100, 1000), pt(1010, 1100, gap: true), pt(1100, 2000)], stops: [stop], segments: [])!
        let a = tr.state(at: t0 + 200), b = tr.state(at: t0 + 999)
        XCTAssertEqual(a.coordinate, b.coordinate)
        XCTAssertEqual(b.speed, 0)
        XCTAssertNotNil(b.stop)
        XCTAssertFalse(b.isGap)
        let c = tr.state(at: t0 + 1005)
        XCTAssertNil(c.stop)
        XCTAssertEqual(Geo.distance(c.coordinate, stop.coordinate), 50, accuracy: 1)
        XCTAssertEqual(tr.state(at: t0 + 50).distance, 500, accuracy: 2)
        XCTAssertEqual(tr.state(at: t0 + 50).altitude!, 50, accuracy: 0.1)
    }
    func testGapIsFlaggedAndMeasured() {
        let tr = PlaybackTrack(points: [pt(0, 0), pt(10, 100), pt(610, 5000, gap: true), pt(620, 5100)], stops: [], segments: [])!
        let s = tr.state(at: t0 + 300)
        XCTAssertTrue(s.isGap)
        XCTAssertNil(s.speed)
        let m = tr.measure(3, 0)
        XCTAssertEqual(m.routeDistance, 200, accuracy: 1)
        XCTAssertEqual(m.straightDistance, 5100, accuracy: 10)
        XCTAssertEqual(m.elapsed, 620)
        XCTAssertTrue(m.includesGap)
        XCTAssertEqual(tr.nearest(to: pt(0, 4950).coordinate)!.index, 2)
    }
    func testLinesAndProgress() {
        var pts = (0...100).map { pt(Double($0) * 5, Double($0) * 50) }
        pts += (0...20).map { pt(500 + 600 + Double($0) * 5, 11_000 + Double($0) * 50, gap: $0 == 0) }
        let seg = [MovementClassification(start: t0, end: t0 + 250, type: .walking, confidence: 1), .init(start: t0 + 250, end: t0 + 1200, type: .vehicle, confidence: 1)]
        let tr = PlaybackTrack(points: pts, stops: [], segments: seg)!
        let l = tr.lines(tolerance: 5)
        XCTAssertEqual(l.map(\.type), [.walking, .vehicle, .vehicle, .vehicle])
        XCTAssertEqual(l.map(\.isGap), [false, false, true, false])
        XCTAssertEqual(l[0].indices, [0, 50], "düz çizgi iki köşeye iner")
        let p = l[0].progress(tr.state(at: t0 + 125), in: tr)!
        XCTAssertEqual(p.vertex, 0)
        XCTAssertEqual(p.fraction, 0.5, accuracy: 0.01)
        XCTAssertNil(l[1].progress(tr.state(at: t0 + 125), in: tr))
        XCTAssertEqual(l[0].progress(tr.state(at: t0 + 400), in: tr)!.vertex, 1)
    }
}
