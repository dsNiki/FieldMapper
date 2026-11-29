// featureService – the write and read path for mapped field features.

import { GEOMETRY_LABELS, GeometryType, MIN_VERTICES } from '@/constants/geometry';
import {
  deleteAttributesForFeature,
  getAllAttributes,
  getAttributesForFeature,
  upsertAttribute,
} from '@/db/attributeRepository';
import { getConnection } from '@/db/database';
import {
  deleteFeaturePhoto,
  getAllFeaturePhotos,
  getFeaturePhoto,
  getPhotosForFeature,
  insertFeaturePhoto,
} from '@/db/featurePhotoRepository';
import {
  deleteFeature,
  getAllFeatureRows,
  getAllVertexRows,
  getFeatureRow,
  getVerticesForFeature,
  insertFeature,
  replaceVertices,
  updateFeature as updateFeatureRow,
} from '@/db/featureRepository';
import { Feature, FeatureAttribute, FeaturePhoto, Vertex } from '@/db/types';
import { ExifData } from '@/services/exifService';
import { deletePhotoFile, persistPhotoAs } from '@/services/photoFileService';

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

/** One row of the manual attribute editor. */
export interface AttributeInput {
  key: string;
  value: string;
}

/**
 * A captured or picked image that has not been written to the photo folder yet.
 * `fileName` is decided at capture time so the editor can display it.
 */
export interface PhotoInput {
  uri: string;
  fileName: string;
  width: number;
  height: number;
  exif: ExifData;
}

/** The fields the attribute editor collects, independent of the geometry. */
export interface FeatureFormInput {
  name: string;
  description: string;
  /** Feature class, as the id from the categories table; null for none. */
  categoryId: number | null;
  /** Free text, expected as "YYYY-MM-DDTHH:MM:SS". */
  recordedAt: string;
  attributes: AttributeInput[];
}

export interface SaveFeatureInput extends FeatureFormInput {
  geometryType: GeometryType;
  vertices: Vertex[];
  accuracyMeters: number | null;
  photos: PhotoInput[];
}

export interface UpdateFeatureInput extends FeatureFormInput {
  geometryType: GeometryType;
  vertices: Vertex[];
  accuracyMeters: number | null;
  /** Images captured during this edit, not yet on disk. */
  newPhotos: PhotoInput[];
  /** Ids of already stored photos the user detached. */
  removedPhotoIds: number[];
}

interface ValidatedInput {
  name: string | null;
  description: string | null;
  recordedAt: string | null;
  attributes: AttributeInput[];
}

/**
 * Saves a newly drawn feature with its photos and manual attributes.
 *
 * @returns The id of the new feature.
 * @throws ValidationError when the geometry or any field is invalid.
 */
export async function saveFeature(input: SaveFeatureInput): Promise<number> {
  const validated = validateInput(input);
  validateGeometry(input.geometryType, input.vertices);

  // Files are written before the transaction so that a failed copy aborts the
  // save early; anything already copied is removed if the transaction fails.
  const stored = persistAll(input.photos);

  const db = getConnection();
  let featureId = 0;

  try {
    await db.withTransactionAsync(async () => {
      featureId = await insertFeature({
        geometry_type: input.geometryType,
        name: validated.name,
        description: validated.description,
        category_id: input.categoryId,
        recorded_at: validated.recordedAt,
        accuracy_m: input.accuracyMeters,
      });

      await replaceVertices(featureId, input.vertices);

      for (const { photo, fileName } of stored) {
        await insertFeaturePhoto(featureId, toNewPhoto(fileName, photo));
      }

      for (const attribute of validated.attributes) {
        await upsertAttribute(featureId, attribute.key, attribute.value);
      }
    });
  } catch (err) {
    for (const { fileName } of stored) deletePhotoFile(fileName);
    throw err;
  }

  return featureId;
}

/**
 * Applies an edit to an existing feature: fields, geometry, attributes, and
 * both newly attached and detached photos.
 *
 * @throws ValidationError when the geometry or any field is invalid.
 */
export async function updateFeature(id: number, input: UpdateFeatureInput): Promise<void> {
  const validated = validateInput(input);
  validateGeometry(input.geometryType, input.vertices);

  // Resolved up front: once the rows are gone the file names are unrecoverable.
  const removedFileNames: string[] = [];
  for (const photoId of input.removedPhotoIds) {
    const row = await getFeaturePhoto(photoId);
    if (row && row.feature_id === id) removedFileNames.push(row.file_name);
  }

  const stored = persistAll(input.newPhotos);

  const db = getConnection();

  try {
    await db.withTransactionAsync(async () => {
      // Explicit null clears a field; the repository skips undefined.
      await updateFeatureRow(id, {
        geometry_type: input.geometryType,
        name: validated.name,
        description: validated.description,
        category_id: input.categoryId,
        recorded_at: validated.recordedAt,
        accuracy_m: input.accuracyMeters,
      });

      await replaceVertices(id, input.vertices);

      for (const photoId of input.removedPhotoIds) {
        await deleteFeaturePhoto(photoId);
      }

      for (const { photo, fileName } of stored) {
        await insertFeaturePhoto(id, toNewPhoto(fileName, photo));
      }

      // Rewritten wholesale: the editor always submits the complete set, so a
      // removed row has to disappear rather than linger from the old state.
      await deleteAttributesForFeature(id);
      for (const attribute of validated.attributes) {
        await upsertAttribute(id, attribute.key, attribute.value);
      }
    });
  } catch (err) {
    for (const { fileName } of stored) deletePhotoFile(fileName);
    throw err;
  }

  // Only once the rows are committed, so a rolled back edit keeps its files.
  for (const fileName of removedFileNames) deletePhotoFile(fileName);
}

/**
 * Every feature with its geometry, photos and attributes.
 *
 * Four queries total, grouped in memory, rather than one query per feature.
 */
export async function getFeatures(): Promise<Feature[]> {
  const [rows, vertexRows, photos, attributes] = await Promise.all([
    getAllFeatureRows(),
    getAllVertexRows(),
    getAllFeaturePhotos(),
    getAllAttributes(),
  ]);

  const verticesByFeature = new Map<number, Vertex[]>();
  for (const { feature_id, latitude, longitude, altitude } of vertexRows) {
    appendTo(verticesByFeature, feature_id, { latitude, longitude, altitude });
  }

  const photosByFeature = new Map<number, FeaturePhoto[]>();
  for (const photo of photos) {
    appendTo(photosByFeature, photo.feature_id, photo);
  }

  const attributesByFeature = new Map<number, FeatureAttribute[]>();
  for (const attribute of attributes) {
    appendTo(attributesByFeature, attribute.feature_id, attribute);
  }

  return rows.map(row => ({
    ...row,
    vertices: verticesByFeature.get(row.id) ?? [],
    photos: photosByFeature.get(row.id) ?? [],
    attributes: attributesByFeature.get(row.id) ?? [],
  }));
}

/** A single feature with everything attached, or null when it does not exist. */
export async function getFeatureDetails(id: number): Promise<Feature | null> {
  const row = await getFeatureRow(id);
  if (!row) return null;

  const [vertices, photos, attributes] = await Promise.all([
    getVerticesForFeature(id),
    getPhotosForFeature(id),
    getAttributesForFeature(id),
  ]);

  return { ...row, vertices, photos, attributes };
}

/**
 * Deletes a feature and the image files of its photos.
 * Vertices, photo rows and attributes go through ON DELETE CASCADE.
 */
export async function removeFeature(id: number): Promise<void> {
  const photos = await getPhotosForFeature(id);
  await deleteFeature(id);
  for (const photo of photos) deletePhotoFile(photo.file_name);
}

/**
 * Rejects a geometry that cannot represent its type.
 * @throws ValidationError
 */
export function validateGeometry(type: GeometryType, vertices: Vertex[]): void {
  const required = MIN_VERTICES[type];

  if (vertices.length < required) {
    throw new ValidationError(
      `A ${GEOMETRY_LABELS[type].toLowerCase()} needs at least ${required} ` +
        `${required === 1 ? 'vertex' : 'vertices'}.`,
    );
  }

  if (type === 'point' && vertices.length > 1) {
    throw new ValidationError('A point can only have one vertex.');
  }

  for (const vertex of vertices) {
    const valid =
      Number.isFinite(vertex.latitude) &&
      Number.isFinite(vertex.longitude) &&
      vertex.latitude >= -90 &&
      vertex.latitude <= 90 &&
      vertex.longitude >= -180 &&
      vertex.longitude <= 180;

    if (!valid) {
      throw new ValidationError('The geometry contains an out-of-range coordinate.');
    }
  }
}

/**
 * Cleans up the rows of the manual attribute editor.
 *
 * Blank rows are dropped so the user can leave trailing empties behind, a
 * value without a key is an error rather than a silent loss, and duplicate
 * keys collapse to the first occurrence because `feature_attributes` is unique
 * per key.
 *
 * @throws ValidationError
 */
export function parseAttributes(rows: AttributeInput[]): AttributeInput[] {
  const seen = new Set<string>();
  const result: AttributeInput[] = [];

  for (const row of rows) {
    const key = row.key.trim();
    const value = row.value.trim();

    if (!key && !value) continue;
    if (!key) {
      throw new ValidationError(`Give the attribute holding "${value}" a name.`);
    }

    const lookup = key.toLowerCase();
    if (seen.has(lookup)) {
      throw new ValidationError(`The attribute "${key}" is listed more than once.`);
    }

    seen.add(lookup);
    result.push({ key, value });
  }

  return result;
}

/**
 * Validates the recorded-at field and returns it unchanged, or null when empty.
 * @throws ValidationError
 */
export function parseRecordedAt(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (Number.isNaN(Date.parse(trimmed))) {
    throw new ValidationError('Invalid time. Expected format: YYYY-MM-DDTHH:MM:SS');
  }
  return trimmed;
}

function validateInput(input: FeatureFormInput): ValidatedInput {
  return {
    name: emptyToNull(input.name),
    description: emptyToNull(input.description),
    recordedAt: parseRecordedAt(input.recordedAt),
    attributes: parseAttributes(input.attributes),
  };
}

/**
 * Copies every image to disk, cleaning up what it already wrote if one fails,
 * so a partial write never leaves orphan files behind.
 */
function persistAll(photos: PhotoInput[]): { photo: PhotoInput; fileName: string }[] {
  const stored: { photo: PhotoInput; fileName: string }[] = [];

  try {
    for (const photo of photos) {
      persistPhotoAs(photo.uri, photo.fileName);
      stored.push({ photo, fileName: photo.fileName });
    }
  } catch (err) {
    for (const { fileName } of stored) deletePhotoFile(fileName);
    throw err;
  }

  return stored;
}

function toNewPhoto(fileName: string, photo: PhotoInput) {
  return {
    file_name: fileName,
    taken_at: photo.exif.createdAt,
    latitude: photo.exif.latitude,
    longitude: photo.exif.longitude,
    bearing: photo.exif.bearing,
    width: photo.width > 0 ? photo.width : null,
    height: photo.height > 0 ? photo.height : null,
  };
}

function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function appendTo<T>(map: Map<number, T[]>, key: number, item: T): void {
  const list = map.get(key);
  if (list) list.push(item);
  else map.set(key, [item]);
}
