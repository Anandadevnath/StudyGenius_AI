import { StyleSheet, View } from 'react-native';

import { Text } from '../../components/Text';
import { Card } from '../../components/Card';
import { ProgressBar } from '../../components/ProgressBar';
import { useTheme } from '../../theme/ThemeProvider';

/** Floating upload progress card. `progress` is 0 to 100. */
export function UploadProgressBanner({ progress }) {
  const { colors } = useTheme();
  return (
    <Card style={styles.banner}>
      <View style={styles.header}>
        <Text variant="label" color={colors.textHeading}>
          Uploading...
        </Text>
        <Text variant="label" color={colors.textMuted} style={styles.percent}>
          {progress}%
        </Text>
      </View>
      <ProgressBar progress={progress / 100} height={6} />
    </Card>
  );
}

const styles = StyleSheet.create({
  banner: { position: 'absolute', bottom: 16, left: 16, right: 16, gap: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between' },
  percent: { fontVariant: ['tabular-nums'] },
});

export default UploadProgressBanner;
