import { useRouter } from 'expo-router';
import {
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { useCooking } from '@/cooking/cooking-context';
import { useUserPreferences } from '@/preferences/preferences-context';
import { formatPreferencesSummary } from '@/preferences/recipe-filter';
import { ThemedText } from '@/components/themed-text.tsx';

export default function HomeScreen() {
  const router = useRouter();
  const { preferences } = useUserPreferences();
  const { resumeTarget } = useCooking();

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* App branding */}
      <View>
        <Text style={styles.brand}>SENSORY PALATE</Text>

        <Text style={styles.title}>
          Cooking made{'\n'}
          <Text style={styles.highlight}>simpler for you.</Text>
        </Text>

        <Text style={styles.subtitle}>
          Personalize your cooking experience, manage your ingredients, and
          discover recipes that fit your needs.
        </Text>
      </View>

      {/* Main navigation */}
      <View style={styles.navigationSection}>
        {resumeTarget && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Continue cooking ${resumeTarget.title}, step ${resumeTarget.currentIndex + 1} of ${resumeTarget.stepCount}`}
            style={styles.card}
            onPress={() =>
              router.push({
                pathname: '/Recipe/[recipeID]',
                params: { recipeID: resumeTarget.recipeId },
              })
            }
          >
            <View style={styles.primaryButtonCopy}>
              <Text style={styles.cardTitle}>Continue cooking</Text>
              <Text style={styles.cardSubtitle}>
                {resumeTarget.paused ? 'Paused' : 'In progress'} ·{' '}
                {resumeTarget.title} · step {resumeTarget.currentIndex + 1} of{' '}
                {resumeTarget.stepCount}
              </Text>
            </View>
            <Text style={styles.cardArrow}>→</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => router.push('/PreferencesScreen')}
        >
          <View style={styles.primaryButtonCopy}>
            <Text style={styles.primaryButtonTitle}>
              {preferences ? 'Update Preferences' : 'Get Started'}
            </Text>
            <Text style={styles.primaryButtonSubtitle}>
              {preferences
                ? formatPreferencesSummary(preferences)
                : 'Set your preferences'}
            </Text>
          </View>

          <Text style={styles.primaryArrow}>→</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push('/VirtualFridge')}
        >
          <View>
            <Text style={styles.cardTitle}>Virtual Fridge</Text>
            <Text style={styles.cardSubtitle}>Add and manage ingredients</Text>
          </View>

          <Text style={styles.cardArrow}>→</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push('/RecipeGenerator')}
        >
          <View>
            <Text style={styles.cardTitle}>Browse Recipes</Text>
            <Text style={styles.cardSubtitle}>
              Find recipes that work for you
            </Text>
          </View>

          <Text style={styles.cardArrow}>→</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        accessibilityRole="link"
        onPress={() => router.push('/accessibility')}
      >
        <ThemedText type="linkPrimary">Accessibility settings</ThemedText>
      </TouchableOpacity>

      {/* Footer */}
      <Text style={styles.footer}>CSDS Capstone - Group 11 - Fall 2026</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#05070a',
    paddingHorizontal: 26,
    paddingTop: 70,
    paddingBottom: 30,
    justifyContent: 'space-between',
  },

  brand: {
    color: '#4da3ff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 28,
  },

  title: {
    color: '#ffffff',
    fontSize: 44,
    fontWeight: '800',
    lineHeight: 50,
    marginBottom: 18,
  },

  highlight: {
    color: '#1877f2',
  },

  subtitle: {
    color: '#8d9bb0',
    fontSize: 17,
    lineHeight: 26,
    maxWidth: 520,
  },

  navigationSection: {
    gap: 12,
  },

  primaryButton: {
    backgroundColor: '#1877f2',
    paddingVertical: 18,
    paddingHorizontal: 20,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  primaryButtonCopy: {
    flex: 1,
    paddingRight: 12,
  },

  primaryButtonTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 3,
  },

  primaryButtonSubtitle: {
    color: '#d7e8ff',
    fontSize: 13,
  },

  primaryArrow: {
    color: '#ffffff',
    fontSize: 24,
  },

  card: {
    backgroundColor: '#0f141b',
    borderWidth: 1,
    borderColor: '#1d2733',
    paddingVertical: 18,
    paddingHorizontal: 20,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  cardTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 3,
  },

  cardSubtitle: {
    color: '#748195',
    fontSize: 13,
  },

  cardArrow: {
    color: '#4da3ff',
    fontSize: 22,
  },

  footer: {
    color: '#536070',
    fontSize: 12,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
});
