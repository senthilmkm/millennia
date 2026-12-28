import { CelestialEvent, CountryProfile, MONTH_NAMES, YearData } from '../theme';
import { CURATED_CHRONICLES } from '../data/chronicles';
import { getCountryByCode, getCountryEra } from '../data/countries';
import AstronomyEngine from './astronomy';
import { checkGreatConjunction, computePlanetPositions } from './planets';

export const SAROS_DAYS = 6585.3211; // 223 synodic months (~18 yrs, 11 days, 8 hrs)
export const HALLEY_2061_YEAR = 2061;
export const HALLEY_2061_MONTH = 7;
export const HALLEY_2061_DAY = 28;

export interface RareSkyHighlight {
  id: string;
  badge: string;
  text: string;
  targetDayOfYear: number;
  event: CelestialEvent | null;
}

export interface SkyTwinMatch {
  title: string;
  year: number;
  month: number;
  day: number;
  phaseName: string;
  illuminationPct: number;
  diffPct: number;
}

export interface LifetimeSkySummary {
  halleyText: string;
  solarCount: number;
  lunarCount: number;
  nextVisibleEclipse: CelestialEvent | null;
  skyTwin: SkyTwinMatch;
}

export interface WorldComparisonItem {
  country: CountryProfile;
  era: string;
}

export interface SurpriseMoment {
  year: number;
  month: number;
  day: number;
  label: string;
  hook: string;
  countryCode?: string;
}

export const SURPRISE_MOMENTS: SurpriseMoment[] = [
  {
    year: 1935,
    month: 1,
    day: 5,
    label: '1935: Five Solar Eclipses',
    hook: '1935 had 5 Solar Eclipses—the rarest maximum possible in a single calendar year!',
  },
  {
    year: 1054,
    month: 7,
    day: 4,
    label: '1054 AD: Daytime Star (Crab Nebula)',
    hook: 'A supernova blazed in broad daylight for 23 days across China, Japan, and the Americas.',
  },
  {
    year: 1712,
    month: 2,
    day: 29,
    label: '1712: Sweden’s February 30',
    hook: 'Sweden added a real February 30 in 1712 to undo a botched calendar transition!',
    countryCode: 'SE',
  },
  {
    year: 1868,
    month: 8,
    day: 18,
    label: '1868: Helium Discovered in an Eclipse',
    hook: 'King Mongkut of Siam predicted this total solar eclipse—and astronomers discovered Helium in the Sun.',
    countryCode: 'TH',
  },
  {
    year: 1582,
    month: 10,
    day: 15,
    label: '1582: The 10 Missing Days',
    hook: 'People went to sleep on Thursday Oct 4 and woke up on Friday Oct 15, 1582.',
    countryCode: 'IT',
  },
  {
    year: 1752,
    month: 9,
    day: 14,
    label: '1752: 11 Days Vanish in Britain, US & India',
    hook: 'Wednesday Sept 2 was followed immediately by Thursday Sept 14, 1752.',
    countryCode: 'GB',
  },
  {
    year: 1918,
    month: 2,
    day: 14,
    label: '1918: Russia Skips 13 Days',
    hook: 'Russia jumped straight from Jan 31 to Feb 14, 1918—making 1918 only 352 days long.',
    countryCode: 'RU',
  },
  {
    year: 1919,
    month: 5,
    day: 29,
    label: '1919: Einstein’s Relativity Eclipse',
    hook: 'Starlight visibly bent around the eclipsed Sun in Brazil & Príncipe, proving General Relativity.',
    countryCode: 'BR',
  },
  {
    year: 1504,
    month: 2,
    day: 29,
    label: '1504: Columbus’s Blood Moon',
    hook: 'Columbus used an almanac prediction of this Total Lunar Eclipse to awe local leaders in Jamaica.',
  },
  {
    year: 2027,
    month: 8,
    day: 2,
    label: '2027: 6-Minute Eclipse Over Luxor',
    hook: 'Over 6 minutes of daytime darkness will sweep across Luxor, Egypt and Saudi Arabia.',
    countryCode: 'EG',
  },
  {
    year: 2028,
    month: 7,
    day: 22,
    label: '2028: Total Eclipse Over Sydney',
    hook: 'The Moon’s umbral shadow crosses Australia directly over Sydney Harbour.',
    countryCode: 'AU',
  },
  {
    year: 2061,
    month: 7,
    day: 28,
    label: '2061: Halley’s Comet Returns',
    hook: 'Halley’s Comet returns to the inner solar system for its next once-in-a-lifetime pass.',
  },
  {
    year: 2023,
    month: 8,
    day: 23,
    label: '2023: Chandrayaan-3 South Pole Landing',
    hook: 'India becomes the first nation to soft-land near the lunar south pole.',
    countryCode: 'IN',
  },
  {
    year: 499,
    month: 3,
    day: 21,
    label: '499 AD: Aryabhata’s Eclipse Math',
    hook: 'Indian astronomer Aryabhata explains eclipses as shadows of Earth & Moon—1,000 years before Copernicus.',
    countryCode: 'IN',
  },
];

/**
 * Finds the Saros Cycle Twin (+/- 18 years, 11 days, 8 hours = 6585.3211 days)
 * of a Solar or Lunar eclipse.
 */
export function findSarosTwin(
  ev: CelestialEvent,
  direction: 1 | -1,
  historical: boolean,
  countryCode: string
): { year: number; event: CelestialEvent; era: string } | null {
  if (ev.category !== 'solar' && ev.category !== 'lunar') return null;
  const targetJD = ev.jdUT + direction * SAROS_DAYS;
  const country = getCountryByCode(countryCode);
  const approxDate = AstronomyEngine.jdeToDate(targetJD, historical, country.gregorianAdoption);
  if (approxDate.year < 1 || approxDate.year > 2500) return null;

  for (let dy = -1; dy <= 1; dy++) {
    const y = approxDate.year + dy;
    if (y < 1 || y > 2500) continue;
    const yData = AstronomyEngine.getYearData(y, historical, countryCode);
    const match = yData.events.find(
      (e) => e.category === ev.category && Math.abs(e.jdUT - targetJD) < 2.2
    );
    if (match) {
      return {
        year: y,
        event: match,
        era: getCountryEra(country, y),
      };
    }
  }
  return null;
}

/**
 * Auto-detects rare celestial & calendar curiosities for any year (Blue Moons,
 * Friday the 13th Full Moons, 5+ Eclipse Years, Blood Moon Pairs, Calendar Reforms, Chronicles).
 */
export function getYearCuriosities(
  yearData: YearData,
  country: CountryProfile,
  activeJdUT?: number
): RareSkyHighlight[] {
  const highlights: RareSkyHighlight[] = [];

  // 0. Live Great Conjunction Alert (Jupiter & Saturn within 1.5 deg)
  if (activeJdUT !== undefined) {
    const conj = checkGreatConjunction(computePlanetPositions(activeJdUT));
    if (conj.isGreatConjunction) {
      highlights.push({
        id: 'great-conjunction',
        badge: 'CONJUNCTION',
        text: conj.label,
        targetDayOfYear: Math.max(0, activeJdUT - yearData.startJDE),
        event: null,
      });
    }
  }

  // 1. Calendar Reform Year
  if (
    yearData.historical &&
    country.gregorianAdoption.skippedDays > 0 &&
    yearData.year === country.gregorianAdoption.year
  ) {
    const ad = country.gregorianAdoption;
    const refJD = AstronomyEngine.dateToJDE(ad.year, ad.month, ad.day, 12, true, ad);
    highlights.push({
      id: 'reform',
      badge: 'CALENDAR PARADOX',
      text: `${ad.year} (${country.name}): ${ad.skippedDays} days vanished—year had only ${yearData.daysInYear} days`,
      targetDayOfYear: Math.max(0, refJD - yearData.startJDE),
      event: null,
    });
  }

  // 2. Solar Eclipse Super-Year (4+ solar eclipses, e.g., 1935 has 5!)
  const solarEclipses = yearData.events.filter((e) => e.category === 'solar');
  const totalLunar = yearData.events.filter((e) => e.category === 'lunar' && e.title.includes('Total'));
  if (solarEclipses.length >= 4) {
    highlights.push({
      id: 'rare-solar-year',
      badge: 'RARE YEAR',
      text: `${yearData.year} AD has ${solarEclipses.length} Solar Eclipses—an ultra-rare cosmic cluster`,
      targetDayOfYear: solarEclipses[0].dayOfYear,
      event: solarEclipses[0],
    });
  }

  // 3. Blue Moon Detection (2 Full Moons in the same calendar month)
  const fullMoons = yearData.events.filter((e) => e.category === 'moon' && e.subType === 'full');
  const fullByMonth = new Map<number, CelestialEvent[]>();
  for (const fm of fullMoons) {
    const arr = fullByMonth.get(fm.date.month) || [];
    arr.push(fm);
    fullByMonth.set(fm.date.month, arr);
  }
  for (const [m, arr] of fullByMonth.entries()) {
    if (arr.length >= 2) {
      const blueMoon = arr[1];
      highlights.push({
        id: `bluemoon-${m}`,
        badge: 'BLUE MOON',
        text: `Blue Moon on ${MONTH_NAMES[m - 1]} ${blueMoon.date.day}, ${yearData.year} (2nd Full Moon of the month)`,
        targetDayOfYear: blueMoon.dayOfYear,
        event: blueMoon,
      });
      break;
    }
  }

  // 4. Friday the 13th Full Moon
  for (const fm of fullMoons) {
    const wd = AstronomyEngine.getDayOfWeek(fm.jdUT, false);
    if (fm.date.day === 13 && wd === 'FRIDAY') {
      highlights.push({
        id: 'fri13-fullmoon',
        badge: 'RARE TRIVIA',
        text: `Friday the 13th Full Moon on ${MONTH_NAMES[fm.date.month - 1]} 13, ${yearData.year} AD`,
        targetDayOfYear: fm.dayOfYear,
        event: fm,
      });
      break;
    }
  }

  // 5. Blood Moon Pair (2+ Total Lunar Eclipses in one year)
  if (totalLunar.length >= 2) {
    highlights.push({
      id: 'blood-moon-pair',
      badge: 'BLOOD MOONS',
      text: `${yearData.year} AD features ${totalLunar.length} Total Lunar Eclipses ("Blood Moons")`,
      targetDayOfYear: totalLunar[0].dayOfYear,
      event: totalLunar[0],
    });
  }

  // 6. Curated Historical Chronicle in this year (only match selected country or GLOBAL)
  const chronicles = yearData.events.filter((e) => {
    if (e.category !== 'history') return false;
    if (country.code === 'GLOBAL') return true;
    return Boolean(e.countries?.includes(country.code) || e.countries?.includes('GLOBAL'));
  });
  if (chronicles.length > 0) {
    const countryChron =
      country.code !== 'GLOBAL'
        ? chronicles.find((c) => c.countries?.includes(country.code)) || chronicles[0]
        : chronicles[0];
    highlights.push({
      id: `chron-${countryChron.title}`,
      badge: country.code !== 'GLOBAL' && countryChron.countries?.includes(country.code) ? `${country.code} HISTORY` : 'HISTORY',
      text: `${yearData.year} AD: ${countryChron.title}`,
      targetDayOfYear: countryChron.dayOfYear,
      event: countryChron,
    });
  }

  // 7. Visible Total Solar Eclipse in selected country
  if (country.code !== 'GLOBAL') {
    const visTotal = solarEclipses.find(
      (e) => e.title.includes('Total') && AstronomyEngine.computeEclipseVisibility(e, country).visible
    );
    if (visTotal) {
      highlights.push({
        id: 'vis-total-solar',
        badge: `${country.code} SKY`,
        text: `Total Solar Eclipse visible in ${country.name} on ${MONTH_NAMES[visTotal.date.month - 1]} ${visTotal.date.day}`,
        targetDayOfYear: visTotal.dayOfYear,
        event: visTotal,
      });
    }
  }

  // 8. Country Historical Era fallback when a specific country is selected
  if (highlights.length === 0 && country.code !== 'GLOBAL') {
    highlights.push({
      id: `era-${country.code}-${yearData.year}`,
      badge: `${country.code} ERA`,
      text: `${yearData.year} AD in ${country.name}: ${getCountryEra(country, yearData.year)}`,
      targetDayOfYear: 0,
      event: null,
    });
  }

  return highlights;
}

/**
 * Finds the iconic historical event from CURATED_CHRONICLES whose Moon phase
 * most closely matches a target Moon phase (0..1).
 */
export function findHistoricalSkyTwin(
  targetPhase: number,
  excludeYear?: number,
  countryCode = 'GLOBAL'
): SkyTwinMatch {
  let best: SkyTwinMatch | null = null;
  let minDiff = Infinity;

  const pool =
    countryCode !== 'GLOBAL'
      ? CURATED_CHRONICLES.filter(
          (ch) => ch.countries.includes(countryCode) || ch.countries.includes('GLOBAL')
        )
      : CURATED_CHRONICLES;
  const list = pool.length > 0 ? pool : CURATED_CHRONICLES;

  for (const ch of list) {
    if (excludeYear !== undefined && ch.year === excludeYear) continue;
    const jde = AstronomyEngine.dateToJDE(ch.year, ch.month, ch.day, 12, true);
    const moon = AstronomyEngine.getMoonState(jde);
    let diff = Math.abs(moon.phase - targetPhase);
    if (diff > 0.5) diff = 1 - diff;
    if (diff < minDiff) {
      minDiff = diff;
      best = {
        title: ch.title,
        year: ch.year,
        month: ch.month,
        day: ch.day,
        phaseName: moon.phaseName,
        illuminationPct: Math.round(moon.illumination * 100),
        diffPct: Math.round(diff * 200),
      };
    }
  }

  return (
    best || {
      title: 'Apollo 11 Moon Landing',
      year: 1969,
      month: 7,
      day: 20,
      phaseName: 'Waxing Crescent',
      illuminationPct: 24,
      diffPct: 0,
    }
  );
}

/**
 * Computes a user's Lifetime Sky Summary (Halley's Comet 2061 age, 90-year eclipse counts
 * visible in their birth country, next visible eclipse, and Historical Sky Twin).
 */
export function computeLifetimeSky(
  birthYear: number,
  birthMonth: number,
  birthDay: number,
  birthPhase: number,
  historical: boolean,
  country: CountryProfile
): LifetimeSkySummary {
  // 1. Halley's Comet (2061) age
  const ageAt2061 = HALLEY_2061_YEAR - birthYear - (birthMonth > HALLEY_2061_MONTH || (birthMonth === HALLEY_2061_MONTH && birthDay > HALLEY_2061_DAY) ? 1 : 0);
  let halleyText: string;
  if (ageAt2061 >= 0 && ageAt2061 <= 115) {
    halleyText = `Halley's Comet returns Jul 28, 2061 — you'll be ${ageAt2061} yrs old`;
  } else if (ageAt2061 < 0) {
    halleyText = `Born ${Math.abs(ageAt2061)} yrs after Halley's 2061 pass (next return ~2134)`;
  } else {
    halleyText = `Born ${ageAt2061} yrs before Halley's 2061 return`;
  }

  // 2. Count eclipses across a 90-year lifespan (clamped to 1..2500)
  const startY = Math.max(1, birthYear);
  const endY = Math.min(2500, birthYear + 90);
  const nowYear = new Date().getFullYear();
  const nowJD = AstronomyEngine.dateToJDE(nowYear, new Date().getMonth() + 1, new Date().getDate(), 12, historical, country.gregorianAdoption);

  let solarCount = 0;
  let lunarCount = 0;
  let nextVisibleEclipse: CelestialEvent | null = null;

  for (let y = startY; y <= endY; y++) {
    const yData = AstronomyEngine.getYearData(y, historical, country.code);
    for (const ev of yData.events) {
      if (ev.category !== 'solar' && ev.category !== 'lunar') continue;
      const isVis =
        country.code === 'GLOBAL' || AstronomyEngine.computeEclipseVisibility(ev, country).visible;
      if (!isVis) continue;
      if (ev.category === 'solar') solarCount++;
      else lunarCount++;

      if (!nextVisibleEclipse && ev.jdUT > nowJD) {
        nextVisibleEclipse = ev;
      }
    }
  }

  const skyTwin = findHistoricalSkyTwin(birthPhase, birthYear, country.code);

  return {
    halleyText,
    solarCount,
    lunarCount,
    nextVisibleEclipse,
    skyTwin,
  };
}

/**
 * Returns a 4-region "Meanwhile Around the World" historical era snapshot for any year.
 */
export function getWorldSnapshot(year: number, activeCountryCode: string): WorldComparisonItem[] {
  const coreCodes = ['IN', 'CN', 'GB', 'US', 'JP', 'EG', 'IT', 'MX'];
  const picks: string[] = [];
  if (activeCountryCode !== 'GLOBAL') picks.push(activeCountryCode);
  for (const code of coreCodes) {
    if (picks.length >= 4) break;
    if (!picks.includes(code)) picks.push(code);
  }
  return picks.map((code) => {
    const c = getCountryByCode(code);
    return { country: c, era: getCountryEra(c, year) };
  });
}

// ----------------------------------------------------------------------------
// COSMIC DETECTIVE HUNT MODE
// ----------------------------------------------------------------------------
export interface DetectiveClue {
  id: string;
  title: string;
  clue: string;
  hint: string;
  targetYear: number;
  targetMonth: number;
  targetDay: number;
  toleranceDays: number;
}

export const DETECTIVE_CLUES: DetectiveClue[] = [
  {
    id: 'apophis-2029',
    title: 'The Friday the 13th Visitor',
    clue: 'Find the Friday the 13th in the 2020s when a 340m asteroid skims closer than satellites.',
    hint: 'Spin forward to April 2029.',
    targetYear: 2029,
    targetMonth: 4,
    targetDay: 13,
    toleranceDays: 10,
  },
  {
    id: 'luxor-2027',
    title: 'Six Minutes of Darkness',
    clue: 'Find the 21st-century Total Solar Eclipse that darkens Luxor, Egypt for over 6 minutes.',
    hint: 'Look in August 2027.',
    targetYear: 2027,
    targetMonth: 8,
    targetDay: 2,
    toleranceDays: 10,
  },
  {
    id: 'carrington-1859',
    title: 'When Telegraphs Caught Fire',
    clue: 'Locate the 19th-century solar superstorm that painted auroras over the equator.',
    hint: 'Search September 1859.',
    targetYear: 1859,
    targetMonth: 9,
    targetDay: 1,
    toleranceDays: 12,
  },
  {
    id: 'sunless-536',
    title: 'The Year Without a Sun',
    clue: 'Travel to the 6th-century year when a mysterious volcanic veil dimmed the Sun for 18 months.',
    hint: 'Check Year 536 AD.',
    targetYear: 536,
    targetMonth: 3,
    targetDay: 24,
    toleranceDays: 25,
  },
  {
    id: 'einstein-1919',
    title: 'Starlight Bent by Gravity',
    clue: 'Find the Total Solar Eclipse right after WWI that proved Einstein’s General Relativity.',
    hint: 'Spin to May 1919.',
    targetYear: 1919,
    targetMonth: 5,
    targetDay: 29,
    toleranceDays: 10,
  },
];

export function getDetectiveProximity(
  curJDE: number,
  clue: DetectiveClue
): {
  solved: boolean;
  status: 'LOCKED!' | 'SCORCHING' | 'WARM' | 'COOL' | 'COLD';
  directionHint: string;
  distanceDays: number;
} {
  const targetJDE = AstronomyEngine.dateToJDE(clue.targetYear, clue.targetMonth, clue.targetDay, 12, true);
  const diff = targetJDE - curJDE;
  const absDays = Math.abs(diff);
  const absYears = absDays / 365.25;
  const dir = diff > 0 ? 'Spin Forward →' : '← Spin Backward';

  if (absDays <= clue.toleranceDays) {
    return { solved: true, status: 'LOCKED!', directionHint: 'Target Acquired!', distanceDays: absDays };
  }
  if (absYears <= 1.5) {
    return { solved: false, status: 'SCORCHING', directionHint: `${dir} (Same Era!)`, distanceDays: absDays };
  }
  if (absYears <= 15) {
    return { solved: false, status: 'WARM', directionHint: `${dir} (Getting Close)`, distanceDays: absDays };
  }
  if (absYears <= 100) {
    return { solved: false, status: 'COOL', directionHint: `${dir} (Within a Century)`, distanceDays: absDays };
  }
  return { solved: false, status: 'COLD', directionHint: `${dir} (Far Away)`, distanceDays: absDays };
}
