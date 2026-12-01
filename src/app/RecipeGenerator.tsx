import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Picker } from '@expo/ui/community/picker';
import { Stack, useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { RecipeCard } from '@/components/recipe-card';
import { useAuth } from '@/components/supabase/auth-context';
import { useFridgeItems } from '@/hooks/use-fridge-items';
import { useRecipeQuery } from '@/hooks/use-recipe-query';
import { useTheme } from '@/hooks/use-theme';
import { matchRecipeToFridge, withinMissingThreshold } from '@/lib/fridge-match';
import { fetchRecipes } from '@/lib/recipes';
import { requireSupabase } from '@/lib/supabase';
import { useUserPreferences } from '@/preferences/preferences-context';
import { formatPreferencesSummary } from '@/preferences/recipe-filter';
import { rankRecipes } from '@/lib/recipe-ranking';

// resolving null checks
type Nullable = number | null | undefined;

// Compares two optional numbers; missing values sort to the end.
function compareNullable(x: Nullable, y: Nullable): number {
  if (x == null && y == null) return 0;
  if (x == null) return 1;
  if (y == null) return -1;
  return x - y;
}

function totalMinutes(r: {
  prepMinutes?: Nullable;
  cookMinutes?: Nullable;
}): Nullable {
  return r.prepMinutes != null && r.cookMinutes != null
    ? r.prepMinutes + r.cookMinutes
    : null;
}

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
  const [sortBy, setSortBy] = useState('recommended');
  const [missingPercent, setMissingPercent] = useState(25);
  const theme = useTheme();
  const fridge = useFridgeItems();
  const setAllowance = (next: number) => {
    if (!Number.isFinite(next)) return;
    setMissingPercent(Math.min(100, Math.max(0, Math.round(next))));
  };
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
  const pending =
    loading ||
    (!browseAll && (fridge.loading || auth.isLoading || !isReady));
  const effortFiltered = !!preferences && !browseAll;

  const { coverageById, sortedRecipes, preferenceMatches } = useMemo(() => {
    const ranked =
      effortFiltered && preferences
        ? rankRecipes(data ?? [], preferences)
        : [...(data ?? [])];
    const coverageById = new Map(
      ranked.map((recipe) => [
        recipe.id,
        matchRecipeToFridge(recipe.ingredients, fridge.items),
      ])
    );
    const available = browseAll
      ? ranked
      : ranked.filter((recipe) => {
          const coverage = coverageById.get(recipe.id);
          return (
            coverage !== undefined &&
            withinMissingThreshold(coverage, missingPercent)
          );
        });
    const sortedRecipes = [...available].sort((a, b) => {
      switch (sortBy) {
        case 'n':
          return (a.title ?? '').localeCompare(b.title ?? '');
        case 'd':
          return compareNullable(a.difficulty, b.difficulty);
        case 'e':
          return compareNullable(a.energy, b.energy);
        case 'p':
          return compareNullable(a.precision, b.precision);
        case 'pt':
          return compareNullable(a.prepMinutes, b.prepMinutes);
        case 'ct':
          return compareNullable(a.cookMinutes, b.cookMinutes);
        case 'tt':
          return compareNullable(totalMinutes(a), totalMinutes(b));
        default:
          return 0;
      }
    });
    return { coverageById, sortedRecipes, preferenceMatches: ranked.length };
  }, [
    browseAll,
    data,
    effortFiltered,
    fridge.items,
    missingPercent,
    preferences,
    sortBy,
  ]);

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: 'Recipes' }} />
      <FlatList
        data={sortedRecipes ?? []}
        keyExtractor={(recipe) => recipe.id}
        renderItem={({ item }) => (
          <RecipeCard
            recipe={item}
            coverage={
              fridge.loading || fridge.error
                ? undefined
                : coverageById.get(item.id)
            }
          />
        )}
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
                ? 'Recipes with known ratings within your saved limits. When allergies are selected, recipes with incomplete allergen annotations are excluded.'
                : 'Browsing all recipes without suitability filtering. Unknown ratings do not mean low effort or allergy-safe.'}{' '}
              {browseAll
                ? 'Every recipe stays in this list. Missing fridge ingredients are still noted on each recipe. Salt, pepper, water, oil, and cooking spray are not counted.'
                : `Recipes stay listed when at most ${missingPercent}% of their ingredients are missing. That allowance rounds up, so one missing ingredient still fits a short recipe. Salt, pepper, water, oil, and cooking spray are not counted.`}{' '}
              Check ingredient labels and substitutions; these results do not guarantee allergy safety.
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
            {!browseAll && (
              <View>
                <ThemedText>Missing ingredient allowance</ThemedText>
                <ThemedText themeColor="textSecondary">
                  At 0%, a recipe appears only when every ingredient is already
                  in your fridge, aside from salt, pepper, water, oil, and
                  cooking spray.
                </ThemedText>
                <View style={styles.allowanceRow}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Lower missing ingredient allowance by 5 percent"
                    onPress={() => setAllowance(missingPercent - 5)}
                    style={styles.allowanceButton}
                  >
                    <ThemedText type="linkPrimary">−5%</ThemedText>
                  </TouchableOpacity>
                  <TextInput
                    accessibilityLabel="Missing ingredient allowance percent"
                    keyboardType="number-pad"
                    value={String(missingPercent)}
                    onChangeText={(text) =>
                      setAllowance(Number(text.replace(/[^0-9]/g, '') || '0'))
                    }
                    style={[
                      styles.allowanceInput,
                      {
                        color: theme.text,
                        backgroundColor: theme.backgroundElement,
                      },
                    ]}
                  />
                  <ThemedText accessibilityElementsHidden importantForAccessibility="no">
                    %
                  </ThemedText>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Raise missing ingredient allowance by 5 percent"
                    onPress={() => setAllowance(missingPercent + 5)}
                    style={styles.allowanceButton}
                  >
                    <ThemedText type="linkPrimary">+5%</ThemedText>
                  </TouchableOpacity>
                </View>
              </View>
            )}
            <ThemedText themeColor="textSecondary">Sort by:</ThemedText>
            {sortBy === 'recommended' && (
              <ThemedText themeColor="textSecondary">
                {effortFiltered ? 'Lower energy, dexterity and precision demands relative to your limits appear first. Ratings are project estimates based on recipe instructions; individual effort may differ.' : 'Use saved preferences to enable personalized ranking.'}
              </ThemedText>
            )}
            <Picker
              selectedValue={sortBy}
              onValueChange={(value) => setSortBy(value)}
            >
              <Picker.Item label="Lower relative effort" value="recommended" />
              <Picker.Item label="Name" value="n" />
              <Picker.Item label="Difficulty" value="d" />
              <Picker.Item label="Energy" value="e" />
              <Picker.Item label="Precision" value="p" />
              <Picker.Item label="Prep Time" value="pt" />
              <Picker.Item label="Cook Time" value="ct" />
              <Picker.Item label="Total Time" value="tt" />
            </Picker>
            {!pending && !error && (browseAll || !fridge.error) && (
              <ThemedText>{sortedRecipes.length} recipes</ThemedText>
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
                  fridge.reload();
                  retry();
                }}
              >
                <ThemedText type="linkPrimary">Try again</ThemedText>
              </TouchableOpacity>
            </ThemedView>
          ) : !browseAll && fridge.error ? (
            <ThemedView accessibilityLiveRegion="polite" style={styles.status}>
              <ThemedText>{fridge.error}</ThemedText>
              <TouchableOpacity accessibilityRole="button" onPress={fridge.reload}>
                <ThemedText type="linkPrimary">Try again</ThemedText>
              </TouchableOpacity>
            </ThemedView>
          ) : (
            <ThemedView style={styles.status}>
              <ThemedText>
                {preferenceMatches === 0
                  ? effortFiltered
                    ? 'No recipes have enough rating and allergen information to match your saved preferences. You can browse all recipes without suitability filtering.'
                    : 'No recipes available yet.'
                  : `No recipes fit a ${missingPercent}% missing-ingredient allowance. Raise the percentage to include recipes that need more ingredients, or add items in your fridge.`}
              </ThemedText>
              {!browseAll && preferenceMatches > 0 && (
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => router.push('/VirtualFridge')}
                >
                  <ThemedText type="linkPrimary">Open Virtual Fridge</ThemedText>
                </TouchableOpacity>
              )}
            </ThemedView>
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
  allowanceRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 },
  allowanceButton: { paddingVertical: 8 },
  allowanceInput: {
    minWidth: 64,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 18,
    textAlign: 'center',
  },
});
