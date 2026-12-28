import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { COLORS, CountryProfile, MONO_FONT, MONTH_NAMES, SERIF_FONT } from '../theme';
import { COUNTRIES, formatCountryShort } from '../data/countries';
import { ALL_LANGUAGES, getLanguagesForCountry } from '../data/almanacLocales';
import { AlmanacSystem, resolveAlmanacSystem } from '../engine/almanac';

const HIT_SLOP = { top: 8, bottom: 8, left: 6, right: 6 };

const TRADITION_CHOICES: Array<{ id: AlmanacSystem; label: string; sub: string }> = [
  { id: 'auto', label: '✨ Auto (Match Country)', sub: 'Uses your country’s native calendar' },
  { id: 'indian', label: '🕉 Indian Vedic Panchang', sub: 'Tithi, Nakshatra, Muhurta & Peyarchi' },
  { id: 'western', label: '✦ Western Tropical', sub: 'Tropical Zodiac, Retrogrades & Solar times' },
  { id: 'chinese', label: '🏮 Chinese Lunisolar', sub: '24 Solar Terms (Jieqi) & Lunar days' },
  { id: 'islamic', label: '☪ Islamic Hijri & Hilal', sub: 'Hijri calendar & Crescent visibility' },
  { id: 'japanese', label: '⛩ Japanese Imperial', sub: 'Reiwa/Heisei era & 24 Sekki' },
  { id: 'hebrew', label: '✡ Hebrew Lunisolar', sub: 'Hebrew calendar & Sunset observance' },
  { id: 'thai', label: '🪷 Thai Buddhist Era', sub: 'Buddhist Era & Lunar observance' },
];

const WEEKDAY_HEADERS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function getDaysInMonth(year: number, month1Based: number): number {
  return new Date(year, month1Based, 0).getDate();
}

function getFirstWeekday(year: number, month1Based: number): number {
  return new Date(year, month1Based - 1, 1).getDay(); // 0=Sun..6=Sat
}

function parseInitialYMD(str?: string): { y: number; m: number; d: number } {
  const m = (str || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    const y = Math.min(2026, Math.max(1900, parseInt(m[1], 10)));
    const mo = Math.min(12, Math.max(1, parseInt(m[2], 10)));
    const d = Math.min(getDaysInMonth(y, mo), Math.max(1, parseInt(m[3], 10)));
    return { y, m: mo, d };
  }
  return { y: 1995, m: 6, d: 15 };
}

export const OnboardingModal = React.memo(
  ({
    visible,
    country,
    almanacSystem,
    almanacLang,
    initialBirthDate,
    onSelectCountry,
    onChangeSystem,
    onChangeLang,
    onSaveBirthDate,
    onComplete,
  }: {
    visible: boolean;
    country: CountryProfile;
    almanacSystem: AlmanacSystem;
    almanacLang: string;
    initialBirthDate?: string;
    onSelectCountry: (c: CountryProfile) => void;
    onChangeSystem: (sys: AlmanacSystem) => void;
    onChangeLang: (code: string) => void;
    onSaveBirthDate: (dateStr: string) => void;
    onComplete: () => void;
  }) => {
    const [step, setStep] = useState<0 | 1 | 2>(0);
    const [countryOpen, setCountryOpen] = useState(false);
    const [countryQuery, setCountryQuery] = useState('');
    const [traditionOpen, setTraditionOpen] = useState(false);

    const initDate = useMemo(() => parseInitialYMD(initialBirthDate), [initialBirthDate]);
    const [calYear, setCalYear] = useState<number>(initDate.y);
    const [yearText, setYearText] = useState<string>(String(initDate.y));
    const [calMonth, setCalMonth] = useState<number>(initDate.m);
    const [calDay, setCalDay] = useState<number>(initDate.d);
    const [dateTouched, setDateTouched] = useState<boolean>(false);

    const activeSys = useMemo(
      () => resolveAlmanacSystem(almanacSystem, country),
      [almanacSystem, country]
    );

    const availableLangs = useMemo(
      () => getLanguagesForCountry(country.code, activeSys),
      [country.code, activeSys]
    );

    const effectiveLang = useMemo(() => {
      if (availableLangs.some((l) => l.code === almanacLang)) return almanacLang;
      return 'en';
    }, [availableLangs, almanacLang]);

    const filteredCountries = useMemo(() => {
      const q = countryQuery.trim().toLowerCase();
      if (!q) return COUNTRIES;
      return COUNTRIES.filter(
        (c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
      );
    }, [countryQuery]);

    const daysInMonth = getDaysInMonth(calYear, calMonth);
    const firstWeekday = getFirstWeekday(calYear, calMonth);
    const safeDay = Math.min(calDay, daysInMonth);

    const calendarCells = useMemo(() => {
      const cells: Array<number | null> = [];
      for (let i = 0; i < firstWeekday; i++) cells.push(null);
      for (let d = 1; d <= daysInMonth; d++) cells.push(d);
      while (cells.length % 7 !== 0) cells.push(null);
      return cells;
    }, [firstWeekday, daysInMonth]);

    const adjustYear = (nextY: number) => {
      const clamped = Math.min(2026, Math.max(1900, nextY));
      setCalYear(clamped);
      setYearText(String(clamped));
      const maxD = getDaysInMonth(clamped, calMonth);
      if (calDay > maxD) setCalDay(maxD);
      setDateTouched(true);
    };

    const commitYearText = () => {
      const parsed = parseInt(yearText.trim(), 10);
      if (!Number.isNaN(parsed)) adjustYear(parsed);
      else setYearText(String(calYear));
    };

    const shiftMonth = (delta: number) => {
      let m = calMonth + delta;
      let y = calYear;
      if (m < 1) {
        m = 12;
        y = Math.max(1900, y - 1);
      } else if (m > 12) {
        m = 1;
        y = Math.min(2026, y + 1);
      }
      setCalYear(y);
      setYearText(String(y));
      setCalMonth(m);
      const maxD = getDaysInMonth(y, m);
      if (calDay > maxD) setCalDay(maxD);
      setDateTouched(true);
    };

    const handleFinish = (saveBirth: boolean) => {
      if (saveBirth && dateTouched) {
        const pad = (n: number) => String(n).padStart(2, '0');
        onSaveBirthDate(`${calYear}-${pad(calMonth)}-${pad(safeDay)}`);
      }
      setStep(0);
      onComplete();
    };

    const activeTraditionLabel =
      TRADITION_CHOICES.find((t) => t.id === almanacSystem)?.label || '✨ Auto (Match Country)';

    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => handleFinish(false)}>
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.card}>
            {/* TOP PROGRESS + SKIP BAR */}
            <View style={styles.topRow}>
              <View style={styles.dotsRow}>
                {[0, 1, 2].map((i) => (
                  <View key={i} style={[styles.dot, step === i && styles.dotActive]} />
                ))}
              </View>
              <TouchableOpacity
                onPress={() => handleFinish(false)}
                hitSlop={HIT_SLOP}
                style={styles.skipBtn}
              >
                <Text style={styles.skipText}>Skip</Text>
              </TouchableOpacity>
            </View>

            {/* STEP 1: WELCOME & VISUAL HOOK */}
            {step === 0 && (
              <ScrollView style={styles.scroll} contentContainerStyle={styles.stepCenter}>
                <View style={styles.emblemWrap}>
                  <Svg width={96} height={96} viewBox="0 0 120 120">
                    <Circle cx={60} cy={60} r={54} fill="#080D1B" stroke={COLORS.gold} strokeWidth={1.6} />
                    <Circle cx={60} cy={60} r={44} fill="none" stroke={COLORS.gold} strokeOpacity={0.35} strokeDasharray="3 4" strokeWidth={1} />
                    <Circle cx={60} cy={60} r={22} fill="#0B1328" stroke={COLORS.gold} strokeOpacity={0.6} strokeWidth={1.1} />
                    <Path d="M60 44 A16 16 0 0 1 60 76 A10 16 0 0 0 60 44 Z" fill={COLORS.gold} />
                    <Line x1={60} y1={60} x2={60} y2={22} stroke={COLORS.gold} strokeWidth={1.8} strokeLinecap="round" />
                    <Line x1={60} y1={60} x2={88} y2={52} stroke={COLORS.silver} strokeWidth={1.2} strokeLinecap="round" />
                    <Circle cx={60} cy={60} r={3} fill={COLORS.gold} />
                  </Svg>
                </View>

                <Text style={styles.kicker}>1 AD – 2500 AD · ASTROLABE &amp; ALMANAC</Text>
                <Text style={styles.title}>Welcome to Millennia</Text>
                <Text style={styles.subtitle}>
                  Spin through 2,500 years of Moon phases, eclipses, Vedic Panchang &amp; 7 world calendars — 100% offline.
                </Text>

                <View style={styles.featureList}>
                  <View style={styles.featureRow}>
                    <Text style={styles.featureIcon}>✦</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.featureTitle}>Drag the Dial to Travel in Time</Text>
                      <Text style={styles.featureSub}>Spin smoothly across days, years, eclipses &amp; live planetary orbits.</Text>
                    </View>
                  </View>
                  <View style={styles.featureRow}>
                    <Text style={styles.featureIcon}>🪐</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.featureTitle}>Tap Any Glowing Shape to Inspect</Text>
                      <Text style={styles.featureSub}>See eclipse visibility paths, Saros cycles, Moon phases &amp; history.</Text>
                    </View>
                  </View>
                  <View style={styles.featureRow}>
                    <Text style={styles.featureIcon}>🔒</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.featureTitle}>100% Offline &amp; Private</Text>
                      <Text style={styles.featureSub}>Zero accounts, zero cloud servers, zero tracking — ever.</Text>
                    </View>
                  </View>
                </View>
              </ScrollView>
            )}

            {/* STEP 2: PERSONALIZE COUNTRY, TRADITION & LANGUAGE */}
            {step === 1 && (
              <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled">
                <Text style={styles.kicker}>STEP 2 OF 3 · PERSONALIZE</Text>
                <Text style={styles.title}>Your Sky &amp; Tradition</Text>
                <Text style={styles.subtitle}>
                  We detected your region automatically — customize your Country, Almanac Tradition, and Language anytime.
                </Text>

                <Text style={styles.fieldLabel}>COUNTRY (38 COUNTRIES · 799 OFFLINE CITIES)</Text>
                <TouchableOpacity
                  onPress={() => {
                    setTraditionOpen(false);
                    setCountryOpen((v) => !v);
                  }}
                  style={[styles.pickerBtn, countryOpen && styles.pickerBtnActive]}
                >
                  <Text style={styles.pickerBtnText}>{formatCountryShort(country)}</Text>
                  <Text style={styles.pickerCaret}>{countryOpen ? '▴' : '▾'}</Text>
                </TouchableOpacity>

                {countryOpen && (
                  <View style={styles.dropdownBox}>
                    <TextInput
                      value={countryQuery}
                      onChangeText={setCountryQuery}
                      placeholder="Search country (e.g. India, USA, UK)..."
                      placeholderTextColor={COLORS.muted}
                      style={styles.searchInput}
                      autoCorrect={false}
                    />
                    <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                      {filteredCountries.map((c) => {
                        const sel = c.code === country.code;
                        return (
                          <TouchableOpacity
                            key={c.code}
                            onPress={() => {
                              onSelectCountry(c);
                              setCountryOpen(false);
                              setCountryQuery('');
                            }}
                            style={[styles.dropRow, sel && styles.dropRowActive]}
                          >
                            <Text style={[styles.dropRowText, sel && { color: COLORS.gold }]}>
                              {`${c.flag} ${c.name}`}
                            </Text>
                            {sel && <Text style={{ color: COLORS.gold, fontWeight: '700' }}>✓</Text>}
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}

                <Text style={[styles.fieldLabel, { marginTop: 12 }]}>ALMANAC TRADITION</Text>
                <TouchableOpacity
                  onPress={() => {
                    setCountryOpen(false);
                    setTraditionOpen((v) => !v);
                  }}
                  style={[styles.pickerBtn, traditionOpen && styles.pickerBtnActive]}
                >
                  <Text style={styles.pickerBtnText}>{activeTraditionLabel}</Text>
                  <Text style={styles.pickerCaret}>{traditionOpen ? '▴' : '▾'}</Text>
                </TouchableOpacity>

                {traditionOpen && (
                  <View style={styles.dropdownBox}>
                    {TRADITION_CHOICES.map((t) => {
                      const sel = t.id === almanacSystem;
                      return (
                        <TouchableOpacity
                          key={t.id}
                          onPress={() => {
                            onChangeSystem(t.id);
                            setTraditionOpen(false);
                          }}
                          style={[styles.dropRow, sel && styles.dropRowActive]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.dropRowText, sel && { color: COLORS.gold }]}>{t.label}</Text>
                            <Text style={styles.dropRowSub}>{t.sub}</Text>
                          </View>
                          {sel && <Text style={{ color: COLORS.gold, fontWeight: '700' }}>✓</Text>}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                {availableLangs.length > 1 && (
                  <>
                    <Text style={[styles.fieldLabel, { marginTop: 12 }]}>PREFERRED LANGUAGE</Text>
                    <View style={styles.langWrap}>
                      {availableLangs.map((lang) => {
                        const sel = lang.code === effectiveLang;
                        return (
                          <TouchableOpacity
                            key={lang.code}
                            onPress={() => onChangeLang(lang.code)}
                            style={[styles.langPill, sel && styles.langPillActive]}
                          >
                            <Text
                              style={[
                                styles.langPillText,
                                lang.isNonLatin && { lineHeight: 16 },
                                sel && { color: COLORS.gold },
                              ]}
                            >
                              {lang.nativeLabel}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </>
                )}
              </ScrollView>
            )}

            {/* STEP 3: OPTIONAL BIRTH SKY CALENDAR PICKER */}
            {step === 2 && (
              <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled">
                <Text style={styles.kicker}>STEP 3 OF 3 · OPTIONAL</Text>
                <Text style={styles.title}>Quick Birth Sky Setup</Text>
                <Text style={styles.subtitle}>
                  Pick your birth date from the calendar to pre-load your Birth Moon, Chandra Rashi, Nakshatra &amp; Kundli.
                </Text>

                {/* INTERACTIVE CALENDAR PICKER (PURE RN — 100% iOS & WEB) */}
                <View style={styles.calBox}>
                  <View style={styles.calHeader}>
                    <TouchableOpacity onPress={() => shiftMonth(-1)} hitSlop={HIT_SLOP} style={styles.calNavBtn}>
                      <Text style={styles.calNavText}>‹</Text>
                    </TouchableOpacity>

                    <View style={styles.calMonthYear}>
                      <Text style={styles.calMonthText}>{MONTH_NAMES[calMonth - 1]}</Text>
                      <View style={styles.calYearCtrl}>
                        <TouchableOpacity onPress={() => adjustYear(calYear - 1)} hitSlop={HIT_SLOP} style={styles.calYearStep}>
                          <Text style={styles.calNavText}>−</Text>
                        </TouchableOpacity>
                        <TextInput
                          value={yearText}
                          onChangeText={setYearText}
                          onBlur={commitYearText}
                          onSubmitEditing={commitYearText}
                          keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'number-pad'}
                          maxLength={4}
                          style={styles.calYearInput}
                        />
                        <TouchableOpacity onPress={() => adjustYear(calYear + 1)} hitSlop={HIT_SLOP} style={styles.calYearStep}>
                          <Text style={styles.calNavText}>+</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    <TouchableOpacity onPress={() => shiftMonth(1)} hitSlop={HIT_SLOP} style={styles.calNavBtn}>
                      <Text style={styles.calNavText}>›</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.calWeekRow}>
                    {WEEKDAY_HEADERS.map((wd) => (
                      <Text key={wd} style={styles.calWeekLabel}>
                        {wd}
                      </Text>
                    ))}
                  </View>

                  <View style={styles.calGrid}>
                    {calendarCells.map((dayNum, idx) => {
                      if (dayNum === null) {
                        return <View key={`e-${idx}`} style={styles.calCell} />;
                      }
                      const sel = dayNum === safeDay;
                      return (
                        <TouchableOpacity
                          key={`d-${dayNum}`}
                          onPress={() => {
                            setCalDay(dayNum);
                            setDateTouched(true);
                          }}
                          style={[styles.calCell, sel && styles.calCellSelected]}
                        >
                          <Text style={[styles.calCellText, sel && styles.calCellTextSelected]}>
                            {dayNum}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={styles.calSelectedSummary}>
                    {`Selected: ${MONTH_NAMES[calMonth - 1]} ${safeDay}, ${calYear}`}
                  </Text>
                </View>

                <View style={styles.privacyNoteBox}>
                  <Text style={styles.privacyNoteText}>
                    🔒 Stored only on your device — used solely to calculate your Birth Moon, Chandra Rashi, Nakshatra &amp; Kundli. You can change or erase this anytime in Settings.
                  </Text>
                </View>
              </ScrollView>
            )}

            {/* FOOTER NAVIGATION BUTTONS */}
            <View style={styles.footerRow}>
              {step > 0 ? (
                <TouchableOpacity
                  onPress={() => setStep((s) => (s > 0 ? ((s - 1) as 0 | 1 | 2) : 0))}
                  hitSlop={HIT_SLOP}
                  style={styles.backBtn}
                >
                  <Text style={styles.backBtnText}>← Back</Text>
                </TouchableOpacity>
              ) : (
                <View />
              )}

              {step < 2 ? (
                <TouchableOpacity
                  onPress={() => {
                    setCountryOpen(false);
                    setTraditionOpen(false);
                    setStep((s) => ((s + 1) as 0 | 1 | 2));
                  }}
                  style={styles.nextBtn}
                >
                  <Text style={styles.nextBtnText}>Continue →</Text>
                </TouchableOpacity>
              ) : (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity onPress={() => handleFinish(false)} style={styles.backBtn}>
                    <Text style={styles.backBtnText}>Skip Date</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleFinish(true)} style={styles.nextBtn}>
                    <Text style={styles.nextBtnText}>✦ Start Exploring →</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  }
);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 4, 10, 0.84)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '88%',
    backgroundColor: '#090F1E',
    borderColor: COLORS.borderGold,
    borderTopColor: COLORS.borderGoldTop,
    borderWidth: 1,
    borderRadius: 22,
    padding: 18,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 18,
    height: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(226, 232, 240, 0.16)',
  },
  dotActive: {
    width: 28,
    backgroundColor: COLORS.gold,
  },
  skipBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  skipText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  scroll: {
    flexGrow: 0,
  },
  stepCenter: {
    alignItems: 'center',
  },
  emblemWrap: {
    marginVertical: 6,
  },
  kicker: {
    color: COLORS.gold,
    fontFamily: MONO_FONT,
    fontSize: 9.5,
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  title: {
    color: '#FFFFFF',
    fontFamily: SERIF_FONT,
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 6,
  },
  subtitle: {
    color: COLORS.muted,
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 14,
  },
  featureList: {
    width: '100%',
    gap: 9,
    marginTop: 2,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: COLORS.surfaceHero,
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 13,
    padding: 11,
  },
  featureIcon: {
    fontSize: 18,
    width: 26,
    textAlign: 'center',
    color: COLORS.gold,
  },
  featureTitle: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  featureSub: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  fieldLabel: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 9.5,
    letterSpacing: 1.1,
    marginBottom: 5,
  },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceHero,
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  pickerBtnActive: {
    borderColor: COLORS.gold,
  },
  pickerBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  pickerCaret: {
    color: COLORS.gold,
    fontSize: 13,
  },
  dropdownBox: {
    marginTop: 6,
    backgroundColor: 'rgba(4, 6, 13, 0.92)',
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 12,
    padding: 8,
  },
  searchInput: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: '#FFFFFF',
    fontSize: 12,
    marginBottom: 6,
  },
  dropRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  dropRowActive: {
    backgroundColor: 'rgba(232, 197, 123, 0.14)',
  },
  dropRowText: {
    color: COLORS.silver,
    fontSize: 12.5,
    fontWeight: '600',
  },
  dropRowSub: {
    color: COLORS.muted,
    fontSize: 10.5,
    marginTop: 1,
  },
  langWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6,
  },
  langPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  langPillActive: {
    borderColor: COLORS.gold,
    backgroundColor: 'rgba(232, 197, 123, 0.16)',
  },
  langPillText: {
    color: COLORS.silver,
    fontSize: 11.5,
    fontWeight: '600',
  },
  calBox: {
    backgroundColor: COLORS.surfaceHero,
    borderColor: COLORS.borderGold,
    borderWidth: 1,
    borderRadius: 14,
    padding: 11,
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  calNavBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calNavText: {
    color: COLORS.gold,
    fontSize: 16,
    fontWeight: '700',
  },
  calMonthYear: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  calMonthText: {
    color: '#FFFFFF',
    fontFamily: SERIF_FONT,
    fontSize: 15,
    fontWeight: '700',
  },
  calYearCtrl: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(4, 6, 13, 0.72)',
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 2,
    gap: 4,
  },
  calYearStep: {
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  calYearInput: {
    color: COLORS.gold,
    fontFamily: MONO_FONT,
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    minWidth: 42,
    textAlign: 'center',
    padding: 0,
  },
  calWeekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  calWeekLabel: {
    flex: 1,
    textAlign: 'center',
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 9.5,
    fontWeight: '600',
  },
  calGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calCell: {
    width: '14.285%',
    aspectRatio: 1.15,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  calCellSelected: {
    backgroundColor: 'rgba(232, 197, 123, 0.24)',
    borderColor: COLORS.gold,
    borderWidth: 1,
  },
  calCellText: {
    color: COLORS.silver,
    fontFamily: MONO_FONT,
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  calCellTextSelected: {
    color: COLORS.gold,
    fontWeight: '700',
  },
  calSelectedSummary: {
    marginTop: 8,
    textAlign: 'center',
    color: COLORS.gold,
    fontFamily: MONO_FONT,
    fontSize: 10.5,
    fontWeight: '600',
  },
  privacyNoteBox: {
    marginTop: 10,
    backgroundColor: 'rgba(52, 211, 153, 0.08)',
    borderColor: 'rgba(52, 211, 153, 0.3)',
    borderWidth: 1,
    borderRadius: 11,
    padding: 9,
  },
  privacyNoteText: {
    color: COLORS.silver,
    fontSize: 11,
    lineHeight: 16,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(226, 232, 240, 0.08)',
  },
  backBtn: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  backBtnText: {
    color: COLORS.silver,
    fontSize: 12,
    fontWeight: '600',
  },
  nextBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.gold,
    backgroundColor: 'rgba(232, 197, 123, 0.22)',
  },
  nextBtnText: {
    color: COLORS.gold,
    fontSize: 12.5,
    fontWeight: '700',
  },
});
