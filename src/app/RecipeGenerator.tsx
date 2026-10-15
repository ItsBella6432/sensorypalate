import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { RecipeCard } from '@/components/recipe-card';
import { useRecipeQuery } from '@/hooks/use-recipe-query';
import { fetchRecipes } from '@/lib/recipes';
import { requireSupabase } from '@/lib/supabase';
import { useUserPreferences } from '@/preferences/preferences-context';
import { formatPreferencesSummary } from '@/preferences/recipe-filter';

const loadRecipes = (signal: AbortSignal) =>
  fetchRecipes(requireSupabase(), signal);

export default function RecipeGenerator() {
  const router = useRouter();
  const { preferences } = useUserPreferences();
  const { data, loading, error, retry } = useRecipeQuery(loadRecipes);

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: 'Recipes' }} />
      <FlatList
        data={data ?? []}
        keyExtractor={(recipe) => recipe.id}
        renderItem={({ item }) => <RecipeCard recipe={item} />}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <ThemedView style={styles.header}>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => router.push('/')}
            >
              <ThemedText type="linkPrimary">← Back</ThemedText>
            </TouchableOpacity>
            <ThemedText type="title">Recipes</ThemedText>
            <ThemedText themeColor="textSecondary">
              {preferences
                ? formatPreferencesSummary(preferences)
                : 'Browse recipes from our database.'}
            </ThemedText>
            <ThemedText themeColor="textSecondary">
              Browse only: allergy and accessibility suitability has not been
              verified. Saved preferences are not applied to this list.
            </ThemedText>
            {!loading && !error && (
              <ThemedText>{data?.length ?? 0} recipes</ThemedText>
            )}
          </ThemedView>
        }
        ListEmptyComponent={
          loading ? (
            <ThemedView accessibilityLiveRegion="polite" style={styles.status}>
              <ActivityIndicator accessibilityLabel="Loading recipes" />
              <ThemedText>Loading recipes…</ThemedText>
            </ThemedView>
          ) : error ? (
            <ThemedView accessibilityLiveRegion="polite" style={styles.status}>
              <ThemedText>{error}</ThemedText>
              <TouchableOpacity accessibilityRole="button" onPress={retry}>
                <ThemedText type="linkPrimary">Try again</ThemedText>
              </TouchableOpacity>
            </ThemedView>
          ) : (
            <ThemedText>No recipes available yet.</ThemedText>
          )
        }
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 26, paddingTop: 70, paddingBottom: 30 },
  header: { gap: 12, marginBottom: 20 },
  status: { gap: 12, paddingVertical: 24 },
});
