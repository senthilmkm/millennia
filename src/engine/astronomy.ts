import {
  CalDate,
  CelestialEvent,
  CountryProfile,
  DEG2RAD,
  EclipseVisibility,
  EventCategory,
  GregorianAdoption,
  Hemisphere,
  MONTH_NAMES,
  MonthMeta,
  WEEKDAYS,
  WEEKDAYS_SHORT,
  YearData,
} from '../theme';
import { CURATED_CHRONICLES } from '../data/chronicles';
import { getCountryByCode } from '../data/countries';
import { lookupNasaSolarEclipse } from '../data/eclipseCatalog';

const RAD2DEG = 180 / Math.PI;
const DEFAULT_ADOPTION: GregorianAdoption = {
  year: 1582,
  month: 10,
  day: 15,
  skippedDays: 10,
  note: 'Default Papal Bull adoption',
};

const sinD = (d: number) => Math.sin(d * DEG2RAD);
const cosD = (d: number) => Math.cos(d * DEG2RAD);
const mod360 = (d: number) => ((d % 360) + 360) % 360;
const wrapLon = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

/**
 * Espenak & Meeus polynomial approximations for Delta-T (TT - UT) in seconds.
 * Covers Year 1 AD to 2500 AD.
 */
export function computeDeltaT(year: number): number {
  const y = year + 0.5;
  if (y < 500) {
    const u = y / 100;
    return 10583.6 - 1014.41 * u + 33.78311 * u * u - 5.952053 * u ** 3 - 0.1798452 * u ** 4 + 0.022174192 * u ** 5 + 0.0090316521 * u ** 6;
  }
  if (y < 1600) {
    const u = (y - 1000) / 100;
    return 1574.2 - 556.01 * u + 71.23472 * u * u + 0.319781 * u ** 3 - 0.8503463 * u ** 4 - 0.005050998 * u ** 5 + 0.0083572073 * u ** 6;
  }
  if (y < 1700) {
    const t = y - 1600;
    return 120 - 0.9808 * t - 0.01532 * t * t + t ** 3 / 7129;
  }
  if (y < 1800) {
    const t = y - 1700;
    return 8.83 + 0.1603 * t - 0.0059285 * t * t + 0.00013336 * t ** 3 - t ** 4 / 1174000;
  }
  if (y < 1860) {
    const t = y - 1800;
    return 13.72 - 0.332447 * t + 0.0068612 * t * t + 0.0041116 * t ** 3 - 0.00037436 * t ** 4 + 0.0000121272 * t ** 5 - 0.0000001699 * t ** 6 + 0.000000000875 * t ** 7;
  }
  if (y < 1900) {
    const t = y - 1860;
    return 7.62 + 0.5737 * t - 0.251754 * t * t + 0.01680668 * t ** 3 - 0.0004473624 * t ** 4 + t ** 5 / 233174;
  }
  if (y < 1920) {
    const t = y - 1900;
    return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t ** 3 - 0.000197 * t ** 4;
  }
  if (y < 1941) {
    const t = y - 1920;
    return 21.2 + 0.84493 * t - 0.0761 * t * t + 0.0020936 * t ** 3;
  }
  if (y < 1961) {
    const t = y - 1950;
    return 29.07 + 0.407 * t - (t * t) / 233 + t ** 3 / 2547;
  }
  if (y < 1986) {
    const t = y - 1975;
    return 45.45 + 1.067 * t - (t * t) / 260 - t ** 3 / 718;
  }
  if (y < 2005) {
    const t = y - 2000;
    return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5;
  }
  if (y < 2050) {
    const t = y - 2000;
    return 62.92 + 0.32217 * t + 0.005589 * t * t;
  }
  if (y < 2150) {
    return -20 + 32 * ((y - 1820) / 100) ** 2 - 0.5628 * (2150 - y);
  }
  const u = (y - 1820) / 100;
  return -20 + 32 * u * u;
}

function getEffectiveAdoption(adoption?: GregorianAdoption): GregorianAdoption {
  if (!adoption || adoption.skippedDays <= 0) return DEFAULT_ADOPTION;
  return adoption;
}

const AstronomyEngine = (() => {
  const yearCache = new Map<string, YearData>();

  function isLeapYear(year: number, historical: boolean, adoption?: GregorianAdoption): boolean {
    const eff = getEffectiveAdoption(adoption);
    if (historical && year < eff.year) return year % 4 === 0;
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  }

  function dateToJDE(
    year: number,
    month: number,
    day: number,
    hour = 0,
    historical = true,
    adoption?: GregorianAdoption
  ): number {
    let Y = year;
    let M = month;
    const D = day + hour / 24;
    if (M <= 2) {
      Y -= 1;
      M += 12;
    }
    const eff = getEffectiveAdoption(adoption);
    let isGregorian = !historical;
    if (historical) {
      if (
        year > eff.year ||
        (year === eff.year && (month > eff.month || (month === eff.month && day >= eff.day)))
      ) {
        isGregorian = true;
      }
    }
    let B = 0;
    if (isGregorian) {
      const A = Math.floor(Y / 100);
      B = 2 - A + Math.floor(A / 4);
    }
    return Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (M + 1)) + D + B - 1524.5;
  }

  /**
   * Converts Julian Day to calendar date/time.
   * Fixes midnight rounding bug by adding 30s (0.5/1440) before splitting integer Z and fraction F,
   * ensuring 23:59:45 cleanly carries over to 00:00 of the next day/month/year.
   */
  function jdeToDate(jde: number, historical = true, adoption?: GregorianAdoption): CalDate {
    const jd = jde + 0.5 + 0.5 / 1440;
    const Z = Math.floor(jd);
    const F = jd - Z;
    const eff = getEffectiveAdoption(adoption);
    const adoptionZ = Math.floor(dateToJDE(eff.year, eff.month, eff.day, 0, false) + 0.5);

    let A = Z;
    if (!historical || Z >= adoptionZ) {
      const alpha = Math.floor((Z - 1867216.25) / 36524.25);
      A = Z + 1 + alpha - Math.floor(alpha / 4);
    }
    const B = A + 1524;
    const C = Math.floor((B - 122.1) / 365.25);
    const D = Math.floor(365.25 * C);
    const E = Math.floor((B - D) / 30.6001);

    const dayFloat = B - D - Math.floor(30.6001 * E) + F;
    const day = Math.floor(dayFloat);
    const frac = dayFloat - day;
    const totalMinutes = Math.min(1439, Math.floor(frac * 1440));
    const hour = Math.floor(totalMinutes / 60);
    const minute = totalMinutes % 60;

    const month = E < 14 ? E - 1 : E - 13;
    const year = month > 2 ? C - 4716 : C - 4715;
    return { year, month, day, hour, minute };
  }

  function getDaysInYear(year: number, historical: boolean, adoption?: GregorianAdoption): number {
    const start = dateToJDE(year, 1, 1, 0, historical, adoption);
    const end = dateToJDE(year + 1, 1, 1, 0, historical, adoption);
    return Math.round(end - start);
  }

  function getDayOfWeek(jde: number, short = false): string {
    const idx = ((Math.floor(jde + 0.5) % 7) + 7) % 7;
    return short ? WEEKDAYS_SHORT[idx] : WEEKDAYS[idx];
  }

  function validateDateInput(
    year: number,
    month: number,
    day: number,
    historical: boolean,
    adoption?: GregorianAdoption
  ): { valid: boolean; error?: string } {
    if (!Number.isInteger(year) || year < 1 || year > 2500) {
      return { valid: false, error: 'Year must be between 1 and 2500 AD' };
    }
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      return { valid: false, error: 'Month must be between 01 and 12' };
    }
    if (!Number.isInteger(day) || day < 1 || day > 31) {
      return { valid: false, error: 'Day must be between 01 and 31' };
    }
    const jde = dateToJDE(year, month, day, 12, historical, adoption);
    const back = jdeToDate(jde, historical, adoption);
    if (back.year !== year || back.month !== month || back.day !== day) {
      const eff = getEffectiveAdoption(adoption);
      if (historical && year === eff.year && month === eff.month) {
        return {
          valid: false,
          error: `${MONTH_NAMES[month - 1]} ${day}, ${year} was skipped during the Gregorian reform`,
        };
      }
      return {
        valid: false,
        error: `${MONTH_NAMES[month - 1]} ${day}, ${year} is not a valid calendar date`,
      };
    }
    return { valid: true };
  }

  function computeSeasons(year: number) {
    const seasons: Array<{ jde: number; category: EventCategory; subType: string; title: string; desc: string }> = [];
    const labels = [
      { name: 'March Equinox', desc: 'Sun crosses the celestial equator northward; day and night are nearly equal.' },
      { name: 'June Solstice', desc: 'Sun reaches its northernmost declination along the ecliptic.' },
      { name: 'September Equinox', desc: 'Sun crosses the celestial equator southward; balanced day and night.' },
      { name: 'December Solstice', desc: 'Sun reaches its southernmost declination along the ecliptic.' },
    ];

    const periodicTerms: [number, number, number][] = [
      [485, 324.96, 1934.136], [203, 337.23, 32964.467], [199, 342.08, 20.186],
      [182, 27.85, 445267.112], [156, 73.14, 45036.886], [136, 171.52, 22518.443],
      [77, 222.54, 65928.934], [74, 296.72, 3034.906], [70, 243.58, 9037.513],
      [58, 119.81, 33718.147], [52, 297.17, 150.678], [50, 21.02, 2281.226],
      [45, 247.54, 29929.562], [44, 325.15, 31555.956], [29, 60.93, 4443.417],
      [18, 155.12, 67555.328], [17, 288.79, 4562.452], [16, 198.04, 62894.029],
      [14, 199.76, 31436.921], [12, 95.39, 14577.848], [12, 287.11, 31931.756],
      [12, 320.81, 34777.259], [9, 227.73, 1222.114], [8, 15.45, 16859.074],
    ];

    const useEarly = year < 1000;
    const Y = useEarly ? year / 1000 : (year - 2000) / 1000;
    const Y2 = Y * Y;
    const Y3 = Y2 * Y;
    const Y4 = Y3 * Y;

    const coeffs = useEarly
      ? [
          [1721139.29189, 365242.1374, 0.06134, 0.00111, -0.00071],
          [1721233.25401, 365241.72562, -0.05323, 0.00907, 0.00025],
          [1721325.70455, 365242.49558, -0.11677, -0.00297, 0.00074],
          [1721414.39987, 365242.88257, -0.00769, -0.00933, -0.00006],
        ]
      : [
          [2451623.80984, 365242.37404, 0.05169, -0.00411, -0.00057],
          [2451716.56767, 365241.62603, 0.00325, 0.00888, -0.0003],
          [2451810.21715, 365242.01767, -0.11575, 0.00337, 0.00078],
          [2451900.05952, 365242.74049, -0.06223, -0.00823, 0.00032],
        ];

    for (let i = 0; i < 4; i++) {
      const c = coeffs[i];
      const jde0 = c[0] + c[1] * Y + c[2] * Y2 + c[3] * Y3 + c[4] * Y4;
      const T = (jde0 - 2451545.0) / 36525.0;
      const W = 35999.373 * T - 2.47;
      const dL = 1 + 0.0334 * cosD(W) + 0.0007 * cosD(2 * W);
      let S = 0;
      for (let j = 0; j < periodicTerms.length; j++) {
        const [A, B, C] = periodicTerms[j];
        S += A * cosD(B + C * T);
      }
      const jde = jde0 + (0.00001 * S) / dL;
      seasons.push({
        jde,
        category: 'season',
        subType: i % 2 === 0 ? 'equinox' : 'solstice',
        title: labels[i].name,
        desc: labels[i].desc,
      });
    }
    return seasons;
  }

  function computeMoonPhase(kBase: number, phaseOffset: number) {
    const k = kBase + phaseOffset;
    const T = k / 1236.85;
    const T2 = T * T;
    const T3 = T2 * T;
    const T4 = T3 * T;

    let jde =
      2451550.09766 +
      29.530588861 * k +
      0.00015437 * T2 -
      0.00000015 * T3 +
      0.00000000073 * T4;
    const E = 1 - 0.002516 * T - 0.0000074 * T2;

    const M = mod360(2.5534 + 29.1053567 * k - 0.0000014 * T2 - 0.00000011 * T3);
    const Mp = mod360(201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4);
    const F = mod360(160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4);
    const Om = mod360(124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3);

    let corr = 0;
    if (phaseOffset === 0) {
      corr =
        -0.4072 * sinD(Mp) + 0.17241 * E * sinD(M) + 0.01608 * sinD(2 * Mp) +
        0.01039 * sinD(2 * F) + 0.00739 * E * sinD(Mp - M) - 0.00514 * E * sinD(Mp + M) +
        0.00208 * E * E * sinD(2 * M) - 0.00111 * sinD(Mp - 2 * F) - 0.00057 * sinD(Mp + 2 * F) +
        0.00056 * E * sinD(2 * Mp + M) - 0.00042 * sinD(3 * Mp) + 0.00042 * E * sinD(M + 2 * F) +
        0.00038 * E * sinD(M - 2 * F) - 0.00024 * E * sinD(2 * Mp - M) - 0.00017 * sinD(Om);
    } else if (phaseOffset === 0.5) {
      corr =
        -0.40614 * sinD(Mp) + 0.17302 * E * sinD(M) + 0.01614 * sinD(2 * Mp) +
        0.01043 * sinD(2 * F) + 0.00734 * E * sinD(Mp - M) - 0.00515 * E * sinD(Mp + M) +
        0.00209 * E * E * sinD(2 * M) - 0.00111 * sinD(Mp - 2 * F) - 0.00057 * sinD(Mp + 2 * F) +
        0.00056 * E * sinD(2 * Mp + M) - 0.00042 * sinD(3 * Mp) + 0.00042 * E * sinD(M + 2 * F) +
        0.00038 * E * sinD(M - 2 * F) - 0.00024 * E * sinD(2 * Mp - M) - 0.00017 * sinD(Om);
    } else {
      corr =
        -0.62801 * sinD(Mp) + 0.17172 * E * sinD(M) - 0.01183 * E * sinD(Mp + M) +
        0.00862 * sinD(2 * Mp) + 0.00804 * sinD(2 * F) + 0.00454 * E * sinD(Mp - M) +
        0.00204 * E * E * sinD(2 * M) - 0.0018 * sinD(Mp - 2 * F) - 0.0007 * sinD(Mp + 2 * F) -
        0.0004 * sinD(3 * Mp) - 0.00034 * E * sinD(2 * Mp - M) + 0.00032 * E * sinD(M + 2 * F) +
        0.00032 * E * sinD(M - 2 * F) - 0.00028 * E * E * sinD(Mp + 2 * M) + 0.00027 * E * sinD(2 * Mp + M);
      const W =
        0.00306 - 0.00038 * E * cosD(M) + 0.00026 * cosD(Mp) - 0.00002 * cosD(Mp - M) +
        0.00002 * cosD(Mp + M) + 0.00002 * cosD(2 * F);
      corr += phaseOffset === 0.25 ? W : -W;
    }

    jde += corr;

    let eclipse: { category: 'solar' | 'lunar'; title: string; gamma: number; gammaStr: string; desc: string } | null = null;
    if (phaseOffset === 0 || phaseOffset === 0.5) {
      const sinF = Math.abs(sinD(F));
      if (sinF < 0.36) {
        const F1 = F - 0.02665 * sinD(Om);
        const P =
          0.207 * E * sinD(M) + 0.0024 * E * sinD(2 * M) - 0.0392 * sinD(Mp) +
          0.0116 * sinD(2 * Mp) - 0.0073 * E * sinD(Mp + M) + 0.0067 * E * sinD(Mp - M) +
          0.0118 * sinD(2 * F1);
        const Q =
          5.2207 - 0.0048 * E * cosD(M) + 0.002 * E * cosD(2 * M) - 0.3299 * cosD(Mp) -
          0.006 * E * cosD(Mp + M) + 0.0041 * E * cosD(Mp - M);
        const W = Math.abs(cosD(F1));
        const gamma = (P * cosD(F1) + Q * sinD(F1)) * (1 - 0.0048 * W);
        const u =
          0.0059 + 0.0046 * E * cosD(M) - 0.0182 * cosD(Mp) + 0.0004 * cosD(2 * Mp) - 0.0005 * cosD(M + Mp);
        const absG = Math.abs(gamma);

        if (phaseOffset === 0) {
          if (absG < 1.5433 + u) {
            let type = 'Partial Solar Eclipse';
            let desc = 'The Moon partially obscures the solar disk as viewed from Earth.';
            if (absG < 0.9972 + Math.abs(u)) {
              if (u < 0) {
                type = 'Total Solar Eclipse';
                desc = 'The Moon completely covers the Sun, revealing the luminous solar corona.';
              } else if (u > 0.0047) {
                type = 'Annular Solar Eclipse';
                desc = 'The Moon appears slightly smaller than the Sun, leaving a blazing ring of fire.';
              } else {
                type = 'Hybrid Solar Eclipse';
                desc = 'A rare eclipse shifting between annular and total along its central path.';
              }
            }
            eclipse = { category: 'solar', title: type, gamma, gammaStr: gamma.toFixed(3), desc };
          }
        } else {
          const penMag = (1.5573 + u - absG) / 0.545;
          const umbMag = (1.0128 - u - absG) / 0.545;
          if (penMag > 0) {
            let type = 'Penumbral Lunar Eclipse';
            let desc = "The Full Moon passes through Earth's faint outer penumbral shadow.";
            if (umbMag >= 1.0) {
              type = 'Total Lunar Eclipse';
              desc = "Earth's umbra completely engulfs the Moon, casting a deep crimson 'Blood Moon' glow.";
            } else if (umbMag > 0) {
              type = 'Partial Lunar Eclipse';
              desc = "A portion of the Full Moon dips into Earth's dark umbral shadow.";
            }
            eclipse = { category: 'lunar', title: type, gamma, gammaStr: gamma.toFixed(3), desc };
          }
        }
      }
    }

    const phaseMeta: Record<number, { title: string; subType: string; desc: string }> = {
      0: { title: 'New Moon', subType: 'new', desc: 'Moon is in conjunction with the Sun; 0% illuminated.' },
      0.25: { title: 'First Quarter', subType: 'q1', desc: 'Waxing Moon is 50% illuminated.' },
      0.5: { title: 'Full Moon', subType: 'full', desc: 'Moon is in opposition to the Sun; 100% illuminated.' },
      0.75: { title: 'Last Quarter', subType: 'q3', desc: 'Waning Moon is 50% illuminated.' },
    };
    const meta = phaseMeta[phaseOffset];

    return { jde, category: 'moon' as EventCategory, subType: meta.subType, title: meta.title, desc: meta.desc, eclipse };
  }

  function getYearData(
    year: number,
    historical = true,
    countryCode = 'GLOBAL',
    bypassCache = false
  ): YearData {
    const safeYear = Math.min(2500, Math.max(1, Math.round(year)));
    const country = getCountryByCode(countryCode);
    const adoption = country.gregorianAdoption;
    const effAdoptionKey = historical
      ? `${adoption.year}_${adoption.month}_${adoption.day}_${adoption.skippedDays}`
      : 'G';
    const key = `${safeYear}_${effAdoptionKey}`;

    if (!bypassCache) {
      const cached = yearCache.get(key);
      if (cached) return cached;
    }

    const startJDE = dateToJDE(safeYear, 1, 1, 0, historical, adoption);
    const endJDE = dateToJDE(safeYear + 1, 1, 1, 0, historical, adoption);
    const daysInYear = Math.round(endJDE - startJDE);
    const deltaTDays = computeDeltaT(safeYear) / 86400;
    const events: CelestialEvent[] = [];

    for (const s of computeSeasons(safeYear)) {
      const jdUT = s.jde - deltaTDays;
      if (jdUT >= startJDE && jdUT < endJDE) {
        const dayOfYear = jdUT - startJDE;
        events.push({
          ...s,
          jdUT,
          date: jdeToDate(jdUT, historical, adoption),
          dayOfYear,
          angle: (dayOfYear / daysInYear) * Math.PI * 2,
        });
      }
    }

    const kStart = Math.floor((safeYear - 2000) * 12.3685) - 2;
    const kEnd = kStart + 16;
    const offsets = [0, 0.25, 0.5, 0.75];

    for (let k = kStart; k <= kEnd; k++) {
      for (const off of offsets) {
        const mp = computeMoonPhase(k, off);
        const jdUT = mp.jde - deltaTDays;
        if (jdUT >= startJDE && jdUT < endJDE) {
          const d = jdeToDate(jdUT, historical, adoption);
          const dayOfYear = jdUT - startJDE;
          const angle = (dayOfYear / daysInYear) * Math.PI * 2;
          events.push({
            jde: mp.jde,
            jdUT,
            category: 'moon',
            subType: mp.subType,
            title: mp.title,
            desc: mp.desc,
            date: d,
            dayOfYear,
            angle,
          });
          if (mp.eclipse) {
            const nasa =
              mp.eclipse.category === 'solar'
                ? lookupNasaSolarEclipse(d.year, d.month, d.day)
                : null;
            events.push({
              jde: mp.jde,
              jdUT,
              category: mp.eclipse.category,
              subType: 'eclipse',
              title: mp.eclipse.title,
              desc: nasa
                ? `${mp.eclipse.desc} Path: ${nasa.pathSummary}.`
                : mp.eclipse.desc,
              gamma: mp.eclipse.gamma,
              gammaStr: mp.eclipse.gammaStr,
              magnitude: nasa?.magnitude,
              durationStr: nasa?.durationStr,
              pathSummary: nasa?.pathSummary,
              date: d,
              dayOfYear,
              angle,
            });
          }
        }
      }
    }

    for (const ch of CURATED_CHRONICLES) {
      if (ch.year === safeYear) {
        const cJDE = dateToJDE(ch.year, ch.month, ch.day, 12, historical, adoption);
        const dayOfYear = Math.max(0, Math.min(daysInYear - 0.1, cJDE - startJDE));
        events.push({
          jde: cJDE,
          jdUT: cJDE,
          category: 'history',
          subType: 'chronicle',
          title: ch.title,
          desc: ch.desc,
          countries: ch.countries,
          date: { year: ch.year, month: ch.month, day: ch.day, hour: 12, minute: 0 },
          dayOfYear,
          angle: (dayOfYear / daysInYear) * Math.PI * 2,
        });
      }
    }

    events.sort((a, b) => a.jdUT - b.jdUT);

    const months: MonthMeta[] = [];
    for (let m = 1; m <= 12; m++) {
      const mStart = dateToJDE(safeYear, m, 1, 0, historical, adoption);
      const mNext = m === 12 ? endJDE : dateToJDE(safeYear, m + 1, 1, 0, historical, adoption);
      const dayOffset = mStart - startJDE;
      const mDays = Math.round(mNext - mStart);
      months.push({
        index: m - 1,
        name: MONTH_NAMES[m - 1],
        startAngle: (dayOffset / daysInYear) * Math.PI * 2,
        midAngle: ((dayOffset + mDays / 2) / daysInYear) * Math.PI * 2,
        days: mDays,
      });
    }

    const data: YearData = {
      year: safeYear,
      historical,
      countryCode,
      startJDE,
      endJDE,
      daysInYear,
      events,
      months,
    };
    if (!bypassCache) {
      if (yearCache.size > 60) {
        const firstKey = yearCache.keys().next().value;
        if (firstKey) yearCache.delete(firstKey);
      }
      yearCache.set(key, data);
    }
    return data;
  }

  /**
   * High-accuracy Moon phase & illumination using Jean Meeus Chapter 48
   * elongation + principal equation of center perturbations (eliminates 12-14h mean-period drift).
   */
  function getMoonState(jdUT: number) {
    const T = (jdUT - 2451545.0) / 36525.0;
    const T2 = T * T;
    const D = mod360(297.8501921 + 445267.1114034 * T - 0.0018819 * T2);
    const M = mod360(357.5291092 + 35999.0502909 * T - 0.0001536 * T2);
    const Mp = mod360(134.9633964 + 477198.8675055 * T + 0.0087414 * T2);

    // True elongation (Sun-Earth-Moon angle) with principal perturbations (Meeus Ch. 48)
    const trueElong = mod360(
      D +
        6.289 * sinD(Mp) -
        2.1 * sinD(M) +
        1.274 * sinD(2 * D - Mp) +
        0.658 * sinD(2 * D) +
        0.214 * sinD(2 * Mp) -
        0.114 * sinD(2 * D - 2 * Mp)
    );

    const phase = trueElong / 360;
    const illumination = (1 - cosD(trueElong)) / 2;

    let phaseName = 'New Moon';
    if (phase < 0.025 || phase > 0.975) phaseName = 'New Moon';
    else if (phase < 0.225) phaseName = 'Waxing Crescent';
    else if (phase < 0.275) phaseName = 'First Quarter';
    else if (phase < 0.475) phaseName = 'Waxing Gibbous';
    else if (phase < 0.525) phaseName = 'Full Moon';
    else if (phase < 0.725) phaseName = 'Waning Gibbous';
    else if (phase < 0.775) phaseName = 'Last Quarter';
    else phaseName = 'Waning Crescent';

    return { phase, illumination, phaseName };
  }

  /**
   * Computes Sun equatorial coordinates (RA, Dec) and Greenwich Mean Sidereal Time
   * at a given Universal Time Julian Day (jdUT).
   */
  function getSunCoordsAndGMST(jdUT: number) {
    const d = jdUT - 2451545.0;
    const T = d / 36525.0;
    const L0 = mod360(280.46646 + 36000.76983 * T);
    const M = mod360(357.52911 + 35999.05029 * T);
    const C = (1.914602 - 0.004817 * T) * sinD(M) + 0.019993 * sinD(2 * M);
    const sunLon = mod360(L0 + C);
    const eps = 23.439291 - 0.0130042 * T;

    const ra = mod360(Math.atan2(cosD(eps) * sinD(sunLon), cosD(sunLon)) * RAD2DEG);
    const dec = Math.asin(sinD(eps) * sinD(sunLon)) * RAD2DEG;
    const gmst = mod360(280.46061837 + 360.98564736629 * d);
    return { ra, dec, gmst };
  }

  /**
   * Estimates whether a Solar or Lunar eclipse is visible from a given CountryProfile.
   * Uses sub-solar / sub-lunar geometry + Besselian gamma + country bounding box.
   */
  function computeEclipseVisibility(ev: CelestialEvent, country: CountryProfile): EclipseVisibility {
    if (country.code === 'GLOBAL') {
      return {
        visible: true,
        level: 'total_or_central',
        label: 'Global Celestial Event',
        detail: ev.durationStr
          ? `Max ${ev.durationStr} · Mag ${ev.magnitude?.toFixed(3)}`
          : 'Select a country in the top bar to check local visibility.',
      };
    }

    // Use verified NASA Five Millennium Canon path when available
    if (ev.category === 'solar') {
      const nasa = lookupNasaSolarEclipse(ev.date.year, ev.date.month, ev.date.day);
      if (nasa) {
        if (nasa.primeCountries.includes(country.code)) {
          return {
            visible: true,
            level: 'total_or_central',
            label: `Totality Path in ${country.name}`,
            detail: `NASA Canon: ${nasa.durationStr} (Mag ${nasa.magnitude.toFixed(3)}) · ${nasa.pathSummary}`,
          };
        }
        if (nasa.partialCountries.includes(country.code)) {
          return {
            visible: true,
            level: 'partial',
            label: `Partial Eclipse in ${country.name}`,
            detail: `NASA Canon: Partial view in ${country.name}; totality crosses ${nasa.pathSummary}.`,
          };
        }
        return {
          visible: false,
          level: 'not_visible',
          label: `Not Visible in ${country.name}`,
          detail: `NASA Canon: Path crosses ${nasa.pathSummary}.`,
        };
      }
    }

    const { ra, dec, gmst } = getSunCoordsAndGMST(ev.jdUT);
    const samplePoints: Array<[number, number]> = [
      [country.lat, country.lon],
      [Math.min(85, country.lat + country.latSpan), country.lon],
      [Math.max(-85, country.lat - country.latSpan), country.lon],
      [country.lat, wrapLon(country.lon + country.lonSpan)],
      [country.lat, wrapLon(country.lon - country.lonSpan)],
    ];

    if (ev.category === 'lunar') {
      // Full Moon is opposite the Sun
      const moonRA = mod360(ra + 180);
      const moonDec = -dec;
      let maxAlt = -90;
      for (const [lat, lon] of samplePoints) {
        const H = mod360(gmst + lon - moonRA);
        const alt = Math.asin(sinD(lat) * sinD(moonDec) + cosD(lat) * cosD(moonDec) * cosD(H)) * RAD2DEG;
        if (alt > maxAlt) maxAlt = alt;
      }
      if (maxAlt > 6) {
        return {
          visible: true,
          level: 'total_or_central',
          label: `Visible in ${country.name}`,
          detail: `Moon rises ~${Math.round(maxAlt)}° above horizon during peak eclipse.`,
        };
      }
      if (maxAlt > -6) {
        return {
          visible: true,
          level: 'partial',
          label: `Horizon View in ${country.name}`,
          detail: `Visible near moonrise or moonset across parts of ${country.name}.`,
        };
      }
      return {
        visible: false,
        level: 'not_visible',
        label: `Not Visible in ${country.name}`,
        detail: `The Moon is below the horizon in ${country.name} during this eclipse.`,
      };
    }

    // Solar eclipse topocentric check
    const subLon = wrapLon(ra - gmst);
    const gamma = ev.gamma ?? 0;
    const clampedG = Math.max(-1, Math.min(1, gamma));
    const shadowLat = Math.max(-82, Math.min(82, dec + Math.asin(clampedG) * RAD2DEG * 0.72));

    let bestScore = Infinity;
    let maxSunAlt = -90;

    for (const [lat, lon] of samplePoints) {
      const H = mod360(gmst + lon - ra);
      const sunAlt = Math.asin(sinD(lat) * sinD(dec) + cosD(lat) * cosD(dec) * cosD(H)) * RAD2DEG;
      if (sunAlt > maxSunAlt) maxSunAlt = sunAlt;

      const dLat = Math.abs(lat - shadowLat);
      const dLon = Math.abs(wrapLon(lon - subLon));
      // Eclipse path spans roughly ~55 deg in longitude and ~34 deg in latitude for partial visibility
      const normDist = Math.hypot(dLat / 34, dLon / 62);
      if (sunAlt > -4 && normDist < bestScore) {
        bestScore = normDist;
      }
    }

    if (maxSunAlt <= -4 || bestScore > 1.05) {
      return {
        visible: false,
        level: 'not_visible',
        label: `Not Visible in ${country.name}`,
        detail:
          maxSunAlt <= -4
            ? `Occurs during nighttime in ${country.name}.`
            : `Shadow path passes outside ${country.name}'s latitude/longitude zone.`,
      };
    }

    if (bestScore < 0.42 && !ev.title.includes('Partial')) {
      return {
        visible: true,
        level: 'total_or_central',
        label: `Prime View in ${country.name}`,
        detail: `Central shadow path passes through or near ${country.name} (Sun ~${Math.round(Math.max(0, maxSunAlt))}°).`,
      };
    }

    return {
      visible: true,
      level: 'partial',
      label: `Partial View in ${country.name}`,
      detail: `Observable as a partial solar eclipse across parts of ${country.name}.`,
    };
  }

  /**
   * Searches year-1, year, year+1 for the nearest eclipse to a target JD,
   * optionally filtering to eclipses visible in the selected country.
   */
  function findNearestEclipse(
    targetJdUT: number,
    targetYear: number,
    historical: boolean,
    country: CountryProfile,
    onlyVisible = false
  ): CelestialEvent | null {
    let nearest: CelestialEvent | null = null;
    let minDiff = Infinity;

    for (let dy = -1; dy <= 1; dy++) {
      const y = targetYear + dy;
      if (y < 1 || y > 2500) continue;
      const yData = getYearData(y, historical, country.code);
      for (const e of yData.events) {
        if (e.category !== 'solar' && e.category !== 'lunar') continue;
        if (onlyVisible && country.code !== 'GLOBAL') {
          if (!computeEclipseVisibility(e, country).visible) continue;
        }
        const diff = Math.abs(e.jdUT - targetJdUT);
        if (diff < minDiff) {
          minDiff = diff;
          nearest = e;
        }
      }
    }
    return nearest;
  }

  function computeEclipseGlobePoint(ev: CelestialEvent): {
    centerLat: number;
    centerLon: number;
    shadowLat: number;
  } {
    const { ra, dec, gmst } = getSunCoordsAndGMST(ev.jdUT);
    if (ev.category === 'lunar') {
      const moonRA = mod360(ra + 180);
      const moonLon = wrapLon(moonRA - gmst);
      return {
        centerLat: -dec,
        centerLon: moonLon,
        shadowLat: -dec,
      };
    }
    const subLon = wrapLon(ra - gmst);
    const gamma = ev.gamma ?? 0;
    const clampedG = Math.max(-1, Math.min(1, gamma));
    const shadowLat = Math.max(-80, Math.min(80, dec + Math.asin(clampedG) * RAD2DEG * 0.72));
    return {
      centerLat: dec,
      centerLon: subLon,
      shadowLat,
    };
  }

  return {
    isLeapYear,
    getDaysInYear,
    dateToJDE,
    jdeToDate,
    getDayOfWeek,
    validateDateInput,
    getYearData,
    getMoonState,
    computeEclipseVisibility,
    computeEclipseGlobePoint,
    findNearestEclipse,
  };
})();

export default AstronomyEngine;

export function getDisplayTitle(ev: CelestialEvent, hemisphere: Hemisphere): string {
  if (ev.category === 'season' && hemisphere === 'south') {
    if (ev.title === 'March Equinox') return 'Autumnal Equinox (S. Hem)';
    if (ev.title === 'June Solstice') return 'Winter Solstice (S. Hem)';
    if (ev.title === 'September Equinox') return 'Vernal Equinox (S. Hem)';
    if (ev.title === 'December Solstice') return 'Summer Solstice (S. Hem)';
  }
  return ev.title;
}

/**
 * Formats event date + time cleanly with full date/weekday rollover when in LOCAL mode.
 * Uses DST-aware IANA timezones via Intl.DateTimeFormat for modern years (1900–2100),
 * falling back to standard country offsets for ancient/far-future centuries.
 */
let _ianaSupported: boolean | null = null;

/**
 * Self-verifies whether the JS runtime genuinely honors arbitrary IANA timeZone
 * in Intl.DateTimeFormat (guards against minimal-ICU iOS Hermes silently using
 * the device's local timezone instead of the requested country's timezone).
 */
/**
 * Converts Intl.DateTimeFormatPart[] (with hour12: true) into an exact 0..23 hour.
 * 100% immune to Apple ICU / iOS Hermes bugs where `hour12: false` is ignored when
 * combined with date fields or timeZoneName.
 */
export function extract24HourFromParts(parts: Intl.DateTimeFormatPart[]): number {
  let h = parseInt(parts.find((p) => p.type === 'hour')?.value || '0', 10);
  if (Number.isNaN(h)) return 0;
  const dp = (parts.find((p) => p.type === 'dayPeriod')?.value || '').toUpperCase().replace(/[^A-Z]/g, '');
  if (dp === 'PM' && h < 12) h += 12;
  else if (dp === 'AM' && h === 12) h = 0;
  return h % 24;
}

export function supportsIanaTimeZone(): boolean {
  if (_ianaSupported !== null) return _ianaSupported;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).formatToParts(new Date(Date.UTC(2026, 0, 1, 0, 0, 0)));
    const h = extract24HourFromParts(parts);
    const m = parseInt(parts.find((p) => p.type === 'minute')?.value || '-1', 10);
    _ianaSupported = h === 5 && m === 30;
  } catch {
    _ianaSupported = false;
  }
  return _ianaSupported;
}

/**
 * Splits date, time, and timeZoneName into separate Intl.DateTimeFormat calls so
 * iOS Hermes (which drops hour/minute parts when combined with date + timeZoneName)
 * always returns exact DST-aware local date, 24h time, and timezone label.
 */
export function getZonedDateTimeParts(
  utcMs: number,
  timeZone: string
): {
  year: number;
  month: number;
  day: number;
  weekdayShort: string;
  monthShort: string;
  hour24: number;
  minute: number;
  second: number;
  tzName: string;
} | null {
  try {
    const dt = new Date(utcMs);
    const dateParts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(dt);
    const timeParts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).formatToParts(dt);

    const dg = (t: string) => dateParts.find((p) => p.type === t)?.value || '';
    const tg = (t: string) => timeParts.find((p) => p.type === t)?.value || '';

    const year = parseInt(dg('year'), 10);
    const month = parseInt(dg('month'), 10);
    const day = parseInt(dg('day'), 10);
    const hourStr = tg('hour');
    const minStr = tg('minute');
    if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day) || !hourStr || !minStr) {
      return null;
    }

    let tzName = '';
    try {
      const tzParts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        hour: '2-digit',
        timeZoneName: 'short',
      }).formatToParts(dt);
      tzName = tzParts.find((p) => p.type === 'timeZoneName')?.value || '';
    } catch {
      tzName = '';
    }

    return {
      year,
      month,
      day,
      weekdayShort: dg('weekday').toUpperCase().slice(0, 3),
      monthShort: MONTH_NAMES[Math.max(0, Math.min(11, month - 1))],
      hour24: extract24HourFromParts(timeParts),
      minute: parseInt(minStr, 10) || 0,
      second: parseInt(tg('second'), 10) || 0,
      tzName,
    };
  } catch {
    return null;
  }
}

export function formatEventDateTime(
  ev: CelestialEvent,
  historical: boolean,
  useUTC: boolean,
  country: CountryProfile
): { dateStr: string; timeStr: string } {
  if (!useUTC && country.code !== 'GLOBAL' && ev.date.year >= 1900 && ev.date.year <= 2100 && supportsIanaTimeZone()) {
    const unixMs = Math.round((ev.jdUT - 2440587.5) * 86400000) + 30000;
    const z = getZonedDateTimeParts(unixMs, country.ianaTimeZone);
    if (z && z.weekdayShort) {
      const hr = String(z.hour24).padStart(2, '0');
      const min = String(z.minute).padStart(2, '0');
      const tzName = z.tzName || country.tzLabel;
      return {
        dateStr: `${z.weekdayShort} · ${z.monthShort} ${z.day}, ${z.year} AD`,
        timeStr: ev.category === 'history' ? 'HISTORICAL ERA' : `${hr}:${min} ${tzName}`,
      };
    }
  }

  const offsetMins = useUTC
    ? 0
    : country.code === 'GLOBAL'
      ? -new Date().getTimezoneOffset()
      : country.utcOffsetMinutes;

  const shiftedJD = ev.jdUT + offsetMins / 1440;
  const d = AstronomyEngine.jdeToDate(shiftedJD, historical, country.gregorianAdoption);
  const wd = AstronomyEngine.getDayOfWeek(shiftedJD, true);
  const tzLabel = useUTC ? 'UTC' : country.code === 'GLOBAL' ? 'LOCAL' : country.tzLabel;

  return {
    dateStr: `${wd} · ${MONTH_NAMES[d.month - 1]} ${d.day}, ${d.year} AD`,
    timeStr:
      ev.category === 'history'
        ? 'HISTORICAL ERA'
        : `${String(d.hour).padStart(2, '0')}:${String(d.minute).padStart(2, '0')} ${tzLabel}`,
  };
}

/**
 * Computes DST-aware live wall-clock hours/minutes/seconds for any CountryProfile.
 */
export function getLiveCountryClock(
  nowMs: number,
  useUTC: boolean,
  country: CountryProfile
): { hours: number; minutes: number; seconds: number; formatted: string } {
  const d = new Date(nowMs);
  const pad = (n: number) => String(n).padStart(2, '0');

  if (!useUTC && country.code !== 'GLOBAL' && supportsIanaTimeZone()) {
    const z = getZonedDateTimeParts(nowMs, country.ianaTimeZone);
    if (z) {
      const tz = z.tzName || country.tzLabel;
      return {
        hours: z.hour24,
        minutes: z.minute,
        seconds: z.second,
        formatted: `${pad(z.hour24)}:${pad(z.minute)}:${pad(z.second)} ${tz}`,
      };
    }
  }

  let h: number;
  let m: number;
  let s: number;
  let tz: string;
  if (useUTC) {
    h = d.getUTCHours();
    m = d.getUTCMinutes();
    s = d.getUTCSeconds();
    tz = 'UTC';
  } else if (country.code === 'GLOBAL') {
    h = d.getHours();
    m = d.getMinutes();
    s = d.getSeconds();
    tz = 'LOCAL';
  } else {
    const shifted = new Date(nowMs + country.utcOffsetMinutes * 60000);
    h = shifted.getUTCHours();
    m = shifted.getUTCMinutes();
    s = shifted.getUTCSeconds();
    tz = country.tzLabel;
  }
  return { hours: h, minutes: m, seconds: s, formatted: `${pad(h)}:${pad(m)}:${pad(s)} ${tz}` };
}

export function formatSimpleDate(d: CalDate, jde?: number): string {
  const base = `${MONTH_NAMES[d.month - 1]} ${d.day}, ${d.year} AD`;
  return jde !== undefined ? `${AstronomyEngine.getDayOfWeek(jde, true)} · ${base}` : base;
}

export function buildMoonLitPath(
  cx: number,
  cy: number,
  r: number,
  phase: number,
  hemisphere: Hemisphere
): string | null {
  const eff = hemisphere === 'south' ? (1 - phase + 1) % 1 : phase;
  if (eff < 0.015 || eff > 0.985) return null;
  if (Math.abs(eff - 0.5) < 0.015) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx} ${cy + r} A ${r} ${r} 0 1 1 ${cx} ${cy - r} Z`;
  }
  const waxing = eff <= 0.5;
  const cosVal = Math.cos(eff * Math.PI * 2);
  const rx = Math.max(0.01, Math.abs(cosVal) * r);
  const outerSweep = waxing ? 1 : 0;
  const termSweep = waxing ? (cosVal > 0 ? 0 : 1) : cosVal > 0 ? 1 : 0;
  return `M ${cx} ${cy - r} A ${r} ${r} 0 0 ${outerSweep} ${cx} ${cy + r} A ${rx} ${r} 0 0 ${termSweep} ${cx} ${cy - r} Z`;
}
