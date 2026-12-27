import Foundation

public struct Coordinate: Equatable, Hashable, Codable, Sendable {
    public var latitude: Double
    public var longitude: Double
    public init(_ latitude: Double, _ longitude: Double) {
        self.latitude = latitude
        self.longitude = longitude
    }
    public var isValid: Bool {
        latitude.isFinite && longitude.isFinite && abs(latitude) <= 90 && abs(longitude) <= 180
            && !(latitude == 0 && longitude == 0)
    }
}

public enum Geo {
    static let earthRadius = 6_371_008.8

    /// İki nokta arası büyük daire mesafesi (metre).
    public static func distance(_ a: Coordinate, _ b: Coordinate) -> Double {
        let p1 = a.latitude * .pi / 180, p2 = b.latitude * .pi / 180
        let dp = p2 - p1
        let dl = (b.longitude - a.longitude) * .pi / 180
        let h = sin(dp / 2) * sin(dp / 2) + cos(p1) * cos(p2) * sin(dl / 2) * sin(dl / 2)
        return 2 * earthRadius * asin(min(1, sqrt(h)))
    }

    public static func bearing(_ a: Coordinate, _ b: Coordinate) -> Double {
        let p1 = a.latitude * .pi / 180, p2 = b.latitude * .pi / 180
        let dl = (b.longitude - a.longitude) * .pi / 180
        let deg = atan2(sin(dl) * cos(p2), cos(p1) * sin(p2) - sin(p1) * cos(p2) * cos(dl)) * 180 / .pi
        return deg < 0 ? deg + 360 : deg
    }

    public static func interpolate(_ a: Coordinate, _ b: Coordinate, _ f: Double) -> Coordinate {
        Coordinate(a.latitude + (b.latitude - a.latitude) * f, a.longitude + (b.longitude - a.longitude) * f)
    }

    /// `origin` noktasından doğuya/kuzeye metre cinsinden ötelenmiş koordinat.
    public static func offset(_ origin: Coordinate, east: Double, north: Double) -> Coordinate {
        let lat = origin.latitude + north / earthRadius * 180 / .pi
        let lon = origin.longitude + east / (earthRadius * cos(origin.latitude * .pi / 180)) * 180 / .pi
        return Coordinate(lat, lon)
    }

    /// Douglas–Peucker. Korunacak noktaların dizinlerini döndürür (yalnızca çizim için).
    public static func simplify(_ pts: [Coordinate], tolerance: Double) -> [Int] {
        guard pts.count > 2 else { return Array(pts.indices) }
        let k = earthRadius * .pi / 180
        let kx = k * cos(pts[0].latitude * .pi / 180)
        let xy = pts.map { ($0.longitude * kx, $0.latitude * k) }
        var keep = [Bool](repeating: false, count: pts.count)
        keep[0] = true
        keep[pts.count - 1] = true
        var stack = [(0, pts.count - 1)]
        while let (s, e) = stack.popLast() {
            guard e > s + 1 else { continue }
            let dx = xy[e].0 - xy[s].0, dy = xy[e].1 - xy[s].1
            let len2 = dx * dx + dy * dy
            var best = -1.0, idx = s
            for i in (s + 1)..<e {
                let px = xy[i].0 - xy[s].0, py = xy[i].1 - xy[s].1
                let t = len2 > 0 ? max(0, min(1, (px * dx + py * dy) / len2)) : 0
                let ex = px - t * dx, ey = py - t * dy
                let d = ex * ex + ey * ey
                if d > best { best = d; idx = i }
            }
            if best > tolerance * tolerance {
                keep[idx] = true
                stack.append((s, idx))
                stack.append((idx, e))
            }
        }
        return keep.indices.filter { keep[$0] }
    }
}
