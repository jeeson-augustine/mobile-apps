import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

export type Settings = {
  /** iOS: Vision language codes to prefer; empty = automatic. Android: one ML Kit script, or empty = all. */
  languages: string[];
  /** Use Google Cloud Vision instead of on-device OCR (needs a key). */
  useCloud: boolean;
};

const SETTINGS_KEY = 'textly.settings.v1';
const CLOUD_KEY = 'textly.cloudVisionKey';

export const DEFAULT_SETTINGS: Settings = { languages: [], useCloud: false };

export async function loadSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(s: Settings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

export async function getCloudKey(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(CLOUD_KEY);
  } catch {
    return null;
  }
}

export async function setCloudKey(key: string): Promise<void> {
  const trimmed = key.trim();
  if (trimmed) await SecureStore.setItemAsync(CLOUD_KEY, trimmed);
  else await SecureStore.deleteItemAsync(CLOUD_KEY);
}
