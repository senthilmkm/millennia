import { CountryProfile, CulturalCalendarType, DEG2RAD } from '../theme';
import { CityLocation } from '../data/almanacLocales';
import AstronomyEngine, { computeDeltaT, extract24HourFromParts, supportsIanaTimeZone } from './astronomy';
import { computeOuterPlanetPositions, computePlanetPositions } from './planets';
import { getCulturalDateInfo } from './culturalCalendars';

const RAD2DEG = 180 / Math.PI;
const mod360 = (d: number) => ((d % 360) + 360) % 360;
const sinD = (d: number) => Math.sin(d * DEG2RAD);
const cosD = (d: number) => Math.cos(d * DEG2RAD);

export type AlmanacSystem = 'auto' | CulturalCalendarType | 'western';

const TITHI_NAMES = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima',
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya',
];

const NAKSHATRA_NAMES = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra',
  'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni',
  'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta',
  'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
];

const YOGA_NAMES = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda',
  'Sukarma', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva',
  'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyan',
  'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla',
  'Brahma', 'Indra', 'Vaidhriti',
];

const MOVABLE_KARANAS = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Garaja', 'Vanija', 'Vishti (Bhadra)'];

const RASHI_VEDIC = [
  'Mesha (Aries)', 'Vrishabha (Taurus)', 'Mithuna (Gemini)', 'Karka (Cancer)',
  'Simha (Leo)', 'Kanya (Virgo)', 'Tula (Libra)', 'Vrishchika (Scorpio)',
  'Dhanu (Sagittarius)', 'Makara (Capricorn)', 'Kumbha (Aquarius)', 'Meena (Pisces)',
];

const ZODIAC_WESTERN = [
  'Aries ♈', 'Taurus ♉', 'Gemini ♊', 'Cancer ♋', 'Leo ♌', 'Virgo ♍',
  'Libra ♎', 'Scorpio ♏', 'Sagittarius ♐', 'Capricorn ♑', 'Aquarius ♒', 'Pisces ♓',
];

const SOLAR_TERMS_24 = [
  'Chunfen (Spring Equinox)', 'Qingming (Clear & Bright)', 'Guyu (Grain Rain)',
  'Lixia (Start of Summer)', 'Xiaoman (Grain Buds)', 'Mangzhong (Grain in Ear)',
  'Xiazhi (Summer Solstice)', 'Xiaoshu (Minor Heat)', 'Dashu (Major Heat)',
  'Liqiu (Start of Autumn)', 'Chushu (End of Heat)', 'Bailu (White Dew)',
  'Qiufen (Autumn Equinox)', 'Hanlu (Cold Dew)', 'Shuangjiang (Frost Descent)',
  'Lidong (Start of Winter)', 'Xiaoxue (Minor Snow)', 'Daxue (Major Snow)',
  'Dongzhi (Winter Solstice)', 'Xiaohan (Minor Cold)', 'Dahan (Major Cold)',
  'Lichun (Start of Spring)', 'Yushui (Rain Water)', 'Jingzhe (Awakening)',
];

// Rahu Kaal, Yamaganda & Gulika Kaal 1-indexed 8th-of-day segment by weekday (0=Mon..6=Sun)
const RAHU_KAAL_SLOT = [2, 7, 5, 6, 4, 3, 8];
const YAMAGANDA_SLOT = [4, 3, 2, 1, 7, 6, 5];
const GULIKA_KAAL_SLOT = [6, 5, 4, 3, 2, 1, 7];

/**
 * Converts Universal Time Julian Day (jdUT) to Terrestrial Time (jdTT = jdUT + DeltaT/86400).
 * Ensures arcminute precision for Sun, Moon, Tithi, Nakshatra, and Ayanamsa from 1 AD to 2500 AD.
 */
function toTT(jdUT: number): number {
  const approxYear = 2000 + (jdUT - 2451545.0) / 365.25;
  return jdUT + computeDeltaT(approxYear) / 86400;
}

/**
 * Jean Meeus Ch. 25 — Apparent Ecliptic Longitude of the Sun (accuracy < 0.01 deg).
 */
export function computeSunLongitude(jdUT: number): number {
  const T = (toTT(jdUT) - 2451545.0) / 36525.0;
  const T2 = T * T;
  const L0 = mod360(280.46646 + 36000.76983 * T + 0.0003032 * T2);
  const M = mod360(357.52911 + 35999.05029 * T - 0.0001537 * T2);
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T2) * sinD(M) +
    (0.019993 - 0.000101 * T) * sinD(2 * M) +
    0.000289 * sinD(3 * M);
  const trueLon = L0 + C;
  const omega = 125.04 - 1934.136 * T;
  const apparentLon = trueLon - 0.00569 - 0.00478 * sinD(omega);
  return mod360(apparentLon);
}

/**
 * Jean Meeus Ch. 47 — High-precision Geocentric Ecliptic Longitude of the Moon
 * (16 principal periodic terms; accuracy ~0.02 deg / ~1 arcminute).
 */
export function computeMoonLongitude(jdUT: number): number {
  const T = (toTT(jdUT) - 2451545.0) / 36525.0;
  const T2 = T * T;
  const T3 = T2 * T;
  const Lp = mod360(218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841);
  const D = mod360(297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868);
  const M = mod360(357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000);
  const Mp = mod360(134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699);
  const F = mod360(93.272095 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000);
  const E = 1 - 0.002516 * T - 0.0000074 * T2;

  const sigmaL =
    6.288774 * sinD(Mp) +
    1.274027 * sinD(2 * D - Mp) +
    0.658314 * sinD(2 * D) +
    0.213618 * sinD(2 * Mp) -
    0.185116 * E * sinD(M) -
    0.114332 * sinD(2 * F) +
    0.058793 * sinD(2 * D - 2 * Mp) +
    0.057066 * E * sinD(2 * D - M - Mp) +
    0.053322 * sinD(2 * D + Mp) +
    0.045758 * E * sinD(2 * D - M) -
    0.040923 * E * sinD(M - Mp) -
    0.03472 * sinD(D) -
    0.030383 * E * sinD(M + Mp) +
    0.015327 * sinD(2 * D - 2 * F) -
    0.012528 * sinD(Mp + 2 * F) +
    0.01098 * sinD(Mp - 2 * F);

  return mod360(Lp + sigmaL);
}

/**
 * Mean Lunar Ascending Node (Rahu) tropical longitude (Meeus Ch. 47).
 */
export function computeRahuTropicalLon(jdUT: number): number {
  const T = (toTT(jdUT) - 2451545.0) / 36525.0;
  return mod360(125.0445479 - 1934.1362891 * T + 0.0020754 * T * T);
}

/**
 * Official Indian Government / Drik Panchang Lahiri (Chitrapaksha) Ayanamsa in degrees.
 * 23° 51' 11" (23.853056°) at J2000.0 + precession 50.290966"/year.
 */
export function computeLahiriAyanamsa(jdUT: number): number {
  const T = (toTT(jdUT) - 2451545.0) / 36525.0;
  return 23.853056 + 1.3969713 * T + 0.0003086 * T * T;
}

export function formatDegMin(lon: number): string {
  const inSign = mod360(lon) % 30;
  const deg = Math.floor(inSign);
  const min = Math.floor((inSign - deg) * 60);
  return `${String(deg).padStart(2, '0')}°${String(min).padStart(2, '0')}'`;
}

function getEffectiveOffsetMins(
  country: CountryProfile,
  useUTC: boolean,
  city?: CityLocation | null
): number {
  if (useUTC) return 0;
  if (city) return city.utcOffsetMinutes;
  if (country.code === 'GLOBAL') return 0; // Greenwich (UTC) reference
  return country.utcOffsetMinutes;
}

export const NO_DST_ZONES = new Set([
  'Asia/Kolkata', 'Asia/Tokyo', 'Asia/Shanghai', 'Asia/Hong_Kong',
  'Asia/Riyadh', 'Asia/Dubai', 'Asia/Singapore', 'Asia/Seoul',
  'Asia/Taipei', 'Asia/Bangkok', 'Asia/Jakarta', 'Asia/Manila',
  'Asia/Karachi', 'Asia/Dhaka', 'Asia/Kathmandu', 'Asia/Colombo',
  'Asia/Ho_Chi_Minh', 'Asia/Kuala_Lumpur', 'Asia/Kuching', 'Asia/Makassar', 'Asia/Jayapura',
  'Asia/Yekaterinburg', 'Asia/Novosibirsk', 'Asia/Omsk', 'Asia/Krasnoyarsk', 'Asia/Irkutsk', 'Asia/Vladivostok',
  'Europe/Moscow', 'Europe/Samara', 'Europe/Volgograd', 'Europe/Saratov', 'Europe/Kaliningrad', 'Europe/Istanbul',
  'Africa/Johannesburg', 'Africa/Lagos', 'Africa/Nairobi',
  'Australia/Brisbane', 'Australia/Perth', 'Australia/Darwin',
  'America/Regina',
  'America/Sao_Paulo', 'America/Belem', 'America/Fortaleza', 'America/Recife', 'America/Maceio', 'America/Manaus', 'America/Campo_Grande', 'America/Cuiaba',
  'America/Mexico_City', 'America/Monterrey', 'America/Merida', 'America/Cancun', 'America/Hermosillo',
  'America/Bogota', 'America/Lima',
  'America/Argentina/Buenos_Aires', 'America/Argentina/Cordoba', 'America/Argentina/Mendoza', 'America/Argentina/San_Juan', 'America/Argentina/Ushuaia',
]);

/**
 * Returns the exact UTC offset in minutes for a specific JD, accounting for DST in 1900–2100
 * when supported by the runtime, while using deterministic fixed offsets for NO_DST_ZONES.
 */
export function getEffectiveOffsetMinsForJD(
  jdUT: number,
  country: CountryProfile,
  useUTC: boolean,
  city?: CityLocation | null
): number {
  const base = getEffectiveOffsetMins(country, useUTC, city);
  if (useUTC) return 0;
  const tz = city ? city.ianaTimeZone : country.ianaTimeZone;
  if (!city && country.code === 'GLOBAL') return base;
  if (NO_DST_ZONES.has(tz) || !supportsIanaTimeZone()) return base;
  const approxYear = 2000 + (jdUT - 2451545.0) / 365.25;
  if (approxYear < 1900 || approxYear > 2100) return base;
  try {
    const utcMs = (jdUT - 2440587.5) * 86400000;
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).formatToParts(new Date(utcMs));
    const g = (t: string) => parseInt(parts.find((p) => p.type === t)?.value || '0', 10);
    const tzAsUtc = Date.UTC(g('year'), g('month') - 1, g('day'), extract24HourFromParts(parts), g('minute'));
    return Math.round((tzAsUtc - utcMs) / 900000) * 15;
  } catch {
    return base;
  }
}

function formatLocalTimeFromJD(
  jdUT: number,
  country: CountryProfile,
  useUTC: boolean,
  city?: CityLocation | null
): string {
  const d = AstronomyEngine.jdeToDate(jdUT, true);
  const tz = city ? city.ianaTimeZone : country.ianaTimeZone;
  if (
    !useUTC &&
    (city || country.code !== 'GLOBAL') &&
    !NO_DST_ZONES.has(tz) &&
    d.year >= 1900 &&
    d.year <= 2100 &&
    supportsIanaTimeZone()
  ) {
    try {
      const unixMs = Math.round((jdUT - 2440587.5) * 86400000) + 30000;
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).formatToParts(new Date(unixMs));
      const h = parts.find((p) => p.type === 'hour')?.value || '';
      const m = parts.find((p) => p.type === 'minute')?.value || '';
      const dp = parts.find((p) => p.type === 'dayPeriod')?.value || '';
      if (h && m) return `${h}:${m} ${dp}`;
    } catch {
      // Fallback below
    }
  }
  const offsetMins = getEffectiveOffsetMins(country, useUTC, city);
  const shifted = AstronomyEngine.jdeToDate(jdUT + offsetMins / 1440, true);
  const h12 = shifted.hour % 12 || 12;
  const ampm = shifted.hour >= 12 ? 'PM' : 'AM';
  return `${String(h12).padStart(2, '0')}:${String(shifted.minute).padStart(2, '0')} ${ampm}`;
}

function formatEndTimeFromJD(
  endJdUT: number,
  refJdUT: number,
  country: CountryProfile,
  useUTC: boolean,
  city?: CityLocation | null
): string {
  const baseStr = formatLocalTimeFromJD(endJdUT, country, useUTC, city);
  const refShift = getEffectiveOffsetMinsForJD(refJdUT, country, useUTC, city) / 1440;
  const endShift = getEffectiveOffsetMinsForJD(endJdUT, country, useUTC, city) / 1440;
  const refDay = Math.floor(refJdUT + refShift + 0.5);
  const endDay = Math.floor(endJdUT + endShift + 0.5);
  return endDay > refDay ? `${baseStr} (+1d)` : baseStr;
}

/**
 * Binary-searches the exact JD when a monotonically increasing angular value
 * crosses `targetDeg` within [jdStart, jdStart + maxSearchDays].
 */
function findTransitionJD(
  jdStart: number,
  evalAngle: (jd: number) => number,
  stepDeg: number,
  maxSearchDays = 1.4
): number {
  const startVal = evalAngle(jdStart);
  const idx = Math.floor(startVal / stepDeg);
  const target = (idx + 1) * stepDeg;

  let lo = jdStart;
  let hi = jdStart + maxSearchDays;
  const progressFromStart = (jd: number) => {
    let diff = evalAngle(jd) - startVal;
    if (diff < -180) diff += 360;
    return startVal + diff;
  };

  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) / 2;
    if (progressFromStart(mid) >= target) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}

/**
 * NOAA / Meeus Ch. 15 Sunrise, Solar Noon, and Sunset calculation for any lat/lon.
 * Anchored cleanly to the observer's LOCAL calendar date via `offsetMins`.
 */
export function computeSunTimes(
  jdUT: number,
  lat: number,
  lon: number,
  offsetMins = 0
): { sunriseJD: number; solarNoonJD: number; sunsetJD: number; dayLengthStr: string } | null {
  // Anchor to 00:00 UT of the observer's LOCAL calendar date (fixes Americas evening & Asia post-midnight drift)
  const localDayNum = Math.floor(jdUT + offsetMins / 1440 + 0.5);
  const jdMidnightUT = localDayNum - 0.5;
  // Evaluate solar declination & EoT near local solar noon (~12:00 - lon/15 UT)
  const jdSolarNoonApprox = jdMidnightUT + 0.5 - lon / 360;
  const T = (toTT(jdSolarNoonApprox) - 2451545.0) / 36525.0;
  const L0 = mod360(280.46646 + 36000.76983 * T);
  const M = mod360(357.52911 + 35999.05029 * T);
  const e = 0.016708634 - 0.000042037 * T;
  const eps = 23.439291 - 0.0130042 * T;
  const y = Math.tan((eps / 2) * DEG2RAD) ** 2;

  // Equation of time in minutes
  const EoT =
    4 *
    RAD2DEG *
    (y * sinD(2 * L0) -
      2 * e * sinD(M) +
      4 * e * y * sinD(M) * cosD(2 * L0) -
      0.5 * y * y * sinD(4 * L0) -
      1.25 * e * e * sinD(2 * M));

  const sunLon = computeSunLongitude(jdSolarNoonApprox);
  const dec = Math.asin(sinD(eps) * sinD(sunLon)) * RAD2DEG;

  const cosH0 = (cosD(90.833) - sinD(lat) * sinD(dec)) / (cosD(lat) * cosD(dec));
  if (cosH0 < -1 || cosH0 > 1) return null; // Polar day or polar night

  const H0Deg = Math.acos(cosH0) * RAD2DEG;
  const solarNoonMinsUT = 720 - 4 * lon - EoT;
  const sunriseMinsUT = solarNoonMinsUT - H0Deg * 4;
  const sunsetMinsUT = solarNoonMinsUT + H0Deg * 4;

  const totalDayMins = Math.round(H0Deg * 8);
  const dh = Math.floor(totalDayMins / 60);
  const dm = totalDayMins % 60;

  return {
    sunriseJD: jdMidnightUT + sunriseMinsUT / 1440,
    solarNoonJD: jdMidnightUT + solarNoonMinsUT / 1440,
    sunsetJD: jdMidnightUT + sunsetMinsUT / 1440,
    dayLengthStr: `${dh}h ${dm}m`,
  };
}

/**
 * Computes Moon apparent altitude in degrees for any JD, latitude, and longitude
 * (Meeus Ch. 47 ecliptic lon/lat + equatorial conversion + GMST hour angle).
 */
function computeMoonAltitudeDeg(jdUT: number, lat: number, lon: number): number {
  const T = (jdUT - 2451545.0) / 36525.0;
  const lonMoon = computeMoonLongitude(jdUT);
  const D = mod360(297.8501921 + 445267.1114034 * T);
  const Mp = mod360(134.9633964 + 477198.8675055 * T);
  const F = mod360(93.272095 + 483202.0175233 * T);
  const latMoon =
    5.128122 * sinD(F) +
    0.280602 * sinD(Mp + F) +
    0.277693 * sinD(Mp - F) +
    0.173237 * sinD(2 * D - F);

  const eps = 23.439291 - 0.0130042 * T;
  const sinDec = sinD(latMoon) * cosD(eps) + cosD(latMoon) * sinD(eps) * sinD(lonMoon);
  const decRad = Math.asin(Math.max(-1, Math.min(1, sinDec)));
  const raRad = Math.atan2(
    sinD(lonMoon) * cosD(eps) - Math.tan(latMoon * DEG2RAD) * sinD(eps),
    cosD(lonMoon)
  );
  const raDeg = mod360(raRad * RAD2DEG);

  // Greenwich Mean Sidereal Time (Meeus Ch. 12)
  const gmst = mod360(
    280.46061837 +
      360.98564736629 * (jdUT - 2451545.0) +
      0.000387933 * T * T
  );
  const H = mod360(gmst + lon - raDeg);
  const sinAlt =
    sinD(lat) * Math.sin(decRad) +
    cosD(lat) * Math.cos(decRad) * cosD(H);
  return Math.asin(Math.max(-1, Math.min(1, sinAlt))) * RAD2DEG;
}

/**
 * Finds exact local Moonrise and Moonset JD within the active local calendar day
 * (30-min scan + 8-step bisection -> < 0.5 min precision).
 */
export function computeMoonTimes(
  jdUT: number,
  lat: number,
  lon: number,
  offsetMins: number
): { moonriseJD: number | null; moonsetJD: number | null } {
  const shiftDays = offsetMins / 1440;
  // Local 00:00 of the observer's LOCAL calendar date converted back to UT
  const localMidnightUT = Math.floor(jdUT + shiftDays + 0.5) - 0.5 - shiftDays;
  const h0 = 0.125; // Standard Meeus Ch. 15 Moonrise/Moonset horizon threshold (+0.125 deg)

  let moonriseJD: number | null = null;
  let moonsetJD: number | null = null;
  const steps = 48; // 30-min intervals across 24 hours
  let prevAlt = computeMoonAltitudeDeg(localMidnightUT, lat, lon) - h0;

  for (let i = 1; i <= steps; i++) {
    const t0 = localMidnightUT + (i - 1) / steps;
    const t1 = localMidnightUT + i / steps;
    const curAlt = computeMoonAltitudeDeg(t1, lat, lon) - h0;

    if (prevAlt < 0 && curAlt >= 0 && moonriseJD === null) {
      let lo = t0;
      let hi = t1;
      for (let b = 0; b < 8; b++) {
        const mid = (lo + hi) / 2;
        if (computeMoonAltitudeDeg(mid, lat, lon) - h0 >= 0) hi = mid;
        else lo = mid;
      }
      moonriseJD = (lo + hi) / 2;
    } else if (prevAlt >= 0 && curAlt < 0 && moonsetJD === null) {
      let lo = t0;
      let hi = t1;
      for (let b = 0; b < 8; b++) {
        const mid = (lo + hi) / 2;
        if (computeMoonAltitudeDeg(mid, lat, lon) - h0 >= 0) lo = mid;
        else hi = mid;
      }
      moonsetJD = (lo + hi) / 2;
    }
    prevAlt = curAlt;
  }

  return { moonriseJD, moonsetJD };
}

export interface EphemerisBody {
  id: string;
  symbol: string;
  name: string;
  vedicName: string;
  tropicalLon: number;
  siderealLon: number;
  tropicalSignIdx: number;
  siderealSignIdx: number;
  tropicalSign: string;
  vedicSign: string;
  degMinTropical: string;
  degMinSidereal: string;
  nakshatraIdx: number;
  nakshatra: string;
  pada: number;
  retrograde: boolean;
}

export interface GrahanAlertInfo {
  title: string;
  category: 'solar' | 'lunar';
  visibleInCountry: boolean;
  visibilityLabel: string;
  peakTimeStr: string;
  sutakStartStr: string;
  sutakHours: number;
}

export interface DailyAlmanacReport {
  systemUsed: Exclude<AlmanacSystem, 'auto'>;
  ayanamsaStr: string;
  ayanamsaDegMin: string;
  locationLabel: string;
  siderealSunSignIdx: number;
  moonRashiIdx: number;
  tithiIdx: number;
  nakshatraIdx: number;
  yogaIdx: number;
  // Panchang 5 Limbs
  tithiName: string;
  paksha: 'Shukla Paksha' | 'Krishna Paksha';
  tithiEndStr: string;
  nakshatraName: string;
  nakshatraPada: number;
  nakshatraEndStr: string;
  yogaName: string;
  yogaEndStr: string;
  karanaName: string;
  moonRashi: string;
  sunRashi: string;
  // Sun & Muhurta Timings
  sunriseStr: string;
  sunsetStr: string;
  moonriseStr: string;
  moonsetStr: string;
  solarNoonStr: string;
  dayLengthStr: string;
  rahuKaalStr: string;
  yamagandaStr: string;
  gulikaKaalStr: string;
  brahmaMuhuratStr: string;
  abhijitStr: string;
  // East Asian & Islamic & Cultural
  solarTermIdx: number;
  solarTerm24: string;
  hilalStatus: string;
  moonAgeDays: string;
  culturalSummary: string | null;
  festivalHighlight: string | null;
  grahanInfo: GrahanAlertInfo | null;
  // 9-Body Astrologer Ephemeris (Navagraha) + Outer Planets for Western mode
  ephemeris: EphemerisBody[];
  outerPlanets: EphemerisBody[];
}

export function resolveAlmanacSystem(
  override: AlmanacSystem,
  country: CountryProfile
): Exclude<AlmanacSystem, 'auto'> {
  if (override !== 'auto') return override;
  if (country.culturalCalendar !== 'none') return country.culturalCalendar;
  return 'western';
}

/**
 * Master Precision Almanac & Astrologer Ephemeris Calculator (100% offline, 1 AD - 2500 AD).
 */
export function computeDailyAlmanac(
  jdUT: number,
  country: CountryProfile,
  useUTC: boolean,
  overrideSystem: AlmanacSystem = 'auto',
  city?: CityLocation | null
): DailyAlmanacReport {
  const systemUsed = resolveAlmanacSystem(overrideSystem, country);
  const ayanamsa = computeLahiriAyanamsa(jdUT);
  const ayanDeg = Math.floor(ayanamsa);
  const ayanMin = Math.floor((ayanamsa - ayanDeg) * 60);
  const ayanamsaDegMin = `${ayanDeg}°${String(ayanMin).padStart(2, '0')}'`;
  const ayanamsaStr = `${ayanamsaDegMin} (Lahiri)`;
  const locationLabel = city
    ? `${city.name} (${useUTC ? 'UTC' : city.tzLabel})`
    : country.code === 'GLOBAL'
      ? 'Greenwich (UTC)'
      : country.name;

  const sunLon = computeSunLongitude(jdUT);
  const moonLon = computeMoonLongitude(jdUT);
  const sidSun = mod360(sunLon - ayanamsa);
  const sidMoon = mod360(moonLon - ayanamsa);
  const siderealSunSignIdx = Math.floor(sidSun / 30) % 12;

  // 1. Tithi (exact 12 deg elongation + bisection end time)
  const elong = mod360(moonLon - sunLon);
  const tithiIdx = Math.floor(elong / 12) % 30;
  const paksha = tithiIdx < 15 ? 'Shukla Paksha' : 'Krishna Paksha';
  const tithiName = TITHI_NAMES[tithiIdx];
  const tithiEndJD = findTransitionJD(
    jdUT,
    (jd) => mod360(computeMoonLongitude(jd) - computeSunLongitude(jd)),
    12,
    1.35
  );

  // 2. Nakshatra (exact 13°20' sidereal Moon + Pada 1..4 + bisection end time)
  const nakStep = 360 / 27;
  const nakIdx = Math.floor(sidMoon / nakStep) % 27;
  const nakPada = (Math.floor((sidMoon % nakStep) / (nakStep / 4)) % 4) + 1;
  const nakEndJD = findTransitionJD(
    jdUT,
    (jd) => mod360(computeMoonLongitude(jd) - computeLahiriAyanamsa(jd)),
    nakStep,
    1.35
  );

  // 3. Yoga (exact 13°20' of sidereal Sun + sidereal Moon)
  const yogaAngle = mod360(sidSun + sidMoon);
  const yogaIdx = Math.floor(yogaAngle / nakStep) % 27;
  const yogaEndJD = findTransitionJD(
    jdUT,
    (jd) =>
      mod360(
        computeSunLongitude(jd) + computeMoonLongitude(jd) - 2 * computeLahiriAyanamsa(jd)
      ),
    nakStep,
    1.35
  );

  // 4. Karana (6 deg half-Tithi)
  const karanaNum = Math.floor(elong / 6); // 0..59
  let karanaName: string;
  if (karanaNum === 0) karanaName = 'Kimstughna';
  else if (karanaNum === 57) karanaName = 'Shakuni';
  else if (karanaNum === 58) karanaName = 'Chatushpada';
  else if (karanaNum === 59) karanaName = 'Naga';
  else karanaName = MOVABLE_KARANAS[(karanaNum - 1) % 7];

  // 5. Sunrise, Sunset, Rahu Kaal, Yamaganda, Gulika Kaal, Brahma & Abhijit Muhurat
  const lat = city ? city.lat : country.code === 'GLOBAL' ? 51.4769 : country.lat;
  const lon = city ? city.lon : country.code === 'GLOBAL' ? 0.0 : country.lon;
  const offsetMins = getEffectiveOffsetMinsForJD(jdUT, country, useUTC, city);
  const localShiftDays = offsetMins / 1440;
  const sunTimes = computeSunTimes(jdUT, lat, lon, offsetMins);
  // Align weekday directly with the observer's LOCAL calendar date (0=Mon..6=Sun) so
  // Sunday evening in the Americas or post-midnight in Asia always gets the exact local weekday.
  const wdIdx = ((Math.floor(jdUT + localShiftDays + 0.5) % 7) + 7) % 7;

  let sunriseStr = '--:--';
  let sunsetStr = '--:--';
  let solarNoonStr = '--:--';
  let dayLengthStr = '--';
  let rahuKaalStr = '--';
  let yamagandaStr = '--';
  let gulikaKaalStr = '--';
  let brahmaMuhuratStr = '--';
  let abhijitStr = '--';

  if (sunTimes) {
    sunriseStr = formatLocalTimeFromJD(sunTimes.sunriseJD, country, useUTC, city);
    sunsetStr = formatLocalTimeFromJD(sunTimes.sunsetJD, country, useUTC, city);
    solarNoonStr = formatLocalTimeFromJD(sunTimes.solarNoonJD, country, useUTC, city);
    dayLengthStr = sunTimes.dayLengthStr;

    const seg = (sunTimes.sunsetJD - sunTimes.sunriseJD) / 8;
    const rSlot = RAHU_KAAL_SLOT[wdIdx] - 1;
    const ySlot = YAMAGANDA_SLOT[wdIdx] - 1;
    const gSlot = GULIKA_KAAL_SLOT[wdIdx] - 1;
    rahuKaalStr = `${formatLocalTimeFromJD(sunTimes.sunriseJD + rSlot * seg, country, useUTC, city)} – ${formatLocalTimeFromJD(sunTimes.sunriseJD + (rSlot + 1) * seg, country, useUTC, city)}`;
    yamagandaStr = `${formatLocalTimeFromJD(sunTimes.sunriseJD + ySlot * seg, country, useUTC, city)} – ${formatLocalTimeFromJD(sunTimes.sunriseJD + (ySlot + 1) * seg, country, useUTC, city)}`;
    gulikaKaalStr = `${formatLocalTimeFromJD(sunTimes.sunriseJD + gSlot * seg, country, useUTC, city)} – ${formatLocalTimeFromJD(sunTimes.sunriseJD + (gSlot + 1) * seg, country, useUTC, city)}`;
    // Brahma Muhurat: 2 Muhurtas (96 min) to 1 Muhurta (48 min) before local Sunrise
    brahmaMuhuratStr = `${formatLocalTimeFromJD(sunTimes.sunriseJD - 96 / 1440, country, useUTC, city)} – ${formatLocalTimeFromJD(sunTimes.sunriseJD - 48 / 1440, country, useUTC, city)}`;
    // Abhijit Muhurat: exact 8th of 15 daytime Muhurtas centered on local Solar Noon
    const abhHalf = (sunTimes.sunsetJD - sunTimes.sunriseJD) / 30;
    abhijitStr = `${formatLocalTimeFromJD(sunTimes.solarNoonJD - abhHalf, country, useUTC, city)} – ${formatLocalTimeFromJD(sunTimes.solarNoonJD + abhHalf, country, useUTC, city)}`;
  }

  // 5b. Moonrise & Moonset (Chandrodaya / Chandrast)
  const moonTimes = computeMoonTimes(jdUT, lat, lon, offsetMins);
  const moonriseStr = moonTimes.moonriseJD
    ? formatLocalTimeFromJD(moonTimes.moonriseJD, country, useUTC, city)
    : 'No Rise';
  const moonsetStr = moonTimes.moonsetJD
    ? formatLocalTimeFromJD(moonTimes.moonsetJD, country, useUTC, city)
    : 'No Set';

  // 6. East Asian 24 Solar Terms (Jieqi) & Islamic Hilal Crescent Visibility
  const termIdx = Math.floor(sunLon / 15) % 24;
  const solarTerm24 = SOLAR_TERMS_24[termIdx];

  const moonAge = (elong / 360) * 29.530588861;
  let hilalStatus: string;
  if (elong < 7 || elong > 353) hilalStatus = 'Conjunction (Not Visible)';
  else if (elong < 11.5) hilalStatus = 'Optical Aid Needed (Young Hilal)';
  else if (elong <= 22) hilalStatus = 'Crescent Visible to Naked Eye (Hilal!)';
  else hilalStatus = `Moon Age ${moonAge.toFixed(1)}d · Elongation ${Math.round(elong)}°`;

  // 7. Cultural Date & Festival Detection
  const calDate = AstronomyEngine.jdeToDate(jdUT, true, country.gregorianAdoption);
  const moonPhase = elong / 360;
  const cult = getCulturalDateInfo(
    systemUsed === 'western' ? 'none' : systemUsed,
    calDate,
    jdUT,
    moonPhase
  );
  let festivalHighlight = cult?.festival || null;
  if (tithiName === 'Ekadashi') festivalHighlight = `${paksha.split(' ')[0]} Ekadashi (Fasting Day)`;
  else if (tithiName === 'Purnima') festivalHighlight = 'Purnima (Full Moon Sacred Day)';
  else if (tithiName === 'Amavasya') festivalHighlight = 'Amavasya (New Moon Observance)';
  else if (tithiIdx === 28) festivalHighlight = 'Masik Shivaratri (Krishna Chaturdashi)';

  // 7b. Grahan (Eclipse) & Sutak Detection on the active local calendar date
  let grahanInfo: GrahanAlertInfo | null = null;
  if (calDate.year >= 1 && calDate.year <= 2500) {
    const nearestEc = AstronomyEngine.findNearestEclipse(jdUT, calDate.year, true, country, false);
    if (nearestEc && Math.abs(nearestEc.jdUT - jdUT) <= 1.2) {
      const localDayActive = AstronomyEngine.jdeToDate(jdUT + localShiftDays, true, country.gregorianAdoption);
      const localDayEc = AstronomyEngine.jdeToDate(
        nearestEc.jdUT + localShiftDays,
        true,
        country.gregorianAdoption
      );
      if (
        localDayActive.year === localDayEc.year &&
        localDayActive.month === localDayEc.month &&
        localDayActive.day === localDayEc.day
      ) {
        const vis = AstronomyEngine.computeEclipseVisibility(nearestEc, country);
        const sutakHours = nearestEc.category === 'solar' ? 12 : 9;
        const sutakJD = nearestEc.jdUT - sutakHours / 24;
        grahanInfo = {
          title: nearestEc.title,
          category: nearestEc.category as 'solar' | 'lunar',
          visibleInCountry: vis.visible,
          visibilityLabel: vis.label,
          peakTimeStr: formatLocalTimeFromJD(nearestEc.jdUT, country, useUTC, city),
          sutakStartStr: formatLocalTimeFromJD(sutakJD, country, useUTC, city),
          sutakHours,
        };
      }
    }
  }

  // 8. 9-Body Navagraha / Astrologer Ephemeris (with Retrograde detection!)
  const planetsNow = computePlanetPositions(jdUT);
  const planetsNext = computePlanetPositions(jdUT + 0.5);
  const rahuTrop = computeRahuTropicalLon(jdUT);
  const ketuTrop = mod360(rahuTrop + 180);

  const makeBody = (
    id: string,
    symbol: string,
    name: string,
    vedicName: string,
    tropLon: number,
    retrograde: boolean
  ): EphemerisBody => {
    const sidLon = mod360(tropLon - ayanamsa);
    const nIdx = Math.floor(sidLon / nakStep) % 27;
    const pada = (Math.floor((sidLon % nakStep) / (nakStep / 4)) % 4) + 1;
    const tropSignIdx = Math.floor(tropLon / 30) % 12;
    const sidSignIdx = Math.floor(sidLon / 30) % 12;
    return {
      id,
      symbol,
      name,
      vedicName,
      tropicalLon: tropLon,
      siderealLon: sidLon,
      tropicalSignIdx: tropSignIdx,
      siderealSignIdx: sidSignIdx,
      tropicalSign: ZODIAC_WESTERN[tropSignIdx],
      vedicSign: RASHI_VEDIC[sidSignIdx],
      degMinTropical: formatDegMin(tropLon),
      degMinSidereal: formatDegMin(sidLon),
      nakshatraIdx: nIdx,
      nakshatra: NAKSHATRA_NAMES[nIdx],
      pada,
      retrograde,
    };
  };

  const vedicNames: Record<string, string> = {
    mercury: 'Budha',
    venus: 'Shukra',
    mars: 'Mangala',
    jupiter: 'Guru',
    saturn: 'Shani',
  };

  const ephemeris: EphemerisBody[] = [
    makeBody('sun', '☉', 'Sun', 'Surya', sunLon, false),
    makeBody('moon', '☽', 'Moon', 'Chandra', moonLon, false),
    ...planetsNow.map((p, i) => {
      const nextLon = planetsNext[i].geoLon;
      let delta = nextLon - p.geoLon;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      return makeBody(p.id, p.symbol, p.name, vedicNames[p.id] || p.name, p.geoLon, delta < 0);
    }),
    makeBody('rahu', '☊', 'North Node', 'Rahu', rahuTrop, true),
    makeBody('ketu', '☋', 'South Node', 'Ketu', ketuTrop, true),
  ];

  // Outer Planets (Uranus, Neptune, Pluto) for Western Tropical Astrology
  const outerNow = computeOuterPlanetPositions(jdUT);
  const outerNext = computeOuterPlanetPositions(jdUT + 1.0);
  const outerPlanets: EphemerisBody[] = outerNow.map((p, i) => {
    let delta = outerNext[i].geoLon - p.geoLon;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    return makeBody(p.id, p.symbol, p.name, p.name, p.geoLon, delta < 0);
  });

  return {
    systemUsed,
    ayanamsaStr,
    ayanamsaDegMin,
    locationLabel,
    siderealSunSignIdx,
    moonRashiIdx: Math.floor(sidMoon / 30) % 12,
    tithiIdx,
    nakshatraIdx: nakIdx,
    yogaIdx,
    tithiName,
    paksha,
    tithiEndStr: formatEndTimeFromJD(tithiEndJD, jdUT, country, useUTC, city),
    nakshatraName: NAKSHATRA_NAMES[nakIdx],
    nakshatraPada: nakPada,
    nakshatraEndStr: formatEndTimeFromJD(nakEndJD, jdUT, country, useUTC, city),
    yogaName: YOGA_NAMES[yogaIdx],
    yogaEndStr: formatEndTimeFromJD(yogaEndJD, jdUT, country, useUTC, city),
    karanaName,
    moonRashi: RASHI_VEDIC[Math.floor(sidMoon / 30) % 12],
    sunRashi: RASHI_VEDIC[siderealSunSignIdx],
    sunriseStr,
    sunsetStr,
    moonriseStr,
    moonsetStr,
    solarNoonStr,
    dayLengthStr,
    rahuKaalStr,
    yamagandaStr,
    gulikaKaalStr,
    brahmaMuhuratStr,
    abhijitStr,
    solarTermIdx: termIdx,
    solarTerm24,
    hilalStatus,
    moonAgeDays: `${moonAge.toFixed(1)}d`,
    culturalSummary: cult?.fullLabel || null,
    festivalHighlight,
    grahanInfo,
    ephemeris,
    outerPlanets,
  };
}

export interface UpcomingAlmanacEvent {
  jdUT: number;
  deltaDays: number;
  dateStr: string;
  title: string;
  badge: string;
  icon: string;
  isAuspicious: boolean;
  accentColor: string;
}

/**
 * Scans the next `daysAhead` days (100% offline) for upcoming Purnima, Amavasya,
 * Ekadashi, Guru/Ravi Pushya Yoga, Sankranti / 24 Solar Terms, and Eclipses.
 */
export function computeUpcomingAlmanacDays(
  startJdUT: number,
  country: CountryProfile,
  useUTC: boolean,
  activeSys: Exclude<AlmanacSystem, 'auto'>,
  city?: CityLocation | null,
  daysAhead = 45
): UpcomingAlmanacEvent[] {
  const results: UpcomingAlmanacEvent[] = [];
  const seenKeys = new Set<string>();
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  let prevTithiIdx = -1;
  let prevSidSunSign = -1;
  let prevSolarTerm = -1;

  for (let d = 0; d <= daysAhead; d++) {
    const jd = startJdUT + d;
    const ayan = computeLahiriAyanamsa(jd);
    const sunLon = computeSunLongitude(jd);
    const moonLon = computeMoonLongitude(jd);
    const elong = mod360(moonLon - sunLon);
    const tithiIdx = Math.floor(elong / 12) % 30;
    const sidSunSign = Math.floor(mod360(sunLon - ayan) / 30) % 12;
    const sidMoon = mod360(moonLon - ayan);
    const nakIdx = Math.floor(sidMoon / (360 / 27)) % 27;
    const localShiftDays = getEffectiveOffsetMinsForJD(jd, country, useUTC, city) / 1440;
    const wdIdx = ((Math.floor(jd + localShiftDays + 0.5) % 7) + 7) % 7; // 0=Mon..3=Thu..6=Sun
    const solarTermIdx = Math.floor(sunLon / 15) % 24;

    const cal = AstronomyEngine.jdeToDate(jd + localShiftDays, true, country.gregorianAdoption);
    const dateStr = `${MONTHS[cal.month - 1]} ${cal.day}, ${cal.year}`;

    const pushUnique = (
      key: string,
      title: string,
      badge: string,
      icon: string,
      isAuspicious: boolean,
      accentColor: string
    ) => {
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      results.push({ jdUT: jd, deltaDays: d, dateStr, title, badge, icon, isAuspicious, accentColor });
    };

    const hasTithi = (target: number) =>
      tithiIdx === target ||
      (prevTithiIdx >= 0 && ((tithiIdx - prevTithiIdx + 30) % 30) === 2 && ((prevTithiIdx + 1) % 30) === target);

    if (d > 0) {
      // 1. Eclipses (all traditions — clearly marked to avoid auspicious starts, exact local date, zero duplicates)
      if (cal.year >= 1 && cal.year <= 2500) {
        const nearest = AstronomyEngine.findNearestEclipse(jd, cal.year, true, country, false);
        if (nearest && Math.abs(nearest.jdUT - jd) < 1.1) {
          const ecLocal = AstronomyEngine.jdeToDate(nearest.jdUT + localShiftDays, true, country.gregorianAdoption);
          if (ecLocal.year === cal.year && ecLocal.month === cal.month && ecLocal.day === cal.day) {
            pushUnique(
              `ecl-${Math.round(nearest.jdUT)}`,
              nearest.title,
              nearest.category === 'solar' ? 'SOLAR ECLIPSE' : 'LUNAR ECLIPSE',
              '🌘',
              false,
              nearest.category === 'solar' ? '#FF6B35' : '#F43F5E'
            );
          }
        }
      }

      if (activeSys === 'indian') {
        // Rare Auspicious Yogas: Guru Pushya (Thu + Pushya=7), Ravi Pushya (Sun + Pushya=7), Akshaya Tritiya
        if (nakIdx === 7 && wdIdx === 3) {
          pushUnique(`gurupushya-${d}`, 'Guru Pushya Yoga (Highly Auspicious)', 'AUSPICIOUS', '✨', true, '#E8C57B');
        } else if (nakIdx === 7 && wdIdx === 6) {
          pushUnique(`ravipushya-${d}`, 'Ravi Pushya Yoga (Highly Auspicious)', 'AUSPICIOUS', '✨', true, '#E8C57B');
        }
        if (hasTithi(2) && sidSunSign === 0 && prevTithiIdx !== 2) {
          pushUnique(`akshaya-${cal.year}`, 'Akshaya Tritiya (Supreme Auspicious Day)', 'AUSPICIOUS', '✨', true, '#E8C57B');
        }

        if (hasTithi(14) && prevTithiIdx !== 14) {
          pushUnique(`purnima-${d}`, 'Purnima (Full Moon)', 'SACRED', '🪷', true, '#E8C57B');
        } else if (hasTithi(29) && prevTithiIdx !== 29) {
          pushUnique(`amavasya-${d}`, 'Amavasya (New Moon)', 'OBSERVANCE', '🌑', false, '#94A3B8');
        } else if ((hasTithi(10) && prevTithiIdx !== 10) || (hasTithi(25) && prevTithiIdx !== 25)) {
          const pakshaLabel = hasTithi(10) ? 'Shukla' : 'Krishna';
          pushUnique(`ekadashi-${d}`, `${pakshaLabel} Ekadashi`, 'AUSPICIOUS', '🌿', true, '#34D399');
        }
        if (prevSidSunSign >= 0 && sidSunSign !== prevSidSunSign) {
          const isMajorSankranti = sidSunSign === 9 || sidSunSign === 0;
          pushUnique(
            `sankranti-${sidSunSign}`,
            `${RASHI_VEDIC[sidSunSign].split(' ')[0]} Sankranti`,
            isMajorSankranti ? 'AUSPICIOUS' : 'SOLAR SHIFT',
            '☀️',
            isMajorSankranti,
            '#4ECDC4'
          );
        }
      } else if (activeSys === 'chinese' || activeSys === 'japanese') {
        if (prevSolarTerm >= 0 && solarTermIdx !== prevSolarTerm) {
          pushUnique(`term-${solarTermIdx}`, SOLAR_TERMS_24[solarTermIdx], 'SOLAR TERM', '☀️', false, '#4ECDC4');
        }
        if (tithiIdx === 14 && prevTithiIdx !== 14) {
          pushUnique(`fm-${d}`, 'Full Moon (15th Lunar Day)', 'AUSPICIOUS', '🌕', true, '#E8C57B');
        } else if (tithiIdx === 29 && prevTithiIdx !== 29) {
          pushUnique(`nm-${d}`, 'New Moon (1st Lunar Day)', 'NEW MOON', '🌑', false, '#94A3B8');
        }
      } else {
        if (tithiIdx === 14 && prevTithiIdx !== 14) {
          pushUnique(
            `fm-${d}`,
            activeSys === 'islamic' ? 'Full Moon (Ayyam al-Bid)' : 'Full Moon',
            'AUSPICIOUS',
            '🌕',
            true,
            '#E8C57B'
          );
        } else if (tithiIdx === 0 && prevTithiIdx === 29) {
          pushUnique(
            `nm-${d}`,
            activeSys === 'islamic' ? 'New Hilal Crescent Window' : 'New Moon',
            'NEW CYCLE',
            '🌙',
            false,
            '#4ECDC4'
          );
        }
      }
    }

    prevTithiIdx = tithiIdx;
    prevSidSunSign = sidSunSign;
    prevSolarTerm = solarTermIdx;
    if (results.length >= 12) break;
  }

  return results;
}

/**
 * Scans the ENTIRE active year (Jan 1 – Dec 31) for Auspicious Days, Sacred Days,
 * Solar Shifts, and Eclipses — 100% offline for any year 1 AD – 2500 AD.
 */
export function computeYearAuspiciousDays(
  year: number,
  activeJdUT: number,
  country: CountryProfile,
  activeSys: Exclude<AlmanacSystem, 'auto'>,
  useUTC = false,
  city?: CityLocation | null
): UpcomingAlmanacEvent[] {
  const results: UpcomingAlmanacEvent[] = [];
  const seenKeys = new Set<string>();
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const jan1LocalSixNaive = AstronomyEngine.dateToJDE(year, 1, 1, 6, true, country.gregorianAdoption);
  const startOffsetMins = getEffectiveOffsetMinsForJD(jan1LocalSixNaive, country, useUTC, city);
  const startJD = jan1LocalSixNaive - startOffsetMins / 1440;
  const totalDays = AstronomyEngine.getDaysInYear(year, true, country.gregorianAdoption);

  let prevTithiIdx = -1;
  let prevSidSunSign = -1;
  let prevSolarTerm = -1;

  for (let d = 0; d < totalDays; d++) {
    const jd = startJD + d;
    const deltaDays = Math.round(jd - activeJdUT);
    const ayan = computeLahiriAyanamsa(jd);
    const sunLon = computeSunLongitude(jd);
    const moonLon = computeMoonLongitude(jd);
    const elong = mod360(moonLon - sunLon);
    const tithiIdx = Math.floor(elong / 12) % 30;
    const sidSunSign = Math.floor(mod360(sunLon - ayan) / 30) % 12;
    const sidMoon = mod360(moonLon - ayan);
    const nakIdx = Math.floor(sidMoon / (360 / 27)) % 27;
    const localShiftDays = getEffectiveOffsetMinsForJD(jd, country, useUTC, city) / 1440;
    const wdIdx = ((Math.floor(jd + localShiftDays + 0.5) % 7) + 7) % 7;
    const solarTermIdx = Math.floor(sunLon / 15) % 24;

    const cal = AstronomyEngine.jdeToDate(jd + localShiftDays, true, country.gregorianAdoption);
    if (cal.year !== year) continue;
    const dateStr = `${MONTHS[cal.month - 1]} ${cal.day}, ${cal.year}`;

    const pushUnique = (
      key: string,
      title: string,
      badge: string,
      icon: string,
      isAuspicious: boolean,
      accentColor: string
    ) => {
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      results.push({ jdUT: jd, deltaDays, dateStr, title, badge, icon, isAuspicious, accentColor });
    };

    // 1. Eclipses in this year (exact local date, zero duplicate entries)
    const nearest = AstronomyEngine.findNearestEclipse(jd, year, true, country, false);
    if (nearest && Math.abs(nearest.jdUT - jd) < 1.1) {
      const ecLocal = AstronomyEngine.jdeToDate(nearest.jdUT + localShiftDays, true, country.gregorianAdoption);
      if (ecLocal.year === cal.year && ecLocal.month === cal.month && ecLocal.day === cal.day) {
        pushUnique(
          `ecl-${Math.round(nearest.jdUT)}`,
          nearest.title,
          nearest.category === 'solar' ? 'SOLAR ECLIPSE' : 'LUNAR ECLIPSE',
          '🌘',
          false,
          nearest.category === 'solar' ? '#FF6B35' : '#F43F5E'
        );
      }
    }

    const hasTithiY = (target: number) =>
      tithiIdx === target ||
      (prevTithiIdx >= 0 && ((tithiIdx - prevTithiIdx + 30) % 30) === 2 && ((prevTithiIdx + 1) % 30) === target);

    if (activeSys === 'indian') {
      if (nakIdx === 7 && wdIdx === 3) {
        pushUnique(`gp-${cal.month}-${cal.day}`, 'Guru Pushya Yoga (Highly Auspicious)', 'AUSPICIOUS', '✨', true, '#E8C57B');
      } else if (nakIdx === 7 && wdIdx === 6) {
        pushUnique(`rp-${cal.month}-${cal.day}`, 'Ravi Pushya Yoga (Highly Auspicious)', 'AUSPICIOUS', '✨', true, '#E8C57B');
      }
      if (hasTithiY(2) && sidSunSign === 0 && prevTithiIdx !== 2) {
        pushUnique(`akshaya-${year}`, 'Akshaya Tritiya (Supreme Auspicious Day)', 'AUSPICIOUS', '✨', true, '#E8C57B');
      }
      if (hasTithiY(14) && prevTithiIdx !== 14) {
        pushUnique(`purnima-${cal.month}-${cal.day}`, 'Purnima (Full Moon)', 'SACRED', '🪷', true, '#E8C57B');
      } else if (hasTithiY(29) && prevTithiIdx !== 29) {
        pushUnique(`amavasya-${cal.month}-${cal.day}`, 'Amavasya (New Moon)', 'OBSERVANCE', '🌑', false, '#94A3B8');
      } else if ((hasTithiY(10) && prevTithiIdx !== 10) || (hasTithiY(25) && prevTithiIdx !== 25)) {
        const pakshaLabel = hasTithiY(10) ? 'Shukla' : 'Krishna';
        pushUnique(`ekadashi-${cal.month}-${cal.day}`, `${pakshaLabel} Ekadashi`, 'AUSPICIOUS', '🌿', true, '#34D399');
      }
      if (prevSidSunSign >= 0 && sidSunSign !== prevSidSunSign && (sidSunSign === 9 || sidSunSign === 0)) {
        pushUnique(
          `sankranti-${sidSunSign}`,
          sidSunSign === 9 ? 'Makara Sankranti (Uttarayan)' : 'Mesha Sankranti (Solar New Year)',
          'AUSPICIOUS',
          '☀️',
          true,
          '#4ECDC4'
        );
      }
    } else if (activeSys === 'chinese' || activeSys === 'japanese') {
      if (prevSolarTerm >= 0 && solarTermIdx !== prevSolarTerm && solarTermIdx % 3 === 0) {
        pushUnique(`term-${solarTermIdx}`, SOLAR_TERMS_24[solarTermIdx], 'SOLAR TERM', '☀️', false, '#4ECDC4');
      }
      if (tithiIdx === 14 && prevTithiIdx !== 14) {
        pushUnique(`fm-${cal.month}-${cal.day}`, 'Full Moon (15th Lunar Day)', 'AUSPICIOUS', '🌕', true, '#E8C57B');
      }
    } else {
      if (tithiIdx === 14 && prevTithiIdx !== 14) {
        pushUnique(
          `fm-${cal.month}-${cal.day}`,
          activeSys === 'islamic' ? 'Full Moon (Ayyam al-Bid)' : 'Full Moon',
          'AUSPICIOUS',
          '🌕',
          true,
          '#E8C57B'
        );
      } else if (tithiIdx === 0 && prevTithiIdx === 29) {
        pushUnique(
          `nm-${cal.month}-${cal.day}`,
          activeSys === 'islamic' ? 'New Hilal Crescent Window' : 'New Moon',
          'NEW CYCLE',
          '🌙',
          false,
          '#4ECDC4'
        );
      }
    }

    prevTithiIdx = tithiIdx;
    prevSidSunSign = sidSunSign;
    prevSolarTerm = solarTermIdx;
  }

  return results;
}

export interface MajorTransitInfo {
  id: 'saturn' | 'jupiter' | 'rahu';
  symbol: string;
  jdUT: number;
  deltaDays: number;
  dateStr: string;
  fromSignIdx: number;
  toSignIdx: number;
  ketuFromSignIdx?: number;
  ketuToSignIdx?: number;
  mode: 'sidereal' | 'tropical';
}

/**
 * Computes the next exact sign transit (Peyarchi / Gochar / Ingress) for Saturn (~2.5y),
 * Jupiter (~1y), and Rahu–Ketu (~1.5y) using coarse scan + bisection (< 2ms, 100% offline).
 */
export function computeNextMajorTransits(
  startJdUT: number,
  country: CountryProfile,
  useUTC: boolean,
  mode: 'sidereal' | 'tropical',
  city?: CityLocation | null
): MajorTransitInfo[] {
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const getSignAt = (id: 'saturn' | 'jupiter' | 'rahu', jd: number): number => {
    let lon: number;
    if (id === 'rahu') {
      lon = computeRahuTropicalLon(jd);
    } else {
      const p = computePlanetPositions(jd).find((x) => x.id === id);
      lon = p ? p.geoLon : 0;
    }
    if (mode === 'sidereal') {
      lon = mod360(lon - computeLahiriAyanamsa(jd));
    }
    return Math.floor(lon / 30) % 12;
  };

  const specs: Array<{ id: 'saturn' | 'jupiter' | 'rahu'; symbol: string; step: number; maxDays: number }> = [
    { id: 'jupiter', symbol: '♃', step: 7, maxDays: 550 },
    { id: 'rahu', symbol: '☊', step: 10, maxDays: 720 },
    { id: 'saturn', symbol: '♄', step: 12, maxDays: 1200 },
  ];

  const transits: MajorTransitInfo[] = [];

  for (const sp of specs) {
    const startSign = getSignAt(sp.id, startJdUT);
    let foundLo = -1;
    let foundHi = -1;
    let toSign = startSign;

    for (let d = sp.step; d <= sp.maxDays; d += sp.step) {
      const s = getSignAt(sp.id, startJdUT + d);
      if (s !== startSign) {
        foundLo = startJdUT + d - sp.step;
        foundHi = startJdUT + d;
        toSign = s;
        break;
      }
    }

    if (foundLo > 0 && foundHi > foundLo) {
      // Bisect to exact crossing (< 30 min precision)
      let lo = foundLo;
      let hi = foundHi;
      for (let i = 0; i < 10; i++) {
        const mid = (lo + hi) / 2;
        if (getSignAt(sp.id, mid) === startSign) lo = mid;
        else hi = mid;
      }
      const exactJD = hi;
      const shiftDays = getEffectiveOffsetMinsForJD(exactJD, country, useUTC, city) / 1440;
      const cal = AstronomyEngine.jdeToDate(exactJD + shiftDays, true, country.gregorianAdoption);
      const dateStr = `${MONTHS[cal.month - 1]} ${cal.day}, ${cal.year}`;
      const deltaDays = Math.max(1, Math.round(exactJD - startJdUT));

      transits.push({
        id: sp.id,
        symbol: sp.symbol,
        jdUT: exactJD,
        deltaDays,
        dateStr,
        fromSignIdx: startSign,
        toSignIdx: toSign,
        ketuFromSignIdx: sp.id === 'rahu' ? (startSign + 6) % 12 : undefined,
        ketuToSignIdx: sp.id === 'rahu' ? (toSign + 6) % 12 : undefined,
        mode,
      });
    }
  }

  transits.sort((a, b) => a.jdUT - b.jdUT);
  return transits;
}
