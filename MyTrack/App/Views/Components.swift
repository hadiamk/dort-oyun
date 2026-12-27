import SwiftUI
import TrackModels
import TrackStore

typealias TrackStoreRef = TrackStore

struct Stat: View {
    let title: String
    let value: String
    var note: String?
    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(value).font(.title3.weight(.semibold)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.7)
            Text(title).font(.caption).foregroundStyle(.secondary)
            if let note { Text(note).font(.caption2).foregroundStyle(.secondary) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

struct StatGrid: View {
    let items: [(String, String, String?)]
    var body: some View {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 100), alignment: .topLeading)], alignment: .leading, spacing: 14) {
            ForEach(items, id: \.0) { Stat(title: $0.0, value: $0.1, note: $0.2) }
        }
        .padding(.vertical, 4)
    }
}

struct TripRow: View {
    let trip: Trip
    var showsDay = false
    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: trip.movement.icon).font(.body.weight(.semibold)).foregroundStyle(trip.movement.color).frame(width: 28)
            VStack(alignment: .leading, spacing: 2) {
                Text(Fmt.distance(trip.distance)).font(.headline).monospacedDigit()
                Text("\(trip.movement.title), \(Fmt.duration(trip.duration))").font(.subheadline).foregroundStyle(.secondary)
            }
            Spacer()
            VStack(alignment: .trailing, spacing: 2) {
                if showsDay { Text(Fmt.shortDay(trip.start)).font(.subheadline) }
                Text(Fmt.range(trip.start, trip.end)).font(.subheadline).foregroundStyle(.secondary).monospacedDigit()
            }
        }
        .accessibilityElement(children: .combine)
    }
}

struct StopRow: View {
    let stop: Stop
    var showsDay = false
    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: "mappin.circle.fill").font(.body.weight(.semibold)).foregroundStyle(.secondary).frame(width: 28)
            VStack(alignment: .leading, spacing: 2) {
                Text(Fmt.duration(stop.duration)).font(.headline).monospacedDigit()
                Text(stop.isOpen ? "Hâlâ burada" : "Durak").font(.subheadline).foregroundStyle(.secondary)
            }
            Spacer()
            VStack(alignment: .trailing, spacing: 2) {
                if showsDay { Text(Fmt.shortDay(stop.arrival)).font(.subheadline) }
                Text(stop.isOpen ? "\(Fmt.time(stop.arrival))–" : (stop.departureEstimated ? "\(Fmt.time(stop.arrival))–~\(Fmt.time(stop.departure))" : Fmt.range(stop.arrival, stop.departure)))
                    .font(.subheadline).foregroundStyle(.secondary).monospacedDigit()
            }
        }
        .accessibilityElement(children: .combine)
    }
}

/// Veri değiştikçe yeniden yükleyen yardımcı.
struct Loaded<T: Sendable, Content: View>: View {
    @Environment(AppModel.self) private var model
    let key: AnyHashable
    let load: @Sendable (TrackStoreRef) throws -> T
    @ViewBuilder let content: (T) -> Content
    @State private var value: T?

    var body: some View {
        Group {
            if let value { content(value) } else { ProgressView().frame(maxWidth: .infinity, minHeight: 120) }
        }
        .task(id: [key, AnyHashable(model.dataVersion)]) {
            let load = load
            if let v = await model.read({ try load($0) }) { value = v }
        }
    }
}

enum TimelineItem: Identifiable {
    case trip(Trip), stop(Stop)
    var id: String { switch self { case .trip(let t): "t\(t.id)"; case .stop(let s): "s\(s.id)" } }
    var start: Date { switch self { case .trip(let t): t.start; case .stop(let s): s.arrival } }
    static func merge(_ t: [Trip], _ s: [Stop]) -> [TimelineItem] {
        (t.map(TimelineItem.trip) + s.map(TimelineItem.stop)).sorted { $0.start < $1.start }
    }
}

struct TimelineRows: View {
    let items: [TimelineItem]
    var body: some View {
        ForEach(items) { i in
            switch i {
            case .trip(let t): NavigationLink { TripDetailView(tripID: t.id) } label: { TripRow(trip: t) }
            case .stop(let s): NavigationLink { StopDetailView(stop: s) } label: { StopRow(stop: s) }
            }
        }
    }
}
