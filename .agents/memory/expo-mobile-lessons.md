---
name: Expo mobile app lessons
description: Non-obvious pitfalls and decisions for the Quran & Azkar Expo app (SDK 54)
---

## Dark mode
`Appearance.setColorScheme` is not a function on web. Dark mode is state-driven in AppContext; web gets `document.documentElement.classList.toggle('dark', isDark)`. `useColors()` reads `isDark` from exported `AppContext` context directly — NOT from `useColorScheme()`.

**Why:** Avoids native-only API crash on Expo web preview.

## expo-av deprecation
`expo-av` is deprecated starting SDK 54 (warning: "will be removed in SDK 54"). It still works at runtime but shows a console warning. Proper replacement is `expo-audio` + `expo-video`. Do not upgrade to expo-audio without testing — the API surface is different.

## RN invalid style: `direction`
`direction: 'rtl'` is NOT a valid React Native style property. Use `writingDirection: 'rtl'` on `<Text>` instead. For RTL flex layouts, use `flexDirection: 'row-reverse'`.

**Why:** React Native style is a subset of CSS — layout `direction` is not exposed.

## AppContext export pattern
`AppContext` (the raw context) is exported from `context/AppContext.tsx` so `useColors` and `useTranslations` can import it directly without circular dependencies. `useApp()` is the hook for screens (throws if outside provider). `useColors()` uses `useContext(AppContext)` with null-safe fallback to avoid throwing outside provider.

## Offline caching for Quran
`fetchSurahCached()` checks AsyncStorage with key `quran_surah_v2_{id}` before hitting the API. TanStack Query uses `staleTime: Infinity` so it trusts the cache. Bump the version prefix (v2→v3) to invalidate all caches.

## Photo asset
`artifacts/mobile/assets/images/mohammed.jpg` is a placeholder (copy of icon.png). The user needs to replace it with the actual photo of the deceased. The file path is `require('@/assets/images/mohammed.jpg')` in `app/splash.tsx`.

## Audio URL format
`https://cdn.islamic.network/quran/audio/128/{reciterId}/{globalAyahNumber}.mp3`
Global ayah number = sum(versesCount of surahs 1..id-1) + ayahInSurah. See `utils/ayahNumbers.ts`.
