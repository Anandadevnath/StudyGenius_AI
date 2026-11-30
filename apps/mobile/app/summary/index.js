import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View, TextInput, Keyboard, ActivityIndicator, Pressable } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../src/components/Text';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';
import { IconButton } from '../../src/components/IconButton';
import { KeyPointCard } from '../../src/features/summary/KeyPointCard';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useAiStore } from '../../src/stores/aiStore';
import { useToast } from '../../src/components/Toast';

const PLACEHOLDER_CONTENT =
  'Paste your study notes, lecture text, or any text you want summarized here...\n\n' +
  'Example: "Raft is a consensus algorithm that ensures consistency across distributed nodes. ' +
  'It uses leader election with randomized timeouts (150-300ms) to prevent split votes. ' +
  'Log replication uses majority quorum (N/2+1) to commit entries before applying to the state machine."';

export default function SummaryScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { colors } = theme;
  const { showToast } = useToast();
  const { summary, status, error, generateSummary, saveSummary, clear } = useAiStore();
  const { title: noteTitle, content: noteContent } = useLocalSearchParams();

  const [inputContent, setInputContent] = useState(noteContent ?? '');
  const [inputTitle, setInputTitle] = useState(noteTitle ?? '');
  const [style, setStyle] = useState('concise');

  const handleGenerate = useCallback(async () => {
    Keyboard.dismiss();
    if (!inputContent.trim()) {
      showToast({ tone: 'error', title: 'Missing content', message: 'Please enter study material to summarize.' });
      return;
    }
    try {
      await generateSummary({ content: inputContent.trim(), title: inputTitle.trim() || undefined, style });
      showToast({ tone: 'success', title: 'Summary ready', message: 'Your AI summary has been generated.' });
    } catch (_e) {
      // Error toast shown by store
    }
  }, [inputContent, inputTitle, style, generateSummary, showToast]);

  const handleClear = useCallback(() => {
    clear();
    setInputContent('');
    setInputTitle('');
    showToast({ tone: 'info', title: 'Cleared', message: 'Start a new summary.' });
  }, [clear, showToast]);

  const handleRetry = useCallback(() => {
    handleGenerate();
  }, [handleGenerate]);

  // Empty state: no summary yet, show input form
  if (status === 'idle' && !summary) {
    return (
      <Screen edges={['top']}>
        <View style={styles.topBar}>
          <IconButton name="arrow-back" onPress={() => router.back()} label="Go back" />
          <Text variant="headlineSm" color={colors.textHeading} style={styles.flex}>
            AI Summary
          </Text>
          <IconButton name="person" variant="primary" label="Profile" />
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Card style={styles.inputCard}>
            <Text variant="title" color={colors.textHeading} style={styles.inputTitle}>
              Study Material
            </Text>
            <Text variant="bodySm" color={colors.textMuted} style={styles.inputHint}>
              Paste notes, lecture text, or any content you want summarized. AI-generated content should be checked against your original material.
            </Text>

            <TextInput
              style={[
                styles.textArea,
                { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textHeading },
              ]}
              value={inputContent}
              onChangeText={setInputContent}
              placeholder={PLACEHOLDER_CONTENT}
              placeholderTextColor={colors.textMuted}
              multiline
              minHeight={200}
              maxHeight={400}
              autoCapitalize="sentences"
            />

            <View style={styles.titleRow}>
              <Text variant="labelSm" color={colors.textBody} style={styles.titleLabel}>
                Title (optional)
              </Text>
              <TextInput
                style={[styles.titleInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textHeading }]}
                value={inputTitle}
                onChangeText={setInputTitle}
                placeholder="e.g., Lecture 8: Consensus Protocols"
                autoCapitalize="words"
              />
            </View>

            <View style={styles.styleRow}>
              <Text variant="labelSm" color={colors.textBody}>Style</Text>
              <View style={styles.styleSegmented}>
                <Pressable
                  style={[
                    styles.styleButton,
                    style === 'concise' && styles.styleButtonActive,
                    { backgroundColor: style === 'concise' ? colors.primary : colors.surface },
                  ]}
                  onPress={() => setStyle('concise')}
                >
                  <Text variant="labelSm" color={style === 'concise' ? '#fff' : colors.textHeading}>Concise</Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.styleButton,
                    style === 'comprehensive' && styles.styleButtonActive,
                    { backgroundColor: style === 'comprehensive' ? colors.primary : colors.surface },
                  ]}
                  onPress={() => setStyle('comprehensive')}
                >
                  <Text variant="labelSm" color={style === 'comprehensive' ? '#fff' : colors.textHeading}>Comprehensive</Text>
                </Pressable>
              </View>
            </View>

            <Button label="Generate Summary" icon="sparkles" loading={status === 'loading'} onPress={handleGenerate} />
          </Card>

          <Card style={styles.noteCard}>
            <Text variant="labelSm" color={colors.aiAccent} style={styles.aiNoteLabel}>
              AI-generated content
            </Text>
            <Text variant="bodySm" color={colors.textBody}>
              This summary is generated by AI and may contain inaccuracies. Always verify against your original study material.
            </Text>
          </Card>
        </ScrollView>
      </Screen>
    );
  }

  // Loading state
  if (status === 'loading') {
    return (
      <Screen edges={['top']}>
        <View style={styles.topBar}>
          <IconButton name="arrow-back" onPress={() => router.back()} label="Go back" />
          <Text variant="headlineSm" color={colors.textHeading} style={styles.flex}>
            AI Summary
          </Text>
          <IconButton name="person" variant="primary" label="Profile" />
        </View>

        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text variant="body" color={colors.textMuted} style={styles.loadingText}>
            Generating your summary...
          </Text>
        </View>
      </Screen>
    );
  }

  // Error state
  if (status === 'error') {
    return (
      <Screen edges={['top']}>
        <View style={styles.topBar}>
          <IconButton name="arrow-back" onPress={() => router.back()} label="Go back" />
          <Text variant="headlineSm" color={colors.textHeading} style={styles.flex}>
            AI Summary
          </Text>
          <IconButton name="person" variant="primary" label="Profile" />
        </View>

        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.danger} />
          <Text variant="title" color={colors.danger} style={styles.errorTitle}>
            Couldn&apos;t generate summary
          </Text>
          <Text variant="body" color={colors.textBody} style={styles.errorText}>
            {error}
          </Text>
          <View style={styles.errorActions}>
            <Button variant="secondary" label="Edit Content" onPress={() => clear()} />
            <Button label="Try Again" icon="refresh" onPress={handleRetry} />
          </View>
        </View>
      </Screen>
    );
  }

  // Success state: render the summary
  const s = summary;

  return (
    <Screen edges={['top']}>
      <View style={styles.topBar}>
        <IconButton name="arrow-back" onPress={() => router.back()} label="Go back" />
        <Text variant="headlineSm" color={colors.textHeading} style={styles.flex}>
          AI Summary
        </Text>
        <IconButton name="person" variant="primary" label="Profile" />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* AI-generated badge header */}
        <Card style={[{ backgroundColor: colors.aiAccentSoft }, styles.aiBadgeCard]}>
          <View style={styles.aiBadgeRow}>
            <Ionicons name="sparkles" size={18} color={colors.aiAccent} />
            <Text variant="labelSm" color={colors.aiAccent} style={styles.aiBadgeText}>
              AI-generated \u2014 verify against your notes
            </Text>
          </View>
        </Card>

        {/* Summary header with title */}
        <View style={styles.headerBlock}>
          <Text variant="headlineSm" color={colors.textHeading}>{s.title}</Text>
          <Text variant="labelSm" color={colors.textMuted}>
            Style: {style.charAt(0).toUpperCase() + style.slice(1)}
          </Text>
        </View>

        {/* Executive Summary */}
        <Card style={styles.summaryCard}>
          <Text variant="title" color={colors.textHeading} style={styles.sectionTitle}>
            Executive Summary
          </Text>
          <Text variant="body" color={colors.textBody} style={styles.execText}>
            {s.executiveSummary}
          </Text>
        </Card>

        {/* Key Points */}
        <View style={styles.keyHead}>
          <Text variant="headlineSm" color={colors.textHeading}>
            \u2666 Key Concepts
          </Text>
          <Text variant="labelSm" color={colors.textMuted}>
            {s.keyPoints.length} points
          </Text>
        </View>

        {s.keyPoints.map((p) => (
          <KeyPointCard key={p.n} point={p} />
        ))}

        {/* Definition */}
        {s.definition ? (
          <Card style={[{ backgroundColor: colors.aiHighlightSoft }, styles.defCard]}>
            <Text variant="labelSm" color={colors.aiHighlight} style={styles.defLabel}>
              Highlighted Definition
            </Text>
            <Text variant="title" color={colors.textHeading}>{s.definition.term}</Text>
            <Text variant="body" color={colors.textBody}>{s.definition.body}</Text>
          </Card>
        ) : null}
      </ScrollView>

      <View
        style={[
          styles.footer,
          { backgroundColor: colors.background, borderTopColor: colors.border },
        ]}
      >
        <Button label="Generate AI Quiz" icon="help-circle-outline" onPress={() => router.push('/quiz')} />
        <View style={styles.footerRow}>
          <Button
            label="Save Summary"
            variant="secondary"
            icon="bookmark-outline"
            style={styles.flex}
            onPress={async () => {
              try {
                const { title } = await saveSummary();
                showToast({ tone: 'success', title: 'Saved', message: `Summary "${title}" saved to your library.` });
              } catch (e) {
                showToast({ tone: 'error', title: 'Save failed', message: e?.message || 'Could not save summary.' });
              }
            }}
          />
          <Button
            label="New Summary"
            variant="outline"
            icon="add-outline"
            fullWidth={false}
            onPress={handleClear}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 160, gap: 16 },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  loadingText: { textAlign: 'center' },
  errorContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  errorTitle: { textAlign: 'center' },
  errorText: { textAlign: 'center', maxWidth: 300 },
  errorActions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  inputCard: { gap: 16 },
  inputTitle: { marginBottom: 4 },
  inputHint: { marginBottom: 12 },
  textArea: {
    minHeight: 200,
    maxHeight: 400,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 15,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  titleRow: { gap: 12, marginTop: 8 },
  titleLabel: { marginRight: 8 },
  titleInput: {
    flex: 1,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    fontSize: 15,
  },
  styleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 },
  styleSegmented: { flexDirection: 'row', gap: 8, borderRadius: 8, padding: 4 },
  styleButton: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 6 },
  styleButtonActive: {},
  noteCard: { gap: 6 },
  aiNoteLabel: { fontWeight: '600' },
  aiBadgeCard: { marginTop: -8 },
  aiBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  aiBadgeText: { flex: 1 },
  headerBlock: { gap: 4, paddingHorizontal: 4 },
  summaryCard: { gap: 8 },
  sectionTitle: { marginBottom: 4 },
  execText: { lineHeight: 22 },
  keyHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  defCard: { gap: 6 },
  defLabel: { letterSpacing: 0.6, textTransform: 'uppercase' },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    gap: 10,
    borderTopWidth: 1,
  },
  footerRow: { flexDirection: 'row', gap: 10 },
});