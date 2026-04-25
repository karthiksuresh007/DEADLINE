import { create } from "zustand";

import { DEFAULT_STATE } from "../../shared/constants";
import type { ExtensionState, RuntimeMessage } from "../../shared/types";

interface ExtensionStore {
  state: ExtensionState;
  isLoading: boolean;
  hydrate: () => Promise<void>;
  send: (message: RuntimeMessage) => Promise<void>;
}

async function fetchState(): Promise<ExtensionState> {
  const response = await chrome.runtime.sendMessage({ type: "GET_STATE" } satisfies RuntimeMessage);
  return response as ExtensionState;
}

export const useExtensionStore = create<ExtensionStore>((set) => ({
  state: DEFAULT_STATE,
  isLoading: true,
  hydrate: async () => {
    const state = await fetchState();
    set({ state, isLoading: false });
  },
  send: async (message) => {
    const response = await chrome.runtime.sendMessage(message);
    if (response && typeof response === "object" && "currentSession" in response) {
      set({ state: response as ExtensionState, isLoading: false });
      return;
    }

    const state = await fetchState();
    set({ state, isLoading: false });
  }
}));
