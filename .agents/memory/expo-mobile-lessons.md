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

## Fetch lifecycle in modal components
Any `fetch()` inside a `useEffect` that runs on visibility change must use `AbortController` and return `controller.abort()` as cleanup. Ignore `AbortError` in the catch block. Without this, closing a modal mid-request leaves a live promise that updates unmounted state.

**Why:** Race condition — rapidly opening different ayat queues up multiple concurrent fetches, last-one-wins can show wrong tafsir.

## Long-press vs tap conflict on RN Text
When a `<Text>` has both `onPress` (audio action) and `onLongPress` (secondary action), use a `useRef` boolean flag: set `longPressRef.current = true` in `onLongPress`, check and reset it at the top of `onPress`. This suppresses the tap side-effect when the user held down.

**Why:** RN Text does not have `delayLongPress` (that's a `Pressable` prop); the press fires after the long-press gesture settles, so you must guard it manually.

## Root-level background in Expo Router
To apply a gradient/image background globally (below all screens): extract an inner component `RootLayoutNav` inside the `AppProvider`, read `appBg` from context there, and wrap `<Stack>` with `<LinearGradient>` or `<ImageBackground>` based on type. The outer `RootLayout` only handles fonts + providers and renders `<RootLayoutNav>`.

## Glassmorphism background architecture
`colors.glass`, `colors.glassSubtle`, `colors.glassStrong` are added to both light and dark palettes in `constants/colors.ts`. All screen root containers are transparent; the background color (or wallpaper) comes from `RootLayoutNav` in `_layout.tsx` only.

**Why:** Previously each screen had `backgroundColor: colors.background` on its root View, which blocked any wallpaper set by the user. The fix makes screens transparent and puts the base background on the layout wrapper — one place to rule them all.

**How to apply:** New screens must NOT set `backgroundColor` on their root container. Cards/sections use `colors.glass`. Sub-headers use `transparent`. Modals that are truly full-screen (city picker etc.) may stay opaque for legibility.

## AsyncStorage keys in AppContext
- `@last_open_ts` — ISO timestamp of last app open; used for 48h streak reset
- `@app_bg` — serialised `AppBg` object for wallpaper preference (`{ type:"preset"; id:string; colors:[string,string] } | { type:"custom"; uri:string } | null`)
