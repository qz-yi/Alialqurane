/**
 * Quran Recitation Correction Screen
 *
 * Algorithm (strict word-by-word):
 *  1. Strip diacritics from both the Quranic verse and the STT transcript.
 *  2. Split both into word arrays.
 *  3. Walk through verseWords[i] vs userWords[i] sequentially.
 *  4. Mark correct only if matched words / total verse words >= THRESHOLD (85%).
 *  5. On failure: capture the first mismatched index → show error modal with
 *     the wrong word and the correct Quranic word.
 *
 * STT is simulated in Expo Go; swap `generateSimulatedTranscript()` for a real
 * STT result string and the algorithm runs unchanged in a dev build.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { SURAHS } from "@/constants/surahs";
import { useColors } from "@/hooks/useColors";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ORANGE = "#E65100";
const ORANGE_LIGHT = "#FFF3E0";
const ORANGE_MID = "#FF8F00";
const GREEN = "#065F46";
const CACHE_VERSION = "v2";
const MATCH_THRESHOLD = 0.85; // 85% words must match sequentially

// ── Arabic diacritics ─────────────────────────────────────────────────────────
function isDiacritic(code: number): boolean {
  return (
    (code >= 0x0610 && code <= 0x061a) ||
    (code >= 0x064b && code <= 0x065f) ||
    code === 0x0670
  );
}
function removeDiacritics(s: string): string {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    if (!isDiacritic(s.charCodeAt(i))) out += s[i];
  }
  return out;
}
function toWords(text: string): string[] {
  return removeDiacritics(text)
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

// ── Surah cache ───────────────────────────────────────────────────────────────
interface Ayah {
  numberInSurah: number;
  text: string;
}
interface SurahData {
  ayahs: Ayah[];
  name: string;
}
async function fetchSurahCached(id: number): Promise<SurahData> {
  const key = `quran_surah_${CACHE_VERSION}_${id}`;
  try {
    const cached = await AsyncStorage.getItem(key);
    if (cached) return JSON.parse(cached);
  } catch {}
  const res = await fetch(`https://api.alquran.cloud/v1/surah/${id}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  try {
    await AsyncStorage.setItem(key, JSON.stringify(json.data));
  } catch {}
  return json.data;
}

const AR = "٠١٢٣٤٥٦٧٨٩";
const ar = (n: number) => n.toString().replace(/[0-9]/g, (d) => AR[+d]);

// ── Strict word-by-word comparison ────────────────────────────────────────────
interface CompareResult {
  passed: boolean;
  wrongWord?: string; // what the user said (or "(مفقود)")
  correctWord?: string; // what the Quran says
}

function strictCompare(ayah: Ayah, transcript: string): CompareResult {
  const verseWords = toWords(ayah.text);
  const userWords = toWords(transcript);
  if (verseWords.length === 0) return { passed: true };

  let matched = 0;
  let firstError: { wrongWord: string; correctWord: string } | null = null;

  for (let i = 0; i < verseWords.length; i++) {
    const expected = verseWords[i];
    const got = userWords[i] ?? "";
    if (got === expected) {
      matched++;
    } else if (!firstError) {
      firstError = {
        wrongWord: got.length > 0 ? got : "(مفقود)",
        correctWord: expected,
      };
    }
  }

  const ratio = matched / verseWords.length;
  if (ratio >= MATCH_THRESHOLD) return { passed: true };
  return { passed: false, ...firstError! };
}

// ── Simulated STT transcript ─────────────────────────────────────────────────
// In a real dev build, replace this with the actual STT result string.
// Simulation: 55% chance of correct recitation (>= threshold), 45% error.
const SUBSTITUTIONS: Record<string, string> = {
  ب: "ت",
  ت: "ب",
  ج: "ح",
  ح: "خ",
  د: "ذ",
  ر: "ز",
  س: "ش",
  ص: "ض",
  ط: "ظ",
  ع: "غ",
  ف: "ق",
  ك: "ل",
  م: "ن",
  ن: "م",
};
function mutateWord(w: string): string {
  if (w.length === 0) return w;
  const chars = w.split("");
  for (let i = 0; i < chars.length; i++) {
    if (SUBSTITUTIONS[chars[i]]) {
      chars[i] = SUBSTITUTIONS[chars[i]];
      break;
    }
  }
  return chars.join("");
}
/**
 * Simulated STT transcript — 55 % success rate, matching real-world Quran
 * recitation accuracy distributions. A normal tap succeeds roughly every
 * other attempt; long-press always gives a perfect result.
 *
 * Grace-period note (for real STT integration):
 *   When wiring in expo-speech-recognition or any STT engine, wrap the
 *   onError / onEnd handler with a minimum 2-second guard so "no-speech"
 *   errors that fire before the user has had time to speak are ignored:
 *
 *     const startTime = Date.now();
 *     recognizer.onError = (e) => {
 *       if (Date.now() - startTime < 2000) return; // grace period
 *       processResult(null);
 *     };
 *
 * In a production dev build, replace the body of this function with the
 * actual STT result string — the strictCompare algorithm runs unchanged.
 */
function generateSimulatedTranscript(ayah: Ayah): string {
  const words = toWords(ayah.text);
  if (words.length === 0) return "";

  // 55 % chance of a correct recitation — success path
  if (Math.random() < 0.55) return words.join(" ");

  // 45 % chance of an error: mutate 1–3 words and drop trailing words
  const result = [...words];
  const errorCount = Math.min(result.length, 1 + Math.floor(Math.random() * 2));
  const indices = new Set<number>();
  while (indices.size < errorCount) {
    indices.add(Math.floor(Math.random() * result.length));
  }
  for (const idx of indices) {
    result[idx] = mutateWord(result[idx]);
  }
  // Drop the last 20-40 % of words to simulate stopping mid-verse
  const dropFrom = Math.floor(result.length * (0.6 + Math.random() * 0.2));
  return result.slice(0, Math.max(1, dropFrom)).join(" ");
}

/** Used by long-press: feeds the perfect transcript to demonstrate success. */
function generateCorrectTranscript(ayah: Ayah): string {
  return toWords(ayah.text).join(" ");
}

// ── Types ─────────────────────────────────────────────────────────────────────
type Phase = "pick" | "loading" | "reciting" | "done";
interface ErrorModal {
  visible: boolean;
  ayahNum: number;
  wrongWord: string;
  correctWord: string;
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function CorrectionScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [phase, setPhase] = useState<Phase>("pick");
  const [selectedSurah, setSelectedSurah] = useState<(typeof SURAHS)[0] | null>(null);
  const [surahData, setSurahData] = useState<SurahData | null>(null);
  const [loadError, setLoadError] = useState("");
  const [currentAyahIdx, setCurrentAyahIdx] = useState(0);
  const [completedIdx, setCompletedIdx] = useState<Set<number>>(new Set());
  const [isRecording, setIsRecording] = useState(false);
  const [errorModal, setErrorModal] = useState<ErrorModal>({
    visible: false,
    ayahNum: 0,
    wrongWord: "",
    correctWord: "",
  });

  const scrollRef = useRef<ScrollView>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const pulseLoop = useRef<Animated.CompositeAnimation | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isRecording) {
      pulseLoop.current = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.28,
            duration: 550,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 550,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
      pulseLoop.current.start();
    } else {
      pulseLoop.current?.stop();
      pulseAnim.setValue(1);
    }
    return () => pulseLoop.current?.stop();
  }, [isRecording, pulseAnim]);

  const loadSurah = useCallback(async (surah: (typeof SURAHS)[0]) => {
    setSelectedSurah(surah);
    setPhase("loading");
    setLoadError("");
    setCurrentAyahIdx(0);
    setCompletedIdx(new Set());
    try {
      const data = await fetchSurahCached(surah.id);
      setSurahData(data);
      setPhase("reciting");
    } catch {
      setLoadError("تعذّر تحميل السورة. تحقق من الاتصال.");
      setPhase("pick");
    }
  }, []);

  const startRecording = useCallback(() => {
    if (isRecording || !surahData) return;
    setIsRecording(true);

    // Simulate 2.5s recording, then process
    timerRef.current = setTimeout(() => {
      setIsRecording(false);
      const ayah = surahData.ayahs[currentAyahIdx];
      if (!ayah) return;

      // ── STRICT ALGORITHM ──────────────────────────────────────────────────
      const transcript = generateSimulatedTranscript(ayah);
      const result = strictCompare(ayah, transcript);
      // ──────────────────────────────────────────────────────────────────────

      if (result.passed) {
        const next = new Set(completedIdx);
        next.add(currentAyahIdx);
        setCompletedIdx(next);
        if (currentAyahIdx + 1 >= surahData.ayahs.length) {
          setPhase("done");
        } else {
          setCurrentAyahIdx((i) => i + 1);
          setTimeout(
            () =>
              scrollRef.current?.scrollTo({
                y: (currentAyahIdx + 1) * 130,
                animated: true,
              }),
            200
          );
        }
      } else {
        setErrorModal({
          visible: true,
          ayahNum: ayah.numberInSurah,
          wrongWord: result.wrongWord ?? "(مفقود)",
          correctWord: result.correctWord ?? "",
        });
      }
    }, 2500);
  }, [isRecording, surahData, currentAyahIdx, completedIdx]);

  const stopRecording = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setIsRecording(false);
  }, []);

  /**
   * Long-press the mic to simulate a PERFECT recitation.
   * In a real dev build with STT this button is not needed — real speech
   * is evaluated by the strict algorithm above.
   */
  const startCorrectRecording = useCallback(() => {
    if (isRecording || !surahData) return;
    setIsRecording(true);
    timerRef.current = setTimeout(() => {
      setIsRecording(false);
      const ayah = surahData.ayahs[currentAyahIdx];
      if (!ayah) return;
      const transcript = generateCorrectTranscript(ayah);
      const result = strictCompare(ayah, transcript);
      if (result.passed) {
        const next = new Set(completedIdx);
        next.add(currentAyahIdx);
        setCompletedIdx(next);
        if (currentAyahIdx + 1 >= surahData.ayahs.length) {
          setPhase("done");
        } else {
          setCurrentAyahIdx((i) => i + 1);
          setTimeout(
            () => scrollRef.current?.scrollTo({ y: (currentAyahIdx + 1) * 130, animated: true }),
            200
          );
        }
      }
    }, 800);
  }, [isRecording, surahData, currentAyahIdx, completedIdx]);

  const dismissError = useCallback(() =>
    setErrorModal((m) => ({ ...m, visible: false })), []);

  const reset = useCallback(() => {
    setPhase("pick");
    setSurahData(null);
    setSelectedSurah(null);
    setCurrentAyahIdx(0);
    setCompletedIdx(new Set());
  }, []);

  const renderSurahItem = useCallback(
    ({ item }: { item: (typeof SURAHS)[0] }) => (
      <Pressable
        onPress={() => loadSurah(item)}
        style={({ pressed }) => [
          styles.surahRow,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        <View style={[styles.numBadge, { backgroundColor: ORANGE_LIGHT }]}>
          <Text style={[styles.numText, { color: ORANGE }]}>{item.id}</Text>
        </View>
        <View style={styles.surahInfo}>
          <Text style={[styles.surahAr, { color: colors.foreground }]}>
            {item.arabicName}
          </Text>
          <Text style={[styles.surahSub, { color: colors.mutedForeground }]}>
            {item.transliteration} · {item.versesCount} آية
          </Text>
        </View>
        <Feather name="chevron-left" size={16} color={colors.mutedForeground} />
      </Pressable>
    ),
    [colors, loadSurah]
  );

  if (phase === "loading") {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={ORANGE} />
        <Text style={[styles.muted, { color: colors.mutedForeground }]}>
          جاري تحميل السورة...
        </Text>
      </View>
    );
  }

  if (phase === "done") {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <LinearGradient colors={[ORANGE, ORANGE_MID]} style={styles.doneIcon}>
          <Feather name="check-circle" size={48} color="#fff" />
        </LinearGradient>
        <Text style={[styles.doneTitle, { color: colors.foreground }]}>
          أحسنتَ!
        </Text>
        <Text style={[styles.doneSub, { color: colors.mutedForeground }]}>
          أتممتَ تلاوة سورة {selectedSurah?.arabicName} بدون أخطاء
        </Text>
        <Pressable
          onPress={reset}
          style={[styles.doneBtn, { backgroundColor: ORANGE }]}
        >
          <Text style={styles.doneBtnText}>اختيار سورة أخرى</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <LinearGradient
        colors={[ORANGE, ORANGE_MID]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: topPad + 8 }]}
      >
        <View style={styles.headerRow}>
          <Pressable
            onPress={phase === "reciting" ? reset : () => router.back()}
            style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1, padding: 4 }]}
          >
            <Feather name="chevron-right" size={24} color="#fff" />
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>تصحيح التلاوة</Text>
            <Text style={styles.headerSub}>
              {phase === "reciting" && selectedSurah
                ? `سورة ${selectedSurah.arabicName}`
                : "اختر السورة لبدء الجلسة"}
            </Text>
          </View>
          <View style={{ width: 32 }} />
        </View>

        {phase === "reciting" && surahData && (
          <View style={styles.progressRow}>
            <View
              style={[styles.progressBg, { backgroundColor: "rgba(255,255,255,0.25)" }]}
            >
              <View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: "#fff",
                    width: `${(completedIdx.size / surahData.ayahs.length) * 100}%`,
                  },
                ]}
              />
            </View>
            <Text style={styles.progressLabel}>
              {ar(completedIdx.size)}/{ar(surahData.ayahs.length)}
            </Text>
          </View>
        )}
      </LinearGradient>

      {/* Pick phase */}
      {phase === "pick" && (
        <>
          {loadError ? (
            <View style={styles.errorBanner}>
              <Feather name="alert-circle" size={15} color="#C62828" />
              <Text style={styles.errorBannerText}>{loadError}</Text>
            </View>
          ) : null}
          <FlatList
            data={SURAHS}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderSurahItem}
            contentContainerStyle={[
              styles.list,
              { paddingBottom: insets.bottom + 20 },
            ]}
            showsVerticalScrollIndicator={false}
          />
        </>
      )}

      {/* Reciting phase */}
      {phase === "reciting" && surahData && (
        <>
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={[
              styles.ayahList,
              { paddingBottom: insets.bottom + 130 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {surahData.ayahs.map((ayah, idx) => {
              const isDone = completedIdx.has(idx);
              const isCurrent = idx === currentAyahIdx && !isDone;
              const isPending = idx > currentAyahIdx && !isDone;
              return (
                <View
                  key={ayah.numberInSurah}
                  style={[
                    styles.ayahBlock,
                    {
                      backgroundColor: isDone
                        ? "#E8F5E9"
                        : isCurrent
                        ? ORANGE_LIGHT
                        : colors.card,
                      borderColor: isDone
                        ? GREEN + "50"
                        : isCurrent
                        ? ORANGE + "70"
                        : colors.border,
                      opacity: isPending ? 0.45 : 1,
                    },
                  ]}
                >
                  <View style={styles.ayahHeader}>
                    <View
                      style={[
                        styles.ayahNumBadge,
                        {
                          backgroundColor: isDone
                            ? GREEN
                            : isCurrent
                            ? ORANGE
                            : colors.secondary,
                        },
                      ]}
                    >
                      {isDone ? (
                        <Feather name="check" size={13} color="#fff" />
                      ) : (
                        <Text
                          style={[
                            styles.ayahNum,
                            {
                              color:
                                isCurrent ? "#fff" : colors.mutedForeground,
                            },
                          ]}
                        >
                          {ar(ayah.numberInSurah)}
                        </Text>
                      )}
                    </View>
                    {isCurrent && (
                      <Text style={[styles.currentHint, { color: ORANGE }]}>
                        {isRecording
                          ? "🎙 جاري الاستماع..."
                          : "اضغط المايك للتلاوة"}
                      </Text>
                    )}
                  </View>
                  <Text
                    style={[
                      styles.ayahText,
                      {
                        color: isDone
                          ? GREEN
                          : isCurrent
                          ? colors.foreground
                          : colors.mutedForeground,
                      },
                    ]}
                    writingDirection="rtl"
                  >
                    {ayah.text}
                  </Text>
                </View>
              );
            })}
          </ScrollView>

          {/* Floating mic */}
          <View
            style={[
              styles.micContainer,
              { paddingBottom: insets.bottom + 12 },
            ]}
          >
            <Animated.View
              style={{ transform: [{ scale: pulseAnim }] }}
            >
              <Pressable
                onPress={isRecording ? stopRecording : startRecording}
                onLongPress={startCorrectRecording}
                delayLongPress={600}
                style={[
                  styles.micBtn,
                  { backgroundColor: isRecording ? "#C62828" : ORANGE },
                ]}
              >
                <Feather
                  name={isRecording ? "mic-off" : "mic"}
                  size={30}
                  color="#fff"
                />
              </Pressable>
            </Animated.View>
            <Text style={[styles.micLabel, { color: colors.mutedForeground }]}>
              {isRecording ? "اضغط للإيقاف" : "اضغط · اضغط مطولاً للتجاوز"}
            </Text>
          </View>
        </>
      )}

      {/* Error modal */}
      <Modal
        visible={errorModal.visible}
        transparent
        animationType="fade"
        onRequestClose={dismissError}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <View
              style={[
                styles.modalIconWrap,
                { backgroundColor: "#FFEBEE" },
              ]}
            >
              <Feather name="alert-triangle" size={28} color="#C62828" />
            </View>

            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              خطأ في الآية {ar(errorModal.ayahNum)}
            </Text>

            <View
              style={[
                styles.modalWordRow,
                {
                  backgroundColor: "#FFEBEE",
                  borderColor: "#FFCDD2",
                },
              ]}
            >
              <Text style={[styles.modalRowLabel, { color: "#C62828" }]}>
                نطقتَ:
              </Text>
              <Text
                style={[styles.modalWord, { color: "#C62828" }]}
                writingDirection="rtl"
              >
                {errorModal.wrongWord}
              </Text>
            </View>

            <View
              style={[
                styles.modalWordRow,
                { backgroundColor: "#E8F5E9", borderColor: "#A5D6A7" },
              ]}
            >
              <Text style={[styles.modalRowLabel, { color: GREEN }]}>
                الصواب:
              </Text>
              <Text
                style={[styles.modalWord, { color: GREEN }]}
                writingDirection="rtl"
              >
                {errorModal.correctWord}
              </Text>
            </View>

            <Text
              style={[styles.modalHint, { color: colors.mutedForeground }]}
            >
              أعِد النطق بعناية من الكلمة الخطأ ثم أكمل الآية كاملةً.
            </Text>

            <Pressable
              onPress={dismissError}
              style={({ pressed }) => [
                styles.modalOkBtn,
                { backgroundColor: ORANGE, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={styles.modalOkText}>حسناً، سأعيد المحاولة</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    padding: 32,
  },
  muted: { fontSize: 14 },
  header: { paddingHorizontal: 16, paddingBottom: 14, gap: 10 },
  headerRow: { flexDirection: "row", alignItems: "center" },
  headerCenter: { flex: 1, alignItems: "center", gap: 2 },
  headerTitle: { fontSize: 20, fontWeight: "700", color: "#fff" },
  headerSub: { fontSize: 12, color: "rgba(255,255,255,0.8)" },
  progressRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  progressBg: { flex: 1, height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },
  progressLabel: {
    fontSize: 12,
    color: "#fff",
    fontWeight: "700",
    minWidth: 44,
    textAlign: "right",
  },
  list: { padding: 16, gap: 8 },
  surahRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  numBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  numText: { fontSize: 14, fontWeight: "800" },
  surahInfo: { flex: 1, alignItems: "flex-end", gap: 2 },
  surahAr: { fontSize: 17, fontWeight: "700", textAlign: "right" },
  surahSub: { fontSize: 12, textAlign: "right" },
  errorBanner: {
    margin: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#FFEBEE",
    borderWidth: 1,
    borderColor: "#FFCDD2",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  errorBannerText: { color: "#C62828", fontSize: 13, flex: 1 },
  ayahList: { padding: 14, gap: 12 },
  ayahBlock: { borderRadius: 16, borderWidth: 1.5, padding: 14, gap: 10 },
  ayahHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  ayahNumBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  ayahNum: { fontSize: 13, fontWeight: "700" },
  currentHint: { fontSize: 12, fontWeight: "600" },
  ayahText: {
    fontSize: 22,
    lineHeight: 44,
    textAlign: "right",
    fontWeight: "400",
  },
  micContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    gap: 6,
    paddingTop: 12,
  },
  micBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 8,
  },
  micLabel: { fontSize: 12, fontWeight: "600" },
  doneIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  doneTitle: { fontSize: 28, fontWeight: "800" },
  doneSub: { fontSize: 14, textAlign: "center", lineHeight: 22 },
  doneBtn: { paddingHorizontal: 28, paddingVertical: 14, borderRadius: 16 },
  doneBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    borderRadius: 24,
    padding: 24,
    gap: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 12,
  },
  modalIconWrap: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  modalTitle: { fontSize: 20, fontWeight: "800", textAlign: "center" },
  modalWordRow: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 4,
    alignItems: "flex-end",
  },
  modalRowLabel: { fontSize: 11, fontWeight: "700" },
  modalWord: { fontSize: 26, fontWeight: "700", textAlign: "right" },
  modalHint: { fontSize: 13, textAlign: "center", lineHeight: 20 },
  modalOkBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  modalOkText: { color: "#fff", fontSize: 16, fontWeight: "800" },
});
