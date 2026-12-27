import SwiftUI
import UIKit
import TrackModels

enum Fmt {
    static let locale = Locale(identifier: "tr_TR")
    static func distance(_ m: Double) -> String {
        m < 1000 ? "\(Int(m.rounded())) m" : (m / 1000).formatted(.number.precision(.fractionLength(m < 100_000 ? 1 : 0)).locale(locale)) + " km"
    }
    static func speed(_ v: Double?) -> String { v.map { "\(Int(($0 * 3.6).rounded())) km/sa" } ?? "—" }
    static func meters(_ v: Double?) -> String { v.map { "\(Int($0.rounded())) m" } ?? "—" }
    static func duration(_ s: TimeInterval) -> String {
        let m = Int((s / 60).rounded())
        if m < 1 { return "\(Int(s)) sn" }
        if m < 60 { return "\(m) dk" }
        if m < 48 * 60 { return m % 60 == 0 ? "\(m / 60) sa" : "\(m / 60) sa \(m % 60) dk" }
        return "\(m / 1440) gün \(m % 1440 / 60) sa"
    }
    static func time(_ d: Date) -> String { d.formatted(.dateTime.hour(.twoDigits(amPM: .omitted)).minute(.twoDigits).locale(locale)) }
    static func timeSeconds(_ d: Date) -> String { d.formatted(.dateTime.hour(.twoDigits(amPM: .omitted)).minute(.twoDigits).second(.twoDigits).locale(locale)) }
    static func day(_ d: Date) -> String { d.formatted(.dateTime.day().month(.wide).weekday(.wide).locale(locale)) }
    static func shortDay(_ d: Date) -> String { d.formatted(.dateTime.day().month(.abbreviated).locale(locale)) }
    static func dateTime(_ d: Date) -> String { d.formatted(.dateTime.day().month(.abbreviated).year().hour(.twoDigits(amPM: .omitted)).minute(.twoDigits).locale(locale)) }
    static func number(_ v: Double) -> String { v.formatted(.number.precision(.fractionLength(0)).locale(locale)) }
    static func coordinate(_ c: Coordinate) -> String { String(format: "%.5f, %.5f", locale: Locale(identifier: "en_US_POSIX"), c.latitude, c.longitude) }
    static func range(_ a: Date, _ b: Date) -> String { "\(time(a))–\(time(b))" }
}

extension Calendar {
    static var tr: Calendar {
        var c = Calendar(identifier: .gregorian)
        c.locale = Fmt.locale
        c.firstWeekday = 2
        c.timeZone = .current
        return c
    }
    func dayRange(_ d: Date) -> (Date, Date) {
        let a = startOfDay(for: d)
        return (a, date(byAdding: .day, value: 1, to: a)!)
    }
}

extension MovementType {
    var title: String {
        switch self {
        case .vehicle: "Araç"
        case .walking: "Yürüyüş"
        case .running: "Koşu"
        case .cycling: "Bisiklet"
        case .stationary: "Hareketsiz"
        case .unknown: "Belirsiz"
        }
    }
    var icon: String {
        switch self {
        case .vehicle: "car.fill"
        case .walking: "figure.walk"
        case .running: "figure.run"
        case .cycling: "bicycle"
        case .stationary: "pause.circle.fill"
        case .unknown: "questionmark.circle"
        }
    }
    var uiColor: UIColor {
        switch self {
        case .vehicle: UIColor(red: 0.13, green: 0.40, blue: 0.86, alpha: 1)
        case .walking: UIColor(red: 0.05, green: 0.60, blue: 0.40, alpha: 1)
        case .running: UIColor(red: 0.82, green: 0.22, blue: 0.24, alpha: 1)
        case .cycling: UIColor(red: 0.90, green: 0.50, blue: 0.05, alpha: 1)
        case .stationary, .unknown: .systemGray
        }
    }
    var color: Color { Color(uiColor: uiColor) }
}

func confidenceText(_ v: Double) -> String {
    switch ConfidenceLevel(v) {
    case .low: "düşük güven"
    case .medium: "orta güven"
    case .high: "yüksek güven"
    }
}

extension Trip {
    var movementText: String { isManualMovement ? "\(movement.title), senin düzeltmen" : "\(movement.title), \(confidenceText(confidence))" }
}
extension FloorMethod {
    var title: String {
        switch self {
        case .barometer: "barometre"
        case .pedometer: "adımsayar"
        case .healthKit: "Sağlık"
        }
    }
}
extension ElevationSource {
    var title: String {
        switch self {
        case .none: "ölçüm yok"
        case .gps: "GPS (kaba)"
        case .barometer: "barometre"
        }
    }
}
