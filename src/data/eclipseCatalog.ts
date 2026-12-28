/**
 * Curated NASA Five Millennium Canon metadata for major & 21st-century solar eclipses.
 * Provides verified totality/annularity duration, exact eclipse magnitude, and path countries.
 */
export interface NasaEclipseMeta {
  year: number;
  month: number;
  day: number;
  magnitude: number;
  durationStr: string;
  pathSummary: string;
  primeCountries: string[];
  partialCountries: string[];
}

export const NASA_SOLAR_ECLIPSE_CATALOG: NasaEclipseMeta[] = [
  {
    year: 1919,
    month: 5,
    day: 29,
    magnitude: 1.0719,
    durationStr: '6m 51s totality',
    pathSummary: 'Sobral (Brazil), Atlantic Ocean, Príncipe & Central Africa',
    primeCountries: ['BR'],
    partialCountries: ['MX', 'EG', 'SA'],
  },
  {
    year: 1999,
    month: 8,
    day: 11,
    magnitude: 1.0286,
    durationStr: '2m 23s totality',
    pathSummary: 'UK, France, Germany, Turkey, Middle East & India',
    primeCountries: ['GB', 'FR', 'DE', 'TR', 'IN'],
    partialCountries: ['IT', 'GR', 'EG', 'SA', 'IL', 'RU', 'SE'],
  },
  {
    year: 2009,
    month: 7,
    day: 22,
    magnitude: 1.0799,
    durationStr: '6m 39s totality (Longest of 21st Century)',
    pathSummary: 'India, Nepal, Bangladesh, Bhutan, China & Southern Japan',
    primeCountries: ['IN', 'CN', 'JP'],
    partialCountries: ['TH', 'AU'],
  },
  {
    year: 2017,
    month: 8,
    day: 21,
    magnitude: 1.0306,
    durationStr: '2m 40s totality',
    pathSummary: 'Coast-to-coast across the United States (Oregon to South Carolina)',
    primeCountries: ['US'],
    partialCountries: ['MX', 'BR', 'GB', 'FR'],
  },
  {
    year: 2024,
    month: 4,
    day: 8,
    magnitude: 1.0566,
    durationStr: '4m 28s totality',
    pathSummary: 'Mexico, United States (Texas to Maine) & Eastern Canada',
    primeCountries: ['MX', 'US'],
    partialCountries: ['GB'],
  },
  {
    year: 2026,
    month: 8,
    day: 12,
    magnitude: 1.0386,
    durationStr: '2m 18s totality',
    pathSummary: 'Greenland, Iceland, Spain & Western Europe',
    primeCountries: ['FR', 'GB'],
    partialCountries: ['DE', 'IT', 'SE', 'US'],
  },
  {
    year: 2027,
    month: 8,
    day: 2,
    magnitude: 1.0790,
    durationStr: '6m 23s totality',
    pathSummary: 'Spain, North Africa, Luxor (Egypt), Saudi Arabia & Yemen',
    primeCountries: ['EG', 'SA'],
    partialCountries: ['IT', 'GR', 'TR', 'IL', 'FR', 'DE', 'IN'],
  },
  {
    year: 2028,
    month: 7,
    day: 22,
    magnitude: 1.0560,
    durationStr: '5m 10s totality',
    pathSummary: 'Kimberley across Australia directly over Sydney & New Zealand',
    primeCountries: ['AU'],
    partialCountries: ['TH'],
  },
  {
    year: 2030,
    month: 11,
    day: 25,
    magnitude: 1.0468,
    durationStr: '3m 44s totality',
    pathSummary: 'Southern Africa, Indian Ocean & South Australia',
    primeCountries: ['AU'],
    partialCountries: [],
  },
  {
    year: 2034,
    month: 3,
    day: 20,
    magnitude: 1.0458,
    durationStr: '4m 09s totality',
    pathSummary: 'Central Africa, Egypt, Saudi Arabia, Iran, Northern India & China',
    primeCountries: ['EG', 'SA', 'IN', 'CN'],
    partialCountries: ['TR', 'IL', 'GR', 'IT', 'TH', 'RU'],
  },
  {
    year: 2035,
    month: 9,
    day: 2,
    magnitude: 1.0320,
    durationStr: '2m 54s totality',
    pathSummary: 'Northern China (Beijing), Korea & Japan (Tokyo)',
    primeCountries: ['CN', 'JP'],
    partialCountries: ['IN', 'TH', 'RU'],
  },
  {
    year: 2042,
    month: 4,
    day: 20,
    magnitude: 1.0614,
    durationStr: '4m 51s totality',
    pathSummary: 'Malaysia, Indonesia, Philippines & Western Pacific',
    primeCountries: [],
    partialCountries: ['IN', 'TH', 'CN', 'JP', 'AU'],
  },
  {
    year: 2045,
    month: 8,
    day: 12,
    magnitude: 1.0774,
    durationStr: '6m 06s totality',
    pathSummary: 'California to Florida across the USA, Caribbean & Northern Brazil',
    primeCountries: ['US', 'BR'],
    partialCountries: ['MX'],
  },
];

export function lookupNasaSolarEclipse(year: number, month: number, day: number): NasaEclipseMeta | null {
  return (
    NASA_SOLAR_ECLIPSE_CATALOG.find(
      (e) => e.year === year && e.month === month && Math.abs(e.day - day) <= 1
    ) || null
  );
}
