import QuartzCore
import Observation
import TrackModels
import TrackPlayback

/// Oynatma saatini ekran yenilemesine bağlar. Harita her karede, SwiftUI paneli ~10 Hz güncellenir.
@MainActor @Observable
final class PlaybackController {
    var requested: ClosedRange<Date>?
    private(set) var track: PlaybackTrack?
    private(set) var state: PlaybackState?
    private(set) var isPlaying = false
    private(set) var speed = 60.0
    private(set) var progress = 0.0

    @ObservationIgnored var onFrame: ((PlaybackState) -> Void)?
    @ObservationIgnored private var clock: PlaybackClock?
    @ObservationIgnored private var link: CADisplayLink?
    @ObservationIgnored private var lastPublish = 0.0

    func load(_ t: PlaybackTrack?) {
        pause()
        track = t
        clock = t.map { PlaybackClock(start: $0.start, end: $0.end, speed: speed) }
        publish(force: true)
    }
    func toggle() { isPlaying ? pause() : play() }
    func play() {
        guard clock != nil else { return }
        clock!.play(at: CACurrentMediaTime())
        isPlaying = true
        if link == nil {
            let l = CADisplayLink(target: LinkTarget { [weak self] in self?.frame() }, selector: #selector(LinkTarget.fire))
            l.add(to: .main, forMode: .common)
            link = l
        }
    }
    func pause() {
        clock?.pause()
        isPlaying = false
        link?.invalidate()
        link = nil
    }
    func restart() { clock?.restart(); publish(force: true) }
    func seek(to t: Date) { clock?.seek(to: t); publish(force: true) }
    func seek(progress p: Double) { if let c = clock { seek(to: c.start.addingTimeInterval(c.duration * p)) } }
    func skip(_ s: Double) { clock?.skip(s); publish(force: true) }
    func setSpeed(_ s: Double) { speed = s; clock?.setSpeed(s) }
    /// Seçili aralığın tamamı 1 dakikada bitecek hız.
    var oneMinuteSpeed: Double { clock?.speed(toFit: 60) ?? 300 }

    private func frame() {
        clock?.tick(at: CACurrentMediaTime())
        publish(force: false)
        if clock?.isPlaying == false { pause(); publish(force: true) }
    }
    private func publish(force: Bool) {
        guard let c = clock, let t = track else { state = nil; progress = 0; return }
        let s = t.state(at: c.position)
        onFrame?(s)
        let now = CACurrentMediaTime()
        if force || now - lastPublish > 0.1 {
            lastPublish = now
            state = s
            progress = c.progress
        }
    }
}

private final class LinkTarget: NSObject {
    let body: () -> Void
    init(_ b: @escaping () -> Void) { body = b }
    @objc func fire() { body() }
}
