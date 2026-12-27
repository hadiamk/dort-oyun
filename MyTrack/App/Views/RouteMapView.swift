import SwiftUI
import MapKit
import TrackModels
import TrackPlayback

final class RoutePolyline: MKPolyline {
    var type: MovementType = .unknown
    var isGap = false
    var isRaw = false
    var isBase = false
    var line: RouteLine?
}
final class StopAnnotation: MKPointAnnotation { var stop: Stop! }
final class PickAnnotation: MKPointAnnotation {}
final class MarkerAnnotation: MKPointAnnotation {}

/// Boyut değiştiğinde (ilk yerleşim, oynatma panelinin açılması) kullanıcı haritaya dokunmadıysa rotayı yeniden sığdırır.
final class FittingMapView: MKMapView {
    var target: MKMapRect? { didSet { touched = false; fit() } }
    private var touched = false
    private var fitted = CGSize.zero
    func userMoved() { touched = true }
    override func layoutSubviews() {
        super.layoutSubviews()
        if bounds.size != fitted { fit() }
    }
    private func fit() {
        guard let target, !touched, bounds.width > 100, bounds.height > 100 else { return }
        fitted = bounds.size
        setVisibleMapRect(target, edgePadding: .init(top: 24, left: 24, bottom: 24, right: 60), animated: false)
    }
}

/// MKMapView sarmalayıcısı. Çizilen rota `strokeEnd` ile ilerler; kare başına yeni çizgi oluşturulmaz.
struct RouteMapView: UIViewRepresentable {
    let track: PlaybackTrack?
    var raw: [LocationPoint] = []
    /// true: rota oynatıcıyla birlikte çizilir; false: tamamı çizili.
    var animated = false
    var follow = false
    var picks: [Coordinate] = []
    var satellite = false
    var showsUser = false
    var controller: PlaybackController?
    var onTap: ((Coordinate) -> Void)?
    var onStop: ((Stop) -> Void)?

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> MKMapView {
        let m = FittingMapView()
        m.delegate = context.coordinator
        m.showsCompass = true
        m.showsScale = true
        m.isPitchEnabled = false
        let tap = UITapGestureRecognizer(target: context.coordinator, action: #selector(Coordinator.tapped))
        tap.delegate = context.coordinator
        m.addGestureRecognizer(tap)
        context.coordinator.map = m
        return m
    }

    func updateUIView(_ m: MKMapView, context: Context) {
        let c = context.coordinator
        c.parent = self
        m.showsUserLocation = showsUser
        if c.satellite != satellite {
            c.satellite = satellite
            m.preferredConfiguration = satellite ? MKHybridMapConfiguration() : MKStandardMapConfiguration(emphasisStyle: .muted)
        }
        let key = Key(start: track?.start, end: track?.end, count: track?.points.count ?? 0, raw: raw.count, segments: track?.segments.map(\.type) ?? [], animated: animated)
        if c.key != key {
            let fit = c.key?.start != key.start || c.key?.end != key.end || c.key?.count != key.count
            c.key = key
            c.rebuild(fit: fit)
        }
        if c.picks != picks {
            c.picks = picks
            m.removeAnnotations(m.annotations.filter { $0 is PickAnnotation })
            for (i, p) in picks.enumerated() {
                let a = PickAnnotation()
                a.coordinate = p.cl
                a.title = i == 0 ? "A" : "B"
                m.addAnnotation(a)
            }
        }
        controller?.onFrame = { [weak c] s in c?.apply(s) }
        if animated, let s = controller?.state { c.apply(s) }
    }

    struct Key: Equatable {
        var start: Date?
        var end: Date?
        var count: Int
        var raw: Int
        var segments: [MovementType]
        var animated: Bool
    }

    final class Coordinator: NSObject, MKMapViewDelegate, UIGestureRecognizerDelegate {
        var parent: RouteMapView!
        weak var map: FittingMapView?
        var key: Key?
        var picks: [Coordinate] = []
        var satellite: Bool?
        private var lines: [RoutePolyline] = []
        private var ends: [ObjectIdentifier: CGFloat] = [:]
        private var marker: MarkerAnnotation?
        private var latest: PlaybackState?

        func rebuild(fit: Bool) {
            guard let map else { return }
            map.removeOverlays(map.overlays)
            map.removeAnnotations(map.annotations.filter { !($0 is PickAnnotation) && !($0 is MKUserLocation) })
            lines = []
            ends = [:]
            marker = nil
            if !parent.raw.isEmpty {
                var cs = parent.raw.map(\.coordinate.cl)
                let p = RoutePolyline(coordinates: &cs, count: cs.count)
                p.isRaw = true
                map.addOverlay(p)
            }
            guard let track = parent.track else { return }
            let span = track.end.timeIntervalSince(track.start)
            for l in track.lines(tolerance: span > 7 * 86_400 ? 12 : 4) {
                var cs = l.coordinates.map(\.cl)
                func make() -> RoutePolyline {
                    let p = RoutePolyline(coordinates: &cs, count: cs.count)
                    p.type = l.type
                    p.isGap = l.isGap
                    p.line = l
                    return p
                }
                if parent.animated {
                    let base = make()
                    base.isBase = true
                    map.addOverlay(base)
                }
                let p = make()
                lines.append(p)
                map.addOverlay(p)
            }
            for s in track.stops where s.kind == .stay || span <= 86_400 {
                let a = StopAnnotation()
                a.stop = s
                a.coordinate = s.coordinate.cl
                a.title = s.kind == .stay ? "Durak, \(Fmt.duration(s.duration))" : "Kısa duraklama, \(Fmt.duration(s.duration))"
                map.addAnnotation(a)
            }
            if parent.animated {
                let a = MarkerAnnotation()
                a.coordinate = track.points[0].coordinate.cl
                map.addAnnotation(a)
                marker = a
            }
            if fit {
                var r = MKMapRect.null
                for p in track.points { r = r.union(MKMapRect(origin: MKMapPoint(p.coordinate.cl), size: .init())) }
                let pad = max(r.size.width, r.size.height, 3000) * 0.05
                map.target = r.insetBy(dx: -pad, dy: -pad)
            }
        }

        func apply(_ s: PlaybackState) {
            guard parent.animated, let map, let track = parent.track else { return }
            latest = s
            marker?.coordinate = s.coordinate.cl
            for l in lines {
                let e = end(l, s, track)
                let id = ObjectIdentifier(l)
                guard ends[id] != e else { continue }
                ends[id] = e
                if let r = map.renderer(for: l) as? MKPolylineRenderer {
                    r.strokeEnd = e
                    r.setNeedsDisplay()
                }
            }
            if parent.follow {
                let p = map.convert(s.coordinate.cl, toPointTo: map)
                // Her karede kaydırmak yerine işaretçi orta bölgeden çıkınca ortala.
                if !map.bounds.insetBy(dx: map.bounds.width * 0.25, dy: map.bounds.height * 0.25).contains(p) {
                    map.userMoved()
                    map.setCenter(s.coordinate.cl, animated: true)
                }
            }
        }
        private func end(_ l: RoutePolyline, _ s: PlaybackState, _ t: PlaybackTrack) -> CGFloat {
            guard let (k, f) = l.line?.progress(s, in: t) else { return 0 }
            let a = l.location(atPointIndex: k)
            guard k + 1 < l.pointCount else { return 1 }
            return a + (l.location(atPointIndex: k + 1) - a) * f
        }

        func mapView(_ m: MKMapView, rendererFor o: MKOverlay) -> MKOverlayRenderer {
            guard let p = o as? RoutePolyline else { return MKOverlayRenderer(overlay: o) }
            let r = MKPolylineRenderer(polyline: p)
            r.lineCap = .round
            r.lineJoin = .round
            r.strokeColor = p.isRaw ? UIColor.systemPink.withAlphaComponent(0.7) : p.isBase ? p.type.uiColor.withAlphaComponent(0.22) : p.type.uiColor
            r.lineWidth = p.isRaw ? 1.5 : 5
            if p.isGap { r.lineDashPattern = [2, 9]; r.lineWidth = 3 }
            if parent.animated, !p.isBase, !p.isRaw, let t = parent.track, let s = latest ?? parent.controller?.state {
                r.strokeEnd = end(p, s, t)
            }
            return r
        }

        func mapView(_ m: MKMapView, viewFor a: MKAnnotation) -> MKAnnotationView? {
            switch a {
            case let s as StopAnnotation:
                let v = m.dequeueReusableAnnotationView(withIdentifier: "stop") ?? MKAnnotationView(annotation: a, reuseIdentifier: "stop")
                v.annotation = a
                let size: CGFloat = s.stop.kind == .stay ? 20 : 11
                v.image = Self.dot(size, fill: s.stop.kind == .stay ? .label : .systemGray)
                v.zPriority = .defaultUnselected
                v.isAccessibilityElement = true
                v.accessibilityLabel = s.title
                return v
            case is MarkerAnnotation:
                let v = MKAnnotationView(annotation: a, reuseIdentifier: nil)
                v.image = Self.dot(26, fill: .tintColor.resolvedColor(with: m.traitCollection))
                v.zPriority = .max
                v.isEnabled = false
                return v
            case is PickAnnotation:
                let v = MKMarkerAnnotationView(annotation: a, reuseIdentifier: nil)
                v.glyphText = a.title ?? ""
                v.markerTintColor = .systemOrange
                v.displayPriority = .required
                return v
            default: return nil
            }
        }
        static func dot(_ d: CGFloat, fill: UIColor) -> UIImage {
            UIGraphicsImageRenderer(size: .init(width: d, height: d)).image { _ in
                UIColor.systemBackground.setFill()
                UIBezierPath(ovalIn: .init(x: 0, y: 0, width: d, height: d)).fill()
                fill.setFill()
                UIBezierPath(ovalIn: CGRect(x: 0, y: 0, width: d, height: d).insetBy(dx: d * 0.17, dy: d * 0.17)).fill()
            }
        }
        func mapView(_ m: MKMapView, didSelect v: MKAnnotationView) {
            guard let s = v.annotation as? StopAnnotation else { return }
            m.deselectAnnotation(s, animated: false)
            parent.onStop?(s.stop)
        }

        func mapView(_ m: MKMapView, regionWillChangeAnimated animated: Bool) {
            // Yalnız kullanıcının sürüklemesi/yakınlaştırması sayılır.
            let active = m.subviews.first?.gestureRecognizers?.contains { $0.state == .began || $0.state == .changed || $0.state == .ended } ?? false
            if active { map?.userMoved() }
        }

        @objc func tapped(_ g: UITapGestureRecognizer) {
            guard let map, let onTap = parent.onTap else { return }
            let p = g.location(in: map)
            // Durağa dokunma, harita dokunuşu sayılmaz.
            for a in map.annotations where a is StopAnnotation {
                let q = map.convert(a.coordinate, toPointTo: map)
                if hypot(p.x - q.x, p.y - q.y) < 22 { return }
            }
            let c = map.convert(p, toCoordinateFrom: map)
            onTap(Coordinate(c.latitude, c.longitude))
        }
        func gestureRecognizer(_ g: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith o: UIGestureRecognizer) -> Bool { true }
    }
}

extension Coordinate { var cl: CLLocationCoordinate2D { .init(latitude: latitude, longitude: longitude) } }
