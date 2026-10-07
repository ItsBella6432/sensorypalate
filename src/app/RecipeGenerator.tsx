import { ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

import { RecipeCard } from '@/components/recipe-card';

import { Styles } from '@/constants/theme';
import { useUserPreferences } from '@/preferences/preferences-context';
import {
  formatPreferencesSummary,
  recipeMatchesPreferences,
} from '@/preferences/recipe-filter';

const recipeIDs: uuid[] = [1, 2, 3]; // to be gotten from backend

export default function RecipeGenerator() {
  const router = useRouter();
  const { preferences, recipeFilter } = useUserPreferences();

  // When recipes include preference tags, pass those tags instead of {}.
  const visibleRecipeIDs = recipeIDs.filter(() =>
    recipeMatchesPreferences({}, preferences)
  );

  return (
    <ThemedView style={Styles.container}>
      <title>Recipe Generator (Sensory Palate)</title>
      <TouchableOpacity onPress={() => router.push('/')} style={Styles.backButton}>
        <ThemedText style={Styles.backLabel}>← Back</ThemedText>
      </TouchableOpacity>

      <ThemedText type="title" style={Styles.header}>Recipes</ThemedText>
      <ThemedText themeColor="textSecondary">
        {preferences
          ? formatPreferencesSummary(preferences)
          : 'No saved preferences yet. Showing all recipes.'}
      </ThemedText>
      {recipeFilter ? (
        <ThemedText themeColor="textSecondary">
          Filter ready: exclude{' '}
          {recipeFilter.excludeAllergens.join(', ') || 'no allergens'}
        </ThemedText>
      ) : null}
      <ScrollView>
        {visibleRecipeIDs.map((id) => (
          <RecipeCard key={id} recipeID={id} />
        ))}
      </ScrollView>
    </ThemedView>
  );
}
