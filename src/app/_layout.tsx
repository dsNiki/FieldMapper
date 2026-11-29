import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

import { AreaPickProvider } from '@/context/AreaPickContext';
import { DraftFeatureProvider } from '@/context/DraftFeatureContext';
import { FeatureProvider } from '@/context/FeatureContext';
import { FilterProvider } from '@/context/FilterContext';
import { LocationPickProvider } from '@/context/LocationPickContext';
import { seedCategories } from '@/db/categoryRepository';
import { initDatabase } from '@/db/database';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [databaseReady, setDatabaseReady] = useState(false);

  // Nothing renders until the schema is in place, because every repository
  // call throws while the connection is still unpublished.
  useEffect(() => {
    initDatabase()
      .then(() => seedCategories())
      .then(() => {
        setDatabaseReady(true);
        SplashScreen.hideAsync();
      })
      .catch(() => {
        // Still release the splash screen: the screens show their own error
        // state, which is more useful than a frozen splash.
        setDatabaseReady(true);
        SplashScreen.hideAsync();
      });
  }, []);

  if (!databaseReady) return null;

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <FeatureProvider>
        <FilterProvider>
          <DraftFeatureProvider>
            <LocationPickProvider>
              <AreaPickProvider>
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="index" />
                  <Stack.Screen name="map" />
                  <Stack.Screen name="list" />
                  {/* Every map-bearing screen is a card, never a modal: on
                      Android a Google Map inside a native modal container
                      renders blank. */}
                  <Stack.Screen name="feature/draw" options={{ presentation: 'card' }} />
                  <Stack.Screen name="feature/attributes" options={{ presentation: 'card' }} />
                  <Stack.Screen name="feature/[id]" options={{ presentation: 'card' }} />
                  <Stack.Screen name="pick/location" options={{ presentation: 'card' }} />
                  <Stack.Screen name="pick/area" options={{ presentation: 'card' }} />
                </Stack>
              </AreaPickProvider>
            </LocationPickProvider>
          </DraftFeatureProvider>
        </FilterProvider>
      </FeatureProvider>
    </ThemeProvider>
  );
}
