import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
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
import {
  CalDate,
  COLORS,
  CountryProfile,
  MONO_FONT,
  MONTH_NAMES,
  SERIF_FONT,
} from '../theme';
import AstronomyEngine from '../engine/astronomy';
import {
  AlmanacSystem,
  computeDailyAlmanac,
  computeNextMajorTransits,
  computeUpcomingAlmanacDays,
  computeYearAuspiciousDays,
  getEffectiveOffsetMinsForJD,
  resolveAlmanacSystem,
} from '../engine/almanac';
import { shareVisualCard, VisualCardRow } from '../engine/visualShare';
import { exportAlmanacPdf } from '../engine/pdfExport';
import { formatCountryShort } from '../data/countries';
import {
  ALL_LANGUAGES,
  COUNTRY_CITIES,
  getAlmanacStrings,
  getLanguagesForCountry,
  getRegionalSolarMonth,
} from '../data/almanacLocales';
import {
  computeRashiTransitImpacts,
  getLocalizedGraha,
  getLocalizedKarana,
  getLocalizedLahiri,
  getLocalizedNakshatra,
  getLocalizedPada,
  getLocalizedPaksha,
  getLocalizedRashi,
  getLocalizedRashisBtnLabel,
  getLocalizedRetrograde,
  getLocalizedSolarTerm,
  getLocalizedTithi,
  getLocalizedTransitsHeader,
  getLocalizedTransitTitle,
  getLocalizedYoga,
  localizeCulturalSummary,
} from '../data/panchangTerms';

const HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };

const RASHI_EN_SHORT = [
  'Mesha (Aries)', 'Vrishabha (Taurus)', 'Mithuna (Gemini)', 'Karka (Cancer)',
  'Simha (Leo)', 'Kanya (Virgo)', 'Tula (Libra)', 'Vrishchika (Scorpio)',
  'Dhanu (Sagittarius)', 'Makara (Capricorn)', 'Kumbha (Aquarius)', 'Meena (Pisces)',
];

const SYSTEM_OPTIONS: Array<{ id: AlmanacSystem; shortLabel: string; label: string; desc: string }> = [
  { id: 'auto', shortLabel: 'Auto', label: 'Auto (Match Country)', desc: 'Automatically adapts to your selected country' },
  { id: 'indian', shortLabel: '🕉 Vedic Panchang', label: '🕉 Indian Vedic Panchang', desc: 'Tithi, 27 Nakshatras, Yoga, Karana, Rahu Kaal & Lahiri Sidereal' },
  { id: 'western', shortLabel: '✦ Western', label: '✦ Western Tropical', desc: 'Tropical Zodiac degrees, Retrograde alerts & Solar timings' },
  { id: 'chinese', shortLabel: '🏮 Chinese', label: '🏮 Chinese / East Asian', desc: '24 Solar Terms (Jieqi), Zodiac, Element & Lunar Day' },
  { id: 'islamic', shortLabel: '☪ Islamic Hijri', label: '☪ Islamic (Hijri & Hilal)', desc: 'Hijri date, Astronomical Hilal crescent visibility & Solar times' },
  { id: 'japanese', shortLabel: '⛩ Japanese', label: '⛩ Japanese Imperial & Sekki', desc: 'Imperial Era (Reiwa/Heisei/etc.) + 24 Solar Terms' },
  { id: 'hebrew', shortLabel: '✡ Hebrew', label: '✡ Hebrew Lunisolar', desc: 'Hebrew calendar year/month & Sunset observance' },
  { id: 'thai', shortLabel: '🪷 Thai Lunar', label: '🪷 Thai Buddhist Era', desc: 'Buddhist Era (BE) + Lunar observance days' },
];

export const AlmanacModal = React.memo(
  ({
    visible,
    jdUT,
    activeDate,
    activeWeekday,
    country,
    useUTC,
    almanacSystem,
    almanacLang,
    selectedCityId,
    onChangeSystem,
    onChangeLang,
    onChangeCity,
    onOpenCountryPicker,
    onStepDay,
    onJumpToday,
    onShare,
    onShowToast,
    isPro,
    onOpenPaywall,
    onClose,
  }: {
    visible: boolean;
    jdUT: number;
    activeDate: CalDate;
    activeWeekday: string;
    country: CountryProfile;
    useUTC: boolean;
    almanacSystem: AlmanacSystem;
    almanacLang: string;
    selectedCityId: string | null;
    onChangeSystem: (sys: AlmanacSystem) => void;
    onChangeLang: (code: string) => void;
    onChangeCity: (cityId: string | null) => void;
    onOpenCountryPicker?: () => void;
    onStepDay: (deltaDays: number) => void;
    onJumpToday: () => void;
    onShare: (title: string, body: string) => void;
    onShowToast?: (msg: string) => void;
    isPro: boolean;
    onOpenPaywall: () => void;
    onClose: () => void;
  }) => {
    const cardCaptureRef = useRef<React.ComponentRef<typeof View>>(null);
    const [tab, setTab] = useState<'almanac' | 'ephemeris' | 'upcoming'>('almanac');
    const [upcomingScope, setUpcomingScope] = useState<'45d' | 'year'>('45d');
    const [auspiciousOnly, setAuspiciousOnly] = useState(false);
    const [expandedTransitId, setExpandedTransitId] = useState<string | null>(null);
    const [traditionPickerOpen, setTraditionPickerOpen] = useState(false);
    const [cityPickerOpen, setCityPickerOpen] = useState(false);
    const [langPickerOpen, setLangPickerOpen] = useState(false);
    const [cityQuery, setCityQuery] = useState('');
    const [zodiacMode, setZodiacMode] = useState<'sidereal' | 'tropical'>('sidereal');

    const activeSys = useMemo(
      () => resolveAlmanacSystem(almanacSystem, country),
      [almanacSystem, country]
    );

    const countryDefaultSys = useMemo(
      () => resolveAlmanacSystem('auto', country),
      [country]
    );

    const isCustomTradition = almanacSystem !== 'auto' && activeSys !== countryDefaultSys;

    const availableLangs = useMemo(
      () => getLanguagesForCountry(country.code, activeSys),
      [country.code, activeSys]
    );

    const effectiveLang = useMemo(() => {
      if (availableLangs.some((l) => l.code === almanacLang)) return almanacLang;
      return 'en';
    }, [availableLangs, almanacLang]);

    const langMeta = ALL_LANGUAGES[effectiveLang] || ALL_LANGUAGES.en;
    const isNonLatin = Boolean(langMeta.isNonLatin);
    const isRTL = Boolean(langMeta.isRTL);
    const strings = useMemo(() => getAlmanacStrings(effectiveLang), [effectiveLang]);

    const cities = useMemo(() => COUNTRY_CITIES[country.code] || [], [country.code]);
    const activeCity = useMemo(() => {
      if (cities.length === 0) return null;
      return cities.find((c) => c.id === selectedCityId) || cities[0];
    }, [cities, selectedCityId]);

    // Quick-tap strip shows active city + top 5 cities cleanly (zero clutter)
    const quickCities = useMemo(() => {
      const top = cities.slice(0, 5);
      if (activeCity && !top.some((c) => c.id === activeCity.id)) {
        return [activeCity, ...top.slice(0, 4)];
      }
      return top;
    }, [cities, activeCity]);

    const filteredCities = useMemo(() => {
      const q = cityQuery.trim().toLowerCase();
      if (!q) return cities;
      return cities.filter((c) => c.name.toLowerCase().includes(q) || c.tzLabel.toLowerCase().includes(q));
    }, [cities, cityQuery]);

    // Anchor daily Panchang & Muhurta timings cleanly to local 06:00 AM (Udaya / Sunrise)
    // of the displayed activeDate in the selected city/country timezone, so Sunrise, Rahu Kaal,
    // Moonrise, and Udaya Tithi never drift to the previous or next day when spinning the dial.
    const almanacJdUT = useMemo(() => {
      const localSixAmNaive = AstronomyEngine.dateToJDE(
        activeDate.year,
        activeDate.month,
        activeDate.day,
        6,
        true,
        country.gregorianAdoption
      );
      const offsetMins = getEffectiveOffsetMinsForJD(localSixAmNaive, country, useUTC, activeCity);
      return localSixAmNaive - offsetMins / 1440;
    }, [activeDate.year, activeDate.month, activeDate.day, country, useUTC, activeCity]);

    const report = useMemo(
      () =>
        visible
          ? computeDailyAlmanac(almanacJdUT, country, useUTC, almanacSystem, activeCity)
          : null,
      [visible, almanacJdUT, country, useUTC, almanacSystem, activeCity]
    );

    const upcomingDays = useMemo(() => {
      if (!visible || tab !== 'upcoming') return [];
      const list =
        upcomingScope === 'year'
          ? computeYearAuspiciousDays(activeDate.year, almanacJdUT, country, activeSys, useUTC, activeCity)
          : computeUpcomingAlmanacDays(almanacJdUT, country, useUTC, activeSys, activeCity, 45);
      return auspiciousOnly ? list.filter((e) => e.isAuspicious) : list;
    }, [visible, tab, upcomingScope, auspiciousOnly, activeDate.year, almanacJdUT, country, useUTC, activeSys, activeCity]);

    const majorTransits = useMemo(() => {
      if (!visible || tab !== 'upcoming') return [];
      if (activeSys !== 'indian' && activeSys !== 'thai' && activeSys !== 'western') return [];
      const mode: 'sidereal' | 'tropical' = activeSys === 'western' ? 'tropical' : 'sidereal';
      return computeNextMajorTransits(almanacJdUT, country, useUTC, mode, activeCity);
    }, [visible, tab, activeSys, almanacJdUT, country, useUTC, activeCity]);

    // Auto-select Sidereal (Lahiri) for Indian/Thai traditions, Tropical for Western/others
    useEffect(() => {
      if (visible) {
        setZodiacMode(activeSys === 'indian' || activeSys === 'thai' ? 'sidereal' : 'tropical');
        setTraditionPickerOpen(false);
        setCityPickerOpen(false);
        setLangPickerOpen(false);
        setCityQuery('');
      }
    }, [visible, activeSys]);

    const retroPlanets = useMemo(
      () =>
        report
          ? report.ephemeris
              .filter((b) => b.retrograde && b.id !== 'rahu' && b.id !== 'ketu')
              .map((b) => `${b.symbol} ${b.name} ℞`)
          : [],
      [report]
    );

    const regionalSolarMonth = useMemo(
      () => (report ? getRegionalSolarMonth(effectiveLang, report.siderealSunSignIdx) : null),
      [report, effectiveLang]
    );

    const headerTitle = useMemo(() => {
      if (activeSys === 'indian') return strings.headerVedic;
      if (activeSys === 'chinese' || activeSys === 'japanese') return strings.headerLunisolar;
      if (activeSys === 'islamic') return strings.headerHijri;
      if (activeSys === 'hebrew') return strings.headerHebrew;
      if (activeSys === 'thai') return strings.headerThai;
      return strings.headerWestern;
    }, [activeSys, strings]);

    const activeTraditionBadge = useMemo(() => {
      const opt = SYSTEM_OPTIONS.find((o) => o.id === activeSys);
      return opt ? opt.shortLabel : '✦ Western';
    }, [activeSys]);

    const dateHeader = `${activeWeekday} · ${MONTH_NAMES[activeDate.month - 1]} ${activeDate.day}, ${activeDate.year} AD`;
    const locationHeader = activeCity
      ? `${activeCity.name}, ${formatCountryShort(country)}`
      : formatCountryShort(country);

    // Non-Latin typography safety: avoid MONO_FONT on Indic/Arabic/CJK labels so matras never clip
    const labelTextStyle = useMemo(
      () => [
        styles.cardLabel,
        isNonLatin && { fontFamily: undefined, fontSize: 10.5, letterSpacing: 0, lineHeight: 15 },
        isRTL && { textAlign: 'right' as const },
      ],
      [isNonLatin, isRTL]
    );

    const sectionTitleStyle = useMemo(
      () => [
        styles.sectionTitle,
        isNonLatin && { fontFamily: undefined, fontSize: 10.5, letterSpacing: 0, lineHeight: 16 },
        isRTL && { textAlign: 'right' as const },
      ],
      [isNonLatin, isRTL]
    );

    const cardValueStyle = useMemo(
      () => [
        styles.cardValue,
        isNonLatin && { fontFamily: undefined, lineHeight: 20 },
        isRTL && { textAlign: 'right' as const },
      ],
      [isNonLatin, isRTL]
    );

    const timingKeyStyle = useMemo(
      () => [
        styles.timingKey,
        isNonLatin && { lineHeight: 18 },
        isRTL && { textAlign: 'right' as const },
      ],
      [isNonLatin, isRTL]
    );

    const handleShareReport = () => {
      if (!report) return;
      const grahaLines = report.ephemeris
        .slice(0, 7)
        .map(
          (b) =>
            `${b.symbol} ${zodiacMode === 'sidereal' ? b.vedicName : b.name}: ${
              zodiacMode === 'sidereal'
                ? `${b.degMinSidereal} ${b.vedicSign.split(' ')[0]} (${b.nakshatra} P${b.pada})`
                : `${b.degMinTropical} ${b.tropicalSign}`
            }${b.retrograde ? ' ℞' : ''}`
        )
        .join('\n');

      const extraLines: string[] = [];
      if (regionalSolarMonth) extraLines.push(`${strings.solarMonthLabel}: ${regionalSolarMonth}`);
      if (report.grahanInfo) {
        extraLines.push(
          `⚠️ ${report.grahanInfo.title} · Peak ${report.grahanInfo.peakTimeStr} · Sutak starts ${report.grahanInfo.sutakStartStr}`
        );
      }

      const fallbackText = `${extraLines.length > 0 ? extraLines.join('\n') + '\n' : ''}${strings.tithi}: ${report.paksha} ${report.tithiName} (${strings.endsAt} ${report.tithiEndStr})\n${strings.nakshatra}: ${report.nakshatraName} Pada ${report.nakshatraPada} (${strings.endsAt} ${report.nakshatraEndStr})\n${strings.yoga}: ${report.yogaName} · ${strings.karana}: ${report.karanaName}\n${strings.sunriseSunset}: ${report.sunriseStr} · ${report.sunsetStr}\n${strings.rahuKaal}: ${report.rahuKaalStr}\n${strings.abhijit}: ${report.abhijitStr}\n\n${grahaLines}`;

      const rows: VisualCardRow[] = [];
      if (report.grahanInfo) {
        rows.push({
          label: `🌘 ${strings.grahanAlert}`,
          value: `${report.grahanInfo.title} · Peak ${report.grahanInfo.peakTimeStr} · Sutak ${report.grahanInfo.sutakStartStr}`,
          highlightColor: COLORS.solar,
        });
      }
      if (regionalSolarMonth) {
        rows.push({
          label: strings.solarMonthLabel,
          value: regionalSolarMonth,
          highlightColor: COLORS.season,
        });
      }
      if (tab === 'ephemeris') {
        const padaWord = getLocalizedPada(effectiveLang);
        for (const b of report.ephemeris.slice(0, 7)) {
          rows.push({
            label: `${b.symbol} ${zodiacMode === 'sidereal' ? `${b.vedicName} (${b.name})` : b.name}${b.retrograde ? ' ℞' : ''}`,
            value:
              zodiacMode === 'sidereal'
                ? `${b.degMinSidereal} ${getLocalizedRashi(effectiveLang, b.siderealSignIdx, b.vedicSign)} · ${getLocalizedNakshatra(effectiveLang, b.nakshatraIdx, b.nakshatra)} · ${padaWord} ${b.pada}`
                : `${b.degMinTropical} ${getLocalizedRashi(effectiveLang, b.tropicalSignIdx, b.tropicalSign)}`,
            highlightColor: b.retrograde ? COLORS.solar : '#FFFFFF',
          });
        }
      } else if (activeSys === 'indian') {
        const padaWord = getLocalizedPada(effectiveLang);
        rows.push(
          { label: `${strings.tithi} (${getLocalizedPaksha(effectiveLang, report.tithiIdx < 15)})`, value: `${getLocalizedTithi(effectiveLang, report.tithiIdx, report.tithiName)} · ${strings.endsAt} ${report.tithiEndStr}` },
          { label: strings.nakshatra, value: `${getLocalizedNakshatra(effectiveLang, report.nakshatraIdx, report.nakshatraName)} · ${padaWord} ${report.nakshatraPada} · ${strings.endsAt} ${report.nakshatraEndStr}` },
          { label: `${strings.yoga} · ${strings.karana}`, value: `${getLocalizedYoga(effectiveLang, report.yogaIdx, report.yogaName)} · ${getLocalizedKarana(effectiveLang, report.karanaName)}` },
          { label: strings.sunriseSunset, value: `${report.sunriseStr}  ·  ${report.sunsetStr}`, highlightColor: COLORS.gold },
          { label: strings.abhijit, value: report.abhijitStr, highlightColor: COLORS.success },
          { label: strings.rahuKaal, value: report.rahuKaalStr, highlightColor: COLORS.solar }
        );
      } else if (activeSys === 'chinese' || activeSys === 'japanese') {
        rows.push(
          { label: strings.solarTerm, value: report.solarTerm24, highlightColor: COLORS.gold },
          { label: strings.lunarCycle, value: `${report.moonAgeDays} · ${report.paksha}` },
          { label: strings.sunSign, value: `${report.ephemeris[0].tropicalSign} (${report.ephemeris[0].degMinTropical})` },
          { label: strings.sunriseSunset, value: `${report.sunriseStr}  ·  ${report.sunsetStr}` }
        );
      } else if (activeSys === 'islamic') {
        rows.push(
          { label: strings.hilalStatus, value: report.hilalStatus, highlightColor: COLORS.gold },
          { label: strings.sunriseShuruq, value: report.sunriseStr },
          { label: strings.sunsetMaghrib, value: report.sunsetStr },
          { label: strings.dayLengthNoon, value: `${report.dayLengthStr} · ${report.solarNoonStr}` }
        );
      } else {
        rows.push(
          { label: strings.sunSign, value: `${report.ephemeris[0].tropicalSign} (${report.ephemeris[0].degMinTropical})` },
          { label: strings.moonSign, value: `${report.ephemeris[1].tropicalSign} (${report.ephemeris[1].degMinTropical})` },
          { label: strings.retrogradeStatus, value: retroPlanets.length > 0 ? retroPlanets.join(' · ') : strings.allDirect, highlightColor: retroPlanets.length > 0 ? COLORS.solar : COLORS.success },
          { label: strings.sunriseSunset, value: `${report.sunriseStr}  ·  ${report.sunsetStr}` }
        );
      }

      shareVisualCard(
        cardCaptureRef,
        {
          badge: `${activeTraditionBadge} · ${report.ayanamsaStr}`,
          title: headerTitle,
          subtitle: `${dateHeader} · ${locationHeader}`,
          accentColor: report.grahanInfo ? COLORS.solar : COLORS.gold,
          rows,
          footerNote: report.festivalHighlight || report.culturalSummary || undefined,
          fileName: `millennia-almanac-${activeDate.year}-${activeDate.month}-${activeDate.day}`,
          fallbackText,
        },
        onShare,
        onShowToast
      );
    };

    const handleExportPdf = () => {
      if (!report) return;
      if (!isPro) {
        onOpenPaywall();
        return;
      }
      exportAlmanacPdf({
        tab,
        headerTitle,
        dateHeader,
        locationHeader,
        activeSys,
        zodiacMode,
        langCode: effectiveLang,
        strings,
        report,
        regionalSolarMonth,
        upcomingScope,
        auspiciousOnly,
        year: activeDate.year,
        upcomingDays,
        majorTransits,
        onShowToast,
      });
    };

    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close almanac" />
          <View ref={cardCaptureRef} collapsable={false} style={styles.modalCard}>
            {/* HEADER WITH EXPLICIT 1-TAP BACK TO DIAL & SHARE (ALWAYS ENGLISH FOR UNIVERSAL CLARITY) */}
            <View style={styles.modalHeader}>
              <TouchableOpacity
                onPress={onClose}
                hitSlop={HIT_SLOP}
                style={styles.backPillBtn}
                accessibilityLabel="Back to astrolabe dial"
              >
                <Text style={styles.backPillText}>← Dial</Text>
              </TouchableOpacity>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  style={[
                    styles.modalTitle,
                    isNonLatin && { fontFamily: undefined, fontSize: 12, letterSpacing: 0, lineHeight: 18 },
                  ]}
                  numberOfLines={2}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                >
                  {headerTitle}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 2 }}>
                  <Text
                    style={[styles.modalSub, { marginTop: 0 }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                  >
                    {dateHeader}
                  </Text>
                  {cities.length > 0 ? (
                    <TouchableOpacity
                      onPress={() => {
                        setTraditionPickerOpen(false);
                        setLangPickerOpen(false);
                        setCityPickerOpen((v) => !v);
                      }}
                      hitSlop={HIT_SLOP}
                      style={[styles.headerCityChip, cityPickerOpen && styles.cityPillActive]}
                    >
                      <Text style={styles.headerCityText} numberOfLines={1}>
                        {`📍 ${locationHeader} ${cityPickerOpen ? '▴' : '▾'}`}
                      </Text>
                    </TouchableOpacity>
                  ) : onOpenCountryPicker ? (
                    <TouchableOpacity
                      onPress={onOpenCountryPicker}
                      hitSlop={HIT_SLOP}
                      style={styles.headerCityChip}
                    >
                      <Text style={styles.headerCityText} numberOfLines={1}>
                        {`📍 ${locationHeader} · Pick Country ▾`}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <Text style={[styles.modalSub, { marginTop: 0 }]} numberOfLines={1}>
                      {`· ${locationHeader}`}
                    </Text>
                  )}
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <TouchableOpacity onPress={handleExportPdf} hitSlop={HIT_SLOP} style={styles.shareMiniBtn} accessibilityLabel="Export Almanac PDF">
                  <Text style={styles.shareMiniText}>{isPro ? 'PDF' : 'PDF · Pro'}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleShareReport} hitSlop={HIT_SLOP} style={styles.shareMiniBtn} accessibilityLabel="Share Almanac">
                  <Text style={styles.shareMiniText}>Share</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* ROW 1: CLEAN FULL-WIDTH 3-TAB iOS SEGMENTED BAR */}
            <View style={styles.segTrack}>
              <TouchableOpacity
                onPress={() => {
                  setTab('almanac');
                  setTraditionPickerOpen(false);
                  setCityPickerOpen(false);
                  setLangPickerOpen(false);
                }}
                hitSlop={HIT_SLOP}
                style={[styles.segOption, !traditionPickerOpen && !cityPickerOpen && !langPickerOpen && tab === 'almanac' && styles.segOptionActive]}
              >
                <Text
                  style={[
                    styles.segText,
                    isNonLatin && { lineHeight: 16 },
                    !traditionPickerOpen && !cityPickerOpen && !langPickerOpen && tab === 'almanac' && styles.segTextActive,
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.78}
                >
                  {activeSys === 'indian'
                    ? strings.panchangTab
                    : activeSys === 'chinese' || activeSys === 'japanese'
                      ? strings.lunisolarTab
                      : activeSys === 'islamic'
                        ? strings.hijriTab
                        : strings.skyTab}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setTab('ephemeris');
                  setTraditionPickerOpen(false);
                  setCityPickerOpen(false);
                  setLangPickerOpen(false);
                }}
                hitSlop={HIT_SLOP}
                style={[styles.segOption, !traditionPickerOpen && !cityPickerOpen && !langPickerOpen && tab === 'ephemeris' && styles.segOptionActive]}
              >
                <Text
                  style={[
                    styles.segText,
                    isNonLatin && { lineHeight: 16 },
                    !traditionPickerOpen && !cityPickerOpen && !langPickerOpen && tab === 'ephemeris' && styles.segTextActive,
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.78}
                >
                  {strings.ephemerisTab}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setTab('upcoming');
                  setTraditionPickerOpen(false);
                  setCityPickerOpen(false);
                  setLangPickerOpen(false);
                }}
                hitSlop={HIT_SLOP}
                style={[styles.segOption, !traditionPickerOpen && !cityPickerOpen && !langPickerOpen && tab === 'upcoming' && styles.segOptionActive]}
              >
                <Text
                  style={[
                    styles.segText,
                    !traditionPickerOpen && !cityPickerOpen && !langPickerOpen && tab === 'upcoming' && styles.segTextActive,
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.78}
                >
                  ✦ Upcoming
                </Text>
              </TouchableOpacity>
            </View>

            {/* ROW 2: COMPACT DATE CONTROLS + TRADITION & LANGUAGE DROPDOWNS */}
            <View style={styles.controlBar}>
              {tab !== 'upcoming' ? (
                <View style={styles.compactDateGroup}>
                  <TouchableOpacity onPress={() => onStepDay(-1)} hitSlop={HIT_SLOP} style={styles.compactArrowBtn} accessibilityLabel="Previous day">
                    <Text style={styles.compactArrowText}>‹</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={onJumpToday} hitSlop={HIT_SLOP} style={styles.compactTodayBtn}>
                    <Text style={styles.compactTodayText}>Today</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => onStepDay(1)} hitSlop={HIT_SLOP} style={styles.compactArrowBtn} accessibilityLabel="Next day">
                    <Text style={styles.compactArrowText}>›</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={{ flex: 1 }} />
              )}

              <View style={styles.compactDropdownGroup}>
                <TouchableOpacity
                  onPress={() => {
                    setCityPickerOpen(false);
                    setLangPickerOpen(false);
                    setTraditionPickerOpen((prev) => !prev);
                  }}
                  hitSlop={HIT_SLOP}
                  style={[styles.compactDropdown, traditionPickerOpen && styles.filterPillActive]}
                >
                  <Text
                    style={[styles.compactDropdownText, isNonLatin && { lineHeight: 15 }]}
                    numberOfLines={1}
                  >
                    {`${activeTraditionBadge} ${traditionPickerOpen ? '▴' : '▾'}`}
                  </Text>
                </TouchableOpacity>

                {availableLangs.length > 1 && (
                  <TouchableOpacity
                    onPress={() => {
                      setCityPickerOpen(false);
                      setTraditionPickerOpen(false);
                      setLangPickerOpen((prev) => !prev);
                    }}
                    hitSlop={HIT_SLOP}
                    style={[styles.compactDropdown, langPickerOpen && styles.filterPillActive]}
                  >
                    <Text
                      style={[styles.compactDropdownText, langMeta.isNonLatin && { lineHeight: 15 }]}
                      numberOfLines={1}
                    >
                      {`🌐 ${langMeta.nativeLabel} ${langPickerOpen ? '▴' : '▾'}`}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* 1-TAP RESET BANNER WHENEVER TRADITION DIFFERS FROM COUNTRY */}
            {isCustomTradition && !traditionPickerOpen && !langPickerOpen && (
              <View style={styles.overrideBanner}>
                <Text style={styles.overrideText} numberOfLines={1}>
                  {`${activeTraditionBadge} · ${activeCity ? `${activeCity.name} (${activeCity.tzLabel})` : formatCountryShort(country)}`}
                </Text>
                <TouchableOpacity
                  onPress={() => onChangeSystem('auto')}
                  hitSlop={HIT_SLOP}
                  style={styles.resetChip}
                >
                  <Text style={[styles.resetChipText, isNonLatin && { lineHeight: 15 }]}>
                    {`${strings.resetToCountry} ${country.code === 'GLOBAL' ? 'Global' : country.name}`}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* CLEAN INLINE LANGUAGE PICKER (replaces 11-pill horizontal strip) */}
            {langPickerOpen && !traditionPickerOpen && !cityPickerOpen && (
              <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
                <Text style={sectionTitleStyle}>SELECT LANGUAGE</Text>
                {availableLangs.map((lang) => {
                  const active = lang.code === effectiveLang;
                  return (
                    <TouchableOpacity
                      key={lang.code}
                      onPress={() => {
                        onChangeLang(lang.code);
                        setLangPickerOpen(false);
                      }}
                      style={[styles.listRow, active && styles.listRowActive]}
                    >
                      <Text
                        style={[
                          styles.grahaName,
                          lang.isNonLatin && { lineHeight: 20 },
                          active && { color: COLORS.gold },
                          { flex: 1 },
                        ]}
                      >
                        {lang.nativeLabel}
                      </Text>
                      {active && <Text style={{ color: COLORS.gold, fontWeight: '700' }}>✓</Text>}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {/* INLINE SEARCHABLE CITY PICKER (triggered via header 📍 City chip, 100% offline) */}
            {cityPickerOpen && !traditionPickerOpen && !langPickerOpen && (
              <View style={styles.cityPickerBox}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <TextInput
                    value={cityQuery}
                    onChangeText={setCityQuery}
                    placeholder={strings.searchCityPlaceholder}
                    placeholderTextColor={COLORS.muted}
                    style={[styles.citySearchInput, { flex: 1, marginBottom: 0 }]}
                    autoCorrect={false}
                  />
                  {onOpenCountryPicker && (
                    <TouchableOpacity
                      onPress={() => {
                        setCityPickerOpen(false);
                        onOpenCountryPicker();
                      }}
                      hitSlop={HIT_SLOP}
                      style={styles.headerCityChip}
                    >
                      <Text style={styles.headerCityText}>🌍 Country</Text>
                    </TouchableOpacity>
                  )}
                </View>
                <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
                  {filteredCities.length === 0 && (
                    <Text style={styles.nearestCityHint}>
                      {`Not listed — please select the nearest major city in ${country.name} below (accurate within a few minutes).`}
                    </Text>
                  )}
                  {(filteredCities.length > 0 ? filteredCities : cities).map((c) => {
                    const active = activeCity?.id === c.id;
                    return (
                      <TouchableOpacity
                        key={c.id}
                        onPress={() => {
                          Keyboard.dismiss();
                          onChangeCity(c.id);
                          setCityPickerOpen(false);
                          setCityQuery('');
                        }}
                        style={[styles.listRow, active && styles.listRowActive]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.grahaName, active && { color: COLORS.gold }]}>{c.name}</Text>
                          <Text style={styles.grahaSub}>
                            {`${Math.abs(c.lat).toFixed(2)}°${c.lat >= 0 ? 'N' : 'S'}, ${Math.abs(c.lon).toFixed(2)}°${c.lon >= 0 ? 'E' : 'W'} · ${c.tzLabel}`}
                          </Text>
                        </View>
                        {active && <Text style={{ color: COLORS.gold, fontWeight: '700' }}>✓</Text>}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {/* INLINE ALMANAC STYLE PICKER (1-TAP DROPDOWN) */}
            {traditionPickerOpen && (
              <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
                <View style={styles.styleContextBox}>
                  <Text style={styles.styleContextLoc} numberOfLines={1}>
                    {`📍 Location: ${locationHeader} (sets Sunrise & Timezone)`}
                  </Text>
                  <Text style={styles.styleContextHint}>
                    Choose which Almanac style to read for your location:
                  </Text>
                </View>
                {SYSTEM_OPTIONS.map((opt) => {
                  const active = almanacSystem === opt.id;
                  const cleanCountryName = country.code === 'GLOBAL' ? 'Global' : country.name;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      onPress={() => {
                        onChangeSystem(opt.id);
                        setTraditionPickerOpen(false);
                        setTab('almanac');
                      }}
                      style={[styles.listRow, active && styles.listRowActive]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.grahaName, active && { color: COLORS.gold }]}>
                          {opt.id === 'auto'
                            ? `${strings.autoMatchCountry.replace(/\s*\([^)]*\)/g, '')} · ${cleanCountryName}`
                            : opt.label}
                        </Text>
                        <Text style={styles.grahaSub}>{opt.desc}</Text>
                      </View>
                      {active && <Text style={{ color: COLORS.gold, fontWeight: '700' }}>✓</Text>}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {report && !traditionPickerOpen && !cityPickerOpen && !langPickerOpen && tab === 'almanac' && (
              <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
                {/* GRAHAN (ECLIPSE) & SUTAK ALERT BANNER */}
                {report.grahanInfo && (
                  <View style={styles.grahanBanner}>
                    <Text style={[styles.grahanTitle, isNonLatin && { fontFamily: undefined, lineHeight: 18 }]}>
                      🌘 {strings.grahanAlert} · {report.grahanInfo.title}
                    </Text>
                    <Text style={styles.grahanMeta}>
                      {`Peak: ${report.grahanInfo.peakTimeStr}  ·  Sutak (${report.grahanInfo.sutakHours}h): ${report.grahanInfo.sutakStartStr}`}
                    </Text>
                    <Text style={styles.grahanSub}>
                      {report.grahanInfo.visibleInCountry
                        ? `✓ ${report.grahanInfo.visibilityLabel} (Sutak Observed)`
                        : `ℹ ${report.grahanInfo.visibilityLabel}`}
                    </Text>
                  </View>
                )}

                {report.festivalHighlight && (
                  <View style={styles.festivalBanner}>
                    <Text style={styles.festivalText}>✦ {report.festivalHighlight}</Text>
                  </View>
                )}

                {regionalSolarMonth && (
                  <View style={styles.solarMonthBanner}>
                    <Text style={[styles.solarMonthKey, isNonLatin && { fontFamily: undefined, lineHeight: 16 }]}>
                      {strings.solarMonthLabel}
                    </Text>
                    <Text style={styles.solarMonthVal}>{regionalSolarMonth}</Text>
                  </View>
                )}

                {report.culturalSummary && (
                  <View style={styles.culturalBanner}>
                    <Text style={[styles.culturalLabel, isNonLatin && { fontFamily: undefined, lineHeight: 16 }]}>
                      {activeSys === 'indian'
                        ? report.culturalSummary.replace(/\s*·\s*(Shukla|Krishna)\s+Tithi\s+\d+$/i, '')
                        : localizeCulturalSummary(effectiveLang, report.culturalSummary)}
                    </Text>
                  </View>
                )}

                {/* COUNTRY-NATIVE ALMANAC GRID */}
                {activeSys === 'indian' ? (
                  <>
                    <Text style={sectionTitleStyle}>
                      {`${strings.vedicPanchangSection} · ${report.ayanamsaDegMin} (${getLocalizedLahiri(effectiveLang)})`}
                    </Text>
                    <View style={styles.grid}>
                      <View style={styles.gridCard}>
                        <Text style={labelTextStyle}>
                          {`${strings.tithi} (${getLocalizedPaksha(effectiveLang, report.tithiIdx < 15)})`}
                        </Text>
                        <Text style={cardValueStyle}>
                          {getLocalizedTithi(effectiveLang, report.tithiIdx, report.tithiName)}
                        </Text>
                        <Text style={styles.cardSub}>
                          {strings.endsAt} {report.tithiEndStr}
                        </Text>
                      </View>
                      <View style={styles.gridCard}>
                        <Text style={labelTextStyle}>{strings.nakshatra}</Text>
                        <Text style={cardValueStyle}>
                          {`${getLocalizedNakshatra(effectiveLang, report.nakshatraIdx, report.nakshatraName)} · ${getLocalizedPada(effectiveLang)} ${report.nakshatraPada}`}
                        </Text>
                        <Text style={styles.cardSub}>
                          {strings.endsAt} {report.nakshatraEndStr}
                        </Text>
                      </View>
                      <View style={styles.gridCard}>
                        <Text style={labelTextStyle}>{strings.yoga}</Text>
                        <Text style={cardValueStyle}>
                          {getLocalizedYoga(effectiveLang, report.yogaIdx, report.yogaName)}
                        </Text>
                        <Text style={styles.cardSub}>
                          {strings.endsAt} {report.yogaEndStr}
                        </Text>
                      </View>
                      <View style={styles.gridCard}>
                        <Text style={labelTextStyle}>{strings.karana}</Text>
                        <Text style={cardValueStyle}>
                          {getLocalizedKarana(effectiveLang, report.karanaName)}
                        </Text>
                        <Text style={styles.cardSub}>
                          {strings.moonAgeLabel}: {report.moonAgeDays}
                        </Text>
                      </View>
                      <View style={styles.gridCard}>
                        <Text style={labelTextStyle}>{strings.chandraRashi}</Text>
                        <Text style={cardValueStyle}>
                          {getLocalizedRashi(effectiveLang, report.moonRashiIdx, report.moonRashi.split(' ')[0])}
                        </Text>
                        <Text style={styles.cardSub}>
                          {effectiveLang === 'en'
                            ? report.moonRashi.match(/\(([^)]+)\)/)?.[1] || report.moonRashi
                            : report.moonRashi}
                        </Text>
                      </View>
                      <View style={styles.gridCard}>
                        <Text style={labelTextStyle}>{strings.suryaRashi}</Text>
                        <Text style={cardValueStyle}>
                          {getLocalizedRashi(effectiveLang, report.siderealSunSignIdx, report.sunRashi.split(' ')[0])}
                        </Text>
                        <Text style={styles.cardSub}>
                          {effectiveLang === 'en'
                            ? report.sunRashi.match(/\(([^)]+)\)/)?.[1] || report.sunRashi
                            : report.sunRashi}
                        </Text>
                      </View>
                    </View>

                    <Text style={[sectionTitleStyle, { marginTop: 12 }]}>
                      {`${strings.sunMuhurtaSection} · ${report.locationLabel}`}
                    </Text>
                    <View style={styles.timingBox}>
                      <View style={styles.timingRow}>
                        <Text style={timingKeyStyle}>{strings.sunriseSunset}</Text>
                        <Text style={styles.timingVal}>{`${report.sunriseStr}  ·  ${report.sunsetStr}`}</Text>
                      </View>
                      <View style={styles.timingRow}>
                        <Text style={timingKeyStyle}>{strings.moonriseMoonset}</Text>
                        <Text style={styles.timingVal}>{`${report.moonriseStr}  ·  ${report.moonsetStr}`}</Text>
                      </View>
                      <View style={styles.timingRow}>
                        <Text style={[timingKeyStyle, { color: COLORS.success }]}>{strings.brahmaMuhurat}</Text>
                        <Text style={[styles.timingVal, { color: COLORS.success }]}>{report.brahmaMuhuratStr}</Text>
                      </View>
                      <View style={styles.timingRow}>
                        <Text style={[timingKeyStyle, { color: COLORS.success }]}>{strings.abhijit}</Text>
                        <Text style={[styles.timingVal, { color: COLORS.success }]}>{report.abhijitStr}</Text>
                      </View>
                      <View style={styles.timingRow}>
                        <Text style={[timingKeyStyle, { color: COLORS.solar }]}>{strings.rahuKaal}</Text>
                        <Text style={[styles.timingVal, { color: COLORS.solar }]}>{report.rahuKaalStr}</Text>
                      </View>
                      <View style={styles.timingRow}>
                        <Text style={timingKeyStyle}>{strings.yamaganda}</Text>
                        <Text style={styles.timingVal}>{report.yamagandaStr}</Text>
                      </View>
                      <View style={styles.timingRow}>
                        <Text style={timingKeyStyle}>{strings.gulikaKaal}</Text>
                        <Text style={styles.timingVal}>{report.gulikaKaalStr}</Text>
                      </View>
                      <Text style={[styles.basisNote, isNonLatin && { lineHeight: 15 }, isRTL && { textAlign: 'right' }]}>
                        {`ℹ ${strings.sunriseBasisNote} (${report.locationLabel})`}
                      </Text>
                    </View>
                  </>
                ) : activeSys === 'chinese' || activeSys === 'japanese' ? (
                  <>
                    <Text style={sectionTitleStyle}>{strings.eastAsianSection}</Text>
                    <View style={styles.grid}>
                      <View style={styles.gridCard}>
                        <Text style={labelTextStyle}>{strings.solarTerm}</Text>
                        <Text style={cardValueStyle}>
                          {getLocalizedSolarTerm(effectiveLang, report.solarTermIdx, report.solarTerm24.split(' ')[0])}
                        </Text>
                        <Text style={styles.cardSub}>
                          {report.solarTerm24.match(/\(([^)]+)\)/)?.[1] || report.solarTerm24}
                        </Text>
                      </View>
                      <View style={styles.gridCard}>
                        <Text style={labelTextStyle}>{strings.lunarCycle}</Text>
                        <Text style={styles.cardValue}>{report.moonAgeDays}</Text>
                        <Text style={styles.cardSub}>
                          {report.paksha === 'Shukla Paksha' ? 'Waxing Moon' : 'Waning Moon'}
                        </Text>
                      </View>
                      <View style={styles.gridCard}>
                        <Text style={labelTextStyle}>{strings.sunSign}</Text>
                        <Text style={cardValueStyle}>
                          {getLocalizedRashi(effectiveLang, report.ephemeris[0].tropicalSignIdx, report.ephemeris[0].tropicalSign)}
                        </Text>
                        <Text style={styles.cardSub}>{report.ephemeris[0].degMinTropical}</Text>
                      </View>
                      <View style={styles.gridCard}>
                        <Text style={labelTextStyle}>{strings.moonSign}</Text>
                        <Text style={cardValueStyle}>
                          {getLocalizedRashi(effectiveLang, report.ephemeris[1].tropicalSignIdx, report.ephemeris[1].tropicalSign)}
                        </Text>
                        <Text style={styles.cardSub}>{report.ephemeris[1].degMinTropical}</Text>
                      </View>
                    </View>

                    <Text style={[sectionTitleStyle, { marginTop: 12 }]}>
                      {`${strings.solarTimingsSection} (${report.locationLabel})`}
                    </Text>
                    <View style={styles.timingBox}>
                      <View style={styles.timingRow}>
                        <Text style={timingKeyStyle}>{strings.sunriseSunset}</Text>
                        <Text style={styles.timingVal}>{`${report.sunriseStr}  ·  ${report.sunsetStr}`}</Text>
                      </View>
                      <View style={styles.timingRow}>
                        <Text style={timingKeyStyle}>{strings.moonriseMoonset}</Text>
                        <Text style={styles.timingVal}>{`${report.moonriseStr}  ·  ${report.moonsetStr}`}</Text>
                      </View>
                      <View style={styles.timingRow}>
                        <Text style={timingKeyStyle}>{strings.dayLengthNoon}</Text>
                        <Text style={styles.timingVal}>{`${report.dayLengthStr}  ·  ${report.solarNoonStr}`}</Text>
                      </View>
                    </View>
                  </>
                ) : activeSys === 'islamic' ? (
                  <>
                    <Text style={sectionTitleStyle}>{strings.islamicSection}</Text>
                    <View style={styles.grid}>
                      <View style={[styles.gridCard, { width: '100%' }]}>
                        <Text style={labelTextStyle}>{strings.hilalStatus}</Text>
                        <Text style={styles.cardValue}>{report.hilalStatus}</Text>
                        <Text style={styles.cardSub}>
                          {strings.moonAgeLabel}: {report.moonAgeDays}
                        </Text>
                      </View>
                      <View style={styles.gridCard}>
                        <Text style={labelTextStyle}>{strings.sunriseShuruq}</Text>
                        <Text style={styles.cardValue}>{report.sunriseStr}</Text>
                        <Text style={styles.cardSub}>{report.locationLabel}</Text>
                      </View>
                      <View style={styles.gridCard}>
                        <Text style={labelTextStyle}>{strings.sunsetMaghrib}</Text>
                        <Text style={styles.cardValue}>{report.sunsetStr}</Text>
                        <Text style={styles.cardSub}>{report.locationLabel}</Text>
                      </View>
                    </View>

                    <Text style={[sectionTitleStyle, { marginTop: 12 }]}>
                      {`${strings.solarTimingsSection} (${report.locationLabel})`}
                    </Text>
                    <View style={styles.timingBox}>
                      <View style={styles.timingRow}>
                        <Text style={timingKeyStyle}>{strings.moonriseMoonset}</Text>
                        <Text style={styles.timingVal}>{`${report.moonriseStr}  ·  ${report.moonsetStr}`}</Text>
                      </View>
                      <View style={styles.timingRow}>
                        <Text style={timingKeyStyle}>{strings.dayLengthNoon}</Text>
                        <Text style={styles.timingVal}>{`${report.dayLengthStr}  ·  ${report.solarNoonStr}`}</Text>
                      </View>
                    </View>
                  </>
                ) : (
                  <>
                    <Text style={sectionTitleStyle}>
                      {activeSys === 'hebrew'
                        ? strings.headerHebrew
                        : activeSys === 'thai'
                          ? strings.headerThai
                          : strings.westernSection}
                    </Text>
                    <View style={styles.grid}>
                      <View style={styles.gridCard}>
                        <Text style={labelTextStyle}>{strings.sunSign}</Text>
                        <Text style={cardValueStyle}>
                          {getLocalizedRashi(effectiveLang, report.ephemeris[0].tropicalSignIdx, report.ephemeris[0].tropicalSign)}
                        </Text>
                        <Text style={styles.cardSub}>{report.ephemeris[0].degMinTropical}</Text>
                      </View>
                      <View style={styles.gridCard}>
                        <Text style={labelTextStyle}>{strings.moonSign}</Text>
                        <Text style={cardValueStyle}>
                          {getLocalizedRashi(effectiveLang, report.ephemeris[1].tropicalSignIdx, report.ephemeris[1].tropicalSign)}
                        </Text>
                        <Text style={styles.cardSub}>
                          {report.ephemeris[1].degMinTropical} · {report.moonAgeDays}
                        </Text>
                      </View>
                      <View style={[styles.gridCard, { width: '100%' }]}>
                        <Text style={labelTextStyle}>{strings.retrogradeStatus}</Text>
                        <Text style={styles.cardValue}>
                          {retroPlanets.length > 0 ? retroPlanets.join('  ·  ') : strings.allDirect}
                        </Text>
                      </View>
                    </View>

                    <Text style={[sectionTitleStyle, { marginTop: 12 }]}>
                      {`${strings.solarTimingsSection} (${report.locationLabel})`}
                    </Text>
                    <View style={styles.timingBox}>
                      <View style={styles.timingRow}>
                        <Text style={timingKeyStyle}>{strings.sunriseSunset}</Text>
                        <Text style={styles.timingVal}>{`${report.sunriseStr}  ·  ${report.sunsetStr}`}</Text>
                      </View>
                      <View style={styles.timingRow}>
                        <Text style={timingKeyStyle}>{strings.moonriseMoonset}</Text>
                        <Text style={styles.timingVal}>{`${report.moonriseStr}  ·  ${report.moonsetStr}`}</Text>
                      </View>
                      <View style={styles.timingRow}>
                        <Text style={timingKeyStyle}>{strings.dayLengthNoon}</Text>
                        <Text style={styles.timingVal}>{`${report.dayLengthStr}  ·  ${report.solarNoonStr}`}</Text>
                      </View>
                      <View style={styles.timingRow}>
                        <Text style={timingKeyStyle}>✦ {strings.nakshatra}</Text>
                        <Text style={styles.timingVal}>{`${getLocalizedNakshatra(effectiveLang, report.nakshatraIdx, report.nakshatraName)} · ${getLocalizedPada(effectiveLang)} ${report.nakshatraPada}`}</Text>
                      </View>
                    </View>
                    {country.code === 'GLOBAL' && (
                      <Text style={[styles.basisNote, { marginTop: 6 }]}>
                        Tap "Pick Country" above for your local city timings.
                      </Text>
                    )}
                  </>
                )}
              </ScrollView>
            )}

            {report && !traditionPickerOpen && !cityPickerOpen && !langPickerOpen && tab === 'upcoming' && (
              <>
                <View style={styles.zodiacToggleRow}>
                  <TouchableOpacity
                    onPress={() => setUpcomingScope('45d')}
                    style={[styles.filterPill, upcomingScope === '45d' && styles.filterPillActive]}
                  >
                    <Text style={[styles.filterText, upcomingScope === '45d' && { color: COLORS.gold }]}>
                      Next 45 Days
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      if (!isPro) {
                        onOpenPaywall();
                        return;
                      }
                      setUpcomingScope('year');
                    }}
                    style={[styles.filterPill, upcomingScope === 'year' && styles.filterPillActive]}
                  >
                    <Text style={[styles.filterText, upcomingScope === 'year' && { color: COLORS.gold }]}>
                      {`Full Year (${activeDate.year})${isPro ? '' : ' · Pro'}`}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setAuspiciousOnly((v) => !v)}
                    style={[styles.filterPill, auspiciousOnly && styles.auspiciousFilterActive]}
                  >
                    <Text style={[styles.filterText, auspiciousOnly && { color: COLORS.gold }]}>
                      {auspiciousOnly ? '✓ ✨ Auspicious Only' : '✨ Auspicious Only'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
                  {majorTransits.length > 0 && (
                    <View style={{ marginBottom: 12 }}>
                      <Text style={sectionTitleStyle}>
                        {getLocalizedTransitsHeader(effectiveLang, majorTransits[0].mode)}
                      </Text>
                      {majorTransits.map((tr) => {
                        const fromSign = getLocalizedRashi(effectiveLang, tr.fromSignIdx, RASHI_EN_SHORT[tr.fromSignIdx]);
                        const toSign = getLocalizedRashi(effectiveLang, tr.toSignIdx, RASHI_EN_SHORT[tr.toSignIdx]);
                        const transitionText = `${fromSign} → ${toSign} · ${tr.dateStr}`;
                        const isExpanded = expandedTransitId === tr.id;
                        const rashiImpacts =
                          isExpanded && tr.mode === 'sidereal'
                            ? computeRashiTransitImpacts(tr.id, tr.toSignIdx, effectiveLang)
                            : [];
                        return (
                          <View
                            key={tr.id}
                            style={[
                              styles.transitCard,
                              {
                                borderColor: 'rgba(232, 197, 123, 0.45)',
                                backgroundColor: 'rgba(232, 197, 123, 0.07)',
                              },
                            ]}
                          >
                            <View style={styles.transitMainRow}>
                              <View
                                style={[
                                  styles.auspiciousIconCircle,
                                  {
                                    borderColor: 'rgba(232, 197, 123, 0.55)',
                                    backgroundColor: 'rgba(232, 197, 123, 0.14)',
                                  },
                                ]}
                              >
                                <Text style={[styles.auspiciousIconText, { color: COLORS.gold }]}>{tr.symbol}</Text>
                              </View>
                              <View style={{ flex: 1, minWidth: 0 }}>
                                <View style={styles.grahaTop}>
                                  <Text style={[styles.upcomingBadge, { color: COLORS.gold }]}>
                                    {tr.mode === 'sidereal' ? 'PEYARCHI / GOCHAR' : 'SIGN SHIFT'}
                                  </Text>
                                  <Text style={styles.grahaSub}>{`+${tr.deltaDays}d`}</Text>
                                </View>
                                <Text style={[styles.grahaName, isNonLatin && { lineHeight: 19 }]}>
                                  {getLocalizedTransitTitle(effectiveLang, tr.id, tr.mode)}
                                </Text>
                                <Text style={[styles.grahaSub, isNonLatin && { fontFamily: undefined, lineHeight: 16 }]}>
                                  {transitionText}
                                </Text>
                              </View>
                            </View>

                            <View style={styles.transitActionRow}>
                              {tr.mode === 'sidereal' && (
                                <TouchableOpacity
                                  onPress={() => {
                                    if (!isPro) {
                                      onOpenPaywall();
                                      return;
                                    }
                                    setExpandedTransitId(isExpanded ? null : tr.id);
                                  }}
                                  hitSlop={HIT_SLOP}
                                  style={[styles.transitPill, isExpanded && styles.filterPillActive]}
                                >
                                  <Text
                                    style={[
                                      styles.transitPillText,
                                      isNonLatin && { lineHeight: 15 },
                                      isExpanded && { color: COLORS.gold },
                                    ]}
                                  >
                                    {`${getLocalizedRashisBtnLabel(effectiveLang)}${isPro ? (isExpanded ? ' ▴' : ' ▾') : ' · Pro'}`}
                                  </Text>
                                </TouchableOpacity>
                              )}
                              <TouchableOpacity
                                onPress={() => {
                                  onStepDay(tr.deltaDays);
                                  setTab('almanac');
                                }}
                                hitSlop={HIT_SLOP}
                                style={styles.transitPill}
                              >
                                <Text style={[styles.transitPillText, { color: COLORS.gold }]}>
                                  Jump →
                                </Text>
                              </TouchableOpacity>
                            </View>

                            {isExpanded && rashiImpacts.length > 0 && (
                              <View style={styles.rashiImpactList}>
                                {rashiImpacts.map((imp) => {
                                  const rName = getLocalizedRashi(
                                    effectiveLang,
                                    imp.rashiIdx,
                                    RASHI_EN_SHORT[imp.rashiIdx].split(' ')[0]
                                  );
                                  const toneColor =
                                    imp.tone === 'good'
                                      ? '#34D399'
                                      : imp.tone === 'caution'
                                        ? '#F87171'
                                        : '#CBD5E1';
                                  return (
                                    <View key={imp.rashiIdx} style={styles.rashiImpactRow}>
                                      <View style={styles.rashiImpactLeft}>
                                        <Text
                                          style={[
                                            styles.rashiImpactName,
                                            isNonLatin && { fontFamily: undefined, lineHeight: 17 },
                                          ]}
                                          numberOfLines={1}
                                        >
                                          {rName}
                                        </Text>
                                        <Text style={styles.rashiHouseTag}>{`House ${imp.house}`}</Text>
                                      </View>
                                      <Text
                                        style={[
                                          styles.rashiPhaseText,
                                          { color: toneColor },
                                          isNonLatin && { fontFamily: undefined, lineHeight: 16 },
                                        ]}
                                        numberOfLines={1}
                                      >
                                        {imp.phaseLabel}
                                      </Text>
                                    </View>
                                  );
                                })}
                              </View>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  )}

                  <Text style={sectionTitleStyle}>
                    {upcomingScope === 'year'
                      ? auspiciousOnly
                        ? `✨ ${activeDate.year} AD AUSPICIOUS DAYS (${upcomingDays.length}) · TAP TO JUMP`
                        : `${activeDate.year} AD ALL SACRED & SKY DAYS (${upcomingDays.length}) · TAP TO JUMP`
                      : auspiciousOnly
                        ? `✨ NEXT 45 DAYS · AUSPICIOUS ONLY (${upcomingDays.length}) · TAP TO INSPECT`
                        : `NEXT 45 DAYS · ALL EVENTS (${upcomingDays.length}) · TAP TO INSPECT`}
                  </Text>
                  {upcomingDays.map((item, idx) => (
                    <TouchableOpacity
                      key={`${item.dateStr}-${idx}`}
                      onPress={() => {
                        onStepDay(item.deltaDays);
                        setTab('almanac');
                      }}
                      style={[
                        styles.listRow,
                        {
                          borderColor: item.isAuspicious
                            ? 'rgba(232, 197, 123, 0.45)'
                            : `${item.accentColor}44`,
                          backgroundColor: item.isAuspicious
                            ? 'rgba(232, 197, 123, 0.06)'
                            : 'rgba(255,255,255,0.03)',
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.auspiciousIconCircle,
                          {
                            borderColor: `${item.accentColor}77`,
                            backgroundColor: `${item.accentColor}1C`,
                          },
                        ]}
                      >
                        <Text style={styles.auspiciousIconText}>{item.icon}</Text>
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={styles.grahaTop}>
                          <Text style={[styles.upcomingBadge, { color: item.accentColor }]}>
                            {item.badge}
                          </Text>
                          <Text style={styles.grahaSub}>
                            {item.deltaDays === 0
                              ? 'Today'
                              : item.deltaDays > 0
                                ? `+${item.deltaDays}d`
                                : `${item.deltaDays}d`}
                          </Text>
                        </View>
                        <Text style={styles.grahaName}>{item.title}</Text>
                        <Text style={styles.grahaSub}>{item.dateStr}</Text>
                      </View>
                      <Text style={{ color: COLORS.gold, fontWeight: '700' }}>→</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}

            {report && !traditionPickerOpen && !cityPickerOpen && !langPickerOpen && tab === 'ephemeris' && (
              <>
                <View style={styles.zodiacToggleRow}>
                  <TouchableOpacity
                    onPress={() => setZodiacMode('sidereal')}
                    style={[styles.filterPill, zodiacMode === 'sidereal' && styles.filterPillActive]}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        isNonLatin && { lineHeight: 16 },
                        zodiacMode === 'sidereal' && { color: COLORS.gold },
                      ]}
                    >
                      {`${strings.siderealLahiri} (${report.ayanamsaStr.split(' ')[0]})`}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setZodiacMode('tropical')}
                    style={[styles.filterPill, zodiacMode === 'tropical' && styles.filterPillActive]}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        isNonLatin && { lineHeight: 16 },
                        zodiacMode === 'tropical' && { color: COLORS.gold },
                      ]}
                    >
                      {strings.tropicalWestern}
                    </Text>
                  </TouchableOpacity>
                </View>

                <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
                  {(zodiacMode === 'tropical'
                    ? [...report.ephemeris.slice(0, 7), ...report.outerPlanets, ...report.ephemeris.slice(7)]
                    : report.ephemeris
                  ).map((b) => (
                    <View key={b.id} style={styles.grahaRow}>
                      <Text style={styles.grahaSym}>{b.symbol}</Text>
                      <View style={{ flex: 1 }}>
                        <View style={styles.grahaTop}>
                          <Text style={[styles.grahaName, isNonLatin && { lineHeight: 18 }]}>
                            {effectiveLang !== 'en'
                              ? `${getLocalizedGraha(effectiveLang, b.id, b.name)} (${zodiacMode === 'sidereal' ? b.vedicName : b.name})`
                              : zodiacMode === 'sidereal'
                                ? `${b.vedicName} (${b.name})`
                                : b.name}
                          </Text>
                          {b.retrograde && (
                            <View style={styles.retroBadge}>
                              <Text style={[styles.retroText, isNonLatin && { fontFamily: undefined, lineHeight: 14 }]}>
                                {`℞ ${getLocalizedRetrograde(effectiveLang)}`}
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text style={[styles.grahaSub, isNonLatin && { fontFamily: undefined, lineHeight: 16 }]}>
                          {zodiacMode === 'sidereal'
                            ? `${b.degMinSidereal} ${getLocalizedRashi(effectiveLang, b.siderealSignIdx, b.vedicSign)} · ${getLocalizedNakshatra(effectiveLang, b.nakshatraIdx, b.nakshatra)} · ${getLocalizedPada(effectiveLang)} ${b.pada}`
                            : `${b.degMinTropical} ${getLocalizedRashi(effectiveLang, b.tropicalSignIdx, b.tropicalSign)} · ${b.tropicalLon.toFixed(1)}°`}
                        </Text>
                      </View>
                    </View>
                  ))}
                </ScrollView>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  }
);

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.76)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  modalCard: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '88%',
    backgroundColor: '#0A1020',
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 20,
    padding: 15,
    elevation: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  backPillBtn: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  backPillText: {
    color: COLORS.silver,
    fontSize: 10.5,
    fontWeight: '700',
  },
  modalTitle: {
    color: COLORS.gold,
    fontFamily: SERIF_FONT,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    lineHeight: 16,
  },
  modalSub: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 9.5,
    marginTop: 2,
    lineHeight: 13,
  },
  headerCityChip: {
    borderColor: 'rgba(78, 205, 196, 0.35)',
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    backgroundColor: 'rgba(78, 205, 196, 0.08)',
  },
  headerCityText: {
    color: COLORS.season,
    fontSize: 9.5,
    fontWeight: '700',
  },
  shareMiniBtn: {
    backgroundColor: 'rgba(232, 197, 123, 0.18)',
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  shareMiniText: {
    color: COLORS.gold,
    fontSize: 10.5,
    fontWeight: '700',
  },
  dayStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    paddingTop: 8,
  },
  dayStepBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  dayStepText: {
    color: COLORS.silver,
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: '600',
  },
  dayTodayBtn: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.borderGold,
    backgroundColor: 'rgba(232, 197, 123, 0.12)',
  },
  dayTodayText: {
    color: COLORS.gold,
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: '700',
  },
  tabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    paddingTop: 10,
  },
  traditionDropdownPill: {
    marginLeft: 'auto',
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 5,
    backgroundColor: 'rgba(232, 197, 123, 0.1)',
    flexShrink: 1,
  },
  traditionDropdownText: {
    color: COLORS.gold,
    fontSize: 10,
    fontWeight: '700',
  },
  overrideBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: 'rgba(232, 197, 123, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(232, 197, 123, 0.35)',
  },
  overrideText: {
    color: COLORS.silver,
    fontSize: 10,
    flex: 1,
  },
  resetChip: {
    backgroundColor: 'rgba(232, 197, 123, 0.22)',
    borderColor: COLORS.gold,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  resetChipText: {
    color: COLORS.gold,
    fontSize: 9.5,
    fontWeight: '700',
  },
  pillStrip: {
    marginTop: 7,
    flexGrow: 0,
    flexShrink: 0,
    minHeight: 32,
  },
  pillStripContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 2,
    paddingRight: 8,
  },
  stripPrefix: {
    fontSize: 11,
    marginRight: 2,
  },
  microPill: {
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 3,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  microPillActive: {
    borderColor: COLORS.gold,
    backgroundColor: 'rgba(232, 197, 123, 0.18)',
  },
  microPillText: {
    color: COLORS.silver,
    fontSize: 10,
    fontWeight: '600',
  },
  cityPill: {
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: 'rgba(255,255,255,0.025)',
  },
  cityPillActive: {
    borderColor: COLORS.season,
    backgroundColor: 'rgba(78, 205, 196, 0.14)',
  },
  cityPillText: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 9.5,
    fontWeight: '600',
  },
  cityPickerBox: {
    marginTop: 8,
    flexShrink: 1,
    maxHeight: 280,
  },
  citySearchInput: {
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    color: '#FFFFFF',
    fontSize: 12,
  },
  nearestCityHint: {
    color: COLORS.gold,
    fontSize: 10.5,
    backgroundColor: 'rgba(232, 197, 123, 0.1)',
    borderColor: 'rgba(232, 197, 123, 0.3)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 8,
    lineHeight: 15,
  },
  basisNote: {
    color: COLORS.muted,
    fontSize: 9.2,
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  styleContextBox: {
    borderColor: 'rgba(78, 205, 196, 0.3)',
    borderWidth: 1,
    borderRadius: 10,
    backgroundColor: 'rgba(78, 205, 196, 0.06)',
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
    gap: 2,
  },
  styleContextLoc: {
    color: COLORS.season,
    fontSize: 10.5,
    fontWeight: '700',
  },
  styleContextHint: {
    color: COLORS.silver,
    fontSize: 10,
  },
  zodiacToggleRow: {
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
    marginTop: 9,
  },
  grahanBanner: {
    backgroundColor: 'rgba(255, 107, 53, 0.16)',
    borderColor: COLORS.solar,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
    marginBottom: 8,
  },
  grahanTitle: {
    color: COLORS.solar,
    fontFamily: MONO_FONT,
    fontSize: 10.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  grahanMeta: {
    color: '#FFFFFF',
    fontFamily: MONO_FONT,
    fontSize: 10,
    textAlign: 'center',
    marginTop: 3,
  },
  grahanSub: {
    color: COLORS.silver,
    fontSize: 9.5,
    textAlign: 'center',
    marginTop: 2,
  },
  festivalBanner: {
    backgroundColor: 'rgba(232, 197, 123, 0.16)',
    borderColor: COLORS.gold,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginBottom: 8,
  },
  festivalText: {
    color: COLORS.gold,
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  solarMonthBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(78, 205, 196, 0.1)',
    borderColor: 'rgba(78, 205, 196, 0.4)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 6,
    marginBottom: 8,
  },
  solarMonthKey: {
    color: COLORS.season,
    fontFamily: MONO_FONT,
    fontSize: 9.5,
    fontWeight: '700',
  },
  solarMonthVal: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
    lineHeight: 17,
  },
  culturalBanner: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 10,
  },
  culturalLabel: {
    color: COLORS.chronicle,
    fontFamily: MONO_FONT,
    fontSize: 10,
    textAlign: 'center',
  },
  sectionTitle: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 9.5,
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  gridCard: {
    width: '48.2%',
    minWidth: 0,
    backgroundColor: COLORS.surfaceHero,
    borderColor: COLORS.borderSubtle,
    borderTopColor: 'rgba(232, 197, 123, 0.26)',
    borderWidth: 1,
    borderRadius: 13,
    padding: 10,
  },
  cardLabel: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 8.5,
    letterSpacing: 0.6,
  },
  cardValue: {
    color: '#FFFFFF',
    fontFamily: SERIF_FONT,
    fontSize: 13.5,
    fontWeight: '700',
    marginTop: 2,
    flexShrink: 1,
  },
  cardSub: {
    color: COLORS.silver,
    fontFamily: MONO_FONT,
    fontSize: 9.2,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
    opacity: 0.84,
    flexShrink: 1,
  },
  timingBox: {
    backgroundColor: COLORS.surfaceHero,
    borderColor: COLORS.borderSubtle,
    borderTopColor: COLORS.borderGoldTop,
    borderWidth: 1,
    borderRadius: 14,
    padding: 11,
    gap: 7,
  },
  timingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 5,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(226, 232, 240, 0.06)',
  },
  timingKey: {
    color: COLORS.silver,
    fontSize: 10.5,
    fontWeight: '600',
    flex: 1,
    minWidth: 0,
  },
  timingVal: {
    color: COLORS.gold,
    fontFamily: MONO_FONT,
    fontSize: 9.8,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
    textAlign: 'right',
  },
  grahaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderTopColor: 'rgba(232, 197, 123, 0.22)',
    backgroundColor: COLORS.surfaceHero,
    marginBottom: 7,
  },
  grahaSym: {
    color: COLORS.gold,
    fontSize: 18,
    width: 24,
    textAlign: 'center',
  },
  grahaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  grahaName: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  grahaSub: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  retroBadge: {
    backgroundColor: 'rgba(255, 107, 53, 0.2)',
    borderColor: 'rgba(255, 107, 53, 0.55)',
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  retroText: {
    color: COLORS.solar,
    fontFamily: MONO_FONT,
    fontSize: 8.5,
    fontWeight: '700',
  },
  upcomingBadge: {
    fontFamily: MONO_FONT,
    fontSize: 8.5,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  auspiciousFilterActive: {
    borderColor: COLORS.gold,
    backgroundColor: 'rgba(232, 197, 123, 0.22)',
  },
  auspiciousIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  auspiciousIconText: {
    fontSize: 16,
  },
  transitCard: {
    borderWidth: 1,
    borderRadius: 11,
    padding: 10,
    marginBottom: 8,
  },
  transitMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  transitActionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 8,
  },
  transitPill: {
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  transitPillText: {
    color: COLORS.silver,
    fontSize: 10.5,
    fontWeight: '700',
  },
  rashiImpactList: {
    marginTop: 9,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(232, 197, 123, 0.2)',
    gap: 5,
  },
  rashiImpactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 2,
  },
  rashiImpactLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  rashiImpactName: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '600',
  },
  rashiHouseTag: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 9.5,
  },
  rashiPhaseText: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'right',
    flexShrink: 1,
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
  segTrack: {
    flexDirection: 'row',
    backgroundColor: 'rgba(4, 6, 13, 0.72)',
    borderColor: COLORS.borderHairline,
    borderWidth: 1,
    borderRadius: 11,
    padding: 2,
    gap: 2,
    marginBottom: 8,
  },
  segOption: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 9,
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
  controlBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 8,
  },
  compactDateGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.035)',
    borderColor: COLORS.borderHairline,
    borderWidth: 1,
    borderRadius: 9,
    padding: 2,
    gap: 2,
  },
  compactArrowBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
  },
  compactArrowText: {
    color: COLORS.silver,
    fontSize: 13,
    fontWeight: '700',
  },
  compactTodayBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
    backgroundColor: 'rgba(232, 197, 123, 0.14)',
  },
  compactTodayText: {
    color: COLORS.gold,
    fontSize: 10.5,
    fontWeight: '700',
  },
  compactDropdownGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  compactDropdown: {
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 5,
    maxWidth: 140,
  },
  compactDropdownText: {
    color: COLORS.gold,
    fontSize: 10.5,
    fontWeight: '600',
  },
});
