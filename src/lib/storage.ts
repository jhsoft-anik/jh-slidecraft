import { Preferences } from '@capacitor/preferences';

export async function getStored(key: string): Promise<string | null> {
  try {
    const { value } = await Preferences.get({ key });
    return value ?? null;
  } catch {
    return null;
  }
}

export async function setStored(key: string, value: string): Promise<void> {
  await Preferences.set({ key, value });
}

export async function removeStored(key: string): Promise<void> {
  try {
    await Preferences.remove({ key });
  } catch {
    // Removing a missing key is a no-op.
  }
}

export async function getStoredJson<T>(key: string): Promise<T | null> {
  const raw = await getStored(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function setStoredJson(key: string, value: unknown): Promise<void> {
  await setStored(key, JSON.stringify(value));
}
