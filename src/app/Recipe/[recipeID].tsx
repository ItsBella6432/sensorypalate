import { useCallback } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useRecipeQuery } from '@/hooks/use-recipe-query';
import { fetchRecipe } from '@/lib/recipes';
import { requireSupabase } from '@/lib/supabase';

export default function RecipeDetails() {
  const router = useRouter();
  const { recipeID } = useLocalSearchParams<{ recipeID?: string | string[] }>();
  const id = typeof recipeID === 'string' ? recipeID : '';
  const load = useCallback(
    (signal: AbortSignal) => fetchRecipe(requireSupabase(), id, signal),
    [id]
  );
  const { data: recipe, loading, error, retry } = useRecipeQuery(load);

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: recipe?.title ?? 'Recipe' }} />
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => router.push('/RecipeGenerator')}
        >
          <ThemedText type="linkPrimary">← More Recipes</ThemedText>
        </TouchableOpacity>
        {loading ? (
          <ThemedView accessibilityLiveRegion="polite" style={styles.section}>
            <ActivityIndicator accessibilityLabel="Loading recipe" />
            <ThemedText>Loading recipe…</ThemedText>
          </ThemedView>
        ) : error ? (
          <ThemedView accessibilityLiveRegion="polite" style={styles.section}>
            <ThemedText>{error}</ThemedText>
            <TouchableOpacity accessibilityRole="button" onPress={retry}>
              <ThemedText type="linkPrimary">Try again</ThemedText>
            </TouchableOpacity>
          </ThemedView>
        ) : !recipe ? (
          <ThemedText>Recipe not found.</ThemedText>
        ) : (
          <>
            <ThemedText type="title">{recipe.title}</ThemedText>
            {
              !!recipe.allergy_free ||
              <ThemedView type="backgroundElement" style={styles.notice}>
                <ThemedText>
                  Allergy suitability has not been verified.
                  Unknown ratings do not mean allergy-safe.
                </ThemedText>
              </ThemedView>
            }
            {(
              !!recipe.difficulty && !!recipe.energy && !!recipe.dexterity && !!recipe.precision && (recipe.chopping!==null) &&
              <ThemedText themeColor="textSecondary" type="small">
                  Difficulty Rating: {recipe.difficulty === null ? 'Unknown' : `${recipe.difficulty}`}{'\t\t\t'}
                  Energy Required: {recipe.energy === null ? 'Unknown' : `${recipe.energy}`}{'\t\t\t'}
                  Dexterity Required: {recipe.dexterity === null ? 'Unknown' : `${recipe.dexterity}`}{'\t\t\t'}
                  Precision Required: {recipe.precision === null ? 'Unknown' : `${recipe.precision}`}{'\t\t\t'}
                  Chopping Required: {recipe.chopping === null ? 'Unknown' : (recipe.chopping ? 'Yes' : 'No')}
              </ThemedText> ) 
              ||
              <ThemedView type="backgroundElement" style={styles.notice}>
                <ThemedText>
                  Performance requirements have not been verified.
                  Unknown ratings do not mean low-effort.
                </ThemedText>
              </ThemedView>
            }
            {!!recipe.overview && <ThemedText>{recipe.overview}</ThemedText>}
            <ThemedText themeColor="textSecondary">
              Reported Time:{' '} Prep{' '}
              {recipe.prepMinutes === null
                ? 'Unknown'
                : `${recipe.prepMinutes} min`}
              {' · '}Cook{' '}
              {recipe.cookMinutes === null
                ? 'Unknown'
                : `${recipe.cookMinutes} min`}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Extra chilling, marinating or resting may apply. Read all steps.
            </ThemedText>
            <ThemedText type="subtitle">Ingredients</ThemedText>
            {recipe.ingredients.length ? (
              recipe.ingredients.map((ingredient, index) => (
                <ThemedText key={`ingredient-${index}`}>
                  • {ingredient}
                </ThemedText>
              ))
            ) : (
              <ThemedText>No ingredients available.</ThemedText>
            )}
            <ThemedText type="subtitle">Directions</ThemedText>
            {recipe.steps.length ? (
              recipe.steps.map((step, index) => (
                <ThemedText key={`step-${index}`}>
                  {index + 1}. {step}
                </ThemedText>
              ))
            ) : (
              <ThemedText>No directions available.</ThemedText>
            )}
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    paddingHorizontal: 26,
    paddingTop: 70,
    paddingBottom: 30,
    gap: 16,
  },
  section: { gap: 12, paddingVertical: 24 },
  notice: { padding: 16, borderRadius: 12 },
});
