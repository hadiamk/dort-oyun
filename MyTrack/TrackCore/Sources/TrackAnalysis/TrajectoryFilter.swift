import Foundation
import TrackModels

public struct FilterConfig: Sendable {
    public var maxAccuracy = 100.0
    /// 90 m/s = 324 km/sa: hızlı tren sınırı.
    public var maxSpeed = 90.0
    public var gapThreshold: TimeInterval = 120
    public init() {}
}

public struct FilterResult: Sendable {
    public var points: [RoutePoint]
    public var rejected: [(rawID: Int64, reason: RejectionReason)]
}

/// Ham noktalardan güvenilir rota üretir. Ham kaydı değiştirmez; elenen her nokta nedeniyle birlikte döner.
public struct TrajectoryFilter: Sendable {
    public var config: FilterConfig
    public init(config: FilterConfig = .init()) { self.config = config }

    public func run(_ raw: [LocationPoint]) -> FilterResult {
        var rejected: [(rawID: Int64, reason: RejectionReason)] = []
        var usable: [LocationPoint] = []
        usable.reserveCapacity(raw.count)
        for p in raw.sorted(by: { $0.timestamp < $1.timestamp }) {
            if !p.coordinate.isValid || p.horizontalAccuracy < 0 {
                rejected.append((p.id, .invalid))
            } else if p.horizontalAccuracy > config.maxAccuracy {
                rejected.append((p.id, .lowAccuracy))
            } else if let l = usable.last, p.timestamp.timeIntervalSince(l.timestamp) < 0.5 {
                if p.horizontalAccuracy < l.horizontalAccuracy {
                    rejected.append((l.id, .duplicate))
                    usable[usable.count - 1] = p
                } else {
                    rejected.append((p.id, .duplicate))
                }
            } else {
                usable.append(p)
            }
        }

        let accepted = removeJumps(removeSpikes(usable, &rejected), &rejected)
        return FilterResult(points: smooth(accepted), rejected: rejected)
    }

    /// Tek noktalık "git-gel" sıçramaları: B, komşuları A ve C birbirine yakınken ikisinden de uzaksa elenir.
    private func removeSpikes(_ pts: [LocationPoint], _ rejected: inout [(rawID: Int64, reason: RejectionReason)]) -> [LocationPoint] {
        guard pts.count > 2 else { return pts }
        var out = [pts[0]]
        for i in 1..<(pts.count - 1) {
            let a = out[out.count - 1], b = pts[i], c = pts[i + 1]
            let ab = Geo.distance(a.coordinate, b.coordinate), bc = Geo.distance(b.coordinate, c.coordinate)
            let ac = Geo.distance(a.coordinate, c.coordinate)
            let noise = max(30, a.horizontalAccuracy + b.horizontalAccuracy)
            let short = c.timestamp.timeIntervalSince(a.timestamp) < 60
            // Doppler hızı konumdan bağımsız ölçülür: B'ye gidecek kadar hızlı değilsek nokta sahtedir.
            let dt = max(1, b.timestamp.timeIntervalSince(a.timestamp))
            let measured = max(a.speed ?? 0, b.speed ?? 0, c.speed ?? 0)
            if short, ab > noise, bc > noise, ac < 0.4 * min(ab, bc), ab / dt > 2 * measured + 3 {
                rejected.append((b.id, .spike))
            } else {
                out.append(b)
            }
        }
        out.append(pts[pts.count - 1])
        return out
    }

    /// Fiziksel olarak imkânsız hız gerektiren noktaları eler. Üç ardışık aday kendi arasında tutarlıysa
    /// yanlış olan önceki referanstır; yeni konumdan devam edilir ve arası boşluk sayılır.
    private func removeJumps(_ pts: [LocationPoint], _ rejected: inout [(rawID: Int64, reason: RejectionReason)]) -> [(LocationPoint, Bool)] {
        var out: [(LocationPoint, Bool)] = []
        var pending: [LocationPoint] = []
        func plausible(_ a: LocationPoint, _ b: LocationPoint) -> Bool {
            let dt = b.timestamp.timeIntervalSince(a.timestamp)
            if dt > 600 { return true } // uçuş/kapalı telefon: hız kontrolü anlamsız, boşluk olarak işaretlenir
            let d = max(0, Geo.distance(a.coordinate, b.coordinate) - a.horizontalAccuracy - b.horizontalAccuracy)
            return d / max(dt, 0.5) <= config.maxSpeed
        }
        for p in pts {
            guard let last = out.last?.0 else { out.append((p, false)); continue }
            if plausible(last, p) {
                rejected += pending.map { ($0.id, .jump) }
                pending.removeAll()
                out.append((p, p.timestamp.timeIntervalSince(last.timestamp) > config.gapThreshold))
            } else {
                if let q = pending.last, !plausible(q, p) {
                    rejected += pending.map { ($0.id, .jump) }
                    pending.removeAll()
                }
                pending.append(p)
                if pending.count >= 3 {
                    for (i, q) in pending.enumerated() { out.append((q, i == 0)) }
                    pending.removeAll()
                }
            }
        }
        rejected += pending.map { ($0.id, .jump) }
        return out
    }

    /// Doğruluk ağırlıklı skaler Kalman yumuşatma. Süreç gürültüsü hıza bağlıdır; araçta gecikme yaratmaz.
    private func smooth(_ pts: [(LocationPoint, Bool)]) -> [RoutePoint] {
        var out: [RoutePoint] = []
        out.reserveCapacity(pts.count)
        var variance = 0.0
        for (p, gap) in pts {
            let acc = max(p.horizontalAccuracy, 1)
            var coord = p.coordinate
            if let l = out.last, !gap {
                let dt = p.timestamp.timeIntervalSince(l.timestamp)
                let q = max(1.0, p.speed ?? Geo.distance(l.coordinate, p.coordinate) / max(dt, 1))
                variance += dt * dt * q * q
                let k = variance / (variance + acc * acc)
                coord = Geo.interpolate(l.coordinate, p.coordinate, k)
                variance *= (1 - k)
            } else {
                variance = acc * acc
            }
            out.append(RoutePoint(rawID: p.id, timestamp: p.timestamp, coordinate: coord, accuracy: acc, speed: p.speed,
                                  altitude: p.altitude, verticalAccuracy: p.verticalAccuracy, gapBefore: gap))
        }
        return out
    }
}
