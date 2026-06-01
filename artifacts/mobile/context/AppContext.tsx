import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import { Appearance } from "react-native";

interface AppContextType {
  isLoading: boolean;
  hasSeenSplash: boolean;
  setHasSeenSplash: (value: boolean) => Promise<void>;
  isDark: boolean;
  toggleDarkMode: () => Promise<void>;
  userName: string;
  setUserName: (name: string) => Promise<void>;
  dailyStreak: number;
  lastReadDate: string | null;
  recordRead: () => Promise<void>;
  fontSize: number;
  increaseFontSize: () => void;
  decreaseFontSize: () => void;
}

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasSeenSplash, _setHasSeenSplash] = useState(false);
  const [isDark, _setIsDark] = useState(false);
  const [userName, _setUserName] = useState("");
  const [dailyStreak, setDailyStreak] = useState(0);
  const [lastReadDate, setLastReadDate] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState(22);

  useEffect(() => {
    const load = async () => {
      try {
        const [seen, scheme, name, streak, lastRead, fs] = await Promise.all([
          AsyncStorage.getItem("hasSeenSplash"),
          AsyncStorage.getItem("colorScheme"),
          AsyncStorage.getItem("userName"),
          AsyncStorage.getItem("dailyStreak"),
          AsyncStorage.getItem("lastReadDate"),
          AsyncStorage.getItem("fontSize"),
        ]);

        if (seen === "true") _setHasSeenSplash(true);

        if (scheme === "dark" || scheme === "light") {
          _setIsDark(scheme === "dark");
          Appearance.setColorScheme(scheme);
        }

        if (name) _setUserName(name);
        if (streak) setDailyStreak(parseInt(streak, 10));
        if (lastRead) setLastReadDate(lastRead);
        if (fs) setFontSize(parseInt(fs, 10));
      } catch (_e) {
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const setHasSeenSplash = async (value: boolean) => {
    _setHasSeenSplash(value);
    await AsyncStorage.setItem("hasSeenSplash", value ? "true" : "false");
  };

  const toggleDarkMode = async () => {
    const newDark = !isDark;
    _setIsDark(newDark);
    const scheme = newDark ? "dark" : "light";
    Appearance.setColorScheme(scheme);
    await AsyncStorage.setItem("colorScheme", scheme);
  };

  const setUserName = async (name: string) => {
    _setUserName(name);
    await AsyncStorage.setItem("userName", name);
  };

  const recordRead = async () => {
    const today = new Date().toISOString().split("T")[0];
    if (lastReadDate === today) return;
    const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
    const newStreak = lastReadDate === yesterday ? dailyStreak + 1 : 1;
    setDailyStreak(newStreak);
    setLastReadDate(today);
    await Promise.all([
      AsyncStorage.setItem("dailyStreak", newStreak.toString()),
      AsyncStorage.setItem("lastReadDate", today),
    ]);
  };

  const increaseFontSize = () => {
    const newSize = Math.min(fontSize + 2, 36);
    setFontSize(newSize);
    AsyncStorage.setItem("fontSize", newSize.toString());
  };

  const decreaseFontSize = () => {
    const newSize = Math.max(fontSize - 2, 16);
    setFontSize(newSize);
    AsyncStorage.setItem("fontSize", newSize.toString());
  };

  return (
    <AppContext.Provider
      value={{
        isLoading,
        hasSeenSplash,
        setHasSeenSplash,
        isDark,
        toggleDarkMode,
        userName,
        setUserName,
        dailyStreak,
        lastReadDate,
        recordRead,
        fontSize,
        increaseFontSize,
        decreaseFontSize,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
