import { useCallback, useState } from 'react';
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
import { useAuth } from '@/components/supabase/auth-context';
import { useRecipeQuery } from '@/hooks/use-recipe-query';
import { fetchRecipes } from '@/lib/recipes';
import { requireSupabase } from '@/lib/supabase';
import { useUserPreferences } from '@/preferences/preferences-context';
import { formatPreferencesSummary } from '@/preferences/recipe-filter';

export default function RecipeGenerator() {
  const router = useRouter();
  const auth = useAuth();
  const {
    preferences,
    isReady,
    error: preferenceError,
    reload,
  } = useUserPreferences();
  const [browseAll, setBrowseAll] = useState(false);
  const userId = auth.session?.user.id;
  const loadRecipes = useCallback(
    (signal: AbortSignal) => {
      if (!browseAll && (auth.isLoading || !isReady))
        return Promise.resolve([]);
      if (!browseAll && (auth.error || preferenceError || !userId))
        return Promise.reject(
          new Error(
            auth.error ||
              preferenceError ||
              'Connect your session, or browse all recipes without filtering.'
          )
        );
      return fetchRecipes(
        requireSupabase(),
        signal,
        browseAll || !preferences ? 'all' : 'filtered'
      );
    },
    [
      browseAll,
      auth.isLoading,
      auth.error,
      isReady,
      preferenceError,
      userId,
      preferences,
    ]
  );
  const { data, loading, error, retry } = useRecipeQuery(loadRecipes);
  const pending = loading || (!browseAll && (auth.isLoading || !isReady));
  const effortFiltered = !!preferences && !browseAll;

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
              {effortFiltered
                ? 'Effort-filtered results: only recipes with known ratings within your saved limits. This is NOT an allergy-safe recommendation.'
                : 'Browsing all recipes without suitability filtering. Unknown ratings do not mean low effort or allergy-safe.'}{' '}
              Allergen safety has not been verified; saved allergies are not
              screened by this query.
            </ThemedText>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => setBrowseAll((value) => !value)}
            >
              <ThemedText type="linkPrimary">
                {browseAll
                  ? 'Use saved effort preferences'
                  : 'Browse all recipes (unverified)'}
              </ThemedText>
            </TouchableOpacity>
            {!pending && !error && (
              <ThemedText>{data?.length ?? 0} recipes</ThemedText>
            )}
          </ThemedView>
        }
        ListEmptyComponent={
          pending ? (
            <ThemedView accessibilityLiveRegion="polite" style={styles.status}>
              <ActivityIndicator accessibilityLabel="Loading recipes" />
              <ThemedText>Loading recipes…</ThemedText>
            </ThemedView>
          ) : error ? (
            <ThemedView accessibilityLiveRegion="polite" style={styles.status}>
              <ThemedText>{error}</ThemedText>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => {
                  if (auth.error) auth.retry();
                  if (preferenceError) reload();
                  retry();
                }}
              >
                <ThemedText type="linkPrimary">Try again</ThemedText>
              </TouchableOpacity>
            </ThemedView>
          ) : (
            <ThemedText>
              {effortFiltered
                ? 'No recipes with known effort ratings match your preferences. You can browse all recipes without suitability filtering.'
                : 'No recipes available yet.'}
            </ThemedText>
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
