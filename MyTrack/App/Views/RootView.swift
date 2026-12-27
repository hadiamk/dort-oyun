import SwiftUI
import CoreLocation
import TrackModels
import TrackStore

struct RootView: View {
    @Environment(AppModel.self) private var model
    @AppStorage("onboarded") private var onboarded = false

    var body: some View {
        @Bindable var model = model
        Group {
            switch model.storeState {
            case .opening, .waitingForUnlock: ProgressView("Kayıtlar açılıyor")
            case .failed(let e): ContentUnavailableView("Kayıtlar açılamadı", systemImage: "externaldrive.badge.exclamationmark", description: Text(e))
            case .ready:
                if onboarded || model.isDemo { tabs } else { OnboardingView { onboarded = true; model.finishOnboarding() } }
            }
        }
        .alert("İşlem tamamlanamadı", isPresented: Binding(get: { model.alert != nil }, set: { if !$0 { model.alert = nil } })) {
            Button("Tamam") {}
        } message: { Text(model.alert ?? "") }
    }

    private var tabs: some View {
        @Bindable var model = model
        return TabView(selection: $model.tab) {
            TodayView().tabItem { Label("Bugün", systemImage: "sun.max") }.tag(0)
            MapScreen().tabItem { Label("Harita", systemImage: "map") }.tag(1)
            HistoryView().tabItem { Label("Geçmiş", systemImage: "calendar") }.tag(2)
            StatsView().tabItem { Label("İstatistik", systemImage: "chart.bar") }.tag(3)
            MoreView().tabItem { Label("Diğer", systemImage: "ellipsis.circle") }.tag(4)
        }
        #if DEBUG
        .onAppear {
            guard model.isDemo else { return }
            model.tab = UserDefaults.standard.integer(forKey: "tab")
            let y = Calendar.tr.date(byAdding: .day, value: -1, to: Calendar.tr.startOfDay(for: Date()))!
            model.playback.requested = UserDefaults.standard.bool(forKey: "besSaat")
                ? y.addingTimeInterval(10 * 3600)...y.addingTimeInterval(15 * 3600) : y.addingTimeInterval(8 * 3600)...y.addingTimeInterval(20 * 3600)
        }
        #endif
    }
}

struct OnboardingView: View {
    @Environment(AppModel.self) private var model
    let done: () -> Void
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                Text("Hareketlerin, yalnızca telefonunda").font(.largeTitle.bold())
                Text("MyTrack gittiğin yolları ve durduğun yerleri kendiliğinden kaydeder. Hesap, sunucu ya da takip yazılımı yoktur.")
                row("location.fill", "Konum: Her Zaman", "Uygulama kapalıyken kayıt için gerekir. iOS önce \"Kullanırken\" izni sorar, ardından \"Her Zaman\"a yükseltmeni ister.")
                row("figure.walk", "Hareket ve Fitness", "Hareket türünü, adımları ve kat değişimlerini belirler.")
                row("heart.fill", "Sağlık", "İstersen geçmiş adım, kat ve antrenmanlarını da ekler. Diğer sekmesinden açılır.")
                Text("Uygulamayı uygulama değiştiriciden yukarı kaydırarak kapatma. iOS bunu \"çalışmasın\" isteği sayabilir ve kayıt sen uygulamayı yeniden açana kadar durabilir.")
                    .font(.callout).foregroundStyle(.secondary)
                Button { model.recorder.requestPermission(); done() } label: { Text("Kaydı başlat").frame(maxWidth: .infinity).padding(.vertical, 6) }
                    .buttonStyle(.borderedProminent)
            }
            .padding(24)
        }
    }
    private func row(_ i: String, _ t: String, _ d: String) -> some View {
        HStack(alignment: .top, spacing: 14) {
            Image(systemName: i).font(.title2).foregroundStyle(.tint).frame(width: 32)
            VStack(alignment: .leading, spacing: 3) { Text(t).font(.headline); Text(d).foregroundStyle(.secondary) }
        }
    }
}

struct TodayView: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        NavigationStack {
            List {
                if model.isDemo { Text("Örnek veri gösteriliyor").foregroundStyle(.orange) }
                PermissionRows()
                Section("Kayıt") { RecorderCard() }
                DaySections(day: model.isDemo ? Date().addingTimeInterval(-86_400) : Date())
            }
            .navigationTitle("Bugün")
            .refreshable { await model.refresh() }
        }
    }
}

struct RecorderCard: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        let r = model.recorder
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Circle().fill(r.isRecording ? Color.green : Color.red).frame(width: 10, height: 10)
                Text(status(r)).font(.headline)
            }
            if let l = r.latest {
                TimelineView(.periodic(from: .now, by: 5)) { _ in
                    StatGrid(items: [
                        ("Hız", Fmt.speed(l.speed >= 0 ? l.speed : nil), nil),
                        ("Doğruluk", "±\(Int(l.horizontalAccuracy)) m", nil),
                        ("Son konum", l.timestamp.formatted(.relative(presentation: .numeric).locale(Fmt.locale)), nil)
                    ])
                }
                Text(Fmt.coordinate(.init(l.coordinate.latitude, l.coordinate.longitude))).font(.caption).foregroundStyle(.secondary).textSelection(.enabled)
            }
            if let e = r.lastError { Text(e).font(.caption).foregroundStyle(.red) }
        }
    }
    private func status(_ r: LocationRecorder) -> String {
        guard r.isRecording else { return model.recordingEnabled ? "Kayıt yapılamıyor" : "Kayıt kapalı" }
        switch r.state {
        case .acquiring: return "Konum aranıyor"
        case .moving: return "Hareket kaydediliyor"
        case .stationary: return "Hareketsiz, düşük güçte bekliyor"
        }
    }
}

struct PermissionRows: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        let r = model.recorder
        if !model.isDemo {
            switch r.authorization {
            case .authorizedAlways: EmptyView()
            case .notDetermined: row("Konum izni verilmedi", "Kayıt için izin gerekiyor.", "İzin ver")
            case .authorizedWhenInUse: row("Arka planda kayıt eksik kalır", "Konum izni \"Kullanırken\". iOS uygulamayı kapatırsa kayıt kendiliğinden başlamaz. \"Her Zaman\"ı seç.", "Her Zaman'a yükselt", settings: true)
            default: row("Konum kapalı", "İzin olmadığı için hiçbir şey kaydedilmiyor.", "Ayarları aç")
            }
            if r.isRecording, !r.isPrecise { row("Tam Konum kapalı", "iOS yalnızca kilometrelerce yaklaşık konum veriyor; rota çıkarılamaz.", "Ayarları aç", settings: true) }
            if model.motion.isAuthorized == .denied { row("Hareket izni kapalı", "Hareket türü yalnızca GPS hızından tahmin edilir, kat takibi yapılamaz.", "Ayarları aç", settings: true) }
        }
    }
    private func row(_ t: String, _ d: String, _ b: String, settings: Bool = false) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Label(t, systemImage: "exclamationmark.triangle.fill").font(.headline).foregroundStyle(.orange)
            Text(d).font(.subheadline)
            HStack {
                Button(b) { model.recorder.requestPermission() }.buttonStyle(.bordered)
                if settings { Button("Ayarlar") { UIApplication.shared.open(URL(string: UIApplication.openSettingsURLString)!) }.buttonStyle(.bordered) }
            }
        }
    }
}

/// Bir günün özeti ve zaman çizelgesi; Bugün ve geçmiş gün ekranları paylaşır.
struct DaySections: View {
    @Environment(AppModel.self) private var model
    let day: Date
    private struct Data: Sendable { var report: Report; var trips: [Trip]; var stops: [Stop]; var steps: Double? }
    var body: some View {
        let (a, b) = Calendar.tr.dayRange(day)
        Loaded(key: a) { s in
            Data(report: try s.report(a, b), trips: try s.trips(a, b), stops: try s.stops(a, b), steps: try s.healthTotal(.steps, a, b))
        } content: { (d: Data) in
            Section("Özet") {
                StatGrid(items: [
                    ("Mesafe (GPS)", Fmt.distance(d.report.distance), nil),
                    ("Hareket", Fmt.duration(d.report.moving), nil),
                    ("Yolculuk", "\(d.report.tripCount)", nil),
                    ("Çıkılan kat", d.report.floorsUp.map { "~\($0)" } ?? "—", d.report.floorsUp == nil ? "ölçüm yok" : "tahmini"),
                    ("İnilen kat", d.report.floorsDown.map { "~\($0)" } ?? "—", d.report.floorsDown == nil ? "ölçüm yok" : "tahmini"),
                    ("Adım (Sağlık)", d.steps.map(Fmt.number) ?? "—", d.steps == nil ? "veri yok" : nil)
                ])
            }
            Section("Zaman çizelgesi") {
                let items = TimelineItem.merge(d.trips, d.stops)
                if items.isEmpty { Text("Bu gün için kayıt yok. Hareket ettiğinde yolculuk ve durakların burada belirir.").foregroundStyle(.secondary) }
                else {
                    Button { model.openOnMap(a, min(b.addingTimeInterval(-1), max(Date(), a.addingTimeInterval(60)))) } label: { Label("Günü haritada oynat", systemImage: "play.circle.fill") }
                    TimelineRows(items: items)
                }
            }
        }
    }
}
