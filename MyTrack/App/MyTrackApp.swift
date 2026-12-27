import SwiftUI
import UIKit

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ app: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        // Konum yöneticisi burada kurulmalı: iOS bizi arka planda uyandırdığında arayüz hiç oluşmayabilir.
        AppModel.shared.launch(forLocation: o?[.location] != nil)
        return true
    }
    func applicationWillTerminate(_ app: UIApplication) {
        let m = AppModel.shared
        m.motion.flush()
        m.recorder.log("sonlandırılıyor", nil)
        m.recorder.flush()
    }
}

@main
struct MyTrackApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @Environment(\.scenePhase) private var phase
    @State private var model = AppModel.shared

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(model)
                .environment(\.locale, Locale(identifier: "tr_TR"))
        }
        .onChange(of: phase) { _, p in
            switch p {
            case .active: Task { await model.becameActive() }
            case .background: model.motion.flush(); model.playback.pause()
            default: break
            }
        }
    }
}
