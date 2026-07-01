import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import { Platform } from "react-native";

import type { Language } from "@/constants/i18n";

export interface AvatarPreset {
  type: "preset";
  id: number;
  bg: string;
  letter: string;
  textColor: string;
}

export interface AvatarCustom {
  type: "custom";
  uri: string;
}

export type AvatarData = AvatarPreset | AvatarCustom;

export interface LastReadState {
  surahId:   number;
  ayahNum:   number;
  surahName: string;
  savedAt:   string;
}

interface AppContextType {
  isLoading: boolean;
  hasSeenSplash: boolean;
  setHasSeenSplash: (value: boolean) => Promise<void>;
  isDark: boolean;
  toggleDarkMode: () => Promise<void>;
  language: Language;
  setLanguage: (lang: Language) => Promise<void>;
  userName: string;
  setUserName: (name: string) => Promise<void>;
  avatar: AvatarData | null;
  setAvatar: (data: AvatarData) => Promise<void>;
  dailyStreak: number;
  lastReadDate: string | null;
  recordRead: () => Promise<void>;
  fontSize: number;
  increaseFontSize: () => void;
  decreaseFontSize: () => void;
  // ── Resume reading ──────────────────────────────────────────────────────────
  lastReadState: LastReadState | null;
  saveLastReadState: (state: Omit<LastReadState, "savedAt">) => Promise<void>;
}

export const AppContext = createContext<AppContextType | null>(null);

const LAST_READ_KEY = "@last_read_state";

function applyWebDarkClass(isDark: boolean) {
  if (Platform.OS === "web" && typeof document !== "undefined") {
    document.documentElement.classList.toggle("dark", isDark);
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasSeenSplash, _setHasSeenSplash] = useState(false);
  const [isDark, _setIsDark] = useState(false);
  const [language, _setLanguage] = useState<Language>("ar");
  const [userName, _setUserName] = useState("");
  const [avatar, _setAvatar] = useState<AvatarData | null>(null);
  const [dailyStreak, setDailyStreak] = useState(0);
  const [lastReadDate, setLastReadDate] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState(22);
  const [lastReadState, setLastReadState] = useState<LastReadState | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [seen, scheme, lang, name, av, streak, lastRead, fs, lrs] =
          await Promise.all([
            AsyncStorage.getItem("hasSeenSplash"),
            AsyncStorage.getItem("colorScheme"),
            AsyncStorage.getItem("language"),
            AsyncStorage.getItem("userName"),
            AsyncStorage.getItem("avatar"),
            AsyncStorage.getItem("dailyStreak"),
            AsyncStorage.getItem("lastReadDate"),
            AsyncStorage.getItem("fontSize"),
            AsyncStorage.getItem(LAST_READ_KEY),
          ]);

        if (seen === "true") _setHasSeenSplash(true);

        const dark = scheme === "dark";
        _setIsDark(dark);
        applyWebDarkClass(dark);

        if (lang === "ar" || lang === "en") _setLanguage(lang);
        if (name) _setUserName(name);
        if (av) {
          try { _setAvatar(JSON.parse(av)); } catch {}
        }
        if (streak) setDailyStreak(parseInt(streak, 10));
        if (lastRead) setLastReadDate(lastRead);
        if (fs) setFontSize(parseInt(fs, 10));
        if (lrs) {
          try { setLastReadState(JSON.parse(lrs)); } catch {}
        }
      } catch {} finally {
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
    applyWebDarkClass(newDark);
    await AsyncStorage.setItem("colorScheme", newDark ? "dark" : "light");
  };

  const setLanguage = async (lang: Language) => {
    _setLanguage(lang);
    await AsyncStorage.setItem("language", lang);
  };

  const setUserName = async (name: string) => {
    _setUserName(name);
    await AsyncStorage.setItem("userName", name);
  };

  const setAvatar = async (data: AvatarData) => {
    _setAvatar(data);
    await AsyncStorage.setItem("avatar", JSON.stringify(data));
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

  const saveLastReadState = async (state: Omit<LastReadState, "savedAt">) => {
    const full: LastReadState = { ...state, savedAt: new Date().toISOString() };
    setLastReadState(full);
    await AsyncStorage.setItem(LAST_READ_KEY, JSON.stringify(full));
  };

  const increaseFontSize = () => {
    const s = Math.min(fontSize + 2, 36);
    setFontSize(s);
    AsyncStorage.setItem("fontSize", s.toString());
  };

  const decreaseFontSize = () => {
    const s = Math.max(fontSize - 2, 16);
    setFontSize(s);
    AsyncStorage.setItem("fontSize", s.toString());
  };

  return (
    <AppContext.Provider
      value={{
        isLoading,
        hasSeenSplash,
        setHasSeenSplash,
        isDark,
        toggleDarkMode,
        language,
        setLanguage,
        userName,
        setUserName,
        avatar,
        setAvatar,
        dailyStreak,
        lastReadDate,
        recordRead,
        fontSize,
        increaseFontSize,
        decreaseFontSize,
        lastReadState,
        saveLastReadState,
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
