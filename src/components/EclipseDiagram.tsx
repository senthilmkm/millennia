import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, Path, Polygon, RadialGradient, Stop } from 'react-native-svg';
import { CelestialEvent, COLORS, CountryProfile, DEG2RAD, MONO_FONT } from '../theme';
import AstronomyEngine from '../engine/astronomy';

interface Props {
  event: CelestialEvent;
  country: CountryProfile;
  countdown: string | null;
}

// Simplified minimalist continent polygons [lon, lat] for orthographic globe projection
const CONTINENT_POLYS: Array<Array<[number, number]>> = [
  // North America
  [[-130, 55], [-100, 62], [-65, 50], [-78, 25], [-98, 18], [-115, 32]],
  // South America
  [[-80, 8], [-55, 5], [-36, -8], [-52, -34], [-68, -52], [-75, -18]],
  // Europe & Africa
  [[-10, 52], [28, 60], [42, 42], [35, 30], [50, 10], [34, -30], [18, -34], [-16, 14], [-8, 36]],
  // Asia & India
  [[42, 42], [85, 65], [142, 55], [135, 22], [104, 8], [78, 8], [62, 24]],
  // Australia
  [[114, -22], [148, -14], [152, -35], [132, -34], [116, -32]],
];

function projectOrtho(
  latDeg: number,
  lonDeg: number,
  centerLatDeg: number,
  centerLonDeg: number,
  cx: number,
  cy: number,
  r: number
): { x: number; y: number; visible: boolean } {
  const lat = latDeg * DEG2RAD;
  const lon = lonDeg * DEG2RAD;
  const lat0 = centerLatDeg * DEG2RAD;
  const lon0 = centerLonDeg * DEG2RAD;
  const dLon = lon - lon0;

  const cosC = Math.sin(lat0) * Math.sin(lat) + Math.cos(lat0) * Math.cos(lat) * Math.cos(dLon);
  const x = cx + r * Math.cos(lat) * Math.sin(dLon);
  const y = cy - r * (Math.cos(lat0) * Math.sin(lat) - Math.sin(lat0) * Math.cos(lat) * Math.cos(dLon));
  return { x, y, visible: cosC >= 0 };
}

/**
 * Glowing "Eclipse Shadow Globe" + Sun-Earth-Moon alignment diagram + live T-minus countdown.
 * Works identically on Web and iOS via react-native-svg.
 */
export const EclipseDiagram = React.memo(({ event, country, countdown }: Props) => {
  const isSolar = event.category === 'solar';
  const globePoint = useMemo(() => AstronomyEngine.computeEclipseGlobePoint(event), [event]);

  const gCx = 38;
  const gCy = 38;
  const gR = 33;

  // Project simplified continents onto the orthographic globe centered on eclipse peak longitude
  const continentPaths = useMemo(() => {
    return CONTINENT_POLYS.map((poly) => {
      const pts = poly.map(([lon, lat]) =>
        projectOrtho(lat, lon, globePoint.shadowLat * 0.45, globePoint.centerLon, gCx, gCy, gR)
      );
      const anyVisible = pts.some((p) => p.visible);
      if (!anyVisible) return null;
      return pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ' Z';
    }).filter(Boolean) as string[];
  }, [globePoint.centerLon, globePoint.shadowLat]);

  // Project Solar Eclipse shadow arc sweeping +/- 42 deg longitude across the visible hemisphere
  const shadowPathD = useMemo(() => {
    if (!isSolar) return null;
    const pts: string[] = [];
    for (let dLon = -44; dLon <= 44; dLon += 8) {
      const curveLat = Math.max(-78, Math.min(78, globePoint.shadowLat + Math.sin((dLon / 44) * Math.PI * 0.5) * 9));
      const p = projectOrtho(
        curveLat,
        globePoint.centerLon + dLon,
        globePoint.shadowLat * 0.45,
        globePoint.centerLon,
        gCx,
        gCy,
        gR
      );
      if (p.visible) {
        pts.push(`${pts.length === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
      }
    }
    return pts.length > 1 ? pts.join(' ') : null;
  }, [isSolar, globePoint.centerLon, globePoint.shadowLat]);

  const peakPt = useMemo(
    () =>
      projectOrtho(
        globePoint.shadowLat,
        globePoint.centerLon,
        globePoint.shadowLat * 0.45,
        globePoint.centerLon,
        gCx,
        gCy,
        gR
      ),
    [globePoint.centerLon, globePoint.shadowLat]
  );

  const countryPin = useMemo(() => {
    if (country.code === 'GLOBAL') return null;
    return projectOrtho(
      country.lat,
      country.lon,
      globePoint.shadowLat * 0.45,
      globePoint.centerLon,
      gCx,
      gCy,
      gR
    );
  }, [country, globePoint.centerLon, globePoint.shadowLat]);

  const latStr = `${Math.abs(Math.round(globePoint.shadowLat))}°${globePoint.shadowLat >= 0 ? 'N' : 'S'}`;
  const lonStr = `${Math.abs(Math.round(globePoint.centerLon))}°${globePoint.centerLon >= 0 ? 'E' : 'W'}`;

  return (
    <View style={styles.container}>
      {/* LEFT: GLOWING ECLIPSE SHADOW GLOBE */}
      <View style={styles.globeWrap}>
        <Svg width={76} height={76} viewBox="0 0 76 76">
          <Defs>
            <ClipPath id="globeClip">
              <Circle cx={gCx} cy={gCy} r={gR} />
            </ClipPath>
            <RadialGradient id="earthOcean" cx="38%" cy="32%" r="68%">
              <Stop offset="0%" stopColor="#162850" stopOpacity="1" />
              <Stop offset="70%" stopColor="#081126" stopOpacity="1" />
              <Stop offset="100%" stopColor="#03060E" stopOpacity="1" />
            </RadialGradient>
          </Defs>

          {/* Outer atmospheric halo */}
          <Circle
            cx={gCx}
            cy={gCy}
            r={gR + 3}
            fill="none"
            stroke={isSolar ? COLORS.solar : COLORS.crimson}
            strokeOpacity={0.28}
            strokeWidth={2.5}
          />
          <Circle cx={gCx} cy={gCy} r={gR} fill="url(#earthOcean)" stroke={COLORS.gold} strokeOpacity={0.5} strokeWidth={1} />

          <G clipPath="url(#globeClip)">
            {/* Horology Gold Graticule */}
            <Ellipse cx={gCx} cy={gCy} rx={gR} ry={gR * 0.32} fill="none" stroke={COLORS.gold} strokeOpacity={0.14} strokeWidth={0.7} />
            <Ellipse cx={gCx} cy={gCy} rx={gR * 0.45} ry={gR} fill="none" stroke={COLORS.gold} strokeOpacity={0.14} strokeWidth={0.7} />
            <Line x1={gCx - gR} y1={gCy} x2={gCx + gR} y2={gCy} stroke={COLORS.gold} strokeOpacity={0.16} strokeWidth={0.7} />

            {/* Stylized Continents */}
            {continentPaths.map((d, idx) => (
              <Path key={idx} d={d} fill={COLORS.gold} fillOpacity={0.16} stroke={COLORS.gold} strokeOpacity={0.32} strokeWidth={0.6} />
            ))}

            {/* Eclipse Shadow Zone */}
            {isSolar ? (
              <>
                {shadowPathD && (
                  <>
                    <Path d={shadowPathD} fill="none" stroke={COLORS.solar} strokeOpacity={0.28} strokeWidth={9} strokeLinecap="round" />
                    <Path d={shadowPathD} fill="none" stroke={COLORS.solar} strokeOpacity={0.92} strokeWidth={2.4} strokeLinecap="round" />
                  </>
                )}
                <Circle cx={peakPt.x} cy={peakPt.y} r={5.5} fill="#04060D" stroke={COLORS.solar} strokeWidth={1.6} />
              </>
            ) : (
              <>
                <Circle cx={peakPt.x} cy={peakPt.y} r={gR * 0.85} fill={COLORS.crimson} fillOpacity={0.22} />
                <Circle cx={peakPt.x} cy={peakPt.y} r={4.5} fill={COLORS.crimson} stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={0.9} />
              </>
            )}

            {/* Selected Country Pin */}
            {countryPin && countryPin.visible && (
              <G>
                <Circle cx={countryPin.x} cy={countryPin.y} r={5} fill={COLORS.success} fillOpacity={0.32} />
                <Circle cx={countryPin.x} cy={countryPin.y} r={2.4} fill={COLORS.success} stroke="#FFFFFF" strokeWidth={0.8} />
              </G>
            )}
          </G>
        </Svg>
        <Text style={styles.coordLabel} maxFontSizeMultiplier={1.1}>
          {`${latStr} · ${lonStr}`}
        </Text>
      </View>

      {/* RIGHT: ALIGNMENT DIAGRAM + LIVE COUNTDOWN */}
      <View style={styles.rightCol}>
        <View style={styles.topRow}>
          <Text style={styles.title} maxFontSizeMultiplier={1.1} numberOfLines={1}>
            {isSolar ? 'SUN → MOON → EARTH' : 'SUN → EARTH → MOON'}
          </Text>
          {countdown && (
            <Text style={styles.countdown} maxFontSizeMultiplier={1.1}>
              {countdown}
            </Text>
          )}
        </View>

        <Svg width="100%" height={36} viewBox="0 0 210 36">
          <Circle cx={20} cy={18} r={11} fill={COLORS.solar} fillOpacity={0.22} />
          <Circle cx={20} cy={18} r={7} fill={COLORS.gold} stroke={COLORS.solar} strokeWidth={1.3} />
          <Line x1={30} y1={18} x2={192} y2={18} stroke={COLORS.gold} strokeOpacity={0.18} strokeDasharray="3,3" strokeWidth={1} />

          {isSolar ? (
            <>
              <Polygon points="116,13 178,17 178,19 116,23" fill="#000000" fillOpacity={0.75} />
              <Polygon points="116,13 178,10 178,26 116,23" fill={COLORS.solar} fillOpacity={0.16} />
              <Circle cx={116} cy={18} r={4.8} fill="#0B1120" stroke={COLORS.silver} strokeWidth={1.1} />
              <Circle cx={182} cy={18} r={8.5} fill="#1E3A8A" stroke={COLORS.season} strokeWidth={1.2} />
              <Circle cx={174} cy={18} r={2} fill={COLORS.solar} />
            </>
          ) : (
            <>
              <Polygon points="114,10 190,14 190,22 114,26" fill={COLORS.crimson} fillOpacity={0.28} />
              <Circle cx={114} cy={18} r={8.5} fill="#1E3A8A" stroke={COLORS.season} strokeWidth={1.2} />
              <Circle cx={182} cy={18} r={5.2} fill={COLORS.crimson} stroke="#FFFFFF" strokeOpacity={0.65} strokeWidth={0.9} />
            </>
          )}
        </Svg>

        <Text style={styles.subLegend} maxFontSizeMultiplier={1.1} numberOfLines={1}>
          {isSolar
            ? `● Shadow Peak${country.code !== 'GLOBAL' ? ` · 🟢 ${country.name}` : ''}`
            : `● Crimson Visibility Zone${country.code !== 'GLOBAL' ? ` · 🟢 ${country.name}` : ''}`}
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: 'rgba(4, 6, 13, 0.72)',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  globeWrap: {
    alignItems: 'center',
  },
  coordLabel: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 8,
    marginTop: 2,
  },
  rightCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 2,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
  },
  title: {
    color: COLORS.muted,
    fontFamily: MONO_FONT,
    fontSize: 8.5,
    letterSpacing: 0.6,
    flexShrink: 1,
  },
  countdown: {
    color: COLORS.gold,
    fontFamily: MONO_FONT,
    fontSize: 9.5,
    fontWeight: '700',
  },
  subLegend: {
    color: COLORS.silver,
    fontFamily: MONO_FONT,
    fontSize: 8.5,
    opacity: 0.85,
  },
});
