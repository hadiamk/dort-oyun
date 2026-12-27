import Foundation

/// Gerçek saati rota zamanına çeviren saat. Kare hızından bağımsızdır: atlanan kareler süreyi uzatmaz.
public struct PlaybackClock: Equatable, Sendable {
    public static let speeds: [Double] = [1, 2, 5, 10, 30, 60]

    public let start: Date
    public let end: Date
    public private(set) var position: Date
    public private(set) var speed: Double
    public private(set) var isPlaying = false
    private var lastTick: TimeInterval?

    public init(start: Date, end: Date, speed: Double = 60) {
        self.start = start
        self.end = max(start, end)
        self.position = start
        self.speed = speed
    }
    public var duration: TimeInterval { end.timeIntervalSince(start) }
    public var progress: Double { duration > 0 ? position.timeIntervalSince(start) / duration : 1 }
    public var isFinished: Bool { position >= end }

    public mutating func play(at uptime: TimeInterval) {
        if isFinished { position = start }
        isPlaying = true
        lastTick = uptime
    }
    public mutating func pause() { isPlaying = false; lastTick = nil }
    public mutating func restart() { position = start }
    public mutating func seek(to t: Date) { position = min(max(t, start), end) }
    public mutating func skip(_ s: TimeInterval) { seek(to: position.addingTimeInterval(s)) }
    public mutating func setSpeed(_ s: Double) { speed = max(0.1, s) }

    /// Tüm aralığın `seconds` saniyede bitmesi için gereken hız (5 saat / 60 sn = 300×).
    public func speed(toFit seconds: TimeInterval) -> Double { max(1, duration / max(1, seconds)) }

    public mutating func tick(at uptime: TimeInterval) {
        guard isPlaying else { return }
        let dt = max(0, uptime - (lastTick ?? uptime))
        lastTick = uptime
        position = min(end, position.addingTimeInterval(dt * speed))
        if isFinished { pause() }
    }
}
