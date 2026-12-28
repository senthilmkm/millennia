import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Hemisphere, LensMode, PersonalMilestone } from '../theme';
import type { AlmanacSystem } from './almanac';
import type { NotificationPrefs } from './notifications';

const STORAGE_KEY = 'millennia_state_v1';

export interface PersistedAppState {
  countryCode?: string;
  historical?: boolean;
  hemisphere?: Hemisphere;
  useUTC?: boolean;
  lens?: LensMode;
  almanacSystem?: AlmanacSystem;
  almanacLang?: string;
  selectedCityId?: string;
  showPlanets?: boolean;
  skyAlertsEnabled?: boolean;
  notificationPrefs?: NotificationPrefs;
  soundEnabled?: boolean;
  hapticsEnabled?: boolean;
  onlyVisibleEclipses?: boolean;
  countryOnlyChronicles?: boolean;
  solvedClueIds?: string[];
  lastBirthDate?: string;
  lastBirthTime?: string;
  dailyShareText?: string | null;
  personalMilestones?: PersonalMilestone[];
  onboardingCompleted?: boolean;
}

export async function loadPersistedState(): Promise<PersistedAppState | null> {
  try {
    let raw: string | null = null;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } else {
      raw = await AsyncStorage.getItem(STORAGE_KEY);
    }
    if (!raw) return null;
    return JSON.parse(raw) as PersistedAppState;
  } catch {
    return null;
  }
}

export async function savePersistedState(state: PersistedAppState): Promise<void> {
  try {
    const raw = JSON.stringify(state);
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, raw);
    } else {
      await AsyncStorage.setItem(STORAGE_KEY, raw);
    }
  } catch {
    // Gracefully ignore storage quota/privacy mode errors
  }
}

export async function clearPersistedState(): Promise<void> {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      await AsyncStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Gracefully ignore storage errors
  }
}
