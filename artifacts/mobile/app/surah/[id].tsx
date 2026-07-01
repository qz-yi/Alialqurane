import AsyncStorage from "@react-native-async-storage/async-storage";
import AudioPlayer, { type Reciter } from "@/components/AudioPlayer";
import { SURAHS } from "@/constants/surahs";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { useTranslations } from "@/hooks/useTranslations";
import { getGlobalAyahNumber } from "@/utils/ayahNumbers";
import { Feather } from "@expo/vector-icons";
import { Audio, type AVPlaybackStatus } from "expo-av";
import * as FileSystem from "expo-file-system";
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

const CACHE_VERSION = "v2";

// ── Audio disk cache ────────────────────────────────────────────────────────
const AUDIO_DIR = (FileSystem.documentDirectory ?? "") + "quran_audio/";
const IS_WEB = Platform.OS === "web";

async function getAudioUri(reciterId: string, globalAyahNum: number): Promise<string> {
  const remoteUrl = `https://cdn.islamic.network/quran/audio/128/${reciterId}/${globalAyahNum}.mp3`;
  if (IS_WEB || !FileSystem.documentDirectory) return remoteUrl;

  const safeId = reciterId.replace(/\./g, "_");
  const localUri = AUDIO_DIR + `${safeId}_${globalAyahNum}.mp3`;

  try {
    const info = await FileSystem.getInfoAsync(localUri);
    if (info.exists) return localUri;

    const dirInfo = await FileSystem.getInfoAsync(AUDIO_DIR);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(AUDIO_DIR, { intermediates: true });
    }

    const { uri } = await FileSystem.downloadAsync(remoteUrl, localUri);
    return uri;
  } catch {
    return remoteUrl;
  }
}

// ── Surah text cache ────────────────────────────────────────────────────────
async function fetchSurahCached(id: number): Promise<SurahData> {
  const cacheKey = `quran_surah_${CACHE_VERSION}_${id}`;
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch (_e) {}

  const res = await fetch(`https://api.alquran.cloud/v1/surah/${id}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  const data: SurahData = json.data;

  try { await AsyncStorage.setItem(cacheKey, JSON.stringify(data)); } catch (_e) {}
  return data;
}

export const RECITERS: Reciter[] = [
  { id: "ar.alafasy", nameAr: "مشاري العفاسي", name: "Mishary Alafasy" },
  { id: "ar.husary", nameAr: "محمود خليل الحصري", name: "Mahmoud Al-Husary" },
  { id: "ar.minshawi", nameAr: "محمد صديق المنشاوي", name: "Mohamed Siddiq El-Minshawi" },
];

// ── Arabic helpers ───────────────────────────────────────────────────────────
function isDiacritic(code: number): boolean {
  return (code >= 0x0610 && code <= 0x061a) ||
         (code >= 0x064b && code <= 0x065f) ||
         code === 0x0670;
}
function removeDiacritics(s: string): string {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    if (!isDiacritic(s.charCodeAt(i))) out += s[i];
  }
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
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
function toArabicIndic(n: number): string {
  return n.toString().replace(/[0-9]/g, (d) => ARABIC_DIGITS[parseInt(d)]);
}

export default function SurahScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const t = useTranslations();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { recordRead, fontSize, increaseFontSize, decreaseFontSize } = useApp();

  const surahId = parseInt(id ?? "1", 10);
  const meta = SURAHS.find((s) => s.id === surahId);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["surah", surahId],
    queryFn: () => fetchSurahCached(surahId),
    staleTime: Infinity,
    retry: 2,
  });

  // ── Audio state ─────────────────────────────────────────────────────────────
  const [currentAyah, setCurrentAyah] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const [reciterIndex, setReciterIndex] = useState(0);

  const soundRef = useRef<Audio.Sound | null>(null);
  const currentAyahRef = useRef<number | null>(null);
  const reciterIndexRef = useRef(0);
  const dataRef = useRef<SurahData | null>(null);
  const statusCallbackRef = useRef<((s: AVPlaybackStatus) => void) | null>(null);
  // ── Debounce: prevents multi-tap during load ────────────────────────────────
  const busyRef = useRef(false);

  useEffect(() => { dataRef.current = data ?? null; }, [data]);
  useEffect(() => { reciterIndexRef.current = reciterIndex; }, [reciterIndex]);

  useEffect(() => {
    Audio.setAudioModeAsync({ playsInSilentModeIOS: true }).catch(() => {});
    return () => {
      soundRef.current?.stopAsync().catch(() => {});
      soundRef.current?.unloadAsync().catch(() => {});
    };
  }, []);

  useEffect(() => { recordRead(); }, []);

  const onPlaybackStatusUpdate = useCallback((status: AVPlaybackStatus) => {
    statusCallbackRef.current?.(status);
  }, []);

  const stopSound = useCallback(async () => {
    if (soundRef.current) {
      try {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
      } catch (_e) {}
      soundRef.current = null;
    }
  }, []);

  const playAyah = useCallback(
    async (ayahNum: number) => {
      setIsAudioLoading(true);
      busyRef.current = true;
      await stopSound();

      const globalNum = getGlobalAyahNumber(surahId, ayahNum);
      const reciterId = RECITERS[reciterIndexRef.current].id;
      const audioUri = await getAudioUri(reciterId, globalNum);

      try {
        const { sound } = await Audio.Sound.createAsync(
          { uri: audioUri },
          { shouldPlay: true },
          onPlaybackStatusUpdate
        );
        soundRef.current = sound;
        currentAyahRef.current = ayahNum;
        setCurrentAyah(ayahNum);
        setIsPlaying(true);
      } catch (_e) {
        setIsPlaying(false);
        currentAyahRef.current = null;
        setCurrentAyah(null);
      } finally {
        setIsAudioLoading(false);
        busyRef.current = false;
      }
    },
    [surahId, stopSound, onPlaybackStatusUpdate]
  );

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

  const handleAyahTap = useCallback(
    async (ayahNum: number) => {
      // ── Anti-spam debounce: ignore if already loading ─────────────────────
      if (busyRef.current || isAudioLoading) return;

      if (currentAyah === ayahNum) {
        if (isPlaying) {
          await soundRef.current?.pauseAsync().catch(() => {});
          setIsPlaying(false);
        } else {
          await soundRef.current?.playAsync().catch(() => {});
          setIsPlaying(true);
        }
      } else {
        await playAyah(ayahNum);
      }
    },
    [currentAyah, isPlaying, playAyah, isAudioLoading]
  );

  const handlePlayPause = useCallback(async () => {
    if (currentAyah === null) return;
    if (isPlaying) {
      await soundRef.current?.pauseAsync().catch(() => {});
      setIsPlaying(false);
    } else if (soundRef.current) {
      await soundRef.current.playAsync().catch(() => {});
      setIsPlaying(true);
    } else {
      await playAyah(currentAyah);
    }
  }, [currentAyah, isPlaying, playAyah]);

  const handlePrev = useCallback(() => {
    if (currentAyah && currentAyah > 1) playAyah(currentAyah - 1);
  }, [currentAyah, playAyah]);

  const handleNext = useCallback(() => {
    if (currentAyah && data && currentAyah < data.ayahs.length) {
      playAyah(currentAyah + 1);
    }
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
    if (currentAyah !== null) {
      await playAyah(currentAyah);
    }
  }, [currentAyah, playAyah]);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const showBismillah = surahId !== 9 && surahId !== 1;

  // ── Parchment / Mushaf page background ─────────────────────────────────────
  const parchment = colors.isDark ? "#1C1A15" : "#FAF7EE";
  const inkColor = colors.isDark ? "#EDE8D9" : "#1A1008";
  const markerColor = colors.isDark ? "#C9A84C" : "#8B6914";

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* ── Header ── */}
      <LinearGradient
        colors={[colors.gradientStart, colors.gradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.gradientHeader, { paddingTop: topPad + 8 }]}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerSide}>
            <Pressable
              onPress={() => router.back()}
              style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Feather name="chevron-right" size={24} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={styles.headerCenter}>
            <Text style={styles.headerArabicWhite}>{meta?.arabicName ?? ""}</Text>
            <Text style={styles.headerSubWhite}>
              {meta?.transliteration} · {meta?.versesCount} {t.verses} · {meta?.revelationType}
            </Text>
          </View>

          <View style={styles.headerSide}>
            <Pressable
              onPress={increaseFontSize}
              style={[styles.fontBtn, { backgroundColor: "rgba(255,255,255,0.2)" }]}
            >
              <Text style={styles.fontBtnText}>{t.fontBigger}</Text>
            </Pressable>
            <Pressable
              onPress={decreaseFontSize}
              style={[styles.fontBtn, { backgroundColor: "rgba(255,255,255,0.2)" }]}
            >
              <Text style={styles.fontBtnText}>{t.fontSmaller}</Text>
            </Pressable>
          </View>
        </View>
      </LinearGradient>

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
          <Pressable
            onPress={() => refetch()}
            style={[styles.retryBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.retryText, { color: colors.primaryForeground }]}>{t.retry}</Text>
          </Pressable>
        </View>
      )}

      {/* ── Mushaf Page ── */}
      {data && !isLoading && (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: currentAyah !== null ? insets.bottom + 140 : insets.bottom + 40 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Page frame */}
          <View style={[styles.mushafPage, { backgroundColor: parchment, borderColor: markerColor + "55" }]}>

            {/* Ornamental top border */}
            <View style={[styles.ornamentBar, { borderColor: markerColor + "60" }]}>
              <Text style={[styles.ornamentText, { color: markerColor }]}>
                ٭ ٭ ٭
              </Text>
            </View>

            {/* Bismillah */}
            {showBismillah && (
              <View style={styles.bismillahRow}>
                <Text style={[styles.bismillahText, { color: inkColor, fontSize: fontSize + 3 }]}>
                  بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                </Text>
              </View>
            )}

            {/* ── Continuous flowing Mushaf text ── */}
            {/*
              All ayahs are rendered as nested <Text> inside ONE parent <Text>.
              This produces a true continuous RTL paragraph — just like a printed Mushaf —
              where text wraps from line to line across verse boundaries. Each nested
              <Text> has its own onPress so individual ayah taps still work.
            */}
            <Text
              style={[
                styles.pageText,
                { fontSize, lineHeight: fontSize * 2.25, color: inkColor },
              ]}
              textBreakStrategy="balanced"
            >
              {data.ayahs.map((ayah) => {
                const isActive = currentAyah === ayah.numberInSurah;
                const displayText =
                  showBismillah && ayah.numberInSurah === 1
                    ? stripLeadingBasmala(ayah.text)
                    : ayah.text;
                return (
                  <Text
                    key={ayah.numberInSurah}
                    onPress={() => handleAyahTap(ayah.numberInSurah)}
                    style={
                      isActive
                        ? { color: colors.primary, backgroundColor: colors.primary + "1A" }
                        : undefined
                    }
                  >
                    {displayText}
                    {/* Inline verse-end marker ﴿٣﴾ */}
                    <Text style={{ color: isActive ? colors.primary : markerColor, fontSize: fontSize * 0.78, fontWeight: "700" }}>
                      {"\u00A0"}﴿{toArabicIndic(ayah.numberInSurah)}﴾{"\u00A0"}
                    </Text>
                  </Text>
                );
              })}
            </Text>

            {/* Ornamental bottom border */}
            <View style={[styles.ornamentBar, { borderColor: markerColor + "60" }]}>
              <Text style={[styles.ornamentText, { color: markerColor }]}>
                ٭ ٭ ٭
              </Text>
            </View>

            {/* Now-playing indicator within the page */}
            {currentAyah !== null && (
              <View style={[styles.playingBar, { backgroundColor: colors.primary + "18", borderColor: colors.primary + "40" }]}>
                <Text style={[styles.playingBarText, { color: colors.primary }]}>
                  {isAudioLoading
                    ? "⏳ جاري التحميل..."
                    : isPlaying
                    ? `▶ الآية ${toArabicIndic(currentAyah)}`
                    : `⏸ الآية ${toArabicIndic(currentAyah)} · اضغط للاستئناف`}
                </Text>
              </View>
            )}
          </View>

          {/* Reciter info strip */}
          <View style={styles.reciterStrip}>
            <Text style={[styles.reciterText, { color: colors.mutedForeground }]}>
              {RECITERS[reciterIndex].nameAr}
            </Text>
          </View>
        </ScrollView>
      )}

      {/* ── Audio Player ── */}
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
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16, paddingHorizontal: 32 },
  statusText: { fontSize: 16, textAlign: "center" },
  retryBtn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 20 },
  retryText: { fontSize: 16, fontWeight: "600" },
  scrollContent: { paddingHorizontal: 12, paddingTop: 16 },

  // ── Mushaf page ─────────────────────────────────────────────────────────────
  mushafPage: {
    borderWidth: 1,
    borderRadius: 4,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius: 6,
    elevation: 3,
  },
  ornamentBar: {
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  ornamentText: {
    fontSize: 14,
    letterSpacing: 6,
  },
  bismillahRow: {
    alignItems: "center",
    paddingVertical: 18,
    paddingHorizontal: 16,
  },
  bismillahText: {
    textAlign: "center",
    fontWeight: "500",
    lineHeight: 52,
  },
  pageText: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    textAlign: "right",
    writingDirection: "rtl",
    fontWeight: "400",
    letterSpacing: 0.2,
  },
  playingBar: {
    margin: 12,
    borderRadius: 8,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 14,
    alignItems: "center",
  },
  playingBarText: {
    fontSize: 13,
    fontWeight: "600",
  },
  reciterStrip: {
    alignItems: "center",
    paddingVertical: 12,
  },
  reciterText: {
    fontSize: 12,
    fontWeight: "500",
  },
});
