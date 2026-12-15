import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Text } from '../../components/Text';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';

const STEPS = ['Reading your notes…', 'Finding the key points…', 'Writing the summary…', 'Almost there…'];

/** Spinner with rotating progress text and a cancel button. */
export function SummaryLoading({ onCancel }) {
  const { colors } = useTheme();
  const [step, setStep] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 3500);
    return () => clearInterval(id);
  }, []);

  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text variant="title" color={colors.textHeading}>
        {STEPS[step]}
      </Text>
      <Text variant="bodySm" color={colors.textMuted}>
        This can take up to 30 seconds.
      </Text>
      <Button label="Cancel" variant="outline" fullWidth={false} onPress={onCancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
});

export default SummaryLoading;
