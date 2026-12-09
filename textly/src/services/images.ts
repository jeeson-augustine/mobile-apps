import * as ImagePicker from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

export type PickedImage = { uri: string; width: number; height: number };

export class UserMessage extends Error {}

/** Opens the phone's normal camera. */
export async function takePhoto(): Promise<PickedImage | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) {
    throw new UserMessage('Textly needs the camera to photograph documents. Allow it in the phone Settings › Textly › Camera.');
  }
  const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, exif: false });
  return res.canceled ? null : toPicked(res.assets[0]);
}

/** Gallery, screenshots, Google Lens saves, files. The system photo picker needs no permission. */
export async function chooseImage(): Promise<PickedImage | null> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  return res.canceled ? null : toPicked(res.assets[0]);
}

/** Uses an image copied to the clipboard (e.g. "Copy image" in Google Lens, Photos or a browser). */
export async function pasteImage(): Promise<PickedImage | null> {
  const hasImage = await Clipboard.hasImageAsync();
  if (!hasImage) throw new UserMessage('There is no image on the clipboard. Copy an image first, then tap Paste image.');
  const img = await Clipboard.getImageAsync({ format: 'png' });
  if (!img) return null;
  const ref = await ImageManipulator.manipulate(img.data).renderAsync();
  const saved = await ref.saveAsync({ format: SaveFormat.PNG });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}

/** JPEG, longest side at most 2048 px, as base64: small enough for cloud OCR. */
export async function toCloudJpeg(img: PickedImage): Promise<string> {
  let ref = await ImageManipulator.manipulate(img.uri).renderAsync();
  const { width, height } = ref; // real size, also when the source did not report it (shared images)
  if (Math.max(width, height) > 2048) {
    ref = await ImageManipulator.manipulate(ref)
      .resize(width >= height ? { width: 2048 } : { height: 2048 })
      .renderAsync();
  }
  const saved = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
  if (!saved.base64) throw new Error('Could not prepare the image for upload.');
  return saved.base64;
}

/** An image shared to Textly from another app (Google Lens, Photos, Files…). */
export function fromShared(file: { path: string; mimeType?: string | null; width?: number | null; height?: number | null }): PickedImage | null {
  if (!file?.path) return null;
  if (file.mimeType && !file.mimeType.startsWith('image/')) return null;
  const uri = file.path.includes('://') ? file.path : `file://${file.path}`;
  return { uri, width: file.width ?? 0, height: file.height ?? 0 };
}

function toPicked(a: ImagePicker.ImagePickerAsset): PickedImage {
  return { uri: a.uri, width: a.width, height: a.height };
}
