import SwiftUI
import Charts
import TrackModels
import TrackStore

struct StatsView: View {
    enum Period: String, CaseIterable { case day = "Gün", week = "Hafta", month = "Ay", year = "Yıl"
        var component: Calendar.Component { switch self { case .day: .day; case .week: .weekOfYear; case .month: .month; case .year: .year } }
    }
    @State private var period = Period.week
    @State private var date = Date()
    private struct Bucket: Sendable, Identifiable { var id: Date; var km: Double }
    private struct Data: Sendable { var report: Report; var days: [Bucket]; var steps: Double?; var walk: Double?; var energy: Double? }

    var body: some View {
        let i = Calendar.tr.dateInterval(of: period.component, for: date)!
        let byMonth = period == .year
        NavigationStack {
            List {
                Section {
                    Picker("Dönem", selection: $period) { ForEach(Period.allCases, id: \.self) { Text($0.rawValue) } }.pickerStyle(.segmented)
                    HStack {
                        Button { shift(-1) } label: { Image(systemName: "chevron.left").frame(width: 44, height: 36) }.accessibilityLabel("Önceki dönem")
                        Spacer()
                        Text(title(i)).font(.headline)
                        Spacer()
                        Button { shift(1) } label: { Image(systemName: "chevron.right").frame(width: 44, height: 36) }.disabled(i.end > Date()).accessibilityLabel("Sonraki dönem")
                    }
                    .buttonStyle(.borderless)
                }
                Loaded(key: i) { s in
                    let c = Calendar.tr
                    var b: [Date: Double] = [:]
                    for d in try s.days(calendar: c, from: i.start, to: i.end) { b[byMonth ? c.dateInterval(of: .month, for: d.day)!.start : d.day, default: 0] += d.distance / 1000 }
                    return Data(report: try s.report(i.start, i.end), days: b.map { Bucket(id: $0.key, km: $0.value) }.sorted { $0.id < $1.id },
                                steps: try s.healthTotal(.steps, i.start, i.end), walk: try s.healthTotal(.walkingRunningDistance, i.start, i.end),
                                energy: try s.healthTotal(.activeEnergy, i.start, i.end))
                } content: { (d: Data) in content(d, i) }
            }
            .navigationTitle("İstatistik")
        }
    }

    @ViewBuilder private func content(_ d: Data, _ i: DateInterval) -> some View {
        let r = d.report
        if r.tripCount == 0 && r.longestStop == nil {
            Text("Bu dönemde konum kaydı yok.").foregroundStyle(.secondary)
        } else {
            if period != .day, d.days.count > 0 {
                Section("Mesafe (km)") {
                    Chart(d.days) { BarMark(x: .value("Tarih", $0.id, unit: period == .year ? .month : .day), y: .value("km", $0.km)) }
                        .chartXScale(domain: i.start...i.end).frame(height: 170)
                }
            }
            Section("Toplam") {
                StatGrid(items: [
                    ("Mesafe (GPS)", Fmt.distance(r.distance), r.gapDistance > 500 ? "sinyalsiz +\(Fmt.distance(r.gapDistance))" : nil), ("Hareket", Fmt.duration(r.moving), nil), ("Duraklama", Fmt.duration(r.stopped), nil),
                    ("Yolculuk", "\(r.tripCount)", nil), ("30 dk+ durak", "\(r.longStopCount)", nil),
                    ("Çıkılan kat", r.floorsUp.map { "~\($0)" } ?? "—", r.floorsUp == nil ? "ölçüm yok" : "tahmini"),
                    ("İnilen kat", r.floorsDown.map { "~\($0)" } ?? "—", r.floorsDown == nil ? "ölçüm yok" : "tahmini"),
                    ("Tırmanış", Fmt.meters(r.ascent), "yolculuklarda"), ("İniş", Fmt.meters(r.descent), "yolculuklarda")
                ])
            }
            Section("Türe göre mesafe") {
                ForEach(r.distanceByMovement.sorted { $0.value > $1.value }, id: \.key) { k, v in
                    HStack { Label { Text(k.title) } icon: { Image(systemName: k.icon).foregroundStyle(k.color) }; Spacer(); Text(Fmt.distance(v)).monospacedDigit() }
                }
            }
            Section("En uzunlar") {
                if let t = r.longestTrip { NavigationLink { TripDetailView(tripID: t.id) } label: { TripRow(trip: t, showsDay: true) } }
                if let s = r.longestStop { NavigationLink { StopDetailView(stop: s) } label: { StopRow(stop: s, showsDay: true) } }
            }
        }
        Section {
            LabeledContent("Adım", value: d.steps.map(Fmt.number) ?? "veri yok")
            LabeledContent("Yürüme ve koşma", value: d.walk.map(Fmt.distance) ?? "veri yok")
            LabeledContent("Aktif enerji", value: d.energy.map { Fmt.number($0) + " kcal" } ?? "veri yok")
        } header: { Text("Sağlık") } footer: { Text("GPS mesafesinden ayrı ölçülür ve toplamına katılmaz.") }
    }
    private func shift(_ n: Int) { date = Calendar.tr.date(byAdding: period.component, value: n, to: date)! }
    private func title(_ i: DateInterval) -> String {
        switch period {
        case .day: Fmt.day(i.start)
        case .week: "\(Fmt.shortDay(i.start))–\(Fmt.shortDay(i.end.addingTimeInterval(-1)))"
        case .month: i.start.formatted(.dateTime.month(.wide).year().locale(Fmt.locale))
        case .year: i.start.formatted(.dateTime.year().locale(Fmt.locale))
        }
    }
}
