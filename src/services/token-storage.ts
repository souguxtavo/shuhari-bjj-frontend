import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEYS = {
  accessToken: 'shuhari_access_token',
  refreshToken: 'shuhari_refresh_token',
  activeAcademyId: 'shuhari_active_academy_id',
  activeDependentId: 'shuhari_active_dependent_id',
} as const;

async function getItem(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    }
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function setItem(key: string, value: string | null): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage === 'undefined') {
        return;
      }
      if (value === null) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, value);
      }
      return;
    }

    if (value === null) {
      await SecureStore.deleteItemAsync(key);
    } else {
      await SecureStore.setItemAsync(key, value);
    }
  } catch {
    // Ignora falhas de armazenamento em ambientes restritos
  }
}

export interface StoredSession {
  accessToken: string | null;
  refreshToken: string | null;
  activeAcademyId: number | null;
  activeDependentId: number | null;
}

export const tokenStorage = {
  async load(): Promise<StoredSession> {
    const [accessToken, refreshToken, rawAcademyId, rawDependentId] = await Promise.all([
      getItem(KEYS.accessToken),
      getItem(KEYS.refreshToken),
      getItem(KEYS.activeAcademyId),
      getItem(KEYS.activeDependentId),
    ]);

    const parsedAcademy = rawAcademyId ? Number(rawAcademyId) : null;
    const parsedDependent = rawDependentId ? Number(rawDependentId) : null;

    return {
      accessToken,
      refreshToken,
      activeAcademyId: Number.isFinite(parsedAcademy) ? parsedAcademy : null,
      activeDependentId: Number.isFinite(parsedDependent) ? parsedDependent : null,
    };
  },

  async saveTokens(accessToken: string, refreshToken: string): Promise<void> {
    await Promise.all([
      setItem(KEYS.accessToken, accessToken),
      setItem(KEYS.refreshToken, refreshToken),
    ]);
  },

  async saveActiveAcademy(academyId: number | null): Promise<void> {
    await setItem(KEYS.activeAcademyId, academyId !== null ? String(academyId) : null);
  },

  async saveActiveDependent(dependentMembershipId: number | null): Promise<void> {
    await setItem(
      KEYS.activeDependentId,
      dependentMembershipId !== null ? String(dependentMembershipId) : null,
    );
  },

  async clearAll(): Promise<void> {
    await Promise.all([
      setItem(KEYS.accessToken, null),
      setItem(KEYS.refreshToken, null),
      setItem(KEYS.activeAcademyId, null),
      setItem(KEYS.activeDependentId, null),
    ]);
  },
};
