import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import {
  AlmanacSystem,
  DailyAlmanacReport,
  MajorTransitInfo,
  UpcomingAlmanacEvent,
} from './almanac';
import { AlmanacStrings } from '../data/almanacLocales';
import {
  getLocalizedGraha,
  getLocalizedKarana,
  getLocalizedLahiri,
  getLocalizedNakshatra,
  getLocalizedPada,
  getLocalizedPaksha,
  getLocalizedRashi,
  getLocalizedRetrograde,
  getLocalizedSolarTerm,
  getLocalizedTithi,
  getLocalizedTransitTitle,
  getLocalizedTransitsHeader,
  getLocalizedYoga,
} from '../data/panchangTerms';

function esc(val: string | number | undefined | null): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const BASE_PDF_CSS = `
  @page { margin: 14mm; size: A4 portrait; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Georgia, serif;
    color: #0F172A;
    background: #FFFFFF;
    font-size: 11px;
    line-height: 1.45;
  }
  .header {
    border-bottom: 2px solid #B88933;
    padding-bottom: 10px;
    margin-bottom: 14px;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 12px;
  }
  .brand {
    font-size: 9px;
    letter-spacing: 2px;
    text-transform: uppercase;
    color: #9A6B1E;
    font-weight: 700;
  }
  h1 {
    margin: 3px 0 2px;
    font-family: Georgia, "Times New Roman", serif;
    font-size: 19px;
    color: #0B132B;
  }
  .sub {
    color: #475569;
    font-size: 10.5px;
  }
  .meta-right {
    text-align: right;
    font-size: 10px;
    color: #475569;
  }
  .banner {
    background: #FFFBF0;
    border: 1px solid #DFC281;
    border-radius: 8px;
    padding: 8px 10px;
    margin-bottom: 12px;
    font-size: 10.5px;
    color: #784D0C;
    font-weight: 600;
  }
  .banner-alert {
    background: #FFF1F2;
    border-color: #FDA4AF;
    color: #9F1239;
  }
  h2 {
    margin: 14px 0 6px;
    font-size: 10.5px;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    color: #7C5819;
    border-bottom: 1px solid #E2E8F0;
    padding-bottom: 3px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin-bottom: 10px;
  }
  .grid-2 {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
    margin-bottom: 10px;
  }
  .card {
    border: 1px solid #E2E8F0;
    border-top: 2px solid #D4AF63;
    border-radius: 6px;
    padding: 7px 9px;
    background: #FAFAFC;
  }
  .card-label {
    font-size: 8.5px;
    letter-spacing: 0.7px;
    text-transform: uppercase;
    color: #64748B;
    font-weight: 700;
  }
  .card-val {
    font-size: 12.5px;
    font-weight: 700;
    color: #0F172A;
    margin-top: 2px;
  }
  .card-sub {
    font-size: 9.5px;
    color: #475569;
    margin-top: 1px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 4px;
    margin-bottom: 10px;
    font-size: 10px;
  }
  th {
    background: #F1F5F9;
    color: #334155;
    text-align: left;
    padding: 5px 7px;
    border-bottom: 1px solid #CBD5E1;
    font-size: 9px;
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }
  td {
    padding: 5px 7px;
    border-bottom: 1px solid #E2E8F0;
    vertical-align: top;
  }
  .num { font-variant-numeric: tabular-nums; }
  .retro { color: #C2410C; font-weight: 700; }
  .good { color: #047857; font-weight: 700; }
  .caution { color: #B91C1C; font-weight: 700; }
  .kundli-wrap {
    display: flex;
    gap: 14px;
    align-items: center;
    margin: 8px 0 12px;
  }
  .footer {
    margin-top: 14px;
    padding-top: 6px;
    border-top: 1px solid #E2E8F0;
    font-size: 9px;
    color: #64748B;
    display: flex;
    justify-content: space-between;
  }
`;

const SOUTH_CELLS: Array<[number, number, string]> = [
  [1, 0, 'Aries'], [2, 0, 'Taurus'], [3, 0, 'Gemini'],
  [3, 1, 'Cancer'], [3, 2, 'Leo'], [3, 3, 'Virgo'],
  [2, 3, 'Libra'], [1, 3, 'Scorpio'], [0, 3, 'Sagit'],
  [0, 2, 'Capri'], [0, 1, 'Aquar'], [0, 0, 'Pisces'],
];

const SHORT_GRAHA: Record<string, string> = {
  sun: 'Sun', moon: 'Moon', mercury: 'Merc', venus: 'Ven',
  mars: 'Mars', jupiter: 'Jup', saturn: 'Sat', rahu: 'Rahu', ketu: 'Ketu',
};

function buildSouthKundliSvg(report: DailyAlmanacReport, langCode: string): string {
  const byRashi: string[][] = Array.from({ length: 12 }, () => []);
  for (const b of report.ephemeris) {
    const enTag = SHORT_GRAHA[b.id] || b.name.slice(0, 4);
    const tag = langCode !== 'en' ? getLocalizedGraha(langCode, b.id, enTag) : enTag;
    const retro = b.retrograde && b.id !== 'rahu' && b.id !== 'ketu' ? '*' : '';
    byRashi[b.siderealSignIdx % 12].push(`${tag}${retro}`);
  }

  let cellsSvg = '';
  for (let rIdx = 0; rIdx < 12; rIdx++) {
    const [col, row, enSign] = SOUTH_CELLS[rIdx];
    const x = col * 60;
    const y = row * 60;
    const isMoon = rIdx === report.moonRashiIdx;
    const signName =
      langCode !== 'en'
        ? getLocalizedRashi(langCode, rIdx, enSign).replace(/\s*[♈-♓]/g, '')
        : enSign;
    if (isMoon) {
      cellsSvg += `<rect x="${x + 2}" y="${y + 2}" width="56" height="56" fill="#FEF3C7" stroke="#B88933" stroke-width="1.2"/>`;
    }
    cellsSvg += `<text x="${x + 5}" y="${y + 12}" fill="${isMoon ? '#9A6B1E' : '#64748B'}" font-size="7.5" font-weight="${isMoon ? '700' : '400'}">${esc(isMoon ? `${signName} ☽` : signName)}</text>`;
    const items = byRashi[rIdx];
    const lines =
      items.length <= 2
        ? [items.join(' ')]
        : items.length <= 4
          ? [items.slice(0, 2).join(' '), items.slice(2).join(' ')]
          : [items.slice(0, 2).join(' '), items.slice(2, 4).join(' '), items.slice(4).join(' ')];
    lines.forEach((ln, li) => {
      if (!ln) return;
      const ly = y + 34 + (li - (lines.length - 1) / 2) * 11;
      cellsSvg += `<text x="${x + 30}" y="${ly}" fill="#0F172A" font-size="8.2" font-weight="700" text-anchor="middle">${esc(ln)}</text>`;
    });
  }

  return `
    <svg width="210" height="210" viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="1" width="238" height="238" rx="6" fill="#FFFFFF" stroke="#B88933" stroke-width="1.8"/>
      <line x1="60" y1="1" x2="60" y2="239" stroke="#CBD5E1" stroke-width="1"/>
      <line x1="180" y1="1" x2="180" y2="239" stroke="#CBD5E1" stroke-width="1"/>
      <line x1="1" y1="60" x2="239" y2="60" stroke="#CBD5E1" stroke-width="1"/>
      <line x1="1" y1="180" x2="239" y2="180" stroke="#CBD5E1" stroke-width="1"/>
      <line x1="120" y1="1" x2="120" y2="60" stroke="#CBD5E1" stroke-width="1"/>
      <line x1="120" y1="180" x2="120" y2="239" stroke="#CBD5E1" stroke-width="1"/>
      <line x1="1" y1="120" x2="60" y2="120" stroke="#CBD5E1" stroke-width="1"/>
      <line x1="180" y1="120" x2="239" y2="120" stroke="#CBD5E1" stroke-width="1"/>
      <rect x="61" y="61" width="118" height="118" fill="#FFFDF7"/>
      <text x="120" y="112" fill="#9A6B1E" font-size="10" font-weight="700" text-anchor="middle">CHANDRA KUNDLI</text>
      <text x="120" y="126" fill="#64748B" font-size="8.5" text-anchor="middle">${esc(`Lahiri ${report.ayanamsaDegMin}`)}</text>
      <text x="120" y="140" fill="#64748B" font-size="7.5" text-anchor="middle">Shaded = Moon Sign</text>
      ${cellsSvg}
    </svg>
  `;
}

async function deliverPdfHtml(
  html: string,
  dialogTitle: string,
  onShowToast?: (msg: string) => void
): Promise<boolean> {
  if (Platform.OS === 'web') {
    try {
      const win = typeof window !== 'undefined' ? window.open('', '_blank', 'width=860,height=960') : null;
      if (win) {
        win.document.open();
        win.document.write(html);
        win.document.close();
        setTimeout(() => {
          win.focus();
          win.print();
        }, 250);
        onShowToast?.('📄 Opened Print / Save as PDF window');
        return true;
      }
      onShowToast?.('Please allow pop-ups to save PDF');
      return false;
    } catch {
      onShowToast?.('Could not open PDF preview');
      return false;
    }
  }

  try {
    const { uri } = await Print.printToFileAsync({ html });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
        dialogTitle,
      });
      return true;
    }
    onShowToast?.('PDF generated on device');
    return true;
  } catch {
    onShowToast?.('Could not export PDF');
    return false;
  }
}

export interface BirthPdfParams {
  dateLabel: string;
  countryLabel: string;
  era: string;
  culturalLabel?: string;
  moonPhaseLabel: string;
  tzLabel: string;
  langCode: string;
  strings: AlmanacStrings;
  almanac: DailyAlmanacReport;
  personalPeyarchi: Array<{
    symbol: string;
    title: string;
    fromLabel: string;
    toLabel: string;
    dateStr: string;
    impact: { house: number; phaseLabel: string; tone: 'good' | 'moderate' | 'caution' };
  }>;
  onShowToast?: (msg: string) => void;
}

export function buildBirthHoroscopeHtml(p: BirthPdfParams): string {
  const { almanac, langCode, strings } = p;
  const padaWord = getLocalizedPada(langCode);
  const retroWord = getLocalizedRetrograde(langCode);
  const moonRashi = getLocalizedRashi(langCode, almanac.moonRashiIdx, almanac.moonRashi.split(' ')[0]);
  const sunRashi = getLocalizedRashi(langCode, almanac.siderealSunSignIdx, almanac.sunRashi.split(' ')[0]);
  const nakName = getLocalizedNakshatra(langCode, almanac.nakshatraIdx, almanac.nakshatraName);
  const tithiName = getLocalizedTithi(langCode, almanac.tithiIdx, almanac.tithiName);
  const paksha = getLocalizedPaksha(langCode, almanac.tithiIdx < 15);
  const kundliSvg = buildSouthKundliSvg(almanac, langCode);

  const planetRows = almanac.ephemeris
    .map((b) => {
      const gName = langCode !== 'en' ? `${getLocalizedGraha(langCode, b.id, b.vedicName)} (${b.name})` : `${b.vedicName} (${b.name})`;
      const rName = getLocalizedRashi(langCode, b.siderealSignIdx, b.vedicSign.split(' ')[0]);
      const nName = getLocalizedNakshatra(langCode, b.nakshatraIdx, b.nakshatra);
      const status = b.retrograde ? `<span class="retro">℞ ${esc(retroWord)}</span>` : 'Direct';
      return `<tr>
        <td><strong>${esc(b.symbol)} ${esc(gName)}</strong></td>
        <td>${esc(rName)}</td>
        <td class="num">${esc(b.degMinSidereal)}</td>
        <td>${esc(nName)} · ${esc(padaWord)} ${b.pada}</td>
        <td>${status}</td>
      </tr>`;
    })
    .join('');

  const peyarchiRows = p.personalPeyarchi
    .map((tr) => {
      const cls = tr.impact.tone === 'good' ? 'good' : tr.impact.tone === 'caution' ? 'caution' : '';
      return `<tr>
        <td><strong>${esc(tr.symbol)} ${esc(tr.title)}</strong></td>
        <td>${esc(tr.fromLabel)} → ${esc(tr.toLabel)}</td>
        <td class="num">${esc(tr.dateStr)}</td>
        <td class="num">House ${tr.impact.house}</td>
        <td class="${cls}">${esc(tr.impact.phaseLabel)}</td>
      </tr>`;
    })
    .join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Millennia Birth Horoscope</title><style>${BASE_PDF_CSS}</style></head><body>
    <div class="header">
      <div>
        <div class="brand">Millennia · Birth Sky &amp; Horoscope</div>
        <h1>${esc(p.dateLabel)}</h1>
        <div class="sub">${esc(p.countryLabel)} · ${esc(p.era)}${p.culturalLabel ? ` · ${esc(p.culturalLabel)}` : ''}</div>
      </div>
      <div class="meta-right">
        <div><strong>Ayanamsa:</strong> ${esc(getLocalizedLahiri(langCode))} ${esc(almanac.ayanamsaDegMin)}</div>
        <div><strong>Moon:</strong> ${esc(p.moonPhaseLabel)}</div>
      </div>
    </div>

    <div class="kundli-wrap">
      ${kundliSvg}
      <div style="flex:1">
        <div class="grid-2">
          <div class="card">
            <div class="card-label">${esc(strings.chandraRashi)}</div>
            <div class="card-val">${esc(moonRashi)}</div>
            <div class="card-sub">${esc(almanac.moonRashi)}</div>
          </div>
          <div class="card">
            <div class="card-label">${esc(strings.nakshatra)}</div>
            <div class="card-val">${esc(nakName)} · ${esc(padaWord)} ${almanac.nakshatraPada}</div>
            <div class="card-sub">${esc(strings.endsAt)} ${esc(almanac.nakshatraEndStr)} ${esc(p.tzLabel)}</div>
          </div>
          <div class="card">
            <div class="card-label">${esc(strings.suryaRashi)}</div>
            <div class="card-val">${esc(sunRashi)}</div>
            <div class="card-sub">${esc(almanac.sunRashi)}</div>
          </div>
          <div class="card">
            <div class="card-label">${esc(strings.tithi)} (${esc(paksha)})</div>
            <div class="card-val">${esc(tithiName)}</div>
            <div class="card-sub">${esc(strings.endsAt)} ${esc(almanac.tithiEndStr)} ${esc(p.tzLabel)}</div>
          </div>
        </div>
      </div>
    </div>

    <h2>Navagraha Planetary Positions (Sidereal · ${esc(getLocalizedLahiri(langCode))})</h2>
    <table>
      <thead><tr><th>Planet</th><th>Rashi</th><th>Degree</th><th>Nakshatra &amp; Pada</th><th>Motion</th></tr></thead>
      <tbody>${planetRows}</tbody>
    </table>

    ${
      peyarchiRows
        ? `<h2>${esc(getLocalizedTransitsHeader(langCode, 'sidereal'))} (${esc(moonRashi)})</h2>
    <table>
      <thead><tr><th>Transit</th><th>Sign Shift</th><th>Date</th><th>House</th><th>Phase</th></tr></thead>
      <tbody>${peyarchiRows}</tbody>
    </table>`
        : ''
    }

    <div class="footer">
      <span>Millennia Astrolabe &amp; Almanac · 100% Offline Astronomical Calculation</span>
      <span>* Retrograde</span>
    </div>
  </body></html>`;
}

export async function exportBirthHoroscopePdf(params: BirthPdfParams): Promise<boolean> {
  const html = buildBirthHoroscopeHtml(params);
  return deliverPdfHtml(html, 'Export Millennia Birth Horoscope PDF', params.onShowToast);
}

export interface AlmanacPdfParams {
  tab: 'almanac' | 'ephemeris' | 'upcoming';
  headerTitle: string;
  dateHeader: string;
  locationHeader: string;
  activeSys: Exclude<AlmanacSystem, 'auto'>;
  zodiacMode: 'sidereal' | 'tropical';
  langCode: string;
  strings: AlmanacStrings;
  report: DailyAlmanacReport;
  regionalSolarMonth: string | null;
  upcomingScope: '45d' | 'year';
  auspiciousOnly: boolean;
  year: number;
  upcomingDays: UpcomingAlmanacEvent[];
  majorTransits: MajorTransitInfo[];
  onShowToast?: (msg: string) => void;
}

export function buildAlmanacHtml(p: AlmanacPdfParams): string {
  const { report, langCode, strings, activeSys, tab } = p;
  const padaWord = getLocalizedPada(langCode);
  const retroWord = getLocalizedRetrograde(langCode);
  const RASHI_EN_SHORT = [
    'Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya',
    'Tula', 'Vrishchika', 'Dhanu', 'Makara', 'Kumbha', 'Meena',
  ];

  let bodyHtml = '';

  if (tab === 'upcoming') {
    const scopeTitle =
      p.upcomingScope === 'year'
        ? `Full Year ${p.year} Calendar${p.auspiciousOnly ? ' (Auspicious Only)' : ''}`
        : `Next 45 Days${p.auspiciousOnly ? ' (Auspicious Only)' : ''}`;

    const transitHtml =
      p.majorTransits.length > 0
        ? `<h2>${esc(getLocalizedTransitsHeader(langCode, p.majorTransits[0].mode))}</h2>
          <table>
            <thead><tr><th>Transit</th><th>Sign Shift</th><th>Date</th><th>In</th></tr></thead>
            <tbody>${p.majorTransits
              .map((tr) => {
                const fromS = getLocalizedRashi(langCode, tr.fromSignIdx, RASHI_EN_SHORT[tr.fromSignIdx]);
                const toS = getLocalizedRashi(langCode, tr.toSignIdx, RASHI_EN_SHORT[tr.toSignIdx]);
                const title = getLocalizedTransitTitle(langCode, tr.id, tr.mode);
                return `<tr>
                  <td><strong>${esc(tr.symbol)} ${esc(title)}</strong></td>
                  <td>${esc(fromS)} → ${esc(toS)}</td>
                  <td class="num">${esc(tr.dateStr)}</td>
                  <td class="num">+${tr.deltaDays}d</td>
                </tr>`;
              })
              .join('')}</tbody>
          </table>`
        : '';

    const dayRows = p.upcomingDays
      .map(
        (ev) => `<tr>
          <td class="num"><strong>${esc(ev.dateStr)}</strong></td>
          <td>${esc(ev.badge)}</td>
          <td><strong>${esc(ev.title)}</strong></td>
          <td class="num">${ev.deltaDays >= 0 ? `+${ev.deltaDays}d` : `${ev.deltaDays}d`}</td>
        </tr>`
      )
      .join('');

    bodyHtml = `
      ${transitHtml}
      <h2>${esc(scopeTitle)} · ${esc(p.locationHeader)}</h2>
      <table>
        <thead><tr><th>Date</th><th>Category</th><th>Sacred / Sky Day</th><th>In</th></tr></thead>
        <tbody>${dayRows || '<tr><td colspan="4">No matching days in this window.</td></tr>'}</tbody>
      </table>
    `;
  } else {
    const grahanHtml = report.grahanInfo
      ? `<div class="banner banner-alert">🌘 ${esc(strings.grahanAlert)} · ${esc(report.grahanInfo.title)} · Peak ${esc(report.grahanInfo.peakTimeStr)} · Sutak (${report.grahanInfo.sutakHours}h): ${esc(report.grahanInfo.sutakStartStr)}</div>`
      : '';
    const festivalHtml = report.festivalHighlight
      ? `<div class="banner">✦ ${esc(report.festivalHighlight)}${p.regionalSolarMonth ? ` · ${esc(strings.solarMonthLabel)}: ${esc(p.regionalSolarMonth)}` : ''}</div>`
      : p.regionalSolarMonth
        ? `<div class="banner">${esc(strings.solarMonthLabel)}: ${esc(p.regionalSolarMonth)}</div>`
        : '';

    let summaryGrid = '';
    if (activeSys === 'indian') {
      summaryGrid = `
        <h2>${esc(strings.vedicPanchangSection)} · ${esc(report.ayanamsaDegMin)} (${esc(getLocalizedLahiri(langCode))})</h2>
        <div class="grid">
          <div class="card"><div class="card-label">${esc(strings.tithi)} (${esc(getLocalizedPaksha(langCode, report.tithiIdx < 15))})</div><div class="card-val">${esc(getLocalizedTithi(langCode, report.tithiIdx, report.tithiName))}</div><div class="card-sub">${esc(strings.endsAt)} ${esc(report.tithiEndStr)}</div></div>
          <div class="card"><div class="card-label">${esc(strings.nakshatra)}</div><div class="card-val">${esc(getLocalizedNakshatra(langCode, report.nakshatraIdx, report.nakshatraName))} · ${esc(padaWord)} ${report.nakshatraPada}</div><div class="card-sub">${esc(strings.endsAt)} ${esc(report.nakshatraEndStr)}</div></div>
          <div class="card"><div class="card-label">${esc(strings.yoga)}</div><div class="card-val">${esc(getLocalizedYoga(langCode, report.yogaIdx, report.yogaName))}</div><div class="card-sub">${esc(strings.endsAt)} ${esc(report.yogaEndStr)}</div></div>
          <div class="card"><div class="card-label">${esc(strings.karana)}</div><div class="card-val">${esc(getLocalizedKarana(langCode, report.karanaName))}</div><div class="card-sub">${esc(strings.moonAgeLabel)}: ${esc(report.moonAgeDays)}</div></div>
          <div class="card"><div class="card-label">${esc(strings.chandraRashi)}</div><div class="card-val">${esc(getLocalizedRashi(langCode, report.moonRashiIdx, report.moonRashi.split(' ')[0]))}</div><div class="card-sub">${esc(report.moonRashi)}</div></div>
          <div class="card"><div class="card-label">${esc(strings.suryaRashi)}</div><div class="card-val">${esc(getLocalizedRashi(langCode, report.siderealSunSignIdx, report.sunRashi.split(' ')[0]))}</div><div class="card-sub">${esc(report.sunRashi)}</div></div>
        </div>
        <h2>${esc(strings.sunMuhurtaSection)} · ${esc(report.locationLabel)}</h2>
        <table>
          <tbody>
            <tr><td>${esc(strings.sunriseSunset)}</td><td class="num"><strong>${esc(report.sunriseStr)} · ${esc(report.sunsetStr)}</strong></td><td>${esc(strings.moonriseMoonset)}</td><td class="num"><strong>${esc(report.moonriseStr)} · ${esc(report.moonsetStr)}</strong></td></tr>
            <tr><td class="good">${esc(strings.brahmaMuhurat)}</td><td class="num good">${esc(report.brahmaMuhuratStr)}</td><td class="good">${esc(strings.abhijit)}</td><td class="num good">${esc(report.abhijitStr)}</td></tr>
            <tr><td class="caution">${esc(strings.rahuKaal)}</td><td class="num caution">${esc(report.rahuKaalStr)}</td><td>${esc(strings.yamaganda)} / ${esc(strings.gulikaKaal)}</td><td class="num">${esc(report.yamagandaStr)} · ${esc(report.gulikaKaalStr)}</td></tr>
          </tbody>
        </table>
      `;
    } else if (activeSys === 'chinese' || activeSys === 'japanese') {
      summaryGrid = `
        <h2>${esc(strings.eastAsianSection)}</h2>
        <div class="grid-2">
          <div class="card"><div class="card-label">${esc(strings.solarTerm)}</div><div class="card-val">${esc(getLocalizedSolarTerm(langCode, report.solarTermIdx, report.solarTerm24.split(' ')[0]))}</div><div class="card-sub">${esc(report.solarTerm24)}</div></div>
          <div class="card"><div class="card-label">${esc(strings.lunarCycle)}</div><div class="card-val">${esc(report.moonAgeDays)}</div><div class="card-sub">${esc(report.sunriseStr)} · ${esc(report.sunsetStr)}</div></div>
        </div>
      `;
    } else if (activeSys === 'islamic') {
      summaryGrid = `
        <h2>${esc(strings.islamicSection)}</h2>
        <div class="grid">
          <div class="card"><div class="card-label">${esc(strings.hilalStatus)}</div><div class="card-val">${esc(report.hilalStatus)}</div><div class="card-sub">${esc(strings.moonAgeLabel)}: ${esc(report.moonAgeDays)}</div></div>
          <div class="card"><div class="card-label">${esc(strings.sunriseShuruq)}</div><div class="card-val num">${esc(report.sunriseStr)}</div><div class="card-sub">${esc(report.locationLabel)}</div></div>
          <div class="card"><div class="card-label">${esc(strings.sunsetMaghrib)}</div><div class="card-val num">${esc(report.sunsetStr)}</div><div class="card-sub">${esc(report.dayLengthStr)}</div></div>
        </div>
      `;
    } else {
      summaryGrid = `
        <h2>${esc(strings.westernSection)} · ${esc(report.locationLabel)}</h2>
        <div class="grid">
          <div class="card"><div class="card-label">${esc(strings.sunSign)}</div><div class="card-val">${esc(getLocalizedRashi(langCode, report.ephemeris[0].tropicalSignIdx, report.ephemeris[0].tropicalSign))}</div><div class="card-sub num">${esc(report.ephemeris[0].degMinTropical)}</div></div>
          <div class="card"><div class="card-label">${esc(strings.moonSign)}</div><div class="card-val">${esc(getLocalizedRashi(langCode, report.ephemeris[1].tropicalSignIdx, report.ephemeris[1].tropicalSign))}</div><div class="card-sub num">${esc(report.ephemeris[1].degMinTropical)} · ${esc(report.moonAgeDays)}</div></div>
          <div class="card"><div class="card-label">${esc(strings.sunriseSunset)}</div><div class="card-val num">${esc(report.sunriseStr)} · ${esc(report.sunsetStr)}</div><div class="card-sub num">${esc(report.dayLengthStr)}</div></div>
        </div>
      `;
    }

    const isSidereal = p.zodiacMode === 'sidereal';
    const ephBodies = isSidereal
      ? report.ephemeris
      : [...report.ephemeris.filter((b) => b.id !== 'rahu' && b.id !== 'ketu'), ...(report.outerPlanets || [])];

    const ephRows = ephBodies
      .map((b) => {
        const name = isSidereal
          ? `${getLocalizedGraha(langCode, b.id, b.vedicName)} (${b.name})`
          : b.name;
        const sign = isSidereal
          ? getLocalizedRashi(langCode, b.siderealSignIdx, b.vedicSign.split(' ')[0])
          : getLocalizedRashi(langCode, b.tropicalSignIdx, b.tropicalSign);
        const deg = isSidereal ? b.degMinSidereal : b.degMinTropical;
        const nak = isSidereal
          ? `${getLocalizedNakshatra(langCode, b.nakshatraIdx, b.nakshatra)} · ${padaWord} ${b.pada}`
          : '—';
        const status = b.retrograde ? `<span class="retro">℞ ${esc(retroWord)}</span>` : 'Direct';
        return `<tr>
          <td><strong>${esc(b.symbol)} ${esc(name)}</strong></td>
          <td>${esc(sign)}</td>
          <td class="num">${esc(deg)}</td>
          <td>${esc(nak)}</td>
          <td>${status}</td>
        </tr>`;
      })
      .join('');

    bodyHtml = `
      ${grahanHtml}
      ${festivalHtml}
      ${summaryGrid}
      <h2>${esc(strings.ephemerisTab)} (${isSidereal ? `${esc(strings.siderealLahiri)} ${esc(report.ayanamsaDegMin)}` : esc(strings.tropicalWestern)})</h2>
      <table>
        <thead><tr><th>Planet</th><th>Sign</th><th>Degree</th><th>Nakshatra</th><th>Motion</th></tr></thead>
        <tbody>${ephRows}</tbody>
      </table>
    `;
  }

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Millennia Almanac PDF</title><style>${BASE_PDF_CSS}</style></head><body>
    <div class="header">
      <div>
        <div class="brand">Millennia · Celestial Almanac</div>
        <h1>${esc(p.headerTitle)}</h1>
        <div class="sub">${esc(p.dateHeader)} · ${esc(p.locationHeader)}</div>
      </div>
      <div class="meta-right">
        <div>${esc(report.culturalSummary || '')}</div>
        <div>${esc(strings.sunriseBasisNote)}</div>
      </div>
    </div>
    ${bodyHtml}
    <div class="footer">
      <span>Millennia Astrolabe &amp; Almanac · 100% Offline Astronomical Calculation</span>
      <span>${esc(p.locationHeader)}</span>
    </div>
  </body></html>`;
}

export async function exportAlmanacPdf(params: AlmanacPdfParams): Promise<boolean> {
  const html = buildAlmanacHtml(params);
  return deliverPdfHtml(html, 'Export Millennia Almanac PDF', params.onShowToast);
}
