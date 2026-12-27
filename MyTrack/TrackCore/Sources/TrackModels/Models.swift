import Foundation

// MARK: Ham konum

public enum LocationSource: String, Codable, Sendable, CaseIterable {
    case standard, significantChange, visit, simulated, unknown
}

public enum FixQuality: Int, Codable, Sendable, Comparable {
    case unusable = 0, poor, fair, good
    public static func < (a: Self, b: Self) -> Bool { a.rawValue < b.rawValue }

    public init(horizontalAccuracy a: Double) {
        switch a {
        case ..<0: self = .unusable
        case ...20: self = .good
        case ...50: self = .fair
        case ...100: self = .poor
        default: self = .unusable
        }
    }
}

/// CLLocation'dan gelen, asla değiştirilmeyen ham ölçüm. Geçersiz alanlar nil'dir.
public struct LocationPoint: Equatable, Sendable, Identifiable {
    public var id: Int64
    public var timestamp: Date
    public var coordinate: Coordinate
    public var horizontalAccuracy: Double
    public var altitude: Double?
    public var verticalAccuracy: Double?
    public var speed: Double?
    public var course: Double?
    public var source: LocationSource

    public init(id: Int64 = 0, timestamp: Date, coordinate: Coordinate, horizontalAccuracy: Double,
                altitude: Double? = nil, verticalAccuracy: Double? = nil, speed: Double? = nil,
                course: Double? = nil, source: LocationSource = .standard) {
        self.id = id
        self.timestamp = timestamp
        self.coordinate = coordinate
        self.horizontalAccuracy = horizontalAccuracy
        self.altitude = altitude
        self.verticalAccuracy = verticalAccuracy
        self.speed = speed
        self.course = course
        self.source = source
    }
    public var quality: FixQuality { FixQuality(horizontalAccuracy: horizontalAccuracy) }
}

public enum RejectionReason: String, Codable, Sendable {
    case lowAccuracy, invalid, duplicate, jump, spike
}

/// Filtrelenmiş rota noktası; `rawID` ile ham kayda bağlıdır.
public struct RoutePoint: Equatable, Sendable {
    public var rawID: Int64
    public var timestamp: Date
    public var coordinate: Coordinate
    public var accuracy: Double
    public var speed: Double?
    public var altitude: Double?
    public var verticalAccuracy: Double?
    /// Bu noktadan önce sinyal/kayıt boşluğu var; aradaki yol bilinmiyor.
    public var gapBefore: Bool
    public var tripID: Int64?

    public init(rawID: Int64, timestamp: Date, coordinate: Coordinate, accuracy: Double, speed: Double? = nil,
                altitude: Double? = nil, verticalAccuracy: Double? = nil, gapBefore: Bool = false, tripID: Int64? = nil) {
        self.rawID = rawID
        self.timestamp = timestamp
        self.coordinate = coordinate
        self.accuracy = accuracy
        self.speed = speed
        self.altitude = altitude
        self.verticalAccuracy = verticalAccuracy
        self.gapBefore = gapBefore
        self.tripID = tripID
    }
}

// MARK: Hareket türü

public enum MovementType: String, Codable, Sendable, CaseIterable {
    case vehicle, walking, running, cycling, stationary, unknown
}

public enum ConfidenceLevel: String, Sendable {
    case low, medium, high
    public init(_ v: Double) { self = v < 0.5 ? .low : (v < 0.75 ? .medium : .high) }
}

public struct MovementClassification: Equatable, Sendable, Identifiable {
    public var id: Int64
    public var tripID: Int64?
    public var start: Date
    public var end: Date
    public var type: MovementType
    public var confidence: Double
    public var isManual: Bool
    public init(id: Int64 = 0, tripID: Int64? = nil, start: Date, end: Date, type: MovementType,
                confidence: Double, isManual: Bool = false) {
        self.id = id
        self.tripID = tripID
        self.start = start
        self.end = end
        self.type = type
        self.confidence = confidence
        self.isManual = isManual
    }
}

/// CMMotionActivity karşılığı.
public struct ActivitySample: Equatable, Sendable {
    public var start: Date
    public var type: MovementType
    /// 0 düşük, 1 orta, 2 yüksek
    public var confidence: Int
    public init(start: Date, type: MovementType, confidence: Int) {
        self.start = start
        self.type = type
        self.confidence = confidence
    }
}

/// CMPedometer aralık verisi.
public struct PedometerSample: Equatable, Sendable {
    public var start: Date
    public var end: Date
    public var steps: Int
    public var distance: Double?
    public var floorsAscended: Int?
    public var floorsDescended: Int?
    public init(start: Date, end: Date, steps: Int, distance: Double? = nil, floorsAscended: Int? = nil, floorsDescended: Int? = nil) {
        self.start = start
        self.end = end
        self.steps = steps
        self.distance = distance
        self.floorsAscended = floorsAscended
        self.floorsDescended = floorsDescended
    }
}

// MARK: Yolculuk ve durak

public struct Trip: Equatable, Sendable, Identifiable {
    public var id: Int64
    public var start: Date
    public var end: Date
    public var startCoordinate: Coordinate
    public var endCoordinate: Coordinate
    /// Ölçülen rota segmentlerinin toplamı; sinyal boşlukları dahil değildir.
    public var distance: Double
    /// Sinyal boşluklarının kuş uçuşu uzunluğu (alt sınır tahmini).
    public var gapDistance: Double
    public var movingDuration: TimeInterval
    public var pausedDuration: TimeInterval
    /// Hareket mi duraklama mı olduğu bilinmeyen (sinyalsiz) süre.
    public var unknownDuration: TimeInterval
    public var averageSpeed: Double?
    public var maxSpeed: Double?
    public var ascent: Double?
    public var descent: Double?
    public var startAltitude: Double?
    public var endAltitude: Double?
    public var minAltitude: Double?
    public var maxAltitude: Double?
    public var elevationSource: ElevationSource
    public var movement: MovementType
    public var confidence: Double
    public var isManualMovement: Bool
    public var averageAccuracy: Double

    public init(id: Int64 = 0, start: Date, end: Date, startCoordinate: Coordinate, endCoordinate: Coordinate,
                distance: Double, gapDistance: Double = 0, movingDuration: TimeInterval = 0, pausedDuration: TimeInterval = 0,
                unknownDuration: TimeInterval = 0, averageSpeed: Double? = nil, maxSpeed: Double? = nil, ascent: Double? = nil,
                descent: Double? = nil, startAltitude: Double? = nil, endAltitude: Double? = nil, minAltitude: Double? = nil,
                maxAltitude: Double? = nil, elevationSource: ElevationSource = .none, movement: MovementType = .unknown,
                confidence: Double = 0, isManualMovement: Bool = false, averageAccuracy: Double = 0) {
        self.id = id
        self.start = start
        self.end = end
        self.startCoordinate = startCoordinate
        self.endCoordinate = endCoordinate
        self.distance = distance
        self.gapDistance = gapDistance
        self.movingDuration = movingDuration
        self.pausedDuration = pausedDuration
        self.unknownDuration = unknownDuration
        self.averageSpeed = averageSpeed
        self.maxSpeed = maxSpeed
        self.ascent = ascent
        self.descent = descent
        self.startAltitude = startAltitude
        self.endAltitude = endAltitude
        self.minAltitude = minAltitude
        self.maxAltitude = maxAltitude
        self.elevationSource = elevationSource
        self.movement = movement
        self.confidence = confidence
        self.isManualMovement = isManualMovement
        self.averageAccuracy = averageAccuracy
    }
    public var duration: TimeInterval { end.timeIntervalSince(start) }
}

public enum StopKind: String, Codable, Sendable {
    /// ≥ 5 dakika: yolculukları ayırır.
    case stay
    /// Yolculuk içindeki kısa duraklama.
    case pause
}

public struct Stop: Equatable, Sendable, Identifiable {
    public var id: Int64
    public var kind: StopKind
    public var tripID: Int64?
    public var coordinate: Coordinate
    public var arrival: Date
    public var departure: Date
    public var accuracy: Double
    /// Ayrılış anı ölçülmedi, sonraki konumdan tahmin edildi.
    public var departureEstimated: Bool
    /// Son kayıt hâlâ burada; ayrılış henüz bilinmiyor.
    public var isOpen: Bool
    public init(id: Int64 = 0, kind: StopKind = .stay, tripID: Int64? = nil, coordinate: Coordinate, arrival: Date,
                departure: Date, accuracy: Double, departureEstimated: Bool = false, isOpen: Bool = false) {
        self.id = id
        self.kind = kind
        self.tripID = tripID
        self.coordinate = coordinate
        self.arrival = arrival
        self.departure = departure
        self.accuracy = accuracy
        self.departureEstimated = departureEstimated
        self.isOpen = isOpen
    }
    public var duration: TimeInterval { departure.timeIntervalSince(arrival) }
}

/// CLVisit kaydı.
public struct VisitRecord: Equatable, Sendable {
    public var coordinate: Coordinate
    public var accuracy: Double
    public var arrival: Date?
    public var departure: Date?
    public init(coordinate: Coordinate, accuracy: Double, arrival: Date?, departure: Date?) {
        self.coordinate = coordinate
        self.accuracy = accuracy
        self.arrival = arrival
        self.departure = departure
    }
}

// MARK: Rakım

public enum ElevationSource: String, Codable, Sendable {
    case none, gps, barometer
}

public enum ElevationKind: String, Codable, Sendable {
    /// CMAltimeter göreli yükseklik: yalnızca aynı `session` içinde karşılaştırılabilir.
    case barometricRelative
}

public struct ElevationSample: Equatable, Sendable {
    public var timestamp: Date
    public var kind: ElevationKind
    public var value: Double
    public var accuracy: Double?
    public var pressure: Double?
    public var session: String
    public init(timestamp: Date, kind: ElevationKind = .barometricRelative, value: Double, accuracy: Double? = nil,
                pressure: Double? = nil, session: String) {
        self.timestamp = timestamp
        self.kind = kind
        self.value = value
        self.accuracy = accuracy
        self.pressure = pressure
        self.session = session
    }
}

public enum FloorMethod: String, Codable, Sendable {
    case barometer, pedometer, healthKit
}

/// Duraklama sırasında algılanan tek bir dikey hareket.
public struct FloorEvent: Equatable, Sendable, Identifiable {
    public var id: Int64
    public var stopID: Int64?
    public var start: Date
    public var end: Date
    /// Metre; pozitif çıkış. Barometre dışındaki kaynaklarda ölçülmediği için nil.
    public var heightChange: Double?
    public var floorsUp: Int
    /// nil: kaynak inişi ölçmüyor (HealthKit).
    public var floorsDown: Int?
    public var likelyElevator: Bool
    public var confidence: Double
    public var method: FloorMethod
    public init(id: Int64 = 0, stopID: Int64? = nil, start: Date, end: Date, heightChange: Double?, floorsUp: Int,
                floorsDown: Int?, likelyElevator: Bool = false, confidence: Double, method: FloorMethod) {
        self.id = id
        self.stopID = stopID
        self.start = start
        self.end = end
        self.heightChange = heightChange
        self.floorsUp = floorsUp
        self.floorsDown = floorsDown
        self.likelyElevator = likelyElevator
        self.confidence = confidence
        self.method = method
    }
}

// MARK: Sağlık

public enum HealthMetric: String, Codable, Sendable, CaseIterable {
    case steps, walkingRunningDistance, flightsClimbed, cyclingDistance, activeEnergy
}

public struct HealthSample: Equatable, Sendable {
    public var uuid: String
    public var metric: HealthMetric
    public var start: Date
    public var end: Date
    public var value: Double
    public var sourceName: String
    public var sourceBundle: String
    public var isWatch: Bool
    public init(uuid: String, metric: HealthMetric, start: Date, end: Date, value: Double, sourceName: String,
                sourceBundle: String, isWatch: Bool = false) {
        self.uuid = uuid
        self.metric = metric
        self.start = start
        self.end = end
        self.value = value
        self.sourceName = sourceName
        self.sourceBundle = sourceBundle
        self.isWatch = isWatch
    }
}

public struct WorkoutRecord: Equatable, Sendable, Identifiable {
    public var uuid: String
    public var activityName: String
    public var movement: MovementType
    public var start: Date
    public var end: Date
    public var duration: TimeInterval
    public var energy: Double?
    public var distance: Double?
    public var sourceName: String
    public var id: String { uuid }
    public init(uuid: String, activityName: String, movement: MovementType, start: Date, end: Date, duration: TimeInterval,
                energy: Double?, distance: Double?, sourceName: String) {
        self.uuid = uuid
        self.activityName = activityName
        self.movement = movement
        self.start = start
        self.end = end
        self.duration = duration
        self.energy = energy
        self.distance = distance
        self.sourceName = sourceName
    }
}

/// Kayıt motorunun yaşam döngüsü: veri boşluklarını açıklamak için.
public struct RecorderEvent: Equatable, Sendable {
    public var timestamp: Date
    public var kind: String
    public var detail: String?
    public init(timestamp: Date, kind: String, detail: String? = nil) {
        self.timestamp = timestamp
        self.kind = kind
        self.detail = detail
    }
}
