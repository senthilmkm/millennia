import { CalDate, CulturalCalendarType, CulturalDateInfo } from '../theme';

const CHINESE_ZODIAC = [
  'Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake',
  'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig',
];

const CHINESE_ELEMENTS = ['Wood', 'Fire', 'Earth', 'Metal', 'Water'];

const ISLAMIC_MONTHS = [
  'Muharram', 'Safar', "Rabi' I", "Rabi' II", 'Jumada I', 'Jumada II',
  'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qi'dah", 'Dhu al-Hijjah',
];

const INDIAN_SOLAR_MONTHS = [
  'Chaitra', 'Vaisakha', 'Jyaistha', 'Asadha', 'Sravana', 'Bhadra',
  'Asvina', 'Kartika', 'Agrahayana', 'Pausa', 'Magha', 'Phalguna',
];

const HEBREW_MONTHS = [
  'Nisan', 'Iyar', 'Sivan', 'Tammuz', 'Av', 'Elul',
  'Tishrei', 'Cheshvan', 'Kislev', 'Tevet', 'Shevat', 'Adar',
];

/**
 * Tabular Islamic (Hijri) calendar from Julian Day Number (JDN).
 * Accurate to +/- 1 day from 622 AD to 2500 AD.
 */
function jdnToIslamic(jdn: number): { year: number; month: number; day: number } | null {
  const epoch = 1948440; // Jul 16, 622 AD (Julian)
  if (jdn < epoch) return null;
  let l = jdn - epoch + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const month = Math.floor((24 * l) / 709);
  const day = l - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { year, month: Math.min(12, Math.max(1, month)), day: Math.min(30, Math.max(1, day)) };
}

function getJapaneseEra(year: number, month: number, day: number): string {
  const dVal = year * 10000 + month * 100 + day;
  if (dVal >= 20190501) return `Reiwa ${year - 2018}`;
  if (dVal >= 19890108) return `Heisei ${year - 1988}`;
  if (dVal >= 19261225) return `Showa ${year - 1925}`;
  if (dVal >= 19120730) return `Taisho ${year - 1911}`;
  if (dVal >= 18681023) return `Meiji ${year - 1867}`;
  if (year >= 1603) return `Edo Period (${year})`;
  if (year >= 1336) return `Muromachi (${year})`;
  if (year >= 1185) return `Kamakura (${year})`;
  if (year >= 794) return `Heian (${year})`;
  if (year >= 710) return `Nara (${year})`;
  return `Ancient Japan (${year})`;
}

export function getCulturalDateInfo(
  calendarType: CulturalCalendarType,
  date: CalDate,
  jdUT: number,
  moonPhase: number
): CulturalDateInfo | null {
  if (calendarType === 'none') return null;
  const jdn = Math.floor(jdUT + 0.5);

  if (calendarType === 'indian') {
    // Official Indian National Calendar (Saka Era) exact month start days (leap year Chaitra 1 = Mar 21)
    const isGregLeap = (date.year % 4 === 0 && date.year % 100 !== 0) || date.year % 400 === 0;
    const chaitraStartDay = isGregLeap ? 21 : 22;
    const isAfterChaitra = date.month > 3 || (date.month === 3 && date.day >= chaitraStartDay);
    const sakaYear = isAfterChaitra ? date.year - 78 : date.year - 79;
    const vikramSamvat = date.month > 4 || (date.month === 4 && date.day >= 14) ? date.year + 57 : date.year + 56;
    // Exact Gregorian day each Saka month begins: Jan 21 (Magha), Feb 20 (Phalguna), Mar 22/21 (Chaitra),
    // Apr 21 (Vaisakha), May 22 (Jyaistha), Jun 22 (Asadha), Jul 23 (Sravana), Aug 23 (Bhadra),
    // Sep 23 (Asvina), Oct 23 (Kartika), Nov 22 (Agrahayana), Dec 22 (Pausa)
    const sakaMonthStartDays = [21, 20, chaitraStartDay, 21, 22, 22, 23, 23, 23, 23, 22, 22];
    const startDayForMonth = sakaMonthStartDays[date.month - 1];
    const monthIdx = ((date.month - 3 + (date.day >= startDayForMonth ? 0 : -1)) % 12 + 12) % 12;
    const tithi = Math.floor(moonPhase * 30) + 1;
    const paksha = tithi <= 15 ? 'Shukla' : 'Krishna';
    let festival: string | undefined;
    if (moonPhase < 0.03 || moonPhase > 0.97) festival = 'Amavasya (New Moon)';
    else if (Math.abs(moonPhase - 0.5) < 0.03) festival = 'Purnima (Full Moon)';
    else if (tithi === 11 || tithi === 26) festival = 'Ekadashi';
    if (date.month === 1 && (date.day === 14 || date.day === 15)) festival = 'Makar Sankranti';

    const yearStr = sakaYear > 0 ? `Saka ${sakaYear}` : `VS ${vikramSamvat}`;
    return {
      calendarName: 'Indian Saka & Lunar',
      shortLabel: `${yearStr} · ${INDIAN_SOLAR_MONTHS[monthIdx]}`,
      fullLabel: `${yearStr} (VS ${vikramSamvat}) · ${INDIAN_SOLAR_MONTHS[monthIdx]} · ${paksha} Tithi ${tithi <= 15 ? tithi : tithi - 15}`,
      festival,
    };
  }

  if (calendarType === 'chinese') {
    // Chinese Zodiac year shifts around late Jan / early Feb (approx Feb 4 Lichun)
    const effYear = date.month === 1 || (date.month === 2 && date.day < 4) ? date.year - 1 : date.year;
    const zodiacIdx = ((effYear - 4) % 12 + 12) % 12;
    const elemIdx = Math.floor((((effYear - 4) % 10 + 10) % 10) / 2);
    const lunarDay = Math.floor(moonPhase * 29.53) + 1;
    let festival: string | undefined;
    if ((date.month === 1 && date.day >= 21) || (date.month === 2 && date.day <= 20)) {
      if (moonPhase < 0.04 || moonPhase > 0.96) festival = 'Lunar New Year Window';
    } else if (date.month === 9 || date.month === 10) {
      if (Math.abs(moonPhase - 0.5) < 0.03) festival = 'Mid-Autumn Full Moon';
    }
    const label = `${CHINESE_ELEMENTS[elemIdx]} ${CHINESE_ZODIAC[zodiacIdx]}`;
    return {
      calendarName: 'Chinese Lunisolar',
      shortLabel: `${label} · Lunar Day ${lunarDay}`,
      fullLabel: `Year of the ${label} · Lunar Day ${lunarDay}`,
      festival,
    };
  }

  if (calendarType === 'japanese') {
    const era = getJapaneseEra(date.year, date.month, date.day);
    let festival: string | undefined;
    if (date.month === 9 && Math.abs(moonPhase - 0.5) < 0.03) festival = 'Tsukimi (Harvest Moon)';
    return {
      calendarName: 'Japanese Era',
      shortLabel: era,
      fullLabel: `${era} · ${date.year} AD`,
      festival,
    };
  }

  if (calendarType === 'islamic') {
    const hijri = jdnToIslamic(jdn);
    if (!hijri) {
      return {
        calendarName: 'Islamic (Hijri)',
        shortLabel: 'Pre-Hijri Era',
        fullLabel: 'Before Hijri Epoch (Jul 16, 622 AD)',
      };
    }
    const mName = ISLAMIC_MONTHS[hijri.month - 1];
    let festival: string | undefined;
    if (hijri.month === 9 && hijri.day === 1) festival = 'Start of Ramadan';
    else if (hijri.month === 10 && hijri.day === 1) festival = 'Eid al-Fitr';
    else if (hijri.month === 12 && hijri.day === 10) festival = 'Eid al-Adha';
    return {
      calendarName: 'Islamic (Hijri)',
      shortLabel: `${hijri.day} ${mName} ${hijri.year} AH`,
      fullLabel: `${hijri.day} ${mName} ${hijri.year} AH (Tabular)`,
      festival,
    };
  }

  if (calendarType === 'hebrew') {
    // Hebrew year increments around Rosh Hashanah (mid-Sept)
    const afterTishrei = date.month > 9 || (date.month === 9 && date.day >= 20);
    const hebrewYear = afterTishrei ? date.year + 3761 : date.year + 3760;
    const monthIdx = ((date.month - 4) % 12 + 12) % 12;
    const lunarDay = Math.floor(moonPhase * 29.53) + 1;
    return {
      calendarName: 'Hebrew Calendar',
      shortLabel: `${lunarDay} ${HEBREW_MONTHS[monthIdx]} ${hebrewYear} AM`,
      fullLabel: `~${lunarDay} ${HEBREW_MONTHS[monthIdx]} ${hebrewYear} AM`,
    };
  }

  if (calendarType === 'thai') {
    const beYear = date.year + 543;
    return {
      calendarName: 'Thai Buddhist Era',
      shortLabel: `BE ${beYear} (พ.ศ.)`,
      fullLabel: `Buddhist Era ${beYear} (พ.ศ. ${beYear})`,
    };
  }

  return null;
}
