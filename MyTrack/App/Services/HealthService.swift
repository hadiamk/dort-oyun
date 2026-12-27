import HealthKit
import Observation
import TrackModels
import TrackStore

@Observable
final class HealthService {
    enum Phase: Equatable { case unavailable, notAsked, ready, importing(Int), failed(String) }
    private(set) var phase: Phase = HKHealthStore.isHealthDataAvailable() ? .ready : .unavailable
    private(set) var lastImport: Date?

    @ObservationIgnored private let health = HKHealthStore()
    private static let quantities: [(HealthMetric, HKQuantityTypeIdentifier, HKUnit)] = [
        (.steps, .stepCount, .count()), (.walkingRunningDistance, .distanceWalkingRunning, .meter()),
        (.flightsClimbed, .flightsClimbed, .count()), (.cyclingDistance, .distanceCycling, .meter()),
        (.activeEnergy, .activeEnergyBurned, .kilocalorie())
    ]
    private var types: Set<HKObjectType> {
        Set(Self.quantities.map { HKQuantityType($0.1) as HKObjectType } + [HKObjectType.workoutType()])
    }

    /// Yalnızca "daha önce soruldu mu" bilgisidir. Apple, okuma izninin verilip verilmediğini bildirmez.
    func refreshStatus(store: TrackStore?) async {
        guard phase != .unavailable else { return }
        lastImport = ((try? store?.meta("health_import")) ?? nil).flatMap(Double.init).map(Date.init(timeIntervalSince1970:))
        let s = try? await health.statusForAuthorizationRequest(toShare: [], read: types)
        if s == .shouldRequest { phase = .notAsked } else if phase == .notAsked { phase = .ready }
    }

    func requestAccess() async {
        do {
            try await health.requestAuthorization(toShare: [], read: types)
            phase = .ready
        } catch { phase = .failed(error.localizedDescription) }
    }

    /// Son içe aktarmadan bu yana değişenleri alır (ilk seferde tüm geçmiş). En eski etkilenen anı döndürür.
    func importChanges(store: TrackStore) async -> Date? {
        guard phase == .ready || { if case .failed = phase { return true }; return false }() else { return nil }
        phase = .importing(0)
        var total = 0
        var oldest: Date?
        do {
            for (metric, id, unit) in Self.quantities {
                try await page(HKQuantityType(id), key: "anchor_\(metric.rawValue)", store) { added, deleted in
                    let s = added.compactMap { $0 as? HKQuantitySample }.map { q in
                        HealthSample(uuid: q.uuid.uuidString, metric: metric, start: q.startDate, end: q.endDate, value: q.quantity.doubleValue(for: unit),
                                     sourceName: q.sourceRevision.source.name, sourceBundle: q.sourceRevision.source.bundleIdentifier,
                                     isWatch: q.sourceRevision.productType?.hasPrefix("Watch") ?? false)
                    }
                    try store.upsertHealth(samples: s, deleted: deleted)
                    // Yalnız kat verisi yolculuk/durak analizini etkiler.
                    if metric == .flightsClimbed, let m = s.map(\.start).min() { oldest = min(oldest ?? m, m) }
                    total += s.count
                    self.phase = .importing(total)
                }
            }
            try await page(.workoutType(), key: "anchor_workouts", store) { added, deleted in
                let w = added.compactMap { $0 as? HKWorkout }.map(WorkoutRecord.init)
                try store.upsertHealth(workouts: w, deleted: deleted)
                if let m = w.map(\.start).min() { oldest = min(oldest ?? m, m) }
                total += w.count
                self.phase = .importing(total)
            }
            try store.setMeta("health_import", String(Date().timeIntervalSince1970))
            lastImport = Date()
            phase = .ready
        } catch let e as HKError where e.code == .errorDatabaseInaccessible {
            phase = .ready // telefon kilitli: Sağlık verisi şifreli, sonra yeniden denenir
        } catch let e as HKError where e.code == .errorAuthorizationNotDetermined {
            phase = .notAsked
        } catch { phase = .failed(error.localizedDescription) }
        return oldest
    }

    private func page(_ type: HKSampleType, key: String, _ store: TrackStore, _ handle: @escaping ([HKSample], [String]) throws -> Void) async throws {
        var anchor = try store.meta(key).flatMap { Data(base64Encoded: $0) }.flatMap { try NSKeyedUnarchiver.unarchivedObject(ofClass: HKQueryAnchor.self, from: $0) }
        while true {
            let q = HKAnchoredObjectQueryDescriptor(predicates: [.sample(type: type)], anchor: anchor, limit: 5000)
            let r = try await q.result(for: health)
            try handle(r.addedSamples, r.deletedObjects.map(\.uuid.uuidString))
            anchor = r.newAnchor
            let data = try NSKeyedArchiver.archivedData(withRootObject: r.newAnchor, requiringSecureCoding: true)
            // Çapa veriyle birlikte ilerler: yarıda kalırsa kaldığı yerden sürer.
            try store.setMeta(key, data.base64EncodedString())
            if r.addedSamples.count + r.deletedObjects.count < 5000 { return }
        }
    }
}

extension WorkoutRecord {
    init(_ w: HKWorkout) {
        func sum(_ id: HKQuantityTypeIdentifier, _ u: HKUnit) -> Double? { w.statistics(for: HKQuantityType(id))?.sumQuantity()?.doubleValue(for: u) }
        let name: String, type: MovementType
        switch w.workoutActivityType {
        case .walking: (name, type) = ("Yürüyüş", .walking)
        case .hiking: (name, type) = ("Doğa yürüyüşü", .walking)
        case .running: (name, type) = ("Koşu", .running)
        case .cycling: (name, type) = ("Bisiklet", .cycling)
        case .swimming: (name, type) = ("Yüzme", .unknown)
        case .traditionalStrengthTraining, .functionalStrengthTraining: (name, type) = ("Kuvvet antrenmanı", .stationary)
        case .highIntensityIntervalTraining: (name, type) = ("Yüksek yoğunluklu aralıklı", .unknown)
        case .yoga: (name, type) = ("Yoga", .stationary)
        case .elliptical: (name, type) = ("Eliptik bisiklet", .stationary)
        case .rowing: (name, type) = ("Kürek", .unknown)
        case .stairs, .stairClimbing: (name, type) = ("Merdiven", .unknown)
        case .soccer: (name, type) = ("Futbol", .unknown)
        case .basketball: (name, type) = ("Basketbol", .unknown)
        case .tennis: (name, type) = ("Tenis", .unknown)
        default: (name, type) = ("Diğer antrenman", .unknown)
        }
        self.init(uuid: w.uuid.uuidString, activityName: name, movement: type, start: w.startDate, end: w.endDate, duration: w.duration,
                  energy: sum(.activeEnergyBurned, .kilocalorie()),
                  distance: sum(.distanceWalkingRunning, .meter()) ?? sum(.distanceCycling, .meter()) ?? sum(.distanceSwimming, .meter()),
                  sourceName: w.sourceRevision.source.name)
    }
}
