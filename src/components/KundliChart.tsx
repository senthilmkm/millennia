import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { COLORS, MONO_FONT } from '../theme';
import { EphemerisBody } from '../engine/almanac';
import { ALL_LANGUAGES } from '../data/almanacLocales';
import { getLocalizedGraha, getLocalizedRashi } from '../data/panchangTerms';

// Plain, immediately readable planet names (no cryptic 2-letter abbreviations or wide ℞ collisions)
const READABLE_GRAHA: Record<string, string> = {
  sun: 'Sun',
  moon: 'Moon',
  mercury: 'Merc',
  venus: 'Ven',
  mars: 'Mars',
  jupiter: 'Jup',
  saturn: 'Sat',
  rahu: 'Rahu',
  ketu: 'Ketu',
};

// South Indian fixed Rashi cell positions [col, row, 3-letter sign] (0 = Aries .. 11 = Pisces)
const SOUTH_CELLS: Array<[number, number, string]> = [
  [1, 0, 'Aries'], [2, 0, 'Taurus'], [3, 0, 'Gemini'],
  [3, 1, 'Cancer'], [3, 2, 'Leo'], [3, 3, 'Virgo'],
  [2, 3, 'Libra'], [1, 3, 'Scorp'], [0, 3, 'Sagit'],
  [0, 2, 'Capri'], [0, 1, 'Aquar'], [0, 0, 'Pisces'],
];

// North Indian 12 House label centers in 280x280 viewBox (House 1 = Top Diamond .. counter-clockwise)
const NORTH_HOUSES: Array<[number, number, number, number]> = [
  // [planetX, planetY, signNumX, signNumY]
  [140, 68, 140, 124],  // H1 Top Diamond
  [70, 28, 70, 58],     // H2 Top-Left
  [26, 70, 56, 72],     // H3 Upper-Left
  [70, 140, 122, 142],  // H4 Left Diamond
  [26, 210, 56, 212],   // H5 Lower-Left
  [70, 252, 70, 224],   // H6 Bottom-Left
  [140, 212, 140, 160], // H7 Bottom Diamond
  [210, 252, 210, 224], // H8 Bottom-Right
  [254, 210, 224, 212], // H9 Lower-Right
  [210, 140, 158, 142], // H10 Right Diamond
  [254, 70, 224, 72],   // H11 Upper-Right
  [210, 28, 210, 58],   // H12 Top-Right
];

export const KundliChart = React.memo(
  ({
    ephemeris,
    moonRashiIdx,
    ayanamsaDegMin,
    langCode = 'en',
  }: {
    ephemeris: EphemerisBody[];
    moonRashiIdx: number;
    ayanamsaDegMin: string;
    langCode?: string;
  }) => {
    const [chartStyle, setChartStyle] = useState<'south' | 'north'>('south');
    const isNonLatin = Boolean(ALL_LANGUAGES[langCode]?.isNonLatin);

    // Group 9 Navagrahas by sidereal Rashi index (0..11)
    const byRashi = useMemo(() => {
      const map: string[][] = Array.from({ length: 12 }, () => []);
      for (const b of ephemeris) {
        const enTag = READABLE_GRAHA[b.id] || b.name.slice(0, 4);
        const tag = langCode !== 'en' ? getLocalizedGraha(langCode, b.id, enTag) : enTag;
        const retro = b.retrograde && b.id !== 'rahu' && b.id !== 'ketu' ? '*' : '';
        map[b.siderealSignIdx % 12].push(`${tag}${retro}`);
      }
      return map;
    }, [ephemeris, langCode]);

    const formatSouthLines = (items: string[]): string[] => {
      if (items.length <= 1) return items;
      if (items.length === 2) return [items.join(' · ')];
      if (items.length <= 4) return [items.slice(0, 2).join(' '), items.slice(2).join(' ')];
      return [items.slice(0, 2).join(' '), items.slice(2, 4).join(' '), items.slice(4).join(' ')];
    };

    const formatNorthLines = (items: string[]): string[] => {
      if (items.length <= 1) return items;
      if (items.length === 2) return [items.join(' ')];
      if (items.length <= 4) return [items.slice(0, 2).join(' '), items.slice(2).join(' ')];
      return [items.slice(0, 2).join(' '), items.slice(2, 4).join(' '), items.slice(4).join(' ')];
    };

    return (
      <View style={styles.wrap}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>✦ BIRTH CHART · CHANDRA KUNDLI</Text>
          <View style={styles.toggleRow}>
            <TouchableOpacity
              onPress={() => setChartStyle('south')}
              style={[styles.togglePill, chartStyle === 'south' && styles.toggleActive]}
            >
              <Text style={[styles.toggleText, chartStyle === 'south' && { color: COLORS.gold }]}>South</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setChartStyle('north')}
              style={[styles.togglePill, chartStyle === 'north' && styles.toggleActive]}
            >
              <Text style={[styles.toggleText, chartStyle === 'north' && { color: COLORS.gold }]}>North</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.svgCenter}>
          {chartStyle === 'south' ? (
            <Svg width={256} height={256} viewBox="0 0 280 280">
              <Rect x={2} y={2} width={276} height={276} rx={9} fill="#070C1A" stroke={COLORS.gold} strokeWidth={1.6} />
              {/* 4x4 outer grid lines (70px per cell) */}
              <Line x1={70} y1={2} x2={70} y2={278} stroke={COLORS.gold} strokeOpacity={0.42} strokeWidth={1} />
              <Line x1={210} y1={2} x2={210} y2={278} stroke={COLORS.gold} strokeOpacity={0.42} strokeWidth={1} />
              <Line x1={2} y1={70} x2={278} y2={70} stroke={COLORS.gold} strokeOpacity={0.42} strokeWidth={1} />
              <Line x1={2} y1={210} x2={278} y2={210} stroke={COLORS.gold} strokeOpacity={0.42} strokeWidth={1} />
              <Line x1={140} y1={2} x2={140} y2={70} stroke={COLORS.gold} strokeOpacity={0.42} strokeWidth={1} />
              <Line x1={140} y1={210} x2={140} y2={278} stroke={COLORS.gold} strokeOpacity={0.42} strokeWidth={1} />
              <Line x1={2} y1={140} x2={70} y2={140} stroke={COLORS.gold} strokeOpacity={0.42} strokeWidth={1} />
              <Line x1={210} y1={140} x2={278} y2={140} stroke={COLORS.gold} strokeOpacity={0.42} strokeWidth={1} />

              {/* Center Sanctuary Label */}
              <Rect x={72} y={72} width={136} height={136} fill="rgba(232,197,123,0.04)" />
              <SvgText x={140} y={130} fill={COLORS.gold} fontSize={11} fontWeight="700" fontFamily={MONO_FONT} textAnchor="middle">
                BIRTH RASHI
              </SvgText>
              <SvgText x={140} y={146} fill={COLORS.muted} fontSize={9} fontFamily={MONO_FONT} textAnchor="middle">
                {`Lahiri ${ayanamsaDegMin}`}
              </SvgText>
              <SvgText x={140} y={162} fill={COLORS.silver} fillOpacity={0.7} fontSize={8} fontFamily={MONO_FONT} textAnchor="middle">
                Gold box = Moon Sign
              </SvgText>

              {SOUTH_CELLS.map(([col, row, signLabel], rIdx) => {
                const x = col * 70;
                const y = row * 70;
                const isMoonSign = rIdx === moonRashiIdx;
                const displaySign =
                  langCode !== 'en'
                    ? getLocalizedRashi(langCode, rIdx, signLabel).replace(/\s*[♈-♓]/g, '')
                    : signLabel;
                const lines = isNonLatin && byRashi[rIdx].length >= 2
                  ? byRashi[rIdx].slice(0, 4)
                  : formatSouthLines(byRashi[rIdx]);
                const fontSize = isNonLatin
                  ? byRashi[rIdx].length >= 3
                    ? 7.2
                    : 8.4
                  : byRashi[rIdx].length >= 3
                    ? 9
                    : 10.5;
                const lineGap = isNonLatin && lines.length >= 3 ? 10.5 : 13;
                return (
                  <React.Fragment key={rIdx}>
                    {isMoonSign && (
                      <Rect
                        x={x + 3}
                        y={y + 3}
                        width={64}
                        height={64}
                        fill="rgba(232,197,123,0.12)"
                        stroke={COLORS.gold}
                        strokeOpacity={0.65}
                        strokeWidth={1}
                      />
                    )}
                    <SvgText
                      x={x + 6}
                      y={y + 14}
                      fill={isMoonSign ? COLORS.gold : COLORS.muted}
                      fontSize={isNonLatin ? 7.5 : 8.5}
                      fontWeight={isMoonSign ? '700' : '400'}
                    >
                      {isMoonSign ? `${displaySign} ☽` : displaySign}
                    </SvgText>
                    {lines.map((ln, li) => (
                      <SvgText
                        key={li}
                        x={x + 35}
                        y={y + 39 + (li - (lines.length - 1) / 2) * lineGap}
                        fill="#FFFFFF"
                        fontSize={fontSize}
                        fontWeight="700"
                        textAnchor="middle"
                      >
                        {ln}
                      </SvgText>
                    ))}
                  </React.Fragment>
                );
              })}
            </Svg>
          ) : (
            <Svg width={256} height={256} viewBox="0 0 280 280">
              <Rect x={2} y={2} width={276} height={276} rx={8} fill="#070C1A" stroke={COLORS.gold} strokeWidth={1.6} />
              {/* North Indian Diamond Diagonals & Inner Diamond */}
              <Line x1={2} y1={2} x2={278} y2={278} stroke={COLORS.gold} strokeOpacity={0.48} strokeWidth={1.1} />
              <Line x1={278} y1={2} x2={2} y2={278} stroke={COLORS.gold} strokeOpacity={0.48} strokeWidth={1.1} />
              <Polygon
                points="140,2 278,140 140,278 2,140"
                fill="rgba(232,197,123,0.035)"
                stroke={COLORS.gold}
                strokeOpacity={0.75}
                strokeWidth={1.2}
              />

              {NORTH_HOUSES.map(([px, py, sx, sy], hIdx) => {
                const rIdx = (moonRashiIdx + hIdx) % 12;
                const lines = isNonLatin && byRashi[rIdx].length >= 2
                  ? byRashi[rIdx].slice(0, 4)
                  : formatNorthLines(byRashi[rIdx]);
                const fontSize = isNonLatin
                  ? byRashi[rIdx].length >= 3
                    ? 6.8
                    : 7.8
                  : byRashi[rIdx].length >= 3
                    ? 8.5
                    : 9.5;
                const lineGap = isNonLatin && lines.length >= 3 ? 9.5 : 12;
                return (
                  <React.Fragment key={hIdx}>
                    <SvgText
                      x={sx}
                      y={sy}
                      fill={hIdx === 0 ? COLORS.gold : COLORS.muted}
                      fontSize={8.5}
                      fontWeight={hIdx === 0 ? '700' : '400'}
                      fontFamily={MONO_FONT}
                      textAnchor="middle"
                    >
                      {String(rIdx + 1)}
                    </SvgText>
                    {lines.map((ln, li) => (
                      <SvgText
                        key={li}
                        x={px}
                        y={py + (li - (lines.length - 1) / 2) * lineGap}
                        fill="#FFFFFF"
                        fontSize={fontSize}
                        fontWeight="700"
                        textAnchor="middle"
                      >
                        {ln}
                      </SvgText>
                    ))}
                  </React.Fragment>
                );
              })}
            </Svg>
          )}
        </View>
        <Text style={styles.legend}>
          {chartStyle === 'south'
            ? 'Each box is a zodiac sign showing which planets were there on your birth date (* = Retrograde)'
            : 'Top diamond = Moon Sign · Numbers 1–12 = Zodiac Signs (Aries–Pisces) · * = Retrograde'}
        </Text>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  wrap: {
    marginTop: 10,
    width: '100%',
    backgroundColor: 'rgba(5, 9, 20, 0.72)',
    borderColor: 'rgba(232, 197, 123, 0.3)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 9,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  title: {
    color: COLORS.gold,
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
    flexShrink: 1,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 4,
  },
  togglePill: {
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  toggleActive: {
    borderColor: COLORS.gold,
    backgroundColor: 'rgba(232, 197, 123, 0.16)',
  },
  toggleText: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: '600',
  },
  svgCenter: {
    alignItems: 'center',
  },
  legend: {
    color: COLORS.muted,
    fontSize: 9.5,
    textAlign: 'center',
    marginTop: 7,
    lineHeight: 13,
  },
});
