import SwiftUI
import Charts
import TrackModels
import TrackStore
import TrackPlayback

struct MapScreen: View {
    @Environment(AppModel.self) private var model
    @State private var from = Calendar.tr.startOfDay(for: Date())
    @State private var to = Date()
    @State private var track: PlaybackTrack?
    @State private var raw: [LocationPoint] = []
    @State private var rejected = 0
    @State private var showsRaw = false
    @State private var satellite = false
    @State private var follow = true
    @State private var isLoading = false
    @State private var picksRange = false
    @State private var stop: Stop?
    @State private var measuring = false
    @State private var picks: [Int] = []
    @State private var inspected: Int?

    private var player: PlaybackController { model.playback }

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                RouteMapView(track: track, raw: showsRaw ? raw : [], animated: true, follow: follow && player.isPlaying,
                             picks: marks, satellite: satellite, showsUser: track == nil && !model.isDemo, controller: player, onTap: tap, onStop: { stop = $0 })
                    .ignoresSafeArea(edges: .horizontal)
                    .overlay(alignment: .top) { banner }
                    .overlay(alignment: .topTrailing) { mapButtons }
                    .overlay { if isLoading { ProgressView().controlSize(.large) } }
                if let track { PlayerPanel(track: track) }
            }
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .principal) {
                    Button { picksRange = true } label: {
                        HStack(spacing: 4) {
                            Text(title).font(.headline)
                            Image(systemName: "chevron.down").font(.caption.weight(.bold))
                        }
                    }
                    .accessibilityHint("Tarih ve saat aralığını değiştir")
                }
            }
        }
        .sheet(isPresented: $picksRange) { RangePicker(from: $from, to: $to) }
        .sheet(item: $stop) { s in NavigationStack { StopDetailView(stop: s) }.presentationDetents([.medium, .large]) }
        .task(id: LoadKey(from: from, to: to, version: model.dataVersion)) { await load() }
        .onChange(of: player.requested, initial: true) { _, r in
            guard let r else { return }
            from = r.lowerBound
            to = r.upperBound
            player.requested = nil
        }
    }

    private struct LoadKey: Equatable {
        var from: Date
        var to: Date
        var version: Int
    }

    private var title: String {
        let c = Calendar.tr
        if c.isDate(from, inSameDayAs: to.addingTimeInterval(-1)) { return "\(Fmt.shortDay(from)) \(Fmt.time(from))–\(Fmt.time(to))" }
        return "\(Fmt.shortDay(from))–\(Fmt.shortDay(to))"
    }

    private var marks: [Coordinate] {
        guard let track else { return [] }
        return (measuring ? picks : inspected.map { [$0] } ?? []).filter(track.points.indices.contains).map { track.points[$0].coordinate }
    }

    private func load() async {
        isLoading = track == nil
        let a = from, b = to
        let r = await model.read { s -> (PlaybackTrack?, [LocationPoint], Int) in
            let t = PlaybackTrack(points: try s.routePoints(a, b), stops: try s.stops(a, b, includePauses: true), segments: try s.classifications(a, b), range: a...max(a, b))
            // Çok günlük aralıkta ham çizgi okunaksız olur; belleği de doldurma.
            let raw = b.timeIntervalSince(a) <= 2 * 86_400 ? try s.rawPoints(a, b).filter { $0.horizontalAccuracy >= 0 && $0.horizontalAccuracy <= 1000 } : []
            return (t, raw, try s.rejectedCounts(a, b).values.reduce(0, +))
        }
        isLoading = false
        guard let r, !Task.isCancelled else { return }
        let changed = track?.start != r.0?.start || track?.end != r.0?.end || track?.points.count != r.0?.points.count
        track = r.0
        raw = r.1
        rejected = r.2
        if changed {
            picks = []
            inspected = nil
            player.load(r.0)
            #if DEBUG
            if model.isDemo, let v = UserDefaults.standard.string(forKey: "seek").flatMap(Double.init) {
                player.seek(progress: v)
                if ProcessInfo.processInfo.arguments.contains("-autoplay") { player.setSpeed(player.oneMinuteSpeed); player.play() }
            }
            #endif
        }
    }

    private func tap(_ c: Coordinate) {
        guard let track, let n = track.nearest(to: c) else { return }
        if measuring {
            if picks.count >= 2 { picks = [] }
            picks.append(n.index)
        } else if inspected != nil {
            inspected = nil
        } else {
            inspected = n.index
        }
    }

    @ViewBuilder private var banner: some View {
        Group {
            if track == nil, !isLoading {
                Text("Bu aralıkta kayıt yok. Üstteki tarihten başka bir aralık seç.")
            } else if measuring, let track {
                if picks.count == 2, picks.allSatisfy(track.points.indices.contains) {
                    let m = track.measure(picks[0], picks[1])
                    VStack(alignment: .leading, spacing: 2) {
                        Text("A–B: \(Fmt.distance(m.routeDistance)) yol, \(Fmt.duration(m.elapsed))").font(.headline)
                        Text("Kuş uçuşu \(Fmt.distance(m.straightDistance))" + (m.includesGap ? ". Arada sinyal kaybı var; gerçek yol daha uzun." : "")).font(.caption)
                    }
                } else { Text(picks.isEmpty ? "Rotada ilk noktaya dokun" : "Şimdi ikinci noktaya dokun") }
            } else if let i = inspected, let track, track.points.indices.contains(i) {
                let p = track.points[i]
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("\(Fmt.shortDay(p.timestamp)) \(Fmt.timeSeconds(p.timestamp)), \(Fmt.speed(p.speed))").font(.headline)
                        Text("\(Fmt.coordinate(p.coordinate)), ±\(Int(p.accuracy)) m, rakım \(Fmt.meters(p.altitude))").font(.caption)
                    }
                    Button("Bu ana git") { player.seek(to: p.timestamp); inspected = nil }.buttonStyle(.bordered).controlSize(.small)
                }
            } else if showsRaw {
                Text(raw.isEmpty ? "Ham kayıt en fazla 2 günlük aralıkta gösterilir." : "Pembe çizgi ham GPS: \(raw.count) nokta, \(rejected) tanesi rotadan elendi")
            }
        }
        .font(.subheadline)
        .padding(.horizontal, 14).padding(.vertical, 10)
        .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 12))
        .padding(.leading, 12).padding(.trailing, 64).padding(.top, 8)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var mapButtons: some View {
        VStack(spacing: 0) {
            toggle("ruler", "İki nokta arasını ölç", measuring) { measuring.toggle(); picks = []; inspected = nil }
            Divider()
            toggle("location.viewfinder", "İşaretçiyi takip et", follow) { follow.toggle() }
            Divider()
            toggle("point.topleft.down.to.point.bottomright.curvepath", "Ham GPS kaydını göster", showsRaw) { showsRaw.toggle() }
            Divider()
            toggle("globe.europe.africa", "Uydu görünümü", satellite) { satellite.toggle() }
        }
        .frame(width: 44)
        .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 10))
        .padding(.trailing, 10).padding(.top, 8)
    }
    private func toggle(_ icon: String, _ label: String, _ on: Bool, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: icon).font(.system(size: 17, weight: on ? .bold : .regular)).frame(width: 44, height: 44)
                .foregroundStyle(on ? Color.accentColor : Color.primary)
        }
        .accessibilityLabel(label)
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}

struct PlayerPanel: View {
    @Environment(AppModel.self) private var model
    let track: PlaybackTrack
    @State private var jumping = false
    @State private var showsChart = true
    private var p: PlaybackController { model.playback }

    var body: some View {
        VStack(spacing: 10) {
            if let s = p.state {
                HStack(alignment: .firstTextBaseline) {
                    Button { jumping = true } label: {
                        Text(Fmt.timeSeconds(s.time)).font(.title2.weight(.semibold)).monospacedDigit()
                    }
                    .accessibilityLabel("Saat \(Fmt.timeSeconds(s.time)). İstediğin saate atla")
                    if !Calendar.tr.isDate(track.start, inSameDayAs: track.end) { Text(Fmt.shortDay(s.time)).foregroundStyle(.secondary) }
                    Spacer()
                    if let st = s.stop {
                        Label("Durakta: \(Fmt.duration(st.duration))", systemImage: "pause.circle.fill").foregroundStyle(.secondary)
                    } else if s.isGap {
                        Label("Sinyal yok, konum tahmini", systemImage: "antenna.radiowaves.left.and.right.slash").foregroundStyle(.secondary)
                    } else {
                        Label(s.movement.title, systemImage: s.movement.icon).foregroundStyle(s.movement.color)
                    }
                }
                .font(.subheadline)
                HStack {
                    Stat(title: "Hız", value: Fmt.speed(s.speed))
                    Stat(title: "Mesafe", value: Fmt.distance(s.distance))
                    Stat(title: "Rakım (GPS)", value: Fmt.meters(s.altitude))
                    Button { withAnimation { showsChart.toggle() } } label: {
                        Image(systemName: "chart.xyaxis.line").frame(width: 44, height: 44)
                    }
                    .accessibilityLabel(showsChart ? "Rakım grafiğini gizle" : "Rakım grafiğini göster")
                }
                if showsChart { AltitudeChart(track: track, time: s.time) { p.seek(to: $0) } }
            }
            Slider(value: Binding(get: { p.progress }, set: { p.seek(progress: $0) }))
                .accessibilityLabel("Zaman çizelgesi")
            HStack(spacing: 4) {
                control("backward.end.fill", "Baştan başlat") { p.restart() }
                control("gobackward.10", "10 dakika geri") { p.skip(-600) }
                Button { p.toggle() } label: {
                    Image(systemName: p.isPlaying ? "pause.fill" : "play.fill").font(.title2).frame(width: 56, height: 48)
                }
                .buttonStyle(.borderedProminent)
                .accessibilityLabel(p.isPlaying ? "Duraklat" : "Oynat")
                control("goforward.10", "10 dakika ileri") { p.skip(600) }
                Spacer()
                Menu {
                    ForEach(PlaybackClock.speeds.reversed(), id: \.self) { s in Button("\(Int(s))×") { p.setSpeed(s) } }
                    Button("Tamamı 1 dakikada (\(Fmt.number(p.oneMinuteSpeed))×)") { p.setSpeed(p.oneMinuteSpeed) }
                } label: {
                    Text("\(Fmt.number(p.speed))×").font(.headline).monospacedDigit().frame(minWidth: 56, minHeight: 44)
                }
                .accessibilityLabel("Oynatma hızı \(Fmt.number(p.speed)) kat")
            }
        }
        .padding(.horizontal, 16).padding(.vertical, 10)
        .background(.background)
        .sheet(isPresented: $jumping) { JumpSheet(track: track) { p.seek(to: $0) }.presentationDetents([.height(320)]) }
    }
    private func control(_ icon: String, _ label: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) { Image(systemName: icon).font(.title3).frame(width: 46, height: 44) }.accessibilityLabel(label)
    }
}

private struct JumpSheet: View {
    @Environment(\.dismiss) private var dismiss
    let track: PlaybackTrack
    let go: (Date) -> Void
    @State private var time: Date
    init(track: PlaybackTrack, go: @escaping (Date) -> Void) {
        self.track = track
        self.go = go
        _time = State(initialValue: track.start)
    }
    var body: some View {
        NavigationStack {
            DatePicker("Saat", selection: $time, in: track.start...track.end,
                       displayedComponents: Calendar.tr.isDate(track.start, inSameDayAs: track.end) ? [.hourAndMinute] : [.date, .hourAndMinute])
                .datePickerStyle(.wheel).labelsHidden()
                .navigationTitle("Saate atla").navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Git") { go(time); dismiss() } } }
        }
    }
}

struct AltitudeChart: View {
    let track: PlaybackTrack
    let time: Date?
    var seek: ((Date) -> Void)?
    private struct P: Identifiable { let id: Int; let t: Date; let v: Double; let run: Int }
    @State private var data: [P] = []

    var body: some View {
        Group {
            if data.count < 2 {
                Text("Bu aralıkta güvenilir rakım ölçümü yok").font(.caption).foregroundStyle(.secondary).frame(maxWidth: .infinity)
            } else {
                Chart {
                    ForEach(data) { LineMark(x: .value("Saat", $0.t), y: .value("Rakım", $0.v), series: .value("Parça", $0.run)) }
                    if let time { RuleMark(x: .value("Şimdi", time)).foregroundStyle(.primary).lineStyle(.init(lineWidth: 1.5)) }
                }
                .chartXScale(domain: track.start...track.end)
                .chartYScale(domain: .automatic(includesZero: false))
                .chartYAxis { AxisMarks(position: .leading, values: .automatic(desiredCount: 3)) { v in
                    AxisGridLine()
                    AxisValueLabel { if let d = v.as(Double.self) { Text("\(Int(d)) m") } }
                } }
                .chartXAxis { AxisMarks(values: .automatic(desiredCount: 4)) { v in
                    AxisValueLabel { if let d = v.as(Date.self) { Text(track.end.timeIntervalSince(track.start) > 86_400 * 1.5 ? Fmt.shortDay(d) : Fmt.time(d)) } }
                } }
                .chartOverlay { proxy in
                    GeometryReader { g in
                        Rectangle().fill(.clear).contentShape(Rectangle())
                            .gesture(DragGesture(minimumDistance: 0).onChanged { v in
                                guard let f = proxy.plotFrame, let d: Date = proxy.value(atX: v.location.x - g[f].origin.x) else { return }
                                seek?(d)
                            }, including: seek == nil ? .none : .all)
                    }
                }
                .frame(height: 84)
                .accessibilityLabel("Rakım grafiği")
            }
        }
        .task(id: "\(track.start)\(track.end)\(track.points.count)") { build() }
    }

    private func build() {
        let good = track.points.filter { $0.altitude != nil && ($0.verticalAccuracy ?? 99) <= 20 }
        let step = max(1, good.count / 300)
        var out: [P] = [], run = 0
        for i in stride(from: 0, to: good.count, by: step) {
            // Kümenin ortancası: tek ölçümlük sıçrama grafiğe girmez.
            let w = good[i..<min(good.count, i + max(step, 5))].map { $0.altitude! }.sorted()
            if let l = out.last, good[i].timestamp.timeIntervalSince(l.t) > 1800 { run += 1 }
            out.append(P(id: i, t: good[i].timestamp, v: w[w.count / 2], run: run))
        }
        data = out
    }
}

struct RangePicker: View {
    @Environment(\.dismiss) private var dismiss
    @Binding var from: Date
    @Binding var to: Date
    @State private var a = Date()
    @State private var b = Date()
    @State private var single = true

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    HStack {
                        preset("Bugün") { Calendar.tr.startOfDay(for: Date()) } end: { Date() }
                        preset("Dün") { Calendar.tr.date(byAdding: .day, value: -1, to: Calendar.tr.startOfDay(for: Date()))! } end: { Calendar.tr.startOfDay(for: Date()) }
                        preset("Son 7 gün") { Calendar.tr.date(byAdding: .day, value: -6, to: Calendar.tr.startOfDay(for: Date()))! } end: { Date() }
                    }
                    .buttonStyle(.bordered)
                }
                Section {
                    Toggle("Tek gün", isOn: $single)
                    if single {
                        DatePicker("Gün", selection: Binding(get: { a }, set: { move(to: $0) }), in: ...Date(), displayedComponents: .date)
                        DatePicker("Başlangıç", selection: $a, displayedComponents: .hourAndMinute)
                        DatePicker("Bitiş", selection: $b, displayedComponents: .hourAndMinute)
                        Button("Günün tamamı") { (a, b) = wholeDay(a) }
                    } else {
                        DatePicker("Başlangıç", selection: $a, in: ...Date())
                        DatePicker("Bitiş", selection: $b)
                    }
                } footer: { if b <= a { Text("Bitiş, başlangıçtan sonra olmalı.").foregroundStyle(.red) } }
            }
            .navigationTitle("Tarih ve saat").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Vazgeç") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Göster") { from = a; to = b; dismiss() }.disabled(b <= a) }
            }
            .onAppear {
                a = from
                b = to
                single = Calendar.tr.isDate(from, inSameDayAs: to.addingTimeInterval(-1))
                // Gece yarısı bitişi, saat seçicide aynı günün sonu olarak görünsün.
                if single, !Calendar.tr.isDate(a, inSameDayAs: b) { b = b.addingTimeInterval(-60) }
            }
        }
        .presentationDetents([.medium, .large])
    }
    private func wholeDay(_ d: Date) -> (Date, Date) { let r = Calendar.tr.dayRange(d); return (r.0, r.1.addingTimeInterval(-1)) }
    private func move(to day: Date) {
        let c = Calendar.tr
        func shift(_ t: Date) -> Date {
            let h = c.dateComponents([.hour, .minute, .second], from: t)
            return c.date(bySettingHour: h.hour!, minute: h.minute!, second: h.second!, of: day) ?? day
        }
        (a, b) = (shift(a), shift(b))
    }
    private func preset(_ t: String, _ s: @escaping () -> Date, end: @escaping () -> Date) -> some View {
        Button(t) { from = s(); to = end(); dismiss() }
    }
}
