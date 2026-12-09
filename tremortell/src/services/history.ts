import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FeltReport } from './reportText';

const KEY = 'tremortell.reports.v1';
const MAX = 50;

export type SavedReport = FeltReport & { sentTo: string[] };

/** Reports stay on the phone only. Newest first. */
export async function loadReports(): Promise<SavedReport[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as SavedReport[]) : [];
  } catch {
    return [];
  }
}

export function upsert(list: SavedReport[], r: SavedReport): SavedReport[] {
  return [r, ...list.filter((x) => x.id !== r.id)].slice(0, MAX);
}

export async function saveReport(r: SavedReport): Promise<void> {
  const list = await loadReports();
  await AsyncStorage.setItem(KEY, JSON.stringify(upsert(list, r)));
}
