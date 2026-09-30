import { ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

import { RecipeCard } from '@/components/recipe-card';

import { Styles } from '@/constants/theme';

const recipeIDs: uuid[] = [1, 2, 3]; // to be gotten from backend

export default function RecipeGenerator() {
  const router = useRouter();

  return (
    <ThemedView style={Styles.container}>
      <title>Recipe Generator (Sensory Palate)</title>
      <TouchableOpacity onPress={() => router.push('/')} style={Styles.backButton}>
        <ThemedText style={Styles.backLabel}>← Back</ThemedText>
      </TouchableOpacity>

      <ThemedText type="title" style={Styles.header}>Recipes</ThemedText>
      <ScrollView>
        {recipeIDs.map(id => (
          <RecipeCard key={id} recipeID={id}/> // display each recipe card
        ))}
      </ScrollView>
    </ThemedView>
  );

}