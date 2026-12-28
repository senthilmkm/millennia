import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Path, Polygon } from 'react-native-svg';
import { COLORS, EventCategory, MONO_FONT } from '../theme';

interface Props {
  filters: Record<EventCategory, boolean>;
  isCompact: boolean;
  onToggleFilter: (cat: EventCategory) => void;
}

const ITEMS: Array<{
  cat: EventCategory;
  label: string;
  compactLabel: string;
}> = [
  { cat: 'solar', label: 'Solar Eclipse', compactLabel: 'Solar' },
  { cat: 'lunar', label: 'Lunar Eclipse', compactLabel: 'Lunar' },
  { cat: 'season', label: 'Season', compactLabel: 'Season' },
  { cat: 'moon', label: 'Moon Phase', compactLabel: 'Moon' },
  { cat: 'history', label: 'History', compactLabel: 'History' },
];

function LegendIcon({ cat }: { cat: EventCategory }) {
  if (cat === 'solar') {
    return (
      <Svg width={14} height={14} viewBox="0 0 14 14">
        <Circle cx={7} cy={7} r={6} fill={COLORS.solar} fillOpacity={0.22} />
        <Circle cx={7} cy={7} r={3.6} fill={COLORS.obsidian} stroke={COLORS.solar} strokeWidth={1.8} />
      </Svg>
    );
  }
  if (cat === 'lunar') {
    return (
      <Svg width={14} height={14} viewBox="0 0 14 14">
        <Circle cx={7} cy={7} r={6} fill={COLORS.crimson} fillOpacity={0.22} />
        <Circle cx={7} cy={7} r={3.6} fill={COLORS.crimson} stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={0.8} />
      </Svg>
    );
  }
  if (cat === 'season') {
    return (
      <Svg width={14} height={14} viewBox="0 0 14 14">
        <Polygon points="7,2 11.2,7 7,12 2.8,7" fill={COLORS.season} />
      </Svg>
    );
  }
  if (cat === 'history') {
    return (
      <Svg width={14} height={14} viewBox="0 0 14 14">
        <Circle cx={7} cy={7} r={6} fill={COLORS.chronicle} fillOpacity={0.2} />
        <Polygon points="7,2.2 10.8,7 7,11.8 3.2,7" fill={COLORS.chronicle} stroke="#FFFFFF" strokeWidth={0.7} />
      </Svg>
    );
  }
  // Moon phase (half-lit silver circle)
  return (
    <Svg width={14} height={14} viewBox="0 0 14 14">
      <Circle cx={7} cy={7} r={4.2} fill="#0D1322" stroke={COLORS.silver} strokeOpacity={0.55} strokeWidth={0.8} />
      <Path d="M 7 2.8 A 4.2 4.2 0 0 1 7 11.2 Z" fill={COLORS.silver} />
    </Svg>
  );
}

export const DialLegend = React.memo(({ filters, isCompact, onToggleFilter }: Props) => {
  return (
    <View style={styles.wrapper}>
      <View style={styles.bar}>
        {ITEMS.map((item) => {
          const active = filters[item.cat];
          return (
            <TouchableOpacity
              key={item.cat}
              onPress={() => onToggleFilter(item.cat)}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              style={[styles.item, !active && styles.itemMuted]}
              accessibilityLabel={`Toggle ${item.label}`}
            >
              <LegendIcon cat={item.cat} />
              <Text style={[styles.label, !active && styles.labelMuted]} maxFontSizeMultiplier={1.2}>
                {isCompact ? item.compactLabel : item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 10,
    zIndex: 15,
  },
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(10, 15, 30, 0.72)',
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 10,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  itemMuted: {
    opacity: 0.35,
  },
  label: {
    color: COLORS.silver,
    fontFamily: MONO_FONT,
    fontSize: 10,
  },
  labelMuted: {
    textDecorationLine: 'line-through',
  },
});
