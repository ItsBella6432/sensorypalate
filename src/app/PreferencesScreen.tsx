import { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

const ENERGY = ['Low', 'Medium', 'High'] as const;
const DEXTERITY = ['Limited', 'Moderate', 'Full'] as const;
const PRECISION = ['Low', 'Medium', 'High'] as const;
const ALLERGIES = ['Dairy', 'Gluten', 'Nuts', 'Shellfish', 'Eggs', 'Soy'] as const;

export default function PreferencesScreen() {
  const router = useRouter();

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
    <View style={styles.container}>
      <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
        <Text style={styles.backLabel}>← Back</Text>
      </TouchableOpacity>

      <Text style={styles.title}>Preferences</Text>
      <Text style={styles.subtitle}>
        These options are for layout only and are not saved yet.
      </Text>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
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
          <Text style={styles.sectionTitle}>Allergies</Text>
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

        <TouchableOpacity style={styles.saveButton} onPress={() => {}}>
          <Text style={styles.saveLabel}>Save (not wired yet)</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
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
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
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
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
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
  saveButton: {
    backgroundColor: '#1877f2',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  saveLabel: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
});
