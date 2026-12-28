import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';

import {
  CelestialEvent,
  COLORS,
  CountryProfile,
  EventCategory,
  Hemisphere,
  LensMode,
  MONO_FONT,
  MONTH_NAMES,
  PersonalMilestone,
  SERIF_FONT,
  TestResult,
} from './src/theme';
import {
  detectInitialCountryCode,
  formatCountryLabel,
  formatCountryShort,
  getCountryByCode,
  getCountryEra,
} from './src/data/countries';
import AstronomyEngine, {
  formatEventDateTime,
  getDisplayTitle,
  getLiveCountryClock,
} from './src/engine/astronomy';
import { getCulturalDateInfo } from './src/engine/culturalCalendars';
import { clearPersistedState, loadPersistedState, savePersistedState } from './src/engine/storage';
import {
  DetectiveClue,
  findSarosTwin,
  getDetectiveProximity,
  getYearCuriosities,
  SURPRISE_MOMENTS,
} from './src/engine/curiosity';
import {
  buildDailyShareGrid,
  buildDeepLinkUrl,
  getDailyRiddle,
  parseDeepLinkWeb,
} from './src/engine/viral';
import { SoundEngine } from './src/engine/sound';
import { formatEclipseCountdown } from './src/engine/planets';
import { AlmanacSystem, resolveAlmanacSystem } from './src/engine/almanac';
import { shareVisualCard, VisualCardRow } from './src/engine/visualShare';
import { COUNTRY_CITIES, getLanguagesForCountry } from './src/data/almanacLocales';
import {
  cancelAllSkyAlerts,
  DEFAULT_NOTIFICATION_PREFS,
  NotificationPrefs,
  scheduleSmartSkyAlerts,
} from './src/engine/notifications';
import { initPurchases } from './src/engine/purchases';
import { runEndToEndTests } from './src/engine/qaSuite';
import { Starfield } from './src/components/Starfield';
import { YearScrubber } from './src/components/YearScrubber';
import { AstrolabeDial } from './src/components/AstrolabeDial';
import { DialLegend } from './src/components/DialLegend';
import { EclipseDiagram } from './src/components/EclipseDiagram';
import { AlmanacModal } from './src/components/AlmanacModal';
import { OnboardingModal } from './src/components/OnboardingModal';
import { FaqModal } from './src/components/FaqModal';
import {
  BirthSkyModal,
  CountryPickerModal,
  DiscoverModal,
  EventsDrawerModal,
  NotificationsModal,
  PaywallModal,
  QaModal,
  SettingsModal,
} from './src/components/Modals';

let lastLightHapticMs = 0;

function triggerHaptic(type: 'light' | 'medium' | 'heavy', enabled: boolean) {
  if (!enabled || Platform.OS === 'web') return;
  try {
    if (type === 'light') {
      const now = Date.now();
      if (now - lastLightHapticMs < 85) return; // Throttle rapid spin/warp ticks on iOS
      lastLightHapticMs = now;
      Haptics.selectionAsync();
    } else if (type === 'medium') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    }
  } catch {
    // Ignore on simulators without haptic engines
  }
}

type ActiveModal = null | 'country' | 'drawer' | 'discover' | 'birth' | 'almanac' | 'settings' | 'notifications' | 'paywall' | 'onboarding' | 'faq' | 'qa';
type WarpSpeed = 0 | 1 | 10 | 100;

const HIT_SLOP = { top: 8, bottom: 8, left: 6, right: 6 };

function MillenniaApp() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isCompact = width < 640;
  const todayRef = useRef(new Date());

  const initialYear = Math.min(2500, Math.max(1, todayRef.current.getFullYear()));
  const initialDayFrac = useMemo(() => {
    const yData = AstronomyEngine.getYearData(initialYear, true, 'GLOBAL');
    const tJDE = AstronomyEngine.dateToJDE(
      initialYear,
      todayRef.current.getMonth() + 1,
      todayRef.current.getDate(),
      todayRef.current.getHours() + todayRef.current.getMinutes() / 60,
      true
    );
    return Math.max(0, Math.min(yData.daysInYear - 0.01, tJDE - yData.startJDE));
  }, [initialYear]);

  // Core Calendar & Sky State
  const [year, setYear] = useState<number>(initialYear);
  const [dayFraction, setDayFraction] = useState<number>(initialDayFrac);
  const [historical, setHistorical] = useState<boolean>(true);
  const [countryCode, setCountryCode] = useState<string>('GLOBAL');
  const [lens, setLens] = useState<LensMode>('both');
  const [almanacSystem, setAlmanacSystem] = useState<AlmanacSystem>('auto');
  const [almanacLang, setAlmanacLang] = useState<string>('en');
  const [selectedCityId, setSelectedCityId] = useState<string | null>(null);
  const [hemisphere, setHemisphere] = useState<Hemisphere>('north');
  const [useUTC, setUseUTC] = useState<boolean>(true);
  const [showPlanets, setShowPlanets] = useState<boolean>(true);
  const [skyAlertsEnabled, setSkyAlertsEnabled] = useState<boolean>(false);
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPrefs>(DEFAULT_NOTIFICATION_PREFS);
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(Platform.OS !== 'web');
  const [warpSpeed, setWarpSpeed] = useState<WarpSpeed>(0);
  const [watchMode, setWatchMode] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [activeClue, setActiveClue] = useState<DetectiveClue | null>(null);
  const [solvedClueIds, setSolvedClueIds] = useState<string[]>([]);
  const [dailyShareText, setDailyShareText] = useState<string | null>(null);
  const [lastBirthDate, setLastBirthDate] = useState<string>('1995-06-15');
  const [lastBirthTime, setLastBirthTime] = useState<string>('12:00');
  const [personalMilestones, setPersonalMilestones] = useState<PersonalMilestone[]>([]);
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean>(true);
  const [isPro, setIsPro] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const huntStartMsRef = useRef<number>(0);
  const huntTrailRef = useRef<string[]>([]);
  const huntIsDailyRef = useRef<boolean>(false);
  const [onlyVisibleEclipses, setOnlyVisibleEclipses] = useState<boolean>(false);
  const [countryOnlyChronicles, setCountryOnlyChronicles] = useState<boolean>(false);
  const [filters, setFilters] = useState<Record<EventCategory, boolean>>({
    moon: true,
    solar: true,
    lunar: true,
    season: true,
    history: true,
  });

  // Mutually-exclusive modal state eliminates modal races & stacking
  const [selectedEvent, setSelectedEvent] = useState<CelestialEvent | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [qaResults, setQaResults] = useState<TestResult[]>([]);
  const [yearInputText, setYearInputText] = useState<string>(String(initialYear));
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [interacted, setInteracted] = useState<boolean>(false);
  const [bottomDockHeight, setBottomDockHeight] = useState<number>(210);

  const activeModalRef = useRef<ActiveModal>(null);
  activeModalRef.current = activeModal;
  const modalSwitchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openModal = useCallback((modal: Exclude<ActiveModal, null>) => {
    setSelectedEvent(null);
    if (modalSwitchTimerRef.current) {
      clearTimeout(modalSwitchTimerRef.current);
      modalSwitchTimerRef.current = null;
    }
    // Prevent iOS UIKit modal-to-modal presentation race (e.g., Settings -> QA)
    if (Platform.OS === 'ios' && activeModalRef.current && activeModalRef.current !== modal) {
      setActiveModal(null);
      modalSwitchTimerRef.current = setTimeout(() => {
        setActiveModal(modal);
        modalSwitchTimerRef.current = null;
      }, 200);
      return;
    }
    setActiveModal(modal);
  }, []);

  const closeModal = useCallback(() => {
    if (modalSwitchTimerRef.current) {
      clearTimeout(modalSwitchTimerRef.current);
      modalSwitchTimerRef.current = null;
    }
    setActiveModal(null);
  }, []);

  const country = useMemo(() => getCountryByCode(countryCode), [countryCode]);

  // Physics & Loop Refs (on-demand RAF loop, stops when idle)
  const yearRef = useRef(year);
  const dayRef = useRef(dayFraction);
  const histRef = useRef(historical);
  const countryCodeRef = useRef(countryCode);
  const hapticsRef = useRef(hapticsEnabled);
  const soundRef = useRef(soundEnabled);
  const warpSpeedRef = useRef<WarpSpeed>(warpSpeed);
  const lastWarpStopJDERef = useRef<number>(-1);
  const velocityRef = useRef(0);
  const isDraggingRef = useRef(false);
  const lastTickDayRef = useRef(Math.floor(initialDayFrac));
  const rafIdRef = useRef<number>(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSurpriseIdxRef = useRef<number>(-1);
  const eventCardCaptureRef = useRef<React.ComponentRef<typeof View>>(null);
  const dialCaptureRef = useRef<React.ComponentRef<typeof View>>(null);
  const animTargetRef = useRef<{ year: number; dayFraction: number; event: CelestialEvent | null } | null>(null);

  yearRef.current = year;
  dayRef.current = dayFraction;
  histRef.current = historical;
  countryCodeRef.current = countryCode;
  hapticsRef.current = hapticsEnabled;
  soundRef.current = soundEnabled;
  warpSpeedRef.current = warpSpeed;

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMsg(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (modalSwitchTimerRef.current) clearTimeout(modalSwitchTimerRef.current);
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);
    };
  }, []);

  // 1-second live horology clock tick (only re-renders lightweight clock readout)
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Initialize RevenueCat Lifetime Pro entitlement (100% offline-safe & live-synced with StoreKit)
  useEffect(() => {
    let active = true;
    initPurchases((unlocked) => {
      if (active) setIsPro(unlocked);
    }).then((unlocked) => {
      if (active) setIsPro(unlocked);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load persisted preferences/progress OR silently auto-detect user country on first launch
  useEffect(() => {
    let active = true;
    (async () => {
      const saved = await loadPersistedState();
      if (!active) return;
      if (saved) {
        if (saved.countryCode) {
          const c = getCountryByCode(saved.countryCode);
          setCountryCode(c.code);
          countryCodeRef.current = c.code;
          setHemisphere(saved.hemisphere || c.hemisphere);
        } else if (saved.hemisphere) {
          setHemisphere(saved.hemisphere);
        }
        if (typeof saved.historical === 'boolean') setHistorical(saved.historical);
        if (typeof saved.useUTC === 'boolean') setUseUTC(saved.useUTC);
        if (saved.lens) setLens(saved.lens);
        if (saved.almanacSystem) setAlmanacSystem(saved.almanacSystem);
        if (saved.almanacLang) setAlmanacLang(saved.almanacLang);
        if (saved.selectedCityId) setSelectedCityId(saved.selectedCityId);
        if (typeof saved.showPlanets === 'boolean') setShowPlanets(saved.showPlanets);
        if (typeof saved.skyAlertsEnabled === 'boolean') setSkyAlertsEnabled(saved.skyAlertsEnabled);
        if (saved.notificationPrefs) {
          setNotificationPrefs({ ...DEFAULT_NOTIFICATION_PREFS, ...saved.notificationPrefs });
        }
        if (typeof saved.soundEnabled === 'boolean') setSoundEnabled(saved.soundEnabled);
        if (typeof saved.hapticsEnabled === 'boolean') setHapticsEnabled(saved.hapticsEnabled);
        if (typeof saved.onlyVisibleEclipses === 'boolean') setOnlyVisibleEclipses(saved.onlyVisibleEclipses);
        if (typeof saved.countryOnlyChronicles === 'boolean') setCountryOnlyChronicles(saved.countryOnlyChronicles);
        if (Array.isArray(saved.solvedClueIds)) setSolvedClueIds(saved.solvedClueIds);
        if (saved.lastBirthDate) setLastBirthDate(saved.lastBirthDate);
        if (saved.lastBirthTime) setLastBirthTime(saved.lastBirthTime);
        if (saved.dailyShareText) setDailyShareText(saved.dailyShareText);
        if (Array.isArray(saved.personalMilestones)) setPersonalMilestones(saved.personalMilestones);
        const done = Boolean(saved.onboardingCompleted);
        setOnboardingCompleted(done);
        if (!done) setActiveModal('onboarding');
      } else {
        // First-time user: auto-detect country from device IANA timezone (zero permissions!)
        const detectedCode = detectInitialCountryCode();
        if (detectedCode !== 'GLOBAL') {
          const c = getCountryByCode(detectedCode);
          setCountryCode(c.code);
          countryCodeRef.current = c.code;
          setHemisphere(c.hemisphere);
          setUseUTC(false);
        }
        setOnboardingCompleted(false);
        setActiveModal('onboarding');
      }
      setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Save state whenever user preferences, country, birth date, or solved clues change
  useEffect(() => {
    if (!hydrated) return;
    savePersistedState({
      countryCode,
      historical,
      hemisphere,
      useUTC,
      lens,
      almanacSystem,
      almanacLang,
      selectedCityId: selectedCityId || undefined,
      showPlanets,
      skyAlertsEnabled,
      notificationPrefs,
      soundEnabled,
      hapticsEnabled,
      onlyVisibleEclipses,
      countryOnlyChronicles,
      solvedClueIds,
      lastBirthDate,
      lastBirthTime,
      dailyShareText,
      personalMilestones,
      onboardingCompleted,
    });
  }, [
    hydrated,
    countryCode,
    historical,
    hemisphere,
    useUTC,
    lens,
    almanacSystem,
    almanacLang,
    selectedCityId,
    showPlanets,
    skyAlertsEnabled,
    notificationPrefs,
    soundEnabled,
    hapticsEnabled,
    onlyVisibleEclipses,
    countryOnlyChronicles,
    solvedClueIds,
    lastBirthDate,
    lastBirthTime,
    dailyShareText,
    personalMilestones,
    onboardingCompleted,
  ]);

  const activeCity = useMemo(() => {
    const list = COUNTRY_CITIES[country.code] || [];
    if (list.length === 0) return null;
    return list.find((c) => c.id === selectedCityId) || list[0];
  }, [country.code, selectedCityId]);

  // Keep scheduled local notifications synced when country, city, tradition, prefs, or milestones change (debounced)
  useEffect(() => {
    if (!hydrated || !skyAlertsEnabled) return;
    const timer = setTimeout(() => {
      scheduleSmartSkyAlerts(
        country,
        personalMilestones,
        historical,
        notificationPrefs,
        almanacSystem,
        almanacLang,
        activeCity
      ).catch(() => {});
    }, 400);
    return () => clearTimeout(timer);
  }, [hydrated, skyAlertsEnabled, country, personalMilestones, historical, notificationPrefs, almanacSystem, almanacLang, activeCity]);

  // Apply a parsed deep link (Web ?date=...&country=... OR Native millennia://?date=...&country=...)
  const applyDeepLink = useCallback((dl: { year: number; month: number; day: number; countryCode?: string }) => {
    const targetCountry = dl.countryCode ? getCountryByCode(dl.countryCode) : getCountryByCode(countryCodeRef.current);
    if (dl.countryCode && targetCountry.code !== 'GLOBAL') {
      setCountryCode(targetCountry.code);
      countryCodeRef.current = targetCountry.code;
      setHemisphere(targetCountry.hemisphere);
      setUseUTC(false);
    }
    const yData = AstronomyEngine.getYearData(dl.year, true, targetCountry.code);
    const jd = AstronomyEngine.dateToJDE(dl.year, dl.month, dl.day, 12, true, targetCountry.gregorianAdoption);
    const df = Math.max(0, Math.min(yData.daysInYear - 0.05, jd - yData.startJDE));
    const ev = yData.events.find((e) => Math.abs(e.jdUT - jd) < 1.5 && e.category !== 'moon') || null;
    setInteracted(true);
    setYear(dl.year);
    yearRef.current = dl.year;
    setDayFraction(df);
    dayRef.current = df;
    if (ev) setSelectedEvent(ev);
  }, []);

  // Web & Native Deep-Link Handler (runs strictly after persisted state hydration to avoid overwrite races)
  const deepLinkAppliedRef = useRef(false);
  useEffect(() => {
    if (!hydrated || deepLinkAppliedRef.current) return;
    deepLinkAppliedRef.current = true;

    const webLink = parseDeepLinkWeb();
    if (webLink) {
      applyDeepLink(webLink);
      return;
    }

    const parseNativeUrl = (url: string | null | undefined) => {
      if (!url) return;
      try {
        const query = url.includes('?') ? url.slice(url.indexOf('?') + 1) : '';
        const params = new URLSearchParams(query);
        const dateParam = params.get('date');
        const cParam = params.get('country') || params.get('c') || undefined;
        if (dateParam) {
          const m = dateParam.match(/^(\d{1,4})-(\d{1,2})-(\d{1,2})$/);
          if (m) {
            applyDeepLink({
              year: Math.min(2500, Math.max(1, parseInt(m[1], 10))),
              month: Math.min(12, Math.max(1, parseInt(m[2], 10))),
              day: Math.min(31, Math.max(1, parseInt(m[3], 10))),
              countryCode: cParam?.toUpperCase(),
            });
          }
        }
      } catch {
        // Ignore malformed deep links
      }
    };

    Linking.getInitialURL().then(parseNativeUrl).catch(() => {});
    const sub = Linking.addEventListener('url', (evt) => parseNativeUrl(evt.url));
    return () => sub.remove();
  }, [hydrated, applyDeepLink]);

  // Dial Geometry (minimal top chrome gives the dial generous space on phones & desktop)
  const dialSize = useMemo(() => {
    const safeH = height - insets.top - insets.bottom;
    if (watchMode) {
      return Math.min(width - 24, safeH - 96, 680);
    }
    const topReserve = isCompact ? 92 : 96;
    const bottomReserve = Math.max(isCompact ? 204 : 196, bottomDockHeight + 10);
    const availH = Math.max(195, safeH - topReserve - bottomReserve);
    const availW = Math.max(195, width - 20);
    return Math.min(availW, availH, 520);
  }, [width, height, insets.top, insets.bottom, isCompact, watchMode, bottomDockHeight]);

  const yearData = useMemo(
    () => AstronomyEngine.getYearData(year, historical, countryCode),
    [year, historical, countryCode]
  );

  useEffect(() => {
    setYearInputText(String(year));
  }, [year]);

  // Clamp dayFraction whenever year, calendar mode, or country reform changes
  useEffect(() => {
    const maxDay = yearData.daysInYear - 0.01;
    if (dayRef.current > maxDay) {
      dayRef.current = maxDay;
      setDayFraction(maxDay);
    }
  }, [yearData.daysInYear]);

  const advanceDays = useCallback((deltaDays: number) => {
    let curY = yearRef.current;
    let curD = dayRef.current + deltaDays;
    let yData = AstronomyEngine.getYearData(curY, histRef.current, countryCodeRef.current);

    while (curD >= yData.daysInYear) {
      if (curY >= 2500) {
        curD = yData.daysInYear - 0.001;
        velocityRef.current = 0;
        break;
      }
      curD -= yData.daysInYear;
      curY += 1;
      yData = AstronomyEngine.getYearData(curY, histRef.current, countryCodeRef.current);
    }

    while (curD < 0) {
      if (curY <= 1) {
        curD = 0;
        velocityRef.current = 0;
        break;
      }
      curY -= 1;
      yData = AstronomyEngine.getYearData(curY, histRef.current, countryCodeRef.current);
      curD += yData.daysInYear;
    }

    const dayInt = Math.floor(curD);
    if (dayInt !== lastTickDayRef.current) {
      lastTickDayRef.current = dayInt;
      if (warpSpeedRef.current < 100) {
        triggerHaptic('light', hapticsRef.current);
      }
      SoundEngine.playTick(soundRef.current);
    }

    yearRef.current = curY;
    dayRef.current = curD;
    setYear(curY);
    setDayFraction(curD);
  }, []);

  /**
   * On-demand animation & inertia loop.
   * Automatically cancels itself when idle to preserve battery.
   * Handles same-year shortest-path interpolation without rolling across year boundaries.
   */
  const ensureAnimLoop = useCallback(() => {
    if (rafIdRef.current) return;

    const tick = () => {
      let keepRunning = false;

      if (animTargetRef.current) {
        keepRunning = true;
        const t = animTargetRef.current;
        if (yearRef.current !== t.year) {
          const diffY = t.year - yearRef.current;
          const stepY = Math.abs(diffY) > 15 ? Math.round(diffY * 0.24) : Math.sign(diffY);
          const nextY = yearRef.current + stepY;
          const nextData = AstronomyEngine.getYearData(nextY, histRef.current, countryCodeRef.current);
          yearRef.current = nextY;
          if (dayRef.current >= nextData.daysInYear) {
            dayRef.current = nextData.daysInYear - 0.01;
            setDayFraction(dayRef.current);
          }
          setYear(nextY);
        } else {
          const yData = AstronomyEngine.getYearData(yearRef.current, histRef.current, countryCodeRef.current);
          const targetDay = Math.max(0, Math.min(yData.daysInYear - 0.01, t.dayFraction));
          let diffD = targetDay - dayRef.current;
          if (diffD > yData.daysInYear / 2) diffD -= yData.daysInYear;
          if (diffD < -yData.daysInYear / 2) diffD += yData.daysInYear;

          if (Math.abs(diffD) < 0.08) {
            dayRef.current = targetDay;
            setDayFraction(targetDay);
            const ev = t.event;
            animTargetRef.current = null;
            keepRunning = false;
            if (ev) {
              setSelectedEvent(ev);
              triggerHaptic(
                ev.category === 'solar' || ev.category === 'lunar' ? 'heavy' : 'medium',
                hapticsRef.current
              );
              if (ev.category === 'solar' || ev.category === 'lunar' || ev.category === 'history') {
                SoundEngine.playEclipseChime(soundRef.current, ev.category);
              }
            }
          } else {
            // Wrap purely within the target year so Jan 1 / Dec 31 never flickers year-1 or traps Year 1 AD
            let nextD = dayRef.current + diffD * 0.2;
            nextD = ((nextD % yData.daysInYear) + yData.daysInYear) % yData.daysInYear;
            dayRef.current = nextD;
            setDayFraction(nextD);
          }
        }
      } else if (!isDraggingRef.current && warpSpeedRef.current > 0) {
        // Time-Warp Auto-Pilot (1x = ~0.35d/frame, 10x = ~3.5d/frame, 100x = ~28d/frame)
        keepRunning = true;
        const speed = warpSpeedRef.current;
        const stepDays = speed === 1 ? 0.35 : speed === 10 ? 3.5 : 28;
        const prevYData = AstronomyEngine.getYearData(yearRef.current, histRef.current, countryCodeRef.current);
        const prevJD = prevYData.startJDE + dayRef.current;

        advanceDays(stepDays);

        const nextYData = AstronomyEngine.getYearData(yearRef.current, histRef.current, countryCodeRef.current);
        const nextJD = nextYData.startJDE + dayRef.current;

        // Auto-brake dramatically on any Total Solar Eclipse encountered during warp!
        const hitEclipse = nextYData.events.find(
          (e) =>
            e.category === 'solar' &&
            e.title.includes('Total') &&
            e.jdUT > prevJD &&
            e.jdUT <= nextJD + 0.5 &&
            Math.abs(e.jdUT - lastWarpStopJDERef.current) > 2
        );
        if (hitEclipse) {
          lastWarpStopJDERef.current = hitEclipse.jdUT;
          warpSpeedRef.current = 0;
          setWarpSpeed(0);
          dayRef.current = hitEclipse.dayOfYear;
          setDayFraction(hitEclipse.dayOfYear);
          setSelectedEvent(hitEclipse);
          triggerHaptic('heavy', hapticsRef.current);
          SoundEngine.playEclipseChime(soundRef.current, 'solar');
          keepRunning = false;
        } else if (yearRef.current >= 2500 && dayRef.current >= nextYData.daysInYear - 0.05) {
          warpSpeedRef.current = 0;
          setWarpSpeed(0);
          keepRunning = false;
        }
      } else if (!isDraggingRef.current && Math.abs(velocityRef.current) > 0.0002) {
        keepRunning = true;
        const yData = AstronomyEngine.getYearData(yearRef.current, histRef.current, countryCodeRef.current);
        const deltaDays = (-velocityRef.current / (Math.PI * 2)) * yData.daysInYear;
        advanceDays(deltaDays);
        velocityRef.current *= 0.93;
      } else {
        velocityRef.current = 0;
        keepRunning = false;
      }

      if (keepRunning) {
        rafIdRef.current = requestAnimationFrame(tick);
      } else {
        rafIdRef.current = 0;
      }
    };

    rafIdRef.current = requestAnimationFrame(tick);
  }, [advanceDays]);

  const animateTo = useCallback(
    (targetYear: number, targetDay: number, ev: CelestialEvent | null = null) => {
      setInteracted(true);
      setSelectedEvent(null);
      setWarpSpeed(0);
      warpSpeedRef.current = 0;
      velocityRef.current = 0;
      animTargetRef.current = {
        year: Math.min(2500, Math.max(1, targetYear)),
        dayFraction: Math.max(0, targetDay),
        event: ev,
      };
      ensureAnimLoop();
    },
    [ensureAnimLoop]
  );

  const cycleWarpSpeed = useCallback(() => {
    setInteracted(true);
    setSelectedEvent(null);
    animTargetRef.current = null;
    const order: WarpSpeed[] = [0, 1, 10, 100];
    const next = order[(order.indexOf(warpSpeedRef.current) + 1) % order.length];
    warpSpeedRef.current = next;
    setWarpSpeed(next);
    if (next > 0) {
      ensureAnimLoop();
      showToast(`▶ Time-Warp ${next}× · Auto-brakes on Total Solar Eclipses`);
    } else {
      showToast('⏸ Time-Warp paused');
    }
  }, [ensureAnimLoop, showToast]);

  const handleSelectCountry = useCallback(
    (next: CountryProfile) => {
      setSelectedEvent(null);
      setCountryCode(next.code);
      countryCodeRef.current = next.code;
      setHemisphere(next.hemisphere);
      const nextCities = COUNTRY_CITIES[next.code];
      setSelectedCityId(nextCities && nextCities.length > 0 ? nextCities[0].id : null);
      setAlmanacSystem('auto');
      setAlmanacLang('en');
      if (next.code === 'GLOBAL') {
        setUseUTC(true);
        setOnlyVisibleEclipses(false);
        setCountryOnlyChronicles(false);
        showToast('Switched to Global view (UTC)');
      } else {
        setUseUTC(false);
        showToast(`${formatCountryLabel(next)} · ${next.tzLabel} · ${next.hemisphere === 'north' ? 'N. Hem' : 'S. Hem'}`);
      }
    },
    [showToast]
  );

  const jumpToToday = useCallback(() => {
    const now = new Date();
    const y = Math.min(2500, Math.max(1, now.getFullYear()));
    const c = getCountryByCode(countryCodeRef.current);
    const yData = AstronomyEngine.getYearData(y, histRef.current, c.code);
    const tJDE = AstronomyEngine.dateToJDE(
      y,
      now.getMonth() + 1,
      now.getDate(),
      now.getHours() + now.getMinutes() / 60,
      histRef.current,
      c.gregorianAdoption
    );
    animateTo(y, Math.max(0, Math.min(yData.daysInYear - 0.01, tJDE - yData.startJDE)), null);
  }, [animateTo]);

  const jumpToEclipse = useCallback(
    (direction: 1 | -1, onlySolar = false, requireCountryVisibility = false) => {
      setInteracted(true);
      const c = getCountryByCode(countryCodeRef.current);
      const curData = AstronomyEngine.getYearData(yearRef.current, histRef.current, c.code);
      const curJDE = curData.startJDE + dayRef.current;
      const eps = 0.5;
      const filterVisible = (requireCountryVisibility || onlyVisibleEclipses) && c.code !== 'GLOBAL';
      const maxSteps = onlySolar || filterVisible ? 30 : 10;

      for (let step = 0; step <= maxSteps; step++) {
        const y = yearRef.current + direction * step;
        if (y < 1 || y > 2500) break;
        const yData = AstronomyEngine.getYearData(y, histRef.current, c.code);
        const eclipses = yData.events.filter((e) => {
          const typeMatch = onlySolar
            ? e.category === 'solar' && (filterVisible || e.title.includes('Total'))
            : e.category === 'solar' || e.category === 'lunar';
          if (!typeMatch) return false;
          if (filterVisible) {
            return AstronomyEngine.computeEclipseVisibility(e, c).visible;
          }
          return true;
        });

        if (direction > 0) {
          const found = eclipses.find((e) => e.jdUT > curJDE + eps);
          if (found) {
            animateTo(y, found.dayOfYear, found);
            return;
          }
        } else {
          for (let i = eclipses.length - 1; i >= 0; i--) {
            if (eclipses[i].jdUT < curJDE - eps) {
              animateTo(y, eclipses[i].dayOfYear, eclipses[i]);
              return;
            }
          }
        }
      }
      showToast(filterVisible ? `No visible eclipse found for ${c.name} in range` : 'No eclipse found within range');
    },
    [animateTo, onlyVisibleEclipses, showToast]
  );

  // Desktop Keyboard & Wheel Support on Web (including Escape to dismiss modals/cards)
  const modalOpenRef = useRef(false);
  modalOpenRef.current = activeModal !== null;

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (modalOpenRef.current) {
          setActiveModal(null);
        } else if (watchMode) {
          setWatchMode(false);
        } else {
          setSelectedEvent(null);
        }
        return;
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || modalOpenRef.current) return;
      if (e.key === 'ArrowRight') { setInteracted(true); advanceDays(1); }
      else if (e.key === 'ArrowLeft') { setInteracted(true); advanceDays(-1); }
      else if (e.key === 'ArrowUp') { setInteracted(true); advanceDays(30); }
      else if (e.key === 'ArrowDown') { setInteracted(true); advanceDays(-30); }
      else if (e.key === ' ') { e.preventDefault(); jumpToToday(); }
      else if (e.key === 'e' || e.key === 'E') { jumpToEclipse(1); }
    };
    const onWheel = (e: WheelEvent) => {
      if (modalOpenRef.current) return;
      setInteracted(true);
      animTargetRef.current = null;
      const mult = e.shiftKey ? 0.0028 : 0.00042;
      const yData = AstronomyEngine.getYearData(yearRef.current, histRef.current, countryCodeRef.current);
      advanceDays(((e.deltaY * mult) / (Math.PI * 2)) * yData.daysInYear * 4.5);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('wheel', onWheel);
    };
  }, [advanceDays, jumpToToday, jumpToEclipse, watchMode]);

  // Dial drag handlers
  const handleDragStart = useCallback(() => {
    setInteracted(true);
    setSelectedEvent(null);
    setWarpSpeed(0);
    warpSpeedRef.current = 0;
    animTargetRef.current = null;
    isDraggingRef.current = true;
    velocityRef.current = 0;
  }, []);

  const handleDragAngleDelta = useCallback(
    (delta: number) => {
      velocityRef.current = delta;
      const yData = AstronomyEngine.getYearData(yearRef.current, histRef.current, countryCodeRef.current);
      advanceDays((-delta / (Math.PI * 2)) * yData.daysInYear);
    },
    [advanceDays]
  );

  const handleDragEnd = useCallback(() => {
    isDraggingRef.current = false;
    if (Math.abs(velocityRef.current) > 0.0002) {
      ensureAnimLoop();
    }
  }, [ensureAnimLoop]);

  const handleSelectEventOnDial = useCallback(
    (ev: CelestialEvent) => {
      animateTo(yearRef.current, ev.dayOfYear, ev);
    },
    [animateTo]
  );

  // Active Hub Values
  const safeDayFraction = Math.min(yearData.daysInYear - 0.01, Math.max(0, dayFraction));
  const activeJDE = yearData.startJDE + safeDayFraction;
  const activeDate = AstronomyEngine.jdeToDate(activeJDE, historical, country.gregorianAdoption);
  const activeWeekday = AstronomyEngine.getDayOfWeek(activeJDE, false);
  const activeMoon = AstronomyEngine.getMoonState(activeJDE);
  const culturalInfo = useMemo(
    () => getCulturalDateInfo(country.culturalCalendar, activeDate, activeJDE, activeMoon.phase),
    [country.culturalCalendar, activeDate, activeJDE, activeMoon.phase]
  );

  // DST-Aware Live Country/UTC Clock + Smart Today Detection
  const liveClock = useMemo(
    () => getLiveCountryClock(nowMs, useUTC, country),
    [nowMs, useUTC, country]
  );

  const isLiveToday = useMemo(() => {
    const now = new Date(nowMs);
    return (
      activeDate.year === now.getFullYear() &&
      activeDate.month === now.getMonth() + 1 &&
      activeDate.day === now.getDate()
    );
  }, [nowMs, activeDate.year, activeDate.month, activeDate.day]);

  const toggleWatchMode = useCallback(() => {
    setWatchMode((prev) => {
      const next = !prev;
      if (next) {
        setSelectedEvent(null);
        setActiveModal(null);
        setWarpSpeed(0);
        warpSpeedRef.current = 0;
        jumpToToday();
        showToast('⌚ Watch Mode · Full-screen astronomical timepiece');
      }
      return next;
    });
  }, [jumpToToday, showToast]);

  const nearEclipse = useMemo(() => {
    for (const ev of yearData.events) {
      if ((ev.category === 'solar' && filters.solar) || (ev.category === 'lunar' && filters.lunar)) {
        if (Math.abs(ev.dayOfYear - safeDayFraction) < 1.3) return ev;
      }
    }
    return null;
  }, [yearData.events, filters.solar, filters.lunar, safeDayFraction]);

  const visibleEvents = useMemo(
    () =>
      yearData.events.filter((ev) => {
        if (!filters[ev.category]) return false;
        if (lens === 'sky' && ev.category === 'history') return false;
        if (lens === 'history' && ev.category !== 'history') return false;
        if (ev.category === 'history' && country.code !== 'GLOBAL') {
          const matchesCountry = ev.countries?.includes(country.code);
          const isGlobal = ev.countries?.includes('GLOBAL');
          if (countryOnlyChronicles ? !matchesCountry : !matchesCountry && !isGlobal) return false;
        }
        if ((ev.category === 'solar' || ev.category === 'lunar') && onlyVisibleEclipses && country.code !== 'GLOBAL') {
          if (!AstronomyEngine.computeEclipseVisibility(ev, country).visible) return false;
        }
        return true;
      }),
    [yearData.events, filters, lens, countryOnlyChronicles, onlyVisibleEclipses, country]
  );

  const handleShareMoment = useCallback(
    async (title: string, body: string) => {
      const message = `✦ MILLENNIA CELESTIAL SNAPSHOT ✦\n${title}\n${body}`;
      try {
        if (Platform.OS === 'web') {
          if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(message);
            showToast('Copied snapshot to clipboard');
            return;
          }
          // Non-HTTPS LAN fallback on Web
          if (typeof document !== 'undefined') {
            const ta = document.createElement('textarea');
            ta.value = message;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            showToast('Copied snapshot to clipboard');
            return;
          }
        }
        await Share.share({ message, title: 'Millennia Celestial Snapshot' });
      } catch {
        showToast('Share cancelled');
      }
    },
    [showToast]
  );

  const handleScrubYear = useCallback((y: number) => {
    setInteracted(true);
    animTargetRef.current = null;
    velocityRef.current = 0;
    setSelectedEvent(null);
    const nextData = AstronomyEngine.getYearData(y, histRef.current, countryCodeRef.current);
    if (dayRef.current >= nextData.daysInYear) {
      dayRef.current = nextData.daysInYear - 0.01;
      setDayFraction(dayRef.current);
    }
    yearRef.current = y;
    setYear(y);
  }, []);

  const commitYearInput = useCallback(() => {
    Keyboard.dismiss();
    const parsed = parseInt(yearInputText, 10);
    if (Number.isNaN(parsed)) {
      setYearInputText(String(year));
      return;
    }
    const clamped = Math.min(2500, Math.max(1, parsed));
    setYearInputText(String(clamped));
    handleScrubYear(clamped);
  }, [yearInputText, year, handleScrubYear]);

  const julianCutoffYear = country.gregorianAdoption.skippedDays > 0 ? country.gregorianAdoption.year : 1582;
  const reformYear = country.gregorianAdoption.year;

  const yearCuriosities = useMemo(
    () => getYearCuriosities(yearData, country, activeJDE),
    [yearData, country, activeJDE]
  );
  const topCuriosity = yearCuriosities[0] || null;

  const detectiveProx = useMemo(
    () => (activeClue ? getDetectiveProximity(activeJDE, activeClue) : null),
    [activeClue, activeJDE]
  );

  // Track radar emoji trail & celebrate when user solves an active Cosmic Detective mystery
  useEffect(() => {
    if (!activeClue || !detectiveProx) return;
    const emojiMap: Record<string, string> = {
      COLD: '🧊',
      COOL: '❄️',
      WARM: '🌤',
      SCORCHING: '🔥',
      'LOCKED!': '🎯',
    };
    const em = emojiMap[detectiveProx.status];
    if (em && huntTrailRef.current[huntTrailRef.current.length - 1] !== em) {
      huntTrailRef.current = [...huntTrailRef.current.slice(-5), em];
    }
    if (!detectiveProx.solved) return;
    if (solvedClueIds.includes(activeClue.id)) return;
    setSolvedClueIds((prev) => [...prev, activeClue.id]);
    setWarpSpeed(0);
    warpSpeedRef.current = 0;
    triggerHaptic('heavy', hapticsRef.current);
    SoundEngine.playDiscoveryChord(soundRef.current);

    const elapsedSec = Math.max(1, Math.round((Date.now() - (huntStartMsRef.current || Date.now())) / 1000));
    const daily = getDailyRiddle();
    if (huntIsDailyRef.current || activeClue.id === daily.clue.id) {
      setDailyShareText(buildDailyShareGrid(daily.dayNumber, activeClue.title, huntTrailRef.current, elapsedSec));
    }

    showToast(`🏆 CASE SOLVED in ${elapsedSec}s: ${activeClue.title}!`);
    const yData = AstronomyEngine.getYearData(activeClue.targetYear, historical, country.code);
    const ev =
      yData.events.find(
        (e) =>
          (e.category === 'history' || e.category === 'solar') &&
          e.date.month === activeClue.targetMonth &&
          Math.abs(e.date.day - activeClue.targetDay) <= 2
      ) || null;
    if (ev) setSelectedEvent(ev);
  }, [activeClue, detectiveProx, solvedClueIds, historical, country.code, showToast]);

  const handleSurpriseMe = useCallback(() => {
    const activeCode = countryCodeRef.current;
    // When a country is selected, stay within that country's moments + global cosmic moments
    const pool =
      activeCode === 'GLOBAL'
        ? SURPRISE_MOMENTS
        : SURPRISE_MOMENTS.filter((m) => !m.countryCode || m.countryCode === activeCode);
    const list = pool.length > 0 ? pool : SURPRISE_MOMENTS;
    let idx = Math.floor(Math.random() * list.length);
    if (list.length > 1 && idx === lastSurpriseIdxRef.current) {
      idx = (idx + 1) % list.length;
    }
    lastSurpriseIdxRef.current = idx;
    const pick = list[idx];
    if (lens === 'sky') setLens('both');
    const targetCountryCode = activeCode === 'GLOBAL' ? pick.countryCode || 'GLOBAL' : activeCode;
    const targetCountry = getCountryByCode(targetCountryCode);
    const yData = AstronomyEngine.getYearData(pick.year, true, targetCountry.code);
    setHistorical(true);
    histRef.current = true;
    const targetJD = AstronomyEngine.dateToJDE(
      pick.year,
      pick.month,
      pick.day,
      12,
      true,
      targetCountry.gregorianAdoption
    );
    const matchingEv =
      yData.events.find(
        (e) =>
          (e.category === 'history' || e.category === 'solar' || e.category === 'lunar') &&
          Math.abs(e.jdUT - targetJD) < 2
      ) || null;
    const df = matchingEv
      ? matchingEv.dayOfYear
      : Math.max(0, Math.min(yData.daysInYear - 0.05, targetJD - yData.startJDE));
    animateTo(pick.year, df, matchingEv);
    showToast(`✧ ${pick.hook}`);
  }, [animateTo, lens, showToast]);

  const handleSarosHop = useCallback(
    (ev: CelestialEvent, direction: 1 | -1) => {
      const twin = findSarosTwin(ev, direction, histRef.current, countryCodeRef.current);
      if (!twin) {
        showToast('Eclipse cycle reaches the 1–2500 AD boundary');
        return;
      }
      animateTo(twin.year, twin.event.dayOfYear, twin.event);
      showToast(
        `Same Eclipse Cycle (${direction > 0 ? '+18y' : '-18y'}): ${twin.year} AD · ${twin.era}`
      );
    },
    [animateTo, showToast]
  );

  const jumpToReformYear = useCallback(() => {
    setHistorical(true);
    histRef.current = true;
    const ad = country.gregorianAdoption;
    const yData = AstronomyEngine.getYearData(ad.year, true, country.code);
    const refJDE = AstronomyEngine.dateToJDE(ad.year, ad.month, ad.day, 12, true, ad);
    const df = Math.max(0, Math.min(yData.daysInYear - 0.05, refJDE - yData.startJDE));
    animateTo(ad.year, df, null);
    showToast(
      ad.skippedDays > 0
        ? `${formatCountryShort(country)} ${ad.year}: ${ad.skippedDays} days skipped`
        : `${formatCountryShort(country)} adopted Gregorian calendar in ${ad.year}`
    );
  }, [country, animateTo, showToast]);

  const selectedDateTime = selectedEvent
    ? formatEventDateTime(selectedEvent, historical, useUTC, country)
    : null;
  const selectedVisibility =
    selectedEvent && (selectedEvent.category === 'solar' || selectedEvent.category === 'lunar')
      ? AstronomyEngine.computeEclipseVisibility(selectedEvent, country)
      : null;

  const almanacTabLabel = 'Almanac';

  return (
    <SafeAreaView
      style={[
        styles.root,
        Platform.OS === 'web' ? ({ userSelect: 'none' } as any) : null,
      ]}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <StatusBar style="light" />

      {/* BACKGROUND STARFIELD (MEMOIZED) */}
      <Starfield width={width} height={height} />

      <KeyboardAvoidingView
        style={styles.keyboardWrap}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
      {/* ULTRA-MINIMAL TOP BAR (hidden in Watch Mode) */}
      {!watchMode && (
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <View style={styles.goldDot} />
            <Text style={styles.brandTitle} maxFontSizeMultiplier={1.2}>MILLENNIA</Text>
            {historical && year < julianCutoffYear && (
              <TouchableOpacity
                onPress={() =>
                  showToast(
                    `Julian calendar active in ${country.name} prior to ${julianCutoffYear} AD`
                  )
                }
                hitSlop={HIT_SLOP}
                style={styles.julianBadge}
              >
                <Text style={styles.julianBadgeText} maxFontSizeMultiplier={1.15}>JULIAN</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.topRightRow}>
            <TouchableOpacity
              onPress={() => openModal('country')}
              hitSlop={HIT_SLOP}
              style={[styles.miniPill, country.code !== 'GLOBAL' && styles.miniPillActive]}
            >
              <Text
                style={[styles.miniPillText, country.code !== 'GLOBAL' && { color: COLORS.gold }]}
                maxFontSizeMultiplier={1.2}
              >
                {formatCountryShort(country)} ▾
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                const dateLabel = `${activeWeekday} · ${MONTH_NAMES[activeDate.month - 1]} ${activeDate.day}, ${activeDate.year} AD`;
                const link = buildDeepLinkUrl(activeDate.year, activeDate.month, activeDate.day, country.code);
                const rows: VisualCardRow[] = [
                  { label: 'MOON PHASE', value: `${activeMoon.phaseName} · ${Math.round(activeMoon.illumination * 100)}% Illuminated`, highlightColor: COLORS.gold },
                  { label: 'LOCATION & ERA', value: `${formatCountryLabel(country)} · ${getCountryEra(country, activeDate.year)}` },
                  { label: 'DAY COUNT (JDN)', value: `JDN ${Math.floor(activeJDE)}` },
                ];
                if (culturalInfo) {
                  rows.splice(1, 0, { label: culturalInfo.calendarName.toUpperCase(), value: culturalInfo.fullLabel, highlightColor: COLORS.chronicle });
                }
                shareVisualCard(
                  dialCaptureRef,
                  {
                    badge: `MILLENNIA SKY · ${formatCountryShort(country)}`,
                    title: dateLabel,
                    subtitle: `${activeMoon.phaseName} (${Math.round(activeMoon.illumination * 100)}%) · ${formatCountryShort(country)}`,
                    accentColor: nearEclipse ? COLORS.solar : COLORS.gold,
                    rows,
                    footerNote: link ? `Open this exact sky: ${link}` : '1 AD – 2500 AD Celestial Astrolabe & Almanac',
                    fileName: `millennia-sky-${activeDate.year}-${activeDate.month}-${activeDate.day}`,
                    fallbackText: `${dateLabel}\nMoon: ${activeMoon.phaseName} (${Math.round(activeMoon.illumination * 100)}%)\n${culturalInfo ? `${culturalInfo.fullLabel}\n` : ''}${link ? `Open this sky: ${link}` : ''}`,
                  },
                  handleShareMoment,
                  showToast
                );
              }}
              hitSlop={HIT_SLOP}
              style={styles.miniPill}
              accessibilityLabel="Share this sky poster"
            >
              <Text style={[styles.miniPillText, { color: COLORS.gold }]} maxFontSizeMultiplier={1.2}>
                ⬆{!isCompact ? ' Share' : ''}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => openModal('settings')}
              hitSlop={HIT_SLOP}
              style={styles.miniPill}
              accessibilityLabel="Display and instrument settings"
            >
              <Text style={styles.miniPillText} maxFontSizeMultiplier={1.2}>
                ⚙{!isCompact ? ' Settings' : ''}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* SINGLE 1-LINE DISCOVERY STRIP ABOVE DIAL (hidden in Watch Mode) */}
      {!watchMode && (
        <View style={styles.lensWrapper}>
          {activeClue && detectiveProx ? (
            <View style={styles.detectiveBar}>
              <Text
                style={[
                  styles.radarBadge,
                  {
                    color:
                      detectiveProx.status === 'LOCKED!'
                        ? COLORS.success
                        : detectiveProx.status === 'SCORCHING'
                          ? COLORS.solar
                          : detectiveProx.status === 'WARM'
                            ? COLORS.gold
                            : COLORS.season,
                  },
                ]}
                maxFontSizeMultiplier={1.15}
              >
                {detectiveProx.status}
              </Text>
              <Text style={styles.tickerText} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                {activeClue.title} · {detectiveProx.directionHint}
              </Text>
              <TouchableOpacity
                onPress={() => showToast(`💡 Hint: ${activeClue.hint}`)}
                hitSlop={HIT_SLOP}
                style={styles.hintBtn}
              >
                <Text style={styles.hintBtnText}>Hint</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setActiveClue(null)}
                hitSlop={HIT_SLOP}
                style={styles.hintBtn}
              >
                <Text style={styles.hintBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
          ) : topCuriosity ? (
            <TouchableOpacity
              onPress={() => animateTo(year, topCuriosity.targetDayOfYear, topCuriosity.event)}
              hitSlop={HIT_SLOP}
              style={styles.tickerPill}
            >
              <Text style={styles.tickerBadge} maxFontSizeMultiplier={1.15}>{topCuriosity.badge}</Text>
              <Text style={styles.tickerText} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                {topCuriosity.text}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}

      {/* MAIN ROTATING ASTROLABE DIAL */}
      <View ref={dialCaptureRef} collapsable={false} style={styles.dialContainer}>
        {!interacted && !watchMode && (
          <View style={styles.whisperBadge} pointerEvents="none">
            <Text style={styles.whisperText}>
              {Platform.OS === 'web'
                ? 'DRAG OR SCROLL DIAL · TAP ANY SHAPE TO INSPECT'
                : 'DRAG DIAL TO SPIN · TAP ANY SHAPE TO INSPECT'}
            </Text>
          </View>
        )}
        <AstrolabeDial
          dialSize={dialSize}
          isCompact={isCompact}
          yearData={yearData}
          dayFraction={safeDayFraction}
          activeJDE={activeJDE}
          activeDate={activeDate}
          activeWeekday={activeWeekday}
          activeMoon={activeMoon}
          culturalInfo={culturalInfo}
          country={country}
          countryOnlyChronicles={countryOnlyChronicles}
          onlyVisibleEclipses={onlyVisibleEclipses}
          nearEclipse={nearEclipse}
          filters={filters}
          lens={lens}
          hemisphere={hemisphere}
          liveClock={liveClock}
          isLiveToday={isLiveToday}
          watchMode={watchMode}
          showPlanets={showPlanets}
          personalMilestones={personalMilestones}
          onDragStart={handleDragStart}
          onDragAngleDelta={handleDragAngleDelta}
          onDragEnd={handleDragEnd}
          onSelectEvent={handleSelectEventOnDial}
          onDimmedNodeTap={() => showToast('Switch lens to Cosmos + History to inspect sky nodes')}
        />
      </View>

      {/* FLOATING EVENT INSPECTOR CARD (clears measured bottom dock automatically) */}
      {selectedEvent && selectedDateTime && (
        <View
          ref={eventCardCaptureRef}
          collapsable={false}
          style={[
            styles.eventCard,
            {
              bottom: bottomDockHeight + insets.bottom + 8,
              maxHeight: Math.max(220, height - bottomDockHeight - insets.top - insets.bottom - 72),
            },
          ]}
        >
          <View style={styles.eventCardHeader}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={styles.eventMetaRow}>
                <Text
                  style={[
                    styles.eventCatTag,
                    {
                      color:
                        selectedEvent.category === 'solar'
                          ? COLORS.solar
                          : selectedEvent.category === 'lunar'
                            ? COLORS.crimson
                            : selectedEvent.category === 'season'
                              ? COLORS.season
                              : selectedEvent.category === 'history'
                                ? COLORS.chronicle
                                : COLORS.gold,
                    },
                  ]}
                >
                  {selectedEvent.subType === 'planet'
                    ? 'PLANET'
                    : selectedEvent.subType === 'personal'
                      ? 'PERSONAL MILESTONE'
                      : selectedEvent.category.toUpperCase()}
                </Text>
                <Text style={styles.eventTimeText}>{selectedDateTime.timeStr}</Text>
              </View>
              <Text
                style={styles.eventTitle}
                numberOfLines={2}
                adjustsFontSizeToFit
                minimumFontScale={0.82}
              >
                {getDisplayTitle(selectedEvent, hemisphere)}
              </Text>
              <Text style={styles.eventDateText}>{selectedDateTime.dateStr}</Text>
            </View>
            <View style={styles.eventActions}>
              <TouchableOpacity
                onPress={() => {
                  const evTitle = getDisplayTitle(selectedEvent, hemisphere);
                  const link = buildDeepLinkUrl(
                    selectedEvent.date.year,
                    selectedEvent.date.month,
                    selectedEvent.date.day,
                    country.code
                  );
                  const fallbackText = `Date: ${selectedDateTime.dateStr} (${selectedDateTime.timeStr})\n${
                    selectedVisibility ? `Visibility: ${selectedVisibility.label}\n` : ''
                  }JDN: ${Math.floor(selectedEvent.jdUT)}\n"${selectedEvent.desc}"${link ? `\nOpen this sky: ${link}` : ''}`;

                  const accent =
                    selectedEvent.category === 'solar'
                      ? COLORS.solar
                      : selectedEvent.category === 'lunar'
                        ? COLORS.crimson
                        : selectedEvent.category === 'season'
                          ? COLORS.season
                          : selectedEvent.category === 'history'
                            ? COLORS.chronicle
                            : COLORS.gold;

                  const rows: VisualCardRow[] = [
                    { label: 'DATE & TIME', value: `${selectedDateTime.dateStr} · ${selectedDateTime.timeStr}`, highlightColor: COLORS.gold },
                  ];
                  if (selectedVisibility && country.code !== 'GLOBAL') {
                    rows.push({
                      label: `VISIBILITY (${country.name.toUpperCase()})`,
                      value: `${selectedVisibility.label} — ${selectedVisibility.detail}`,
                      highlightColor: selectedVisibility.visible ? COLORS.success : COLORS.muted,
                    });
                  }
                  if (selectedEvent.durationStr) {
                    rows.push({
                      label: 'ECLIPSE METRICS',
                      value: `${selectedEvent.durationStr}${selectedEvent.magnitude ? ` · Mag ${selectedEvent.magnitude.toFixed(3)}` : ''}`,
                      highlightColor: accent,
                    });
                  }
                  rows.push({ label: 'JULIAN DAY', value: `JDN ${Math.floor(selectedEvent.jdUT)}` });

                  shareVisualCard(
                    eventCardCaptureRef,
                    {
                      badge: `${selectedEvent.category.toUpperCase()} · ${formatCountryShort(country)}`,
                      title: evTitle,
                      subtitle: `${selectedDateTime.dateStr} · ${selectedDateTime.timeStr}`,
                      accentColor: accent,
                      rows,
                      footerNote: selectedEvent.desc,
                      fileName: `millennia-event-${selectedEvent.date.year}-${selectedEvent.date.month}-${selectedEvent.date.day}`,
                      fallbackText,
                    },
                    handleShareMoment,
                    showToast
                  );
                }}
                hitSlop={HIT_SLOP}
                style={styles.shareBtn}
              >
                <Text style={styles.shareBtnText}>Share</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setSelectedEvent(null)}
                hitSlop={HIT_SLOP}
                style={styles.closeIconBtn}
              >
                <Text style={styles.closeIconText}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 2 }}>
          {selectedVisibility && country.code !== 'GLOBAL' && (
            <View
              style={[
                styles.visibilityBanner,
                {
                  borderColor: selectedVisibility.visible
                    ? 'rgba(52, 211, 153, 0.45)'
                    : 'rgba(148, 163, 184, 0.25)',
                },
              ]}
            >
              <Text
                style={[
                  styles.visibilityLabel,
                  { color: selectedVisibility.visible ? COLORS.success : COLORS.muted },
                ]}
              >
                {formatCountryLabel(country)} · {selectedVisibility.label}
              </Text>
              <Text style={styles.visibilityDetail}>{selectedVisibility.detail}</Text>
            </View>
          )}

          {selectedEvent.durationStr && (
            <Text style={[styles.visibilityLabel, { color: COLORS.gold, marginTop: 6 }]}>
              ✦ {selectedEvent.durationStr}
              {selectedEvent.magnitude ? ` · Mag ${selectedEvent.magnitude.toFixed(3)}` : ''}
            </Text>
          )}

          {(selectedEvent.category === 'solar' || selectedEvent.category === 'lunar') && (
            <EclipseDiagram
              event={selectedEvent}
              country={country}
              countdown={formatEclipseCountdown(selectedEvent.jdUT, nowMs)}
            />
          )}

          <Text style={styles.eventDesc}>{selectedEvent.desc}</Text>

          {(selectedEvent.category === 'solar' || selectedEvent.category === 'lunar') && (
            <View style={styles.sarosRow}>
              <TouchableOpacity
                onPress={() => handleSarosHop(selectedEvent, -1)}
                hitSlop={HIT_SLOP}
                style={styles.sarosBtn}
              >
                <Text style={styles.sarosBtnText}>← Same Eclipse (-18y)</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleSarosHop(selectedEvent, 1)}
                hitSlop={HIT_SLOP}
                style={styles.sarosBtn}
              >
                <Text style={styles.sarosBtnText}>Same Eclipse (+18y) →</Text>
              </TouchableOpacity>
            </View>
          )}
          </ScrollView>
        </View>
      )}

      {/* BOTTOM DOCK: DIAL LEGEND + TIME-TRAVEL BAR + 4-TAB NAVIGATION */}
      {watchMode ? (
        <View style={styles.watchFooter}>
          <TouchableOpacity onPress={toggleWatchMode} hitSlop={HIT_SLOP} style={styles.watchExitPill}>
            <Text style={styles.watchExitText} maxFontSizeMultiplier={1.2}>
              ⌚ {formatCountryShort(country)} · {liveClock.formatted} · Exit Watch Mode ✕
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View
          onLayout={(e) => {
            const h = Math.round(e.nativeEvent.layout.height);
            if (h > 0 && Math.abs(h - bottomDockHeight) > 4) setBottomDockHeight(h);
          }}
        >
          <DialLegend
            filters={filters}
            isCompact={isCompact}
            onToggleFilter={(cat) => setFilters((f) => ({ ...f, [cat]: !f[cat] }))}
          />

          {/* COMPACT TIME-TRAVEL HUD */}
          <View style={styles.bottomHud}>
            <View style={styles.bottomRow}>
              <View style={styles.eclipseBtns}>
                <TouchableOpacity onPress={() => jumpToEclipse(-1)} hitSlop={HIT_SLOP} style={styles.hudPill}>
                  <Text style={styles.hudPillText} maxFontSizeMultiplier={1.15}>
                    {isCompact ? '🌘 Prev' : '← Eclipse'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => jumpToEclipse(1)} hitSlop={HIT_SLOP} style={styles.hudPill}>
                  <Text style={styles.hudPillText} maxFontSizeMultiplier={1.15}>
                    {isCompact ? 'Next 🌘' : 'Eclipse →'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={cycleWarpSpeed}
                  hitSlop={HIT_SLOP}
                  style={[
                    styles.hudPill,
                    warpSpeed > 0 && { borderColor: COLORS.solar, backgroundColor: 'rgba(255,107,53,0.18)' },
                  ]}
                >
                  <Text
                    style={[styles.hudPillText, warpSpeed > 0 && { color: COLORS.solar, fontWeight: '700' }]}
                    maxFontSizeMultiplier={1.15}
                  >
                    {warpSpeed > 0 ? `⏸ ${warpSpeed}×` : '▶ Warp'}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.yearBox}>
                {!isCompact && <Text style={styles.yearBoxLabel}>YEAR</Text>}
                <TextInput
                  value={yearInputText}
                  onChangeText={setYearInputText}
                  onSubmitEditing={commitYearInput}
                  onBlur={commitYearInput}
                  returnKeyType="done"
                  keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'number-pad'}
                  maxLength={4}
                  style={[
                    styles.yearInput,
                    Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null,
                  ]}
                />
                <Text style={styles.yearBoxLabel}>AD</Text>
              </View>

              <View style={styles.eraRow}>
                <TouchableOpacity
                  onPress={jumpToToday}
                  hitSlop={HIT_SLOP}
                  style={[styles.eraPill, { borderColor: COLORS.borderGold }]}
                >
                  <Text
                    style={[styles.eraPillText, { color: COLORS.gold, fontWeight: '700' }]}
                    maxFontSizeMultiplier={1.15}
                  >
                    Today
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.scrubberRow}>
              <Text style={styles.scrubberLabel}>1 AD</Text>
              <YearScrubber year={year} onChange={handleScrubYear} />
              <Text style={styles.scrubberLabel}>2500 AD</Text>
            </View>
          </View>

          {/* 5-TAB BOTTOM NAVIGATION BAR */}
          <View style={styles.tabBar}>
            <TouchableOpacity
              onPress={() => {
                closeModal();
                setSelectedEvent(null);
              }}
              style={[styles.tabItem, activeModal === null && styles.tabItemActive]}
            >
              <Text style={[styles.tabIcon, activeModal === null && styles.tabTextActive]}>✦</Text>
              <Text
                style={[styles.tabLabel, activeModal === null && styles.tabTextActive]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                maxFontSizeMultiplier={1.15}
              >
                Explore
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => openModal('almanac')}
              style={[styles.tabItem, activeModal === 'almanac' && styles.tabItemActive]}
            >
              <Text style={[styles.tabIcon, activeModal === 'almanac' && styles.tabTextActive]}>
                📖
              </Text>
              <Text
                style={[styles.tabLabel, activeModal === 'almanac' && styles.tabTextActive]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                maxFontSizeMultiplier={1.15}
              >
                {almanacTabLabel}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => openModal('discover')}
              style={[styles.tabItem, activeModal === 'discover' && styles.tabItemActive]}
            >
              <Text style={[styles.tabIcon, activeModal === 'discover' && styles.tabTextActive]}>⚡</Text>
              <Text
                style={[styles.tabLabel, activeModal === 'discover' && styles.tabTextActive]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                maxFontSizeMultiplier={1.15}
              >
                Discover
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => openModal('birth')}
              style={[styles.tabItem, activeModal === 'birth' && styles.tabItemActive]}
            >
              <Text style={[styles.tabIcon, activeModal === 'birth' && styles.tabTextActive]}>☽</Text>
              <Text
                style={[styles.tabLabel, activeModal === 'birth' && styles.tabTextActive]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                maxFontSizeMultiplier={1.15}
              >
                {isCompact ? 'Birth' : 'Birth & Match'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => openModal('drawer')}
              style={[styles.tabItem, activeModal === 'drawer' && styles.tabItemActive]}
            >
              <Text style={[styles.tabIcon, activeModal === 'drawer' && styles.tabTextActive]}>☰</Text>
              <Text
                style={[styles.tabLabel, activeModal === 'drawer' && styles.tabTextActive]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                maxFontSizeMultiplier={1.15}
              >
                {isCompact ? 'Events' : `Events (${visibleEvents.length})`}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
      </KeyboardAvoidingView>

      {/* TOAST BANNER */}
      {toastMsg && (
        <View style={[styles.toast, { top: Math.max(14, insets.top + 10) }]} pointerEvents="none">
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      )}

      {/* MODALS (MUTUALLY EXCLUSIVE) */}
      <CountryPickerModal
        visible={activeModal === 'country'}
        selectedCode={countryCode}
        onSelect={handleSelectCountry}
        onClose={closeModal}
      />

      <EventsDrawerModal
        visible={activeModal === 'drawer'}
        year={year}
        historical={historical}
        useUTC={useUTC}
        hemisphere={hemisphere}
        country={country}
        filters={filters}
        onlyVisibleEclipses={onlyVisibleEclipses}
        countryOnlyChronicles={countryOnlyChronicles}
        events={visibleEvents}
        onToggleFilter={(cat) => setFilters((f) => ({ ...f, [cat]: !f[cat] }))}
        onToggleVisibleEclipses={() => setOnlyVisibleEclipses((v) => !v)}
        onToggleCountryChronicles={() => setCountryOnlyChronicles((v) => !v)}
        onSelectEvent={(ev) => animateTo(year, ev.dayOfYear, ev)}
        onClose={closeModal}
      />

      <DiscoverModal
        visible={activeModal === 'discover'}
        year={year}
        country={country}
        activeClueId={activeClue?.id ?? null}
        solvedIds={solvedClueIds}
        dailyShareText={dailyShareText}
        onSurpriseMe={handleSurpriseMe}
        onJumpNextEclipse={(onlyVis) => jumpToEclipse(1, true, onlyVis)}
        onJumpReformYear={jumpToReformYear}
        onSelectPortal={(pYear, pMonth, pDay, pTitle) => {
          if (lens === 'sky') setLens('both');
          const yData = AstronomyEngine.getYearData(pYear, historical, country.code);
          const ev = yData.events.find((e) => e.category === 'history' && e.title === pTitle) || null;
          const df = ev
            ? ev.dayOfYear
            : Math.max(
                0,
                AstronomyEngine.dateToJDE(pYear, pMonth, pDay, 12, historical, country.gregorianAdoption) - yData.startJDE
              );
          animateTo(pYear, df, ev);
        }}
        onSelectClue={(clue, isDaily) => {
          setActiveClue(clue);
          huntStartMsRef.current = Date.now();
          huntTrailRef.current = [];
          huntIsDailyRef.current = Boolean(isDaily);
          showToast(`🔎 ${clue.clue}`);
        }}
        onShareDaily={(text) => handleShareMoment('DAILY COSMIC RIDDLE', text)}
        onClearClue={() => {
          setActiveClue(null);
          showToast('Exited Cosmic Detective hunt');
        }}
        onSelectCountry={handleSelectCountry}
        onClose={closeModal}
      />

      <SettingsModal
        visible={activeModal === 'settings'}
        historical={historical}
        hemisphere={hemisphere}
        useUTC={useUTC}
        lens={lens}
        showPlanets={showPlanets}
        skyAlertsEnabled={skyAlertsEnabled}
        notificationPrefs={notificationPrefs}
        country={country}
        soundEnabled={soundEnabled}
        hapticsEnabled={hapticsEnabled}
        onSetHistorical={setHistorical}
        onSetHemisphere={setHemisphere}
        onSetUseUTC={setUseUTC}
        onSetLens={setLens}
        onTogglePlanets={() => {
          setShowPlanets((v) => {
            const next = !v;
            showToast(next ? '🪐 Live Planet Orbits ON' : '🪐 Planet Orbits hidden');
            return next;
          });
        }}
        onOpenNotifications={() => openModal('notifications')}
        onToggleSound={() => {
          setSoundEnabled((v) => {
            const next = !v;
            if (next) SoundEngine.playTick(true);
            showToast(next ? '🔊 Horology soundscape ON' : '🔇 Sound muted');
            return next;
          });
        }}
        onToggleHaptics={() => {
          setHapticsEnabled((v) => {
            const next = !v;
            if (next) triggerHaptic('medium', true);
            showToast(next ? '◎ Haptics enabled' : '○ Haptics muted');
            return next;
          });
        }}
        onEnterWatchMode={toggleWatchMode}
        onOpenQA={() => {
          setQaResults(runEndToEndTests());
          openModal('qa');
        }}
        onResetDefaults={async () => {
          await clearPersistedState();
          await cancelAllSkyAlerts();
          const detected = detectInitialCountryCode();
          const c = getCountryByCode(detected);
          setCountryCode(c.code);
          countryCodeRef.current = c.code;
          setHemisphere(c.hemisphere);
          setUseUTC(c.code === 'GLOBAL');
          setHistorical(true);
          histRef.current = true;
          setLens('both');
          setAlmanacSystem('auto');
          setAlmanacLang('en');
          const cCities = COUNTRY_CITIES[c.code];
          setSelectedCityId(cCities && cCities.length > 0 ? cCities[0].id : null);
          setShowPlanets(true);
          setSkyAlertsEnabled(false);
          setNotificationPrefs(DEFAULT_NOTIFICATION_PREFS);
          setSoundEnabled(Platform.OS !== 'web');
          setHapticsEnabled(true);
          setOnlyVisibleEclipses(false);
          setCountryOnlyChronicles(false);
          setSolvedClueIds([]);
          setActiveClue(null);
          setLastBirthDate('1995-06-15');
          setLastBirthTime('12:00');
          setDailyShareText(null);
          setPersonalMilestones([]);
          setFilters({ moon: true, solar: true, lunar: true, season: true, history: true });
          jumpToToday();
          showToast('↺ All preferences & saved data reset to defaults');
        }}
        isPro={isPro}
        onOpenPaywall={() => openModal('paywall')}
        onReplayOnboarding={() => openModal('onboarding')}
        onOpenFaq={() => openModal('faq')}
        onClose={closeModal}
      />

      <BirthSkyModal
        visible={activeModal === 'birth'}
        historical={historical}
        hemisphere={hemisphere}
        activeCountry={country}
        almanacLang={almanacLang}
        initialBirthDate={lastBirthDate}
        initialBirthTime={lastBirthTime}
        personalMilestones={personalMilestones}
        onBirthDateChange={setLastBirthDate}
        onBirthTimeChange={setLastBirthTime}
        onChangeLang={setAlmanacLang}
        onAddMilestone={(m) => setPersonalMilestones((prev) => [m, ...prev])}
        onDeleteMilestone={(id) => {
          setPersonalMilestones((prev) => prev.filter((item) => item.id !== id));
          showToast('Removed milestone from timeline');
        }}
        onSpinToDate={(y, df, bCode) => {
          if (bCode !== countryCode) {
            handleSelectCountry(getCountryByCode(bCode));
          }
          animateTo(y, df, null);
        }}
        onSpinToTwin={(tYear, tMonth, tDay, tTitle) => {
          if (lens === 'sky') setLens('both');
          const yData = AstronomyEngine.getYearData(tYear, historical, country.code);
          const ev = yData.events.find((e) => e.category === 'history' && e.title === tTitle) || null;
          const df = ev
            ? ev.dayOfYear
            : Math.max(
                0,
                AstronomyEngine.dateToJDE(tYear, tMonth, tDay, 12, historical, country.gregorianAdoption) - yData.startJDE
              );
          animateTo(tYear, df, ev);
        }}
        onShare={handleShareMoment}
        onShowToast={showToast}
        isPro={isPro}
        onOpenPaywall={() => openModal('paywall')}
        onClose={closeModal}
      />

      <AlmanacModal
        visible={activeModal === 'almanac'}
        jdUT={activeJDE}
        activeDate={activeDate}
        activeWeekday={activeWeekday}
        country={country}
        useUTC={useUTC}
        almanacSystem={almanacSystem}
        almanacLang={almanacLang}
        selectedCityId={selectedCityId}
        onOpenCountryPicker={() => openModal('country')}
        onChangeSystem={(sys) => {
          setAlmanacSystem(sys);
          const nextActiveSys = resolveAlmanacSystem(sys, country);
          const nextLangs = getLanguagesForCountry(country.code, nextActiveSys);
          if (!nextLangs.some((l) => l.code === almanacLang)) {
            setAlmanacLang('en');
          }
          const labels: Record<AlmanacSystem, string> = {
            auto: `Auto (${country.code === 'GLOBAL' ? 'Global' : country.name})`,
            indian: 'Indian Vedic Panchang',
            western: 'Western Tropical',
            chinese: 'Chinese Lunisolar',
            islamic: 'Islamic Hijri',
            japanese: 'Japanese Era',
            hebrew: 'Hebrew Lunisolar',
            thai: 'Thai Buddhist Era',
            none: 'Western Tropical',
          };
          showToast(sys === 'auto' ? `Tradition synced to ${country.code === 'GLOBAL' ? 'Global' : country.name}` : `Tradition: ${labels[sys]}`);
        }}
        onChangeLang={(code) => setAlmanacLang(code)}
        onChangeCity={(cityId) => setSelectedCityId(cityId)}
        onStepDay={(delta) => advanceDays(delta)}
        onJumpToday={jumpToToday}
        onShare={handleShareMoment}
        onShowToast={showToast}
        isPro={isPro}
        onOpenPaywall={() => openModal('paywall')}
        onClose={closeModal}
      />

      <NotificationsModal
        visible={activeModal === 'notifications'}
        enabled={skyAlertsEnabled}
        prefs={notificationPrefs}
        country={country}
        city={activeCity}
        almanacSystem={almanacSystem}
        almanacLang={almanacLang}
        personalMilestones={personalMilestones}
        historical={historical}
        onToggleEnabled={async () => {
          if (skyAlertsEnabled) {
            setSkyAlertsEnabled(false);
            await cancelAllSkyAlerts();
            showToast('🔕 Offline notifications turned off');
            return;
          }
          if (!isPro) {
            openModal('paywall');
            return;
          }
          const res = await scheduleSmartSkyAlerts(
            country,
            personalMilestones,
            historical,
            notificationPrefs,
            almanacSystem,
            almanacLang,
            activeCity
          );
          if (!res.granted) {
            showToast('Enable notifications in iOS Settings to receive alerts');
            return;
          }
          setSkyAlertsEnabled(true);
          showToast(`🔔 ${res.count} offline alerts scheduled!`);
        }}
        onUpdatePrefs={(next) => setNotificationPrefs(next)}
        onSaveAndSchedule={async () => {
          if (skyAlertsEnabled) {
            const res = await scheduleSmartSkyAlerts(
              country,
              personalMilestones,
              historical,
              notificationPrefs,
              almanacSystem,
              almanacLang,
              activeCity
            );
            showToast(
              res.granted
                ? `🔔 Saved & scheduled ${res.count} offline alerts!`
                : 'Enable notifications in iOS Settings'
            );
          } else {
            showToast('✓ Notification preferences saved');
          }
          closeModal();
        }}
        onBackToSettings={() => openModal('settings')}
        onClose={closeModal}
      />

      <PaywallModal
        visible={activeModal === 'paywall'}
        isPro={isPro}
        onUnlockedPro={() => setIsPro(true)}
        onShowToast={showToast}
        onClose={closeModal}
      />

      <OnboardingModal
        visible={activeModal === 'onboarding'}
        country={country}
        almanacSystem={almanacSystem}
        almanacLang={almanacLang}
        initialBirthDate={lastBirthDate}
        onSelectCountry={handleSelectCountry}
        onChangeSystem={(sys) => {
          setAlmanacSystem(sys);
          const nextActiveSys = resolveAlmanacSystem(sys, country);
          const nextLangs = getLanguagesForCountry(country.code, nextActiveSys);
          if (!nextLangs.some((l) => l.code === almanacLang)) {
            setAlmanacLang('en');
          }
        }}
        onChangeLang={(code) => setAlmanacLang(code)}
        onSaveBirthDate={(dateStr) => setLastBirthDate(dateStr)}
        onComplete={() => {
          setOnboardingCompleted(true);
          closeModal();
        }}
      />

      <FaqModal
        visible={activeModal === 'faq'}
        onBackToSettings={() => openModal('settings')}
        onClose={closeModal}
      />

      <QaModal visible={activeModal === 'qa'} results={qaResults} onClose={closeModal} />
    </SafeAreaView>
  );
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch() {
    // Error caught cleanly; user can reload in 1 tap
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.crashFallback}>
          <Text style={styles.crashTitle}>MILLENNIA</Text>
          <Text style={styles.crashSub}>Something unexpected happened while rendering the sky.</Text>
          <TouchableOpacity
            onPress={() => this.setState({ hasError: false })}
            style={styles.crashBtn}
          >
            <Text style={styles.crashBtnText}>Reload Sky</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <SafeAreaProvider>
        <MillenniaApp />
      </SafeAreaProvider>
    </AppErrorBoundary>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
  },
  crashFallback: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  crashTitle: {
    color: COLORS.gold,
    fontFamily: SERIF_FONT,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 3,
  },
  crashSub: {
    color: COLORS.silver,
    fontSize: 13,
    textAlign: 'center',
    maxWidth: 280,
  },
  crashBtn: {
    marginTop: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.gold,
    backgroundColor: 'rgba(232, 197, 123, 0.16)',
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  crashBtnText: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: '700',
  },
  keyboardWrap: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'android' ? 8 : 6,
    paddingBottom: 2,
    zIndex: 20,
    gap: 8,
  },
  topRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandCol: {
    gap: 6,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  goldDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.gold,
  },
  brandTitle: {
    color: '#FFFFFF',
    fontFamily: SERIF_FONT,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 3.5,
  },
  julianBadge: {
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderColor: 'rgba(251, 191, 36, 0.45)',
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  julianBadgeText: {
    color: '#FCD34D',
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: '600',
  },
  clarityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: COLORS.glass,
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 99,
    padding: 2,
  },
  segBtn: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
  },
  segBtnActive: {
    backgroundColor: 'rgba(232, 197, 123, 0.22)',
  },
  segText: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '500',
  },
  segTextActive: {
    color: COLORS.gold,
    fontWeight: '700',
  },
  miniPill: {
    backgroundColor: COLORS.glass,
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  miniPillActive: {
    borderColor: COLORS.borderGold,
    backgroundColor: 'rgba(232, 197, 123, 0.16)',
  },
  miniPillText: {
    color: COLORS.silver,
    fontFamily: MONO_FONT,
    fontSize: 10,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 5,
  },
  actionPill: {
    backgroundColor: COLORS.glass,
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  actionText: {
    color: COLORS.silver,
    fontSize: 11,
    fontWeight: '600',
  },
  lensWrapper: {
    alignItems: 'center',
    marginTop: 5,
    paddingHorizontal: 10,
    gap: 6,
    zIndex: 20,
  },
  tickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    maxWidth: 680,
  },
  tickerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(232, 197, 123, 0.10)',
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: 420,
  },
  tickerBadge: {
    color: COLORS.gold,
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: '700',
  },
  tickerText: {
    color: COLORS.silver,
    fontSize: 10,
    flexShrink: 1,
  },
  worldPill: {
    backgroundColor: COLORS.glass,
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  worldPillText: {
    color: COLORS.chronicle,
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: '600',
  },
  detectiveBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 107, 53, 0.14)',
    borderColor: 'rgba(255, 107, 53, 0.5)',
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 5,
    maxWidth: 640,
  },
  radarBadge: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: '700',
  },
  hintBtn: {
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderRadius: 99,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  hintBtnText: {
    color: COLORS.gold,
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: '700',
  },
  watchFooter: {
    alignItems: 'center',
    paddingBottom: 14,
  },
  watchExitPill: {
    backgroundColor: COLORS.glass,
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  watchExitText: {
    color: COLORS.gold,
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  tabBar: {
    flexDirection: 'row',
    alignSelf: 'center',
    width: '94%',
    maxWidth: 700,
    backgroundColor: COLORS.glass,
    borderColor: COLORS.borderHairline,
    borderTopColor: 'rgba(232, 197, 123, 0.16)',
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 4,
    paddingHorizontal: 4,
    marginBottom: Platform.OS === 'ios' ? 4 : 8,
    justifyContent: 'space-around',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    borderRadius: 12,
    gap: 2,
  },
  tabItemActive: {
    backgroundColor: 'rgba(232, 197, 123, 0.14)',
  },
  tabIcon: {
    color: COLORS.muted,
    fontSize: 13,
  },
  tabLabel: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: '600',
  },
  tabTextActive: {
    color: COLORS.gold,
  },
  sarosRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 10,
  },
  sarosBtn: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: 'rgba(232, 197, 123, 0.10)',
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  sarosBtnText: {
    color: COLORS.gold,
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: '600',
  },
  lensPill: {
    flexDirection: 'row',
    backgroundColor: COLORS.glass,
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 99,
    padding: 3,
  },
  lensBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 99,
  },
  lensBtnActive: {
    backgroundColor: 'rgba(232, 197, 123, 0.22)',
  },
  lensText: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '500',
  },
  lensTextActive: {
    color: COLORS.gold,
    fontWeight: '700',
  },
  dialContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whisperBadge: {
    position: 'absolute',
    top: 6,
    backgroundColor: 'rgba(4, 6, 13, 0.78)',
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 4,
    zIndex: 10,
  },
  whisperText: {
    color: COLORS.gold,
    fontFamily: MONO_FONT,
    fontSize: 10,
    letterSpacing: 1.5,
  },
  eventCard: {
    position: 'absolute',
    alignSelf: 'center',
    width: '92%',
    maxWidth: 440,
    backgroundColor: COLORS.glass,
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    zIndex: 30,
    elevation: 12,
  },
  eventCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  eventMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  eventCatTag: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: '700',
  },
  eventTimeText: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  eventTitle: {
    color: '#FFFFFF',
    fontFamily: SERIF_FONT,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
  },
  eventDateText: {
    color: COLORS.silver,
    fontFamily: MONO_FONT,
    fontSize: 11,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  visibilityBanner: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  visibilityLabel: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: '700',
  },
  visibilityDetail: {
    color: COLORS.silver,
    fontSize: 11,
    marginTop: 2,
  },
  eventDesc: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 8,
  },
  eventActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  shareBtn: {
    backgroundColor: 'rgba(232, 197, 123, 0.18)',
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  shareBtnText: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: '700',
  },
  closeIconBtn: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  closeIconText: {
    color: COLORS.silver,
    fontSize: 12,
    fontWeight: '700',
  },
  bottomHud: {
    alignSelf: 'center',
    width: '94%',
    maxWidth: 700,
    backgroundColor: COLORS.glass,
    borderColor: 'rgba(232, 197, 123, 0.22)',
    borderTopColor: COLORS.borderGoldTop,
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: Platform.OS === 'ios' ? 5 : 10,
    gap: 7,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  eclipseBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  hudPill: {
    backgroundColor: COLORS.glassLight,
    borderColor: COLORS.borderHairline,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  hudPillText: {
    color: COLORS.silver,
    fontSize: 11,
    fontWeight: '500',
  },
  yearBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 3,
    gap: 5,
  },
  yearBoxLabel: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 10,
  },
  yearInput: {
    color: COLORS.gold,
    fontFamily: MONO_FONT,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    minWidth: 44,
    textAlign: 'center',
    padding: 0,
  },
  eraRow: {
    flexDirection: 'row',
    gap: 5,
  },
  eraPill: {
    backgroundColor: COLORS.glassLight,
    borderColor: COLORS.borderHairline,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  eraPillText: {
    color: COLORS.silver,
    fontFamily: MONO_FONT,
    fontSize: 10,
  },
  scrubberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  scrubberLabel: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 10,
  },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: COLORS.glass,
    borderColor: COLORS.gold,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 16,
    paddingVertical: 8,
    zIndex: 50,
    elevation: 16,
  },
  toastText: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: '600',
  },
});
