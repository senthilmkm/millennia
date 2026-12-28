import React, { useMemo, useRef } from 'react';
import { GestureResponderEvent, PanResponder, Platform, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import {
  CalDate,
  CelestialEvent,
  COLORS,
  CountryProfile,
  CulturalDateInfo,
  EventCategory,
  Hemisphere,
  LensMode,
  MONO_FONT,
  MONTH_NAMES,
  PersonalMilestone,
  SERIF_FONT,
  YearData,
} from '../theme';
import AstronomyEngine, { buildMoonLitPath } from '../engine/astronomy';
import { checkGreatConjunction, computePlanetPositions } from '../engine/planets';

interface Props {
  dialSize: number;
  isCompact: boolean;
  yearData: YearData;
  dayFraction: number;
  activeJDE: number;
  activeDate: CalDate;
  activeWeekday: string;
  activeMoon: { phase: number; illumination: number; phaseName: string };
  culturalInfo: CulturalDateInfo | null;
  country: CountryProfile;
  countryOnlyChronicles: boolean;
  onlyVisibleEclipses: boolean;
  nearEclipse: CelestialEvent | null;
  filters: Record<EventCategory, boolean>;
  lens: LensMode;
  hemisphere: Hemisphere;
  liveClock: { hours: number; minutes: number; seconds: number; formatted: string };
  isLiveToday: boolean;
  watchMode: boolean;
  showPlanets: boolean;
  personalMilestones: PersonalMilestone[];
  onDragStart: () => void;
  onDragAngleDelta: (deltaRad: number) => void;
  onDragEnd: () => void;
  onSelectEvent: (ev: CelestialEvent) => void;
  onDimmedNodeTap?: () => void;
}

export const AstrolabeDial = React.memo(
  ({
    dialSize,
    isCompact,
    yearData,
    dayFraction,
    activeJDE,
    activeDate,
    activeWeekday,
    activeMoon,
    culturalInfo,
    country,
    countryOnlyChronicles,
    onlyVisibleEclipses,
    nearEclipse,
    filters,
    lens,
    hemisphere,
    liveClock,
    isLiveToday,
    watchMode,
    showPlanets,
    personalMilestones,
    onDragStart,
    onDragAngleDelta,
    onDragEnd,
    onSelectEvent,
    onDimmedNodeTap,
  }: Props) => {
    const containerRef = useRef<React.ComponentRef<typeof View>>(null);
    const centerRef = useRef({ x: dialSize / 2, y: dialSize / 2 });
    const dialSizeRef = useRef(dialSize);
    dialSizeRef.current = dialSize;
    const lastAngleRef = useRef(0);
    const didDragRef = useRef(false);
    const renderedNodesRef = useRef<Array<{ x: number; y: number; ev: CelestialEvent; isHistory: boolean }>>([]);
    const lensRef = useRef(lens);
    lensRef.current = lens;

    const callbacksRef = useRef({ onDragStart, onDragAngleDelta, onDragEnd, onSelectEvent, onDimmedNodeTap });
    callbacksRef.current = { onDragStart, onDragAngleDelta, onDragEnd, onSelectEvent, onDimmedNodeTap };

    const measureCenter = () => {
      containerRef.current?.measureInWindow((x, y, w, h) => {
        if (w > 0 && h > 0) {
          centerRef.current = { x: x + w / 2, y: y + h / 2 };
        }
      });
    };

    const getTouchAngle = (evt: GestureResponderEvent) => {
      return Math.atan2(
        evt.nativeEvent.pageY - centerRef.current.y,
        evt.nativeEvent.pageX - centerRef.current.x
      );
    };

    const panResponder = useMemo(
      () =>
        PanResponder.create({
          onStartShouldSetPanResponder: () => true,
          onMoveShouldSetPanResponder: (_, gs) => Math.hypot(gs.dx, gs.dy) > 4,
          onPanResponderTerminationRequest: () => false,
          onPanResponderGrant: (evt) => {
            didDragRef.current = false;
            const pageX = evt.nativeEvent.pageX;
            const pageY = evt.nativeEvent.pageY;
            containerRef.current?.measureInWindow((x, y, w, h) => {
              if (w > 0 && h > 0) {
                centerRef.current = { x: x + w / 2, y: y + h / 2 };
              }
              lastAngleRef.current = Math.atan2(pageY - centerRef.current.y, pageX - centerRef.current.x);
            });
            lastAngleRef.current = Math.atan2(pageY - centerRef.current.y, pageX - centerRef.current.x);
          },
          onPanResponderMove: (evt, gs) => {
            if (!didDragRef.current) {
              if (Math.hypot(gs.dx, gs.dy) <= 5) return;
              didDragRef.current = true;
              callbacksRef.current.onDragStart();
            }
            const angle = getTouchAngle(evt);
            let delta = angle - lastAngleRef.current;
            if (delta > Math.PI) delta -= Math.PI * 2;
            if (delta < -Math.PI) delta += Math.PI * 2;
            lastAngleRef.current = angle;
            callbacksRef.current.onDragAngleDelta(delta);
          },
          onPanResponderRelease: (evt) => {
            if (didDragRef.current) {
              callbacksRef.current.onDragEnd();
              return;
            }
            // Tap hit-testing against plotted dial nodes (avoids react-native-svg WebShape onPress bug)
            const half = dialSizeRef.current / 2;
            const tapX = evt.nativeEvent.pageX - (centerRef.current.x - half);
            const tapY = evt.nativeEvent.pageY - (centerRef.current.y - half);
            let best: CelestialEvent | null = null;
            let bestDist = 26;
            let tappedDimmedSky = false;
            for (const node of renderedNodesRef.current) {
              const dist = Math.hypot(node.x - tapX, node.y - tapY);
              if (dist < bestDist) {
                if (lensRef.current === 'history' && !node.isHistory) {
                  tappedDimmedSky = true;
                  continue;
                }
                bestDist = dist;
                best = node.ev;
              }
            }
            if (best) {
              callbacksRef.current.onSelectEvent(best);
            } else if (tappedDimmedSky) {
              callbacksRef.current.onDimmedNodeTap?.();
            }
          },
          onPanResponderTerminate: () => {
            if (didDragRef.current) {
              callbacksRef.current.onDragEnd();
            }
          },
        }),
      []
    );

    const cx = dialSize / 2;
    const cy = dialSize / 2;
    const R = dialSize * 0.455;
    const rMonthInner = R * 0.83;
    const rPlanetRing = R * 0.77;
    const rMoonRing = R * 0.70;
    const rEventRing = R * 0.59;
    const rChronicleRing = R * 0.49;
    const rHub = R * 0.40;

    const planets = useMemo(
      () => (showPlanets ? computePlanetPositions(activeJDE) : []),
      [showPlanets, activeJDE]
    );

    const currentAngle = (dayFraction / yearData.daysInYear) * Math.PI * 2;
    const wheelRot = -Math.PI / 2 - currentAngle;
    const skyOpacity = lens === 'history' ? 0.2 : 1;
    const historyOpacity = lens === 'sky' ? 0.12 : 1;
    const hubMoonR = Math.max(11, rHub * 0.175);
    const hubMoonPath = buildMoonLitPath(cx, cy - rHub * 0.52, hubMoonR, activeMoon.phase, hemisphere);

    const dayTicks = useMemo(() => {
      const ticks: Array<{ x1: number; y1: number; x2: number; y2: number; major: boolean }> = [];
      const total = yearData.daysInYear;
      const step = isCompact ? 5 : 3;
      for (let d = 0; d < total; d += step) {
        const a = (d / total) * Math.PI * 2;
        const major = d % 15 === 0;
        const r1 = R * 0.975;
        const r2 = major ? R * 0.93 : R * 0.952;
        ticks.push({
          x1: Math.cos(a) * r1,
          y1: Math.sin(a) * r1,
          x2: Math.cos(a) * r2,
          y2: Math.sin(a) * r2,
          major,
        });
      }
      return ticks;
    }, [yearData.daysInYear, R, isCompact]);

    const eclipseVisMap = useMemo(() => {
      const map = new Map<CelestialEvent, boolean>();
      if (country.code === 'GLOBAL') return map;
      for (const ev of yearData.events) {
        if (ev.category === 'solar' || ev.category === 'lunar') {
          map.set(ev, AstronomyEngine.computeEclipseVisibility(ev, country).visible);
        }
      }
      return map;
    }, [yearData, country]);

    const plottedNodes: Array<{ x: number; y: number; ev: CelestialEvent; isHistory: boolean }> = [];
    const nodeElements = yearData.events.map((ev, idx) => {
      if (!filters[ev.category]) return null;
      const isHistory = ev.category === 'history';
      if (lens === 'sky' && isHistory) return null;

      if (isHistory && country.code !== 'GLOBAL') {
        const matchesCountry = ev.countries?.includes(country.code);
        const isGlobal = ev.countries?.includes('GLOBAL');
        if (countryOnlyChronicles ? !matchesCountry : !matchesCountry && !isGlobal) return null;
      }

      let eclipseVis = true;
      if ((ev.category === 'solar' || ev.category === 'lunar') && country.code !== 'GLOBAL') {
        eclipseVis = eclipseVisMap.get(ev) ?? true;
        if (onlyVisibleEclipses && !eclipseVis) return null;
      }

      const worldAngle = wheelRot + ev.angle;
      const isMoon = ev.category === 'moon';
      const rad = isHistory ? rChronicleRing : isMoon ? rMoonRing : rEventRing;
      const nx = cx + Math.cos(worldAngle) * rad;
      const ny = cy + Math.sin(worldAngle) * rad;
      const opacity = (isHistory ? historyOpacity : skyOpacity) * (eclipseVis ? 1 : 0.35);

      plottedNodes.push({ x: nx, y: ny, ev, isHistory });

      if (isHistory) {
        const sz = Math.max(5.5, R * 0.028);
        const isCountryMatch = country.code !== 'GLOBAL' && ev.countries?.includes(country.code);
        const pts = `${nx},${ny - sz} ${nx + sz * 0.85},${ny} ${nx},${ny + sz} ${nx - sz * 0.85},${ny}`;
        return (
          <G key={`h-${idx}`} opacity={opacity}>
            <Circle
              cx={nx}
              cy={ny}
              r={sz * (isCountryMatch ? 2.2 : 1.9)}
              fill={isCountryMatch ? COLORS.gold : COLORS.chronicle}
              fillOpacity={isCountryMatch ? 0.32 : 0.18}
            />
            <Polygon
              points={pts}
              fill={isCountryMatch ? COLORS.gold : COLORS.chronicle}
              stroke="#FFFFFF"
              strokeWidth={0.8}
            />
          </G>
        );
      }

      if (isMoon) {
        const mr = Math.max(4, R * 0.023);
        const pVal = ev.subType === 'new' ? 0 : ev.subType === 'q1' ? 0.25 : ev.subType === 'full' ? 0.5 : 0.75;
        const litPath = buildMoonLitPath(nx, ny, mr, pVal, hemisphere);
        return (
          <G key={`m-${idx}`} opacity={opacity}>
            <Circle cx={nx} cy={ny} r={mr} fill="#0D1322" stroke={COLORS.silver} strokeOpacity={0.35} strokeWidth={0.7} />
            {litPath && <Path d={litPath} fill={COLORS.silver} />}
          </G>
        );
      }

      const sz = Math.max(5.5, R * 0.029);
      if (ev.category === 'season') {
        const pts = `${nx},${ny - sz} ${nx + sz * 0.85},${ny} ${nx},${ny + sz} ${nx - sz * 0.85},${ny}`;
        return (
          <G key={`s-${idx}`} opacity={opacity}>
            <Polygon points={pts} fill={COLORS.season} />
          </G>
        );
      }

      if (ev.category === 'solar') {
        return (
          <G key={`sol-${idx}`} opacity={opacity}>
            <Circle cx={nx} cy={ny} r={sz * 1.9} fill={COLORS.solar} fillOpacity={eclipseVis ? 0.26 : 0.1} />
            <Circle cx={nx} cy={ny} r={sz} fill={COLORS.obsidian} stroke={COLORS.solar} strokeWidth={2.2} />
          </G>
        );
      }

      return (
        <G key={`lun-${idx}`} opacity={opacity}>
          <Circle cx={nx} cy={ny} r={sz * 1.8} fill={COLORS.crimson} fillOpacity={eclipseVis ? 0.26 : 0.1} />
          <Circle cx={nx} cy={ny} r={sz * 0.92} fill={COLORS.crimson} stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={0.9} />
        </G>
      );
    });

    // Plot Personal Timeline Milestones on the Chronicle Ring (Emerald-Gold Diamonds)
    const milestoneElements = personalMilestones
      .filter((m) => m.year === yearData.year || (m.recurring && yearData.year >= m.year))
      .map((m) => {
        const mJDE = AstronomyEngine.dateToJDE(
          yearData.year,
          m.month,
          m.day,
          12,
          yearData.historical,
          country.gregorianAdoption
        );
        const dayOfYear = Math.max(0, Math.min(yearData.daysInYear - 0.1, mJDE - yearData.startJDE));
        const angle = (dayOfYear / yearData.daysInYear) * Math.PI * 2;
        const worldAngle = wheelRot + angle;
        const nx = cx + Math.cos(worldAngle) * rChronicleRing;
        const ny = cy + Math.sin(worldAngle) * rChronicleRing;
        const sz = Math.max(6, R * 0.03);
        const pts = `${nx},${ny - sz} ${nx + sz * 0.85},${ny} ${nx},${ny + sz} ${nx - sz * 0.85},${ny}`;
        const yearsSince = yearData.year - m.year;
        const ev: CelestialEvent = {
          jde: mJDE,
          jdUT: mJDE,
          category: 'history',
          subType: 'personal',
          title: m.title,
          desc:
            yearsSince > 0
              ? `Personal Milestone · Year ${yearsSince} anniversary (started ${MONTH_NAMES[m.month - 1]} ${m.day}, ${m.year} AD).`
              : `Personal Milestone pinned on ${MONTH_NAMES[m.month - 1]} ${m.day}, ${m.year} AD.`,
          date: { year: yearData.year, month: m.month, day: m.day, hour: 12, minute: 0 },
          dayOfYear,
          angle,
        };
        plottedNodes.push({ x: nx, y: ny, ev, isHistory: true });
        return (
          <G key={`pm-${m.id}`} opacity={historyOpacity}>
            <Circle cx={nx} cy={ny} r={sz * 2.1} fill={COLORS.success} fillOpacity={0.28} />
            <Polygon points={pts} fill={COLORS.success} stroke="#FFFFFF" strokeWidth={0.9} />
          </G>
        );
      });

    // Plot Live Planetary Orbits (Midnight Planétarium) with glyphs + tap-to-inspect
    const conjInfo = showPlanets ? checkGreatConjunction(planets) : null;
    const planetElements = showPlanets
      ? planets.map((p) => {
          const worldAngle = wheelRot + p.dialAngle;
          const px = cx + Math.cos(worldAngle) * rPlanetRing;
          const py = cy + Math.sin(worldAngle) * rPlanetRing;
          const lx = cx + Math.cos(worldAngle) * (rPlanetRing + Math.max(8, R * 0.045));
          const ly = cy + Math.sin(worldAngle) * (rPlanetRing + Math.max(8, R * 0.045));
          const pr = Math.max(3, R * 0.017 * p.radiusScale);

          const extraConj =
            (p.id === 'jupiter' || p.id === 'saturn') && conjInfo
              ? ` ${conjInfo.label}`
              : '';
          const planetEv: CelestialEvent = {
            jde: activeJDE,
            jdUT: activeJDE,
            category: 'season',
            subType: 'planet',
            title: `${p.symbol} ${p.name} in ${p.zodiac}`,
            desc: `Ecliptic Longitude ${p.geoLon.toFixed(1)}° (${p.zodiac}). ${p.fact}${extraConj}`,
            date: activeDate,
            dayOfYear: dayFraction,
            angle: p.dialAngle,
          };
          plottedNodes.push({ x: px, y: py, ev: planetEv, isHistory: false });

          return (
            <G key={`pl-${p.id}`} opacity={0.94 * skyOpacity}>
              <Circle cx={px} cy={py} r={pr * 2.1} fill={p.color} fillOpacity={0.2} />
              {p.hasRing && (
                <Ellipse
                  cx={px}
                  cy={py}
                  rx={pr * 2.1}
                  ry={pr * 0.72}
                  fill="none"
                  stroke={COLORS.gold}
                  strokeWidth={0.95}
                  transform={`rotate(-22, ${px}, ${py})`}
                />
              )}
              <Circle cx={px} cy={py} r={pr} fill={p.color} stroke="#04060D" strokeWidth={0.5} />
              <SvgText
                x={lx}
                y={ly}
                fill={p.color}
                fillOpacity={0.9}
                fontSize={Math.max(7.5, R * 0.042)}
                fontWeight="700"
                fontFamily={MONO_FONT}
                textAnchor="middle"
                alignmentBaseline="middle"
              >
                {p.symbol}
              </SvgText>
            </G>
          );
        })
      : null;

    renderedNodesRef.current = plottedNodes;

    const isSolarTotality = Boolean(nearEclipse && nearEclipse.category === 'solar');
    const isBloodMoon = Boolean(nearEclipse && nearEclipse.category === 'lunar');

    // Live Horology Clock Angles (12 o'clock = -PI/2)
    const secAngle = (liveClock.seconds / 60) * Math.PI * 2 - Math.PI / 2;
    const minAngle = ((liveClock.minutes + liveClock.seconds / 60) / 60) * Math.PI * 2 - Math.PI / 2;
    const hrAngle = (((liveClock.hours % 12) + liveClock.minutes / 60) / 12) * Math.PI * 2 - Math.PI / 2;
    const showLiveClock = isLiveToday || watchMode;
    const secDotR = R + 2;
    const secDotX = cx + Math.cos(secAngle) * secDotR;
    const secDotY = cy + Math.sin(secAngle) * secDotR;
    // Trailing comet tail (12 degrees behind seconds dot)
    const tailAngle = secAngle - (12 * Math.PI) / 180;
    const tailX = cx + Math.cos(tailAngle) * secDotR;
    const tailY = cy + Math.sin(tailAngle) * secDotR;

    return (
      <View
        ref={containerRef}
        onLayout={measureCenter}
        style={[
          { width: dialSize, height: dialSize },
          Platform.OS === 'web' ? ({ cursor: 'grab', userSelect: 'none', touchAction: 'none' } as any) : null,
        ]}
        {...panResponder.panHandlers}
      >
        <Svg width={dialSize} height={dialSize} viewBox={`0 0 ${dialSize} ${dialSize}`}>
          <Defs>
            <RadialGradient id="coronaGlow" cx="50%" cy="50%" r="50%">
              <Stop
                offset="0%"
                stopColor={
                  isSolarTotality
                    ? COLORS.solar
                    : isBloodMoon
                      ? COLORS.crimson
                      : '#1E3A8A'
                }
                stopOpacity={isSolarTotality ? '0.46' : isBloodMoon ? '0.38' : '0.16'}
              />
              <Stop offset="70%" stopColor={isSolarTotality ? '#9A3412' : COLORS.obsidian} stopOpacity={isSolarTotality ? '0.16' : '0'} />
              <Stop offset="100%" stopColor={COLORS.obsidian} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="dialPlate" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={isSolarTotality ? '#03040A' : '#0D1528'} stopOpacity="0.97" />
              <Stop offset="75%" stopColor={isSolarTotality ? '#010206' : '#070B16'} stopOpacity="0.94" />
              <Stop offset="100%" stopColor={isSolarTotality ? '#1A0B05' : '#111A33'} stopOpacity="0.98" />
            </RadialGradient>
            <RadialGradient id="hubGrad" cx="50%" cy="35%" r="65%">
              <Stop offset="0%" stopColor={isSolarTotality ? '#1F1008' : isBloodMoon ? '#240812' : '#141F3A'} stopOpacity="0.98" />
              <Stop offset="100%" stopColor="#04060D" stopOpacity="0.99" />
            </RadialGradient>
            <LinearGradient id="needleGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={isSolarTotality ? COLORS.solar : COLORS.gold} stopOpacity="1" />
              <Stop offset="100%" stopColor={COLORS.gold} stopOpacity="0.15" />
            </LinearGradient>
          </Defs>

          <Circle cx={cx} cy={cy} r={R * (isSolarTotality ? 1.12 : 1.08)} fill="url(#coronaGlow)" />
          {/* Engraved Swiss Horology Outer Bezel Hairline */}
          <Circle
            cx={cx}
            cy={cy}
            r={R + 4.5}
            fill="none"
            stroke={isSolarTotality ? COLORS.solar : COLORS.gold}
            strokeOpacity={0.22}
            strokeWidth={0.7}
          />
          <Circle
            cx={cx}
            cy={cy}
            r={R}
            fill="url(#dialPlate)"
            stroke={isSolarTotality ? COLORS.solar : isBloodMoon ? COLORS.crimson : COLORS.gold}
            strokeOpacity={isSolarTotality || isBloodMoon ? 0.85 : 0.5}
            strokeWidth={isSolarTotality || isBloodMoon ? 2 : 1.5}
          />
          <Circle cx={cx} cy={cy} r={rMonthInner} fill="none" stroke={COLORS.gold} strokeOpacity={0.18} strokeWidth={0.9} />
          {showPlanets && (
            <Circle cx={cx} cy={cy} r={rPlanetRing} fill="none" stroke={COLORS.gold} strokeOpacity={0.12 * skyOpacity} strokeDasharray="2,4" strokeWidth={0.7} />
          )}
          <Circle cx={cx} cy={cy} r={rMoonRing} fill="none" stroke={COLORS.silver} strokeOpacity={0.14 * skyOpacity} strokeWidth={0.8} />
          <Circle cx={cx} cy={cy} r={rEventRing} fill="none" stroke={COLORS.gold} strokeOpacity={0.16 * skyOpacity} strokeWidth={0.8} />
          <Circle cx={cx} cy={cy} r={rChronicleRing} fill="none" stroke={COLORS.chronicle} strokeOpacity={0.38 * historyOpacity} strokeWidth={1.1} />
          {isSolarTotality && (
            <Circle
              cx={cx}
              cy={cy}
              r={rHub + 5}
              fill="none"
              stroke={COLORS.solar}
              strokeOpacity={0.55}
              strokeWidth={3.2}
            />
          )}
          <Circle
            cx={cx}
            cy={cy}
            r={rHub}
            fill="url(#hubGrad)"
            stroke={isSolarTotality ? COLORS.solar : isBloodMoon ? COLORS.crimson : COLORS.gold}
            strokeOpacity={isSolarTotality || isBloodMoon ? 0.9 : 0.5}
            strokeWidth={isSolarTotality || isBloodMoon ? 1.9 : 1.3}
          />

          {/* Rotating Chronos Ring */}
          <G transform={`translate(${cx}, ${cy}) rotate(${(wheelRot * 180) / Math.PI})`}>
            {dayTicks.map((t, i) => (
              <Line
                key={i}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                stroke={t.major ? COLORS.gold : COLORS.silver}
                strokeOpacity={t.major ? 0.38 : 0.14}
                strokeWidth={t.major ? 1 : 0.7}
              />
            ))}
            {yearData.months.map((m) => {
              const textR = rMonthInner + (R * 0.93 - rMonthInner) * 0.5;
              const deg = (m.midAngle * 180) / Math.PI + 90;
              return (
                <G key={m.index}>
                  <Line
                    x1={Math.cos(m.startAngle) * rMonthInner}
                    y1={Math.sin(m.startAngle) * rMonthInner}
                    x2={Math.cos(m.startAngle) * R}
                    y2={Math.sin(m.startAngle) * R}
                    stroke={COLORS.gold}
                    strokeOpacity={0.32}
                    strokeWidth={1}
                  />
                  <G transform={`rotate(${deg})`}>
                    <SvgText
                      x={0}
                      y={-textR}
                      fill={COLORS.gold}
                      fillOpacity={0.86}
                      fontSize={Math.max(8, Math.min(11.5, R * 0.052))}
                      fontWeight="600"
                      fontFamily={SERIF_FONT}
                      textAnchor="middle"
                      alignmentBaseline="middle"
                    >
                      {m.name}
                    </SvgText>
                  </G>
                </G>
              );
            })}
          </G>

          {/* Plotted Astronomical, Planetary & Personal Milestone Nodes */}
          {planetElements}
          {nodeElements}
          {milestoneElements}

          {/* Fixed 12 O'Clock Golden Vernier Needle */}
          <Line x1={cx} y1={cy - R - 10} x2={cx} y2={cy - rHub + 4} stroke="url(#needleGrad)" strokeWidth={1.6} />
          <Polygon points={`${cx},${cy - R + 7} ${cx - 6},${cy - R - 6} ${cx + 6},${cy - R - 6}`} fill={COLORS.gold} />

          {/* Orbiting Seconds Comet Dot on Outer Bezel (LIVE Today or Watch Mode) */}
          {showLiveClock && (
            <G>
              <Path
                d={`M ${tailX} ${tailY} A ${secDotR} ${secDotR} 0 0 1 ${secDotX} ${secDotY}`}
                fill="none"
                stroke={COLORS.gold}
                strokeOpacity={0.55}
                strokeWidth={2}
                strokeLinecap="round"
              />
              <Circle cx={secDotX} cy={secDotY} r={5.5} fill={COLORS.gold} fillOpacity={0.25} />
              <Circle cx={secDotX} cy={secDotY} r={2.6} fill="#FFF7DF" stroke={COLORS.gold} strokeWidth={1} />
            </G>
          )}

          {/* Watch Mode: 12-Hour Bezel Indices + Translucent Swiss Horology Hands */}
          {watchMode && (
            <G>
              {Array.from({ length: 12 }).map((_, i) => {
                const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
                const isCard = i % 3 === 0;
                const rOuter = R + 6;
                const rInner = isCard ? R - 6 : R - 2;
                return (
                  <Line
                    key={`hr-${i}`}
                    x1={cx + Math.cos(a) * rInner}
                    y1={cy + Math.sin(a) * rInner}
                    x2={cx + Math.cos(a) * rOuter}
                    y2={cy + Math.sin(a) * rOuter}
                    stroke={COLORS.gold}
                    strokeOpacity={isCard ? 0.9 : 0.45}
                    strokeWidth={isCard ? 2 : 1}
                  />
                );
              })}
              {/* Hour Hand */}
              <Line
                x1={cx - Math.cos(hrAngle) * (rHub * 0.18)}
                y1={cy - Math.sin(hrAngle) * (rHub * 0.18)}
                x2={cx + Math.cos(hrAngle) * (R * 0.56)}
                y2={cy + Math.sin(hrAngle) * (R * 0.56)}
                stroke={COLORS.gold}
                strokeOpacity={0.78}
                strokeWidth={4}
                strokeLinecap="round"
              />
              {/* Minute Hand */}
              <Line
                x1={cx - Math.cos(minAngle) * (rHub * 0.22)}
                y1={cy - Math.sin(minAngle) * (rHub * 0.22)}
                x2={cx + Math.cos(minAngle) * (R * 0.8)}
                y2={cy + Math.sin(minAngle) * (R * 0.8)}
                stroke="#FFF7DF"
                strokeOpacity={0.72}
                strokeWidth={2.5}
                strokeLinecap="round"
              />
              {/* Second Hand */}
              <Line
                x1={cx - Math.cos(secAngle) * (rHub * 0.26)}
                y1={cy - Math.sin(secAngle) * (rHub * 0.26)}
                x2={cx + Math.cos(secAngle) * (R * 0.9)}
                y2={cy + Math.sin(secAngle) * (R * 0.9)}
                stroke={COLORS.solar}
                strokeOpacity={0.85}
                strokeWidth={1.2}
                strokeLinecap="round"
              />
              {/* Central Gold Pinion Cap */}
              <Circle cx={cx} cy={cy} r={4.5} fill={COLORS.gold} stroke={COLORS.obsidian} strokeWidth={1.4} />
            </G>
          )}

          {/* Center Hub (Orrery Core — reacts to Totality & Blood Moon!) */}
          {isSolarTotality && (
            <>
              <Circle cx={cx} cy={cy - rHub * 0.52} r={hubMoonR * 1.48} fill={COLORS.solar} fillOpacity={0.28} />
              <Circle cx={cx} cy={cy - rHub * 0.52} r={hubMoonR + 1.5} fill="#04060D" stroke={COLORS.solar} strokeWidth={2.2} />
              {/* Diamond-ring flare at 2 o'clock */}
              <Circle cx={cx + hubMoonR * 0.78} cy={cy - rHub * 0.52 - hubMoonR * 0.65} r={2.8} fill="#FFFFFF" />
            </>
          )}
          {!isSolarTotality && (
            <>
              {isBloodMoon && (
                <Circle cx={cx} cy={cy - rHub * 0.52} r={hubMoonR * 1.45} fill={COLORS.crimson} fillOpacity={0.28} />
              )}
              <Circle
                cx={cx}
                cy={cy - rHub * 0.52}
                r={hubMoonR}
                fill={isBloodMoon ? '#4C0519' : '#0B1120'}
                stroke={isBloodMoon ? COLORS.crimson : COLORS.silver}
                strokeOpacity={isBloodMoon ? 0.85 : 0.35}
                strokeWidth={isBloodMoon ? 1.4 : 1}
              />
              {hubMoonPath && <Path d={hubMoonPath} fill={isBloodMoon ? COLORS.crimson : COLORS.silver} />}
            </>
          )}

          <SvgText
            x={cx}
            y={cy - rHub * 0.19}
            fill={COLORS.gold}
            fillOpacity={0.88}
            fontSize={Math.max(7.5, rHub * 0.095)}
            fontFamily={MONO_FONT}
            textAnchor="middle"
            alignmentBaseline="middle"
          >
            {activeWeekday}
          </SvgText>
          <SvgText
            x={cx}
            y={cy + rHub * 0.02}
            fill="#FFFFFF"
            fontSize={Math.max(12.5, rHub * 0.2)}
            fontWeight="700"
            fontFamily={SERIF_FONT}
            textAnchor="middle"
            alignmentBaseline="middle"
          >
            {`${MONTH_NAMES[activeDate.month - 1]} ${String(activeDate.day).padStart(2, '0')}`}
          </SvgText>
          <SvgText
            x={cx}
            y={cy + rHub * 0.23}
            fill={COLORS.gold}
            fontSize={Math.max(10.5, rHub * 0.14)}
            fontWeight="600"
            fontFamily={MONO_FONT}
            textAnchor="middle"
            alignmentBaseline="middle"
          >
            {`${activeDate.year} AD`}
          </SvgText>
          <SvgText
            x={cx}
            y={cy + rHub * 0.42}
            fill={COLORS.muted}
            fontSize={Math.max(7, rHub * 0.082)}
            fontFamily={MONO_FONT}
            textAnchor="middle"
            alignmentBaseline="middle"
          >
            {`${activeMoon.phaseName.toUpperCase()} · ${Math.round(activeMoon.illumination * 100)}%`}
          </SvgText>
          <SvgText
            x={cx}
            y={cy + rHub * 0.59}
            fill={showLiveClock ? COLORS.success : culturalInfo ? COLORS.chronicle : COLORS.muted}
            fillOpacity={showLiveClock || culturalInfo ? 0.94 : 0.65}
            fontSize={Math.max(6.8, rHub * 0.076)}
            fontWeight={showLiveClock ? '700' : '400'}
            fontFamily={MONO_FONT}
            textAnchor="middle"
            alignmentBaseline="middle"
          >
            {showLiveClock
              ? `● ${liveClock.formatted}`
              : culturalInfo
                ? culturalInfo.shortLabel
                : `JDN ${Math.floor(activeJDE)}`}
          </SvgText>
          {(showLiveClock || culturalInfo) && (
            <SvgText
              x={cx}
              y={cy + rHub * 0.74}
              fill={
                showLiveClock
                  ? culturalInfo
                    ? COLORS.chronicle
                    : COLORS.muted
                  : culturalInfo?.festival
                    ? COLORS.gold
                    : COLORS.muted
              }
              fillOpacity={showLiveClock && culturalInfo ? 0.85 : culturalInfo?.festival ? 0.92 : 0.58}
              fontSize={Math.max(6.2, rHub * 0.068)}
              fontFamily={MONO_FONT}
              textAnchor="middle"
              alignmentBaseline="middle"
            >
              {showLiveClock
                ? culturalInfo
                  ? culturalInfo.festival
                    ? `✦ ${culturalInfo.festival}`
                    : culturalInfo.shortLabel
                  : `JDN ${Math.floor(activeJDE)}`
                : culturalInfo?.festival
                  ? `✦ ${culturalInfo.festival}`
                  : `JDN ${Math.floor(activeJDE)}`}
            </SvgText>
          )}
        </Svg>
      </View>
    );
  }
);
