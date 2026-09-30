import { ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

import { RecipeCard } from '@/components/recipe-card';

import { Spacing, Styles } from '@/constants/theme';

// temporary database placeholder
const recipeDB: Recipe[] = {1:{title:"Recipe One",overview:"This is the first recipe stored",ingredients:["Carrots","Peas","Potatoes","Another Ingredient", "and this one too", "and some very long complex and precise ingredient name too", "and this", "another", "brown sugar", "whole milk", "oat milk", "almond milk", "cashews", "whole grain wheat bread", "80/20 ground beef"],steps:["Step 1","Step 2","Step 3"]}, 2:{title:"Recipe Two",steps:["Step 1"]}, 3:{title:"Recipe Three",overview:"This is the third recipe"}};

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
        <ScrollView contentContainerStyle={styles.grid}>
            {recipe.ingredients.map(ingredient => (
                <ThemedText key={ingredient} themeColor="textSecondary" style={[{textAlign:'center'}]}>{ingredient}</ThemedText>
            ))}
        </ScrollView>
        <ThemedText>Directions:</ThemedText>
        <ScrollView><ThemedText themeColor="textSecondary">
          <ol type="1">
            {recipe.steps.map(step => (
                <li key={step}>{step}</li>
            ))}
          </ol>
        </ThemedText></ScrollView>
      </div>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(14%,max-content))',
    justifyContent: 'space-between',
    alignItems: 'start',
    paddingHorizontal: Spacing.four,
    columnGap: Spacing.six,
  },
})