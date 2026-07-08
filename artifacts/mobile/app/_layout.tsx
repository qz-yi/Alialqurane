import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { Amiri_400Regular, Amiri_700Bold } from "@expo-google-fonts/amiri";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import { ImageBackground, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AppProvider, useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

const STACK = (
  <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "transparent" } }}>
    <Stack.Screen name="index"            options={{ headerShown: false }} />
    <Stack.Screen name="splash"           options={{ headerShown: false, animation: "fade" }} />
    <Stack.Screen name="(tabs)"           options={{ headerShown: false }} />
    <Stack.Screen name="surah/[id]"       options={{ headerShown: false, animation: "slide_from_left" }} />
    <Stack.Screen name="azkar/[category]" options={{ headerShown: false, animation: "slide_from_left" }} />
  </Stack>
);

// Inner component — can access AppContext & useColors
function RootLayoutNav() {
  const { appBg } = useApp();
  const colors = useColors();

  // Custom photo wallpaper
  if (appBg?.type === "custom") {
    return (
      <ImageBackground
        source={{ uri: appBg.uri }}
        style={{ flex: 1, width: "100%", height: "100%" }}
        resizeMode="cover"
      >
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.28)" }}>
          {STACK}
        </View>
      </ImageBackground>
    );
  }

  // Preset gradient wallpaper
  if (appBg?.type === "preset") {
    return (
      <LinearGradient
        colors={appBg.colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={{ flex: 1 }}
      >
        {STACK}
      </LinearGradient>
    );
  }

  // No wallpaper — solid app background (screens are transparent, this provides the color)
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {STACK}
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Amiri_400Regular,
    Amiri_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <AppProvider>
          <QueryClientProvider client={queryClient}>
            <GestureHandlerRootView style={{ flex: 1 }}>
              <KeyboardProvider>
                <RootLayoutNav />
              </KeyboardProvider>
            </GestureHandlerRootView>
          </QueryClientProvider>
        </AppProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
