// photoCaptureService – camera and gallery access for feature photos.

import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

import { ExifData, readExif } from '@/services/exifService';
import { generatePhotoName } from '@/services/photoFileService';

/**
 * An image chosen or taken by the user, not yet written to the photo folder.
 *
 * The file name is assigned here, at capture time, so the attribute editor can
 * show the surveyor the exact name that will be recorded against the feature.
 */
export interface CapturedPhoto {
  uri: string;
  fileName: string;
  width: number;
  height: number;
  exif: ExifData;
}

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 1,
  // EXIF carries the capture time, GPS fix and bearing recorded by the camera.
  exif: true,
};

function toCapturedPhoto(asset: ImagePicker.ImagePickerAsset): CapturedPhoto {
  return {
    uri: asset.uri,
    fileName: generatePhotoName(asset.uri),
    width: asset.width,
    height: asset.height,
    exif: readExif(asset.exif as Record<string, unknown> | null | undefined),
  };
}

/**
 * Opens the camera, asking for permission first.
 * Returns null when the user cancels or denies access.
 */
export async function pickFromCamera(): Promise<CapturedPhoto | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    Alert.alert(
      'Camera permission needed',
      permission.canAskAgain
        ? 'Allow camera access to photograph the feature.'
        : 'Camera access was denied. You can re-enable it in the device settings.',
    );
    return null;
  }

  const result = await ImagePicker.launchCameraAsync(PICKER_OPTIONS);
  return result.canceled ? null : toCapturedPhoto(result.assets[0]);
}

/**
 * Opens the gallery, asking for permission first.
 * Returns null when the user cancels or denies access.
 */
export async function pickFromGallery(): Promise<CapturedPhoto | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    Alert.alert(
      'Photo library permission needed',
      permission.canAskAgain
        ? 'Allow photo library access to attach an existing image.'
        : 'Photo library access was denied. You can re-enable it in the device settings.',
    );
    return null;
  }

  const result = await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
  return result.canceled ? null : toCapturedPhoto(result.assets[0]);
}
