import { StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';

import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';
import type { StoredRecipe } from '@/lib/recipes';

export function RecipeCard({ recipe }: { recipe: StoredRecipe }) {
  const router = useRouter();
  const totalMinutes = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0); // resolving null check

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`View recipe: ${recipe.title}`}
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
        {
          !(recipe.allergy_free && !!recipe.difficulty && !!recipe.energy && !!recipe.dexterity && !!recipe.precision && (recipe.chopping!==null)) &&
          <ThemedText type="small">Suitability not verified</ThemedText>
        }
        <ThemedText type="small" themeColor="textSecondary">
          {recipe.ingredients.length} ingredients · {recipe.steps.length} steps
          {totalMinutes > 0 ? ` · ${totalMinutes} minutes` : ''}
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
