import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { COLORS } from '../theme';

interface Props {
  width: number;
  height: number;
}

export const Starfield = React.memo(({ width, height }: Props) => {
  const twinkle = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(twinkle, {
          toValue: 0.95,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(twinkle, {
          toValue: 0.35,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [twinkle]);

  const { baseStars, shimmerStars } = useMemo(() => {
    const base: Array<{ x: number; y: number; r: number; o: number }> = [];
    const shimmer: Array<{ x: number; y: number; r: number; gold: boolean }> = [];
    for (let i = 0; i < 90; i++) {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 43758.5453;
      const x = (s1 - Math.floor(s1)) * width;
      const y = (s2 - Math.floor(s2)) * height;
      if (i < 18) {
        shimmer.push({ x, y, r: 0.9 + (i % 3) * 0.45, gold: i % 3 === 0 });
      } else {
        base.push({
          x,
          y,
          r: 0.6 + (i % 3) * 0.4,
          o: 0.2 + (i % 5) * 0.12,
        });
      }
    }
    return { baseStars: base, shimmerStars: shimmer };
  }, [width, height]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="bgSpace" cx="50%" cy="46%" r="65%">
            <Stop offset="0%" stopColor="#0E172E" stopOpacity="1" />
            <Stop offset="55%" stopColor="#060913" stopOpacity="1" />
            <Stop offset="100%" stopColor="#03050A" stopOpacity="1" />
          </RadialGradient>
        </Defs>
        <Circle cx={width / 2} cy={height / 2} r={Math.max(width, height)} fill="url(#bgSpace)" />
        {baseStars.map((s, idx) => (
          <Circle key={idx} cx={s.x} cy={s.y} r={s.r} fill={COLORS.silver} opacity={s.o} />
        ))}
      </Svg>

      {/* Subtle living starlight shimmer layer (native-driver GPU opacity) */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: twinkle }]} pointerEvents="none">
        <Svg width={width} height={height}>
          {shimmerStars.map((s, idx) => (
            <Circle
              key={idx}
              cx={s.x}
              cy={s.y}
              r={s.r}
              fill={s.gold ? COLORS.gold : '#FFFFFF'}
              opacity={s.gold ? 0.72 : 0.6}
            />
          ))}
        </Svg>
      </Animated.View>
    </View>
  );
});
