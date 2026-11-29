import * as SQLite from 'expo-sqlite';

const DB_NAME = 'fieldmapper.db';

/** Bump this and add a step to `migrate()` whenever the schema changes. */
const SCHEMA_VERSION = 1;

// Singleton connection – one instance for the whole lifetime of the app
let _db: SQLite.SQLiteDatabase | null = null;

/**
 * Returns the database connection.
 * Always call initDatabase() first.
 */
export function getConnection(): SQLite.SQLiteDatabase {
  if (!_db) {
    throw new Error('The database is not initialised. Call initDatabase() first.');
  }
  return _db;
}

/**
 * Opens the database and brings its schema up to SCHEMA_VERSION.
 * Call once on app start (see app/_layout.tsx).
 */
export async function initDatabase(): Promise<void> {
  if (_db) return; // already initialised

  const db = await SQLite.openDatabaseAsync(DB_NAME);

  // WAL mode: better write throughput and safer concurrent access.
  // Foreign keys must be enabled explicitly, per connection, in SQLite.
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');

  await migrate(db);

  // Only published once the schema is ready, so no repository can observe a
  // half-migrated database.
  _db = db;
}

/**
 * Versioned migration ladder driven by `PRAGMA user_version`.
 *
 * `CREATE TABLE IF NOT EXISTS` alone is not enough: on a device that already
 * has the database, a new column would silently never appear. Each schema
 * change gets its own numbered step here instead.
 */
async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;

  if (version >= SCHEMA_VERSION) return;

  if (version < 1) {
    await db.execAsync(SCHEMA_V1);
    version = 1;
  }

  // Next change: `if (version < 2) { await db.execAsync('ALTER TABLE ...'); version = 2 }`

  // PRAGMA statements cannot be parameterised; `version` is a local integer.
  await db.execAsync(`PRAGMA user_version = ${version};`);
}

const SCHEMA_V1 = `
  -- Feature classes (outcrop, fault, borehole, ...)
  CREATE TABLE IF NOT EXISTS categories (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT    NOT NULL UNIQUE
  );

  -- A mapped object: a point, a line or a polygon drawn in the field
  CREATE TABLE IF NOT EXISTS features (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    geometry_type TEXT    NOT NULL CHECK (geometry_type IN ('point', 'line', 'polygon')),
    name          TEXT,
    description   TEXT,
    category_id   INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    recorded_at   TEXT,
    accuracy_m    REAL,
    created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at    TEXT
  );

  -- Geometry vertices in drawing order; one row per vertex
  CREATE TABLE IF NOT EXISTS feature_vertices (
    feature_id INTEGER NOT NULL REFERENCES features(id) ON DELETE CASCADE,
    seq        INTEGER NOT NULL,
    latitude   REAL    NOT NULL,
    longitude  REAL    NOT NULL,
    altitude   REAL,
    PRIMARY KEY (feature_id, seq)
  );

  -- Photos of a feature; the file name is the photo attribute of the feature
  CREATE TABLE IF NOT EXISTS feature_photos (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    feature_id INTEGER NOT NULL REFERENCES features(id) ON DELETE CASCADE,
    file_name  TEXT    NOT NULL,
    taken_at   TEXT,
    latitude   REAL,
    longitude  REAL,
    bearing    REAL,
    width      INTEGER,
    height     INTEGER
  );

  -- Free-form attributes entered by hand, one key/value pair per row
  CREATE TABLE IF NOT EXISTS feature_attributes (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    feature_id INTEGER NOT NULL REFERENCES features(id) ON DELETE CASCADE,
    key        TEXT    NOT NULL,
    value      TEXT,
    UNIQUE (feature_id, key)
  );

  CREATE INDEX IF NOT EXISTS idx_features_category    ON features (category_id);
  CREATE INDEX IF NOT EXISTS idx_features_type        ON features (geometry_type);
  CREATE INDEX IF NOT EXISTS idx_vertices_feature     ON feature_vertices (feature_id);
  CREATE INDEX IF NOT EXISTS idx_photos_feature       ON feature_photos (feature_id);
  CREATE INDEX IF NOT EXISTS idx_attributes_feature   ON feature_attributes (feature_id);
`;
