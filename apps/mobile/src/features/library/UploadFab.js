import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { useTheme } from '../../theme/ThemeProvider';

/** Upload button that slides out of the way while the list scrolls down. */
export function UploadFab({ hidden, onPress }) {
  const theme = useTheme();
  const offset = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(offset, { toValue: hidden ? 1 : 0, duration: 200, useNativeDriver: true }).start();
  }, [hidden, offset]);

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <Animated.View
        style={{
          opacity: offset.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          transform: [{ translateY: offset.interpolate({ inputRange: [0, 1], outputRange: [0, 90] }) }],
        }}
        pointerEvents={hidden ? 'none' : 'auto'}
      >
        <Pressable
          style={({ pressed }) => [
            styles.fab,
            { backgroundColor: theme.colors.primary, transform: [{ scale: pressed ? 0.96 : 1 }] },
            theme.shadows.primary,
          ]}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel="Upload a note"
        >
          <Ionicons name="add-circle" size={22} color="#FFFFFF" />
          <Text variant="title" color="#FFFFFF">
            Upload note
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', bottom: 16, left: 0, right: 0, alignItems: 'center' },
  fab: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 22, height: 54, borderRadius: 27 },
});

export default UploadFab;
