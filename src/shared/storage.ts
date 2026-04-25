import { DEFAULT_STATE, STORAGE_KEYS } from "./constants";
import type { ExtensionState } from "./types";

export async function getStoredState(): Promise<ExtensionState> {
  const stored = (await chrome.storage.local.get(STORAGE_KEYS)) as Partial<ExtensionState>;
  return {
    ...DEFAULT_STATE,
    ...stored,
    settings: {
      ...DEFAULT_STATE.settings,
      ...stored.settings
    },
    focusModes: {
      ...DEFAULT_STATE.focusModes,
      ...(stored.focusModes ?? {})
    },
    streakData: {
      ...DEFAULT_STATE.streakData,
      ...stored.streakData
    },
    notifications: {
      ...DEFAULT_STATE.notifications,
      ...stored.notifications
    }
  };
}

export async function patchState(patch: Partial<ExtensionState>): Promise<ExtensionState> {
  await chrome.storage.local.set(patch);
  return getStoredState();
}

export async function initializeStorage(): Promise<void> {
  const state = await getStoredState();
  await chrome.storage.local.set(state);
}
