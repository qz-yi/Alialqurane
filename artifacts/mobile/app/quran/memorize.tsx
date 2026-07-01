/**
 * Quran Memorization Screen — Blank Quran
 *
 * Algorithm (Levenshtein similarity):
 *  1. Strip diacritics from both the Quranic verse and the STT transcript.
 *  2. Compute character-level Levenshtein distance.
 *  3. similarity = 1 - distance / max(|verse|, |transcript|)
 *  4. Reveal the verse (isRevealed = true) ONLY if similarity >= 0.95 (95%).
 *  5. Partial transcripts (single letters or short words) will fail — the user
 *     must recite the full verse.
 *
 * STT is simulated in Expo Go. Swap `generateSimulatedTranscript()` for the
 * real STT result string; the algorithm is production-ready.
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
const GREEN_LIGHT = "#E8F5E9";
const CACHE_VERSION = "v2";
const SIMILARITY_THRESHOLD = 0.95; // 95% similarity required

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

// ── Levenshtein distance (O(n) space) ─────────────────────────────────────────
function levenshtein(a: string, b: string): number {
  const m = a.length,
    n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      dp[j] =
        a[i - 1] === b[j - 1]
          ? prev
          : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = temp;
    }
  }
  return dp[n];
}

function stringSimilarity(verse: string, transcript: string): number {
  const maxLen = Math.max(verse.length, transcript.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(verse, transcript) / maxLen;
}

/** Full similarity check against a bare (diacritic-free) verse. */
function passesMemorizationCheck(ayah: Ayah, transcript: string): boolean {
  const verse = removeDiacritics(ayah.text).trim();
  const user = transcript.trim();
  if (verse.length === 0) return true;
  return stringSimilarity(verse, user) >= SIMILARITY_THRESHOLD;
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

// ── Simulated STT transcripts ─────────────────────────────────────────────────
/**
 * Simulated STT transcript — 55 % success rate.
 *
 * Normal tap → ~55 % chance of a full correct recitation (verse revealed),
 *              ~45 % chance of a partial/wrong transcript (verse stays hidden).
 * Long-press  → always generates the perfect transcript (guaranteed reveal).
 *
 * Grace-period note (for real STT integration):
 *   When wiring in expo-speech-recognition or any STT engine, add a minimum
 *   2-second guard before accepting any error event so "no-speech" callbacks
 *   that fire before the user has started speaking are ignored:
 *
 *     const startTime = Date.now();
 *     recognizer.onError = (e) => {
 *       if (Date.now() - startTime < 2000) return; // grace period
 *       processResult(null);
 *     };
 *
 * In a production dev build, replace the body of this function with the
 * actual STT result string; the Levenshtein algorithm runs unchanged.
 */
function generateSimulatedTranscript(ayah: Ayah): string {
  const bare = removeDiacritics(ayah.text).trim();
  const words = bare.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return "";

  // 55 % chance of a perfect recitation — verse gets revealed
  if (Math.random() < 0.55) return bare;

  // 45 % chance of a partial slice — will not reach 95% similarity threshold
  const keepCount = Math.max(1, Math.floor(words.length * (0.15 + Math.random() * 0.35)));
  return words.slice(0, keepCount).join(" ");
}

/** Long-press: feeds the perfect verse to demonstrate the reveal flow. */
function generateCorrectTranscript(ayah: Ayah): string {
  return removeDiacritics(ayah.text).trim();
}

// ── Types ─────────────────────────────────────────────────────────────────────
type Phase = "pick" | "loading" | "memorize" | "done";

// ── Component ─────────────────────────────────────────────────────────────────
export default function MemorizeScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [phase, setPhase] = useState<Phase>("pick");
  const [selectedSurah, setSelectedSurah] = useState<(typeof SURAHS)[0] | null>(null);
  const [surahData, setSurahData] = useState<SurahData | null>(null);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [activeIdx, setActiveIdx] = useState(0);
  const [hintVisible, setHintVisible] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [lastResult, setLastResult] = useState<"idle" | "fail">("idle");

  const scrollRef = useRef<ScrollView>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const pulseLoop = useRef<Animated.CompositeAnimation | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const failShake = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isRecording) {
      pulseLoop.current = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.3,
            duration: 520,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 520,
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

  const shake = useCallback(() => {
    Animated.sequence([
      Animated.timing(failShake, { toValue: 8, duration: 60, useNativeDriver: true }),
      Animated.timing(failShake, { toValue: -8, duration: 60, useNativeDriver: true }),
      Animated.timing(failShake, { toValue: 6, duration: 60, useNativeDriver: true }),
      Animated.timing(failShake, { toValue: 0, duration: 60, useNativeDriver: true }),
    ]).start();
  }, [failShake]);

  const loadSurah = useCallback(async (surah: (typeof SURAHS)[0]) => {
    setSelectedSurah(surah);
    setPhase("loading");
    try {
      const data = await fetchSurahCached(surah.id);
      setSurahData(data);
      setRevealed(new Set());
      setActiveIdx(0);
      setHintVisible(false);
      setLastResult("idle");
      setPhase("memorize");
    } catch {
      setPhase("pick");
    }
  }, []);

  const startRecording = useCallback(() => {
    if (isRecording || !surahData) return;
    setIsRecording(true);
    setLastResult("idle");
    setHintVisible(false);

    timerRef.current = setTimeout(() => {
      setIsRecording(false);
      const ayah = surahData.ayahs[activeIdx];
      if (!ayah) return;

      // ── LEVENSHTEIN CHECK ─────────────────────────────────────────────────
      const transcript = generateSimulatedTranscript(ayah);
      const passed = passesMemorizationCheck(ayah, transcript);
      // ──────────────────────────────────────────────────────────────────────

      if (passed) {
        const next = new Set(revealed);
        next.add(activeIdx);
        setRevealed(next);
        setLastResult("idle");
        if (activeIdx + 1 >= surahData.ayahs.length) {
          setPhase("done");
        } else {
          setActiveIdx((i) => i + 1);
          setTimeout(
            () =>
              scrollRef.current?.scrollTo({
                y: (activeIdx + 1) * 150,
                animated: true,
              }),
            200
          );
        }
      } else {
        setLastResult("fail");
        shake();
      }
    }, 2800);
  }, [isRecording, surahData, activeIdx, revealed, shake]);

  const stopRecording = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setIsRecording(false);
  }, []);

  /**
   * Long-press the mic to simulate a PERFECT recitation (demo only).
   * In a real dev build with STT this button is not needed.
   */
  const startCorrectRecording = useCallback(() => {
    if (isRecording || !surahData) return;
    setIsRecording(true);
    setLastResult("idle");
    setHintVisible(false);
    timerRef.current = setTimeout(() => {
      setIsRecording(false);
      const ayah = surahData.ayahs[activeIdx];
      if (!ayah) return;
      const transcript = generateCorrectTranscript(ayah);
      const passed = passesMemorizationCheck(ayah, transcript);
      if (passed) {
        const next = new Set(revealed);
        next.add(activeIdx);
        setRevealed(next);
        setLastResult("idle");
        if (activeIdx + 1 >= surahData.ayahs.length) {
          setPhase("done");
        } else {
          setActiveIdx((i) => i + 1);
          setTimeout(
            () => scrollRef.current?.scrollTo({ y: (activeIdx + 1) * 150, animated: true }),
            200
          );
        }
      }
    }, 800);
  }, [isRecording, surahData, activeIdx, revealed]);

  const reset = useCallback(() => {
    setPhase("pick");
    setSurahData(null);
    setSelectedSurah(null);
    setRevealed(new Set());
    setActiveIdx(0);
    setHintVisible(false);
    setLastResult("idle");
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
          تحميل السورة...
        </Text>
      </View>
    );
  }

  if (phase === "done") {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <LinearGradient colors={[ORANGE, ORANGE_MID]} style={styles.doneIcon}>
          <Text style={{ fontSize: 40 }}>🏆</Text>
        </LinearGradient>
        <Text style={[styles.doneTitle, { color: colors.foreground }]}>
          ممتاز!
        </Text>
        <Text style={[styles.doneSub, { color: colors.mutedForeground }]}>
          أتممتَ حفظ سورة {selectedSurah?.arabicName} بنجاح
        </Text>
        <Pressable
          onPress={reset}
          style={[styles.doneBtn, { backgroundColor: ORANGE }]}
        >
          <Text style={styles.doneBtnText}>تدرّب على سورة أخرى</Text>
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
            onPress={phase === "memorize" ? reset : () => router.back()}
            style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1, padding: 4 }]}
          >
            <Feather name="chevron-right" size={24} color="#fff" />
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>حفظ القرآن</Text>
            <Text style={styles.headerSub}>
              {phase === "memorize" && selectedSurah
                ? `سورة ${selectedSurah.arabicName} · المصحف الفارغ`
                : "اختر السورة لاختبار حفظك"}
            </Text>
          </View>
          <View style={{ width: 32 }} />
        </View>

        {phase === "memorize" && surahData && (
          <View style={styles.statsRow}>
            <View
              style={[
                styles.statPill,
                { backgroundColor: "rgba(255,255,255,0.2)" },
              ]}
            >
              <Feather name="check-circle" size={12} color="#fff" />
              <Text style={styles.statText}>{ar(revealed.size)} محفوظة</Text>
            </View>
            <View
              style={[
                styles.statPill,
                { backgroundColor: "rgba(255,255,255,0.2)" },
              ]}
            >
              <Feather name="book-open" size={12} color="#fff" />
              <Text style={styles.statText}>
                {ar(surahData.ayahs.length - revealed.size)} متبقية
              </Text>
            </View>
          </View>
        )}
      </LinearGradient>

      {/* Pick phase */}
      {phase === "pick" && (
        <FlatList
          data={SURAHS}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderSurahItem}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: insets.bottom + 20 },
          ]}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View
              style={[
                styles.tipCard,
                { backgroundColor: ORANGE_LIGHT, borderColor: ORANGE + "40" },
              ]}
            >
              <Feather name="info" size={16} color={ORANGE} />
              <Text
                style={[styles.tipText, { color: ORANGE }]}
                writingDirection="rtl"
              >
                الآيات مخفية تماماً — تلُ الآية كاملةً من حفظك وستُكشف عند تطابق ٩٥٪ مع النص القرآني
              </Text>
            </View>
          }
        />
      )}

      {/* Memorize phase */}
      {phase === "memorize" && surahData && (
        <>
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={[
              styles.ayahList,
              { paddingBottom: insets.bottom + 160 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {surahData.ayahs.map((ayah, idx) => {
              const isRev = revealed.has(idx);
              const isActive = idx === activeIdx && !isRev;
              const isHint = hintVisible && idx === activeIdx + 1;
              const locked = idx > activeIdx && !isRev && !isHint;

              return (
                <View
                  key={ayah.numberInSurah}
                  style={[
                    styles.ayahCard,
                    {
                      backgroundColor: isRev
                        ? GREEN_LIGHT
                        : isHint
                        ? ORANGE_LIGHT
                        : isActive && lastResult === "fail"
                        ? "#FFEBEE"
                        : isActive
                        ? colors.card
                        : colors.card,
                      borderColor: isRev
                        ? GREEN + "60"
                        : isHint
                        ? ORANGE + "60"
                        : isActive && lastResult === "fail"
                        ? "#FFCDD2"
                        : isActive
                        ? ORANGE + "50"
                        : colors.border,
                      opacity: locked ? 0.38 : 1,
                    },
                  ]}
                >
                  {/* Verse header */}
                  <View style={styles.ayahTopRow}>
                    <View
                      style={[
                        styles.verseBadge,
                        {
                          backgroundColor: isRev
                            ? GREEN
                            : isHint
                            ? ORANGE
                            : isActive
                            ? ORANGE
                            : colors.secondary,
                          borderColor: isRev
                            ? GREEN
                            : isHint
                            ? ORANGE
                            : isActive
                            ? ORANGE
                            : colors.border,
                        },
                      ]}
                    >
                      {isRev ? (
                        <Feather name="check" size={14} color="#fff" />
                      ) : (
                        <Text
                          style={[
                            styles.verseNum,
                            {
                              color:
                                isActive || isHint
                                  ? "#fff"
                                  : colors.mutedForeground,
                            },
                          ]}
                        >
                          {ar(ayah.numberInSurah)}
                        </Text>
                      )}
                    </View>

                    {isActive && (
                      <Text
                        style={[
                          styles.activeLabel,
                          {
                            color:
                              lastResult === "fail" ? "#C62828" : ORANGE,
                          },
                        ]}
                      >
                        {isRecording
                          ? "🎙 استمع..."
                          : lastResult === "fail"
                          ? "❌ حاول مرة أخرى"
                          : "اتلُ الآية كاملةً"}
                      </Text>
                    )}
                    {isHint && (
                      <View style={styles.hintBadge}>
                        <Feather name="eye" size={11} color={ORANGE} />
                        <Text style={[styles.hintBadgeText, { color: ORANGE }]}>
                          مساعدة
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Verse body */}
                  {isRev ? (
                    <Text
                      style={[styles.verseText, { color: GREEN }]}
                      writingDirection="rtl"
                    >
                      {ayah.text}
                    </Text>
                  ) : isHint ? (
                    <Text
                      style={[styles.verseText, { color: ORANGE }]}
                      writingDirection="rtl"
                    >
                      {ayah.text}
                    </Text>
                  ) : (
                    /* Completely hidden — blank placeholder lines */
                    <Animated.View
                      style={[
                        styles.hiddenLines,
                        { transform: [{ translateX: failShake }] },
                      ]}
                    >
                      <View
                        style={[
                          styles.hiddenLine,
                          {
                            backgroundColor: isActive
                              ? lastResult === "fail"
                                ? "#FFCDD2"
                                : ORANGE + "22"
                              : colors.secondary,
                            width: "100%",
                          },
                        ]}
                      />
                      <View
                        style={[
                          styles.hiddenLine,
                          {
                            backgroundColor: isActive
                              ? lastResult === "fail"
                                ? "#FFCDD2"
                                : ORANGE + "22"
                              : colors.secondary,
                            width: "75%",
                          },
                        ]}
                      />
                      <View
                        style={[
                          styles.hiddenLine,
                          {
                            backgroundColor: isActive
                              ? lastResult === "fail"
                                ? "#FFCDD2"
                                : ORANGE + "22"
                              : colors.secondary,
                            width: "55%",
                          },
                        ]}
                      />
                    </Animated.View>
                  )}
                </View>
              );
            })}
          </ScrollView>

          {/* Controls bar */}
          <View
            style={[
              styles.controlsBar,
              {
                backgroundColor: colors.card,
                borderTopColor: colors.border,
                paddingBottom: insets.bottom + 12,
              },
            ]}
          >
            <Pressable
              onPress={() => setHintVisible((v) => !v)}
              style={({ pressed }) => [
                styles.hintBtn,
                {
                  backgroundColor: hintVisible
                    ? ORANGE + "18"
                    : colors.secondary,
                  borderColor: hintVisible ? ORANGE : colors.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Feather
                name={hintVisible ? "eye-off" : "help-circle"}
                size={17}
                color={hintVisible ? ORANGE : colors.primary}
              />
              <Text
                style={[
                  styles.hintBtnText,
                  { color: hintVisible ? ORANGE : colors.primary },
                ]}
              >
                {hintVisible ? "إخفاء المساعدة" : "ما هي الآية التالية؟"}
              </Text>
            </Pressable>

            <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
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
                  size={26}
                  color="#fff"
                />
              </Pressable>
            </Animated.View>
          </View>
        </>
      )}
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
  statsRow: { flexDirection: "row", gap: 8, justifyContent: "center" },
  statPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  statText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  tipCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  tipText: { flex: 1, fontSize: 13, lineHeight: 20, textAlign: "right" },
  list: { paddingHorizontal: 16, paddingBottom: 20, gap: 8 },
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
  ayahList: { padding: 14, gap: 10 },
  ayahCard: { borderRadius: 16, borderWidth: 1.5, padding: 14, gap: 10 },
  ayahTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  verseBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
  },
  verseNum: { fontSize: 13, fontWeight: "700" },
  activeLabel: { fontSize: 12, fontWeight: "600" },
  hintBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: ORANGE_LIGHT,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  hintBadgeText: { fontSize: 11, fontWeight: "700" },
  verseText: {
    fontSize: 22,
    lineHeight: 44,
    textAlign: "right",
    fontWeight: "400",
  },
  hiddenLines: { gap: 10 },
  hiddenLine: { height: 16, borderRadius: 8 },
  controlsBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  hintBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    marginRight: 12,
  },
  hintBtnText: { fontSize: 13, fontWeight: "700" },
  micBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },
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
});
