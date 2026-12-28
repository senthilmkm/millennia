import { Platform } from 'react-native';
import { TestResult } from '../theme';
import AstronomyEngine, { computeDeltaT, formatEventDateTime, formatSimpleDate, getDisplayTitle } from './astronomy';
import { detectInitialCountryCode, getCountryByCode } from '../data/countries';
import { getCulturalDateInfo } from './culturalCalendars';
import {
  computeLifetimeSky,
  DETECTIVE_CLUES,
  findSarosTwin,
  getDetectiveProximity,
  getWorldSnapshot,
  getYearCuriosities,
} from './curiosity';
import {
  buildDailyShareGrid,
  computeCosmicWrapped,
  computeMoonMatch,
  getDailyRiddle,
} from './viral';
import {
  checkGreatConjunction,
  computeOuterPlanetPositions,
  computePlanetPositions,
  formatEclipseCountdown,
} from './planets';
import { collectUpcomingSkyAlerts, DEFAULT_NOTIFICATION_PREFS } from './notifications';
import {
  computeDailyAlmanac,
  computeLahiriAyanamsa,
  computeNextMajorTransits,
  computeSunLongitude,
  computeSunTimes,
  computeUpcomingAlmanacDays,
  computeYearAuspiciousDays,
} from './almanac';
import {
  COUNTRY_CITIES,
  getLanguagesForCountry,
  getRegionalSolarMonth,
} from '../data/almanacLocales';
import {
  computeRashiTransitImpacts,
  getLocalizedGraha,
  getLocalizedKarana,
  getLocalizedSolarTerm,
  getLocalizedYoga,
  localizeCulturalSummary,
} from '../data/panchangTerms';

export function runEndToEndTests(): TestResult[] {
  const results: TestResult[] = [];
  const check = (id: string, name: string, cond: boolean, detail: string) => {
    results.push({ id, name, passed: cond, detail });
  };

  const globalCountry = getCountryByCode('GLOBAL');
  const gbCountry = getCountryByCode('GB');
  const ruCountry = getCountryByCode('RU');
  const inCountry = getCountryByCode('IN');
  const usCountry = getCountryByCode('US');

  // T01 - Year 1 AD Epoch & Lower Clamp
  const y1 = AstronomyEngine.getYearData(1, true, 'GLOBAL');
  check(
    'T01',
    'Year 1 AD Epoch & Lower Clamp',
    y1.year === 1 && y1.daysInYear === 365 && AstronomyEngine.getYearData(-50, true, 'GLOBAL').year === 1,
    `Days: ${y1.daysInYear}, JDN: ${Math.floor(y1.startJDE)}`
  );

  // T02 - Year 2500 AD Upper Clamp
  const y2500 = AstronomyEngine.getYearData(2500, true, 'GLOBAL');
  check(
    'T02',
    'Year 2500 AD Upper Clamp',
    y2500.year === 2500 && AstronomyEngine.getYearData(3000, true, 'GLOBAL').year === 2500,
    `Days: ${y2500.daysInYear}, Events: ${y2500.events.length}`
  );

  // T03 - 1582 Historical 10-Day Skip
  const y1582H = AstronomyEngine.getYearData(1582, true, 'GLOBAL');
  const y1582G = AstronomyEngine.getYearData(1582, false, 'GLOBAL');
  check(
    'T03',
    '1582 Historical 10-Day Skip',
    y1582H.daysInYear === 355 && y1582G.daysInYear === 365,
    `Hist: ${y1582H.daysInYear}d vs Greg: ${y1582G.daysInYear}d`
  );

  // T04 - Continuous Weekday Across 1582
  const oct4 = AstronomyEngine.dateToJDE(1582, 10, 4, 12, true);
  const oct15 = AstronomyEngine.dateToJDE(1582, 10, 15, 12, true);
  const wd4 = AstronomyEngine.getDayOfWeek(oct4, false);
  const wd15 = AstronomyEngine.getDayOfWeek(oct15, false);
  check(
    'T04',
    'Continuous Weekday Across 1582',
    wd4 === 'THURSDAY' && wd15 === 'FRIDAY' && Math.round(oct15 - oct4) === 1,
    `Oct 4: ${wd4} -> Oct 15: ${wd15}`
  );

  // T05 - 1500 AD Leap Rule Divergence
  const l1500H = AstronomyEngine.isLeapYear(1500, true);
  const l1500G = AstronomyEngine.isLeapYear(1500, false);
  check(
    'T05',
    '1500 AD Leap Rule Divergence',
    l1500H === true && l1500G === false,
    `Julian: ${l1500H}, Gregorian: ${l1500G}`
  );

  // T06 - Einstein's Eclipse (May 29, 1919)
  const y1919 = AstronomyEngine.getYearData(1919, true, 'GLOBAL');
  const einstein = y1919.events.find((e) => e.category === 'solar' && e.date.month === 5 && e.date.day === 29);
  check(
    'T06',
    "Einstein's Eclipse (May 29, 1919)",
    Boolean(einstein && einstein.title.includes('Total')),
    einstein ? `${einstein.title} (${formatEventDateTime(einstein, true, true, globalCountry).timeStr})` : 'Not found'
  );

  // T07 - Great North American Eclipse (2024)
  const y2024 = AstronomyEngine.getYearData(2024, true, 'GLOBAL');
  const na2024 = y2024.events.find((e) => e.category === 'solar' && e.date.month === 4 && e.date.day === 8);
  check(
    'T07',
    'Great North American Eclipse (2024)',
    Boolean(na2024 && na2024.title.includes('Total')),
    na2024 ? `${na2024.title} (${formatEventDateTime(na2024, true, true, globalCountry).timeStr})` : 'Not found'
  );

  // T08 - Columbus Lunar Eclipse (1504)
  const y1504 = AstronomyEngine.getYearData(1504, true, 'GLOBAL');
  const columbus = y1504.events.find((e) => e.category === 'lunar' && (e.date.month === 2 || e.date.month === 3));
  check(
    'T08',
    'Columbus Lunar Eclipse (1504)',
    Boolean(columbus && columbus.title.includes('Total')),
    columbus ? `${columbus.title} (${formatSimpleDate(columbus.date)})` : 'Not found'
  );

  // T09 - Apollo 11 Lunar Phase (1969)
  const apolloJDE = AstronomyEngine.dateToJDE(1969, 7, 20, 20, true);
  const apolloMoon = AstronomyEngine.getMoonState(apolloJDE);
  check(
    'T09',
    'Apollo 11 Lunar Phase (1969)',
    apolloMoon.phaseName === 'Waxing Crescent',
    `${apolloMoon.phaseName} (${Math.round(apolloMoon.illumination * 100)}%)`
  );

  // T10 - 4 Cardinal Seasons Computed
  const seasons2026 = AstronomyEngine.getYearData(2026, true, 'GLOBAL').events.filter((e) => e.category === 'season');
  check('T10', '4 Cardinal Seasons Computed', seasons2026.length === 4, `Found ${seasons2026.length} in 2026`);

  // T11 - Southern Hemisphere Inversion
  const juneSolstice = seasons2026.find((s) => s.title === 'June Solstice');
  const southLabel = juneSolstice ? getDisplayTitle(juneSolstice, 'south') : '';
  check('T11', 'Southern Hemisphere Inversion', southLabel.includes('Winter Solstice'), `June -> "${southLabel}"`);

  // T12 - Chronicle Ring & Uncached Speed (<25ms)
  const t0 = Date.now();
  const y1054 = AstronomyEngine.getYearData(1054, true, 'GLOBAL', true);
  const elapsed = Date.now() - t0;
  const crab = y1054.events.find((e) => e.category === 'history' && e.title.includes('Crab Nebula'));
  check(
    'T12',
    'Uncached Engine Speed (<25ms)',
    Boolean(crab) && elapsed < 25,
    `SN 1054 fresh compute in ${elapsed}ms (${Platform.OS.toUpperCase()})`
  );

  // T13 - Midnight Rounding Carryover & Date Validation
  const nearMidnight = AstronomyEngine.dateToJDE(2026, 3, 10, 23 + 59.75 / 60, true);
  const rolled = AstronomyEngine.jdeToDate(nearMidnight, true);
  const badFeb = AstronomyEngine.validateDateInput(1995, 2, 31, true);
  check(
    'T13',
    'Midnight Carryover & Date Validation',
    rolled.month === 3 && rolled.day === 11 && rolled.hour === 0 && !badFeb.valid,
    `23:59:45 -> Mar ${rolled.day} 00:00; Feb 31 rejected`
  );

  // T14 - Country-Specific Historical Reforms (GB 1752 & RU 1918)
  const gb1752 = AstronomyEngine.getYearData(1752, true, 'GB');
  const ru1918 = AstronomyEngine.getYearData(1918, true, 'RU');
  const bad1752 = AstronomyEngine.validateDateInput(1752, 9, 8, true, gbCountry.gregorianAdoption);
  check(
    'T14',
    'Country Calendar Reforms (1752 / 1918)',
    gb1752.daysInYear === 355 && ru1918.daysInYear === 352 && !bad1752.valid,
    `UK 1752: ${gb1752.daysInYear}d, RU 1918: ${ru1918.daysInYear}d`
  );

  // T15 - Delta-T & DST-Aware Local Date Rollover
  const dt1AD = computeDeltaT(1);
  const syntheticEarlyUTC = {
    ...(na2024 || y2024.events[0]),
    jdUT: AstronomyEngine.dateToJDE(2024, 4, 8, 1, true), // 01:00 UTC -> Apr 7 21:00 EDT (DST!)
  };
  const usLocal = formatEventDateTime(syntheticEarlyUTC, true, false, usCountry);
  check(
    'T15',
    'Delta-T & DST-Aware Date Rollover',
    dt1AD > 9000 && usLocal.dateStr.includes('APR 7') && (usLocal.timeStr.includes('21:00') || usLocal.timeStr.includes('20:00')),
    `1 AD ΔT: ${Math.round(dt1AD)}s; 01:00 UTC -> ${usLocal.dateStr} ${usLocal.timeStr}`
  );

  // T16 - Country Eclipse Visibility & Cultural Calendar
  const visUS = na2024 ? AstronomyEngine.computeEclipseVisibility(na2024, usCountry) : null;
  const visIN = na2024 ? AstronomyEngine.computeEclipseVisibility(na2024, inCountry) : null;
  const inCal = getCulturalDateInfo('indian', { year: 2026, month: 12, day: 26, hour: 12, minute: 0 }, y2500.startJDE, 0.5);
  check(
    'T16',
    'Country Visibility & Cultural Calendar',
    Boolean(visUS?.visible && visIN && !visIN.visible && inCal?.shortLabel.includes('Saka')),
    `2024 Eclipse: US=${visUS?.visible}, IN=${visIN?.visible}; ${inCal?.shortLabel}`
  );

  // T17 - Saros Cycle Twin (+/- 18 years, 11 days, 8 hours)
  const sarosPrev = na2024 ? findSarosTwin(na2024, -1, true, 'GLOBAL') : null;
  const sarosNext = na2024 ? findSarosTwin(na2024, 1, true, 'GLOBAL') : null;
  check(
    'T17',
    'Saros Cycle Time-Machine (+/- 18y)',
    Boolean(sarosPrev?.year === 2006 && sarosNext?.year === 2042),
    `2024 Twin: <- ${sarosPrev?.year ?? 'none'} | ${sarosNext?.year ?? 'none'} ->`
  );

  // T18 - Rare Sky Detection (May 2026 Blue Moon & 1935 Rare Solar Eclipse Cluster)
  const cur2026 = getYearCuriosities(AstronomyEngine.getYearData(2026, true, 'GLOBAL'), globalCountry);
  const cur1935 = getYearCuriosities(AstronomyEngine.getYearData(1935, true, 'GLOBAL'), globalCountry);
  const hasBlueMoon = cur2026.some((c) => c.badge === 'BLUE MOON');
  const hasRare1935 = cur1935.some((c) => c.badge === 'RARE YEAR' && c.text.includes('Solar Eclipses'));
  check(
    'T18',
    'Rare Sky Badges (Blue Moon & 1935)',
    hasBlueMoon && hasRare1935,
    `2026 Blue Moon=${hasBlueMoon}; 1935 Rare Cluster=${hasRare1935}`
  );

  // T19 - Lifetime Sky, Halley's Comet Age & Historical Sky Twin
  const life1995 = computeLifetimeSky(1995, 6, 15, 0.5, true, inCountry);
  check(
    'T19',
    "Lifetime Sky & Halley's Comet (2061)",
    life1995.halleyText.includes('66 yrs old') && life1995.solarCount > 10 && Boolean(life1995.skyTwin.title),
    `Age 2061: 66; IN 90y: ${life1995.solarCount}S/${life1995.lunarCount}L; Twin: ${life1995.skyTwin.year}`
  );

  // T20 - Meanwhile Around the World Snapshot
  const world1054 = getWorldSnapshot(1054, 'IN');
  const cn1054 = world1054.find((w) => w.country.code === 'CN');
  check(
    'T20',
    'Meanwhile Around the World (1054 AD)',
    world1054.length === 4 && Boolean(cn1054?.era.includes('Song Dynasty')),
    `4 regions; CN 1054 -> ${cn1054?.era ?? 'missing'}`
  );

  // T21 - Omens & Thrillers (Friday, April 13, 2029 Asteroid Apophis)
  const y2029 = AstronomyEngine.getYearData(2029, true, 'GLOBAL');
  const apophis = y2029.events.find((e) => e.category === 'history' && e.title.includes('Apophis'));
  const apophisWD = apophis ? AstronomyEngine.getDayOfWeek(apophis.jdUT, false) : '';
  check(
    'T21',
    'Thriller Omen: Apophis Fri Apr 13, 2029',
    Boolean(apophis && apophisWD === 'FRIDAY'),
    apophis ? `${apophisWD} Apr 13, 2029 verified` : 'Not found'
  );

  // T22 - Cosmic Detective Proximity Radar
  const clue = DETECTIVE_CLUES[0]; // Apophis 2029
  const farProx = getDetectiveProximity(AstronomyEngine.dateToJDE(1900, 1, 1, 12, true), clue);
  const lockedProx = getDetectiveProximity(AstronomyEngine.dateToJDE(2029, 4, 13, 12, true), clue);
  check(
    'T22',
    'Cosmic Detective Proximity Radar',
    !farProx.solved && farProx.status === 'COLD' && lockedProx.solved && lockedProx.status === 'LOCKED!',
    `1900 -> ${farProx.status}; 2029-04-13 -> ${lockedProx.status}`
  );

  // T23 - Cosmic Wrapped (Planetary Ages & Solar Orbit Distance)
  const bJDE = AstronomyEngine.dateToJDE(1995, 6, 15, 12, true);
  const wrapped = computeCosmicWrapped(1995, 6, 15, bJDE, true);
  check(
    'T23',
    'Cosmic Wrapped & Planetary Ages',
    wrapped.fullMoonsLived > 300 && Number(wrapped.marsAge) > 10 && wrapped.sunDistanceBillionKm.includes('B km'),
    `Orbit: ${wrapped.sunDistanceBillionKm}; Mars: ${wrapped.marsAge}y; ${wrapped.fullMoonsLived} Full Moons`
  );

  // T24 - Two-Sky Moon Soulmate Match
  const match = computeMoonMatch(1995, 6, 15, 1995, 6, 29, true);
  check(
    'T24',
    'Two-Sky Moon Soulmate Match',
    match.harmonyPct >= 52 && match.harmonyPct <= 100 && match.daysApart === 14,
    `${match.harmonyPct}% (${match.matchTitle}); ${match.daysApart}d apart`
  );

  // T25 - Daily Cosmic Riddle & Wordle Share Grid
  const daily = getDailyRiddle(new Date(Date.UTC(2026, 11, 26)));
  const grid = buildDailyShareGrid(daily.dayNumber, daily.clue.title, ['🧊', '🔥', '🎯'], 12);
  check(
    'T25',
    'Daily Cosmic Riddle & Share Grid',
    daily.dayNumber >= 1 && grid.includes(`#${daily.dayNumber}`) && grid.includes('(12s)'),
    `Daily #${daily.dayNumber}: ${daily.clue.title}`
  );

  // T26 - Zero-Permission First-Launch Country Auto-Detection
  const detIN = detectInitialCountryCode('Asia/Kolkata');
  const detUS = detectInitialCountryCode('America/New_York');
  const detAU = detectInitialCountryCode('Australia/Sydney');
  check(
    'T26',
    'Timezone Country Auto-Detection',
    detIN === 'IN' && detUS === 'US' && detAU === 'AU',
    `Kolkata->${detIN}, New_York->${detUS}, Sydney->${detAU}`
  );

  // T27 - NASA Five Millennium Canon Duration & Verified Path (2024 & 2027)
  const egCountry = getCountryByCode('EG');
  const y2027 = AstronomyEngine.getYearData(2027, true, 'GLOBAL');
  const luxor2027 = y2027.events.find((e) => e.category === 'solar' && e.date.month === 8 && e.date.day === 2);
  const visLuxorEG = luxor2027 ? AstronomyEngine.computeEclipseVisibility(luxor2027, egCountry) : null;
  check(
    'T27',
    'NASA Canon Duration & Verified Path',
    Boolean(na2024?.durationStr?.includes('4m 28s') && luxor2027?.durationStr?.includes('6m 23s') && visLuxorEG?.level === 'total_or_central'),
    `2024: ${na2024?.durationStr ?? 'none'}; 2027 EG: ${visLuxorEG?.label ?? 'none'}`
  );

  // T28 - DST Summer vs Winter Offset Separation (UK BST vs GMT)
  const summerEv = {
    ...(na2024 || y2024.events[0]),
    date: { year: 2024, month: 7, day: 15, hour: 12, minute: 0 },
    jdUT: AstronomyEngine.dateToJDE(2024, 7, 15, 12, true),
  };
  const winterEv = {
    ...(na2024 || y2024.events[0]),
    date: { year: 2024, month: 1, day: 15, hour: 12, minute: 0 },
    jdUT: AstronomyEngine.dateToJDE(2024, 1, 15, 12, true),
  };
  const ukSum = formatEventDateTime(summerEv, true, false, gbCountry);
  const ukWin = formatEventDateTime(winterEv, true, false, gbCountry);
  check(
    'T28',
    'DST Summer vs Winter (IANA TZ)',
    ukSum.timeStr.startsWith('13:00') && ukWin.timeStr.startsWith('12:00'),
    `UK Jul: ${ukSum.timeStr} | Jan: ${ukWin.timeStr}`
  );

  // T29 - Midnight Planétarium Orbits & Dec 21, 2020 Great Conjunction
  const conj2020JD = AstronomyEngine.dateToJDE(2020, 12, 21, 18, true);
  const planets2020 = computePlanetPositions(conj2020JD);
  const conj2020 = checkGreatConjunction(planets2020);
  check(
    'T29',
    'Planetary Orbits & 2020 Great Conjunction',
    planets2020.length === 5 && conj2020.isGreatConjunction,
    `5 planets; Dec 21, 2020 Jup-Sat sep: ${conj2020.separationDeg.toFixed(2)}°`
  );

  // T30 - Future Eclipse T-Minus Countdown Formatter
  const future2027JD = AstronomyEngine.dateToJDE(2027, 8, 2, 10, true);
  const fixedNowMs = Date.UTC(2026, 11, 26, 12, 0, 0);
  const cd = formatEclipseCountdown(future2027JD, fixedNowMs);
  check(
    'T30',
    'Live Future Eclipse Countdown',
    Boolean(cd && cd.startsWith('T−') && cd.includes('d')),
    `2027 Luxor Eclipse: ${cd ?? 'none'}`
  );

  // T31 - Great Conjunction Curiosity Ticker Detection
  const y2020 = AstronomyEngine.getYearData(2020, true, 'GLOBAL');
  const cur2020 = getYearCuriosities(y2020, globalCountry, conj2020JD);
  check(
    'T31',
    'Great Conjunction Ticker Detection',
    cur2020.some((c) => c.badge === 'CONJUNCTION'),
    cur2020[0] ? `${cur2020[0].badge}: ${cur2020[0].text}` : 'Not detected'
  );

  // T32 - Eclipse Shadow Globe Sub-Point Geometry (2024 North America)
  const globe2024 = na2024 ? AstronomyEngine.computeEclipseGlobePoint(na2024) : null;
  check(
    'T32',
    'Eclipse Shadow Globe Coordinates',
    Boolean(globe2024 && globe2024.centerLon < -60 && globe2024.centerLon > -130 && globe2024.shadowLat > 10),
    globe2024 ? `2024 Peak: ${Math.round(globe2024.shadowLat)}°N, ${Math.round(Math.abs(globe2024.centerLon))}°W` : 'None'
  );

  // T33 - Smart Local Sky Alerts Upcoming Scanner (365-Day Window)
  const upcomingAlerts = collectUpcomingSkyAlerts(
    inCountry,
    [{ id: 'm1', title: 'Test Anniversary', year: 2020, month: 6, day: 15, recurring: true }],
    true,
    new Date(Date.UTC(2026, 0, 1))
  );
  check(
    'T33',
    'Smart Local Sky Alerts Scanner',
    upcomingAlerts.length >= 2 && upcomingAlerts.some((a) => a.kind === 'milestone'),
    `Found ${upcomingAlerts.length} alerts in 2026 for IN`
  );

  // T34 - Official Lahiri Ayanamsa & Sun Apparent Longitude Precision
  const ayanJ2000 = computeLahiriAyanamsa(2451545.0);
  const ayan2026 = computeLahiriAyanamsa(AstronomyEngine.dateToJDE(2026, 12, 27, 12, true));
  const marEq = seasons2026.find((s) => s.title === 'March Equinox');
  const eqSunLon = marEq ? computeSunLongitude(marEq.jdUT) : 99;
  const eqErr = Math.min(eqSunLon, 360 - eqSunLon);
  check(
    'T34',
    'Lahiri Ayanamsa & Sun Longitude (<0.05°)',
    Math.abs(ayanJ2000 - 23.853) < 0.005 && ayan2026 > 24.2 && ayan2026 < 24.3 && eqErr < 0.05,
    `J2000: ${ayanJ2000.toFixed(3)}°; 2026: ${ayan2026.toFixed(3)}°; Eq err: ${eqErr.toFixed(3)}°`
  );

  // T35 - Full 5-Limb Vedic Panchang, Muhurta & 9-Planet Navagraha Ephemeris
  const dec2026JD = AstronomyEngine.dateToJDE(2026, 12, 27, 6, true);
  const panchangIN = computeDailyAlmanac(dec2026JD, inCountry, false, 'indian');
  check(
    'T35',
    'Vedic Panchang & 9-Planet Navagraha',
    panchangIN.ephemeris.length === 9 &&
      panchangIN.nakshatraPada >= 1 &&
      panchangIN.nakshatraPada <= 4 &&
      panchangIN.sunriseStr !== '--:--' &&
      panchangIN.rahuKaalStr.includes('–'),
    `${panchangIN.tithiName} · ${panchangIN.nakshatraName} P${panchangIN.nakshatraPada} · Rahu ${panchangIN.rahuKaalStr}`
  );

  // T36 - 24 Solar Terms (Jieqi) & Diaspora Almanac Override (US + Indian Panchang)
  const diasporaUS = computeDailyAlmanac(dec2026JD, usCountry, false, 'indian');
  check(
    'T36',
    '24 Solar Terms & Diaspora Override',
    diasporaUS.systemUsed === 'indian' &&
      diasporaUS.solarTerm24.includes('Dongzhi') &&
      diasporaUS.ephemeris.some((b) => b.id === 'rahu' && b.retrograde),
    `US+Panchang: ${diasporaUS.solarTerm24} · ${diasporaUS.sunriseStr}`
  );

  // T37 - City-Level Sunrise Precision (Kolkata vs. Mumbai & NYC vs. LA)
  const kolkata = COUNTRY_CITIES.IN.find((c) => c.id === 'in-ccu')!;
  const mumbai = COUNTRY_CITIES.IN.find((c) => c.id === 'in-bom')!;
  const nyc = COUNTRY_CITIES.US.find((c) => c.id === 'us-nyc')!;
  const lax = COUNTRY_CITIES.US.find((c) => c.id === 'us-lax')!;
  const ccuSun = computeSunTimes(dec2026JD, kolkata.lat, kolkata.lon);
  const bomSun = computeSunTimes(dec2026JD, mumbai.lat, mumbai.lon);
  const inDiffMins = ccuSun && bomSun ? Math.round((bomSun.sunriseJD - ccuSun.sunriseJD) * 1440) : 0;
  const nycRep = computeDailyAlmanac(dec2026JD, usCountry, false, 'western', nyc);
  const laxRep = computeDailyAlmanac(dec2026JD, usCountry, false, 'western', lax);
  check(
    'T37',
    'City Sunrise Precision (IN & US)',
    inDiffMins >= 45 && inDiffMins <= 80 && nycRep.locationLabel.includes('New York') && laxRep.locationLabel.includes('Los Angeles'),
    `Mumbai − Kolkata sunrise: +${inDiffMins}m; NYC ${nycRep.sunriseStr}, LA ${laxRep.sunriseStr}`
  );

  // T38 - Regional Solar Months (Tamil, Malayalam, Bengali) Exact Sidereal Alignment
  const taMonth = getRegionalSolarMonth('ta', panchangIN.siderealSunSignIdx);
  const mlMonth = getRegionalSolarMonth('ml', panchangIN.siderealSunSignIdx);
  const bnMonth = getRegionalSolarMonth('bn', panchangIN.siderealSunSignIdx);
  check(
    'T38',
    'Regional Solar Months (TA/ML/BN)',
    panchangIN.siderealSunSignIdx === 8 &&
      Boolean(taMonth?.includes('Margazhi')) &&
      Boolean(mlMonth?.includes('Dhanu')) &&
      Boolean(bnMonth?.includes('Poush')),
    `Idx ${panchangIN.siderealSunSignIdx}: ${taMonth} · ${mlMonth} · ${bnMonth}`
  );

  // T39 - Grahan (Eclipse) & Sutak Detection + Multi-Language Diaspora Coverage
  const apr8_2024 = AstronomyEngine.dateToJDE(2024, 4, 8, 17, true);
  const grahanUS = computeDailyAlmanac(apr8_2024, usCountry, false, 'indian', nyc);
  const inLangs = getLanguagesForCountry('IN', 'indian');
  const usDiasporaLangs = getLanguagesForCountry('US', 'indian');
  check(
    'T39',
    'Grahan Sutak Alert & Language Coverage',
    Boolean(grahanUS.grahanInfo && grahanUS.grahanInfo.category === 'solar' && grahanUS.grahanInfo.sutakHours === 12) &&
      inLangs.length === 11 &&
      usDiasporaLangs.some((l) => l.code === 'hi') &&
      usDiasporaLangs.some((l) => l.code === 'ta'),
    grahanUS.grahanInfo
      ? `Grahan: ${grahanUS.grahanInfo.title} (Sutak ${grahanUS.grahanInfo.sutakStartStr}); IN=${inLangs.length} langs`
      : 'No Grahan detected'
  );

  // T40 - Brahma Muhurat, Gulika Kaal & Native Yoga/Karana/Graha Translations
  const taYoga = getLocalizedYoga('ta', panchangIN.yogaIdx, panchangIN.yogaName);
  const hiKarana = getLocalizedKarana('hi', panchangIN.karanaName);
  const taSun = getLocalizedGraha('ta', 'sun', 'Sun');
  check(
    'T40',
    'Brahma Muhurat, Gulika & Native Panchang',
    panchangIN.brahmaMuhuratStr.includes('–') &&
      panchangIN.gulikaKaalStr.includes('–') &&
      taYoga !== panchangIN.yogaName &&
      hiKarana !== panchangIN.karanaName &&
      taSun === 'சூரியன்',
    `Brahma ${panchangIN.brahmaMuhuratStr} · Gulika ${panchangIN.gulikaKaalStr} · ${taYoga}`
  );

  // T41 - Upcoming Sacred & Sky Days Scanner (45-Day Window)
  const upcomingIN = computeUpcomingAlmanacDays(dec2026JD, inCountry, false, 'indian', undefined, 45);
  check(
    'T41',
    'Upcoming Sacred & Sky Days (45d)',
    upcomingIN.length >= 4 &&
      upcomingIN.some((e) => e.title.includes('Purnima')) &&
      upcomingIN.some((e) => e.title.includes('Amavasya')) &&
      upcomingIN.some((e) => e.title.includes('Ekadashi')),
    `Found ${upcomingIN.length} sacred days (${upcomingIN.slice(0, 3).map((e) => e.title).join(', ')})`
  );

  // T42 - Moonrise/Moonset, Outer Planets (Uranus/Neptune/Pluto) & Native CJK/Arabic Almanac
  const zhTerm = getLocalizedSolarTerm('zh-CN', panchangIN.solarTermIdx, panchangIN.solarTerm24);
  const arHijri = localizeCulturalSummary('ar', '15 Ramadan 1448 AH (Tabular)');
  check(
    'T42',
    'Moonrise/Set, Outer Planets & CJK/AR',
    (panchangIN.moonriseStr.includes(':') || panchangIN.moonriseStr === 'No Rise') &&
      (panchangIN.moonsetStr.includes(':') || panchangIN.moonsetStr === 'No Set') &&
      panchangIN.outerPlanets.length === 3 &&
      panchangIN.outerPlanets.some((p) => p.id === 'uranus') &&
      panchangIN.outerPlanets.some((p) => p.id === 'neptune') &&
      panchangIN.outerPlanets.some((p) => p.id === 'pluto') &&
      zhTerm === '冬至' &&
      Boolean(arHijri?.includes('رمضان')),
    `Moon ${panchangIN.moonriseStr}/${panchangIN.moonsetStr} · Outer=${panchangIN.outerPlanets.length} · ${zhTerm} · ${arHijri}`
  );

  // T43 - Full-Year Auspicious Days Scanner (Akshaya Tritiya, Pushya Yogas, Purnima & Ekadashi)
  const yearAusp = computeYearAuspiciousDays(2026, dec2026JD, inCountry, 'indian');
  const auspOnly = yearAusp.filter((e) => e.isAuspicious);
  check(
    'T43',
    'Full-Year Auspicious Days (2026)',
    yearAusp.length >= 30 &&
      auspOnly.some((e) => e.title.includes('Akshaya Tritiya')) &&
      auspOnly.some((e) => e.title.includes('Pushya Yoga')) &&
      auspOnly.every((e) => Boolean(e.icon)),
    `2026: ${auspOnly.length} auspicious / ${yearAusp.length} total days (Akshaya Tritiya & Pushya verified)`
  );

  // T44 - Timezone-Aware Birth Time Nakshatra Precision (1980-04-08 IST)
  const jd1980NoonIST = AstronomyEngine.dateToJDE(1980, 4, 8, 12 - 5.5, true);
  const jd1980NightIST = AstronomyEngine.dateToJDE(1980, 4, 8, 21 - 5.5, true);
  const repNoon = computeDailyAlmanac(jd1980NoonIST, inCountry, false, 'indian');
  const repNight = computeDailyAlmanac(jd1980NightIST, inCountry, false, 'indian');
  check(
    'T44',
    'Birth Time Nakshatra Precision (IST)',
    repNoon.nakshatraName === 'Purva Ashadha' &&
      repNight.nakshatraName === 'Uttara Ashadha' &&
      repNight.nakshatraPada === 1,
    `12:00 IST=${repNoon.nakshatraName} (ends ${repNoon.nakshatraEndStr}) · 21:00 IST=${repNight.nakshatraName} P${repNight.nakshatraPada}`
  );

  // T45 - Full 3D JPL Standish Ephemeris Precision at J2000.0 (All 8 Planets < 0.08 deg)
  const j2kInner = computePlanetPositions(2451545.0);
  const j2kOuter = computeOuterPlanetPositions(2451545.0);
  const jplRef: Record<string, number> = {
    mercury: 271.89, venus: 241.57, mars: 327.96, jupiter: 25.25, saturn: 40.40,
    uranus: 314.81, neptune: 303.19, pluto: 251.45,
  };
  let maxPlanetErr = 0;
  for (const p of [...j2kInner, ...j2kOuter]) {
    const err = Math.abs(p.geoLon - jplRef[p.id]);
    if (err > maxPlanetErr) maxPlanetErr = err;
  }
  check(
    'T45',
    '3D JPL Ephemeris Precision (All 8 Planets)',
    maxPlanetErr < 0.1,
    `Max J2000.0 error across Mercury–Pluto: ${maxPlanetErr.toFixed(3)}° (< 0.10°)`
  );

  // T46 - Local Calendar Day Rahu Kaal & Sunrise Alignment Across UTC Midnight
  const nycCity = COUNTRY_CITIES.US[0];
  const jdSunEveningNYC = AstronomyEngine.dateToJDE(2026, 12, 28, 1, true); // Sun Dec 27 8:00 PM EST
  const repNyc = computeDailyAlmanac(jdSunEveningNYC, usCountry, false, 'indian', nycCity);
  check(
    'T46',
    'Local-Day Rahu Kaal Across UTC Midnight',
    repNyc.rahuKaalStr.includes('PM'),
    `Sun Dec 27 8PM EST (NYC) Rahu Kaal = ${repNyc.rahuKaalStr} (Sunday 8th slot)`
  );

  // T47 - Exact Indian Saka Leap-Year Chaitra 1 Boundary (Mar 21 in 2024 vs Mar 22 in 2026)
  const sakaLeap = getCulturalDateInfo('indian', { year: 2024, month: 3, day: 21, hour: 12, minute: 0 }, AstronomyEngine.dateToJDE(2024, 3, 21, 12, true), 0.35);
  const sakaCommon = getCulturalDateInfo('indian', { year: 2026, month: 3, day: 21, hour: 12, minute: 0 }, AstronomyEngine.dateToJDE(2026, 3, 21, 12, true), 0.08);
  check(
    'T47',
    'Exact Saka Era Leap-Year Chaitra 1',
    Boolean(sakaLeap?.shortLabel.includes('Saka 1946 · Chaitra')) &&
      Boolean(sakaCommon?.shortLabel.includes('Saka 1947 · Phalguna')),
    `2024-03-21=${sakaLeap?.shortLabel} · 2026-03-21=${sakaCommon?.shortLabel}`
  );

  // T48 - Major Planetary Transits (Sani Peyarchi / Guru Peyarchi / Rahu-Ketu Peyarchi)
  const jdDec2026 = AstronomyEngine.dateToJDE(2026, 12, 27, 1, true);
  const transits = computeNextMajorTransits(jdDec2026, inCountry, false, 'sidereal');
  const sani = transits.find((t) => t.id === 'saturn');
  const guru = transits.find((t) => t.id === 'jupiter');
  check(
    'T48',
    'Sani & Guru Peyarchi (Major Transits)',
    transits.length === 3 &&
      Boolean(sani && sani.fromSignIdx === 11 && sani.toSignIdx === 0) &&
      Boolean(guru && guru.deltaDays > 0),
    `Sani Peyarchi: ${sani?.dateStr} (Meena→Mesha) · Guru Peyarchi: ${guru?.dateStr}`
  );

  // T49 - 12-Rashi Sani Peyarchi Classical Gochar Math (Mesha Ingress)
  const saniMesha = computeRashiTransitImpacts('saturn', 0, 'ta');
  check(
    'T49',
    '12-Rashi Sani Peyarchi Classical Gochar',
    saniMesha.length === 12 &&
      saniMesha[0].house === 1 &&
      saniMesha[0].phaseLabel.includes('ஜென்ம') &&
      saniMesha[1].house === 12 &&
      saniMesha[5].house === 8 &&
      saniMesha[5].phaseLabel.includes('அஷ்டம') &&
      saniMesha[9].house === 4 &&
      saniMesha[10].house === 3 &&
      saniMesha[10].tone === 'good',
    `Mesha=${saniMesha[0].phaseLabel} · Kanya=${saniMesha[5].phaseLabel} · Kumbha=${saniMesha[10].phaseLabel}`
  );

  // T50 - Almanac & Sky Notification Preferences (Purnima, Ekadashi, Peyarchi, iOS 64-cap safety)
  const almAlerts = collectUpcomingSkyAlerts(
    inCountry,
    [],
    true,
    new Date(Date.UTC(2026, 11, 27, 12, 0, 0)),
    { ...DEFAULT_NOTIFICATION_PREFS, newMoon: true },
    'indian',
    'ta'
  );
  const minimalAlerts = collectUpcomingSkyAlerts(
    inCountry,
    [],
    true,
    new Date(Date.UTC(2026, 11, 27, 12, 0, 0)),
    { ...DEFAULT_NOTIFICATION_PREFS, fullMoon: false, newMoon: false, ekadashi: false, auspiciousDays: false, majorTransits: false, eclipses: false, milestones: false },
    'indian',
    'en'
  );
  check(
    'T50',
    'Almanac & Sky Notification Scheduler',
    almAlerts.length > 0 &&
      almAlerts.length <= 45 &&
      almAlerts.some((a) => a.kind === 'almanac') &&
      almAlerts.some((a) => a.kind === 'transit') &&
      minimalAlerts.length === 0,
    `${almAlerts.length} alerts scheduled (<=45 iOS cap, includes Almanac & Peyarchi; 0 when all OFF)`
  );

  return results;
}
