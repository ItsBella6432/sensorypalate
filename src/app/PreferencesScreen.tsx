import { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import {
  DEFAULT_USER_PREFERENCES,
  useUserPreferences,
} from '@/preferences/preferences-context';
import { formatPreferencesSummary } from '@/preferences/recipe-filter';
import {
  ALLERGY_OPTIONS,
  PREFERENCE_SCALE,
  type Allergy,
  type PreferenceScale,
  type UserPreferences,
} from '@/preferences/types';

export default function PreferencesScreen() {
  const router = useRouter();
  const { preferences, savePreferences, isReady } = useUserPreferences();

  const [draft, setDraft] = useState<UserPreferences>(
    DEFAULT_USER_PREFERENCES
  );
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isReady && preferences) {
      setDraft(preferences);
    }
  }, [isReady, preferences]);

  const toggleAllergy = (item: Allergy) => {
    setDraft((prev) => ({
      ...prev,
      allergies: prev.allergies.includes(item)
        ? prev.allergies.filter((allergy) => allergy !== item)
        : [...prev.allergies, item],
    }));
    setSaveMessage(null);
  };

  const updateDraft = <K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setSaveMessage(null);
  };

  const persistDraft = async () => {
    await savePreferences(draft);
    setSaveMessage('Preferences saved.');
  };

  const onSave = async () => {
    await persistDraft();
  };

  const onContinue = async () => {
    await persistDraft();
    router.push('/RecipeGenerator');
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
        <Text style={styles.backLabel}>← Back</Text>
      </TouchableOpacity>

      <Text style={styles.title}>Preferences</Text>
      <Text style={styles.subtitle}>
        Choose what cooking should feel like for you. These will be used to
        filter recipes later.
      </Text>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Currently selected</Text>
          <Text style={styles.summaryValue}>
            {formatPreferencesSummary(draft)}
          </Text>
          {preferences ? (
            <Text style={styles.savedNote}>
              Last saved: {formatPreferencesSummary(preferences)}
            </Text>
          ) : (
            <Text style={styles.savedNote}>Nothing saved yet.</Text>
          )}
          {saveMessage ? (
            <Text style={styles.saveMessage}>{saveMessage}</Text>
          ) : null}
        </View>

        <ScaleGroup
          title="Energy Level"
          value={draft.energyLevel}
          onChange={(value) => updateDraft('energyLevel', value)}
        />
        <ScaleGroup
          title="Dexterity"
          value={draft.dexterity}
          onChange={(value) => updateDraft('dexterity', value)}
        />
        <ScaleGroup
          title="Precision Tolerance"
          value={draft.precisionTolerance}
          onChange={(value) => updateDraft('precisionTolerance', value)}
        />

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Allergies</Text>
          <View style={styles.chipRow}>
            {ALLERGY_OPTIONS.map((item) => (
              <ChoiceChip
                key={item}
                label={item}
                selected={draft.allergies.includes(item)}
                onPress={() => toggleAllergy(item)}
              />
            ))}
          </View>
        </View>

        <View style={styles.buttonRow}>
          <TouchableOpacity style={styles.saveButton} onPress={onSave}>
            <Text style={styles.saveLabel}>Save</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.continueButton} onPress={onContinue}>
            <Text style={styles.continueLabel}>Continue</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

function ScaleGroup({
  title,
  value,
  onChange,
}: {
  title: string;
  value: PreferenceScale;
  onChange: (value: PreferenceScale) => void;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.scaleHint}>1 is lowest · 10 is highest</Text>
      <View style={styles.chipRow}>
        {PREFERENCE_SCALE.map((level) => (
          <ChoiceChip
            key={level}
            label={String(level)}
            selected={value === level}
            onPress={() => onChange(level)}
          />
        ))}
      </View>
    </View>
  );
}

function ChoiceChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>
        {selected ? `✓ ${label}` : label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#05070a',
    paddingHorizontal: 24,
    paddingTop: 50,
  },
  backButton: {
    alignSelf: 'flex-start',
    marginBottom: 16,
  },
  backLabel: {
    color: '#4da3ff',
    fontSize: 16,
    fontWeight: '600',
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 15,
    color: '#8d9bb0',
    marginBottom: 24,
  },
  content: {
    gap: 22,
    paddingBottom: 40,
  },
  summaryCard: {
    backgroundColor: '#0f141b',
    borderWidth: 1,
    borderColor: '#1d2733',
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  summaryLabel: {
    color: '#4da3ff',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  summaryValue: {
    color: '#ffffff',
    fontSize: 15,
    lineHeight: 22,
  },
  savedNote: {
    color: '#8d9bb0',
    fontSize: 13,
    lineHeight: 20,
  },
  saveMessage: {
    color: '#68adff',
    fontSize: 13,
    fontWeight: '600',
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  scaleHint: {
    fontSize: 13,
    color: '#8d9bb0',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  chip: {
    backgroundColor: '#0f141b',
    borderWidth: 1,
    borderColor: '#1d2733',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  chipSelected: {
    backgroundColor: '#132b4f',
    borderColor: '#1877f2',
  },
  chipLabel: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500',
  },
  chipLabelSelected: {
    color: '#68adff',
    fontWeight: '600',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  saveButton: {
    flex: 1,
    backgroundColor: '#0f141b',
    borderWidth: 1,
    borderColor: '#1877f2',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveLabel: {
    color: '#68adff',
    fontSize: 16,
    fontWeight: '700',
  },
  continueButton: {
    flex: 1,
    backgroundColor: '#1877f2',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  continueLabel: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
});
