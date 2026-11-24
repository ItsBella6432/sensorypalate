import { ScrollView, StyleSheet, Switch, TouchableOpacity } from 'react-native';
import { Stack, useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useAccessibility } from '@/accessibility/accessibility-context';

const SIZES = [
  { label: 'Default', value: 1 },
  { label: 'Large', value: 1.25 },
  { label: 'Extra large', value: 1.5 },
] as const;

export default function AccessibilityScreen() {
  const router = useRouter();
  const { fontScale, setFontScale, highContrast, setHighContrast, reset } =
    useAccessibility();

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: 'Accessibility' }} />
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => router.back()}
        >
          <ThemedText type="linkPrimary">← Back</ThemedText>
        </TouchableOpacity>

        <ThemedText type="title" accessibilityRole="header">
          Accessibility
        </ThemedText>

        <ThemedText accessibilityRole="header">Our commitment</ThemedText>
        <ThemedText themeColor="textSecondary">
          SensoryPalate is built to make cooking more manageable for people with
          chronic day-to-day physical and sensory needs. Accessibility is part
          of the core of the app, not an add-on. We are working toward meeting
          WCAG 2.2 AA. This app is still in development, so some areas may not
          meet that standard yet.
        </ThemedText>

        <ThemedText accessibilityRole="header">
          What we support today
        </ThemedText>
        <ThemedText themeColor="textSecondary">
          Adjustable text size, a high contrast mode, large touch targets, and
          screen reader labels on buttons and controls.
        </ThemedText>

        <ThemedText accessibilityRole="header">Known gaps</ThemedText>
        <ThemedText themeColor="textSecondary">
          Not every screen has been tested with a screen reader; recipe allergen
          information has not been verified.
        </ThemedText>

        <ThemedText accessibilityRole="header">Settings</ThemedText>

        <ThemedText>Text size</ThemedText>
        <ThemedView style={styles.row}>
          {SIZES.map((size) => (
            <TouchableOpacity
              key={size.value}
              accessibilityRole="radio"
              accessibilityState={{ selected: fontScale === size.value }}
              accessibilityLabel={`Text size: ${size.label}`}
              onPress={() => setFontScale(size.value)}
              style={[
                styles.option,
                fontScale === size.value && styles.optionOn,
              ]}
            >
              <ThemedText>{size.label}</ThemedText>
            </TouchableOpacity>
          ))}
        </ThemedView>

        <ThemedView style={styles.row}>
          <ThemedText>High contrast</ThemedText>
          <Switch
            accessibilityLabel="High contrast mode"
            value={highContrast}
            onValueChange={setHighContrast}
          />
        </ThemedView>

        <TouchableOpacity accessibilityRole="button" onPress={reset}>
          <ThemedText type="linkPrimary">Reset to defaults</ThemedText>
        </TouchableOpacity>

        <ThemedText type="small" themeColor="textSecondary">
          Questions or problems? We&#39;d love to hear from you! Contact us at
          sensorypalate@case.edu.
        </ThemedText>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    paddingHorizontal: 26,
    paddingTop: 70,
    paddingBottom: 40,
    gap: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionOn: { borderColor: '#3b78e7' },
});
