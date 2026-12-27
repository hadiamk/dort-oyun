import SwiftUI
import UniformTypeIdentifiers
import CoreLocation
import TrackModels
import TrackStore

struct MoreView: View {
    @State private var path = NavigationPath()
    var body: some View {
        NavigationStack(path: $path) {
            List {
                NavigationLink(value: "query") { Label("Geçmişi sorgula", systemImage: "magnifyingglass") }
                NavigationLink(value: "floors") { Label("Rakım ve katlar", systemImage: "stairs") }
                NavigationLink(value: "health") { Label("Sağlık verileri", systemImage: "heart") }
                NavigationLink(value: "settings") { Label("Ayarlar", systemImage: "gearshape") }
            }
            .navigationTitle("Diğer")
            .navigationDestination(for: String.self) { v in
                switch v {
                case "query": QueryView()
                case "floors": FloorsView()
                case "health": HealthView()
                default: SettingsView()
                }
            }
        }
        #if DEBUG
        .onAppear { if let p = UserDefaults.standard.string(forKey: "page"), path.isEmpty { path.append(p) } }
        #endif
    }
}

struct QueryView: View {
    @Environment(AppModel.self) private var model
    enum Kind: String, CaseIterable {
        case places = "En uzun kaldığım yerler", longStops = "30 dakikayı aşan duraklar", distance = "Toplam mesafe", highest = "Ulaştığım en yüksek nokta", between = "İki yer arasındaki yolculuklar"
    }
    @State private var kind = Kind.places
    @State private var from = Calendar.tr.date(byAdding: .day, value: -6, to: Calendar.tr.startOfDay(for: Date()))!
    @State private var to = Date()
    @State private var origin: String?
    @State private var target: String?

    var body: some View {
        let a = from, b = to, key = [AnyHashable(a), AnyHashable(b)]
        List {
            Section {
                Picker("Ne arıyorsun?", selection: $kind) { ForEach(Kind.allCases, id: \.self) { Text($0.rawValue) } }.pickerStyle(.navigationLink)
                DatePicker("Başlangıç", selection: $from, in: ...to)
                DatePicker("Bitiş", selection: $to, in: from...)
                Button("Bu aralığı haritada göster") { model.openOnMap(a, b) }
            }
            Section("Sonuç") {
                switch kind {
                case .places:
                    Loaded(key: key) { try $0.places(a, b) } content: { (p: [Place]) in
                        if p.isEmpty { none }
                        ForEach(p.prefix(30)) { x in
                            LabeledContent { Text(Fmt.duration(x.total)).monospacedDigit() } label: {
                                Text(Fmt.coordinate(x.coordinate))
                                Text("\(x.visits) ziyaret, son: \(Fmt.dateTime(x.lastVisit))")
                            }
                        }
                    }
                case .longStops:
                    Loaded(key: key) { try $0.stops(a, b, minimum: 1800) } content: { (s: [Stop]) in
                        if s.isEmpty { none }
                        ForEach(s) { x in NavigationLink { StopDetailView(stop: x) } label: { StopRow(stop: x, showsDay: true) } }
                    }
                case .distance:
                    Loaded(key: key) { try $0.report(a, b) } content: { (r: Report) in
                        LabeledContent("GPS ile ölçülen", value: Fmt.distance(r.distance))
                        LabeledContent("Sinyalsiz bölümler (kuş uçuşu)", value: Fmt.distance(r.gapDistance))
                        LabeledContent("Yolculuk", value: "\(r.tripCount)")
                    }
                case .highest:
                    Loaded(key: key) { try $0.highestPoint(a, b) } content: { (p: RoutePoint?) in
                        if let p {
                            LabeledContent("Rakım (GPS)", value: Fmt.meters(p.altitude) + ", ±\(Int(p.verticalAccuracy ?? 0)) m")
                            LabeledContent("Zaman", value: Fmt.dateTime(p.timestamp))
                            LabeledContent("Konum", value: Fmt.coordinate(p.coordinate))
                        } else { Text("Yeterli güvenilir rakım ölçümü yok.").foregroundStyle(.secondary) }
                    }
                case .between: between(a, b, key)
                }
            }
        }
        .navigationTitle("Geçmişi sorgula").navigationBarTitleDisplayMode(.inline)
    }
    private var none: some View { Text("Bu aralıkta sonuç yok.").foregroundStyle(.secondary) }

    @ViewBuilder private func between(_ a: Date, _ b: Date, _ key: [AnyHashable]) -> some View {
        Loaded(key: key) { try $0.places(a, b) } content: { (p: [Place]) in
            let list = Array(p.prefix(30))
            picker("Nereden", $origin, list)
            picker("Nereye", $target, list)
            if let o = list.first(where: { $0.id == origin }), let t = list.first(where: { $0.id == target }) {
                Loaded(key: key + [o.id, t.id]) { try $0.trips(from: o.coordinate, to: t.coordinate, radius: 200, a, b) } content: { (r: [Trip]) in
                    if r.isEmpty { none }
                    ForEach(r) { x in NavigationLink { TripDetailView(tripID: x.id) } label: { TripRow(trip: x, showsDay: true) } }
                }
            } else { Text("Durduğun yerlerden ikisini seç.").foregroundStyle(.secondary) }
        }
    }
    private func picker(_ t: String, _ s: Binding<String?>, _ p: [Place]) -> some View {
        Picker(t, selection: s) {
            Text("Seç").tag(String?.none)
            ForEach(p) { Text("\(Fmt.coordinate($0.coordinate)) (\(Fmt.duration($0.total)))").tag(Optional($0.id)) }
        }
        .pickerStyle(.navigationLink)
    }
}

struct FloorsView: View {
    @State private var day = AppModel.shared.isDemo ? Date().addingTimeInterval(-86_400) : Date()
    var body: some View {
        let (a, b) = Calendar.tr.dayRange(day)
        List {
            DatePicker("Gün", selection: $day, in: ...Date(), displayedComponents: .date)
            Section { FloorList(from: a, to: b) } header: { Text("Katlar") } footer: { FloorNote() }
            Section {
                Loaded(key: a) { try $0.trips(a, b) } content: { (t: [Trip]) in
                    if t.isEmpty { Text("Yolculuk yok.").foregroundStyle(.secondary) }
                    ForEach(t) { x in
                        NavigationLink { TripDetailView(tripID: x.id) } label: {
                            LabeledContent { Text("↑ \(Fmt.meters(x.ascent))  ↓ \(Fmt.meters(x.descent))").monospacedDigit() } label: {
                                Text(Fmt.range(x.start, x.end))
                                Text(x.elevationSource.title)
                            }
                        }
                    }
                }
            } header: { Text("Yolculuklarda rakım") }
            Section("Bu telefonun algılayıcıları") {
                LabeledContent("Barometre", value: MotionService.hasBarometer ? "var" : "yok")
                LabeledContent("Adımsayarla kat sayımı", value: MotionService.hasFloorCounting ? "var" : "yok")
            }
        }
        .navigationTitle("Rakım ve katlar").navigationBarTitleDisplayMode(.inline)
    }
}

struct HealthView: View {
    @Environment(AppModel.self) private var model
    private struct Day: Sendable, Identifiable { var id: Date; var v: [HealthMetric: Double] }
    private struct Data: Sendable { var days: [Day]; var workouts: [WorkoutRecord]; var count: Int }
    var body: some View {
        let h = model.health
        List {
            Section {
                switch h.phase {
                case .unavailable: Text("Bu cihazda Sağlık verisi yok.")
                case .notAsked: Button("Sağlık'a erişim iste") { Task { await h.requestAccess(); await model.importHealth() } }
                case .ready: Button(h.lastImport == nil ? "Geçmişi içe aktar" : "Yeni verileri al") { Task { await model.importHealth() } }
                case .importing(let n): HStack { ProgressView(); Text("İçe aktarılıyor: \(n) kayıt") }
                case .failed(let e): Text(e).foregroundStyle(.red); Button("Yeniden dene") { Task { await model.importHealth() } }
                }
                if let d = h.lastImport { LabeledContent("Son aktarım", value: Fmt.dateTime(d)) }
            } footer: {
                Text("Apple, okuma izninin verilip verilmediğini uygulamalara bildirmez. Aşağıda \"veri yok\" görüyorsan ya kayıt yoktur ya da izin kapalıdır: Sağlık > profil > Uygulamalar > MyTrack.")
            }
            Loaded(key: "health") { s in
                let c = Calendar.tr, today = c.startOfDay(for: Date())
                let days = try (0..<14).map { n -> Day in
                    let a = c.date(byAdding: .day, value: -n, to: today)!, b = c.date(byAdding: .day, value: 1, to: a)!
                    var v: [HealthMetric: Double] = [:]
                    for m in HealthMetric.allCases { v[m] = try s.healthTotal(m, a, b) }
                    return Day(id: a, v: v)
                }
                return Data(days: days, workouts: Array(try s.workouts(.distantPast, .distantFuture).suffix(20).reversed()), count: try s.healthSampleCount())
            } content: { (d: Data) in
                Section {
                    ForEach(d.days) { x in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(Fmt.day(x.id)).font(.headline)
                            Text(line(x.v)).font(.subheadline).foregroundStyle(.secondary).monospacedDigit()
                        }
                    }
                } header: { Text("Son 14 gün") } footer: { Text("iPhone ve Apple Watch aynı anı kaydettiyse yalnızca biri sayılır. Toplamlar Sağlık uygulamasından biraz farklı olabilir. Saklanan ham kayıt: \(d.count)") }
                Section("Antrenmanlar") {
                    if d.workouts.isEmpty { Text("Veri yok").foregroundStyle(.secondary) }
                    ForEach(d.workouts) { w in
                        LabeledContent { Text(Fmt.duration(w.duration)) } label: {
                            Text(w.activityName)
                            Text([Fmt.dateTime(w.start), w.distance.map(Fmt.distance), w.energy.map { Fmt.number($0) + " kcal" }].compactMap { $0 }.joined(separator: ", "))
                        }
                    }
                }
            }
        }
        .navigationTitle("Sağlık verileri").navigationBarTitleDisplayMode(.inline)
    }
    private func line(_ v: [HealthMetric: Double]) -> String {
        let p = [v[.steps].map { Fmt.number($0) + " adım" }, v[.walkingRunningDistance].map { Fmt.distance($0) + " yürüme" }, v[.flightsClimbed].map { Fmt.number($0) + " kat çıkış" },
                 v[.cyclingDistance].map { Fmt.distance($0) + " bisiklet" }, v[.activeEnergy].map { Fmt.number($0) + " kcal" }].compactMap { $0 }
        return p.isEmpty ? "veri yok" : p.joined(separator: ", ")
    }
}
