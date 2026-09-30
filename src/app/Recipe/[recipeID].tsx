import { ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

import { RecipeCard } from '@/components/recipe-card';

import { Spacing, Styles } from '@/constants/theme';

// temporary database placeholder
const recipeDB: Recipe[] = {1:{title:"Recipe One",overview:"This is the first recipe stored",ingredients:["Carrots","Peas","Potatoes","Another Ingredient"],steps:["Step 1","Step 2"]}, 2:{title:"Recipe Two"}, 3:{title:"Recipe Three",overview:"This is the third recipe"}};

export default function Recipe() {
  const router = useRouter();

  const id = useLocalSearchParams().recipeID;

  // TODO: get recipe from actual database
  const recipe = {};
  Object.assign(recipe,{ title: "Missing Recipe Title", overview: "Missing Recipe Description", ingredients: ["Missing Recipe Ingredients"], steps: ["Missing Recipe Steps"]},recipeDB[id]);

  return (
    <ThemedView style={[Styles.container, {justifyContent: 'flex-start'}]}>
      <title>{recipe.title.concat(' (Sensory Palate)')}</title>
      <TouchableOpacity onPress={() => router.push('/RecipeGenerator')} style={Styles.backButton}>
        <ThemedText style={Styles.backLabel}>← More Recipes</ThemedText>
      </TouchableOpacity>

      <ThemedText type='title' style={Styles.header}>{recipe.title}</ThemedText>
      <ThemedText>{recipe.overview}</ThemedText>
      <div>
        <ThemedText>Ingredients:</ThemedText>
        <ScrollView>
            {recipe.ingredients.map(ingredient => (
                <ThemedText themeColor="textSecondary" key={ingredient}>    {ingredient}</ThemedText>
            ))}
        </ScrollView>
        <ThemedText>Directions:</ThemedText>
        <ScrollView>
            {recipe.steps.map(step => (
                <ThemedText themeColor="textSecondary" key={step}>  1. {step}</ThemedText>
            ))}
        </ScrollView>
      </div>
    </ThemedView>
  );
}