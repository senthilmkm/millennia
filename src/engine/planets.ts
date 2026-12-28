import { DEG2RAD } from '../theme';
import { computeDeltaT } from './astronomy';

export interface PlanetPosition {
  id: 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn';
  name: string;
  symbol: string;
  color: string;
  radiusScale: number;
  hasRing?: boolean;
  helioLon: number; // 0..360 deg
  geoLon: number;   // 0..360 deg (geocentric ecliptic longitude, equinox of date)
  zodiac: string;
  fact: string;
  dialAngle: number; // radians mapped onto the astrolabe ring
}

export interface GreatConjunctionInfo {
  separationDeg: number;
  isGreatConjunction: boolean;
  label: string;
}

const RAD2DEG = 180 / Math.PI;
const mod360 = (d: number) => ((d % 360) + 360) % 360;

/**
 * Full 3D JPL Standish J2000.0 Keplerian Orbital Elements + Century Rates (Table 1 & 2b)
 * Valid across 1 AD – 2500 AD with arcminute-level geocentric ecliptic accuracy.
 */
interface JplElements {
  a: number;        // semi-major axis (AU)
  aDot: number;     // AU / century
  e: number;        // eccentricity
  eDot: number;     // / century
  I: number;        // inclination (deg)
  IDot: number;     // deg / century
  L: number;        // mean longitude at J2000 (deg)
  LDot: number;     // deg / century
  wBar: number;     // longitude of perihelion (deg)
  wBarDot: number;  // deg / century
  O: number;        // longitude of ascending node (deg)
  ODot: number;     // deg / century
  // Optional JPL Table 2b Great Inequality perturbation terms for outer giants
  b?: number;
  c?: number;
  s?: number;
  f?: number;
}

interface PlanetDef extends JplElements {
  id: PlanetPosition['id'];
  name: string;
  symbol: string;
  color: string;
  radiusScale: number;
  hasRing?: boolean;
  fact: string;
}

const ZODIAC_SIGNS = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
];

// JPL Standish J2000.0 Elements (3000 BC – 3000 AD Table 2a/2b)
const EARTH_EL: JplElements = {
  a: 1.00000018, aDot: -0.00000003,
  e: 0.01673163, eDot: -0.00003661,
  I: -0.00054346, IDot: -0.01337178,
  L: 100.46691572, LDot: 35999.37306329,
  wBar: 102.93005885, wBarDot: 0.31795260,
  O: -5.11260389, ODot: -0.24123856,
};

const PLANET_ELEMENTS: PlanetDef[] = [
  {
    id: 'mercury', name: 'Mercury', symbol: '☿', color: '#CBD5E1', radiusScale: 0.85,
    fact: 'Fastest planet in the Solar System—completes an orbit around the Sun in just 88 Earth days.',
    a: 0.38709843, aDot: 0.00000000,
    e: 0.20563661, eDot: 0.00002123,
    I: 7.00559432, IDot: -0.00590158,
    L: 252.25166724, LDot: 149472.67486623,
    wBar: 77.45771895, wBarDot: 0.15940013,
    O: 48.33961819, ODot: -0.12214182,
  },
  {
    id: 'venus', name: 'Venus', symbol: '♀', color: '#FDE68A', radiusScale: 1.0,
    fact: 'Brightest planet in Earth’s sky—shines as the Morning Star or Evening Star.',
    a: 0.72332102, aDot: -0.00000026,
    e: 0.00676399, eDot: -0.00005107,
    I: 3.39777545, IDot: 0.00043494,
    L: 181.97970850, LDot: 58517.81560260,
    wBar: 131.76755713, wBarDot: 0.05679648,
    O: 76.67261496, ODot: -0.27274174,
  },
  {
    id: 'mars', name: 'Mars', symbol: '♂', color: '#F87171', radiusScale: 0.95,
    fact: 'The Red Planet—orbits the Sun every 687 Earth days and displays dramatic retrograde loops.',
    a: 1.52371243, aDot: 0.00000097,
    e: 0.09336511, eDot: 0.00009149,
    I: 1.85181869, IDot: -0.00724757,
    L: -4.56813164, LDot: 19140.29934243,
    wBar: -23.91744784, wBarDot: 0.45223625,
    O: 49.71320984, ODot: -0.26852431,
  },
  {
    id: 'jupiter', name: 'Jupiter', symbol: '♃', color: '#FDBA74', radiusScale: 1.25,
    fact: 'King of the planets—takes 11.86 years per orbit and aligns with Saturn every ~20 years.',
    a: 5.20248019, aDot: -0.00002864,
    e: 0.04853590, eDot: 0.00018026,
    I: 1.29861416, IDot: -0.00322699,
    L: 34.33479152, LDot: 3034.90371757,
    wBar: 14.27495244, wBarDot: 0.18199196,
    O: 100.29282654, ODot: 0.13024619,
    b: -0.00012452, c: 0.06064060, s: -0.35635438, f: 38.35125000,
  },
  {
    id: 'saturn', name: 'Saturn', symbol: '♄', color: '#E8C57B', radiusScale: 1.15, hasRing: true,
    fact: 'The Ringed Jewel—completes one grand sweep around the zodiac every 29.5 years.',
    a: 9.54149883, aDot: -0.00003065,
    e: 0.05550825, eDot: -0.00032044,
    I: 2.49424102, IDot: 0.00451969,
    L: 50.07571329, LDot: 1222.11494724,
    wBar: 92.86136063, wBarDot: 0.54179478,
    O: 113.63998702, ODot: -0.25015002,
    b: 0.00025899, c: -0.13434469, s: 0.87320147, f: 38.35125000,
  },
];

export interface OuterPlanetPosition {
  id: 'uranus' | 'neptune' | 'pluto';
  name: string;
  symbol: string;
  geoLon: number;
  zodiac: string;
}

const OUTER_PLANET_ELEMENTS: Array<JplElements & { id: OuterPlanetPosition['id']; name: string; symbol: string }> = [
  {
    id: 'uranus', name: 'Uranus', symbol: '♅',
    a: 19.18797948, aDot: -0.00020455,
    e: 0.04685740, eDot: -0.00001550,
    I: 0.77298127, IDot: -0.00180155,
    L: 314.20276625, LDot: 428.49512595,
    wBar: 172.43404441, wBarDot: 0.09266985,
    O: 73.96250215, ODot: 0.05739699,
    b: 0.00058331, c: -0.97731848, s: 0.17689245, f: 7.67025000,
  },
  {
    id: 'neptune', name: 'Neptune', symbol: '♆',
    a: 30.06952752, aDot: 0.00006447,
    e: 0.00895439, eDot: 0.00000818,
    I: 1.77005520, IDot: 0.00022400,
    L: 304.22289287, LDot: 218.46515314,
    wBar: 46.68158724, wBarDot: 0.01009938,
    O: 131.78635853, ODot: -0.00606302,
    b: -0.00041348, c: 0.68346318, s: -0.10162547, f: 7.67025000,
  },
  {
    id: 'pluto', name: 'Pluto', symbol: '♇',
    a: 39.48686035, aDot: 0.00449751,
    e: 0.24885238, eDot: 0.00006016,
    I: 17.14104260, IDot: 0.00000501,
    L: 238.96535011, LDot: 145.18042903,
    wBar: 224.09702598, wBarDot: -0.00968827,
    O: 110.30167986, ODot: -0.00809981,
    b: -0.01262724,
  },
];

/**
 * Computes 3D heliocentric J2000 ecliptic coordinates (x, y, z) using exact Newton–Raphson
 * Kepler equation solver and 3D orbital plane rotation (omega, I, Omega).
 */
function computeHelioXYZ(el: JplElements, T: number) {
  const a = el.a + el.aDot * T;
  const e = el.e + el.eDot * T;
  const I = (el.I + el.IDot * T) * DEG2RAD;
  const L = el.L + el.LDot * T;
  const wBar = el.wBar + el.wBarDot * T;
  const O = (el.O + el.ODot * T) * DEG2RAD;
  const omega = (wBar - (el.O + el.ODot * T)) * DEG2RAD;

  let M = L - wBar;
  if (el.b !== undefined) {
    M += el.b * T * T;
  }
  if (el.c !== undefined && el.s !== undefined && el.f !== undefined) {
    const fT = el.f * T * DEG2RAD;
    M += el.c * Math.cos(fT) + el.s * Math.sin(fT);
  }
  // Wrap M to [-180, +180] deg
  M = ((((M + 180) % 360) + 360) % 360) - 180;
  const Mrad = M * DEG2RAD;

  // Newton–Raphson solver for Kepler's equation: E - e * sin(E) = M
  let E = Mrad + e * Math.sin(Mrad);
  for (let iter = 0; iter < 6; iter++) {
    const dE = (E - e * Math.sin(E) - Mrad) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-11) break;
  }

  // Orbital plane coordinates
  const xp = a * (Math.cos(E) - e);
  const yp = a * Math.sqrt(1 - e * e) * Math.sin(E);

  // Rotate into 3D J2000 ecliptic coordinates
  const cosO = Math.cos(O);
  const sinO = Math.sin(O);
  const cosW = Math.cos(omega);
  const sinW = Math.sin(omega);
  const cosI = Math.cos(I);
  const sinI = Math.sin(I);

  const x = (cosW * cosO - sinW * sinO * cosI) * xp + (-sinW * cosO - cosW * sinO * cosI) * yp;
  const y = (cosW * sinO + sinW * cosO * cosI) * xp + (-sinW * sinO + cosW * cosO * cosI) * yp;
  const z = (sinW * sinI) * xp + (cosW * sinI) * yp;

  return { x, y, z, lon: mod360(Math.atan2(y, x) * RAD2DEG) };
}

/**
 * Converts UT Julian Day to Terrestrial Time (TT) Julian Centuries from J2000.0
 * and returns general precession in longitude from J2000.0 to Equinox of Date (deg).
 */
function getTTAndPrecession(jdUT: number): { T: number; precessionDeg: number } {
  const approxYear = 2000 + (jdUT - 2451545.0) / 365.25;
  const jdTT = jdUT + computeDeltaT(approxYear) / 86400;
  const T = (jdTT - 2451545.0) / 36525.0;
  // IAU general precession in ecliptic longitude from J2000.0 to Equinox of Date
  const precessionDeg = 1.3969713 * T + 0.0003086 * T * T;
  return { T, precessionDeg };
}

// JPL Standish Table 1 (1800 AD – 2050 AD) high-precision elements for Jupiter & Saturn (< 0.02 deg error)
const JUPITER_MODERN: JplElements = {
  a: 5.20288700, aDot: -0.00011607,
  e: 0.04838624, eDot: -0.00013253,
  I: 1.30439695, IDot: -0.00183714,
  L: 34.39644051, LDot: 3034.74612775,
  wBar: 14.72847983, wBarDot: 0.21252668,
  O: 100.47390909, ODot: 0.20469106,
};

const SATURN_MODERN: JplElements = {
  a: 9.53667594, aDot: -0.00125060,
  e: 0.05386179, eDot: -0.00050991,
  I: 2.48599187, IDot: 0.00193609,
  L: 49.95424423, LDot: 1222.49362201,
  wBar: 92.59887831, wBarDot: -0.41897216,
  O: 113.66242448, ODot: -0.28867794,
};

/**
 * Computes real-time 3D heliocentric & geocentric ecliptic longitudes (Equinox of Date)
 * for Mercury, Venus, Mars, Jupiter, and Saturn for any Julian Day from 1 AD to 2500 AD.
 */
export function computePlanetPositions(jdUT: number): PlanetPosition[] {
  const { T, precessionDeg } = getTTAndPrecession(jdUT);
  const useModernGiants = T >= -2.0 && T <= 0.5; // 1800 AD – 2050 AD
  const earth = computeHelioXYZ(EARTH_EL, T);

  // Mean anomalies of Jupiter & Saturn for mutual Great Inequality perturbations (Meeus / Schlyter)
  const Mj = mod360(19.8950 + 3034.6961 * T);
  const Ms = mod360(316.9670 + 1221.5515 * T);
  const sD = (deg: number) => Math.sin(deg * DEG2RAD);
  const cD = (deg: number) => Math.cos(deg * DEG2RAD);
  const jupPertDeg =
    -0.332 * sD(2 * Mj - 5 * Ms - 67.6) -
    0.056 * sD(2 * Mj - 2 * Ms + 21) +
    0.042 * sD(3 * Mj - 5 * Ms + 21) -
    0.036 * sD(Mj - 2 * Ms) +
    0.022 * cD(Mj - Ms) +
    0.023 * sD(2 * Mj - 3 * Ms + 52) -
    0.016 * sD(Mj - 5 * Ms - 69);
  const satPertDeg =
    0.812 * sD(2 * Mj - 5 * Ms - 67.6) -
    0.229 * cD(2 * Mj - 4 * Ms - 2) +
    0.119 * sD(Mj - 2 * Ms - 3) +
    0.046 * sD(2 * Mj - 6 * Ms - 69) +
    0.014 * sD(Mj - 3 * Ms + 32);

  return PLANET_ELEMENTS.map((el) => {
    const activeEl =
      useModernGiants && el.id === 'jupiter'
        ? JUPITER_MODERN
        : useModernGiants && el.id === 'saturn'
          ? SATURN_MODERN
          : el;
    const p = computeHelioXYZ(activeEl, T);
    let px = p.x;
    let py = p.y;
    let helioLonRaw = p.lon;
    if (useModernGiants && (el.id === 'jupiter' || el.id === 'saturn')) {
      const dRad = (el.id === 'jupiter' ? jupPertDeg : satPertDeg) * DEG2RAD;
      const cosD = Math.cos(dRad);
      const sinD = Math.sin(dRad);
      px = p.x * cosD - p.y * sinD;
      py = p.x * sinD + p.y * cosD;
      helioLonRaw = mod360(p.lon + (el.id === 'jupiter' ? jupPertDeg : satPertDeg));
    }
    const dx = px - earth.x;
    const dy = py - earth.y;
    // Geocentric ecliptic longitude precessed from J2000 to Equinox of Date (matches Sun/Moon/Lahiri)
    const geoLon = mod360(Math.atan2(dy, dx) * RAD2DEG + precessionDeg);
    const helioLon = mod360(helioLonRaw + precessionDeg);
    // Align 0 deg ecliptic longitude (March Equinox ~ day 79) with the astrolabe ring
    const dialAngle = ((geoLon + 79) % 360) * DEG2RAD;
    return {
      id: el.id,
      name: el.name,
      symbol: el.symbol,
      color: el.color,
      radiusScale: el.radiusScale,
      hasRing: el.hasRing,
      helioLon,
      geoLon,
      zodiac: ZODIAC_SIGNS[Math.floor(geoLon / 30) % 12],
      fact: el.fact,
      dialAngle,
    };
  });
}

/**
 * Computes geocentric ecliptic longitudes (Equinox of Date) for Uranus, Neptune, and Pluto
 * using full 3D JPL Standish J2000 elements.
 */
export function computeOuterPlanetPositions(jdUT: number): OuterPlanetPosition[] {
  const { T, precessionDeg } = getTTAndPrecession(jdUT);
  const earth = computeHelioXYZ(EARTH_EL, T);
  return OUTER_PLANET_ELEMENTS.map((el) => {
    const p = computeHelioXYZ(el, T);
    const geoLon = mod360(Math.atan2(p.y - earth.y, p.x - earth.x) * RAD2DEG + precessionDeg);
    return {
      id: el.id,
      name: el.name,
      symbol: el.symbol,
      geoLon,
      zodiac: ZODIAC_SIGNS[Math.floor(geoLon / 30) % 12],
    };
  });
}

/**
 * Computes angular separation between Jupiter and Saturn (Great Conjunction detector).
 * Values <= 1.5° indicate a rare Great Conjunction (occurs every ~20 years).
 */
export function checkGreatConjunction(planets: PlanetPosition[]): GreatConjunctionInfo {
  const jup = planets.find((p) => p.id === 'jupiter');
  const sat = planets.find((p) => p.id === 'saturn');
  if (!jup || !sat) {
    return { separationDeg: 180, isGreatConjunction: false, label: '' };
  }
  let sep = Math.abs(jup.geoLon - sat.geoLon);
  if (sep > 180) sep = 360 - sep;
  const isGreat = sep <= 1.5;
  return {
    separationDeg: sep,
    isGreatConjunction: isGreat,
    label: isGreat
      ? `Great Conjunction: Jupiter & Saturn aligned within ${sep.toFixed(2)}°!`
      : `Jupiter–Saturn separation: ${sep.toFixed(1)}°`,
  };
}

/**
 * Formats a live T-minus countdown for an upcoming eclipse.
 */
export function formatEclipseCountdown(eventJdUT: number, nowMs: number): string | null {
  const eventMs = (eventJdUT - 2440587.5) * 86400000;
  const diffMs = eventMs - nowMs;
  if (diffMs <= 0) return null;
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 365) {
    const yrs = Math.floor(days / 365.25);
    const remDays = Math.floor(days % 365.25);
    return `T−${yrs}y ${remDays}d ${pad(hrs)}h ${pad(mins)}m`;
  }
  return `T−${days}d ${pad(hrs)}h ${pad(mins)}m ${pad(secs)}s`;
}
