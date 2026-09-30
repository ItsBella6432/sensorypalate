import { StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';

import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

import { Spacing } from '@/constants/theme';

interface Recipe {
  [id: uuid]:{
    title?: string;
    overview?: string;
    ingredients?: string[];
    steps?: string[];
  };
}

// temporary database placeholder
const recipeDB: Recipe[] = {1:{title:"Recipe One",overview:"This is the first recipe stored",ingredients:["Carrots","Peas","Potatoes","Another Ingredient", "and this one too", "and some very long complex and precise ingredient name too", "and this", "another", "brown sugar", "whole milk", "oat milk", "almond milk", "cashews", "whole grain wheat bread", "80/20 ground beef"],steps:["Step 1","Step 2","Step 3"]}, 2:{title:"Recipe Two",steps:["Step 1"]}, 3:{title:"Recipe Three",overview:"This is the third recipe"}};

export function RecipeCard( recipeID : uuid ) {
  const router = useRouter();
  
  // TODO: get recipe from actual database with limited ingredients/steps
  const recipe = {};
  Object.assign(recipe,{ title: "Missing Recipe Title", overview: "Missing Recipe Description", ingredients: ["Missing Recipe Ingredients"], steps: ["Missing Recipe Steps"]},recipeDB[recipeID.recipeID]);
  
  return (
    <TouchableOpacity onPress={() => router.push({ pathname:'/Recipe/[id]', params: { id:recipeID.recipeID}})} style={styles.card}>
      <ThemedText type="cardTitle">{recipe.title}</ThemedText>
      <ThemedView style={styles.content}>
        <ThemedText themeColor="textSecondary">{recipe.overview}</ThemedText>
        <ThemedView>
            <ThemedText themeColor="textSecondary">Ingredients:</ThemedText>
            <ThemedView style={styles.grid}>
              {recipe.ingredients.slice(0,4).map(string => (
                  <ThemedText key={string} themeColor={"textSecondary"} style={styles.gridEntry}>{string}</ThemedText>
              ))}
              {recipe.ingredients.slice(4,8).map(string => (
                  <ThemedText key={string} themeColor={"textInactive"} style={styles.cutOffGridEntry}>{string}</ThemedText>
              ))}
            </ThemedView>
            {recipe.ingredients.length>8 && <ThemedText style={[{textAlign:'center'}]}> . . . </ThemedText>}
        </ThemedView>
        <ThemedView>
            <ThemedText themeColor="textSecondary">Directions:</ThemedText>
            <ThemedText themeColor="textSecondary">  {recipe.steps.length>1 && '1.'}  {recipe.steps[0]}</ThemedText>
            {recipe.steps.length>1 && <ThemedText style={styles.cutOffWindow} themeColor="textInactive">  2.  {recipe.steps[1]}</ThemedText>}
        </ThemedView>
      </ThemedView>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#0f141b',
    borderWidth: Spacing.half,
    borderColor: '#1d2733',
    paddingTop: Spacing.one,
    paddingBottom: Spacing.three,
    paddingHorizontal: Spacing.four,
    borderRadius: Spacing.three,
    marginHorizontal: Spacing.one,
    marginVertical: Spacing.two,
    justifyContent: 'space-between',
  },
  content: {
    borderRadius: Spacing.two,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
    alignSelf: 'stretch',
  },
  cutOffWindow: {
    paddingTop: Spacing.two,
    height: Spacing.four,
    overflow: 'hidden',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(20%,max-content))',
    gridTemplateRows: 'max-content max-content',
    gridAutoRows: 0,
    overflow:'hidden',
    justifyContent: 'space-between',
    alignItems: 'start',
    paddingHorizontal: Spacing.four,
    columnGap: Spacing.six,
  },
  gridEntry: {
    textAlign:'center',
    backgroundColor: 'inherit',
    paddingTop: Spacing.two,
  },
  cutOffGridEntry: {
    textAlign:'center',
    backgroundColor: 'inherit',
    paddingTop: Spacing.two,
    height: Spacing.four,
    overflow: 'hidden',
  }
});