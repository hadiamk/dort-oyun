import SwiftUI
import UIKit
import TrackModels
import TrackStore

@MainActor @Observable
final class AppModel {
    enum StoreState { case opening, waitingForUnlock, ready(TrackStore), failed(String) }

    static let shared = AppModel()
    private(set) var storeState: StoreState = .opening
    /// İşlenmiş veri her değiştiğinde artar; ekranlar buna bağlı olarak yenilenir.
    private(set) var dataVersion = 0
    private(set) var isProcessing = false
    var alert: String?

    let recorder = LocationRecorder()
    let motion = MotionService()
    let health = HealthService()
    let playback = PlaybackController()
    var tab = 0

    var floorHeight: Double { didSet { UserDefaults.standard.set(floorHeight, forKey: "floorHeight"); reprocessEverything() } }
    var powerMode: PowerMode { didSet { UserDefaults.standard.set(powerMode.rawValue, forKey: "powerMode"); recorder.powerMode = powerMode } }
    var recordingEnabled: Bool {
        didSet {
            UserDefaults.standard.set(recordingEnabled, forKey: "recording")
            if recordingEnabled { startServices(background: false) } else { recorder.stop(); motion.stop() }
        }
    }
    let isDemo: Bool
    private var launchedForLocation = false
    private var pendingProcess = false

    var store: TrackStore? { if case .ready(let s) = storeState { return s } else { return nil } }

    private init() {
        let d = UserDefaults.standard
        floorHeight = d.object(forKey: "floorHeight") as? Double ?? 3.0
        powerMode = PowerMode(rawValue: d.string(forKey: "powerMode") ?? "") ?? .balanced
        recordingEnabled = d.object(forKey: "recording") as? Bool ?? true
        #if DEBUG
        isDemo = ProcessInfo.processInfo.arguments.contains("-demo")
        #else
        isDemo = false
        #endif
    }

    /// Her açılışta (iOS'un arka planda uyandırması dahil) çağrılır.
    func launch(forLocation: Bool) {
        launchedForLocation = forLocation
        recorder.powerMode = powerMode
        recorder.onSettled = { [weak self] in Task { @MainActor in await self?.refresh() } }
        motion.onActivity = { [weak self] a in self?.recorder.handle(a) }
        openStore()
        NotificationCenter.default.addObserver(forName: UIApplication.protectedDataDidBecomeAvailableNotification, object: nil, queue: .main) { [weak self] _ in
            MainActor.assumeIsolated { if case .waitingForUnlock = self?.storeState { self?.openStore() } }
        }
    }

    private func openStore() {
        do {
            let fm = FileManager.default
            var dir = try fm.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
                .appendingPathComponent(isDemo ? "Demo" : "MyTrack", isDirectory: true)
            if isDemo { try? fm.removeItem(at: dir) }
            // Kayıt telefon kilitliyken de yazabilmeli; ilk kilit açılışına kadar şifreli kalır.
            try fm.createDirectory(at: dir, withIntermediateDirectories: true, attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
            // Konum ve Sağlık verisi iCloud yedeğine girmez.
            var v = URLResourceValues()
            v.isExcludedFromBackup = true
            try dir.setResourceValues(v)
            let s = try TrackStore(url: dir.appendingPathComponent("mytrack.sqlite"))
            #if DEBUG
            if isDemo { try DemoData.fill(s) }
            #endif
            storeState = .ready(s)
            startServices(background: launchedForLocation)
        } catch {
            storeState = UIApplication.shared.isProtectedDataAvailable ? .failed(error.localizedDescription) : .waitingForUnlock
        }
    }

    private func startServices(background: Bool) {
        guard !isDemo, recordingEnabled, let store else { return }
        if UserDefaults.standard.bool(forKey: "onboarded") { motion.start(store: store) }
        recorder.start(store: store, launchedForLocation: background)
    }

    func finishOnboarding() {
        UserDefaults.standard.set(true, forKey: "onboarded")
        startServices(background: false)
    }

    // MARK: İşleme

    /// CoreMotion geçmişini alır ve yeni kayıtları yolculuk/durak hâline getirir.
    func refresh() async {
        guard let store else { return }
        if isProcessing { pendingProcess = true; return }
        isProcessing = true
        defer {
            isProcessing = false
            if pendingProcess { pendingProcess = false; Task { await refresh() } }
        }
        motion.flush()
        if !isDemo, UserDefaults.standard.bool(forKey: "onboarded") { await motion.syncHistory(store: store) }
        let floor = floorHeight
        let alive = recorder.isRecording && recorder.state == .stationary ? Date() : nil
        do {
            try await Task.detached(priority: .userInitiated) { try store.process(floorHeight: floor, aliveUntil: alive) }.value
        } catch { alert = error.localizedDescription }
        dataVersion += 1
    }

    func importHealth() async {
        guard let store, !isDemo else { return }
        if let oldest = await health.importChanges(store: store) {
            try? store.invalidate(from: oldest)
        }
        await refresh()
    }

    func becameActive() async {
        guard let store else { return }
        await health.refreshStatus(store: store)
        await refresh()
        if health.phase == .ready, health.lastImport != nil { await importHealth() }
    }

    func reprocessEverything() {
        guard let store else { return }
        try? store.invalidateAll()
        Task { await refresh() }
    }

    func setMovement(_ t: Trip, to type: MovementType?) async {
        guard let store else { return }
        do { try store.setOverride(start: t.start, end: t.end, type: type) } catch { alert = error.localizedDescription }
        await refresh()
    }

    /// Veritabanı değiştiren uzun işler; hata olursa kullanıcıya gösterilir.
    func perform(_ work: @escaping @Sendable (TrackStore) throws -> Void) async -> Bool {
        guard let store else { return false }
        do {
            try await Task.detached(priority: .userInitiated) { try work(store) }.value
            return true
        } catch { alert = error.localizedDescription; return false }
    }

    func read<T: Sendable>(_ work: @escaping @Sendable (TrackStore) throws -> T) async -> T? {
        guard let store else { return nil }
        do { return try await Task.detached(priority: .userInitiated) { try work(store) }.value }
        catch { alert = error.localizedDescription; return nil }
    }

    func openOnMap(_ from: Date, _ to: Date) {
        playback.requested = from...max(from.addingTimeInterval(60), to)
        tab = 1
    }
}
