import React, { useMemo, useRef } from 'react';
import { PanResponder, Platform, StyleSheet, View } from 'react-native';
import { COLORS } from '../theme';

interface Props {
  year: number;
  onChange: (y: number) => void;
}

/**
 * Cross-platform Year Scrubber using pageX against measured container bounds
 * so dragging directly on the thumb never jitters back to Year 1.
 */
export const YearScrubber = React.memo(({ year, onChange }: Props) => {
  const containerRef = useRef<React.ComponentRef<typeof View>>(null);
  const boundsRef = useRef({ left: 0, width: 260 });
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const measureBounds = () => {
    containerRef.current?.measureInWindow((x, _y, w) => {
      if (w > 0) {
        boundsRef.current = { left: x, width: w };
      }
    });
  };

  const updateFromPageX = (pageX: number) => {
    const { left, width } = boundsRef.current;
    const relX = pageX - left;
    const ratio = Math.min(1, Math.max(0, relX / Math.max(1, width)));
    const nextYear = Math.min(2500, Math.max(1, Math.round(1 + ratio * 2499)));
    onChangeRef.current(nextYear);
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          const pageX = e.nativeEvent.pageX;
          containerRef.current?.measureInWindow((x, _y, w) => {
            if (w > 0) boundsRef.current = { left: x, width: w };
            updateFromPageX(pageX);
          });
        },
        onPanResponderMove: (e) => {
          updateFromPageX(e.nativeEvent.pageX);
        },
      }),
    []
  );

  const pct = ((year - 1) / 2499) * 100;

  return (
    <View
      ref={containerRef}
      style={[
        styles.scrubberContainer,
        Platform.OS === 'web' ? ({ cursor: 'pointer', userSelect: 'none', touchAction: 'none' } as any) : null,
      ]}
      onLayout={measureBounds}
      {...panResponder.panHandlers}
    >
      <View style={styles.scrubberTrack} pointerEvents="none">
        <View style={[styles.scrubberFill, { width: `${pct}%` }]} />
      </View>
      <View style={[styles.scrubberThumb, { left: `${pct}%` }]} pointerEvents="none" />
    </View>
  );
});

const styles = StyleSheet.create({
  scrubberContainer: {
    flex: 1,
    height: 26,
    justifyContent: 'center',
  },
  scrubberTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(232, 197, 123, 0.22)',
    overflow: 'hidden',
  },
  scrubberFill: {
    height: '100%',
    backgroundColor: COLORS.gold,
  },
  scrubberThumb: {
    position: 'absolute',
    width: 16,
    height: 16,
    marginLeft: -8,
    borderRadius: 8,
    backgroundColor: COLORS.gold,
    borderWidth: 2,
    borderColor: COLORS.obsidian,
  },
});
