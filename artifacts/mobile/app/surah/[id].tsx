import AsyncStorage from "@react-native-async-storage/async-storage";
import AudioPlayer, { type Reciter } from "@/components/AudioPlayer";
import { SURAHS } from "@/constants/surahs";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { useTranslations } from "@/hooks/useTranslations";
import { getGlobalAyahNumber } from "@/utils/ayahNumbers";
import { Feather } from "@expo/vector-icons";
import { Audio, type AVPlaybackStatus } from "expo-av";

import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";

interface Ayah {
  numberInSurah: number;
  text: string;
}
interface SurahData {
  ayahs: Ayah[];
  name: string;
  numberOfAyahs: number;
}

// ── Word-level audio CDN ─────────────────────────────────────────────────────
const WORD_RECITER_CODE: Record<string, string> = {
  "ar.alafasy": "Alafasy",
  "ar.husary": "Husary",
  "ar.minshawi": "Minshawi",
};

function getAudioUri(reciterId: string, globalAyahNum: number): string {
  return `https://cdn.islamic.network/quran/audio/128/${reciterId}/${globalAyahNum}.mp3`;
}

async function fetchSurahCached(id: number): Promise<SurahData> {
  const key = `quran_surah_v2_${id}`;
  try {
    const cached = await AsyncStorage.getItem(key);
    if (cached) return JSON.parse(cached);
  } catch {}
  const res = await fetch(`https://api.alquran.cloud/v1/surah/${id}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  try { await AsyncStorage.setItem(key, JSON.stringify(json.data)); } catch {}
  return json.data;
}

export const RECITERS: Reciter[] = [
  { id: "ar.alafasy", nameAr: "مشاري العفاسي", name: "Mishary Alafasy" },
  { id: "ar.husary", nameAr: "محمود خليل الحصري", name: "Mahmoud Al-Husary" },
  { id: "ar.minshawi", nameAr: "محمد صديق المنشاوي", name: "Mohamed Siddiq El-Minshawi" },
];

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
  const bare = removeDiacritics(trimmed);
  if (!bare.startsWith(BASMALA_BARE)) return text;
  let bareConsumed = 0;
  let i = 0;
  while (i < trimmed.length && bareConsumed < BASMALA_BARE.length) {
    if (!isDiacritic(trimmed.charCodeAt(i))) bareConsumed++;
    i++;
  }
  while (i < trimmed.length && isDiacritic(trimmed.charCodeAt(i))) i++;
  return trimmed.slice(i).trimStart();
}
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const ar = (n: number) => n.toString().replace(/[0-9]/g, (d) => AR_DIGITS[+d]);

export default function SurahScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const t = useTranslations();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { recordRead, fontSize, increaseFontSize, decreaseFontSize, isDark } = useApp();

  const surahId = parseInt(id ?? "1", 10);
  const meta = SURAHS.find((s) => s.id === surahId);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["surah", surahId],
    queryFn: () => fetchSurahCached(surahId),
    staleTime: Infinity,
    retry: 2,
  });

  // ── View modes ───────────────────────────────────────────────────────────────
  const [wordMode, setWordMode] = useState(false);

  // ── Bookmark / last-read ────────────────────────────────────────────────────
  const [lastReadAyah, setLastReadAyah] = useState<number | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const scrollYRef = useRef(0);

  const BOOKMARK_KEY = `bookmark_${surahId}`;
  const SCROLL_KEY = `scroll_${surahId}`;

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(BOOKMARK_KEY),
      AsyncStorage.getItem(SCROLL_KEY),
    ]).then(([bm, sy]) => {
      if (bm) setLastReadAyah(parseInt(bm, 10));
      if (sy) {
        const y = parseFloat(sy);
        // Delay scroll until after first render
        setTimeout(() => scrollRef.current?.scrollTo({ y, animated: false }), 600);
      }
    });
  }, []);

  const saveBookmark = useCallback((ayahNum: number) => {
    setLastReadAyah(ayahNum);
    AsyncStorage.setItem(BOOKMARK_KEY, ayahNum.toString());
  }, [BOOKMARK_KEY]);

  const handleScrollEnd = useCallback(() => {
    AsyncStorage.setItem(SCROLL_KEY, scrollYRef.current.toString());
  }, [SCROLL_KEY]);

  // ── Audio state ──────────────────────────────────────────────────────────────
  const [currentAyah, setCurrentAyah] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const [reciterIndex, setReciterIndex] = useState(0);
  const [currentPlayingWord, setCurrentPlayingWord] = useState<number | null>(null);

  const soundRef = useRef<Audio.Sound | null>(null);
  const currentAyahRef = useRef<number | null>(null);
  const reciterIndexRef = useRef(0);
  const dataRef = useRef<SurahData | null>(null);
  const statusCallbackRef = useRef<((s: AVPlaybackStatus) => void) | null>(null);
  const busyRef = useRef(false);

  useEffect(() => { dataRef.current = data ?? null; }, [data]);
  useEffect(() => { reciterIndexRef.current = reciterIndex; }, [reciterIndex]);
  useEffect(() => { recordRead(); }, []);

  useEffect(() => {
    Audio.setAudioModeAsync({ playsInSilentModeIOS: true }).catch(() => {});
    return () => {
      soundRef.current?.stopAsync().catch(() => {});
      soundRef.current?.unloadAsync().catch(() => {});
    };
  }, []);

  const onPlaybackStatusUpdate = useCallback((s: AVPlaybackStatus) => {
    statusCallbackRef.current?.(s);
  }, []);

  const stopSound = useCallback(async () => {
    if (soundRef.current) {
      try { await soundRef.current.stopAsync(); await soundRef.current.unloadAsync(); } catch {}
      soundRef.current = null;
    }
    setCurrentPlayingWord(null);
  }, []);

  const playAyah = useCallback(async (ayahNum: number) => {
    setIsAudioLoading(true);
    busyRef.current = true;
    await stopSound();
    const globalNum = getGlobalAyahNumber(surahId, ayahNum);
    const reciterId = RECITERS[reciterIndexRef.current].id;
    const audioUri = await getAudioUri(reciterId, globalNum);
    try {
      const { sound } = await Audio.Sound.createAsync({ uri: audioUri }, { shouldPlay: true }, onPlaybackStatusUpdate);
      soundRef.current = sound;
      currentAyahRef.current = ayahNum;
      setCurrentAyah(ayahNum);
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
      currentAyahRef.current = null;
      setCurrentAyah(null);
    } finally {
      setIsAudioLoading(false);
      busyRef.current = false;
    }
  }, [surahId, stopSound, onPlaybackStatusUpdate]);

  // ── Word-level playback ──────────────────────────────────────────────────────
  const playWord = useCallback(async (ayahNum: number, wordIdx: number) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setIsAudioLoading(true);
    await stopSound();
    const code = WORD_RECITER_CODE[RECITERS[reciterIndexRef.current].id] ?? "Alafasy";
    const url = `https://audio.qurancdn.com/wbw/${surahId}_${ayahNum}_${wordIdx}_${code}.mp3`;
    try {
      const { sound } = await Audio.Sound.createAsync({ uri: url }, { shouldPlay: true });
      soundRef.current = sound;
      setCurrentAyah(ayahNum);
      setCurrentPlayingWord(wordIdx);
      setIsPlaying(true);
      sound.setOnPlaybackStatusUpdate((s) => {
        if (s.isLoaded && s.didJustFinish) {
          setIsPlaying(false);
          setCurrentPlayingWord(null);
          soundRef.current = null;
        }
      });
    } catch {
      setIsPlaying(false);
      setCurrentPlayingWord(null);
    } finally {
      setIsAudioLoading(false);
      busyRef.current = false;
    }
  }, [surahId, stopSound]);

  useEffect(() => {
    statusCallbackRef.current = (status: AVPlaybackStatus) => {
      if (!status.isLoaded) return;
      setIsPlaying(status.isPlaying);
      if (status.didJustFinish) {
        const next = (currentAyahRef.current ?? 0) + 1;
        const d = dataRef.current;
        if (d && next <= d.ayahs.length) {
          playAyah(next);
        } else {
          currentAyahRef.current = null;
          setCurrentAyah(null);
          setIsPlaying(false);
        }
      }
    };
  }, [playAyah]);

  const handleAyahTap = useCallback(async (ayahNum: number) => {
    if (busyRef.current || isAudioLoading) return;
    saveBookmark(ayahNum);
    if (currentAyah === ayahNum) {
      if (isPlaying) { await soundRef.current?.pauseAsync().catch(() => {}); setIsPlaying(false); }
      else { await soundRef.current?.playAsync().catch(() => {}); setIsPlaying(true); }
    } else {
      await playAyah(ayahNum);
    }
  }, [currentAyah, isPlaying, playAyah, isAudioLoading, saveBookmark]);

  const handlePlaySurah = useCallback(async () => {
    if (busyRef.current) return;
    if (isPlaying && currentAyah !== null) {
      await soundRef.current?.pauseAsync().catch(() => {});
      setIsPlaying(false);
    } else if (currentAyah === null) {
      await playAyah(1);
    } else {
      await soundRef.current?.playAsync().catch(() => {});
      setIsPlaying(true);
    }
  }, [isPlaying, currentAyah, playAyah]);

  const handlePlayPause = useCallback(async () => {
    if (currentAyah === null) return;
    if (isPlaying) { await soundRef.current?.pauseAsync().catch(() => {}); setIsPlaying(false); }
    else if (soundRef.current) { await soundRef.current.playAsync().catch(() => {}); setIsPlaying(true); }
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

  const handleCycleReciter = useCallback(async () => {
    const next = (reciterIndexRef.current + 1) % RECITERS.length;
    reciterIndexRef.current = next;
    setReciterIndex(next);
    if (currentAyah !== null) await playAyah(currentAyah);
  }, [currentAyah, playAyah]);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const showBismillah = surahId !== 9 && surahId !== 1;
  const parchment = isDark ? "#1C1A15" : "#FAF7EE";
  const inkColor = isDark ? "#EDE8D9" : "#1A1008";
  const markerColor = isDark ? "#C9A84C" : "#8B6914";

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
      {data && !isLoading && (
        <View style={[styles.controlBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          {/* Play Surah */}
          <Pressable onPress={handlePlaySurah} style={[styles.playSurahBtn, { backgroundColor: colors.primary }]}>
            <Feather name={isPlaying && currentAyah !== null ? "pause" : "play"} size={13} color="#fff" />
            <Text style={styles.playSurahText}>
              {isPlaying && currentAyah !== null ? "إيقاف" : "تشغيل السورة"}
            </Text>
          </Pressable>

          {/* Reciter chip (tap to cycle) */}
          <Pressable onPress={handleCycleReciter} style={[styles.reciterChip, { borderColor: colors.border }]}>
            <Feather name="headphones" size={11} color={colors.primary} />
            <Text style={[styles.reciterChipText, { color: colors.foreground }]} numberOfLines={1}>
              {RECITERS[reciterIndex].nameAr}
            </Text>
            <Feather name="refresh-cw" size={10} color={colors.mutedForeground} />
          </Pressable>

          {/* Word/Mushaf mode toggle */}
          <Pressable
            onPress={() => setWordMode((v) => !v)}
            style={[styles.modeToggle, { backgroundColor: wordMode ? colors.primary + "22" : "transparent", borderColor: wordMode ? colors.primary + "60" : colors.border }]}
          >
            <Feather name={wordMode ? "type" : "book-open"} size={15} color={wordMode ? colors.primary : colors.mutedForeground} />
            <Text style={[styles.modeToggleText, { color: wordMode ? colors.primary : colors.mutedForeground }]}>
              {wordMode ? "كلمة" : "مصحف"}
            </Text>
          </Pressable>
        </View>
      )}

      {/* ── Loading / Error ── */}
      {isLoading && (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={[styles.statusText, { color: colors.mutedForeground }]}>{t.loading}</Text>
        </View>
      )}
      {isError && (
        <View style={styles.center}>
          <Feather name="wifi-off" size={40} color={colors.mutedForeground} />
          <Text style={[styles.statusText, { color: colors.mutedForeground }]}>{t.errorLoad}</Text>
          <Pressable onPress={() => refetch()} style={[styles.retryBtn, { backgroundColor: colors.primary }]}>
            <Text style={[styles.retryText, { color: colors.primaryForeground }]}>{t.retry}</Text>
          </Pressable>
        </View>
      )}

      {data && !isLoading && (
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: currentAyah !== null ? insets.bottom + 140 : insets.bottom + 40 }]}
          showsVerticalScrollIndicator={false}
          onScroll={(e) => { scrollYRef.current = e.nativeEvent.contentOffset.y; }}
          scrollEventThrottle={100}
          onScrollEndDrag={handleScrollEnd}
          onMomentumScrollEnd={handleScrollEnd}
        >
          {/* ── Last-read bookmark banner ── */}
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

          {/* ═══════════════════════════════════════════════════════════════════
              MUSHAF MODE — single flowing RTL text block
          ═══════════════════════════════════════════════════════════════════ */}
          {!wordMode && (
            <View style={[styles.mushafPage, { backgroundColor: parchment, borderColor: markerColor + "55" }]}>
              <View style={[styles.ornamentBar, { borderColor: markerColor + "60" }]}>
                <Text style={[styles.ornamentText, { color: markerColor }]}>٭ ٭ ٭</Text>
              </View>

              {showBismillah && (
                <View style={styles.bismillahRow}>
                  <Text style={[styles.bismillahText, { color: inkColor, fontSize: fontSize + 3 }]}>
                    بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                  </Text>
                </View>
              )}

              <Text
                style={[styles.pageText, { fontSize, lineHeight: fontSize * 2.25, color: inkColor }]}
                textBreakStrategy="balanced"
              >
                {data.ayahs.map((ayah) => {
                  const isActive = currentAyah === ayah.numberInSurah;
                  const isBookmarked = lastReadAyah === ayah.numberInSurah;
                  const displayText = showBismillah && ayah.numberInSurah === 1
                    ? stripLeadingBasmala(ayah.text) : ayah.text;
                  return (
                    <Text
                      key={ayah.numberInSurah}
                      onPress={() => handleAyahTap(ayah.numberInSurah)}
                      style={
                        isActive
                          ? { color: colors.primary, backgroundColor: colors.primary + "1A" }
                          : isBookmarked
                          ? { color: colors.foreground, backgroundColor: markerColor + "12" }
                          : undefined
                      }
                    >
                      {displayText}
                      <Text style={{ color: isActive ? colors.primary : markerColor, fontSize: fontSize * 0.78, fontWeight: "700" }}>
                        {"\u00A0"}﴿{ar(ayah.numberInSurah)}﴾{"\u00A0"}
                      </Text>
                      {isBookmarked && !isActive && (
                        <Text style={{ color: markerColor, fontSize: fontSize * 0.55 }}>{"🔖"}</Text>
                      )}
                    </Text>
                  );
                })}
              </Text>

              <View style={[styles.ornamentBar, { borderColor: markerColor + "60" }]}>
                <Text style={[styles.ornamentText, { color: markerColor }]}>٭ ٭ ٭</Text>
              </View>

              {currentAyah !== null && (
                <View style={[styles.playingBar, { backgroundColor: colors.primary + "18", borderColor: colors.primary + "40" }]}>
                  <Text style={[styles.playingBarText, { color: colors.primary }]}>
                    {isAudioLoading ? "⏳ جاري التحميل..." : isPlaying ? `▶ الآية ${ar(currentAyah)}` : `⏸ الآية ${ar(currentAyah)} · اضغط للاستئناف`}
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* ═══════════════════════════════════════════════════════════════════
              WORD MODE — individual ayah blocks with tappable word chips
          ═══════════════════════════════════════════════════════════════════ */}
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
                const isActive = currentAyah === ayah.numberInSurah;
                const isBookmarked = lastReadAyah === ayah.numberInSurah;
                const displayText = showBismillah && ayah.numberInSurah === 1
                  ? stripLeadingBasmala(ayah.text) : ayah.text;
                const words = displayText.trim().split(/\s+/).filter((w) => w.length > 0);

                return (
                  <View
                    key={ayah.numberInSurah}
                    style={[
                      styles.wordAyahBlock,
                      {
                        backgroundColor: isActive ? colors.primary + "0C" : colors.card,
                        borderColor: isBookmarked ? markerColor : isActive ? colors.primary + "60" : colors.border,
                        borderLeftWidth: isBookmarked ? 3 : 1,
                        borderLeftColor: isBookmarked ? markerColor : isActive ? colors.primary + "60" : colors.border,
                      },
                    ]}
                  >
                    {/* Ayah number row */}
                    <View style={styles.wordAyahHeader}>
                      {isBookmarked && <Feather name="bookmark" size={13} color={markerColor} style={{ marginRight: 6 }} />}
                      <Pressable
                        onPress={() => handleAyahTap(ayah.numberInSurah)}
                        style={[styles.ayahNumBadge, { backgroundColor: isActive ? colors.primary : colors.primary + "20" }]}
                      >
                        <Text style={[styles.ayahNumText, { color: isActive ? "#fff" : colors.primary }]}>
                          ﴿{ar(ayah.numberInSurah)}﴾
                        </Text>
                      </Pressable>
                      <Text style={[styles.ayahTapHint, { color: colors.mutedForeground }]}>اضغط لتشغيل الآية</Text>
                    </View>

                    {/* Word chips (RTL flex-wrap) */}
                    <View style={styles.wordChipRow}>
                      {words.map((word, i) => {
                        const wordIdx = i + 1;
                        const isActiveWord = isActive && currentPlayingWord === wordIdx;
                        return (
                          <Pressable
                            key={i}
                            onPress={() => { saveBookmark(ayah.numberInSurah); playWord(ayah.numberInSurah, wordIdx); }}
                            style={({ pressed }) => [
                              styles.wordChip,
                              {
                                backgroundColor: isActiveWord ? colors.primary : colors.background,
                                borderColor: isActiveWord ? colors.primary : colors.border,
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
            <Text style={[styles.reciterStripText, { color: colors.mutedForeground }]}>{RECITERS[reciterIndex].nameAr}</Text>
          </View>
        </ScrollView>
      )}

      {currentAyah !== null && (
        <AudioPlayer
          currentAyah={currentAyah}
          totalAyahs={data?.ayahs.length ?? 0}
          isPlaying={isPlaying}
          isLoading={isAudioLoading}
          reciter={RECITERS[reciterIndex]}
          onPlayPause={handlePlayPause}
          onPrev={handlePrev}
          onNext={handleNext}
          onClose={handleClose}
          onCycleReciter={handleCycleReciter}
          bottomOffset={insets.bottom}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  gradientHeader: { paddingHorizontal: 16, paddingBottom: 14 },
  headerRow: { flexDirection: "row", alignItems: "center" },
  headerSide: { width: 72, flexDirection: "row", gap: 6, alignItems: "center" },
  headerCenter: { flex: 1, alignItems: "center", gap: 3 },
  backBtn: { padding: 4 },
  headerArabicWhite: { fontSize: 22, fontWeight: "700", color: "#FFFFFF", textAlign: "center" },
  headerSubWhite: { fontSize: 12, color: "rgba(255,255,255,0.75)", textAlign: "center" },
  fontBtn: { width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  fontBtnText: { fontSize: 12, fontWeight: "700", color: "#FFFFFF" },
  // Control bar
  controlBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    borderBottomWidth: 1,
  },
  playSurahBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  playSurahText: { fontSize: 12, fontWeight: "700", color: "#fff" },
  reciterChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  reciterChipText: { flex: 1, fontSize: 11, fontWeight: "500" },
  modeToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  modeToggleText: { fontSize: 11, fontWeight: "600" },
  // Status
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16, paddingHorizontal: 32 },
  statusText: { fontSize: 16, textAlign: "center" },
  retryBtn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 20 },
  retryText: { fontSize: 16, fontWeight: "600" },
  scrollContent: { paddingHorizontal: 12, paddingTop: 12 },
  // Bookmark banner
  bookmarkBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
  },
  bookmarkText: { fontSize: 13, fontWeight: "600" },
  // Mushaf page
  mushafPage: { borderWidth: 1, borderRadius: 4, overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.10, shadowRadius: 6, elevation: 3 },
  ornamentBar: { alignItems: "center", paddingVertical: 10, borderBottomWidth: 1 },
  ornamentText: { fontSize: 14, letterSpacing: 6 },
  bismillahRow: { alignItems: "center", paddingVertical: 18, paddingHorizontal: 16 },
  bismillahText: { textAlign: "center", fontWeight: "500", lineHeight: 52 },
  pageText: { paddingHorizontal: 20, paddingVertical: 16, textAlign: "right", writingDirection: "rtl", fontWeight: "400", letterSpacing: 0.2 },
  playingBar: { margin: 12, borderRadius: 8, borderWidth: 1, paddingVertical: 8, paddingHorizontal: 14, alignItems: "center" },
  playingBarText: { fontSize: 13, fontWeight: "600" },
  reciterStrip: { alignItems: "center", paddingVertical: 12 },
  reciterStripText: { fontSize: 12, fontWeight: "500" },
  // Word mode
  wordModeContainer: { gap: 8 },
  wordBismillah: { padding: 16, borderRadius: 12, borderWidth: 1, alignItems: "center", marginBottom: 4 },
  wordAyahBlock: { borderRadius: 12, borderWidth: 1, padding: 12, gap: 10 },
  wordAyahHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  ayahNumBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14 },
  ayahNumText: { fontSize: 13, fontWeight: "700" },
  ayahTapHint: { fontSize: 10, flex: 1, textAlign: "right" },
  wordChipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "flex-end" },
  wordChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1 },
  wordChipText: { fontWeight: "500", writingDirection: "rtl" },
});
