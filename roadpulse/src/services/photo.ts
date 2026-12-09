import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { gpsFromExif, GpsFix } from './exif';

export interface CapturedPhoto {
  /** Compressed JPEG ready to attach to an email. */
  uri: string;
  width: number;
  height: number;
  position: GpsFix | null;
  /** Where the position came from. */
  positionSource: 'photo' | 'device' | 'none';
  /** GPS accuracy in metres when it came from the device. */
  accuracyM?: number;
  takenAt: Date;
}

async function shrink(uri: string): Promise<{ uri: string; width: number; height: number }> {
  const ctx = ImageManipulator.manipulate(uri).resize({ width: 1600 });
  const image = await ctx.renderAsync();
  const saved = await image.saveAsync({ compress: 0.75, format: SaveFormat.JPEG });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}

async function devicePosition(): Promise<{ fix: GpsFix; accuracy?: number } | null> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== 'granted') return null;
  try {
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
    return { fix: { lat: pos.coords.latitude, lng: pos.coords.longitude }, accuracy: pos.coords.accuracy ?? undefined };
  } catch {
    const last = await Location.getLastKnownPositionAsync();
    return last ? { fix: { lat: last.coords.latitude, lng: last.coords.longitude }, accuracy: last.coords.accuracy ?? undefined } : null;
  }
}

/**
 * Take a photo with the camera. The device position is read at the same moment, because
 * many camera intents do not write GPS into the EXIF of in-app photos.
 */
export async function takePhoto(): Promise<CapturedPhoto | null> {
  const cam = await ImagePicker.requestCameraPermissionsAsync();
  if (cam.status !== 'granted') throw new Error('Camera permission is needed to photograph the damage.');
  const positionPromise = devicePosition();
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9, exif: true });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  const fromExif = gpsFromExif(asset.exif);
  const device = await positionPromise;
  const small = await shrink(asset.uri);
  return {
    ...small,
    position: fromExif ?? device?.fix ?? null,
    positionSource: fromExif ? 'photo' : device ? 'device' : 'none',
    accuracyM: fromExif ? undefined : device?.accuracy,
    takenAt: new Date(),
  };
}

/** Pick an existing photo. Its EXIF GPS is the snap position; no device fallback, it may be old. */
export async function pickPhoto(): Promise<CapturedPhoto | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9, exif: true });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  const fromExif = gpsFromExif(asset.exif);
  const small = await shrink(asset.uri);
  const taken = asset.exif?.DateTimeOriginal as string | undefined;
  return {
    ...small,
    position: fromExif,
    positionSource: fromExif ? 'photo' : 'none',
    takenAt: taken ? parseExifDate(taken) ?? new Date() : new Date(),
  };
}

function parseExifDate(s: string): Date | null {
  // "2026:12:09 10:27:05"
  const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(s);
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
}

/** Current device position, used when a picked photo has no GPS. */
export async function currentPosition(): Promise<GpsFix | null> {
  return (await devicePosition())?.fix ?? null;
}
