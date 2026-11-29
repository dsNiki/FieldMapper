// photoFileService – stores captured images in the app's documents directory.

import { Directory, File, Paths } from 'expo-file-system';

const PHOTO_FOLDER = 'photos';

/**
 * The folder holding every captured image, created on first use.
 *
 * Images live in the documents directory rather than the media library so that
 * a survey carries its own photos: nothing depends on the device gallery, and
 * deleting a feature can delete its files.
 */
function photoDirectory(): Directory {
  const dir = new Directory(Paths.document, PHOTO_FOLDER);
  if (!dir.exists) dir.create({ idempotent: true, intermediates: true });
  return dir;
}

/**
 * Picks the name a captured image will be stored under.
 *
 * Generated at capture time rather than at save time so the attribute editor
 * can show the surveyor the exact file name that will be recorded against the
 * feature. Timestamp plus a short random suffix keeps it unique and sortable.
 *
 * The absolute path is deliberately never stored: the documents directory URI
 * changes between installs, so it is rebuilt from `Paths.document` on read.
 */
export function generatePhotoName(sourceUri: string): string {
  const extension = new File(sourceUri).extension || '.jpg';
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${extension}`;
}

/** Copies a captured or picked image into the app's photo folder. */
export function persistPhotoAs(sourceUri: string, fileName: string): void {
  new File(sourceUri).copySync(new File(photoDirectory(), fileName));
}

/** Absolute `file://` URI for a stored file name, for `<Image source>`. */
export function photoUri(fileName: string): string {
  return new File(photoDirectory(), fileName).uri;
}

export function photoExists(fileName: string): boolean {
  try {
    return new File(photoDirectory(), fileName).exists;
  } catch {
    return false;
  }
}

/**
 * Deletes a stored image.
 * A missing file is not an error – the database row is the source of truth.
 */
export function deletePhotoFile(fileName: string): void {
  try {
    const file = new File(photoDirectory(), fileName);
    if (file.exists) file.delete();
  } catch {
    // Nothing to clean up
  }
}
