import SwiftUI
import UniformTypeIdentifiers
import TrackModels
import TrackStore

struct SettingsView: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        @Bindable var model = model
        List {
            Section {
                Toggle("Otomatik kayıt", isOn: $model.recordingEnabled)
                Picker("Dururken", selection: $model.powerMode) {
                    Text("Dengeli").tag(PowerMode.balanced)
                    Text("En az pil").tag(PowerMode.maximumSaving)
                }
            } header: { Text("Kayıt") } footer: {
                Text(model.powerMode == .balanced
                     ? "Hareketsizken GPS kapanır, uygulama düşük güçte bekler. Barometre çalıştığı için kat hareketleri izlenir."
                     : "Hareketsizken konum tamamen kapanır. Kayıt, yaklaşık 100–200 m uzaklaşınca iOS uyandırdığında başlar; yolun başı eksik kalabilir ve barometreyle kat takibi yapılamaz.")
            }
            Section {
                Stepper("Kat yüksekliği: \(model.floorHeight.formatted(.number.precision(.fractionLength(1)).locale(Fmt.locale))) m", value: $model.floorHeight, in: 2.4...5, step: 0.1)
                Button("Geçmişi yeniden hesapla") { model.reprocessEverything() }
                if model.isProcessing { HStack { ProgressView(); Text("Hesaplanıyor") } }
            } header: { Text("Analiz") } footer: { Text("Yolculuk, durak ve kat sonuçları ham kayıttan yeniden üretilir. Ham kayıt ve hareket türü düzeltmelerin değişmez.") }
            Section("Veriler") {
                NavigationLink("Dışa aktar (CSV, GPX)") { ExportView() }
                NavigationLink("Yedekle ve geri yükle") { BackupView() }
                NavigationLink("Veri sil") { DeleteView() }
                NavigationLink("Kayıt günlüğü") { LogView() }
            }
            Section { NavigationLink("Sınırlar ve gizlilik") { LimitsView() } }
        }
        .navigationTitle("Ayarlar").navigationBarTitleDisplayMode(.inline)
    }
}

struct LimitsView: View {
    var body: some View {
        List {
            item("Uygulamayı zorla kapatırsan", "Uygulama değiştiriciden yukarı kaydırmak kaydı durdurur. iOS'un uygulamayı sonradan kendiliğinden başlatacağına güvenme; MyTrack'i yeniden aç.")
            item("iOS uygulamayı kapatırsa", "Bellek ihtiyacı ya da güncelleme gibi nedenlerle olabilir. \"Her Zaman\" izni varsa kayıt, belirgin bir yer değişikliğinde (genellikle birkaç yüz metre) yeniden başlar. Aradaki yol eksik kalır.")
            item("Telefon yeniden başlatılırsa", "Kilidi ilk kez açana kadar kayıtlar şifrelidir ve yazılamaz.")
            item("Kayıt sıklığı", "Hedef araçta 3–5, yürürken 5–10 saniyedir. Sıklığı sinyal, hız ve iOS belirler; garanti edilemez.")
            item("Kapalı alan ve tüneller", "GPS çalışmaz. Eksik bölüm haritada kesik çizgiyle gösterilir ve ölçülen mesafeye eklenmez.")
            item("Katlar", "Hava basıncı kapı, havalandırma ve hava durumundan da etkilenir. Sonuçlar tahmindir.")
            item("Kayıtların nerede", "Tüm kayıtlar yalnızca bu telefonda durur ve iCloud yedeğine girmez. Telefonunu değiştirirsen yedek dosyasını kendin taşı.")
            item("Harita görüntüsü", "Harita karelerini Apple gönderir. Haritayı açtığında baktığın bölge Apple'a istek olarak gider; kayıtların gitmez. Kayıt için internet gerekmez.")
        }
        .navigationTitle("Sınırlar ve gizlilik").navigationBarTitleDisplayMode(.inline)
    }
    private func item(_ t: String, _ d: String) -> some View {
        VStack(alignment: .leading, spacing: 4) { Text(t).font(.headline); Text(d).font(.subheadline).foregroundStyle(.secondary) }.padding(.vertical, 2)
    }
}

struct ExportView: View {
    @Environment(AppModel.self) private var model
    @State private var format = Exporter.Format.gpx
    @State private var from = Calendar.tr.date(byAdding: .month, value: -1, to: Date())!
    @State private var to = Date()
    @State private var file: URL?
    @State private var busy = false
    var body: some View {
        List {
            Picker("Biçim", selection: $format) {
                Text("GPX rota").tag(Exporter.Format.gpx)
                Text("CSV ham GPS").tag(Exporter.Format.csvRaw)
                Text("CSV filtrelenmiş rota").tag(Exporter.Format.csvRoute)
                Text("CSV yolculuklar").tag(Exporter.Format.csvTrips)
                Text("CSV duraklar").tag(Exporter.Format.csvStops)
            }
            DatePicker("Başlangıç", selection: $from, in: ...to)
            DatePicker("Bitiş", selection: $to, in: from...)
            Button("Dosyayı hazırla") {
                let f = format, a = from, b = to
                let url = FileManager.default.temporaryDirectory.appendingPathComponent("mytrack-\(f.rawValue).\(f == .gpx ? "gpx" : "csv")")
                busy = true
                Task { if await model.perform({ try Exporter(store: $0).export(f, a, b, to: url) }) { file = url }; busy = false }
            }.disabled(busy)
            if let file { ShareLink("Kaydet ya da paylaş", item: file) }
        }
        .onChange(of: format) { file = nil }.onChange(of: from) { file = nil }.onChange(of: to) { file = nil }
        .navigationTitle("Dışa aktar").navigationBarTitleDisplayMode(.inline)
    }
}

struct BackupView: View {
    @Environment(AppModel.self) private var model
    @State private var file: URL?
    @State private var picking = false
    @State private var chosen: URL?
    @State private var restored = false
    @State private var busy = false
    var body: some View {
        List {
            Section {
                Button("Yedek dosyası oluştur") {
                    let name = Date().formatted(.iso8601.year().month().day())
                    let url = FileManager.default.temporaryDirectory.appendingPathComponent("MyTrack-\(name).mytrack")
                    busy = true
                    Task { if await model.perform({ try $0.backup(to: url) }) { file = url }; busy = false }
                }.disabled(busy)
                if let file { ShareLink("Yedeği kaydet", item: file) }
            } footer: { Text("Yedek; konum, hareket ve Sağlık kayıtlarını şifresiz içerir. Güvendiğin bir yerde sakla.") }
            Section {
                Button("Yedekten geri yükle") { picking = true }.disabled(busy)
                if restored { Label("Geri yüklendi", systemImage: "checkmark.circle.fill").foregroundStyle(.green) }
            } footer: { Text("Telefondaki tüm kayıtların yerini yedekteki kayıtlar alır.") }
        }
        .fileImporter(isPresented: $picking, allowedContentTypes: [.data]) { r in if case .success(let u) = r { chosen = u } }
        .confirmationDialog("Mevcut kayıtların yerini yedek alsın mı?", isPresented: Binding(get: { chosen != nil }, set: { if !$0 { chosen = nil } }), titleVisibility: .visible) {
            Button("Geri yükle", role: .destructive) { if let u = chosen { restore(u) } }
            Button("Vazgeç", role: .cancel) {}
        }
        .navigationTitle("Yedekle").navigationBarTitleDisplayMode(.inline)
    }
    private func restore(_ u: URL) {
        busy = true
        Task {
            let ok = await model.perform { s in
                let scoped = u.startAccessingSecurityScopedResource()
                defer { if scoped { u.stopAccessingSecurityScopedResource() } }
                // Kaynak dosya salt okunur olabilir; kopya üzerinde doğrula.
                let copy = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
                defer { try? FileManager.default.removeItem(at: copy) }
                try FileManager.default.copyItem(at: u, to: copy)
                try s.restore(from: copy)
            }
            restored = ok
            await model.refresh()
            busy = false
        }
    }
}

struct DeleteView: View {
    @Environment(AppModel.self) private var model
    @State private var from = Calendar.tr.startOfDay(for: Date())
    @State private var to = Date()
    @State private var asksRange = false
    @State private var asksAll = false
    var body: some View {
        List {
            Section {
                DatePicker("Başlangıç", selection: $from, in: ...to)
                DatePicker("Bitiş", selection: $to, in: from...)
                Button("Bu aralığı sil", role: .destructive) { asksRange = true }
                    .confirmationDialog("\(Fmt.dateTime(from)) ile \(Fmt.dateTime(to)) arasındaki tüm kayıtlar silinsin mi?", isPresented: $asksRange, titleVisibility: .visible) {
                        Button("Aralığı sil", role: .destructive) { let a = from, b = to; Task { _ = await model.perform { try $0.deleteRange(a, b) }; await model.refresh() } }
                        Button("Vazgeç", role: .cancel) {}
                    }
            }
            Section {
                Button("Tüm geçmişi sil", role: .destructive) { asksAll = true }
                    .confirmationDialog("Bütün kayıtların silinsin mi? Bu geri alınamaz.", isPresented: $asksAll, titleVisibility: .visible) {
                        Button("Tümünü sil", role: .destructive) { Task { _ = await model.perform { try $0.deleteEverything() }; await model.refresh() } }
                        Button("Vazgeç", role: .cancel) {}
                    }
            } footer: { Text("Yalnızca MyTrack'teki kopyalar silinir. Sağlık uygulamasındaki kayıtlarına dokunulmaz.") }
        }
        .navigationTitle("Veri sil").navigationBarTitleDisplayMode(.inline)
    }
}

struct LogView: View {
    private struct Data: Sendable { var events: [RecorderEvent]; var raw: Int; var route: Int; var rejected: Int; var size: Int64 }
    var body: some View {
        List {
            Loaded(key: "log") { s in
                let c = try s.counts()
                return Data(events: try s.recorderEvents(limit: 300), raw: c.raw, route: c.route, rejected: c.rejected, size: s.fileSize())
            } content: { (d: Data) in
                Section("Depolama") {
                    LabeledContent("Ham GPS noktası", value: Fmt.number(Double(d.raw)))
                    LabeledContent("Rotaya alınan", value: Fmt.number(Double(d.route)))
                    LabeledContent("Elenen", value: Fmt.number(Double(d.rejected)))
                    LabeledContent("Dosya boyutu", value: d.size.formatted(.byteCount(style: .file).locale(Fmt.locale)))
                }
                Section("Olaylar") {
                    if d.events.isEmpty { Text("Kayıt yok").foregroundStyle(.secondary) }
                    ForEach(d.events.indices, id: \.self) { i in
                        LabeledContent { Text(Fmt.dateTime(d.events[i].timestamp)).font(.caption) } label: { Text(d.events[i].kind); if let x = d.events[i].detail { Text(x) } }
                    }
                }
            }
        }
        .navigationTitle("Kayıt günlüğü").navigationBarTitleDisplayMode(.inline)
    }
}
