import { useCallback } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { RecipeCook } from '@/components/recipe-cook';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useFridgeItems } from '@/hooks/use-fridge-items';
import { useRecipeQuery } from '@/hooks/use-recipe-query';
import {
  matchRecipeToFridge,
  missingIngredientLabel,
  requiredIngredients,
} from '@/lib/fridge-match';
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
  const fridge = useFridgeItems();
  const coverage =
    recipe && !fridge.loading && !fridge.error
      ? matchRecipeToFridge(recipe.ingredients, fridge.items)
      : null;
  const required = coverage ? requiredIngredients(coverage) : null;
  const missingLines = new Set(required?.missing.map((item) => item.line) ?? []);
  const matchedLines = new Set(
    coverage?.matched.map((item) => item.line) ?? []
  );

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
            {!!recipe.allergy_free || (
              <ThemedView type="backgroundElement" style={styles.notice}>
                <ThemedText>
                  Allergy suitability has not been verified. Unknown ratings do
                  not mean allergy-safe.
                </ThemedText>
              </ThemedView>
            )}
            {!!recipe.difficulty &&
            !!recipe.energy &&
            !!recipe.dexterity &&
            !!recipe.precision &&
            recipe.chopping !== null ? (
              <ThemedView style={styles.facts}>
                <ThemedText themeColor="textSecondary" type="small">
                  Difficulty rating: {recipe.difficulty}
                </ThemedText>
                <ThemedText themeColor="textSecondary" type="small">
                  Energy required: {recipe.energy}
                </ThemedText>
                <ThemedText themeColor="textSecondary" type="small">
                  Dexterity required: {recipe.dexterity}
                </ThemedText>
                <ThemedText themeColor="textSecondary" type="small">
                  Precision required: {recipe.precision}
                </ThemedText>
                <ThemedText themeColor="textSecondary" type="small">
                  Chopping required: {recipe.chopping ? 'Yes' : 'No'}
                </ThemedText>
              </ThemedView>
            ) : (
              <ThemedView type="backgroundElement" style={styles.notice}>
                <ThemedText>
                  Performance requirements have not been verified. Unknown
                  ratings do not mean low-effort.
                </ThemedText>
              </ThemedView>
            )}
            {!!recipe.overview && <ThemedText>{recipe.overview}</ThemedText>}
            <ThemedText themeColor="textSecondary">
              Reported Time: Prep{' '}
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
            {coverage && required && required.missing.length > 0 && (
              <ThemedView type="backgroundElement" style={styles.notice}>
                <ThemedText>{missingIngredientLabel(coverage)}</ThemedText>
              </ThemedView>
            )}
            {required &&
              required.missing.length === 0 &&
              required.matched.length > 0 && (
                <ThemedView type="backgroundElement" style={styles.notice}>
                  <ThemedText>
                    You have every ingredient for this recipe. Salt, pepper,
                    water, oil, and cooking spray are not required.
                  </ThemedText>
                </ThemedView>
              )}
            {recipe.ingredients.length ? (
              recipe.ingredients.map((ingredient, index) => (
                <ThemedText key={`ingredient-${index}`}>
                  •{' '}
                  {missingLines.has(ingredient)
                    ? `Still need: ${ingredient}`
                    : matchedLines.has(ingredient)
                      ? `On hand: ${ingredient}`
                      : ingredient}
                </ThemedText>
              ))
            ) : (
              <ThemedText>No ingredients available.</ThemedText>
            )}
            <RecipeCook recipe={recipe} />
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
  facts: { gap: 4 },
});
