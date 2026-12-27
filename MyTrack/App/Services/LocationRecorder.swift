import CoreLocation
import Observation
import UIKit
import TrackModels
import TrackAnalysis
import TrackStore

enum PowerMode: String, CaseIterable {
    /// Dururken hücresel düşük güç konumuyla uygulama canlı kalır; barometre ve hareket algılayıcısı çalışır.
    case balanced
    /// Dururken konum tamamen kapanır; iOS bölge çıkışında uyandırır. Bina içi kat takibi yapılamaz.
    case maximumSaving
}

/// GPS kayıt motoru. Arayüzden bağımsızdır; kararları `RecorderPolicy` verir, bu sınıf onları iOS'a uygular.
@Observable
final class LocationRecorder: NSObject, CLLocationManagerDelegate {
    private(set) var authorization: CLAuthorizationStatus = .notDetermined
    private(set) var isPrecise = true
    private(set) var isRecording = false
    private(set) var state: RecorderPolicy.State = .acquiring
    private(set) var latest: CLLocation?
    private(set) var lastStored: Date?
    private(set) var lastError: String?

    /// Hareketsizliğe geçildiğinde çağrılır (işleme için uygun an).
    @ObservationIgnored var onSettled: (() -> Void)?
    @ObservationIgnored var powerMode: PowerMode = .balanced { didSet { if isRecording { apply() } } }

    @ObservationIgnored private let manager = CLLocationManager()
    @ObservationIgnored private var policy = RecorderPolicy()
    @ObservationIgnored private var store: TrackStore?
    @ObservationIgnored private let queue = DispatchQueue(label: "mytrack.recorder", qos: .utility)
    @ObservationIgnored private var timer: Timer?
    @ObservationIgnored private var applied: SamplingPlan?
    private static let regionID = "mytrack.anchor"

    override init() {
        super.init()
        manager.delegate = self
        manager.pausesLocationUpdatesAutomatically = false
        manager.activityType = .other
        authorization = manager.authorizationStatus
    }

    var canRecordInBackground: Bool { authorization == .authorizedAlways }

    /// iOS "Her Zaman" iznini yalnızca "Kullanırken" izninden sonra sordurur.
    func requestPermission() {
        switch manager.authorizationStatus {
        case .notDetermined: manager.requestWhenInUseAuthorization()
        case .authorizedWhenInUse: manager.requestAlwaysAuthorization()
        default: UIApplication.shared.open(URL(string: UIApplication.openSettingsURLString)!)
        }
    }

    func start(store: TrackStore, launchedForLocation: Bool) {
        self.store = store
        log("başlatıldı", launchedForLocation ? "iOS konum olayıyla uyandırdı" : nil)
        begin()
    }

    private func begin() {
        guard store != nil, !isRecording, [.authorizedAlways, .authorizedWhenInUse].contains(manager.authorizationStatus) else { return }
        isRecording = true
        manager.allowsBackgroundLocationUpdates = true
        manager.showsBackgroundLocationIndicator = false
        // Uygulama sonlandırılırsa iOS'un yeniden başlatabilmesini sağlayan servisler.
        if CLLocationManager.significantLocationChangeMonitoringAvailable() { manager.startMonitoringSignificantLocationChanges() }
        manager.startMonitoringVisits()
        policy.wake(at: Date())
        applied = nil
        apply()
        let t = Timer(timeInterval: 30, repeats: true) { [weak self] _ in self?.tick() }
        RunLoop.main.add(t, forMode: .common)
        timer = t
    }

    func stop() {
        guard isRecording else { return }
        isRecording = false
        timer?.invalidate()
        manager.stopUpdatingLocation()
        manager.stopMonitoringSignificantLocationChanges()
        manager.stopMonitoringVisits()
        clearRegion()
        log("durduruldu", nil)
    }

    func resume() { begin() }

    // MARK: Karar uygulama

    func handle(_ a: ActivitySample) {
        guard isRecording else { return }
        policy.activity(a)
        apply()
    }

    private func tick() {
        policy.tick(Date())
        apply()
    }

    private func apply() {
        let plan = policy.plan
        let old = state
        state = policy.state
        if plan != applied {
            applied = plan
            manager.distanceFilter = plan.distanceFilter > 0 ? plan.distanceFilter : kCLDistanceFilterNone
            switch plan.accuracy {
            case .best: manager.desiredAccuracy = kCLLocationAccuracyBest
            case .tenMeters: manager.desiredAccuracy = kCLLocationAccuracyNearestTenMeters
            case .threeKilometers: manager.desiredAccuracy = kCLLocationAccuracyThreeKilometers
            }
        }
        if state == .stationary {
            if powerMode == .maximumSaving { manager.stopUpdatingLocation() } else { manager.startUpdatingLocation() }
        } else {
            manager.startUpdatingLocation()
        }
        if old != state {
            log("durum", state.rawValue)
            if state == .stationary { armRegion(); onSettled?() } else if old == .stationary { clearRegion() }
        }
    }

    private func armRegion() {
        guard let a = policy.anchor, CLLocationManager.isMonitoringAvailable(for: CLCircularRegion.self) else { return }
        let r = CLCircularRegion(center: .init(latitude: a.coordinate.latitude, longitude: a.coordinate.longitude), radius: 100, identifier: Self.regionID)
        r.notifyOnEntry = false
        r.notifyOnExit = true
        manager.startMonitoring(for: r)
    }
    private func clearRegion() {
        for r in manager.monitoredRegions where r.identifier == Self.regionID { manager.stopMonitoring(for: r) }
    }

    private func wake(_ reason: String) {
        guard isRecording else { return }
        if policy.state == .stationary {
            policy.wake(at: Date())
            log("uyandı", reason)
        }
        apply()
    }

    private func write(_ body: @escaping (TrackStore) throws -> Void) {
        guard let store else { return }
        queue.async { [weak self] in
            do { try body(store) } catch {
                let text = error.localizedDescription
                DispatchQueue.main.async { self?.lastError = text }
            }
        }
    }
    func log(_ kind: String, _ detail: String?) {
        let e = RecorderEvent(timestamp: Date(), kind: kind, detail: detail)
        write { try $0.log(e) }
    }
    /// Sıradaki yazmaların diske inmesini bekler (arka plana geçiş / sonlanma).
    func flush() { queue.sync {} }

    // MARK: CLLocationManagerDelegate

    func locationManagerDidChangeAuthorization(_ m: CLLocationManager) {
        authorization = m.authorizationStatus
        isPrecise = m.accuracyAuthorization == .fullAccuracy
        switch m.authorizationStatus {
        case .authorizedAlways, .authorizedWhenInUse: begin()
        case .denied, .restricted: stop()
        default: break
        }
    }

    func locationManager(_ m: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard isRecording else { return }
        var keep: [LocationPoint] = []
        for l in locations {
            if l.horizontalAccuracy >= 0, l.horizontalAccuracy <= 200 || latest == nil { latest = l }
            let p = LocationPoint(l)
            if policy.ingest(p) { keep.append(p) }
        }
        if let t = keep.last?.timestamp {
            lastStored = t
            write { try $0.append(keep) }
        }
        apply()
    }

    func locationManager(_ m: CLLocationManager, didFailWithError error: Error) {
        // locationUnknown geçicidir (kapalı alan); iOS denemeyi sürdürür.
        if let e = error as? CLError, e.code == .locationUnknown { return }
        lastError = error.localizedDescription
        log("konum hatası", error.localizedDescription)
    }

    func locationManager(_ m: CLLocationManager, didExitRegion region: CLRegion) { wake("bölge çıkışı") }

    func locationManager(_ m: CLLocationManager, didVisit v: CLVisit) {
        let r = VisitRecord(coordinate: .init(v.coordinate.latitude, v.coordinate.longitude), accuracy: v.horizontalAccuracy,
                            arrival: v.arrivalDate == .distantPast ? nil : v.arrivalDate,
                            departure: v.departureDate == .distantFuture ? nil : v.departureDate)
        write { try $0.append(r) }
        if r.departure != nil { wake("ziyaret bitti") }
    }
}

extension LocationPoint {
    init(_ l: CLLocation) {
        self.init(timestamp: l.timestamp, coordinate: .init(l.coordinate.latitude, l.coordinate.longitude),
                  horizontalAccuracy: l.horizontalAccuracy,
                  altitude: l.verticalAccuracy > 0 ? l.altitude : nil,
                  verticalAccuracy: l.verticalAccuracy > 0 ? l.verticalAccuracy : nil,
                  speed: l.speed >= 0 ? l.speed : nil, course: l.course >= 0 ? l.course : nil,
                  source: l.sourceInformation?.isSimulatedBySoftware == true ? .simulated : .standard)
    }
}
