import AsyncStorage from '@react-native-async-storage/async-storage';

export type SaveData = {
  version: number;
  coins: number;
  bestMoves: Record<string, number>;
  completed: number;
  totalMoves: number;
  hintsUsed: number;
  undosUsed: number;
  dailyCompleted: string[];
  purchased: string[];
  equipped: { tube: string; background: string };
  settings: { sound: boolean; haptics: boolean; reduceMotion: boolean; daltonic: boolean };
};

export const defaultSave: SaveData = {
  version: 1,
  coins: 120,
  bestMoves: {},
  completed: 0,
  totalMoves: 0,
  hintsUsed: 0,
  undosUsed: 0,
  dailyCompleted: [],
  purchased: ['crystal'],
  equipped: { tube: 'crystal', background: 'space' },
  settings: { sound: true, haptics: true, reduceMotion: false, daltonic: false },
};

const KEY = '@ordena_colores/save_v1';

export async function loadSave(): Promise<SaveData> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return defaultSave;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...defaultSave,
      ...parsed,
      equipped: { ...defaultSave.equipped, ...(parsed.equipped ?? {}) },
      settings: { ...defaultSave.settings, ...(parsed.settings ?? {}) },
    };
  } catch {
    return defaultSave;
  }
}

export async function saveSave(save: SaveData): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(save));
}
