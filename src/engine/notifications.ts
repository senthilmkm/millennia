import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { CountryProfile, MONTH_NAMES, PersonalMilestone } from '../theme';
import { CityLocation } from '../data/almanacLocales';
import { getLocalizedRashi, getLocalizedTransitTitle } from '../data/panchangTerms';
import AstronomyEngine from './astronomy';
import {
  AlmanacSystem,
  computeNextMajorTransits,
  computeUpcomingAlmanacDays,
  getEffectiveOffsetMinsForJD,
  resolveAlmanacSystem,
} from './almanac';

// Ensure foreground notifications display banner & sound cleanly on iOS/Android
if (Platform.OS !== 'web') {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Ignore in environments without native notifications module
  }
}

export type ReminderTiming = 'morning' | 'evening_before' | 'one_hour_before';

export interface NotificationPrefs {
  timing: ReminderTiming;
  fullMoon: boolean;
  newMoon: boolean;
  ekadashi: boolean;
  auspiciousDays: boolean;
  majorTransits: boolean;
  eclipses: boolean;
  milestones: boolean;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  timing: 'morning',
  fullMoon: true,
  newMoon: false,
  ekadashi: true,
  auspiciousDays: true,
  majorTransits: true,
  eclipses: true,
  milestones: true,
};

export interface UpcomingSkyAlert {
  id: string;
  triggerDate: Date;
  title: string;
  body: string;
  kind: 'eclipse' | 'bluemoon' | 'milestone' | 'almanac' | 'transit';
}

const RASHI_EN_SHORT = [
  'Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya',
  'Tula', 'Vrishchika', 'Dhanu', 'Makara', 'Kumbha', 'Meena',
];

/**
 * Computes the exact UTC instant corresponding to 07:00 AM (morning), 06:00 AM (1 hr before),
 * or 08:00 PM the evening before in the user's SELECTED country/city timezone (DST-aware).
 */
function computeLocalAlertDate(
  eventJdUT: number,
  timing: ReminderTiming,
  country: CountryProfile,
  city?: CityLocation | null
): Date {
  const offMins = getEffectiveOffsetMinsForJD(eventJdUT, country, false, city);
  const localCal = AstronomyEngine.jdeToDate(eventJdUT + offMins / 1440, true, country.gregorianAdoption);
  const targetHour = timing === 'evening_before' ? 20 : timing === 'one_hour_before' ? 6 : 7;
  const dayShift = timing === 'evening_before' ? -1 : 0;
  const targetNaiveJD =
    AstronomyEngine.dateToJDE(localCal.year, localCal.month, localCal.day, targetHour, true, country.gregorianAdoption) +
    dayShift;
  const targetOffMins = getEffectiveOffsetMinsForJD(targetNaiveJD, country, false, city);
  const targetUtcJD = targetNaiveJD - targetOffMins / 1440;
  return new Date(Math.round((targetUtcJD - 2440587.5) * 86400000));
}

/**
 * Pure offline scanner: finds upcoming Almanac days (Purnima, Amavasya, Ekadashi,
 * Auspicious Yogas, Sankranti/Solar Terms), Major Planetary Transits (Peyarchi / Ingress),
 * visible Eclipses, Blue Moons, and Personal Timeline Milestones.
 * Always stays safely within iOS's 64-local-notification cap (max 45 alerts).
 */
export function collectUpcomingSkyAlerts(
  country: CountryProfile,
  personalMilestones: PersonalMilestone[],
  historical: boolean,
  now = new Date(),
  prefs: NotificationPrefs = DEFAULT_NOTIFICATION_PREFS,
  almanacSystem: AlmanacSystem = 'auto',
  almanacLang = 'en',
  city?: CityLocation | null
): UpcomingSkyAlert[] {
  const alerts: UpcomingSkyAlert[] = [];
  const seenIds = new Set<string>();
  const nowMs = now.getTime();
  const horizon365Ms = nowMs + 365 * 86400000;
  const startYear = now.getFullYear();
  const activeSys = resolveAlmanacSystem(almanacSystem, country);

  const pushAlert = (a: UpcomingSkyAlert) => {
    if (seenIds.has(a.id)) return;
    if (a.triggerDate.getTime() <= nowMs + 60000 || a.triggerDate.getTime() > horizon365Ms) return;
    seenIds.add(a.id);
    alerts.push(a);
  };

  // 1. Almanac Sacred & Auspicious Days (next 90 days)
  if (prefs.fullMoon || prefs.newMoon || prefs.ekadashi || prefs.auspiciousDays) {
    const todayNaive = AstronomyEngine.dateToJDE(
      now.getFullYear(),
      now.getMonth() + 1,
      now.getDate(),
      6,
      true,
      country.gregorianAdoption
    );
    const offMins = getEffectiveOffsetMinsForJD(todayNaive, country, false, city);
    const startJdUT = todayNaive - offMins / 1440;
    const upcomingAlmanac = computeUpcomingAlmanacDays(startJdUT, country, false, activeSys, city, 90);

    for (const ev of upcomingAlmanac) {
      const lower = ev.title.toLowerCase();
      const isEclipse = ev.badge.includes('ECLIPSE');
      if (isEclipse) continue; // Handled in dedicated Eclipse section below

      const isFullMoon = lower.includes('purnima') || lower.includes('full moon');
      const isNewMoon = lower.includes('amavasya') || lower.includes('new moon') || lower.includes('hilal');
      const isEkadashi = lower.includes('ekadashi');
      const isAuspiciousSpecial =
        lower.includes('pushya') ||
        lower.includes('akshaya') ||
        lower.includes('sankranti') ||
        ev.badge === 'SOLAR TERM';

      const enabled =
        (isFullMoon && prefs.fullMoon) ||
        (isNewMoon && prefs.newMoon) ||
        (isEkadashi && prefs.ekadashi) ||
        (isAuspiciousSpecial && prefs.auspiciousDays);

      if (!enabled) continue;

      const triggerDate = computeLocalAlertDate(ev.jdUT, prefs.timing, country, city);
      const whenWord = prefs.timing === 'evening_before' ? 'Tomorrow' : 'Today';
      pushAlert({
        id: `alm_${ev.dateStr}_${ev.title.slice(0, 12)}`,
        triggerDate,
        title: `${ev.icon} ${ev.title} (${whenWord})`,
        body: `${ev.dateStr} · Open Millennia Almanac for exact timings${city ? ` in ${city.name}` : ''}.`,
        kind: 'almanac',
      });
    }
  }

  // 2. Major Planetary Transits (Sani / Guru / Rahu-Ketu Peyarchi or Western Ingress)
  if (prefs.majorTransits && (activeSys === 'indian' || activeSys === 'thai' || activeSys === 'western')) {
    const nowJdUT = nowMs / 86400000 + 2440587.5;
    const mode: 'sidereal' | 'tropical' = activeSys === 'western' ? 'tropical' : 'sidereal';
    const transits = computeNextMajorTransits(nowJdUT, country, false, mode, city);
    for (const tr of transits) {
      const title = getLocalizedTransitTitle(almanacLang, tr.id, mode);
      const fromSign = getLocalizedRashi(almanacLang, tr.fromSignIdx, RASHI_EN_SHORT[tr.fromSignIdx]);
      const toSign = getLocalizedRashi(almanacLang, tr.toSignIdx, RASHI_EN_SHORT[tr.toSignIdx]);
      const triggerDate = computeLocalAlertDate(tr.jdUT, prefs.timing, country, city);
      pushAlert({
        id: `tr_${tr.id}_${tr.dateStr}`,
        triggerDate,
        title: `${tr.symbol} ${title}`,
        body: `${fromSign} → ${toSign} (${tr.dateStr}). Open Millennia to see 12-Rashi impact.`,
        kind: 'transit',
      });
    }
  }

  // 3. Eclipses, Blue Moons & Personal Timeline Milestones (next 365 days)
  for (let y = startYear; y <= Math.min(2500, startYear + 1); y++) {
    const yData = AstronomyEngine.getYearData(y, historical, country.code);

    if (prefs.eclipses) {
      for (const ev of yData.events) {
        if (ev.category !== 'solar' && ev.category !== 'lunar') continue;
        if (country.code !== 'GLOBAL' && !AstronomyEngine.computeEclipseVisibility(ev, country).visible) {
          continue;
        }
        const peakMs = (ev.jdUT - 2440587.5) * 86400000;
        const leadMs = prefs.timing === 'one_hour_before' ? 3600 * 1000 : 2 * 3600 * 1000;
        const alertMs = peakMs - leadMs;
        pushAlert({
          id: `ecl_${y}_${ev.date.month}_${ev.date.day}_${ev.category}`,
          triggerDate: new Date(alertMs),
          title: ev.category === 'solar' ? `☀ ${ev.title} Today` : `🩸 ${ev.title} Tonight`,
          body:
            country.code === 'GLOBAL'
              ? `${ev.title} peaks soon (${MONTH_NAMES[ev.date.month - 1]} ${ev.date.day}). Open Millennia to watch!`
              : `Visible in ${country.name}! Open Millennia for peak & Sutak timings.`,
          kind: 'eclipse',
        });
      }
    }

    if (prefs.fullMoon) {
      const fullMoons = yData.events.filter((e) => e.category === 'moon' && e.subType === 'full');
      const byMonth = new Map<number, number>();
      for (const fm of fullMoons) {
        const cnt = (byMonth.get(fm.date.month) || 0) + 1;
        byMonth.set(fm.date.month, cnt);
        if (cnt === 2) {
          const bmMs = (fm.jdUT - 2440587.5) * 86400000 - 6 * 3600 * 1000;
          pushAlert({
            id: `bm_${y}_${fm.date.month}_${fm.date.day}`,
            triggerDate: new Date(bmMs),
            title: '🌕 Rare Blue Moon Tonight',
            body: `2nd Full Moon of ${MONTH_NAMES[fm.date.month - 1]} ${y}! Open Millennia to inspect tonight’s sky.`,
            kind: 'bluemoon',
          });
        }
      }
    }

    if (prefs.milestones) {
      for (const m of personalMilestones) {
        if (m.year !== y && !(m.recurring && y >= m.year)) continue;
        const msNoonNaive = AstronomyEngine.dateToJDE(y, m.month, m.day, 12, true, country.gregorianAdoption);
        const msOff = getEffectiveOffsetMinsForJD(msNoonNaive, country, false, city);
        const dt = computeLocalAlertDate(msNoonNaive - msOff / 1440, prefs.timing, country, city);
        pushAlert({
          id: `ms_${m.id}_${y}`,
          triggerDate: dt,
          title: `✨ ${m.title}`,
          body: `Your pinned Millennia milestone is ${prefs.timing === 'evening_before' ? 'tomorrow' : 'today'} (${MONTH_NAMES[m.month - 1]} ${m.day}, ${y})!`,
          kind: 'milestone',
        });
      }
    }
  }

  alerts.sort((a, b) => a.triggerDate.getTime() - b.triggerDate.getTime());
  return alerts.slice(0, 45); // Safely below iOS 64-notification local budget
}

/**
 * Schedules Smart Local Almanac & Sky Alerts on iOS/Android via expo-notifications.
 * On Web, requests browser Notification permission (when supported) and returns the upcoming alert count.
 */
export async function scheduleSmartSkyAlerts(
  country: CountryProfile,
  personalMilestones: PersonalMilestone[],
  historical: boolean,
  prefs: NotificationPrefs = DEFAULT_NOTIFICATION_PREFS,
  almanacSystem: AlmanacSystem = 'auto',
  almanacLang = 'en',
  city?: CityLocation | null
): Promise<{ granted: boolean; count: number; nextTitle?: string }> {
  const upcoming = collectUpcomingSkyAlerts(
    country,
    personalMilestones,
    historical,
    new Date(),
    prefs,
    almanacSystem,
    almanacLang,
    city
  );

  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const perm =
          Notification.permission === 'granted'
            ? 'granted'
            : await Notification.requestPermission();
        return {
          granted: perm === 'granted',
          count: upcoming.length,
          nextTitle: upcoming[0]?.title,
        };
      } catch {
        return { granted: true, count: upcoming.length, nextTitle: upcoming[0]?.title };
      }
    }
    return { granted: true, count: upcoming.length, nextTitle: upcoming[0]?.title };
  }

  try {
    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== 'granted') {
      const req = await Notifications.requestPermissionsAsync();
      status = req.status;
    }
    if (status !== 'granted') {
      return { granted: false, count: 0 };
    }

    await Notifications.cancelAllScheduledNotificationsAsync();

    for (const alert of upcoming) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: alert.title,
          body: alert.body,
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: alert.triggerDate,
        },
      });
    }

    return {
      granted: true,
      count: upcoming.length,
      nextTitle: upcoming[0]?.title,
    };
  } catch {
    return { granted: false, count: 0 };
  }
}

export async function cancelAllSkyAlerts(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Ignore
  }
}
