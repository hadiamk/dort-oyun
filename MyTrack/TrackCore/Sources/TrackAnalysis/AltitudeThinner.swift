import Foundation

/// ~1 Hz barometre akışını kat analizini bozmadan seyreltir: değişim varsa sık, sabitken 20 sn'de bir.
public struct AltitudeThinner: Sendable {
    private var last: (t: Date, v: Double)?
    public init() {}
    public mutating func keep(_ t: Date, _ v: Double) -> Bool {
        guard let l = last else { last = (t, v); return true }
        let dt = t.timeIntervalSince(l.t)
        guard dt >= 20 || (dt >= 2 && abs(v - l.v) >= 0.3) else { return false }
        last = (t, v)
        return true
    }
}
