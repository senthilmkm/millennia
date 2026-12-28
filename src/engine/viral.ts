import { Platform } from 'react-native';
import { CountryProfile, Hemisphere, MONTH_NAMES } from '../theme';
import AstronomyEngine, { buildMoonLitPath } from './astronomy';
import { DETECTIVE_CLUES, DetectiveClue } from './curiosity';

export interface CosmicWrapped {
  earthYears: number;
  daysLived: number;
  sunDistanceBillionKm: string;
  fullMoonsLived: number;
  mercuryAge: string;
  venusAge: string;
  marsAge: string;
  jupiterAge: string;
  nextFullMoonBirthdayYear: number | null;
}

export interface MoonMatchResult {
  date1: { y: number; m: number; d: number; weekday: string };
  date2: { y: number; m: number; d: number; weekday: string };
  moon1: { phase: number; illumination: number; phaseName: string };
  moon2: { phase: number; illumination: number; phaseName: string };
  harmonyPct: number;
  matchTitle: string;
  matchDesc: string;
  daysApart: number;
}

export interface DailyRiddleInfo {
  dayNumber: number;
  clue: DetectiveClue;
}

/**
 * Computes "Your Cosmic Wrapped" personal space stats 100% offline.
 */
export function computeCosmicWrapped(
  birthYear: number,
  birthMonth: number,
  birthDay: number,
  birthJDE: number,
  historical: boolean
): CosmicWrapped {
  const now = new Date();
  const nowJDE = AstronomyEngine.dateToJDE(
    now.getFullYear(),
    now.getMonth() + 1,
    now.getDate(),
    12,
    historical
  );
  const daysLived = Math.max(1, Math.round(nowJDE - birthJDE));
  const earthYears = daysLived / 365.2422;

  // Earth travels ~940 million km per orbit (~2.5736M km/day)
  const km = daysLived * 2_573_643;
  const sunDistanceBillionKm =
    km >= 1e9 ? `${(km / 1e9).toFixed(1)}B km` : `${Math.round(km / 1e6)}M km`;

  const fullMoonsLived = Math.floor(daysLived / 29.530588861);

  // Find next upcoming birthday falling near a Full Moon (within 1.3 days)
  let nextFullMoonBirthdayYear: number | null = null;
  const startSearch = Math.max(birthYear, now.getFullYear());
  for (let y = startSearch; y <= Math.min(2500, startSearch + 30); y++) {
    const maxDay =
      birthMonth === 2
        ? AstronomyEngine.isLeapYear(y, historical)
          ? 29
          : 28
        : [4, 6, 9, 11].includes(birthMonth)
          ? 30
          : 31;
    const bdJDE = AstronomyEngine.dateToJDE(y, birthMonth, Math.min(birthDay, maxDay), 12, historical);
    if (bdJDE < nowJDE) continue;
    const ms = AstronomyEngine.getMoonState(bdJDE);
    if (Math.abs(ms.phase - 0.5) < 0.045) {
      nextFullMoonBirthdayYear = y;
      break;
    }
  }

  return {
    earthYears,
    daysLived,
    sunDistanceBillionKm,
    fullMoonsLived,
    mercuryAge: (earthYears / 0.2408467).toFixed(1),
    venusAge: (earthYears / 0.61519726).toFixed(1),
    marsAge: (earthYears / 1.8808158).toFixed(1),
    jupiterAge: (earthYears / 11.862615).toFixed(2),
    nextFullMoonBirthdayYear,
  };
}

/**
 * Computes Viral "Soulmate / Two-Sky Moon Match" compatibility between two birthdays.
 * Checks how closely the two Moons complement each other into a Full Moon (or twin phase).
 */
export function computeMoonMatch(
  y1: number,
  m1: number,
  d1: number,
  y2: number,
  m2: number,
  d2: number,
  historical: boolean
): MoonMatchResult {
  const jde1 = AstronomyEngine.dateToJDE(y1, m1, d1, 12, historical);
  const jde2 = AstronomyEngine.dateToJDE(y2, m2, d2, 12, historical);
  const moon1 = AstronomyEngine.getMoonState(jde1);
  const moon2 = AstronomyEngine.getMoonState(jde2);
  const daysApart = Math.abs(Math.round(jde2 - jde1));

  // Full Moon complement score: waxing + waning whose illuminations sum to 100%
  const oppSides = (moon1.phase <= 0.5) !== (moon2.phase <= 0.5);
  const illumSumDiff = Math.abs(moon1.illumination + moon2.illumination - 1.0);
  const complementScore = Math.max(0, 1 - illumSumDiff) * (oppSides ? 100 : 88);

  // Twin phase score: nearly identical lunar phase
  let phaseDiff = Math.abs(moon1.phase - moon2.phase);
  if (phaseDiff > 0.5) phaseDiff = 1 - phaseDiff;
  const twinScore = Math.max(0, 1 - phaseDiff * 3.2) * 96;

  const harmonyPct = Math.min(100, Math.max(52, Math.round(Math.max(complementScore, twinScore))));

  let matchTitle = 'Cosmic Orbit Pair';
  let matchDesc = 'Your birth Moons dance across different quarters of the lunar cycle.';
  if (complementScore >= 88 && oppSides) {
    matchTitle = 'Full Moon Soulmate Match';
    matchDesc = 'Together, your two birth Moons interlock to form a glowing Full Moon!';
  } else if (twinScore >= 86) {
    matchTitle = 'Lunar Twin Souls';
    matchDesc = 'You were both born under nearly the exact same Moon in the sky.';
  } else if (harmonyPct >= 78) {
    matchTitle = 'Celestial Harmony';
    matchDesc = 'Your waxing and waning lunar light balance each other beautifully.';
  }

  return {
    date1: { y: y1, m: m1, d: d1, weekday: AstronomyEngine.getDayOfWeek(jde1, false) },
    date2: { y: y2, m: m2, d: d2, weekday: AstronomyEngine.getDayOfWeek(jde2, false) },
    moon1,
    moon2,
    harmonyPct,
    matchTitle,
    matchDesc,
    daysApart,
  };
}

/**
 * Deterministic Daily Cosmic Riddle (Wordle-style daily loop).
 */
export function getDailyRiddle(now = new Date()): DailyRiddleInfo {
  const epoch = Date.UTC(2026, 0, 1);
  const todayUTC = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const dayNumber = Math.max(1, Math.floor((todayUTC - epoch) / 86400000) + 1);
  const clue = DETECTIVE_CLUES[(dayNumber - 1) % DETECTIVE_CLUES.length];
  return { dayNumber, clue };
}

export function buildDailyShareGrid(
  dayNumber: number,
  clueTitle: string,
  trail: string[],
  elapsedSeconds: number
): string {
  const emojis = trail.length > 0 ? trail.join(' → ') : '🎯';
  return `✦ Millennia Daily Sky #${dayNumber}\n${clueTitle}\n${emojis} (${elapsedSeconds}s)\nCan you beat my time?`;
}

/**
 * Web Deep-Link parsing & URL builder (?date=YYYY-MM-DD&country=CODE).
 */
export function parseDeepLinkWeb(): { year: number; month: number; day: number; countryCode?: string } | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const dateParam = params.get('date');
    const countryParam = params.get('country') || params.get('c') || undefined;
    if (dateParam) {
      const m = dateParam.match(/^(\d{1,4})-(\d{1,2})-(\d{1,2})$/);
      if (m) {
        return {
          year: Math.min(2500, Math.max(1, parseInt(m[1], 10))),
          month: Math.min(12, Math.max(1, parseInt(m[2], 10))),
          day: Math.min(31, Math.max(1, parseInt(m[3], 10))),
          countryCode: countryParam?.toUpperCase(),
        };
      }
    }
  } catch {
    // Ignore malformed URLs
  }
  return null;
}

export function buildDeepLinkUrl(year: number, month: number, day: number, countryCode: string): string | null {
  const pad = (n: number) => String(n).padStart(2, '0');
  const dateStr = `${year}-${pad(month)}-${pad(day)}`;
  const countryQs = countryCode && countryCode !== 'GLOBAL' ? `&country=${countryCode}` : '';

  if (Platform.OS !== 'web') {
    return `millennia://?date=${dateStr}${countryQs}`;
  }
  if (typeof window === 'undefined') return null;
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('date', dateStr);
    if (countryCode && countryCode !== 'GLOBAL') {
      url.searchParams.set('country', countryCode);
    } else {
      url.searchParams.delete('country');
    }
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * Generates and downloads a 1080x1920 luxury 9:16 "Cosmic Poster" PNG on Web
 * using pure SVG -> Canvas export (zero external libraries).
 */
export async function downloadBirthPosterWeb(params: {
  weekday: string;
  year: number;
  month: number;
  day: number;
  country: CountryProfile;
  era: string;
  culturalLabel?: string;
  phase: number;
  phaseName: string;
  illuminationPct: number;
  hemisphere: Hemisphere;
  halleyText: string;
  skyTwinText: string;
  wrapped: CosmicWrapped;
}): Promise<boolean> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return false;

  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const moonPath = buildMoonLitPath(540, 620, 175, params.phase, params.hemisphere);
  const dateLine = `${params.weekday} · ${MONTH_NAMES[params.month - 1]} ${params.day}, ${params.year} AD`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">
    <defs>
      <radialGradient id="bg" cx="50%" cy="35%" r="70%">
        <stop offset="0%" stop-color="#111C38"/>
        <stop offset="60%" stop-color="#060A16"/>
        <stop offset="100%" stop-color="#03050B"/>
      </radialGradient>
    </defs>
    <rect width="1080" height="1920" fill="url(#bg)"/>
    <rect x="44" y="44" width="992" height="1832" rx="44" fill="none" stroke="#E8C57B" stroke-opacity="0.38" stroke-width="3"/>
    <circle cx="540" cy="620" r="245" fill="none" stroke="#E8C57B" stroke-opacity="0.22" stroke-width="2"/>
    <circle cx="540" cy="620" r="285" fill="none" stroke="#E8C57B" stroke-opacity="0.12" stroke-width="1.5"/>
    <text x="540" y="160" fill="#E8C57B" font-family="Georgia, serif" font-size="42" font-weight="700" letter-spacing="14" text-anchor="middle">MILLENNIA</text>
    <text x="540" y="218" fill="#94A3B8" font-family="monospace" font-size="24" letter-spacing="5" text-anchor="middle">MY BIRTH SKY · 1 AD – 2500 AD</text>
    <circle cx="540" cy="620" r="175" fill="#0B1120" stroke="#E2E8F0" stroke-opacity="0.35" stroke-width="3"/>
    ${moonPath ? `<path d="${moonPath}" fill="#E2E8F0"/>` : ''}
    <text x="540" y="960" fill="#E8C57B" font-family="monospace" font-size="28" letter-spacing="4" text-anchor="middle">${esc(dateLine)}</text>
    <text x="540" y="1032" fill="#FFFFFF" font-family="Georgia, serif" font-size="54" font-weight="700" text-anchor="middle">${esc(params.phaseName)} · ${params.illuminationPct}%</text>
    <text x="540" y="1095" fill="#F3D5B5" font-family="monospace" font-size="26" text-anchor="middle">${esc(params.country.name)} · ${esc(params.era)}</text>
    ${params.culturalLabel ? `<text x="540" y="1142" fill="#94A3B8" font-family="monospace" font-size="24" text-anchor="middle">${esc(params.culturalLabel)}</text>` : ''}
    <rect x="110" y="1205" width="860" height="445" rx="28" fill="#0B1120" fill-opacity="0.78" stroke="#E8C57B" stroke-opacity="0.32" stroke-width="2"/>
    <text x="540" y="1275" fill="#E8C57B" font-family="monospace" font-size="24" font-weight="700" letter-spacing="4" text-anchor="middle">COSMIC WRAPPED</text>
    <text x="540" y="1340" fill="#E2E8F0" font-family="sans-serif" font-size="28" text-anchor="middle">☀ Traveled ${esc(params.wrapped.sunDistanceBillionKm)} around the Sun</text>
    <text x="540" y="1398" fill="#E2E8F0" font-family="sans-serif" font-size="28" text-anchor="middle">🌕 Lived through ${params.wrapped.fullMoonsLived.toLocaleString()} Full Moons</text>
    <text x="540" y="1456" fill="#E2E8F0" font-family="sans-serif" font-size="28" text-anchor="middle">🪐 Age: ${params.wrapped.marsAge} on Mars · ${params.wrapped.mercuryAge} on Mercury</text>
    <text x="540" y="1514" fill="#F3D5B5" font-family="sans-serif" font-size="26" text-anchor="middle">☄ ${esc(params.halleyText)}</text>
    <text x="540" y="1572" fill="#94A3B8" font-family="sans-serif" font-size="24" text-anchor="middle">✦ Sky Twin: ${esc(params.skyTwinText)}</text>
    <text x="540" y="1790" fill="#94A3B8" font-family="monospace" font-size="22" letter-spacing="4" text-anchor="middle">CREATED WITH MILLENNIA CELESTIAL HOROLOGY</text>
  </svg>`;

  return new Promise((resolve) => {
    try {
      const img = new Image();
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 1080;
        canvas.height = 1920;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve(false);
          return;
        }
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(url);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `millennia-birth-sky-${params.year}-${params.month}-${params.day}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        resolve(true);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(false);
      };
      img.src = url;
    } catch {
      resolve(false);
    }
  });
}
