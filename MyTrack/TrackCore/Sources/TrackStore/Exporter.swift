import Foundation
import TrackModels

/// Dosyaya akıtarak yazar; yıllık geçmiş belleğe alınmaz.
public struct Exporter: Sendable {
    public enum Format: String, CaseIterable, Sendable { case csvRaw, csvRoute, csvTrips, csvStops, gpx }
    let store: TrackStore
    public init(store: TrackStore) { self.store = store }

    public func export(_ f: Format, _ a: Date, _ b: Date, to url: URL) throws {
        try Data().write(to: url)
        let h = try FileHandle(forWritingTo: url)
        defer { try? h.close() }
        var buf = ""
        func out(_ s: String) throws {
            buf += s
            buf += "\n"
            if buf.utf8.count > 64_000 { try h.write(contentsOf: Data(buf.utf8)); buf = "" }
        }
        let iso = ISO8601DateFormatter()
        iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        func d(_ t: Date) -> String { iso.string(from: t) }
        func n(_ v: Double?, _ digits: Int = 2) -> String { v.map { String(format: "%.\(digits)f", $0) } ?? "" }
        let route = "SELECT ts,lat,lon,accuracy,speed,alt,v_acc,gap,trip_id FROM route_points WHERE ts>=? AND ts<=? ORDER BY ts"

        switch f {
        case .csvRaw:
            try out("zaman,enlem,boylam,yatay_dogruluk_m,rakim_m,dikey_dogruluk_m,hiz_ms,yon,kaynak,kalite,elenme_nedeni")
            try store.reader.forEach("SELECT p.ts,lat,lon,h_acc,alt,v_acc,speed,course,source,quality,r.reason FROM location_points p LEFT JOIN rejected_points r ON r.raw_id=p.id WHERE p.ts>=? AND p.ts<=? ORDER BY p.ts", [a, b]) {
                try out([d($0.date(0)), n($0.double(1), 7), n($0.double(2), 7), n($0.double(3)), n($0.optDouble(4)), n($0.optDouble(5)), n($0.optDouble(6)),
                         n($0.optDouble(7)), $0.text(8), "\($0.int(9))", $0.text(10)].joined(separator: ","))
            }
        case .csvRoute:
            try out("zaman,enlem,boylam,dogruluk_m,hiz_ms,rakim_m,dikey_dogruluk_m,oncesi_bosluk,yolculuk")
            try store.reader.forEach(route, [a, b]) {
                try out([d($0.date(0)), n($0.double(1), 7), n($0.double(2), 7), n($0.double(3)), n($0.optDouble(4)), n($0.optDouble(5)), n($0.optDouble(6)),
                         "\($0.int(7))", $0.optInt(8).map(String.init) ?? ""].joined(separator: ","))
            }
        case .csvTrips:
            try out("baslangic,bitis,baslangic_enlem,baslangic_boylam,bitis_enlem,bitis_boylam,mesafe_m,bosluk_mesafesi_m,hareket_sn,duraklama_sn,bilinmeyen_sn,ort_hiz_ms,maks_hiz_ms,tirmanis_m,inis_m,rakim_kaynagi,tur,guven,elle")
            for t in try store.trips(a, b) {
                try out([d(t.start), d(t.end), n(t.startCoordinate.latitude, 7), n(t.startCoordinate.longitude, 7), n(t.endCoordinate.latitude, 7),
                         n(t.endCoordinate.longitude, 7), n(t.distance), n(t.gapDistance), n(t.movingDuration, 0), n(t.pausedDuration, 0), n(t.unknownDuration, 0),
                         n(t.averageSpeed), n(t.maxSpeed), n(t.ascent), n(t.descent), t.elevationSource.rawValue, t.movement.rawValue, n(t.confidence),
                         t.isManualMovement ? "1" : "0"].joined(separator: ","))
            }
        case .csvStops:
            try out("tur,varis,ayrilis,sure_sn,enlem,boylam,dogruluk_m,ayrilis_tahmini,devam_ediyor")
            for s in try store.stops(a, b, includePauses: true) {
                try out([s.kind.rawValue, d(s.arrival), d(s.departure), n(s.duration, 0), n(s.coordinate.latitude, 7), n(s.coordinate.longitude, 7),
                         n(s.accuracy), s.departureEstimated ? "1" : "0", s.isOpen ? "1" : "0"].joined(separator: ","))
            }
        case .gpx:
            try out(#"<?xml version="1.0" encoding="UTF-8"?>"#)
            try out(#"<gpx version="1.1" creator="MyTrack" xmlns="http://www.topografix.com/GPX/1/1">"#)
            for s in try store.stops(a, b) {
                try out(#"<wpt lat="\#(n(s.coordinate.latitude, 7))" lon="\#(n(s.coordinate.longitude, 7))"><time>\#(d(s.arrival))</time><name>Durak</name><desc>\#(Int(s.duration / 60)) dk</desc></wpt>"#)
            }
            try out("<trk><name>MyTrack</name>")
            var open = false, trip: Int64?
            try store.reader.forEach(route, [a, b]) {
                // Sinyal boşluğu ve yolculuk sınırı yeni <trkseg> açar; aradaki yol uydurulmaz.
                if !open || $0.int(7) != 0 || $0.optInt(8) != trip {
                    if open { try out("</trkseg>") }
                    try out("<trkseg>")
                    open = true
                    trip = $0.optInt(8)
                }
                let ele = $0.optDouble(5).map { "<ele>\(n($0))</ele>" } ?? ""
                try out(#"<trkpt lat="\#(n($0.double(1), 7))" lon="\#(n($0.double(2), 7))">\#(ele)<time>\#(d($0.date(0)))</time></trkpt>"#)
            }
            if open { try out("</trkseg>") }
            try out("</trk></gpx>")
        }
        try h.write(contentsOf: Data(buf.utf8))
    }
}
