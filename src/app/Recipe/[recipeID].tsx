import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

import { RecipeCard } from '@/components/recipe-card';

import { Spacing, Styles } from '@/constants/theme';

import { requireSupabase, supabase } from '@/lib/supabase';

export default function Recipe() {
  const router = useRouter();

  const id = useLocalSearchParams().recipeID;

  // get recipe from database
  const [recipe, setRecipe] = useState([])
  useEffect(() => {
    getRecipe()
  }, [])
  async function getRecipe() {
    const { data,error } = await requireSupabase()
      .from('recipes')
      .select('title,overview,ingredients,steps,prep_hours,prep_minutes,cook_hours,cook_minutes,difficulty,energy,dexterity,precision,chopping')
      .eq('id',id)
      .maybeSingle()
    if (error) {
      console.error(error)
      return
    }
    
    setRecipe(data||{})
  }


  return (
    <ThemedView style={[Styles.container, {justifyContent: 'flex-start'}]}>
      <title>{recipe.title?.concat(' (Sensory Palate)')}</title>
      <TouchableOpacity onPress={() => router.push('/RecipeGenerator')} style={Styles.backButton}>
        <ThemedText style={Styles.backLabel}>← More Recipes</ThemedText>
      </TouchableOpacity>

      <ThemedText type='title' style={Styles.header}>{recipe.title}</ThemedText>

      <ThemedView style={styles.infoRow}>
        <ThemedText>Prep Time: {recipe.prep_hours&&(recipe.prep_hours+'hrs')||''} {recipe.prep_minutes&&(recipe.prep_minutes+'mins')||''}</ThemedText>
        <ThemedText>Cook Time: {recipe.cook_hours&&(recipe.cook_hours+'hrs')||''} {recipe.cook_minutes&&(recipe.cook_minutes+'mins')||''}</ThemedText>
        <ThemedText>Difficulty: {recipe.difficulty}</ThemedText>
        <ThemedText></ThemedText>
        <ThemedText></ThemedText>
      </ThemedView>
      <ThemedView style={styles.infoRow}>
        <ThemedText>Energy Usage: {recipe.energy}</ThemedText>
        <ThemedText>Dexterity Level: {recipe.dexterity}</ThemedText>
        <ThemedText>Precision Level: {recipe.precision}</ThemedText>
        <ThemedText>Requires Chopping?: {recipe.chopping?'Yes':'No'}</ThemedText>
      </ThemedView>

      <ThemedText>{recipe.overview}</ThemedText>
      <div>
        <ThemedText>Ingredients:</ThemedText>
        <ScrollView contentContainerStyle={styles.grid}>
            {recipe.ingredients?.map(ingredient => (
                <ThemedText key={ingredient} themeColor="textSecondary" style={[{textAlign:'center'}]}>{ingredient}</ThemedText>
            ))}
        </ScrollView>
        <ThemedText>Directions:</ThemedText>
        <ScrollView><ThemedText themeColor="textSecondary">
          <ol type="1">
            {recipe.steps?.map(step => (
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
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-around'
  },
})