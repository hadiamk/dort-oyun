import Foundation
import TrackModels

/// Kayıt motorunun CLLocationManager'a uygulayacağı ayar.
public struct SamplingPlan: Equatable, Sendable {
    public enum Accuracy: Sendable { case best, tenMeters, threeKilometers }
    public var accuracy: Accuracy
    public var distanceFilter: Double
    /// Bundan sık gelen ölçümler ham kayda yazılmaz.
    public var minimumInterval: TimeInterval
}

/// Donanımdan bağımsız kayıt kararı: ne zaman GPS açılır, hangi nokta saklanır. iOS aralık garantisi vermez;
/// buradaki süreler alt sınırdır, hedef değildir.
public struct RecorderPolicy: Sendable {
    public enum State: String, Sendable { case acquiring, moving, stationary }
    public private(set) var state: State = .acquiring
    public private(set) var movement: MovementType = .unknown
    public private(set) var anchor: LocationPoint?
    private var anchorSince: Date?
    private var lastStored: LocationPoint?
    private var stillSince: Date?

    public var settleTime: TimeInterval = 180
    public init() {}

    public var plan: SamplingPlan {
        switch state {
        case .stationary: return .init(accuracy: .threeKilometers, distanceFilter: 100, minimumInterval: 300)
        case .acquiring: return .init(accuracy: .best, distanceFilter: 0, minimumInterval: 3)
        case .moving:
            let v = lastStored?.speed ?? 0
            switch movement {
            case .vehicle: return .init(accuracy: v > 25 ? .tenMeters : .best, distanceFilter: v > 25 ? 40 : 15, minimumInterval: 3)
            case .cycling, .running: return .init(accuracy: .best, distanceFilter: 10, minimumInterval: 4)
            default:
                return v > 7 ? .init(accuracy: .best, distanceFilter: 15, minimumInterval: 3)
                             : .init(accuracy: .best, distanceFilter: 7, minimumInterval: 5)
            }
        }
    }

    /// Hareket algılayıcısından gelen bildirim. Durum değiştiyse true.
    @discardableResult
    public mutating func activity(_ a: ActivitySample) -> Bool {
        let old = plan
        if a.type == .stationary {
            if stillSince == nil { stillSince = a.start }
        } else if a.type != .unknown {
            stillSince = nil
            // Bina içinde birkaç adım GPS'i sürekli açmasın diye düşük güvenli bildirim uyandırmaz.
            if a.confidence >= 1 {
                movement = a.type
                if state == .stationary { wake(at: a.start) }
            }
        }
        return plan != old
    }

    /// Bölge çıkışı, ziyaret bitişi, önemli konum değişikliği ya da uygulama açılışı.
    public mutating func wake(at t: Date) {
        state = .acquiring
        anchorSince = t
        anchor = nil
    }

    /// Zaman geçişi; GPS sinyali hiç gelmese de (kapalı alan) sonsuza dek tam güçte aranmaz.
    public mutating func tick(_ now: Date) {
        guard state != .stationary, let s = anchorSince else { return }
        let quiet = now.timeIntervalSince(s)
        let sensorStill = stillSince.map { now.timeIntervalSince($0) >= settleTime } ?? false
        if (quiet >= settleTime && sensorStill) || quiet >= 2 * settleTime { state = .stationary }
    }

    /// Ölçümü değerlendirir; ham kayda yazılacaksa true.
    public mutating func ingest(_ p: LocationPoint) -> Bool {
        updateState(p)
        guard let l = lastStored else { lastStored = p; return true }
        let dt = p.timestamp.timeIntervalSince(l.timestamp)
        if dt <= 0 { return false }
        let muchBetter = p.horizontalAccuracy * 2 < l.horizontalAccuracy && dt >= 1
        // CLLocationManager zamanları saniyenin kesirleriyle oynar; 0,3 sn pay bırak.
        guard dt >= plan.minimumInterval - 0.3 || muchBetter else { return false }
        lastStored = p
        return true
    }

    private mutating func updateState(_ p: LocationPoint) {
        guard p.horizontalAccuracy >= 0 else { return }
        guard p.horizontalAccuracy <= 200 else { tick(p.timestamp); return }
        guard let a = anchor else {
            anchor = p
            if anchorSince == nil || state == .stationary { anchorSince = p.timestamp }
            return
        }
        let d = Geo.distance(a.coordinate, p.coordinate)
        let noise = max(30, a.horizontalAccuracy + p.horizontalAccuracy)
        // Algılayıcı "sabit" derken 100 m altındaki kayma GPS hatasıdır; GPS'i boşuna açık tutma.
        let sensorStill = stillSince != nil && (p.speed ?? 0) < 1 && d < max(100, noise)
        if sensorStill { tick(p.timestamp); return }
        if d > noise || ((p.speed ?? 0) > 2 && p.horizontalAccuracy <= 50) {
            anchor = p
            anchorSince = p.timestamp
            state = .moving
        } else {
            if p.horizontalAccuracy < a.horizontalAccuracy { anchor = p }
            tick(p.timestamp)
        }
    }
}
