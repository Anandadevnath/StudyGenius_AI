import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '../../components/Text';
import { Button } from '../../components/Button';

/** Full-screen photo. Pinch to zoom works on iOS; Android shows it fitted. */
export function PhotoViewer({ visible, uri, title, onClose, onQuiz }) {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (visible) {
      setLoading(true);
      setFailed(false);
    }
  }, [visible, uri]);

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.root}>
        <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={onClose} hitSlop={12} style={styles.close} accessibilityRole="button" accessibilityLabel="Close photo">
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </Pressable>
          <Text variant="title" color="#FFFFFF" numberOfLines={1} style={styles.title}>
            {title}
          </Text>
        </View>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scroll}
          maximumZoomScale={4}
          minimumZoomScale={1}
          centerContent
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
        >
          {failed ? (
            <View style={styles.center}>
              <Ionicons name="image-outline" size={40} color="#94A3B8" />
              <Text variant="body" color="#CBD5E1">
                Could not load this photo.
              </Text>
            </View>
          ) : (
            <Image
              source={{ uri }}
              style={styles.image}
              resizeMode="contain"
              onLoadEnd={() => setLoading(false)}
              onError={() => {
                setLoading(false);
                setFailed(true);
              }}
              accessibilityIgnoresInvertColors
            />
          )}
          {loading ? <ActivityIndicator style={styles.spinner} size="large" color="#FFFFFF" /> : null}
        </ScrollView>
        {onQuiz ? (
          <View style={[styles.bottom, { paddingBottom: insets.bottom + 12 }]}>
            <Button label="Quiz me on this photo" icon="help-circle-outline" onPress={onQuiz} />
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  flex: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center' },
  image: { width: '100%', height: '100%', minHeight: 320 },
  spinner: { position: 'absolute', alignSelf: 'center' },
  center: { alignItems: 'center', gap: 10, padding: 24 },
  bottom: { paddingHorizontal: 16, paddingTop: 8 },
});

export default PhotoViewer;
