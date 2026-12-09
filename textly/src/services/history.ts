import AsyncStorage from '@react-native-async-storage/async-storage';

export type Scan = { id: string; date: string; text: string };

const KEY = 'textly.history.v1';
export const MAX_SCANS = 30;

export async function loadHistory(): Promise<Scan[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Scan[]) : [];
  } catch {
    return [];
  }
}

/** Adds or updates a scan (newest first) and keeps the last MAX_SCANS. Empty text is not kept. */
export function upsert(list: Scan[], scan: Scan): Scan[] {
  const rest = list.filter((s) => s.id !== scan.id);
  if (!scan.text.trim()) return rest;
  return [scan, ...rest].slice(0, MAX_SCANS);
}

export async function saveScan(scan: Scan): Promise<Scan[]> {
  const next = upsert(await loadHistory(), scan);
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export async function deleteScan(id: string): Promise<Scan[]> {
  const next = (await loadHistory()).filter((s) => s.id !== id);
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export async function clearHistory(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}

export function preview(text: string, max = 90): string {
  const one = text.replace(/\s+/g, ' ').trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
}
