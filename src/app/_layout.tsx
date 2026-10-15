import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from 'expo-router/react-navigation';
import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';
import { JwtPayload } from '@supabase/supabase-js'

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { tempUser } from '@/components/supabase/auth';
import { PreferencesProvider } from '@/preferences/preferences-context';

import { supabase } from '@/lib/supabase';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [claims, setClaims] = useState<JwtPayload | null>(null)
  useEffect(() => {
    if (supabase.auth.getSession().session == null)
      tempUser()

    supabase.auth.getClaims().then(({ data }) => {
      setClaims(claims)
    })

    supabase.auth.onAuthStateChange(() => {
      supabase.auth.getClaims().then(({ data }) => {
        setClaims(claims)
      })
    })
  }, [])

  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <PreferencesProvider>
        <AnimatedSplashOverlay />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="ProfileScreen" />
          <Stack.Screen name="PreferencesScreen" />
          <Stack.Screen name="VirtualFridge" />
          <Stack.Screen name="RecipeGenerator" />
          <Stack.Screen name="Recipe" />
        </Stack>
      </PreferencesProvider>
    </ThemeProvider>
  );
}
