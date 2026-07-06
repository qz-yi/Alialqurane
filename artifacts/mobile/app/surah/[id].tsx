import AsyncStorage from "@react-native-async-storage/async-storage";
import AudioPlayer from "@/components/AudioPlayer";
import { SURAHS } from "@/constants/surahs";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { useTranslations } from "@/hooks/useTranslations";
import { getGlobalAyahNumber } from "@/utils/ayahNumbers";
import { Feather } from "@expo/vector-icons";
import { Audio, type AVPlaybackStatus } from "expo-av";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// ── Local Quran data (100% offline, bundled at build time) ───────────────────
// eslint-disable-next-line @typescript-eslint/no-require-imports
const QURAN_DATA = require("../../assets/quran.json") as {
  surahs: Array<{
    number: number;
    name: string;
    englishName: string;
    ayahs: Array<{ numberInSurah: number; text: string }>;
  }>;
};

interface Ayah { numberInSurah: number; text: string }
interface SurahData { ayahs: Ayah[]; name: string; numberOfAyahs: number }

function getSurahLocal(id: number): SurahData {
  const s = QURAN_DATA.surahs.find((x) => x.number === id);
  if (!s) throw new Error(`Surah ${id} not found`);
  return {
    name: s.name,
    numberOfAyahs: s.ayahs.length,
    ayahs: s.ayahs.map((a) => ({ numberInSurah: a.numberInSurah, text: a.text })),
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// AUDIO SINGLETON — module-level, one instance across the entire app lifetime
// ═══════════════════════════════════════════════════════════════════════════════
// ── Verse audio singleton ────────────────────────────────────────────────────
let _sharedSound: Audio.Sound | null = null;
let _globalBusy = false;

async function killSharedSound(): Promise<void> {
  const s = _sharedSound;
  _sharedSound = null;
  if (!s) return;
  try { await s.stopAsync(); } catch {}
  try { await s.unloadAsync(); } catch {}
}

// ── Word audio singleton (100% isolated from verse audio) ────────────────────
// playSingleWordAudio() uses ONLY these two module-level vars.
// It NEVER touches _sharedSound or _globalBusy.
let _wordSound: Audio.Sound | null = null;
let _wordBusy = false;

async function killWordSound(): Promise<void> {
  const w = _wordSound;
  _wordSound = null;
  if (!w) return;
  try { await w.stopAsync(); } catch {}
  try { await w.unloadAsync(); } catch {}
}

// ═══════════════════════════════════════════════════════════════════════════════
// MULTI-CDN RECITER SYSTEM
// Supports two audio CDNs:
//   - 'islamic' : cdn.islamic.network/quran/audio/128/{id}/{globalAyahNum}.mp3
//   - 'everyayah': everyayah.com/data/{path}/{globalNum:06d}.mp3
// ═══════════════════════════════════════════════════════════════════════════════
type ReciterCdn =
  | { type: "islamic" }
  | { type: "everyayah"; path: string };

export interface Reciter {
  id: string;
  nameAr: string;
  name: string;
  cdn: ReciterCdn;
}

export const RECITERS: Reciter[] = [
  {
    id: "ar.alafasy",
    nameAr: "مشاري العفاسي",
    name: "Mishary Alafasy",
    cdn: { type: "islamic" },
  },
  {
    id: "ar.husary",
    nameAr: "محمود خليل الحصري",
    name: "Mahmoud Al-Husary",
    cdn: { type: "islamic" },
  },
  {
    id: "ar.minshawi",
    nameAr: "محمد صديق المنشاوي",
    name: "Mohamed Siddiq El-Minshawi",
    cdn: { type: "islamic" },
  },
  {
    // Moved from islamic.network (returns 403) to everyayah CDN
    id: "abdul-basit-murattal",
    nameAr: "عبد الباسط عبد الصمد",
    name: "Abdul Basit Abdul Samad",
    cdn: { type: "everyayah", path: "Abdul_Basit_Murattal_192kbps" },
  },
  {
    id: "ahmed-neana",
    nameAr: "أحمد النعينع",
    name: "Ahmad Al-Nainaa",
    cdn: { type: "everyayah", path: "Ahmed_Neana_128kbps" },
  },
  // Maytham Al-Tamar removed — no verified endpoint found on everyayah.com
];

function getAudioUri(reciter: Reciter, globalAyahNum: number): string {
  if (reciter.cdn.type === "everyayah") {
    const padded = globalAyahNum.toString().padStart(6, "0");
    return `https://everyayah.com/data/${reciter.cdn.path}/${padded}.mp3`;
  }
  return `https://cdn.islamic.network/quran/audio/128/${reciter.id}/${globalAyahNum}.mp3`;
}

// Word-level CDN (only valid for islamic.network reciters)
const WORD_RECITER_CODE: Record<string, string> = {
  "ar.alafasy":            "Alafasy",
  "ar.husary":             "Husary",
  "ar.minshawi":           "Minshawi",
  "ar.abdulbasitmurattal": "AbdulSamad",
};

// ── Arabic text helpers ──────────────────────────────────────────────────────
function isDiacritic(code: number) {
  return (code >= 0x0610 && code <= 0x061a) || (code >= 0x064b && code <= 0x065f) || code === 0x0670;
}
function removeDiacritics(s: string) {
  let out = "";
  for (let i = 0; i < s.length; i++) { if (!isDiacritic(s.charCodeAt(i))) out += s[i]; }
  return out;
}
const BASMALA_BARE = "بسم الله الرحمن الرحيم";
function stripLeadingBasmala(text: string): string {
  const trimmed = text.trimStart();
  if (!removeDiacritics(trimmed).startsWith(BASMALA_BARE)) return text;
  let bareConsumed = 0, i = 0;
  while (i < trimmed.length && bareConsumed < BASMALA_BARE.length) {
    if (!isDiacritic(trimmed.charCodeAt(i))) bareConsumed++;
    i++;
  }
  while (i < trimmed.length && isDiacritic(trimmed.charCodeAt(i))) i++;
  return trimmed.slice(i).trimStart();
}
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const ar = (n: number) => n.toString().replace(/[0-9]/g, (d) => AR_DIGITS[+d]);
const ayahGlyph = (n: number) => `\u06DD${ar(n)} `;

export default function SurahScreen() {
  const { id, resumeAyah } = useLocalSearchParams<{ id: string; resumeAyah?: string }>();
  const colors  = useColors();
  const t       = useTranslations();
  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const { recordRead, fontSize, increaseFontSize, decreaseFontSize, isDark, saveLastReadState } = useApp();

  const surahId = parseInt(id ?? "1", 10);
  const meta    = SURAHS.find((s) => s.id === surahId);
  const data: SurahData = useMemo(() => getSurahLocal(surahId), [surahId]);

  // ── View mode ────────────────────────────────────────────────────────────────
  const [wordMode, setWordMode] = useState(false);

  // ── Bookmark / last-read ────────────────────────────────────────────────────
  const [lastReadAyah, setLastReadAyah] = useState<number | null>(null);
  const scrollRef  = useRef<ScrollView>(null);
  const scrollYRef = useRef(0);
  const BOOKMARK_KEY = `bookmark_${surahId}`;
  const SCROLL_KEY   = `scroll_${surahId}`;

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(BOOKMARK_KEY),
      AsyncStorage.getItem(SCROLL_KEY),
    ]).then(([bm, sy]) => {
      const resumeNum = resumeAyah ? parseInt(resumeAyah, 10) : null;
      if (resumeNum) {
        setLastReadAyah(resumeNum);
      } else if (bm) {
        setLastReadAyah(parseInt(bm, 10));
      }
      // Restore scroll: prefer resume param first, else saved position
      if (sy) {
        setTimeout(
          () => scrollRef.current?.scrollTo({ y: parseFloat(sy), animated: false }),
          400,
        );
      }
    });
  }, []); // run once on mount

  const saveBookmark = useCallback(
    async (ayahNum: number) => {
      setLastReadAyah(ayahNum);
      await Promise.all([
        AsyncStorage.setItem(BOOKMARK_KEY, ayahNum.toString()),
        // Persist global "resume reading" state across all screens
        saveLastReadState({
          surahId,
          ayahNum,
          surahName: meta?.arabicName ?? data.name,
        }),
      ]);
    },
    [BOOKMARK_KEY, surahId, meta, data.name, saveLastReadState],
  );

  const handleScrollEnd = useCallback(() => {
    AsyncStorage.setItem(SCROLL_KEY, scrollYRef.current.toString());
  }, [SCROLL_KEY]);

  // ── Audio state ──────────────────────────────────────────────────────────────
  const [currentAyah,        setCurrentAyah]       = useState<number | null>(null);
  const [isPlaying,          setIsPlaying]          = useState(false);
  const [isAudioLoading,     setIsAudioLoading]     = useState(false);
  const [reciterIndex,       setReciterIndex]       = useState(0);
  const [currentPlayingWord, setCurrentPlayingWord] = useState<number | null>(null);
  const [playingWordAyah,    setPlayingWordAyah]    = useState<number | null>(null);
  const [showReciterModal,   setShowReciterModal]   = useState(false);

  const currentAyahRef    = useRef<number | null>(null);
  const reciterIndexRef   = useRef(0);
  const dataRef           = useRef<SurahData | null>(null);
  const statusCallbackRef = useRef<((s: AVPlaybackStatus) => void) | null>(null);

  useEffect(() => { dataRef.current = data ?? null; }, [data]);
  useEffect(() => { reciterIndexRef.current = reciterIndex; }, [reciterIndex]);
  useEffect(() => { recordRead(); }, []); // eslint-disable-line

  // ── Audio mode + strict singleton cleanup on unmount ─────────────────────────
  useEffect(() => {
    Audio.setAudioModeAsync({ playsInSilentModeIOS: true }).catch(() => {});
    return () => {
      const dying     = _sharedSound;
      const dyingWord = _wordSound;
      _sharedSound = null;
      _globalBusy  = false;
      _wordSound   = null;
      _wordBusy    = false;
      if (dying)     dying.stopAsync().catch(() => {}).finally(() => dying.unloadAsync().catch(() => {}));
      if (dyingWord) dyingWord.stopAsync().catch(() => {}).finally(() => dyingWord.unloadAsync().catch(() => {}));
      currentAyahRef.current    = null;
      statusCallbackRef.current = null;
    };
  }, []);

  const onPlaybackStatusUpdate = useCallback((s: AVPlaybackStatus) => {
    statusCallbackRef.current?.(s);
  }, []);

  const stopSound = useCallback(async () => {
    await killSharedSound();
    setCurrentPlayingWord(null);
  }, []);

  // playAyah — acquires global busy lock, kills previous sound first
  const playAyah = useCallback(async (ayahNum: number) => {
    if (_globalBusy) return;
    _globalBusy = true;
    setIsAudioLoading(true);

    await killSharedSound();

    const globalNum = getGlobalAyahNumber(surahId, ayahNum);
    const reciter   = RECITERS[reciterIndexRef.current];
    const audioUri  = getAudioUri(reciter, globalNum);

    try {
      const { sound } = await Audio.Sound.createAsync(
        { uri: audioUri },
        { shouldPlay: true },
        onPlaybackStatusUpdate,
      );
      if (_sharedSound === null) {
        _sharedSound = sound;
        currentAyahRef.current = ayahNum;
        setCurrentAyah(ayahNum);
        setIsPlaying(true);
      } else {
        sound.stopAsync().catch(() => {}).finally(() => sound.unloadAsync().catch(() => {}));
      }
    } catch {
      setIsPlaying(false);
      currentAyahRef.current = null;
      setCurrentAyah(null);
    } finally {
      setIsAudioLoading(false);
      _globalBusy = false;
    }
  }, [surahId, onPlaybackStatusUpdate]);

  // ── Word-level playback — FULLY ISOLATED from verse audio ───────────────────
  // Uses _wordSound / _wordBusy exclusively. Never touches _sharedSound or _globalBusy.
  // wordKey format: "{surahId}_{ayahNum}_{wordIdx}"  (e.g. "2_5_3")
  const playSingleWordAudio = useCallback(async (wordKey: string) => {
    if (_wordBusy) return;
    _wordBusy = true;

    const parts   = wordKey.split("_");
    const ayahNum = parts.length >= 2 ? parseInt(parts[1], 10) : null;
    const wordIdx = parts.length >= 3 ? parseInt(parts[2], 10) : null;

    setPlayingWordAyah(ayahNum);
    setCurrentPlayingWord(wordIdx);
    await killWordSound();

    // Primary: audio.quran.com word-by-word (reciter 7 = clear pronunciation)
    // Fallback: cdn.islamic.network Husary ayah-level audio (correct ayah, not full surah)
    const primaryUrl   = `https://audio.quran.com/v2/reciters/7/words/arabic/${wordKey}.mp3`;
    const globalAyahNum = getGlobalAyahNumber(surahId, ayahNum ?? 1);
    const fallbackUrl  = `https://cdn.islamic.network/quran/audio/128/ar.husary/${globalAyahNum}.mp3`;

    const tryLoadSound = async (uri: string) => {
      const { sound } = await Audio.Sound.createAsync({ uri }, { shouldPlay: true });
      return sound;
    };

    try {
      let sound: Audio.Sound;
      try {
        sound = await tryLoadSound(primaryUrl);
      } catch {
        // Primary CDN failed — fall back to full-ayah Husary audio
        sound = await tryLoadSound(fallbackUrl);
      }
      _wordSound = sound;
      sound.setOnPlaybackStatusUpdate((s) => {
        if (s.isLoaded && s.didJustFinish) {
          if (_wordSound === sound) _wordSound = null;
          setCurrentPlayingWord(null);
          setPlayingWordAyah(null);
        }
      });
    } catch {
      setCurrentPlayingWord(null);
      setPlayingWordAyah(null);
    } finally {
      _wordBusy = false;
    }
  }, [surahId]);

  // Playback status → auto-advance to next ayah
  useEffect(() => {
    statusCallbackRef.current = (status: AVPlaybackStatus) => {
      if (!status.isLoaded) return;
      setIsPlaying(status.isPlaying);
      if (status.didJustFinish) {
        const next = (currentAyahRef.current ?? 0) + 1;
        const d = dataRef.current;
        if (d && next <= d.ayahs.length) playAyah(next);
        else {
          currentAyahRef.current = null;
          setCurrentAyah(null);
          setIsPlaying(false);
        }
      }
    };
  }, [playAyah]);

  // ── Control handlers ─────────────────────────────────────────────────────────
  const handleAyahTap = useCallback(async (ayahNum: number) => {
    if (_globalBusy || isAudioLoading) return;
    await saveBookmark(ayahNum);
    if (currentAyah === ayahNum) {
      if (isPlaying) { await _sharedSound?.pauseAsync().catch(() => {}); setIsPlaying(false); }
      else           { await _sharedSound?.playAsync().catch(() => {});  setIsPlaying(true);  }
    } else {
      await playAyah(ayahNum);
    }
  }, [currentAyah, isPlaying, playAyah, isAudioLoading, saveBookmark]);

  const handlePlaySurah = useCallback(async () => {
    if (_globalBusy) return;
    if (isPlaying && currentAyah !== null) {
      await _sharedSound?.pauseAsync().catch(() => {});
      setIsPlaying(false);
    } else if (currentAyah === null) {
      await playAyah(1);
    } else {
      await _sharedSound?.playAsync().catch(() => {});
      setIsPlaying(true);
    }
  }, [isPlaying, currentAyah, playAyah]);

  const handlePlayPause = useCallback(async () => {
    if (currentAyah === null) return;
    if (isPlaying) { await _sharedSound?.pauseAsync().catch(() => {}); setIsPlaying(false); }
    else if (_sharedSound) { await _sharedSound.playAsync().catch(() => {}); setIsPlaying(true); }
    else { await playAyah(currentAyah); }
  }, [currentAyah, isPlaying, playAyah]);

  const handlePrev = useCallback(() => {
    if (currentAyah && currentAyah > 1) playAyah(currentAyah - 1);
  }, [currentAyah, playAyah]);

  const handleNext = useCallback(() => {
    if (currentAyah && data && currentAyah < data.ayahs.length) playAyah(currentAyah + 1);
  }, [currentAyah, data, playAyah]);

  const handleClose = useCallback(async () => {
    await stopSound();
    setCurrentAyah(null);
    currentAyahRef.current = null;
    setIsPlaying(false);
  }, [stopSound]);

  const handleOpenReciterPicker = useCallback(() => {
    setShowReciterModal(true);
  }, []);

  const handleSelectReciter = useCallback(async (index: number) => {
    reciterIndexRef.current = index;
    setReciterIndex(index);
    setShowReciterModal(false);
    if (currentAyah !== null) await playAyah(currentAyah);
  }, [currentAyah, playAyah]);

  // ── Theme ────────────────────────────────────────────────────────────────────
  const topPad       = Platform.OS === "web" ? 67 : insets.top;
  const showBismillah = surahId !== 9 && surahId !== 1;
  const parchment    = isDark ? "#1C1A14" : "#FBF9F4";
  const inkColor     = isDark ? "#EDE8D9" : "#1A1008";
  const borderColor  = isDark ? "#6B5A3A" : "#C9A84C";
  const markerColor  = isDark ? "#C9A84C" : "#8B6914";

  const currentReciter = RECITERS[reciterIndex];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* ── Gradient header ── */}
      <LinearGradient
        colors={[colors.gradientStart, colors.gradientEnd]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[styles.gradientHeader, { paddingTop: topPad + 8 }]}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerSide}>
            <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.7 : 1 }]}>
              <Feather name="chevron-right" size={24} color="#FFFFFF" />
            </Pressable>
          </View>
          <View style={styles.headerCenter}>
            <Text style={styles.headerArabicWhite}>{meta?.arabicName ?? ""}</Text>
            <Text style={styles.headerSubWhite}>{meta?.transliteration} · {meta?.versesCount} {t.verses}</Text>
          </View>
          <View style={styles.headerSide}>
            <Pressable onPress={increaseFontSize} style={[styles.fontBtn, { backgroundColor: "rgba(255,255,255,0.2)" }]}>
              <Text style={styles.fontBtnText}>{t.fontBigger}</Text>
            </Pressable>
            <Pressable onPress={decreaseFontSize} style={[styles.fontBtn, { backgroundColor: "rgba(255,255,255,0.2)" }]}>
              <Text style={styles.fontBtnText}>{t.fontSmaller}</Text>
            </Pressable>
          </View>
        </View>
      </LinearGradient>

      {/* ── Control bar ── */}
      <View style={[styles.controlBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Pressable
          onPress={handlePlaySurah}
          disabled={isAudioLoading}
          style={[styles.playSurahBtn, { backgroundColor: colors.primary, opacity: isAudioLoading ? 0.6 : 1 }]}
        >
          <Feather name={isPlaying && currentAyah !== null ? "pause" : "play"} size={13} color="#fff" />
          <Text style={styles.playSurahText}>
            {isAudioLoading ? "..." : isPlaying && currentAyah !== null ? "إيقاف" : "تشغيل السورة"}
          </Text>
        </Pressable>

        <Pressable onPress={handleOpenReciterPicker} style={[styles.reciterChip, { borderColor: colors.border }]}>
          <Feather name="headphones" size={11} color={colors.primary} />
          <Text style={[styles.reciterChipText, { color: colors.foreground }]} numberOfLines={1}>
            {currentReciter.nameAr}
          </Text>
          <Feather name="chevron-down" size={12} color={colors.mutedForeground} />
        </Pressable>

        <Pressable
          onPress={() => setWordMode((v) => !v)}
          style={[styles.modeToggle, {
            backgroundColor: wordMode ? colors.primary + "22" : "transparent",
            borderColor: wordMode ? colors.primary + "60" : colors.border,
          }]}
        >
          <Feather name={wordMode ? "type" : "book-open"} size={15} color={wordMode ? colors.primary : colors.mutedForeground} />
          <Text style={[styles.modeToggleText, { color: wordMode ? colors.primary : colors.mutedForeground }]}>
            {wordMode ? "كلمة" : "مصحف"}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: currentAyah !== null ? insets.bottom + 140 : insets.bottom + 40 },
        ]}
        showsVerticalScrollIndicator={false}
        onScroll={(e) => { scrollYRef.current = e.nativeEvent.contentOffset.y; }}
        scrollEventThrottle={100}
        onScrollEndDrag={handleScrollEnd}
        onMomentumScrollEnd={handleScrollEnd}
      >
        {/* ── Bookmark banner ── */}
        {lastReadAyah && !wordMode && (
          <Pressable
            onPress={() => handleAyahTap(lastReadAyah)}
            style={[styles.bookmarkBanner, { backgroundColor: markerColor + "18", borderColor: markerColor + "50" }]}
          >
            <Feather name="bookmark" size={14} color={markerColor} />
            <Text style={[styles.bookmarkText, { color: markerColor }]}>
              متابعة من الآية {ar(lastReadAyah)} · اضغط للتشغيل
            </Text>
          </Pressable>
        )}

        {/* ═══ MUSHAF MODE ════════════════════════════════════════════════════ */}
        {!wordMode && (
          <View style={[styles.pageOuter, { borderColor: borderColor + "AA", backgroundColor: parchment }]}>
            <View style={[styles.pageInner, { borderColor: borderColor + "55" }]}>
              <View style={[styles.ornamentRow, { borderBottomColor: borderColor + "60" }]}>
                <Text style={[styles.ornamentText, { color: borderColor }]}>❧ ✦ ❧</Text>
              </View>

              {showBismillah && (
                <View style={[styles.bismillahRow, { borderBottomColor: borderColor + "30" }]}>
                  <Text style={[styles.bismillahText, { color: inkColor, fontSize: fontSize + 4 }]}>
                    بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                  </Text>
                </View>
              )}

              <Text
                style={[styles.pageText, { fontSize, lineHeight: fontSize * 2.4, color: inkColor }]}
                textBreakStrategy="balanced"
              >
                {data.ayahs.map((ayah) => {
                  const isActive   = currentAyah === ayah.numberInSurah;
                  const isBookmark = lastReadAyah === ayah.numberInSurah;
                  const display    = showBismillah && ayah.numberInSurah === 1
                    ? stripLeadingBasmala(ayah.text) : ayah.text;
                  return (
                    <Text
                      key={ayah.numberInSurah}
                      onPress={() => handleAyahTap(ayah.numberInSurah)}
                      style={
                        isActive
                          ? { color: colors.primary, backgroundColor: colors.primary + "1A" }
                          : isBookmark
                          ? { color: inkColor, backgroundColor: markerColor + "18" }
                          : undefined
                      }
                    >
                      {display}
                      <Text style={{ color: isActive ? colors.primary : borderColor, fontSize: fontSize * 0.82 }}>
                        {"\u00A0"}{ayahGlyph(ayah.numberInSurah)}
                      </Text>
                    </Text>
                  );
                })}
              </Text>

              {currentAyah !== null && (
                <View style={[styles.playingBar, { backgroundColor: colors.primary + "18", borderColor: colors.primary + "40" }]}>
                  <Text style={[styles.playingBarText, { color: colors.primary }]}>
                    {isAudioLoading
                      ? "⏳ جاري التحميل..."
                      : isPlaying
                      ? `▶ الآية ${ar(currentAyah)}`
                      : `⏸ الآية ${ar(currentAyah)} · اضغط للاستئناف`}
                  </Text>
                </View>
              )}

              <View style={[styles.ornamentRowBottom, { borderTopColor: borderColor + "60" }]}>
                <Text style={[styles.ornamentText, { color: borderColor }]}>❧ ✦ ❧</Text>
              </View>
            </View>
          </View>
        )}

        {/* ═══ WORD MODE ══════════════════════════════════════════════════════ */}
        {wordMode && (
          <View style={styles.wordModeContainer}>
            {showBismillah && (
              <View style={[styles.wordBismillah, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.bismillahText, { color: colors.primary, fontSize: fontSize }]}>
                  بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                </Text>
              </View>
            )}
            {data.ayahs.map((ayah) => {
              const isActive   = currentAyah === ayah.numberInSurah;
              const isBookmark = lastReadAyah === ayah.numberInSurah;
              const display    = showBismillah && ayah.numberInSurah === 1
                ? stripLeadingBasmala(ayah.text) : ayah.text;
              const words = display.trim().split(/\s+/).filter((w) => w.length > 0);
              return (
                <View
                  key={ayah.numberInSurah}
                  style={[
                    styles.wordAyahBlock,
                    {
                      backgroundColor: isActive ? colors.primary + "0C" : colors.card,
                      borderColor: isBookmark ? markerColor : isActive ? colors.primary + "60" : colors.border,
                      borderLeftWidth: isBookmark ? 3 : 1,
                      borderLeftColor: isBookmark ? markerColor : isActive ? colors.primary + "60" : colors.border,
                    },
                  ]}
                >
                  <View style={styles.wordAyahHeader}>
                    {isBookmark && <Feather name="bookmark" size={13} color={markerColor} style={{ marginRight: 6 }} />}
                    <Pressable
                      onPress={() => !_globalBusy && !isAudioLoading && handleAyahTap(ayah.numberInSurah)}
                      style={[styles.ayahNumBadge, { backgroundColor: isActive ? colors.primary : colors.primary + "20" }]}
                    >
                      <Text style={[styles.ayahNumText, { color: isActive ? "#fff" : colors.primary }]}>
                        ﴿{ar(ayah.numberInSurah)}﴾
                      </Text>
                    </Pressable>
                    <Text style={[styles.ayahTapHint, { color: colors.mutedForeground }]}>اضغط لتشغيل الآية</Text>
                  </View>
                  <View style={styles.wordChipRow}>
                    {words.map((word, i) => {
                      const wordIdx      = i + 1;
                      const isActiveWord = playingWordAyah === ayah.numberInSurah && currentPlayingWord === wordIdx;
                      return (
                        <Pressable
                          key={i}
                          onPress={() => { saveBookmark(ayah.numberInSurah); playSingleWordAudio(`${surahId}_${ayah.numberInSurah}_${wordIdx}`); }}
                          style={({ pressed }) => [
                            styles.wordChip,
                            {
                              backgroundColor: isActiveWord ? colors.primary : colors.background,
                              borderColor:     isActiveWord ? colors.primary : colors.border,
                              opacity: pressed ? 0.75 : 1,
                            },
                          ]}
                        >
                          <Text style={[styles.wordChipText, { color: isActiveWord ? "#fff" : inkColor, fontSize: fontSize - 4 }]}>
                            {word}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <View style={styles.reciterStrip}>
          <Text style={[styles.reciterStripText, { color: colors.mutedForeground }]}>{currentReciter.nameAr}</Text>
        </View>
      </ScrollView>

      {currentAyah !== null && (
        <AudioPlayer
          currentAyah={currentAyah}
          totalAyahs={data?.ayahs.length ?? 0}
          isPlaying={isPlaying}
          isLoading={isAudioLoading}
          reciter={currentReciter}
          onPlayPause={handlePlayPause}
          onPrev={handlePrev}
          onNext={handleNext}
          onClose={handleClose}
          onCycleReciter={handleOpenReciterPicker}
          bottomOffset={insets.bottom}
        />
      )}

      {/* ── Reciter picker modal ── */}
      <Modal
        visible={showReciterModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowReciterModal(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowReciterModal(false)}
        >
          <Pressable style={[styles.modalSheet, { backgroundColor: colors.card }]} onPress={() => {}}>
            {/* Header */}
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>اختر القارئ</Text>
              <TouchableOpacity onPress={() => setShowReciterModal(false)} style={styles.modalClose}>
                <Feather name="x" size={18} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            {/* Reciter list */}
            {RECITERS.map((r, i) => {
              const isSelected = i === reciterIndex;
              return (
                <TouchableOpacity
                  key={r.id}
                  onPress={() => handleSelectReciter(i)}
                  style={[
                    styles.reciterOption,
                    {
                      backgroundColor: isSelected ? colors.primary + "12" : "transparent",
                      borderBottomColor: colors.border,
                    },
                  ]}
                >
                  <View style={styles.reciterOptionLeft}>
                    <View style={[styles.reciterRadio, {
                      borderColor: isSelected ? colors.primary : colors.mutedForeground,
                      backgroundColor: isSelected ? colors.primary : "transparent",
                    }]}>
                      {isSelected && <View style={styles.reciterRadioDot} />}
                    </View>
                    <View>
                      <Text style={[styles.reciterOptionAr, { color: isSelected ? colors.primary : colors.foreground }]}>
                        {r.nameAr}
                      </Text>
                      <Text style={[styles.reciterOptionEn, { color: colors.mutedForeground }]}>
                        {r.name}
                      </Text>
                    </View>
                  </View>
                  {isSelected && <Feather name="check" size={16} color={colors.primary} />}
                </TouchableOpacity>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container:         { flex: 1 },
  gradientHeader:    { paddingHorizontal: 16, paddingBottom: 14 },
  headerRow:         { flexDirection: "row", alignItems: "center" },
  headerSide:        { width: 72, flexDirection: "row", gap: 6, alignItems: "center" },
  headerCenter:      { flex: 1, alignItems: "center", gap: 3 },
  backBtn:           { padding: 4 },
  headerArabicWhite: { fontSize: 22, fontWeight: "700", color: "#FFFFFF", textAlign: "center" },
  headerSubWhite:    { fontSize: 12, color: "rgba(255,255,255,0.75)", textAlign: "center" },
  fontBtn:           { width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  fontBtnText:       { fontSize: 12, fontWeight: "700", color: "#FFFFFF" },
  controlBar:        { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 8, gap: 8, borderBottomWidth: 1 },
  playSurahBtn:      { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20 },
  playSurahText:     { fontSize: 12, fontWeight: "700", color: "#fff" },
  reciterChip:       { flex: 1, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 14, borderWidth: 1 },
  reciterChipText:   { flex: 1, fontSize: 11, fontWeight: "500" },
  modeToggle:        { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, borderWidth: 1 },
  modeToggleText:    { fontSize: 11, fontWeight: "600" },
  scrollContent:     { paddingHorizontal: 10, paddingTop: 12 },
  bookmarkBanner:    { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1, marginBottom: 10 },
  bookmarkText:      { fontSize: 13, fontWeight: "600" },
  pageOuter:         { borderWidth: 2, borderRadius: 4, padding: 6, shadowColor: "#000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.13, shadowRadius: 8, elevation: 4 },
  pageInner:         { borderWidth: 1, borderRadius: 2, overflow: "hidden" },
  ornamentRow:       { alignItems: "center", paddingVertical: 10, borderBottomWidth: 1 },
  ornamentRowBottom: { alignItems: "center", paddingVertical: 10, borderTopWidth: 1 },
  ornamentText:      { fontSize: 14, letterSpacing: 8 },
  bismillahRow:      { alignItems: "center", paddingVertical: 20, paddingHorizontal: 16, borderBottomWidth: 1 },
  bismillahText:     { textAlign: "center", fontWeight: "500", lineHeight: 52 },
  pageText:          { paddingHorizontal: 22, paddingVertical: 18, textAlign: "right", writingDirection: "rtl", fontWeight: "400", letterSpacing: 0.3 },
  playingBar:        { marginHorizontal: 16, marginBottom: 12, borderRadius: 8, borderWidth: 1, paddingVertical: 8, paddingHorizontal: 14, alignItems: "center" },
  playingBarText:    { fontSize: 13, fontWeight: "600" },
  reciterStrip:      { alignItems: "center", paddingVertical: 14 },
  reciterStripText:  { fontSize: 12, fontWeight: "500" },
  // ── Reciter modal ──
  modalOverlay:       { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalSheet:         { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 32, shadowColor: "#000", shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 20 },
  modalHeader:        { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1 },
  modalTitle:         { fontSize: 17, fontWeight: "700" },
  modalClose:         { padding: 4 },
  reciterOption:      { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  reciterOptionLeft:  { flexDirection: "row", alignItems: "center", gap: 14 },
  reciterRadio:       { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  reciterRadioDot:    { width: 8, height: 8, borderRadius: 4, backgroundColor: "#fff" },
  reciterOptionAr:    { fontSize: 16, fontWeight: "700", textAlign: "right" },
  reciterOptionEn:    { fontSize: 12, fontWeight: "400", marginTop: 1 },
  wordModeContainer: { gap: 8 },
  wordBismillah:     { padding: 16, borderRadius: 12, borderWidth: 1, alignItems: "center", marginBottom: 4 },
  wordAyahBlock:     { borderRadius: 12, borderWidth: 1, padding: 12, gap: 10 },
  wordAyahHeader:    { flexDirection: "row", alignItems: "center", gap: 6 },
  ayahNumBadge:      { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14 },
  ayahNumText:       { fontSize: 13, fontWeight: "700" },
  ayahTapHint:       { fontSize: 10, flex: 1, textAlign: "right" },
  wordChipRow:       { flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "flex-end" },
  wordChip:          { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1 },
  wordChipText:      { fontWeight: "500", writingDirection: "rtl" },
});
