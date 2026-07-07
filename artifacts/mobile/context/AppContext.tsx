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

// ── App background ───────────────────────────────────────────────────────────
export type AppBg =
  | { type: "preset"; id: string; colors: [string, string] }
  | { type: "custom"; uri: string }
  | null;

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
  // ── App background ──────────────────────────────────────────────────────────
  appBg: AppBg;
  setAppBg: (bg: AppBg) => Promise<void>;
}

export const AppContext = createContext<AppContextType | null>(null);

const LAST_READ_KEY   = "@last_read_state";
const LAST_OPEN_KEY   = "@last_open_ts";   // ISO timestamp of last app-open
const APP_BG_KEY      = "@app_bg";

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
  const [appBg, _setAppBg] = useState<AppBg>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [seen, scheme, lang, name, av, streak, lastRead, fs, lrs, bgRaw, lastOpenRaw] =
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
            AsyncStorage.getItem(APP_BG_KEY),
            AsyncStorage.getItem(LAST_OPEN_KEY),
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

        // ── 48-hour streak reset logic ──────────────────────────────────────
        let currentStreak = streak ? parseInt(streak, 10) : 0;
        const nowMs = Date.now();

        if (lastOpenRaw) {
          const lastOpenMs = parseInt(lastOpenRaw, 10);
          const diffHours  = (nowMs - lastOpenMs) / (1000 * 60 * 60);
          if (diffHours >= 48) {
            // User was away for 2+ days — reset streak
            currentStreak = 0;
            await Promise.all([
              AsyncStorage.setItem("dailyStreak", "0"),
              // Also clear lastReadDate so recordRead starts fresh
              AsyncStorage.removeItem("lastReadDate"),
            ]);
          }
        }
        // Record current open timestamp
        await AsyncStorage.setItem(LAST_OPEN_KEY, nowMs.toString());

        setDailyStreak(currentStreak);
        if (lastRead && currentStreak > 0) setLastReadDate(lastRead);

        if (fs) setFontSize(parseInt(fs, 10));
        if (lrs) {
          try { setLastReadState(JSON.parse(lrs)); } catch {}
        }
        if (bgRaw) {
          try { _setAppBg(JSON.parse(bgRaw)); } catch {}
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

  const setAppBg = async (bg: AppBg) => {
    _setAppBg(bg);
    if (bg) {
      await AsyncStorage.setItem(APP_BG_KEY, JSON.stringify(bg));
    } else {
      await AsyncStorage.removeItem(APP_BG_KEY);
    }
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
        appBg,
        setAppBg,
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
