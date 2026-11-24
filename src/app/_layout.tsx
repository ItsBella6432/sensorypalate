import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from 'expo-router/react-navigation';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AuthProvider } from '@/components/supabase/auth-context';
import { CookingProvider } from '@/cooking/cooking-context';
import { PreferencesProvider } from '@/preferences/preferences-context';
import { AccessibilityProvider } from '@/accessibility/accessibility-context';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <AccessibilityProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <AuthProvider>
          <PreferencesProvider>
            <CookingProvider>
              <AnimatedSplashOverlay />
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="accessibility" />
                <Stack.Screen name="ProfileScreen" />
                <Stack.Screen name="PreferencesScreen" />
                <Stack.Screen name="VirtualFridge" />
                <Stack.Screen name="RecipeGenerator" />
                <Stack.Screen name="Recipe/[recipeID]" />
              </Stack>
            </CookingProvider>
          </PreferencesProvider>
        </AuthProvider>
      </ThemeProvider>
    </AccessibilityProvider>
  );
}
