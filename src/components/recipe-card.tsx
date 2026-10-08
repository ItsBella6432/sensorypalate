import React, { useEffect, useState } from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';

import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

import { Spacing } from '@/constants/theme';

import { requireSupabase, supabase } from '@/lib/supabase';

interface Recipe {
  [id: uuid]:{
    title?: string;
    overview?: string;
    ingredients?: string[];
    steps?: string[];
    prepMinutes?: number;
    cookHours?: number;
    cookMinutes?: number;
    difficulty?: number;
    energy:number;
    dexterity:number;
    precision:number;
    chopping:boolean; 
  };
}

export function RecipeCard( recipeID : uuid ) {
  const router = useRouter();
  
  // get recipe from database
  const [recipe, setRecipe] = useState([])
  useEffect(() => {
    getRecipe()
  }, [])
  async function getRecipe() {
    const { data,error } = await requireSupabase()
      .from('recipes')
      .select('title,overview,ingredients,steps,hours,minutes,difficulty,energy,dexterity,precision,chopping')
      .eq('id',recipeID.recipeID)
      .maybeSingle()
    if (error) {
      console.error(error)
      return
    }
    
    setRecipe(data||{})
  }


  return (
    <TouchableOpacity onPress={() => router.push({ pathname:'/Recipe/[id]', params: { id:recipeID.recipeID}})} style={styles.card}>
      <ThemedText type="cardTitle">{recipe.title||"Missing Recipe Title"}</ThemedText>
      <ThemedView style={styles.content}>
        <ThemedText>{recipe.overview||"Missing Recipe Description"}</ThemedText>
        <ThemedView>
            <ThemedText themeColor="textSecondary">Ingredients:</ThemedText>
            <ThemedView style={styles.grid}>
              {recipe.ingredients?.slice(0,4).map(string => (
                  <ThemedText key={string} themeColor={"textSecondary"} style={styles.gridEntry}>{string}</ThemedText>
              ))}
              {recipe.ingredients?.slice(4,8).map(string => (
                  <ThemedText key={string} themeColor={recipe.ingredients?.length>8? "textInactive":"textSecondary"} style={recipe.ingredients?.length>8? styles.cutOffGridEntry : styles.gridEntry}>{string}</ThemedText>
              ))}
            </ThemedView>
            {recipe.ingredients?.length>8 && <ThemedText style={[{textAlign:'center'}]}> . . . </ThemedText>}
        </ThemedView>
        <ThemedView>
            <ThemedText themeColor="textSecondary">Directions:</ThemedText>
            <ThemedText themeColor="textSecondary">  {recipe.steps?.length>1 && '1.'}  {recipe.steps?.at(0)}</ThemedText>
            {recipe.steps?.length>1 && <ThemedText style={styles.cutOffWindow} themeColor="textInactive">  2.  {recipe.steps?.at(1)}</ThemedText>}
        </ThemedView>
        <ThemedView style={styles.infoRow}>
          <ThemedText>Time: {recipe.hours&&(recipe.hours+'hrs')||''} {recipe.minutes&&(recipe.minutes+'mins')||''}</ThemedText>
          <ThemedText>Difficulty: {recipe.difficulty}</ThemedText>
          <ThemedText>Energy Usage: {recipe.energy}</ThemedText>
          <ThemedText>Dexterity Level: {recipe.dexterity}</ThemedText>
          <ThemedText>Precision Level: {recipe.precision}</ThemedText>
          <ThemedText>Requires Chopping?: {recipe.chopping?'Yes':'No'}</ThemedText>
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
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexGrow: 1
  },
  accessibilityRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    flexGrow: 2
  }
});