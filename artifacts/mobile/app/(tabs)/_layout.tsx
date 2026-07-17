import { BlurView } from "expo-blur";
import { Tabs } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Feather } from "@expo/vector-icons";
import React from "react";
import { Platform, StyleSheet, View, useColorScheme } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import { useTranslations } from "@/hooks/useTranslations";

// iOS 26+ Liquid Glass / NativeTabs — loaded lazily so Android never touches
// the native module (which has no Android implementation and would crash).
const getIOSOnlyModules = () => {
  if (Platform.OS !== "ios") return { isLiquidGlassAvailable: () => false, NativeTabs: null, Icon: null, Label: null };
  try {
    const glassEffect = require("expo-glass-effect");
    const nativeTabs = require("expo-router/unstable-native-tabs");
    return {
      isLiquidGlassAvailable: glassEffect.isLiquidGlassAvailable,
      NativeTabs: nativeTabs.NativeTabs,
      Icon: nativeTabs.Icon,
      Label: nativeTabs.Label,
    };
  } catch {
    return { isLiquidGlassAvailable: () => false, NativeTabs: null, Icon: null, Label: null };
  }
};

const { isLiquidGlassAvailable, NativeTabs, Icon, Label } = getIOSOnlyModules();

function NativeTabLayout() {
  const t = useTranslations();
  if (!NativeTabs || !Icon || !Label) return null;
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="profile">
        <Icon sf={{ default: "person.crop.circle", selected: "person.crop.circle.fill" }} />
        <Label>{t.profileTab}</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="index">
        <Icon sf={{ default: "book", selected: "book.fill" }} />
        <Label>{t.quranTab}</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="prayers">
        <Icon sf={{ default: "moon.zzz", selected: "moon.zzz.fill" }} />
        <Label>{t.prayersTab}</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="azkar">
        <Icon sf={{ default: "moon.stars", selected: "moon.stars.fill" }} />
        <Label>{t.azkarTab}</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="qibla">
        <Icon sf={{ default: "location.north.circle", selected: "location.north.circle.fill" }} />
        <Label>{t.qiblaTab}</Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

function ClassicTabLayout() {
  const colors = useColors();
  const t = useTranslations();
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const isDark = colorScheme === "dark";
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";

  return (
    <Tabs
      initialRouteName="index"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: "transparent",
          borderTopWidth: 1,
          borderTopColor: colors.border,
          elevation: 0,
          paddingBottom: isWeb ? 0 : insets.bottom,
          ...(isWeb ? { height: 84 } : {}),
        },
        tabBarBackground: () =>
          isIOS ? (
            <BlurView
              intensity={100}
              tint={isDark ? "dark" : "light"}
              style={StyleSheet.absoluteFill}
            />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.glass }]} />
          ),
        tabBarLabelStyle: { fontSize: 10, fontWeight: "600", paddingBottom: 2 },
      }}
    >
      <Tabs.Screen
        name="profile"
        options={{
          title: t.profileTab,
          tabBarIcon: ({ color }) =>
            isIOS ? <SymbolView name="person.crop.circle" tintColor={color} size={22} /> : <Feather name="user" size={21} color={color} />,
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          title: t.quranTab,
          tabBarIcon: ({ color }) =>
            isIOS ? <SymbolView name="book" tintColor={color} size={22} /> : <Feather name="book-open" size={21} color={color} />,
        }}
      />
      <Tabs.Screen
        name="prayers"
        options={{
          title: t.prayersTab,
          tabBarIcon: ({ color }) =>
            isIOS ? <SymbolView name="moon.zzz" tintColor={color} size={22} /> : <Feather name="clock" size={21} color={color} />,
        }}
      />
      <Tabs.Screen
        name="azkar"
        options={{
          title: t.azkarTab,
          tabBarIcon: ({ color }) =>
            isIOS ? <SymbolView name="moon.stars" tintColor={color} size={22} /> : <Feather name="moon" size={21} color={color} />,
        }}
      />
      <Tabs.Screen
        name="learn"
        options={{
          title: t.learnTab,
          tabBarIcon: ({ color }) =>
            isIOS ? <SymbolView name="graduationcap" tintColor={color} size={22} /> : <Feather name="award" size={21} color={color} />,
        }}
      />
      <Tabs.Screen
        name="qibla"
        options={{
          title: t.qiblaTab,
          tabBarIcon: ({ color }) =>
            isIOS ? <SymbolView name="location.north.circle" tintColor={color} size={22} /> : <Feather name="navigation" size={21} color={color} />,
        }}
      />
    </Tabs>
  );
}

export default function TabLayout() {
  // Only iOS 26+ supports Liquid Glass native tabs. On Android/web, always use
  // the classic tab bar to avoid native module crashes during initialization.
  if (Platform.OS === "ios" && isLiquidGlassAvailable()) {
    return <NativeTabLayout />;
  }
  return <ClassicTabLayout />;
}
