import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../src/theme/ThemeProvider';

const TAB_BAR_HEIGHT = 64;

export default function TabsLayout() {
  const theme = useTheme();
  // Android draws edge-to-edge, so a fixed height leaves the labels under the
  // system gesture bar. The bar has to grow by the bottom inset itself.
  const { bottom } = useSafeAreaInsets();

  const icon = (name, focused) => (
    <Ionicons
      name={focused ? name : `${name}-outline`}
      size={22}
      color={focused ? theme.colors.primary : theme.colors.textMuted}
    />
  );

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.border,
          height: TAB_BAR_HEIGHT + bottom,
          paddingTop: 6,
          paddingBottom: 8 + bottom,
        },
        tabBarLabelStyle: { fontFamily: theme.fontFamilies.labelMedium, fontSize: 12 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Home', tabBarIcon: ({ focused }) => icon('home', focused) }}
      />
      <Tabs.Screen
        name="library"
        options={{ title: 'Library', tabBarIcon: ({ focused }) => icon('book', focused) }}
      />
      <Tabs.Screen
        name="planner"
        options={{ title: 'Planner', tabBarIcon: ({ focused }) => icon('calendar', focused) }}
      />
      <Tabs.Screen
        name="progress"
        options={{ title: 'Progress', tabBarIcon: ({ focused }) => icon('trending-up', focused) }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profile', tabBarIcon: ({ focused }) => icon('person-circle', focused) }}
      />
    </Tabs>
  );
}
