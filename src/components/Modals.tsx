import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { exportBirthHoroscopePdf } from '../engine/pdfExport';
import {
  DEFAULT_LIFETIME_PRICE,
  fetchLifetimeOffering,
  LifetimeOfferInfo,
  purchaseLifetime,
  restoreLifetimePurchases,
} from '../engine/purchases';
import {
  CelestialEvent,
  COLORS,
  CountryProfile,
  CulturalDateInfo,
  EventCategory,
  Hemisphere,
  LensMode,
  MONO_FONT,
  MONTH_NAMES,
  PersonalMilestone,
  SERIF_FONT,
  TestResult,
} from '../theme';
import {
  COUNTRIES,
  formatCountryLabel,
  formatCountryShort,
  getCountryByCode,
  getCountryEra,
} from '../data/countries';
import { CURATED_CHRONICLES } from '../data/chronicles';
import Svg, { Circle, Path } from 'react-native-svg';
import AstronomyEngine, { buildMoonLitPath, formatEventDateTime, getDisplayTitle, getZonedDateTimeParts, supportsIanaTimeZone } from '../engine/astronomy';
import { getCulturalDateInfo } from '../engine/culturalCalendars';
import {
  computeLifetimeSky,
  DETECTIVE_CLUES,
  DetectiveClue,
  getWorldSnapshot,
  LifetimeSkySummary,
} from '../engine/curiosity';
import {
  computeCosmicWrapped,
  computeMoonMatch,
  CosmicWrapped,
  downloadBirthPosterWeb,
  getDailyRiddle,
  MoonMatchResult,
} from '../engine/viral';
import { shareVisualCard } from '../engine/visualShare';
import { AlmanacSystem, computeDailyAlmanac, computeNextMajorTransits, DailyAlmanacReport, NO_DST_ZONES, resolveAlmanacSystem } from '../engine/almanac';
import {
  collectUpcomingSkyAlerts,
  NotificationPrefs,
  ReminderTiming,
} from '../engine/notifications';
import { ALL_LANGUAGES, CityLocation, getAlmanacStrings, getLanguagesForCountry } from '../data/almanacLocales';
import {
  computeRashiTransitImpacts,
  getLocalizedNakshatra,
  getLocalizedPada,
  getLocalizedRashi,
  getLocalizedTransitsHeader,
  getLocalizedTransitTitle,
} from '../data/panchangTerms';
import { KundliChart } from './KundliChart';

const HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };

/**
 * Shared modal wrapper with:
 * - Dedicated backdrop Pressable behind the card (tap outside closes without stealing ScrollView gestures)
 * - KeyboardAvoidingView so mobile keyboards never obscure inputs or results
 */
function ModalShell({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modalBackdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close dialog"
        />
        <View style={styles.modalCard}>{children}</View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ----------------------------------------------------------------------------
// 1. COUNTRY PICKER MODAL
// ----------------------------------------------------------------------------
export const CountryPickerModal = React.memo(
  ({
    visible,
    selectedCode,
    onSelect,
    onClose,
  }: {
    visible: boolean;
    selectedCode: string;
    onSelect: (country: CountryProfile) => void;
    onClose: () => void;
  }) => {
    const [query, setQuery] = useState('');
    useEffect(() => {
      if (!visible) setQuery('');
    }, [visible]);

    const filtered = useMemo(() => {
      const q = query.trim().toLowerCase();
      if (!q) return COUNTRIES;
      return COUNTRIES.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.region.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q)
      );
    }, [query]);

    return (
      <ModalShell visible={visible} onClose={onClose}>
        <View style={styles.modalHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.modalTitle}>🌍 COUNTRY &amp; SKY REGION</Text>
            <Text style={styles.modalSub}>
              Sets your timezone, sunrise, local eclipses &amp; default almanac
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} hitSlop={HIT_SLOP} style={styles.closeIconBtn}>
            <Text style={styles.closeIconText}>← Dial</Text>
          </TouchableOpacity>
        </View>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search country or region..."
          placeholderTextColor={COLORS.muted}
          returnKeyType="search"
          style={styles.searchInput}
        />
        <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
          {filtered.length === 0 ? (
            <Text style={styles.emptyText}>No matching country found.</Text>
          ) : (
            filtered.map((c) => {
              const active = c.code === selectedCode;
              return (
                <TouchableOpacity
                  key={c.code}
                  onPress={() => {
                    onSelect(c);
                    onClose();
                  }}
                  style={[styles.listRow, active && styles.listRowActive]}
                >
                  <Text style={styles.flagText}>{c.flag}</Text>
                  <View style={{ flex: 1 }}>
                    <View style={styles.rowTitleLine}>
                      <Text style={[styles.listTitle, active && { color: COLORS.gold }]}>{c.name}</Text>
                      <Text style={styles.regionTag}>{c.tzLabel}</Text>
                    </View>
                    <Text style={styles.listSub}>
                      {c.code === 'GLOBAL'
                        ? 'Default 1582 Gregorian · Worldwide Eclipses'
                        : `Gregorian: ${c.gregorianAdoption.year} · ${c.hemisphere === 'north' ? 'N. Hem' : 'S. Hem'}${
                            c.culturalCalendar !== 'none' ? ` · ${c.culturalCalendar.toUpperCase()} cal` : ''
                          }`}
                    </Text>
                  </View>
                  {active && <Text style={{ color: COLORS.gold, fontWeight: '700' }}>✓</Text>}
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      </ModalShell>
    );
  }
);

// ----------------------------------------------------------------------------
// 2. YEAR EVENTS DRAWER MODAL
// ----------------------------------------------------------------------------
export const EventsDrawerModal = React.memo(
  ({
    visible,
    year,
    historical,
    useUTC,
    hemisphere,
    country,
    filters,
    onlyVisibleEclipses,
    countryOnlyChronicles,
    events,
    onToggleFilter,
    onToggleVisibleEclipses,
    onToggleCountryChronicles,
    onSelectEvent,
    onClose,
  }: {
    visible: boolean;
    year: number;
    historical: boolean;
    useUTC: boolean;
    hemisphere: Hemisphere;
    country: CountryProfile;
    filters: Record<EventCategory, boolean>;
    onlyVisibleEclipses: boolean;
    countryOnlyChronicles: boolean;
    events: CelestialEvent[];
    onToggleFilter: (cat: EventCategory) => void;
    onToggleVisibleEclipses: () => void;
    onToggleCountryChronicles: () => void;
    onSelectEvent: (ev: CelestialEvent) => void;
    onClose: () => void;
  }) => (
    <ModalShell visible={visible} onClose={onClose}>
      <View style={styles.modalHeader}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.modalTitle}>
            YEAR {year} AD · {formatCountryShort(country)}
          </Text>
          <Text style={styles.modalSub}>Tap any event to align the dial</Text>
        </View>
        <TouchableOpacity onPress={onClose} hitSlop={HIT_SLOP} style={styles.closeIconBtn}>
          <Text style={styles.closeIconText}>← Dial</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.filterRow}>
        {(['moon', 'solar', 'lunar', 'season', 'history'] as EventCategory[]).map((cat) => (
          <TouchableOpacity
            key={cat}
            onPress={() => onToggleFilter(cat)}
            hitSlop={HIT_SLOP}
            style={[styles.filterPill, filters[cat] && styles.filterPillActive]}
          >
            <Text style={[styles.filterText, filters[cat] && { color: COLORS.gold }]}>
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {country.code !== 'GLOBAL' && (
        <View style={styles.countryFilterRow}>
          <TouchableOpacity
            onPress={onToggleVisibleEclipses}
            hitSlop={HIT_SLOP}
            style={[styles.filterPill, onlyVisibleEclipses && styles.filterPillActive]}
          >
            <Text style={[styles.filterText, onlyVisibleEclipses && { color: COLORS.success }]}>
              {onlyVisibleEclipses ? '✓ ' : ''}Visible Eclipses Only
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onToggleCountryChronicles}
            hitSlop={HIT_SLOP}
            style={[styles.filterPill, countryOnlyChronicles && styles.filterPillActive]}
          >
            <Text style={[styles.filterText, countryOnlyChronicles && { color: COLORS.chronicle }]}>
              {countryOnlyChronicles ? '✓ ' : ''}
              {country.name} History Only
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
        {events.length === 0 ? (
          <Text style={styles.emptyText}>No matching events in {year} AD. Try Time Portals or relax filters!</Text>
        ) : (
          events.map((ev, idx) => {
            const { dateStr, timeStr } = formatEventDateTime(ev, historical, useUTC, country);
            const vis =
              (ev.category === 'solar' || ev.category === 'lunar') && country.code !== 'GLOBAL'
                ? AstronomyEngine.computeEclipseVisibility(ev, country)
                : null;
            return (
              <TouchableOpacity
                key={idx}
                onPress={() => {
                  onClose();
                  onSelectEvent(ev);
                }}
                style={styles.listRow}
              >
                <View
                  style={[
                    styles.listDot,
                    {
                      backgroundColor:
                        ev.category === 'solar'
                          ? COLORS.solar
                          : ev.category === 'lunar'
                            ? COLORS.crimson
                            : ev.category === 'season'
                              ? COLORS.season
                              : ev.category === 'history'
                                ? COLORS.chronicle
                                : COLORS.silver,
                    },
                  ]}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.listTitle}>{getDisplayTitle(ev, hemisphere)}</Text>
                  <Text style={styles.listSub}>
                    {dateStr}
                    {ev.category === 'history' ? '' : ` · ${timeStr}`}
                  </Text>
                  {vis && (
                    <Text
                      style={[
                        styles.visTag,
                        { color: vis.visible ? COLORS.success : COLORS.muted },
                      ]}
                    >
                      {vis.visible ? '● ' : '○ '}
                      {vis.label}
                    </Text>
                  )}
                </View>
                <Text style={{ color: COLORS.gold }}>→</Text>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </ModalShell>
  )
);

// ----------------------------------------------------------------------------
// 3. MY BIRTH SKY & MOON MATCH MODAL
// ----------------------------------------------------------------------------
export const BirthSkyModal = React.memo(
  ({
    visible,
    historical,
    hemisphere,
    activeCountry,
    almanacLang,
    initialBirthDate,
    initialBirthTime,
    personalMilestones,
    onBirthDateChange,
    onBirthTimeChange,
    onChangeLang,
    onAddMilestone,
    onDeleteMilestone,
    onSpinToDate,
    onSpinToTwin,
    onShare,
    onShowToast,
    isPro,
    onOpenPaywall,
    onClose,
  }: {
    visible: boolean;
    historical: boolean;
    hemisphere: Hemisphere;
    activeCountry: CountryProfile;
    almanacLang: string;
    initialBirthDate?: string;
    initialBirthTime?: string;
    personalMilestones: PersonalMilestone[];
    onBirthDateChange?: (dateStr: string) => void;
    onBirthTimeChange?: (timeStr: string) => void;
    onChangeLang: (code: string) => void;
    onAddMilestone: (m: PersonalMilestone) => void;
    onDeleteMilestone: (id: string) => void;
    onSpinToDate: (y: number, df: number, countryCode: string) => void;
    onSpinToTwin: (y: number, m: number, d: number, title: string) => void;
    onShare: (title: string, body: string) => void;
    onShowToast: (msg: string) => void;
    isPro: boolean;
    onOpenPaywall: () => void;
    onClose: () => void;
  }) => {
    const [tab, setTab] = useState<'birth' | 'match' | 'timeline'>('birth');
    const [birthInput, setBirthInput] = useState(initialBirthDate || '1995-06-15');
    const [birthTimeInput, setBirthTimeInput] = useState(initialBirthTime || '12:00');
    const [birthCountryCode, setBirthCountryCode] = useState(activeCountry.code);
    const [birthCountryOpen, setBirthCountryOpen] = useState(false);
    const [birthCountryQuery, setBirthCountryQuery] = useState('');
    const [birthLangOpen, setBirthLangOpen] = useState(false);
    const [errorText, setErrorText] = useState<string | null>(null);
    const posterCardRef = useRef<React.ComponentRef<typeof View>>(null);
    const matchCardRef = useRef<React.ComponentRef<typeof View>>(null);

    // Personal Timeline form state
    const [msTitle, setMsTitle] = useState('');
    const [msDate, setMsDate] = useState('2026-06-15');
    const [msRecurring, setMsRecurring] = useState(true);
    const [msError, setMsError] = useState<string | null>(null);
    const [result, setResult] = useState<{
      y: number;
      m: number;
      d: number;
      timeDisplay: string;
      tzLabel: string;
      df: number;
      weekday: string;
      country: CountryProfile;
      era: string;
      cultural: CulturalDateInfo | null;
      moon: { phase: number; illumination: number; phaseName: string };
      nearestGlobal: CelestialEvent | null;
      nearestLocal: CelestialEvent | null;
      lifetime: LifetimeSkySummary;
      wrapped: CosmicWrapped;
      almanac: DailyAlmanacReport;
    } | null>(null);

    // Moon Match (Two-Sky Compatibility) State
    const [matchInput1, setMatchInput1] = useState('1995-06-15');
    const [matchInput2, setMatchInput2] = useState('1996-11-28');
    const [matchError, setMatchError] = useState<string | null>(null);
    const [matchResult, setMatchResult] = useState<MoonMatchResult | null>(null);

    useEffect(() => {
      if (initialBirthDate) setBirthInput(initialBirthDate);
    }, [initialBirthDate]);

    useEffect(() => {
      if (initialBirthTime) setBirthTimeInput(initialBirthTime);
    }, [initialBirthTime]);

    useEffect(() => {
      if (visible) {
        setBirthCountryCode(activeCountry.code);
        setBirthCountryOpen(false);
        setBirthLangOpen(false);
        setResult((prev) => (prev && prev.country.code !== activeCountry.code ? null : prev));
        setErrorText(null);
        setMatchError(null);
      }
    }, [visible, activeCountry.code]);

    const birthCountry = getCountryByCode(birthCountryCode);
    // Offer ALL 26 languages in Birth Sky (prioritizing country languages + all Indian languages so diaspora users born in US/UK/AU can view in Tamil/Hindi/Telugu/etc.)
    const birthLangs = useMemo(() => {
      const priority = getLanguagesForCountry(birthCountry.code, 'indian');
      const seen = new Set(priority.map((l) => l.code));
      const rest = Object.values(ALL_LANGUAGES).filter((l) => !seen.has(l.code));
      return [...priority, ...rest];
    }, [birthCountry]);
    const effectiveBirthLang = useMemo(
      () => (ALL_LANGUAGES[almanacLang] ? almanacLang : 'en'),
      [almanacLang]
    );
    const activeBirthLangLabel = (ALL_LANGUAGES[effectiveBirthLang] || ALL_LANGUAGES.en).nativeLabel;
    const birthLangStrings = useMemo(() => getAlmanacStrings(effectiveBirthLang), [effectiveBirthLang]);

    const RASHI_EN_SHORT = [
      'Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya',
      'Tula', 'Vrishchika', 'Dhanu', 'Makara', 'Kumbha', 'Meena',
    ];

    // Personalized upcoming Sani, Guru & Rahu-Ketu Peyarchi from TODAY for the user's Birth Moon Rashi
    const personalPeyarchi = useMemo(() => {
      if (!result) return [];
      const nowJD = Date.now() / 86400000 + 2440587.5;
      const transits = computeNextMajorTransits(nowJD, result.country, false, 'sidereal');
      return transits.map((tr) => {
        const imp = computeRashiTransitImpacts(tr.id, tr.toSignIdx, effectiveBirthLang)[result.almanac.moonRashiIdx];
        return {
          ...tr,
          impact: imp,
          fromLabel: getLocalizedRashi(effectiveBirthLang, tr.fromSignIdx, RASHI_EN_SHORT[tr.fromSignIdx]),
          toLabel: getLocalizedRashi(effectiveBirthLang, tr.toSignIdx, RASHI_EN_SHORT[tr.toSignIdx]),
          title: getLocalizedTransitTitle(effectiveBirthLang, tr.id, 'sidereal'),
        };
      });
    }, [result, effectiveBirthLang]);

    const handleCalc = (overrideCountryCode?: string) => {
      Keyboard.dismiss();
      setErrorText(null);
      const targetCountry = getCountryByCode(overrideCountryCode || birthCountryCode);
      const match = birthInput.trim().match(/^(\d{1,4})-(\d{1,2})-(\d{1,2})$/);
      if (!match) {
        setErrorText('Use YYYY-MM-DD format (e.g. 1995-06-15)');
        onShowToast('Invalid date format');
        return;
      }
      const y = parseInt(match[1], 10);
      const m = parseInt(match[2], 10);
      const d = parseInt(match[3], 10);

      const check = AstronomyEngine.validateDateInput(y, m, d, historical, targetCountry.gregorianAdoption);
      if (!check.valid) {
        setErrorText(check.error || 'Invalid date');
        return;
      }

      // Parse optional Birth Time (supports 24h "21:00" or 12h "9:00 PM"; defaults to 12:00)
      let localH = 12;
      let localM = 0;
      const rawTime = birthTimeInput.trim();
      if (rawTime.length > 0) {
        const tm = rawTime.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
        if (!tm) {
          setErrorText('Use HH:MM time (e.g. 21:00 or 9:00 PM)');
          onShowToast('Invalid time format');
          return;
        }
        let hh = parseInt(tm[1], 10);
        const mm = parseInt(tm[2], 10);
        const ap = tm[3]?.toUpperCase();
        if (ap) {
          if (hh < 1 || hh > 12 || mm > 59) {
            setErrorText('Invalid 12-hour time (use 1:00–12:59 AM/PM)');
            return;
          }
          if (ap === 'PM' && hh < 12) hh += 12;
          if (ap === 'AM' && hh === 12) hh = 0;
        } else if (hh > 23 || mm > 59) {
          setErrorText('Invalid 24-hour time (use 00:00–23:59)');
          return;
        }
        localH = hh;
        localM = mm;
      }

      // Convert Birth Country local time to exact UTC Julian Day (DST-aware for 1900-2100, deterministic for NO_DST_ZONES)
      const localHourFrac = localH + localM / 60;
      const naiveJD = AstronomyEngine.dateToJDE(y, m, d, localHourFrac, historical, targetCountry.gregorianAdoption);
      let offsetMins = targetCountry.code === 'GLOBAL' ? 0 : targetCountry.utcOffsetMinutes;
      let resolvedTzLabel = targetCountry.code === 'GLOBAL' ? 'UTC' : targetCountry.tzLabel;
      if (
        targetCountry.code !== 'GLOBAL' &&
        !NO_DST_ZONES.has(targetCountry.ianaTimeZone) &&
        y >= 1900 &&
        y <= 2100 &&
        supportsIanaTimeZone()
      ) {
        const approxUtcMs = (naiveJD - offsetMins / 1440 - 2440587.5) * 86400000;
        const z = getZonedDateTimeParts(approxUtcMs, targetCountry.ianaTimeZone);
        if (z) {
          const tzAsUtc = Date.UTC(z.year, z.month - 1, z.day, z.hour24, z.minute);
          offsetMins = Math.round((tzAsUtc - approxUtcMs) / 900000) * 15;
          if (z.tzName && z.tzName.length <= 6) resolvedTzLabel = z.tzName;
        }
      }

      const yData = AstronomyEngine.getYearData(y, historical, targetCountry.code);
      const bJDE = naiveJD - offsetMins / 1440;
      const weekday = AstronomyEngine.getDayOfWeek(naiveJD, false);
      const moon = AstronomyEngine.getMoonState(bJDE);
      const df = Math.max(0, Math.min(yData.daysInYear - 0.05, bJDE - yData.startJDE));
      const h12 = localH % 12 || 12;
      const ampm = localH >= 12 ? 'PM' : 'AM';
      const timeDisplay = `${String(h12).padStart(2, '0')}:${String(localM).padStart(2, '0')} ${ampm} ${resolvedTzLabel}`;
      const nearestGlobal = AstronomyEngine.findNearestEclipse(bJDE, y, historical, targetCountry, false);
      const nearestLocal =
        targetCountry.code !== 'GLOBAL'
          ? AstronomyEngine.findNearestEclipse(bJDE, y, historical, targetCountry, true)
          : null;
      const cultural = getCulturalDateInfo(
        targetCountry.culturalCalendar,
        { year: y, month: m, day: d, hour: localH, minute: localM },
        bJDE,
        moon.phase
      );
      const era = getCountryEra(targetCountry, y);
      const lifetime = computeLifetimeSky(y, m, d, moon.phase, historical, targetCountry);
      const wrapped = computeCosmicWrapped(y, m, d, bJDE, historical);
      const almanac = computeDailyAlmanac(bJDE, targetCountry, false, 'indian');
      onBirthDateChange?.(birthInput.trim());
      onBirthTimeChange?.(rawTime || '12:00');

      setResult({
        y,
        m,
        d,
        timeDisplay,
        tzLabel: resolvedTzLabel,
        df,
        weekday,
        country: targetCountry,
        era,
        cultural,
        moon,
        nearestGlobal,
        nearestLocal,
        lifetime,
        wrapped,
        almanac,
      });
    };

    const handleCalcMatch = () => {
      Keyboard.dismiss();
      setMatchError(null);
      const p1 = matchInput1.trim().match(/^(\d{1,4})-(\d{1,2})-(\d{1,2})$/);
      const p2 = matchInput2.trim().match(/^(\d{1,4})-(\d{1,2})-(\d{1,2})$/);
      if (!p1 || !p2) {
        setMatchError('Enter both dates in YYYY-MM-DD format');
        return;
      }
      const [y1, m1, d1] = [parseInt(p1[1], 10), parseInt(p1[2], 10), parseInt(p1[3], 10)];
      const [y2, m2, d2] = [parseInt(p2[1], 10), parseInt(p2[2], 10), parseInt(p2[3], 10)];
      const v1 = AstronomyEngine.validateDateInput(y1, m1, d1, historical);
      const v2 = AstronomyEngine.validateDateInput(y2, m2, d2, historical);
      if (!v1.valid) {
        setMatchError(`Person 1: ${v1.error}`);
        return;
      }
      if (!v2.valid) {
        setMatchError(`Person 2: ${v2.error}`);
        return;
      }
      setMatchResult(computeMoonMatch(y1, m1, d1, y2, m2, d2, historical));
    };

    const handleDownloadPoster = async () => {
      if (!result) return;
      if (Platform.OS === 'web') {
        const ok = await downloadBirthPosterWeb({
          weekday: result.weekday,
          year: result.y,
          month: result.m,
          day: result.d,
          country: result.country,
          era: result.era,
          culturalLabel: result.cultural?.fullLabel,
          phase: result.moon.phase,
          phaseName: result.moon.phaseName,
          illuminationPct: Math.round(result.moon.illumination * 100),
          hemisphere,
          halleyText: result.lifetime.halleyText,
          skyTwinText: `${result.lifetime.skyTwin.title} (${result.lifetime.skyTwin.year} AD)`,
          wrapped: result.wrapped,
        });
        showToast(ok ? '⬇ Saved 9:16 Cosmic Poster PNG!' : 'Could not export poster');
        return;
      }

      // Native iOS & Android PNG image capture + Share Sheet via react-native-view-shot & expo-sharing
      try {
        if (posterCardRef.current && (await Sharing.isAvailableAsync())) {
          const uri = await captureRef(posterCardRef, {
            format: 'png',
            quality: 1,
          });
          await Sharing.shareAsync(uri, {
            mimeType: 'image/png',
            dialogTitle: 'Share Your Millennia Birth Sky Poster',
          });
          return;
        }
      } catch {
        // Fallback to native text share below
      }
      onShare(
        `MY BIRTH SKY (${result.weekday}, ${MONTH_NAMES[result.m - 1]} ${result.d}, ${result.y} AD)`,
        `Birth Moon: ${result.moon.phaseName} (${Math.round(result.moon.illumination * 100)}%)\nTraveled ${result.wrapped.sunDistanceBillionKm} around the Sun · ${result.wrapped.fullMoonsLived.toLocaleString()} Full Moons\nAge on Mars: ${result.wrapped.marsAge} · Mercury: ${result.wrapped.mercuryAge}\n${result.lifetime.halleyText}`
      );
    };

    const showToast = onShowToast;

    const handleExportBirthPdf = () => {
      if (!result) return;
      if (!isPro) {
        onOpenPaywall();
        return;
      }
      exportBirthHoroscopePdf({
        dateLabel: `${result.weekday} · ${MONTH_NAMES[result.m - 1]} ${result.d}, ${result.y} AD · ${result.timeDisplay}`,
        countryLabel: formatCountryLabel(result.country),
        era: result.era,
        culturalLabel: result.cultural?.fullLabel,
        moonPhaseLabel: `${result.moon.phaseName} · ${Math.round(result.moon.illumination * 100)}%`,
        tzLabel: result.tzLabel,
        langCode: effectiveBirthLang,
        strings: birthLangStrings,
        almanac: result.almanac,
        personalPeyarchi,
        onShowToast,
      });
    };

    const handleCreateMilestone = () => {
      Keyboard.dismiss();
      setMsError(null);
      const cleanTitle = msTitle.trim();
      if (!cleanTitle) {
        setMsError('Enter a milestone name (e.g. Mom’s Birthday)');
        return;
      }
      const m = msDate.trim().match(/^(\d{1,4})-(\d{1,2})-(\d{1,2})$/);
      if (!m) {
        setMsError('Use YYYY-MM-DD format');
        return;
      }
      const [y, mo, d] = [parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10)];
      const check = AstronomyEngine.validateDateInput(y, mo, d, historical, activeCountry.gregorianAdoption);
      if (!check.valid) {
        setMsError(check.error || 'Invalid date');
        return;
      }
      onAddMilestone({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: cleanTitle,
        year: y,
        month: mo,
        day: d,
        recurring: msRecurring,
      });
      setMsTitle('');
      showToast(`✨ Pinned "${cleanTitle}" to your astrolabe!`);
    };

    return (
      <ModalShell visible={visible} onClose={onClose}>
        <View style={styles.modalHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.modalTitle}>
              {tab === 'birth'
                ? '☽ MY BIRTH SKY'
                : tab === 'match'
                  ? '☽+☽ MOON SOULMATE MATCH'
                  : '✨ MY PERSONAL TIMELINE'}
            </Text>
            <Text style={styles.modalSub}>
              {tab === 'birth'
                ? 'Birth Moon, Cosmic Wrapped, Planetary Ages & Poster'
                : tab === 'match'
                  ? 'Do your two birth Moons interlock to form a Full Moon?'
                  : 'Pin family birthdays, anniversaries & future capsules onto the dial'}
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} hitSlop={HIT_SLOP} style={styles.closeIconBtn}>
            <Text style={styles.closeIconText}>← Dial</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.countryFilterRow}>
          <TouchableOpacity
            onPress={() => setTab('birth')}
            hitSlop={HIT_SLOP}
            style={[styles.filterPill, tab === 'birth' && styles.filterPillActive]}
          >
            <Text style={[styles.filterText, tab === 'birth' && { color: COLORS.gold }]}>
              ☽ Birth Sky
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setTab('match')}
            hitSlop={HIT_SLOP}
            style={[styles.filterPill, tab === 'match' && styles.filterPillActive]}
          >
            <Text style={[styles.filterText, tab === 'match' && { color: COLORS.gold }]}>
              ☽+☽ Match
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setTab('timeline')}
            hitSlop={HIT_SLOP}
            style={[styles.filterPill, tab === 'timeline' && styles.filterPillActive]}
          >
            <Text style={[styles.filterText, tab === 'timeline' && { color: COLORS.success }]}>
              ✨ My Timeline ({personalMilestones.length})
            </Text>
          </TouchableOpacity>
        </View>

        {tab === 'birth' ? (
          <>
            <Text style={[styles.matchLabel, { marginTop: 8 }]}>
              {`BIRTH DATE & TIME (${birthCountry.code === 'GLOBAL' ? 'UTC' : birthCountry.tzLabel} · 24-hr or AM/PM · optional)`}
            </Text>
            <View style={styles.birthInputRow}>
              <TextInput
                value={birthInput}
                onChangeText={setBirthInput}
                onSubmitEditing={() => handleCalc()}
                returnKeyType="done"
                placeholder="YYYY-MM-DD"
                placeholderTextColor={COLORS.muted}
                style={styles.birthInput}
              />
              <TextInput
                value={birthTimeInput}
                onChangeText={setBirthTimeInput}
                onSubmitEditing={() => handleCalc()}
                returnKeyType="done"
                placeholder="HH:MM"
                placeholderTextColor={COLORS.muted}
                style={styles.birthTimeInput}
              />
              <TouchableOpacity onPress={() => handleCalc()} style={styles.revealBtn}>
                <Text style={styles.revealBtnText}>Reveal</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.birthCountryRow}>
              <TouchableOpacity
                onPress={() => {
                  setBirthLangOpen(false);
                  setBirthCountryOpen((v) => !v);
                }}
                hitSlop={HIT_SLOP}
                style={[styles.countryChip, styles.filterPillActive, { marginRight: 0 }]}
              >
                <Text style={[styles.filterText, { color: COLORS.gold }]} numberOfLines={1}>
                  {`Country: ${formatCountryShort(birthCountry)} ${birthCountryOpen ? '▴' : '▾'}`}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setBirthCountryOpen(false);
                  setBirthLangOpen((v) => !v);
                }}
                hitSlop={HIT_SLOP}
                style={[styles.countryChip, styles.filterPillActive, { marginRight: 0 }]}
              >
                <Text
                  style={[
                    styles.filterText,
                    ALL_LANGUAGES[effectiveBirthLang]?.isNonLatin && { lineHeight: 16 },
                    { color: COLORS.gold },
                  ]}
                  numberOfLines={1}
                >
                  {`Language: ${activeBirthLangLabel} ${birthLangOpen ? '▴' : '▾'}`}
                </Text>
              </TouchableOpacity>
            </View>

            {birthCountryOpen && (
              <View style={{ marginBottom: 8 }}>
                <TextInput
                  value={birthCountryQuery}
                  onChangeText={setBirthCountryQuery}
                  placeholder="Search 38 countries (e.g. India, UK, USA)..."
                  placeholderTextColor={COLORS.muted}
                  style={[styles.searchInput, { marginBottom: 6, paddingVertical: 6 }]}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  style={styles.countryStrip}
                >
                  {COUNTRIES.filter((c) => {
                    const q = birthCountryQuery.trim().toLowerCase();
                    if (!q) return true;
                    return c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q);
                  }).map((c) => {
                    const sel = c.code === birthCountryCode;
                    return (
                      <TouchableOpacity
                        key={c.code}
                        onPress={() => {
                          setBirthCountryCode(c.code);
                          setBirthCountryOpen(false);
                          setBirthCountryQuery('');
                          if (result) handleCalc(c.code);
                        }}
                        style={[styles.countryChip, sel && styles.filterPillActive]}
                      >
                        <Text style={[styles.filterText, sel && { color: COLORS.gold }]}>
                          {formatCountryShort(c)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {birthLangOpen && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                style={styles.countryStrip}
              >
                {birthLangs.map((lang) => {
                  const sel = lang.code === effectiveBirthLang;
                  return (
                    <TouchableOpacity
                      key={lang.code}
                      onPress={() => {
                        onChangeLang(lang.code);
                        setBirthLangOpen(false);
                      }}
                      style={[styles.countryChip, sel && styles.filterPillActive]}
                    >
                      <Text
                        style={[
                          styles.filterText,
                          lang.isNonLatin && { lineHeight: 16 },
                          sel && { color: COLORS.gold },
                        ]}
                      >
                        {lang.nativeLabel}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {errorText && <Text style={styles.errorText}>{errorText}</Text>}

            {result && (
              <ScrollView style={styles.birthScroll} keyboardShouldPersistTaps="handled">
                <View ref={posterCardRef} collapsable={false} style={styles.birthPreviewCard}>
                  <Text style={styles.birthDateLabel}>
                    {`${result.weekday} · ${MONTH_NAMES[result.m - 1]} ${result.d}, ${result.y} AD · ${result.timeDisplay}`}
                  </Text>
                  <Text style={styles.birthCountryLine}>
                    {`${formatCountryLabel(result.country)} · ${result.era}`}
                  </Text>
                  {result.cultural && (
                    <Text style={styles.birthCulturalLine}>{result.cultural.fullLabel}</Text>
                  )}
                  <Text style={styles.birthMoonTitle}>
                    {`${result.moon.phaseName} · ${Math.round(result.moon.illumination * 100)}%`}
                  </Text>
                  <Text style={[styles.birthCulturalLine, { color: COLORS.gold }]}>
                    {`${birthLangStrings.chandraRashi}: ${getLocalizedRashi(effectiveBirthLang, result.almanac.moonRashiIdx, result.almanac.moonRashi.split(' ')[0])}  ·  ${birthLangStrings.nakshatra}: ${getLocalizedNakshatra(effectiveBirthLang, result.almanac.nakshatraIdx, result.almanac.nakshatraName)} · ${getLocalizedPada(effectiveBirthLang)} ${result.almanac.nakshatraPada} (${birthLangStrings.endsAt} ${result.almanac.nakshatraEndStr} ${result.tzLabel})`}
                  </Text>

                  {/* COSMIC WRAPPED & PLANETARY AGES */}
                  <View style={styles.lifetimeBox}>
                    <Text style={[styles.lifetimeItem, { color: COLORS.gold, fontWeight: '700' }]}>
                      ✦ YOUR COSMIC WRAPPED
                    </Text>
                    <Text style={styles.lifetimeItem}>
                      {`☀ Orbit Distance: ${result.wrapped.sunDistanceBillionKm} around the Sun`}
                    </Text>
                    <Text style={styles.lifetimeItem}>
                      {`🌕 Full Moons Lived: ${result.wrapped.fullMoonsLived.toLocaleString()}${
                        result.wrapped.nextFullMoonBirthdayYear
                          ? ` · Next Full Moon B-day: ${result.wrapped.nextFullMoonBirthdayYear}`
                          : ''
                      }`}
                    </Text>
                    <Text style={styles.lifetimeItem}>
                      {`🪐 Planetary Ages: Mercury ${result.wrapped.mercuryAge} · Venus ${result.wrapped.venusAge} · Mars ${result.wrapped.marsAge} · Jupiter ${result.wrapped.jupiterAge}`}
                    </Text>
                    <Text style={styles.lifetimeItem}>☄ {result.lifetime.halleyText}</Text>
                    <Text style={styles.lifetimeItem}>
                      {`✦ Sky Twin (same birth Moon): ${result.lifetime.skyTwin.title} (${MONTH_NAMES[result.lifetime.skyTwin.month - 1]} ${result.lifetime.skyTwin.day}, ${result.lifetime.skyTwin.year} AD)`}
                    </Text>
                  </View>

                  {/* GLOWING NORTH / SOUTH INDIAN BIRTH CHART (KUNDLI) */}
                  <KundliChart
                    ephemeris={result.almanac.ephemeris}
                    moonRashiIdx={result.almanac.moonRashiIdx}
                    ayanamsaDegMin={result.almanac.ayanamsaDegMin}
                    langCode={effectiveBirthLang}
                  />

                  {/* PERSONALIZED NEXT SANI / GURU / RAHU-KETU PEYARCHI FOR THIS BIRTH RASHI */}
                  {personalPeyarchi.length > 0 && (
                    <View style={styles.lifetimeBox}>
                      <Text style={[styles.lifetimeItem, { color: COLORS.gold, fontWeight: '700' }]}>
                        {`✦ ${getLocalizedTransitsHeader(effectiveBirthLang, 'sidereal')} · ${getLocalizedRashi(effectiveBirthLang, result.almanac.moonRashiIdx, result.almanac.moonRashi.split(' ')[0])}`}
                      </Text>
                      {personalPeyarchi.map((tr) => {
                        const toneColor =
                          tr.impact.tone === 'good'
                            ? '#34D399'
                            : tr.impact.tone === 'caution'
                              ? '#F87171'
                              : '#CBD5E1';
                        return (
                          <View key={tr.id} style={styles.birthPeyarchiRow}>
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Text style={styles.birthPeyarchiTitle} numberOfLines={1}>
                                {`${tr.symbol} ${tr.title}`}
                              </Text>
                              <Text style={styles.birthPeyarchiSub} numberOfLines={1}>
                                {`${tr.fromLabel} → ${tr.toLabel} · ${tr.dateStr}`}
                              </Text>
                            </View>
                            <View style={{ alignItems: 'flex-end', flexShrink: 1 }}>
                              <Text style={[styles.birthPeyarchiPhase, { color: toneColor }]} numberOfLines={1}>
                                {tr.impact.phaseLabel}
                              </Text>
                              <Text style={styles.birthPeyarchiHouse}>
                                {`House ${tr.impact.house}`}
                              </Text>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  )}

                  <Text style={styles.birthEclipseText}>
                    {result.nearestLocal
                      ? `Nearest Birth Eclipse in ${result.country.name}: ${result.nearestLocal.title} (${
                          formatEventDateTime(result.nearestLocal, historical, false, result.country).dateStr
                        })`
                      : result.nearestGlobal
                        ? `Nearest Birth Eclipse: ${result.nearestGlobal.title} (${
                            formatEventDateTime(result.nearestGlobal, historical, true, result.country).dateStr
                          })`
                        : 'No eclipses found nearby'}
                  </Text>
                </View>

                <View style={[styles.birthActions, { marginTop: 10 }]}>
                  <TouchableOpacity
                    onPress={() => {
                      onClose();
                      onSpinToDate(result.y, result.df, result.country.code);
                    }}
                    style={styles.shareBtn}
                  >
                    <Text style={styles.shareBtnText}>Spin to Birth</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={handleDownloadPoster} style={styles.shareBtn}>
                    <Text style={styles.shareBtnText}>⬇ Save Poster</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={handleExportBirthPdf} style={styles.shareBtn} accessibilityLabel="Export Birth Horoscope PDF">
                    <Text style={styles.shareBtnText}>{isPro ? '📄 Export PDF' : '📄 PDF · Pro'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      onClose();
                      onSpinToTwin(
                        result.lifetime.skyTwin.year,
                        result.lifetime.skyTwin.month,
                        result.lifetime.skyTwin.day,
                        result.lifetime.skyTwin.title
                      );
                    }}
                    style={styles.hudPill}
                  >
                    <Text style={[styles.hudPillText, { color: COLORS.chronicle }]}>Visit Sky Twin</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </>
        ) : tab === 'match' ? (
          <ScrollView style={styles.birthScroll} keyboardShouldPersistTaps="handled">
            <View style={styles.matchInputStack}>
              <View style={styles.matchField}>
                <Text style={styles.matchLabel}>PERSON 1 BIRTHDAY</Text>
                <TextInput
                  value={matchInput1}
                  onChangeText={setMatchInput1}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.muted}
                  style={styles.birthInput}
                />
              </View>
              <View style={styles.matchField}>
                <Text style={styles.matchLabel}>PERSON 2 BIRTHDAY</Text>
                <TextInput
                  value={matchInput2}
                  onChangeText={setMatchInput2}
                  onSubmitEditing={handleCalcMatch}
                  returnKeyType="done"
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.muted}
                  style={styles.birthInput}
                />
              </View>
            </View>
            <TouchableOpacity onPress={handleCalcMatch} style={[styles.revealBtn, { marginTop: 10, paddingVertical: 10, alignItems: 'center' }]}>
              <Text style={styles.revealBtnText}>✨ Compare Birth Moons</Text>
            </TouchableOpacity>

            {matchError && <Text style={styles.errorText}>{matchError}</Text>}

            {matchResult && (
              <View ref={matchCardRef} collapsable={false} style={[styles.birthPreviewCard, { marginTop: 12 }]}>
                <Text style={styles.birthDateLabel}>{matchResult.matchTitle.toUpperCase()}</Text>
                <Text style={styles.matchScoreText}>{matchResult.harmonyPct}% MOON HARMONY</Text>

                <View style={styles.dualMoonRow}>
                  {[
                    { m: matchResult.moon1, d: matchResult.date1, label: 'Person 1' },
                    { m: matchResult.moon2, d: matchResult.date2, label: 'Person 2' },
                  ].map((item, idx) => {
                    const p = buildMoonLitPath(30, 30, 24, item.m.phase, hemisphere);
                    return (
                      <View key={idx} style={styles.moonMatchCol}>
                        <Svg width={60} height={60} viewBox="0 0 60 60">
                          <Circle cx={30} cy={30} r={24} fill="#0B1120" stroke={COLORS.silver} strokeOpacity={0.4} strokeWidth={1.2} />
                          {p && <Path d={p} fill={COLORS.silver} />}
                        </Svg>
                        <Text style={styles.listTitle}>{`${MONTH_NAMES[item.d.m - 1]} ${item.d.d}, ${item.d.y}`}</Text>
                        <Text style={styles.listSub}>
                          {`${item.m.phaseName} · ${Math.round(item.m.illumination * 100)}%`}
                        </Text>
                      </View>
                    );
                  })}
                </View>

                <Text style={styles.birthEclipseText}>{matchResult.matchDesc}</Text>
                <Text style={[styles.listSub, { marginTop: 4 }]}>
                  Born {matchResult.daysApart.toLocaleString()} days apart
                </Text>
              </View>
            )}

            {matchResult && (
              <View style={[styles.birthActions, { marginTop: 10 }]}>
                <TouchableOpacity
                  onPress={() => {
                    const d1 = `${MONTH_NAMES[matchResult.date1.m - 1]} ${matchResult.date1.d}, ${matchResult.date1.y}`;
                    const d2 = `${MONTH_NAMES[matchResult.date2.m - 1]} ${matchResult.date2.d}, ${matchResult.date2.y}`;
                    const title = `☽+☽ MOON SOULMATE MATCH: ${matchResult.harmonyPct}%`;
                    const fallbackText = `${d1} (${matchResult.moon1.phaseName} ${Math.round(matchResult.moon1.illumination * 100)}%) + ${d2} (${matchResult.moon2.phaseName} ${Math.round(matchResult.moon2.illumination * 100)}%)\n"${matchResult.matchDesc}"`;
                    shareVisualCard(
                      matchCardRef,
                      {
                        badge: matchResult.matchTitle,
                        title,
                        subtitle: `Born ${matchResult.daysApart.toLocaleString()} days apart`,
                        accentColor: COLORS.gold,
                        rows: [
                          { label: `PERSON 1 · ${d1}`, value: `${matchResult.moon1.phaseName} · ${Math.round(matchResult.moon1.illumination * 100)}% Lit` },
                          { label: `PERSON 2 · ${d2}`, value: `${matchResult.moon2.phaseName} · ${Math.round(matchResult.moon2.illumination * 100)}% Lit` },
                        ],
                        footerNote: matchResult.matchDesc,
                        fileName: `millennia-moon-match-${matchResult.harmonyPct}pct`,
                        fallbackText,
                      },
                      onShare,
                      showToast
                    );
                  }}
                  style={styles.shareBtn}
                >
                  <Text style={styles.shareBtnText}>Share Match Card</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        ) : (
          <ScrollView style={styles.birthScroll} keyboardShouldPersistTaps="handled">
            <View style={styles.matchInputStack}>
              <View style={styles.matchField}>
                <Text style={styles.matchLabel}>MILESTONE TITLE</Text>
                <TextInput
                  value={msTitle}
                  onChangeText={setMsTitle}
                  placeholder="e.g. Mom's Birthday, Wedding, 2061 Note"
                  placeholderTextColor={COLORS.muted}
                  style={styles.birthInput}
                />
              </View>
              <View style={styles.matchField}>
                <Text style={styles.matchLabel}>DATE (YYYY-MM-DD)</Text>
                <TextInput
                  value={msDate}
                  onChangeText={setMsDate}
                  onSubmitEditing={handleCreateMilestone}
                  returnKeyType="done"
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.muted}
                  style={styles.birthInput}
                />
              </View>
              <View style={styles.settingRow}>
                <TouchableOpacity
                  onPress={() => setMsRecurring((v) => !v)}
                  style={[styles.filterPill, msRecurring && styles.filterPillActive]}
                >
                  <Text style={[styles.filterText, msRecurring && { color: COLORS.success }]}>
                    {msRecurring ? '✓ Repeats Every Year' : 'One-Time Date'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleCreateMilestone} style={styles.shareBtn}>
                  <Text style={styles.shareBtnText}>+ Pin to Dial</Text>
                </TouchableOpacity>
              </View>
            </View>

            {msError && <Text style={styles.errorText}>{msError}</Text>}

            <View style={{ marginTop: 12 }}>
              {personalMilestones.length === 0 ? (
                <Text style={styles.emptyText}>
                  No personal milestones yet. Pin birthdays, anniversaries, or future notes to see them glow in emerald on your astrolabe!
                </Text>
              ) : (
                personalMilestones.map((m) => (
                  <View key={m.id} style={styles.listRow}>
                    <View style={[styles.listDot, { backgroundColor: COLORS.success }]} />
                    <TouchableOpacity
                      style={{ flex: 1 }}
                      onPress={() => {
                        const yData = AstronomyEngine.getYearData(m.year, historical, activeCountry.code);
                        const jd = AstronomyEngine.dateToJDE(m.year, m.month, m.day, 12, historical, activeCountry.gregorianAdoption);
                        const df = Math.max(0, Math.min(yData.daysInYear - 0.05, jd - yData.startJDE));
                        onClose();
                        onSpinToDate(m.year, df, activeCountry.code);
                      }}
                    >
                      <Text style={styles.listTitle}>{m.title}</Text>
                      <Text style={styles.listSub}>
                        {`${MONTH_NAMES[m.month - 1]} ${m.day}, ${m.year} AD${m.recurring ? ' · Repeats Yearly' : ''}`}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => onDeleteMilestone(m.id)}
                      hitSlop={HIT_SLOP}
                      style={styles.closeIconBtn}
                      accessibilityLabel="Delete milestone"
                    >
                      <Text style={styles.closeIconText}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        )}
      </ModalShell>
    );
  }
);

// ----------------------------------------------------------------------------
// 5. END-TO-END QA SUITE MODAL
// ----------------------------------------------------------------------------
export const QaModal = React.memo(
  ({
    visible,
    results,
    onClose,
  }: {
    visible: boolean;
    results: TestResult[];
    onClose: () => void;
  }) => (
    <ModalShell visible={visible} onClose={onClose}>
      <View style={styles.modalHeader}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.modalTitle, { color: COLORS.success }]}>✓ SKY &amp; MATH ACCURACY CHECKS</Text>
          <Text style={styles.modalSub}>
            {results.filter((r) => r.passed).length} / {results.length} Passed · Runtime:{' '}
            {Platform.OS.toUpperCase()}
          </Text>
        </View>
        <TouchableOpacity onPress={onClose} hitSlop={HIT_SLOP} style={styles.closeIconBtn}>
          <Text style={styles.closeIconText}>← Dial</Text>
        </TouchableOpacity>
      </View>
      <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
        {results.map((t) => (
          <View key={t.id} style={styles.listRow}>
            <Text style={[styles.qaBadge, { color: t.passed ? COLORS.success : COLORS.error }]}>
              {t.passed ? 'PASS' : 'FAIL'}
            </Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.listTitle}>
                {t.id} · {t.name}
              </Text>
              <Text style={styles.listSub}>{t.detail}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </ModalShell>
  )
);

// ----------------------------------------------------------------------------
// 5. UNIFIED DISCOVER HUB MODAL (PORTALS + THRILLERS + HUNT + WORLD + SURPRISE)
// ----------------------------------------------------------------------------
export const DiscoverModal = React.memo(
  ({
    visible,
    year,
    country,
    activeClueId,
    solvedIds,
    dailyShareText,
    onSurpriseMe,
    onJumpNextEclipse,
    onJumpReformYear,
    onSelectPortal,
    onSelectClue,
    onShareDaily,
    onClearClue,
    onSelectCountry,
    onClose,
  }: {
    visible: boolean;
    year: number;
    country: CountryProfile;
    activeClueId: string | null;
    solvedIds: string[];
    dailyShareText: string | null;
    onSurpriseMe: () => void;
    onJumpNextEclipse: (onlyVisibleInCountry: boolean) => void;
    onJumpReformYear: () => void;
    onSelectPortal: (year: number, month: number, day: number, title: string) => void;
    onSelectClue: (clue: DetectiveClue, isDaily?: boolean) => void;
    onShareDaily: (text: string) => void;
    onClearClue: () => void;
    onSelectCountry: (country: CountryProfile) => void;
    onClose: () => void;
  }) => {
    const [tab, setTab] = useState<'portals' | 'thrillers' | 'hunt' | 'world'>('portals');
    const daily = useMemo(() => getDailyRiddle(), []);
    const dailySolved = solvedIds.includes(daily.clue.id);
    const worldItems = useMemo(() => getWorldSnapshot(year, country.code), [year, country.code]);

    const portalList = useMemo(() => {
      if (tab === 'thrillers') return CURATED_CHRONICLES.filter((c) => c.thriller);
      if (country.code !== 'GLOBAL') {
        const local = CURATED_CHRONICLES.filter((c) => c.countries.includes(country.code));
        if (local.length > 0) return local;
      }
      return CURATED_CHRONICLES.filter((c) => c.portal);
    }, [tab, country.code]);

    return (
      <ModalShell visible={visible} onClose={onClose}>
        <View style={styles.modalHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.modalTitle, { color: COLORS.chronicle }]}>✦ DISCOVER</Text>
            <Text style={styles.modalSub}>Portals, Cosmic Thrillers, Detective Hunts &amp; World History</Text>
          </View>
          <TouchableOpacity onPress={onClose} hitSlop={HIT_SLOP} style={styles.closeIconBtn}>
            <Text style={styles.closeIconText}>← Dial</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.countryFilterRow}>
          {(
            [
              { id: 'portals', label: '✦ Portals' },
              { id: 'thrillers', label: '⚡ Thrillers' },
              { id: 'hunt', label: `🔎 Hunt (${solvedIds.length}/${DETECTIVE_CLUES.length})` },
              { id: 'world', label: `🌍 ${year} AD` },
            ] as const
          ).map((t) => (
            <TouchableOpacity
              key={t.id}
              onPress={() => setTab(t.id)}
              hitSlop={HIT_SLOP}
              style={[styles.filterPill, tab === t.id && styles.filterPillActive]}
            >
              <Text style={[styles.filterText, tab === t.id && { color: COLORS.gold }]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
          {tab === 'portals' && (
            <>
              <TouchableOpacity
                onPress={() => {
                  onClose();
                  onSurpriseMe();
                }}
                style={[styles.listRow, { borderColor: COLORS.gold, backgroundColor: 'rgba(232,197,123,0.12)' }]}
              >
                <Text style={{ fontSize: 18 }}>✧</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.listTitle, { color: COLORS.gold }]}>Surprise Me (Random Cosmic Jump)</Text>
                  <Text style={styles.listSub}>Spin straight to a wild sky-meets-history moment</Text>
                </View>
                <Text style={{ color: COLORS.gold }}>→</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  onClose();
                  onJumpNextEclipse(country.code !== 'GLOBAL');
                }}
                style={[styles.listRow, { borderColor: 'rgba(255,107,53,0.45)' }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.listTitle, { color: COLORS.solar }]}>
                    {country.code === 'GLOBAL'
                      ? '☀ Next Total Solar Eclipse'
                      : `☀ Next Solar Eclipse Visible in ${formatCountryLabel(country)}`}
                  </Text>
                  <Text style={styles.listSub}>Dynamically warps forward from {year} AD</Text>
                </View>
                <Text style={{ color: COLORS.gold }}>→</Text>
              </TouchableOpacity>

              {country.code !== 'GLOBAL' && (
                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    onJumpReformYear();
                  }}
                  style={[styles.listRow, { borderColor: COLORS.borderGold }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.listTitle, { color: COLORS.gold }]}>
                      {formatCountryShort(country)} Gregorian Reform ({country.gregorianAdoption.year})
                    </Text>
                    <Text style={styles.listSub}>{country.gregorianAdoption.note}</Text>
                  </View>
                  <Text style={{ color: COLORS.gold }}>→</Text>
                </TouchableOpacity>
              )}

              {portalList.map((p, idx) => (
                <TouchableOpacity
                  key={idx}
                  onPress={() => {
                    onClose();
                    onSelectPortal(p.year, p.month, p.day, p.title);
                  }}
                  style={styles.listRow}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.listTitle, { color: COLORS.chronicle }]}>{p.title}</Text>
                    <Text style={styles.listSub}>{`${MONTH_NAMES[p.month - 1]} ${p.day}, ${p.year} AD`}</Text>
                  </View>
                  <Text style={{ color: COLORS.gold }}>→</Text>
                </TouchableOpacity>
              ))}
            </>
          )}

          {tab === 'thrillers' &&
            portalList.map((p, idx) => (
              <TouchableOpacity
                key={idx}
                onPress={() => {
                  onClose();
                  onSelectPortal(p.year, p.month, p.day, p.title);
                }}
                style={[styles.listRow, { borderColor: 'rgba(255,107,53,0.35)' }]}
              >
                <Text style={{ fontSize: 16 }}>⚡</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.listTitle, { color: COLORS.solar }]}>{p.title}</Text>
                  <Text style={styles.listSub}>{`${MONTH_NAMES[p.month - 1]} ${p.day}, ${p.year} AD`}</Text>
                  <Text style={[styles.listSub, { color: COLORS.silver }]}>{p.desc}</Text>
                </View>
                <Text style={{ color: COLORS.gold }}>→</Text>
              </TouchableOpacity>
            ))}

          {tab === 'hunt' && (
            <>
              <TouchableOpacity
                onPress={() => {
                  onSelectClue(daily.clue, true);
                  onClose();
                }}
                style={[styles.listRow, { borderColor: COLORS.gold, backgroundColor: 'rgba(232,197,123,0.12)' }]}
              >
                <Text style={{ fontSize: 18 }}>🌟</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.listTitle, { color: COLORS.gold }]}>
                    DAILY RIDDLE #{daily.dayNumber}: {daily.clue.title} {dailySolved ? '✓' : ''}
                  </Text>
                  <Text style={styles.listSub}>{daily.clue.clue}</Text>
                </View>
                <Text style={{ color: COLORS.gold, fontWeight: '700' }}>Play →</Text>
              </TouchableOpacity>

              {dailyShareText && (
                <TouchableOpacity
                  onPress={() => onShareDaily(dailyShareText)}
                  style={[styles.listRow, { borderColor: 'rgba(52,211,153,0.5)', justifyContent: 'center' }]}
                >
                  <Text style={[styles.listTitle, { color: COLORS.success }]}>
                    📤 Share Daily #{daily.dayNumber} Emoji Score
                  </Text>
                </TouchableOpacity>
              )}

              {DETECTIVE_CLUES.map((clue) => {
                const solved = solvedIds.includes(clue.id);
                const isActive = activeClueId === clue.id;
                return (
                  <TouchableOpacity
                    key={clue.id}
                    onPress={() => {
                      onSelectClue(clue, false);
                      onClose();
                    }}
                    style={[
                      styles.listRow,
                      isActive && styles.listRowActive,
                      solved && { borderColor: 'rgba(52, 211, 153, 0.45)' },
                    ]}
                  >
                    <Text style={{ fontSize: 16 }}>{solved ? '🏆' : isActive ? '🎯' : '🔎'}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.listTitle, solved && { color: COLORS.success }]}>
                        {clue.title} {solved ? '· SOLVED' : ''}
                      </Text>
                      <Text style={styles.listSub}>{clue.clue}</Text>
                    </View>
                    <Text style={{ color: COLORS.gold }}>{isActive ? 'ACTIVE' : 'Hunt →'}</Text>
                  </TouchableOpacity>
                );
              })}

              {activeClueId && (
                <TouchableOpacity
                  onPress={() => {
                    onClearClue();
                    onClose();
                  }}
                  style={[styles.listRow, { justifyContent: 'center', marginTop: 4 }]}
                >
                  <Text style={[styles.listTitle, { color: COLORS.muted }]}>Exit Active Hunt</Text>
                </TouchableOpacity>
              )}
            </>
          )}

          {tab === 'world' &&
            worldItems.map((item) => (
              <TouchableOpacity
                key={item.country.code}
                onPress={() => {
                  onSelectCountry(item.country);
                  onClose();
                }}
                style={[styles.listRow, item.country.code === country.code && styles.listRowActive]}
              >
                <Text style={styles.flagText}>{item.country.flag}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.listTitle}>{item.country.name}</Text>
                  <Text style={[styles.listSub, { color: COLORS.chronicle }]}>{item.era}</Text>
                </View>
                <Text style={{ color: COLORS.gold }}>→</Text>
              </TouchableOpacity>
            ))}
        </ScrollView>
      </ModalShell>
    );
  }
);

// ----------------------------------------------------------------------------
// 9. SETTINGS & DISPLAY CONTROLS MODAL (KEEPS HOME SCREEN ULTRA-CLEAN)
// ----------------------------------------------------------------------------
export const SettingsModal = React.memo(
  ({
    visible,
    historical,
    hemisphere,
    useUTC,
    lens,
    showPlanets,
    skyAlertsEnabled,
    notificationPrefs,
    country,
    soundEnabled,
    hapticsEnabled,
    onSetHistorical,
    onSetHemisphere,
    onSetUseUTC,
    onSetLens,
    onTogglePlanets,
    onOpenNotifications,
    onToggleSound,
    onToggleHaptics,
    onEnterWatchMode,
    onOpenQA,
    onResetDefaults,
    isPro,
    onOpenPaywall,
    onReplayOnboarding,
    onOpenFaq,
    onClose,
  }: {
    visible: boolean;
    historical: boolean;
    hemisphere: Hemisphere;
    useUTC: boolean;
    lens: LensMode;
    showPlanets: boolean;
    skyAlertsEnabled: boolean;
    notificationPrefs: NotificationPrefs;
    country: CountryProfile;
    soundEnabled: boolean;
    hapticsEnabled: boolean;
    onSetHistorical: (v: boolean) => void;
    onSetHemisphere: (h: Hemisphere) => void;
    onSetUseUTC: (v: boolean) => void;
    onSetLens: (l: LensMode) => void;
    onTogglePlanets: () => void;
    onOpenNotifications: () => void;
    onToggleSound: () => void;
    onToggleHaptics: () => void;
    onEnterWatchMode: () => void;
    onOpenQA: () => void;
    onResetDefaults: () => void;
    isPro: boolean;
    onOpenPaywall: () => void;
    onReplayOnboarding: () => void;
    onOpenFaq: () => void;
    onClose: () => void;
  }) => {
    const [confirmReset, setConfirmReset] = useState(false);
    const settingsScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const activeCatCount = [
      notificationPrefs.fullMoon,
      notificationPrefs.newMoon,
      notificationPrefs.ekadashi,
      notificationPrefs.auspiciousDays,
      notificationPrefs.majorTransits,
      notificationPrefs.eclipses,
      notificationPrefs.milestones,
    ].filter(Boolean).length;

    useEffect(() => {
      if (!visible) setConfirmReset(false);
    }, [visible]);

    return (
    <ModalShell visible={visible} onClose={onClose}>
      <View style={styles.modalHeader}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.modalTitle}>⚙ DISPLAY &amp; INSTRUMENT</Text>
          <Text style={styles.modalSub}>Calendar mode, hemisphere, lens, watch mode &amp; diagnostics</Text>
        </View>
        <TouchableOpacity onPress={onClose} hitSlop={HIT_SLOP} style={styles.closeIconBtn}>
          <Text style={styles.closeIconText}>← Dial</Text>
        </TouchableOpacity>
      </View>

      <ScrollView ref={settingsScrollRef} style={styles.modalScroll}>
        <TouchableOpacity
          onPress={onOpenPaywall}
          style={[
            styles.listRow,
            {
              borderColor: isPro ? 'rgba(52, 211, 153, 0.55)' : COLORS.gold,
              backgroundColor: isPro ? 'rgba(52, 211, 153, 0.10)' : 'rgba(232, 197, 123, 0.12)',
              marginBottom: 12,
            },
          ]}
        >
          <Text style={{ fontSize: 18 }}>{isPro ? '✓' : '✦'}</Text>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.listTitle, { color: isPro ? COLORS.success : COLORS.gold }]}>
              {isPro ? 'Millennia Lifetime Pro · Active' : `Unlock Millennia Lifetime Pro (${DEFAULT_LIFETIME_PRICE})`}
            </Text>
            <Text style={styles.listSub}>
              {isPro
                ? 'PDF exports, Full-Year Auspicious calendar & Offline alerts unlocked forever'
                : 'One-time purchase · PDF exports, Full-Year calendar & Offline alerts'}
            </Text>
          </View>
          <Text style={{ color: isPro ? COLORS.success : COLORS.gold, fontWeight: '700' }}>
            {isPro ? 'Pro' : '→'}
          </Text>
        </TouchableOpacity>

        <View style={styles.settingSection}>
          <Text style={styles.settingLabel}>DISPLAY &amp; CALENDAR</Text>
          <View style={styles.segmentedCard}>
            <View style={styles.segGroup}>
              <Text style={styles.segTitle}>Dial Lens</Text>
              <View style={styles.segTrack}>
                {(
                  [
                    { id: 'sky', label: 'Sky' },
                    { id: 'both', label: 'All Events' },
                    { id: 'history', label: 'History' },
                  ] as const
                ).map((item) => {
                  const active = lens === item.id;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      onPress={() => onSetLens(item.id)}
                      style={[styles.segOption, active && styles.segOptionActive]}
                    >
                      <Text style={[styles.segText, active && styles.segTextActive]} numberOfLines={1}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.segDivider} />

            <View style={styles.segGroup}>
              <View style={styles.segTitleRow}>
                <Text style={styles.segTitle}>Calendar System</Text>
                <Text style={styles.segHint}>Matches history before 1582</Text>
              </View>
              <View style={styles.segTrack}>
                <TouchableOpacity
                  onPress={() => onSetHistorical(true)}
                  style={[styles.segOption, historical && styles.segOptionActive]}
                >
                  <Text style={[styles.segText, historical && styles.segTextActive]} numberOfLines={1}>
                    Historical (Rec.)
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => onSetHistorical(false)}
                  style={[styles.segOption, !historical && styles.segOptionActive]}
                >
                  <Text style={[styles.segText, !historical && styles.segTextActive]} numberOfLines={1}>
                    Modern Only
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.segDivider} />

            <View style={styles.segGroup}>
              <Text style={styles.segTitle}>Hemisphere</Text>
              <View style={styles.segTrack}>
                <TouchableOpacity
                  onPress={() => onSetHemisphere('north')}
                  style={[styles.segOption, hemisphere === 'north' && styles.segOptionActive]}
                >
                  <Text style={[styles.segText, hemisphere === 'north' && styles.segTextActive]} numberOfLines={1}>
                    Northern
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => onSetHemisphere('south')}
                  style={[styles.segOption, hemisphere === 'south' && styles.segOptionActive]}
                >
                  <Text style={[styles.segText, hemisphere === 'south' && styles.segTextActive]} numberOfLines={1}>
                    Southern
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.segDivider} />

            <View style={styles.segGroup}>
              <Text style={styles.segTitle}>Time Display</Text>
              <View style={styles.segTrack}>
                <TouchableOpacity
                  onPress={() => onSetUseUTC(false)}
                  style={[styles.segOption, !useUTC && styles.segOptionActive]}
                >
                  <Text style={[styles.segText, !useUTC && styles.segTextActive]} numberOfLines={1}>
                    {`Local (${country.code === 'GLOBAL' ? 'Device' : country.tzLabel})`}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => onSetUseUTC(true)}
                  style={[styles.segOption, useUTC && styles.segOptionActive]}
                >
                  <Text style={[styles.segText, useUTC && styles.segTextActive]} numberOfLines={1}>
                    UTC
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.settingSection}>
          <Text style={styles.settingLabel}>AUDIO, PLANETS, WATCH &amp; DIAGNOSTICS</Text>
          <TouchableOpacity onPress={onTogglePlanets} style={styles.listRow}>
            <Text style={{ fontSize: 16 }}>🪐</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.listTitle}>
                Live Planet Orbits on Dial: {showPlanets ? 'ON' : 'OFF'}
              </Text>
              <Text style={styles.listSub}>
                Live Mercury, Venus, Mars, Jupiter &amp; Saturn positions on the dial
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onOpenNotifications}
            style={[styles.listRow, skyAlertsEnabled && { borderColor: 'rgba(52,211,153,0.45)' }]}
          >
            <Text style={{ fontSize: 16 }}>{skyAlertsEnabled ? '🔔' : '🔕'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.listTitle, skyAlertsEnabled && { color: COLORS.success }]}>
                {`Almanac & Sky Notifications: ${skyAlertsEnabled ? `ON (${activeCatCount} types)` : 'OFF'}`}
              </Text>
              <Text style={styles.listSub}>
                Configure Purnima, Ekadashi, Auspicious Days, Peyarchi &amp; Eclipse alerts
              </Text>
            </View>
            <Text style={{ color: COLORS.gold }}>→</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              onClose();
              onEnterWatchMode();
            }}
            style={[styles.listRow, { borderColor: COLORS.borderGold }]}
          >
            <Text style={{ fontSize: 16 }}>⌚</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.listTitle, { color: COLORS.gold }]}>Full-Screen Watch Mode</Text>
              <Text style={styles.listSub}>Hide all controls and display Swiss horology hands</Text>
            </View>
            <Text style={{ color: COLORS.gold }}>→</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={onToggleSound} style={styles.listRow}>
            <Text style={{ fontSize: 16 }}>{soundEnabled ? '🔊' : '🔇'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.listTitle}>
                Watch &amp; Sky Sounds: {soundEnabled ? 'ON' : 'OFF'}
              </Text>
              <Text style={styles.listSub}>
                Subtle watch ticks, eclipse chimes &amp; discovery tones
              </Text>
            </View>
          </TouchableOpacity>

          {Platform.OS !== 'web' && (
            <TouchableOpacity onPress={onToggleHaptics} style={styles.listRow}>
              <Text style={{ fontSize: 16 }}>{hapticsEnabled ? '◎' : '○'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.listTitle}>
                  Tactile Haptics: {hapticsEnabled ? 'ON' : 'OFF'}
                </Text>
                <Text style={styles.listSub}>
                  Subtle iPhone/Android feedback on ticks, moons &amp; eclipses
                </Text>
              </View>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={onOpenFaq}
            style={styles.listRow}
          >
            <Text style={{ fontSize: 16 }}>❓</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.listTitle}>Help &amp; FAQ</Text>
              <Text style={styles.listSub}>Answers for Dial, Almanac, Birth Sky, Kundli, PDFs &amp; Pro</Text>
            </View>
            <Text style={{ color: COLORS.gold }}>→</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onReplayOnboarding}
            style={styles.listRow}
          >
            <Text style={{ fontSize: 16, color: COLORS.gold }}>✦</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.listTitle}>Replay Welcome Guide</Text>
              <Text style={styles.listSub}>Revisit quick setup for Country, Tradition &amp; Birth Date</Text>
            </View>
            <Text style={{ color: COLORS.gold }}>→</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              onOpenQA();
            }}
            style={styles.listRow}
          >
            <Text style={{ fontSize: 16, color: COLORS.success }}>✓</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.listTitle, { color: COLORS.success }]}>Verify Sky &amp; Math Accuracy (50 Checks)</Text>
              <Text style={styles.listSub}>Check eclipses, calendars, Panchang &amp; planetary precision</Text>
            </View>
            <Text style={{ color: COLORS.gold }}>→</Text>
          </TouchableOpacity>

          {/* RESET TO DEFAULTS WITH INLINE SIMPLE-ENGLISH CONFIRMATION (ZERO iOS ALERT RACES) */}
          {!confirmReset ? (
            <TouchableOpacity
              onPress={() => {
                setConfirmReset(true);
                setTimeout(() => settingsScrollRef.current?.scrollToEnd({ animated: true }), 60);
              }}
              style={[styles.listRow, { borderColor: 'rgba(244, 63, 94, 0.35)', marginTop: 6 }]}
            >
              <Text style={{ fontSize: 15, color: COLORS.crimson }}>↺</Text>
              <View style={{ flex: 1 }}>
                <Text style={[styles.listTitle, { color: COLORS.crimson }]}>Reset to Defaults</Text>
                <Text style={styles.listSub}>Clear saved preferences, milestones &amp; progress</Text>
              </View>
            </TouchableOpacity>
          ) : (
            <View style={styles.resetConfirmBox}>
              <Text style={styles.resetConfirmTitle}>Reset Millennia to Defaults?</Text>
              <Text style={styles.resetConfirmBody}>
                This will erase your saved country, city, Almanac language &amp; tradition, saved birth date, pinned personal milestones, and solved Cosmic Detective clues. You can set them up again anytime.
              </Text>
              <View style={styles.resetConfirmRow}>
                <TouchableOpacity
                  onPress={() => setConfirmReset(false)}
                  style={styles.resetCancelBtn}
                >
                  <Text style={styles.resetCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setConfirmReset(false);
                    onClose();
                    onResetDefaults();
                  }}
                  style={styles.resetDangerBtn}
                >
                  <Text style={styles.resetDangerText}>Yes, Reset Everything</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </ModalShell>
    );
  }
);

// ----------------------------------------------------------------------------
// 10. ALMANAC & SKY NOTIFICATION PREFERENCES MODAL
// ----------------------------------------------------------------------------
export const NotificationsModal = React.memo(
  ({
    visible,
    enabled,
    prefs,
    country,
    city,
    almanacSystem,
    almanacLang,
    personalMilestones,
    historical,
    onToggleEnabled,
    onUpdatePrefs,
    onSaveAndSchedule,
    onBackToSettings,
    onClose,
  }: {
    visible: boolean;
    enabled: boolean;
    prefs: NotificationPrefs;
    country: CountryProfile;
    city: CityLocation | null;
    almanacSystem: AlmanacSystem;
    almanacLang: string;
    personalMilestones: PersonalMilestone[];
    historical: boolean;
    onToggleEnabled: () => void;
    onUpdatePrefs: (next: NotificationPrefs) => void;
    onSaveAndSchedule: () => void;
    onBackToSettings: () => void;
    onClose: () => void;
  }) => {
    const activeSys = useMemo(() => resolveAlmanacSystem(almanacSystem, country), [almanacSystem, country]);
    const isVedic = activeSys === 'indian' || activeSys === 'thai';
    const previewAlerts = useMemo(
      () =>
        visible
          ? collectUpcomingSkyAlerts(
              country,
              personalMilestones,
              historical,
              new Date(),
              prefs,
              almanacSystem,
              almanacLang,
              city
            )
          : [],
      [visible, country, personalMilestones, historical, prefs, almanacSystem, almanacLang, city]
    );

    const toggleKey = (key: Exclude<keyof NotificationPrefs, 'timing'>) => {
      onUpdatePrefs({ ...prefs, [key]: !prefs[key] });
    };

    const categories: Array<{
      key: Exclude<keyof NotificationPrefs, 'timing'>;
      icon: string;
      title: string;
      desc: string;
      show: boolean;
    }> = [
      {
        key: 'fullMoon',
        icon: '🪷',
        title: isVedic ? 'Full Moon / Purnima' : activeSys === 'islamic' ? 'Full Moon (Ayyam al-Bid)' : 'Full Moon & Blue Moons',
        desc: isVedic ? 'Monthly Purnima sacred days & rare Blue Moons' : 'Monthly Full Moons & rare Blue Moons',
        show: true,
      },
      {
        key: 'newMoon',
        icon: '🌑',
        title: isVedic ? 'New Moon / Amavasya' : activeSys === 'islamic' ? 'New Hilal Crescent' : 'New Moon',
        desc: isVedic ? 'Monthly Amavasya observance reminders' : 'Monthly lunar cycle reset & crescent window',
        show: true,
      },
      {
        key: 'ekadashi',
        icon: '🌿',
        title: 'Ekadashi Fasting Days',
        desc: 'Shukla & Krishna Ekadashi reminders twice a month',
        show: isVedic,
      },
      {
        key: 'auspiciousDays',
        icon: '✨',
        title: isVedic ? 'Rare Auspicious Days' : activeSys === 'chinese' || activeSys === 'japanese' ? '24 Solar Terms (Jieqi)' : 'Major Seasonal Shifts',
        desc: isVedic ? 'Guru/Ravi Pushya Yoga, Akshaya Tritiya & Sankranti' : 'Solstices, equinoxes & traditional solar terms',
        show: true,
      },
      {
        key: 'majorTransits',
        icon: '🪐',
        title: isVedic ? 'Sani, Guru & Rahu–Ketu Peyarchi' : 'Major Planetary Sign Shifts',
        desc: isVedic ? 'Upcoming Saturn, Jupiter & Lunar Node transits' : 'Upcoming Saturn, Jupiter & Node zodiac shifts',
        show: isVedic || activeSys === 'western',
      },
      {
        key: 'eclipses',
        icon: '🌘',
        title: isVedic ? 'Solar & Lunar Eclipses (Grahan)' : 'Solar & Lunar Eclipses',
        desc: `Upcoming eclipses visible in ${country.code === 'GLOBAL' ? 'the sky' : country.name}`,
        show: true,
      },
      {
        key: 'milestones',
        icon: '🎂',
        title: 'Personal Timeline Milestones',
        desc: `Pinned birthdays & dates (${personalMilestones.length} saved)`,
        show: true,
      },
    ];

    const timings: Array<{ id: ReminderTiming; label: string }> = [
      { id: 'morning', label: 'Morning (7 AM)' },
      { id: 'evening_before', label: 'Evening Before (8 PM)' },
      { id: 'one_hour_before', label: '1 Hr Before' },
    ];

    return (
      <ModalShell visible={visible} onClose={onClose}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onBackToSettings} hitSlop={HIT_SLOP} style={styles.closeIconBtn}>
            <Text style={styles.closeIconText}>← Settings</Text>
          </TouchableOpacity>
          <View style={{ flex: 1, minWidth: 0, marginLeft: 8 }}>
            <Text style={styles.modalTitle}>🔔 NOTIFICATIONS</Text>
            <Text style={styles.modalSub} numberOfLines={1}>
              {`${city ? `${city.name} (${city.tzLabel})` : country.name} · 100% Offline`}
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} hitSlop={HIT_SLOP} style={styles.closeIconBtn}>
            <Text style={styles.closeIconText}>← Dial</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
          {Platform.OS === 'web' && (
            <View style={[styles.listRow, { borderColor: 'rgba(232,197,123,0.35)', backgroundColor: 'rgba(232,197,123,0.06)' }]}>
              <Text style={[styles.listSub, { color: COLORS.gold, marginTop: 0 }]}>
                Push alerts fire natively on the iOS app. Preferences you choose here are saved automatically.
              </Text>
            </View>
          )}

          {/* MASTER ENABLE SWITCH */}
          <TouchableOpacity
            onPress={onToggleEnabled}
            style={[
              styles.listRow,
              enabled
                ? { borderColor: 'rgba(52,211,153,0.55)', backgroundColor: 'rgba(52,211,153,0.08)' }
                : { borderColor: COLORS.borderSubtle },
            ]}
          >
            <Text style={{ fontSize: 18 }}>{enabled ? '🔔' : '🔕'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.listTitle, enabled && { color: COLORS.success }]}>
                Allow Notifications (Master Switch)
              </Text>
              <Text style={styles.listSub}>
                {enabled
                  ? `Active · ${previewAlerts.length} upcoming reminders ready`
                  : 'Paused · Tap to turn ON reminders on your device'}
              </Text>
            </View>
            <Text style={[styles.notifBadge, enabled ? styles.notifBadgeOn : styles.notifBadgeOff]}>
              {enabled ? 'ON' : 'OFF'}
            </Text>
          </TouchableOpacity>

          {/* REMINDER TIMING */}
          <View style={[styles.settingSection, { marginTop: 8 }]}>
            <Text style={styles.settingLabel}>REMINDER TIME</Text>
            <View style={styles.settingRow}>
              {timings.map((t) => {
                const sel = prefs.timing === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() => onUpdatePrefs({ ...prefs, timing: t.id })}
                    style={[styles.filterPill, sel && styles.filterPillActive]}
                  >
                    <Text style={[styles.filterText, sel && { color: COLORS.gold }]}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* ALMANAC & SKY CATEGORIES */}
          <View style={styles.settingSection}>
            <Text style={styles.settingLabel}>ALMANAC &amp; SKY ALERTS</Text>
            {categories
              .filter((c) => c.show)
              .map((cat) => {
                const isOn = prefs[cat.key];
                return (
                  <TouchableOpacity
                    key={cat.key}
                    onPress={() => toggleKey(cat.key)}
                    style={[
                      styles.listRow,
                      isOn && { borderColor: 'rgba(232,197,123,0.45)', backgroundColor: 'rgba(232,197,123,0.06)' },
                    ]}
                  >
                    <Text style={{ fontSize: 16 }}>{cat.icon}</Text>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.listTitle, isOn && { color: COLORS.gold }]}>{cat.title}</Text>
                      <Text style={styles.listSub}>{cat.desc}</Text>
                    </View>
                    <Text style={[styles.notifBadge, isOn ? styles.notifBadgeOn : styles.notifBadgeOff]}>
                      {isOn ? 'ON' : 'OFF'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
          </View>

          <TouchableOpacity
            onPress={onSaveAndSchedule}
            style={[styles.revealBtn, { alignItems: 'center', paddingVertical: 11, marginTop: 4, marginBottom: 8 }]}
          >
            <Text style={styles.revealBtnText}>
              {enabled ? `✓ Save & Schedule (${previewAlerts.length} Alerts)` : '✓ Save Preferences'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </ModalShell>
    );
  }
);

// ----------------------------------------------------------------------------
// 11. MILLENNIA LIFETIME PRO PAYWALL MODAL ($9.99 ONE-TIME · REVENUECAT)
// ----------------------------------------------------------------------------
export const PaywallModal = React.memo(
  ({
    visible,
    isPro,
    onUnlockedPro,
    onShowToast,
    onClose,
  }: {
    visible: boolean;
    isPro: boolean;
    onUnlockedPro: () => void;
    onShowToast: (msg: string) => void;
    onClose: () => void;
  }) => {
    const [offer, setOffer] = useState<LifetimeOfferInfo>({
      priceString: DEFAULT_LIFETIME_PRICE,
      productTitle: 'Millennia Lifetime Pro',
      rcPackage: null,
      isConfigured: false,
    });
    const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);
    const [statusMsg, setStatusMsg] = useState<string | null>(null);

    useEffect(() => {
      if (!visible) return;
      setStatusMsg(null);
      let active = true;
      fetchLifetimeOffering().then((res) => {
        if (active) setOffer(res);
      });
      return () => {
        active = false;
      };
    }, [visible]);

    const handlePurchase = async () => {
      if (busy) return;
      setBusy('buy');
      setStatusMsg(null);
      const res = await purchaseLifetime(offer.rcPackage);
      setBusy(null);
      if (res.isPro) {
        onUnlockedPro();
        onShowToast(res.message);
        onClose();
      } else if (!res.cancelled) {
        setStatusMsg(res.message);
      }
    };

    const handleRestore = async () => {
      if (busy) return;
      setBusy('restore');
      setStatusMsg(null);
      const res = await restoreLifetimePurchases();
      setBusy(null);
      if (res.isPro) {
        onUnlockedPro();
        onShowToast(res.message);
        onClose();
      } else {
        setStatusMsg(res.message);
      }
    };

    const perks = [
      {
        icon: '📄',
        title: 'Printable Horoscope, Kundli & Panchang PDFs',
        desc: 'Export clean A4 Birth Kundli, Daily Panchang & Yearly Auspicious PDFs in all 26 languages.',
      },
      {
        icon: '📅',
        title: 'Full-Year Auspicious & Sacred Calendar',
        desc: 'Unlock the complete Jan–Dec auspicious calendar (Ekadashi, Purnima, Sankranti & Pushya Yogas).',
      },
      {
        icon: '🪐',
        title: '12-Rashi Peyarchi Breakdown',
        desc: 'Expand Sani, Guru & Rahu–Ketu transits to inspect all 12 Rashis with House & Phase details.',
      },
      {
        icon: '🔔',
        title: 'Custom Offline Almanac & Sky Notifications',
        desc: 'Automated on-device reminders for Purnima, Ekadashi, Auspicious Days, Peyarchi & Eclipses.',
      },
    ];

    return (
      <ModalShell visible={visible} onClose={onClose}>
        <View style={styles.modalHeader}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.modalTitle}>✦ MILLENNIA LIFETIME PRO</Text>
            <Text style={styles.modalSub}>One-time unlock · No recurring subscription</Text>
          </View>
          <TouchableOpacity onPress={onClose} hitSlop={HIT_SLOP} style={styles.closeIconBtn}>
            <Text style={styles.closeIconText}>← Close</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.modalScroll}>
          <View style={[styles.birthPreviewCard, { marginBottom: 12 }]}>
            <Text style={styles.birthDateLabel}>LIFETIME ACCESS · PAY ONCE</Text>
            <Text style={[styles.matchScoreText, { fontSize: 28, color: COLORS.gold, marginTop: 6 }]}>
              {offer.priceString}
            </Text>
            <Text style={[styles.listSub, { textAlign: 'center', marginTop: 4 }]}>
              {isPro
                ? '✓ Millennia Lifetime Pro is already active on this device.'
                : 'Single one-time payment · Instant unlock across all 38 countries & 799 cities'}
            </Text>
          </View>

          {perks.map((item) => (
            <View key={item.title} style={[styles.listRow, { borderColor: COLORS.borderGold }]}>
              <Text style={{ fontSize: 18 }}>{item.icon}</Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.listTitle}>{item.title}</Text>
                <Text style={styles.listSub}>{item.desc}</Text>
              </View>
            </View>
          ))}

          {statusMsg && (
            <Text style={[styles.errorText, { textAlign: 'center', marginTop: 6, marginBottom: 6 }]}>
              {statusMsg}
            </Text>
          )}

          {!isPro && (
            <TouchableOpacity
              onPress={handlePurchase}
              disabled={busy !== null}
              style={[
                styles.revealBtn,
                { alignItems: 'center', paddingVertical: 13, marginTop: 8, opacity: busy ? 0.7 : 1 },
              ]}
            >
              {busy === 'buy' ? (
                <ActivityIndicator color="#090D18" size="small" />
              ) : (
                <Text style={[styles.revealBtnText, { fontSize: 14 }]}>
                  {`✦ Unlock Lifetime Pro · ${offer.priceString}`}
                </Text>
              )}
            </TouchableOpacity>
          )}

          <View style={[styles.birthActions, { marginTop: 10, marginBottom: 4 }]}>
            <TouchableOpacity onPress={handleRestore} disabled={busy !== null} hitSlop={HIT_SLOP} style={styles.hudPill}>
              <Text style={styles.hudPillText}>
                {busy === 'restore' ? 'Restoring...' : 'Restore Purchases'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 8, marginBottom: 6 }}>
            <TouchableOpacity
              onPress={() => Linking.openURL('https://senthilmkm.github.io/millennia/terms.html').catch(() => {})}
              hitSlop={HIT_SLOP}
            >
              <Text style={[styles.listSub, { color: COLORS.gold }]}>Terms of Use</Text>
            </TouchableOpacity>
            <Text style={styles.listSub}>·</Text>
            <TouchableOpacity
              onPress={() => Linking.openURL('https://senthilmkm.github.io/millennia/privacy.html').catch(() => {})}
              hitSlop={HIT_SLOP}
            >
              <Text style={[styles.listSub, { color: COLORS.gold }]}>Privacy Policy</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </ModalShell>
    );
  }
);

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.74)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '82%',
    backgroundColor: '#0A1020',
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    elevation: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
    gap: 10,
  },
  modalTitle: {
    color: COLORS.gold,
    fontFamily: SERIF_FONT,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.9,
    flexShrink: 1,
  },
  modalSub: {
    color: COLORS.muted,
    fontSize: 10.5,
    marginTop: 2,
    flexShrink: 1,
  },
  closeIconBtn: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  closeIconText: {
    color: COLORS.silver,
    fontSize: 10.5,
    fontWeight: '700',
  },
  searchInput: {
    marginTop: 10,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: '#FFFFFF',
    fontSize: 12,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 10,
  },
  countryFilterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 8,
  },
  filterPill: {
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  filterPillActive: {
    borderColor: COLORS.borderGold,
    backgroundColor: 'rgba(232, 197, 123, 0.16)',
  },
  filterText: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '600',
  },
  modalScroll: {
    marginTop: 10,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: 'rgba(255,255,255,0.03)',
    marginBottom: 8,
  },
  listRowActive: {
    borderColor: COLORS.gold,
    backgroundColor: 'rgba(232, 197, 123, 0.12)',
  },
  flagText: {
    fontSize: 18,
  },
  rowTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  regionTag: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 9,
  },
  listDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  listTitle: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  listSub: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 10,
    marginTop: 2,
  },
  visTag: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    marginTop: 3,
    fontWeight: '600',
  },
  emptyText: {
    color: COLORS.muted,
    textAlign: 'center',
    paddingVertical: 24,
    fontSize: 12,
  },
  birthInputRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  birthInput: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: '#FFFFFF',
    fontFamily: MONO_FONT,
    fontSize: 12.5,
  },
  birthTimeInput: {
    width: 80,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
    color: COLORS.gold,
    fontFamily: MONO_FONT,
    fontSize: 12,
    textAlign: 'center',
  },
  revealBtn: {
    backgroundColor: 'rgba(232, 197, 123, 0.22)',
    borderColor: COLORS.gold,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  revealBtnText: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: '700',
  },
  countryStrip: {
    marginTop: 6,
    flexGrow: 0,
    flexShrink: 0,
    minHeight: 34,
  },
  birthCountryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  countryChip: {
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginRight: 6,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  errorText: {
    color: COLORS.error,
    fontSize: 11,
    marginTop: 8,
    fontFamily: MONO_FONT,
  },
  birthScroll: {
    marginTop: 10,
    flexShrink: 1,
  },
  matchInputStack: {
    gap: 8,
    marginTop: 4,
  },
  matchField: {
    gap: 4,
  },
  matchLabel: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 9,
    letterSpacing: 1.2,
  },
  settingSection: {
    marginBottom: 14,
  },
  settingLabel: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 10,
    letterSpacing: 1.4,
    marginBottom: 6,
  },
  settingRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  segmentedCard: {
    backgroundColor: COLORS.surfaceHero,
    borderColor: COLORS.borderSubtle,
    borderTopColor: COLORS.borderGoldTop,
    borderWidth: 1,
    borderRadius: 14,
    padding: 11,
    gap: 9,
  },
  segGroup: {
    gap: 6,
  },
  segTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  segTitle: {
    color: COLORS.silver,
    fontSize: 11.5,
    fontWeight: '600',
  },
  segHint: {
    color: COLORS.muted,
    fontSize: 10,
  },
  segTrack: {
    flexDirection: 'row',
    backgroundColor: 'rgba(4, 6, 13, 0.72)',
    borderColor: COLORS.borderHairline,
    borderWidth: 1,
    borderRadius: 10,
    padding: 2,
    gap: 2,
  },
  segOption: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 8,
  },
  segOptionActive: {
    backgroundColor: 'rgba(232, 197, 123, 0.2)',
    borderColor: COLORS.borderGold,
    borderWidth: 1,
  },
  segText: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  segTextActive: {
    color: COLORS.gold,
    fontWeight: '700',
  },
  segDivider: {
    height: 1,
    backgroundColor: 'rgba(226, 232, 240, 0.07)',
  },
  resetConfirmBox: {
    marginTop: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(244, 63, 94, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.45)',
    gap: 8,
  },
  resetConfirmTitle: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  resetConfirmBody: {
    color: COLORS.silver,
    fontSize: 11,
    lineHeight: 16,
  },
  resetConfirmRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 2,
  },
  resetCancelBtn: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  resetCancelText: {
    color: COLORS.silver,
    fontSize: 11,
    fontWeight: '600',
  },
  resetDangerBtn: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.crimson,
    backgroundColor: 'rgba(244, 63, 94, 0.25)',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  resetDangerText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  birthPreviewCard: {
    padding: 15,
    borderRadius: 16,
    backgroundColor: '#080E1E',
    borderColor: COLORS.borderGold,
    borderTopColor: COLORS.borderGoldTop,
    borderWidth: 1,
    alignItems: 'center',
    shadowColor: '#E8C57B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 6,
  },
  lifetimeBox: {
    width: '100%',
    marginTop: 10,
    padding: 11,
    borderRadius: 13,
    backgroundColor: 'rgba(232, 197, 123, 0.075)',
    borderWidth: 1,
    borderColor: COLORS.borderGold,
    borderTopColor: COLORS.borderGoldTop,
    gap: 5,
  },
  lifetimeItem: {
    color: COLORS.silver,
    fontSize: 11,
    lineHeight: 16,
  },
  birthPeyarchiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(232, 197, 123, 0.14)',
  },
  birthPeyarchiTitle: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
    lineHeight: 16,
  },
  birthPeyarchiSub: {
    color: COLORS.muted,
    fontSize: 10,
    lineHeight: 14,
  },
  birthPeyarchiPhase: {
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 16,
  },
  birthPeyarchiHouse: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 9.5,
    fontVariant: ['tabular-nums'],
  },
  birthDateLabel: {
    color: COLORS.gold,
    fontFamily: MONO_FONT,
    fontSize: 10,
    letterSpacing: 1.4,
    fontVariant: ['tabular-nums'],
  },
  birthCountryLine: {
    color: COLORS.silver,
    fontSize: 11,
    marginTop: 4,
    fontWeight: '600',
  },
  birthCulturalLine: {
    color: COLORS.chronicle,
    fontFamily: MONO_FONT,
    fontSize: 10,
    marginTop: 3,
    textAlign: 'center',
  },
  birthMoonTitle: {
    color: '#FFFFFF',
    fontFamily: SERIF_FONT,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 8,
  },
  birthEclipseText: {
    color: COLORS.silver,
    fontSize: 11,
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 16,
  },
  birthActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
  },
  matchScoreText: {
    color: '#FFFFFF',
    fontFamily: SERIF_FONT,
    fontSize: 20,
    fontWeight: '700',
    marginTop: 4,
  },
  dualMoonRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginTop: 12,
    marginBottom: 8,
    gap: 10,
  },
  moonMatchCol: {
    alignItems: 'center',
    flex: 1,
    gap: 4,
  },
  shareBtn: {
    backgroundColor: 'rgba(232, 197, 123, 0.18)',
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  shareBtnText: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: '700',
  },
  hudPill: {
    backgroundColor: COLORS.glassLight,
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  hudPillText: {
    color: COLORS.silver,
    fontSize: 11,
    fontWeight: '500',
  },
  qaBadge: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: '700',
    width: 36,
  },
  notifBadge: {
    fontFamily: MONO_FONT,
    fontSize: 9.5,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    overflow: 'hidden',
  },
  notifBadgeOn: {
    color: COLORS.success,
    backgroundColor: 'rgba(52,211,153,0.16)',
  },
  notifBadgeOff: {
    color: COLORS.muted,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
});
