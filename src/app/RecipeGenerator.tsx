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

import { requireSupabase, supabase } from '@/lib/supabase';

// TODO: get from database based on preferences
const recipeIDs: string[] = ['1d55cb03-d437-4570-9efc-7ba2d144c18f', '22c5f420-d50d-45b4-980e-be94599169d3', '54783d35-baeb-482b-b52c-af51a0db173d', 'ada54d0d-c5f0-4756-b919-5b7c2ef7e496','00000000-0000-0000-0000-000000000000'];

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
