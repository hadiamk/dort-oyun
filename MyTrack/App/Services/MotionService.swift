import CoreMotion
import Observation
import TrackModels
import TrackAnalysis
import TrackStore

/// Hareket aktivitesi, adımsayar ve barometre.
@Observable
final class MotionService {
    private(set) var isAuthorized = CMMotionActivityManager.authorizationStatus()
    private(set) var currentActivity: ActivitySample?
    private(set) var relativeAltitude: Double?
    private(set) var lastError: String?

    static var hasBarometer: Bool { CMAltimeter.isRelativeAltitudeAvailable() }
    static var hasFloorCounting: Bool { CMPedometer.isFloorCountingAvailable() }
    static var hasActivity: Bool { CMMotionActivityManager.isActivityAvailable() }

    @ObservationIgnored var onActivity: ((ActivitySample) -> Void)?
    @ObservationIgnored private let activity = CMMotionActivityManager()
    @ObservationIgnored private let pedometer = CMPedometer()
    @ObservationIgnored private let altimeter = CMAltimeter()
    @ObservationIgnored private var thinner = AltitudeThinner()
    @ObservationIgnored private var buffer: [ElevationSample] = []
    @ObservationIgnored private var store: TrackStore?
    @ObservationIgnored private let queue = DispatchQueue(label: "mytrack.motion", qos: .utility)
    @ObservationIgnored private var running = false

    func start(store: TrackStore) {
        self.store = store
        guard !running else { return }
        running = true
        if Self.hasActivity {
            activity.startActivityUpdates(to: .main) { [weak self] a in
                guard let self, let a else { return }
                self.isAuthorized = CMMotionActivityManager.authorizationStatus()
                let s = ActivitySample(a)
                self.currentActivity = s
                self.queue.async { try? store.append([s]) }
                self.onActivity?(s)
            }
        }
        if Self.hasBarometer {
            // Göreli yükseklik her başlatmada sıfırlanır; oturum kimliği farklı serilerin karışmasını önler.
            let session = UUID().uuidString
            thinner = AltitudeThinner()
            altimeter.startRelativeAltitudeUpdates(to: .main) { [weak self] d, error in
                guard let self else { return }
                if let error { self.lastError = error.localizedDescription; return }
                guard let d else { return }
                // CMLogItem zamanı açılıştan beri geçen süredir.
                let t = Date(timeIntervalSinceNow: d.timestamp - ProcessInfo.processInfo.systemUptime)
                let v = d.relativeAltitude.doubleValue
                self.relativeAltitude = v
                guard self.thinner.keep(t, v) else { return }
                self.buffer.append(ElevationSample(timestamp: t, value: v, pressure: d.pressure.doubleValue, session: session))
                if self.buffer.count >= 10 { self.flush() }
            }
        }
    }

    func stop() {
        guard running else { return }
        running = false
        activity.stopActivityUpdates()
        altimeter.stopRelativeAltitudeUpdates()
        relativeAltitude = nil
        flush()
    }

    func flush() {
        guard let store, !buffer.isEmpty else { return }
        let b = buffer
        buffer = []
        queue.async { try? store.append(b) }
    }

    /// Uygulama çalışmıyorken iOS'un biriktirdiği (en fazla 7 gün) adım, kat ve aktivite geçmişini alır.
    func syncHistory(store: TrackStore) async {
        let now = Date(), week = now.addingTimeInterval(-7 * 86_400 + 600)
        if Self.hasActivity, isAuthorized != .denied {
            let from = max(week, (try? store.lastActivity()) ?? week)
            let list: [ActivitySample] = await withCheckedContinuation { c in
                activity.queryActivityStarting(from: from, to: now, to: OperationQueue()) { r, _ in
                    c.resume(returning: (r ?? []).map(ActivitySample.init))
                }
            }
            try? store.append(list)
        }
        guard CMPedometer.isStepCountingAvailable(), CMPedometer.authorizationStatus() != .denied else { return }
        var t = max(week, (try? store.lastPedometerEnd()) ?? week)
        var batch: [PedometerSample] = []
        while now.timeIntervalSince(t) >= 120 {
            // Yakın geçmiş 2 dk, eskisi 10 dk dilimlerle: kat zamanı için yeterli, sorgu sayısı sınırlı.
            let end = t.addingTimeInterval(now.timeIntervalSince(t) > 86_400 ? 600 : 120)
            let a = t
            let s: PedometerSample? = await withCheckedContinuation { c in
                pedometer.queryPedometerData(from: a, to: end) { d, _ in
                    c.resume(returning: d.map {
                        PedometerSample(start: a, end: end, steps: $0.numberOfSteps.intValue, distance: $0.distance?.doubleValue,
                                        floorsAscended: $0.floorsAscended?.intValue, floorsDescended: $0.floorsDescended?.intValue)
                    })
                }
            }
            // Hata (ör. izin yok) sıfır adım demek değildir; kayıt yazma.
            guard let s else { break }
            batch.append(s)
            t = end
        }
        try? store.append(batch)
        isAuthorized = CMMotionActivityManager.authorizationStatus()
    }
}

extension ActivitySample {
    init(_ a: CMMotionActivity) {
        // Araçta beklerken automotive + stationary birlikte gelir: araç sayılır.
        let t: MovementType = a.automotive ? .vehicle : a.cycling ? .cycling : a.running ? .running : a.walking ? .walking : a.stationary ? .stationary : .unknown
        self.init(start: a.startDate, type: t, confidence: a.confidence.rawValue)
    }
}
