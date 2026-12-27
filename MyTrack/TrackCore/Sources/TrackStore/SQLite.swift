import Foundation
#if canImport(SQLite3)
import SQLite3
#else
import CSQLite
#endif

public struct SQLiteError: Error, LocalizedError, Sendable {
    public let code: Int32
    public let message: String
    public var errorDescription: String? { "Veritabanı hatası (\(code)): \(message)" }
}

public protocol SQLValue: Sendable {}
extension Int64: SQLValue {}
extension Int: SQLValue {}
extension Double: SQLValue {}
extension String: SQLValue {}
extension Bool: SQLValue {}
extension Date: SQLValue {}

private let transient = unsafeBitCast(-1, to: sqlite3_destructor_type.self)

public struct Row {
    let stmt: OpaquePointer
    public func int(_ i: Int32) -> Int64 { sqlite3_column_int64(stmt, i) }
    public func double(_ i: Int32) -> Double { sqlite3_column_double(stmt, i) }
    public func isNull(_ i: Int32) -> Bool { sqlite3_column_type(stmt, i) == SQLITE_NULL }
    public func optInt(_ i: Int32) -> Int64? { isNull(i) ? nil : int(i) }
    public func optDouble(_ i: Int32) -> Double? { isNull(i) ? nil : double(i) }
    public func text(_ i: Int32) -> String { sqlite3_column_text(stmt, i).map { String(cString: $0) } ?? "" }
    public func optText(_ i: Int32) -> String? { isNull(i) ? nil : text(i) }
    public func date(_ i: Int32) -> Date { Date(timeIntervalSince1970: double(i)) }
    public func optDate(_ i: Int32) -> Date? { isNull(i) ? nil : date(i) }
}

/// Tek bir SQLite bağlantısı. Erişim kilitle sıralanır; ifadeler önbelleğe alınır.
public final class SQLiteConnection: @unchecked Sendable {
    private(set) var handle: OpaquePointer?
    private let lock = NSRecursiveLock()
    private var cache: [String: OpaquePointer] = [:]

    public init(path: String, readOnly: Bool = false) throws {
        let flags = (readOnly ? SQLITE_OPEN_READONLY : SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE) | SQLITE_OPEN_FULLMUTEX
        let rc = sqlite3_open_v2(path, &handle, flags, nil)
        guard rc == SQLITE_OK else {
            let e = SQLiteError(code: rc, message: handle.map { String(cString: sqlite3_errmsg($0)) } ?? "açılamadı")
            sqlite3_close_v2(handle)
            throw e
        }
        sqlite3_busy_timeout(handle, 10_000)
    }
    deinit {
        cache.values.forEach { sqlite3_finalize($0) }
        sqlite3_close_v2(handle)
    }

    private func check(_ rc: Int32) throws {
        guard rc == SQLITE_OK || rc == SQLITE_DONE || rc == SQLITE_ROW else {
            throw SQLiteError(code: rc, message: String(cString: sqlite3_errmsg(handle)))
        }
    }

    public func script(_ sql: String) throws {
        lock.lock(); defer { lock.unlock() }
        try check(sqlite3_exec(handle, sql, nil, nil, nil))
    }

    private func prepare(_ sql: String, _ args: [SQLValue?]) throws -> OpaquePointer {
        let s: OpaquePointer
        if let c = cache[sql] { s = c } else {
            var p: OpaquePointer?
            try check(sqlite3_prepare_v3(handle, sql, -1, UInt32(SQLITE_PREPARE_PERSISTENT), &p, nil))
            s = p!
            cache[sql] = s
        }
        for (i, a) in args.enumerated() {
            let n = Int32(i + 1)
            let rc: Int32
            switch a {
            case nil: rc = sqlite3_bind_null(s, n)
            case let v as Int64: rc = sqlite3_bind_int64(s, n, v)
            case let v as Int: rc = sqlite3_bind_int64(s, n, Int64(v))
            case let v as Bool: rc = sqlite3_bind_int64(s, n, v ? 1 : 0)
            case let v as Double: rc = sqlite3_bind_double(s, n, v)
            case let v as Date: rc = sqlite3_bind_double(s, n, v.timeIntervalSince1970)
            case let v as String: rc = sqlite3_bind_text(s, n, v, -1, transient)
            default: rc = SQLITE_MISUSE
            }
            try check(rc)
        }
        return s
    }

    @discardableResult
    public func run(_ sql: String, _ args: [SQLValue?] = []) throws -> Int {
        lock.lock(); defer { lock.unlock() }
        let s = try prepare(sql, args)
        defer { sqlite3_reset(s); sqlite3_clear_bindings(s) }
        try check(sqlite3_step(s))
        return Int(sqlite3_changes(handle))
    }

    public func insert(_ sql: String, _ args: [SQLValue?]) throws -> Int64 {
        lock.lock(); defer { lock.unlock() }
        try run(sql, args)
        return sqlite3_last_insert_rowid(handle)
    }

    public func query<T>(_ sql: String, _ args: [SQLValue?] = [], _ map: (Row) throws -> T) throws -> [T] {
        var out: [T] = []
        try forEach(sql, args) { out.append(try map($0)) }
        return out
    }

    public func forEach(_ sql: String, _ args: [SQLValue?] = [], _ body: (Row) throws -> Void) throws {
        lock.lock(); defer { lock.unlock() }
        let s = try prepare(sql, args)
        defer { sqlite3_reset(s); sqlite3_clear_bindings(s) }
        while true {
            let rc = sqlite3_step(s)
            if rc == SQLITE_DONE { return }
            try check(rc)
            try body(Row(stmt: s))
        }
    }

    public func transaction<T>(_ body: () throws -> T) throws -> T {
        lock.lock(); defer { lock.unlock() }
        try script("BEGIN IMMEDIATE")
        do {
            let r = try body()
            try script("COMMIT")
            return r
        } catch {
            try? script("ROLLBACK")
            throw error
        }
    }

    /// Bu bağlantının tüm içeriğini `source` ile değiştirir (SQLite çevrimiçi yedekleme API'si).
    func replaceContents(from source: SQLiteConnection) throws {
        lock.lock(); defer { lock.unlock() }
        cache.values.forEach { sqlite3_finalize($0) }
        cache.removeAll()
        guard let b = sqlite3_backup_init(handle, "main", source.handle, "main") else {
            throw SQLiteError(code: sqlite3_errcode(handle), message: String(cString: sqlite3_errmsg(handle)))
        }
        var rc: Int32, tries = 0
        repeat {
            rc = sqlite3_backup_step(b, -1)
            if rc == SQLITE_BUSY || rc == SQLITE_LOCKED { sqlite3_sleep(50); tries += 1 }
        } while (rc == SQLITE_BUSY || rc == SQLITE_LOCKED) && tries < 200
        let fin = sqlite3_backup_finish(b)
        guard rc == SQLITE_DONE else { throw SQLiteError(code: rc, message: "geri yükleme tamamlanamadı") }
        try check(fin)
    }
}
