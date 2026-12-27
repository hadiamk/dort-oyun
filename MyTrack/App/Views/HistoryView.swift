import SwiftUI
import TrackModels
import TrackStore
import TrackPlayback
import TrackAnalysis

struct HistoryView: View {
    @State private var section = 0
    @State private var type: MovementType?
    @State private var minimum = 5.0
    private let far = Date.distantFuture

    var body: some View {
        NavigationStack {
            List {
                Picker("Görünüm", selection: $section) { Text("Günler").tag(0); Text("Yolculuklar").tag(1); Text("Duraklar").tag(2) }
                    .pickerStyle(.segmented).listRowBackground(Color.clear).listRowInsets(.init())
                switch section {
                case 0: days
                case 1: trips
                default: stops
                }
            }
            .navigationTitle("Geçmiş")
        }
    }
    private var days: some View {
        Loaded(key: "days") { try $0.days(calendar: .tr) } content: { (d: [DaySummary]) in
            if d.isEmpty { Text("Henüz kayıtlı gün yok.").foregroundStyle(.secondary) }
            ForEach(d) { x in
                NavigationLink { DayView(day: x.day) } label: {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(Fmt.day(x.day)).font(.headline)
                        Text("\(Fmt.distance(x.distance)), \(x.tripCount) yolculuk, \(x.stopCount) durak").font(.subheadline).foregroundStyle(.secondary)
                    }
                }
            }
        }
    }
    @ViewBuilder private var trips: some View {
        Picker("Hareket türü", selection: $type) {
            Text("Tümü").tag(MovementType?.none)
            ForEach([MovementType.vehicle, .walking, .running, .cycling], id: \.self) { Text($0.title).tag(Optional($0)) }
        }
        Loaded(key: "trips") { try $0.trips(.distantPast, .distantFuture) } content: { (all: [Trip]) in
            let t = all.reversed().filter { type == nil || $0.movement == type }
            if t.isEmpty { Text("Yolculuk bulunamadı.").foregroundStyle(.secondary) }
            ForEach(t) { x in NavigationLink { TripDetailView(tripID: x.id) } label: { TripRow(trip: x, showsDay: true) } }
        }
    }
    @ViewBuilder private var stops: some View {
        Picker("En az", selection: $minimum) { ForEach([5.0, 30, 60, 180], id: \.self) { Text(Fmt.duration($0 * 60)).tag($0) } }
        let m = minimum * 60
        Loaded(key: m) { try $0.stops(.distantPast, .distantFuture, minimum: m) } content: { (s: [Stop]) in
            if s.isEmpty { Text("Durak bulunamadı.").foregroundStyle(.secondary) }
            ForEach(s.reversed()) { x in NavigationLink { StopDetailView(stop: x) } label: { StopRow(stop: x, showsDay: true) } }
        }
    }
}

struct DayView: View {
    let day: Date
    var body: some View {
        List { DaySections(day: day) }.navigationTitle(Fmt.day(day)).navigationBarTitleDisplayMode(.inline)
    }
}

struct TripDetailView: View {
    @Environment(AppModel.self) private var model
    let tripID: Int64
    private struct Data: Sendable {
        var trip: Trip; var track: PlaybackTrack?; var pauses: [Stop]; var segments: [MovementClassification]
        var steps: Double?; var health: Double?; var cycling: Double?; var workouts: [WorkoutRecord]
    }
    /// Yeniden işlemede kimlik değişir; yolculuk başlangıç anıyla bulunur.
    @State private var anchor: Date?

    var body: some View {
        let id = tripID, at = anchor
        Loaded(key: id) { s -> Data? in
            let found = try at.map { a in try s.trips(a.addingTimeInterval(-60), a.addingTimeInterval(60)).min { abs($0.start.timeIntervalSince(a)) < abs($1.start.timeIntervalSince(a)) } } ?? s.trip(id: id)
            guard let t = found else { return nil }
            let seg = try s.classifications(t.start, t.end).filter { $0.tripID == t.id }
            let pauses = try s.pauses(tripID: t.id)
            return Data(trip: t, track: PlaybackTrack(points: try s.routePoints(t.start, t.end), stops: pauses, segments: seg), pauses: pauses, segments: seg,
                        steps: try s.healthTotal(.steps, t.start, t.end), health: try s.healthTotal(.walkingRunningDistance, t.start, t.end),
                        cycling: try s.healthTotal(.cyclingDistance, t.start, t.end), workouts: try s.workouts(t.start, t.end))
        } content: { (d: Data?) in
            if let d { list(d).onAppear { anchor = d.trip.start } } else { ContentUnavailableView("Yolculuk bulunamadı", systemImage: "map") }
        }
        .navigationTitle("Yolculuk").navigationBarTitleDisplayMode(.inline)
    }

    private func list(_ d: Data) -> some View {
        let t = d.trip
        return List {
            Section {
                RouteMapView(track: d.track).frame(height: 260).listRowInsets(.init())
                Button { model.openOnMap(t.start, t.end) } label: { Label("Haritada oynat", systemImage: "play.circle.fill") }
            } header: { Text("\(Fmt.day(t.start)), \(Fmt.range(t.start, t.end))") }
            Section("Hareket türü") {
                Menu {
                    ForEach([MovementType.vehicle, .walking, .running, .cycling], id: \.self) { m in
                        Button { Task { await model.setMovement(t, to: m) } } label: { Label(m.title, systemImage: m.icon) }
                    }
                    if t.isManualMovement { Button("Otomatik tahmine dön") { Task { await model.setMovement(t, to: nil) } } }
                } label: {
                    HStack { Label(t.movementText, systemImage: t.movement.icon); Spacer(); Text("Düzelt") }
                }
                if d.segments.count > 1 {
                    ForEach(d.segments) { s in LabeledContent(s.type.title, value: Fmt.range(s.start, s.end)).font(.subheadline) }
                }
            }
            Section {
                StatGrid(items: [
                    ("Mesafe", Fmt.distance(t.distance), nil),
                    ("Toplam süre", Fmt.duration(t.duration), nil),
                    ("Hareket", Fmt.duration(t.movingDuration), nil),
                    ("Duraklama", Fmt.duration(t.pausedDuration), nil),
                    ("Ortalama hız", Fmt.speed(t.averageSpeed), "hareket hâlinde"),
                    ("En yüksek hız", Fmt.speed(t.maxSpeed), t.maxSpeed == nil ? "güvenilir ölçüm yok" : nil)
                ])
                if t.gapDistance > 50 || t.unknownDuration > 120 {
                    Text("\(Fmt.duration(t.unknownDuration)) sinyal yoktu. Bu sırada en az \(Fmt.distance(t.gapDistance)) yer değiştirdin (kuş uçuşu); mesafeye eklenmedi.").font(.footnote)
                }
            } footer: { Text("Ortalama konum doğruluğu ±\(Int(t.averageAccuracy)) m") }
            Section {
                if let k = d.track { AltitudeChart(track: k, time: nil) }
                StatGrid(items: [
                    ("Başlangıç", Fmt.meters(t.startAltitude), nil), ("Bitiş", Fmt.meters(t.endAltitude), nil),
                    ("En yüksek", Fmt.meters(t.maxAltitude), nil), ("En düşük", Fmt.meters(t.minAltitude), nil),
                    ("Tırmanış", Fmt.meters(t.ascent), nil), ("İniş", Fmt.meters(t.descent), nil)
                ])
            } header: { Text("Rakım") } footer: {
                Text("Mutlak rakım GPS'ten gelir ve 10 m'ye kadar sapabilir. Tırmanış ve iniş kaynağı: \(t.elevationSource.title).")
            }
            if !d.pauses.isEmpty {
                Section("Kısa duraklamalar") { ForEach(d.pauses) { p in LabeledContent(Fmt.range(p.arrival, p.departure), value: Fmt.duration(p.duration)) } }
            }
            Section {
                LabeledContent("Adım", value: d.steps.map(Fmt.number) ?? "veri yok")
                LabeledContent("Yürüme ve koşma", value: d.health.map(Fmt.distance) ?? "veri yok")
                LabeledContent("Bisiklet", value: d.cycling.map(Fmt.distance) ?? "veri yok")
                ForEach(d.workouts) { w in LabeledContent(w.activityName, value: Fmt.duration(w.duration)) }
            } header: { Text("Aynı sürede Sağlık verileri") } footer: { Text("Karşılaştırma içindir; GPS mesafesine eklenmez.") }
        }
    }
}

struct StopDetailView: View {
    @Environment(AppModel.self) private var model
    let stop: Stop
    var body: some View {
        let s = stop
        List {
            Section {
                LabeledContent("Varış", value: Fmt.dateTime(s.arrival))
                LabeledContent("Ayrılış", value: s.isOpen ? "henüz ayrılmadın" : (s.departureEstimated ? "yaklaşık " : "") + Fmt.dateTime(s.departure))
                LabeledContent("Kalış süresi", value: Fmt.duration(s.duration))
                LabeledContent("Konum", value: Fmt.coordinate(s.coordinate)).textSelection(.enabled)
                LabeledContent("Konum doğruluğu", value: "±\(Int(s.accuracy)) m")
            } footer: { if s.departureEstimated { Text("Sen dururken pil için GPS kapalıydı. Ayrılış saati, yeniden hareket ettiğin konumdan hesaplandı.") } }
            if s.kind == .stay { Section { FloorList(from: s.arrival, to: s.departure) } header: { Text("Bina içi kat hareketi") } footer: { FloorNote() } }
            Button { model.openOnMap(s.arrival.addingTimeInterval(-1800), s.departure.addingTimeInterval(1800)) } label: { Label("Haritada göster", systemImage: "map") }
        }
        .navigationTitle("Durak").navigationBarTitleDisplayMode(.inline)
    }
}

struct FloorNote: View {
    var body: some View { Text("Kat sayıları tahmindir: ölçülen yükseklik, Ayarlar'daki kat yüksekliğine bölünür.") }
}

struct FloorList: View {
    let from: Date
    let to: Date
    private struct Data: Sendable { var events: [FloorEvent]; var report: Report }
    var body: some View {
        let a = from, b = to
        Loaded(key: [a, b]) { s in Data(events: try s.floorEvents(a, b), report: try s.report(a, b)) } content: { (d: Data) in
            if d.report.floorsUp == nil {
                Text("Bu süre için dikey ölçüm yok, bu yüzden tahmin yapılmadı.").foregroundStyle(.secondary)
            } else if d.events.isEmpty {
                Text("Kat değişimi algılanmadı.").foregroundStyle(.secondary)
            } else {
                let h = d.events.compactMap(\.heightChange)
                StatGrid(items: [
                    ("Çıkılan", "~\(d.report.floorsUp ?? 0) kat", nil),
                    ("İnilen", d.report.floorsDown.map { "~\($0) kat" } ?? "—", d.report.floorsDown == nil ? "ölçülemiyor" : nil),
                    ("Dikey hareket", h.isEmpty ? "—" : "\(Int(h.reduce(0) { $0 + abs($1) })) m", nil)
                ])
                ForEach(d.events) { e in
                    HStack {
                        Image(systemName: e.floorsUp > 0 ? "arrow.up" : "arrow.down").foregroundStyle(.tint).frame(width: 28)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(text(e)).font(.headline)
                            Text("\(e.method.title), \(confidenceText(e.confidence))" + (e.likelyElevator ? ", asansör olabilir" : "")).font(.subheadline).foregroundStyle(.secondary)
                        }
                        Spacer()
                        Text(Fmt.time(e.start)).foregroundStyle(.secondary).monospacedDigit()
                    }
                }
            }
        }
    }
    private func text(_ e: FloorEvent) -> String {
        var p: [String] = []
        if e.floorsUp > 0 { p.append("~\(e.floorsUp) kat çıkış") }
        if let d = e.floorsDown, d > 0 { p.append("~\(d) kat iniş") }
        return p.joined(separator: ", ") + (e.heightChange.map { " (\(Int(abs($0).rounded())) m)" } ?? "")
    }
}
