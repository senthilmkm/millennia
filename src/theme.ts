import { Platform } from 'react-native';

export const COLORS = {
  obsidian: '#04060D',
  nebula: '#0B1120',
  glass: 'rgba(10, 15, 30, 0.88)',
  glassLight: 'rgba(20, 30, 54, 0.72)',
  surfaceHero: 'rgba(14, 21, 40, 0.86)',
  borderGold: 'rgba(232, 197, 123, 0.30)',
  borderGoldTop: 'rgba(232, 197, 123, 0.45)',
  borderSubtle: 'rgba(226, 232, 240, 0.12)',
  borderHairline: 'rgba(226, 232, 240, 0.08)',
  gold: '#E8C57B',
  silver: '#E2E8F0',
  muted: '#94A3B8',
  solar: '#FF6B35',
  crimson: '#E11D48',
  season: '#38BDF8',
  chronicle: '#F3D5B5',
  success: '#34D399',
  error: '#FB7185',
};

export const SERIF_FONT = Platform.select({
  ios: 'Baskerville',
  android: 'serif',
  default: 'Georgia, "Times New Roman", serif',
});

export const MONO_FONT = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

export type EventCategory = 'moon' | 'solar' | 'lunar' | 'season' | 'history';
export type LensMode = 'sky' | 'both' | 'history';
export type Hemisphere = 'north' | 'south';
export type CulturalCalendarType = 'none' | 'indian' | 'chinese' | 'japanese' | 'islamic' | 'hebrew' | 'thai';

export interface GregorianAdoption {
  year: number;
  month: number;
  day: number;
  skippedDays: number;
  note: string;
}

export interface CountryEra {
  start: number;
  end: number;
  name: string;
}

export interface CountryProfile {
  code: string;
  name: string;
  flag: string;
  region: string;
  hemisphere: Hemisphere;
  lat: number;
  lon: number;
  latSpan: number;
  lonSpan: number;
  utcOffsetMinutes: number;
  tzLabel: string;
  ianaTimeZone: string;
  gregorianAdoption: GregorianAdoption;
  culturalCalendar: CulturalCalendarType;
  eras: CountryEra[];
}

export interface CalDate {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

export interface EclipseVisibility {
  visible: boolean;
  level: 'total_or_central' | 'partial' | 'not_visible';
  label: string;
  detail: string;
}

export interface CelestialEvent {
  jde: number;       // Dynamical Time (TT) Julian Ephemeris Day
  jdUT: number;      // Universal Time (UT) Julian Day (Delta-T corrected)
  category: EventCategory;
  subType: string;
  title: string;
  desc: string;
  gamma?: number;
  gammaStr?: string;
  magnitude?: number;
  durationStr?: string;
  pathSummary?: string;
  countries?: string[];
  date: CalDate;     // UTC date/time
  dayOfYear: number;
  angle: number;
}

export interface MonthMeta {
  index: number;
  name: string;
  startAngle: number;
  midAngle: number;
  days: number;
}

export interface YearData {
  year: number;
  historical: boolean;
  countryCode: string;
  startJDE: number;
  endJDE: number;
  daysInYear: number;
  events: CelestialEvent[];
  months: MonthMeta[];
}

export interface ChronicleEntry {
  year: number;
  month: number;
  day: number;
  portal: boolean;
  thriller?: boolean;
  title: string;
  desc: string;
  countries: string[]; // ISO codes or 'GLOBAL'
}

export interface TestResult {
  id: string;
  name: string;
  passed: boolean;
  detail: string;
}

export interface PersonalMilestone {
  id: string;
  title: string;
  year: number;
  month: number;
  day: number;
  recurring: boolean; // If true, marks every year (e.g., family birthdays/anniversaries)
}

export interface CulturalDateInfo {
  calendarName: string;
  shortLabel: string;
  fullLabel: string;
  festival?: string;
}

export const DEG2RAD = Math.PI / 180;
export const MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const WEEKDAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
export const WEEKDAYS_SHORT = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
