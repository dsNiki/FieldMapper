import { getConnection } from '@/db/database';
import { FeatureRow, NewFeature, Vertex } from '@/db/types';

/** A vertex as stored, including the feature it belongs to and its order. */
export interface VertexRow extends Vertex {
  feature_id: number;
  seq: number;
}

/**
 * Columns that may be updated through `updateFeature`.
 *
 * Deliberately an allow-list: the column names are interpolated into the SQL
 * statement, so they must never originate from user input. Free-form,
 * user-named attributes live in `feature_attributes` instead, where the key is
 * a parameterised value.
 */
const UPDATABLE_COLUMNS = [
  'geometry_type',
  'name',
  'description',
  'category_id',
  'recorded_at',
  'accuracy_m',
] as const;

export type FeatureUpdate = Partial<Pick<FeatureRow, (typeof UPDATABLE_COLUMNS)[number]>>;

/**
 * Inserts a new feature row without its geometry.
 * @returns The generated id.
 */
export async function insertFeature(feature: NewFeature): Promise<number> {
  const db = getConnection();

  const result = await db.runAsync(
    `INSERT INTO features
       (geometry_type, name, description, category_id, recorded_at, accuracy_m)
     VALUES (?, ?, ?, ?, ?, ?)`,
    feature.geometry_type,
    feature.name ?? null,
    feature.description ?? null,
    feature.category_id ?? null,
    feature.recorded_at ?? null,
    feature.accuracy_m ?? null,
  );

  return result.lastInsertRowId;
}

/**
 * Replaces the whole geometry of a feature.
 *
 * Vertices have no identity of their own, so an edit deletes and re-inserts
 * them. Call inside a transaction together with the feature update.
 */
export async function replaceVertices(featureId: number, vertices: Vertex[]): Promise<void> {
  const db = getConnection();

  await db.runAsync('DELETE FROM feature_vertices WHERE feature_id = ?', featureId);

  for (const [index, vertex] of vertices.entries()) {
    await db.runAsync(
      `INSERT INTO feature_vertices (feature_id, seq, latitude, longitude, altitude)
       VALUES (?, ?, ?, ?, ?)`,
      featureId,
      index,
      vertex.latitude,
      vertex.longitude,
      vertex.altitude ?? null,
    );
  }
}

/** All feature rows, newest first. */
export async function getAllFeatureRows(): Promise<FeatureRow[]> {
  const db = getConnection();
  return db.getAllAsync<FeatureRow>('SELECT * FROM features ORDER BY created_at DESC, id DESC');
}

export async function getFeatureRow(id: number): Promise<FeatureRow | null> {
  const db = getConnection();
  return db.getFirstAsync<FeatureRow>('SELECT * FROM features WHERE id = ?', id);
}

/** Every vertex of every feature, grouped by feature and ordered by `seq`. */
export async function getAllVertexRows(): Promise<VertexRow[]> {
  const db = getConnection();
  return db.getAllAsync<VertexRow>(
    `SELECT feature_id, seq, latitude, longitude, altitude
     FROM feature_vertices
     ORDER BY feature_id ASC, seq ASC`,
  );
}

export async function getVerticesForFeature(featureId: number): Promise<Vertex[]> {
  const db = getConnection();
  return db.getAllAsync<Vertex>(
    `SELECT latitude, longitude, altitude
     FROM feature_vertices
     WHERE feature_id = ?
     ORDER BY seq ASC`,
    featureId,
  );
}

/**
 * Updates the listed columns of a feature and refreshes `updated_at`.
 * Fields left `undefined` are untouched; pass `null` to clear a value.
 */
export async function updateFeature(id: number, data: FeatureUpdate): Promise<void> {
  const db = getConnection();

  const entries = Object.entries(data).filter(
    ([key, value]) => value !== undefined && (UPDATABLE_COLUMNS as readonly string[]).includes(key),
  );
  if (entries.length === 0) return;

  const setClauses = entries.map(([key]) => `${key} = ?`).join(', ');
  const values = entries.map(([, value]) => value ?? null);

  await db.runAsync(
    `UPDATE features
     SET ${setClauses}, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = ?`,
    ...values,
    id,
  );
}

/**
 * Deletes a feature. Its vertices, photos and attributes go with it through
 * ON DELETE CASCADE, which requires the foreign_keys pragma to be on.
 */
export async function deleteFeature(id: number): Promise<void> {
  const db = getConnection();
  await db.runAsync('DELETE FROM features WHERE id = ?', id);
}
