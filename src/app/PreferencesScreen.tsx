import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const ENERGY = ['Low', 'Medium', 'High'] as const;
const DEXTERITY = ['Limited', 'Moderate', 'Full'] as const;
const PRECISION = ['Low', 'Medium', 'High'] as const;
const ALLERGIES = ['Dairy', 'Gluten', 'Nuts', 'Shellfish', 'Eggs', 'Soy'] as const;

export default function PreferencesScreen() {
  const router = useRouter();
  const theme = useTheme();

  const [energy, setEnergy] = useState<(typeof ENERGY)[number]>('Medium');
  const [dexterity, setDexterity] =
    useState<(typeof DEXTERITY)[number]>('Moderate');
  const [precision, setPrecision] =
    useState<(typeof PRECISION)[number]>('Medium');
  const [allergies, setAllergies] = useState<string[]>([]);

  const toggleAllergy = (item: string) => {
    setAllergies((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item]
    );
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={[styles.backLabel, { color: theme.text }]}>Back</Text>
        </Pressable>

        <Text style={[styles.title, { color: theme.text }]}>Preferences</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          These options are for layout only and are not saved yet.
        </Text>

        <OptionGroup
          title="Energy Level"
          options={ENERGY}
          selected={energy}
          onSelect={setEnergy}
        />
        <OptionGroup
          title="Dexterity"
          options={DEXTERITY}
          selected={dexterity}
          onSelect={setDexterity}
        />
        <OptionGroup
          title="Precision Tolerance"
          options={PRECISION}
          selected={precision}
          onSelect={setPrecision}
        />

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Allergies
          </Text>
          <View style={styles.chipRow}>
            {ALLERGIES.map((item) => (
              <ChoiceChip
                key={item}
                label={item}
                selected={allergies.includes(item)}
                onPress={() => toggleAllergy(item)}
              />
            ))}
          </View>
        </View>

        <Pressable
          onPress={() => {}}
          style={[
            styles.saveButton,
            { backgroundColor: theme.backgroundSelected },
          ]}
        >
          <Text style={[styles.saveLabel, { color: theme.text }]}>
            Save (not wired yet)
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function OptionGroup<T extends string>({
  title,
  options,
  selected,
  onSelect,
}: {
  title: string;
  options: readonly T[];
  selected: T;
  onSelect: (value: T) => void;
}) {
  const theme = useTheme();

  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: theme.text }]}>{title}</Text>
      <View style={styles.chipRow}>
        {options.map((option) => (
          <ChoiceChip
            key={option}
            label={option}
            selected={selected === option}
            onPress={() => onSelect(option)}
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
  const theme = useTheme();

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected
            ? theme.backgroundSelected
            : theme.backgroundElement,
        },
      ]}
    >
      <Text style={[styles.chipLabel, { color: theme.text }]}>
        {selected ? `✓ ${label}` : label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.four,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: Spacing.two,
  },
  backLabel: {
    fontSize: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '600',
  },
  subtitle: {
    fontSize: 14,
    marginTop: -Spacing.two,
  },
  section: {
    gap: Spacing.two,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: 20,
  },
  chipLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  saveButton: {
    marginTop: Spacing.two,
    paddingVertical: Spacing.three,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
});
