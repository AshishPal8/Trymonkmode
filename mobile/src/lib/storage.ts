import AsyncStorage from "@react-native-async-storage/async-storage";
import { StateStorage } from "zustand/middleware";

// In-memory fallback map so storage NEVER throws or blocks authentication
const memoryStore = new Map<string, string>();

export const safeStorage = {
  getItem: async (name: string): Promise<string | null> => {
    try {
      if (AsyncStorage && typeof AsyncStorage.getItem === "function") {
        const val = await AsyncStorage.getItem(name);
        if (val !== null && val !== undefined) return val;
      }
    } catch {}
    return memoryStore.get(name) ?? null;
  },
  setItem: async (name: string, value: string): Promise<void> => {
    memoryStore.set(name, value);
    try {
      if (AsyncStorage && typeof AsyncStorage.setItem === "function") {
        await AsyncStorage.setItem(name, value);
      }
    } catch {}
  },
  removeItem: async (name: string): Promise<void> => {
    memoryStore.delete(name);
    try {
      if (AsyncStorage && typeof AsyncStorage.removeItem === "function") {
        await AsyncStorage.removeItem(name);
      }
    } catch {}
  },
};

export const customAsyncStorage: StateStorage = {
  getItem: safeStorage.getItem,
  setItem: safeStorage.setItem,
  removeItem: safeStorage.removeItem,
};
