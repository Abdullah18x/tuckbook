import { HostGrotesk_400Regular } from '@expo-google-fonts/host-grotesk/400Regular';
import { HostGrotesk_500Medium } from '@expo-google-fonts/host-grotesk/500Medium';
import { HostGrotesk_600SemiBold } from '@expo-google-fonts/host-grotesk/600SemiBold';
import { useFonts } from 'expo-font';
import { type ErrorBoundaryProps, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AppText } from '@/components/AppText';
import { DATABASE_NAME, migrate } from '@/db/migrations';
import { PlannerProvider } from '@/planner/PlannerProvider';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { light } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => {});

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <View style={styles.error}>
      <AppText variant="hero">Something went wrong</AppText>
      <AppText>Your saved data has not been deleted. Try opening the app again.</AppText>
      <Pressable accessibilityRole="button" onPress={retry} style={styles.retry}>
        <AppText variant="label" color={light.onNight}>
          Try again
        </AppText>
      </Pressable>
    </View>
  );
}

function Navigator() {
  const { colors, isDark } = useTheme();
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          // Quicker than Android's own, which takes almost half a second.
          animation: Platform.OS === 'android' ? 'fade_from_bottom' : 'default',
          contentStyle: { backgroundColor: colors.ground },
        }}
      />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    HostGrotesk_400Regular,
    HostGrotesk_500Medium,
    HostGrotesk_600SemiBold,
  });
  // If the fonts fail, carry on with the phone's own font.
  if (!fontsLoaded && !fontError) return null;
  return (
    <GestureHandlerRootView style={styles.root}>
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrate}>
        <ThemeProvider>
          <PlannerProvider>
            <Navigator />
          </PlannerProvider>
        </ThemeProvider>
      </SQLiteProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  error: { flex: 1, justifyContent: 'center', padding: 28, gap: 12, backgroundColor: light.ground },
  retry: {
    marginTop: 12,
    minHeight: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: light.night,
  },
});
