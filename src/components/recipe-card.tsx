import { StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';

import { useCooking } from '@/cooking/cooking-context';
import { completedCount, isFinished } from '@/lib/cooking-session';
import {
  missingIngredientLabel,
  requiredIngredients,
  type IngredientCoverage,
} from '@/lib/fridge-match';
import type { StoredRecipe } from '@/lib/recipes';

import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

export function RecipeCard({
  recipe,
  coverage,
}: {
  recipe: StoredRecipe;
  coverage?: IngredientCoverage;
}) {
  const router = useRouter();
  const cooking = useCooking();
  const session = cooking.sessionFor(recipe.id);
  const totalMinutes = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0); // resolving null check
  const required = coverage ? requiredIngredients(coverage) : null;
  const missing =
    coverage && required && required.missing.length > 0
      ? missingIngredientLabel(coverage)
      : null;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={
        missing
          ? `View recipe: ${recipe.title}. ${missing}`
          : `View recipe: ${recipe.title}`
      }
      onPress={() =>
        router.push({
          pathname: '/Recipe/[recipeID]',
          params: { recipeID: recipe.id },
        })
      }
    >
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText style={styles.title}>{recipe.title}</ThemedText>
        {!!recipe.overview && (
          <ThemedText numberOfLines={3} themeColor="textSecondary">
            {recipe.overview}
          </ThemedText>
        )}
        {!(
          recipe.allergy_free &&
          !!recipe.difficulty &&
          !!recipe.energy &&
          !!recipe.dexterity &&
          !!recipe.precision &&
          recipe.chopping !== null
        ) && <ThemedText type="small">Suitability not verified</ThemedText>}
        {session && (
          <ThemedText type="smallBold">
            {isFinished(session)
              ? 'All steps done'
              : `${session.paused ? 'Paused' : 'In progress'} · step ${
                  session.currentIndex + 1
                } of ${session.stepCount} · ${completedCount(session)} done`}
          </ThemedText>
        )}
        {missing ? (
          <ThemedText type="smallBold">{missing}</ThemedText>
        ) : required &&
          required.matched.length + required.missing.length > 0 ? (
          <ThemedText type="smallBold">You have every ingredient</ThemedText>
        ) : null}
        <ThemedText type="small" themeColor="textSecondary">
          {recipe.ingredients.length} ingredients · {recipe.steps.length} steps
          {totalMinutes > 0 ? ` · ${totalMinutes} minutes` : ''}
          {required && required.matched.length + required.missing.length > 0
            ? ` · ${required.matched.length} of ${
                required.matched.length + required.missing.length
              } on hand`
            : ''}
        </ThemedText>
        {recipe.ingredients.slice(0, 4).map((ingredient, index) => (
          <ThemedText key={`${recipe.id}-${index}`} themeColor="textSecondary">
            • {ingredient}
          </ThemedText>
        ))}
        {recipe.ingredients.length > 4 && (
          <ThemedText type="small">View all ingredients and steps →</ThemedText>
        )}
      </ThemedView>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, marginBottom: 16, borderRadius: 14, gap: 8 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '600' },
});
