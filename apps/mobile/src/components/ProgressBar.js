import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';

export function ProgressBar({ progress = 0, color, height = 8, trackColor, style }) {
  const theme = useTheme();
  const clamped = Math.max(0, Math.min(1, progress));
  const fill = useRef(new Animated.Value(0)).current;

  // Width animates on layout, so the native driver is not an option here.
  useEffect(() => {
    Animated.timing(fill, {
      toValue: clamped,
      duration: 600,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [clamped, fill]);

  return (
    <View
      style={[
        styles.track,
        {
          height,
          borderRadius: height / 2,
          backgroundColor: trackColor ?? theme.colors.surfaceAlt,
        },
        style,
      ]}
    >
      <Animated.View
        style={{
          width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
          height: '100%',
          borderRadius: height / 2,
          backgroundColor: color ?? theme.colors.primary,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { overflow: 'hidden', width: '100%' },
});

export default ProgressBar;
