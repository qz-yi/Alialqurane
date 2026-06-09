import AsyncStorage from "@react-native-async-storage/async-storage";
import { SURAHS } from "@/constants/surahs";
import { useColors } from "@/hooks/useColors";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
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
const GREEN_REVEAL = "#065F46";
const GREEN_LIGHT = "#E8F5E9";
const CACHE_VERSION = "v2";

interface Ayah {
  numberInSurah: number;
  text: string;
}

interface SurahData {
  ayahs: Ayah[];
  name: string;
  numberOfAyahs: number;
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
  const data: SurahData = json.data;
  try {
    await AsyncStorage.setItem(key, JSON.stringify(data));
  } catch {}
  return data;
}

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
function toArabic(n: number): string {
  return n.toString().replace(/[0-9]/g, (d) => AR_DIGITS[+d]);
}

type Phase = "pick" | "loading" | "memorize" | "done";

export default function MemorizeScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [phase, setPhase] = useState<Phase>("pick");
  const [selectedSurah, setSelectedSurah] = useState<(typeof SURAHS)[0] | null>(null);
  const [surahData, setSurahData] = useState<SurahData | null>(null);

  // Revealed verses: Set of ayah indices that have been correctly recited
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  // Hint: show next verse index text in orange
  const [hintIdx, setHintIdx] = useState<number | null>(null);
  // Active verse being recited
  const [activeIdx, setActiveIdx] = useState(0);
  const [isRecording, setIsRecording] = useState(false);

  const scrollRef = useRef<ScrollView>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const pulseLoop = useRef<Animated.CompositeAnimation | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isRecording) {
      pulseLoop.current = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.3,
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
    try {
      const data = await fetchSurahCached(surah.id);
      setSurahData(data);
      setRevealed(new Set());
      setHintIdx(null);
      setActiveIdx(0);
      setPhase("memorize");
    } catch {
      setPhase("pick");
    }
  }, []);

  const startRecording = useCallback(() => {
    if (isRecording || !surahData) return;
    setIsRecording(true);
    setHintIdx(null);

    timerRef.current = setTimeout(() => {
      setIsRecording(false);
      // 70% chance correct for memorization (slightly easier)
      const isCorrect = Math.random() < 0.7;

      if (isCorrect) {
        const newRevealed = new Set(revealed);
        newRevealed.add(activeIdx);
        setRevealed(newRevealed);

        if (activeIdx + 1 >= (surahData?.ayahs.length ?? 0)) {
          setPhase("done");
        } else {
          setActiveIdx((i) => i + 1);
          setTimeout(
            () => scrollRef.current?.scrollTo({ y: (activeIdx + 1) * 140, animated: true }),
            200
          );
        }
      }
      // If wrong, just stop recording — user tries again
    }, 2800);
  }, [isRecording, surahData, activeIdx, revealed]);

  const stopRecording = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setIsRecording(false);
  }, []);

  const showHint = useCallback(() => {
    if (!surahData) return;
    // Show next verse (activeIdx + 1) or current if stuck
    const hintTarget = activeIdx < surahData.ayahs.length - 1 ? activeIdx + 1 : activeIdx;
    setHintIdx(hintTarget);
  }, [surahData, activeIdx]);

  const hideHint = useCallback(() => setHintIdx(null), []);

  const reset = useCallback(() => {
    setPhase("pick");
    setSurahData(null);
    setSelectedSurah(null);
    setRevealed(new Set());
    setHintIdx(null);
    setActiveIdx(0);
  }, []);

  // ── Surah picker ──────────────────────────────────────────────────────────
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
          <Text style={[styles.surahAr, { color: colors.foreground }]}>{item.arabicName}</Text>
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
        <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>تحميل السورة...</Text>
      </View>
    );
  }

  if (phase === "done") {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <LinearGradient colors={[ORANGE, ORANGE_MID]} style={styles.doneIcon}>
          <Text style={{ fontSize: 40 }}>🏆</Text>
        </LinearGradient>
        <Text style={[styles.doneTitle, { color: colors.foreground }]}>ممتاز!</Text>
        <Text style={[styles.doneSub, { color: colors.mutedForeground }]}>
          أتممتَ حفظ سورة {selectedSurah?.arabicName} من الذاكرة بنجاح
        </Text>
        <Pressable onPress={reset} style={[styles.doneBtn, { backgroundColor: ORANGE }]}>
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
            style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Feather name="chevron-right" size={24} color="#fff" />
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>حفظ القرآن</Text>
            {phase === "memorize" && selectedSurah ? (
              <Text style={styles.headerSub}>سورة {selectedSurah.arabicName} · المصحف الفارغ</Text>
            ) : (
              <Text style={styles.headerSub}>اختر السورة لاختبار حفظك</Text>
            )}
          </View>
          <View style={{ width: 36 }} />
        </View>

        {phase === "memorize" && surahData && (
          <View style={styles.statsRow}>
            <View style={[styles.statPill, { backgroundColor: "rgba(255,255,255,0.2)" }]}>
              <Feather name="check-circle" size={12} color="#fff" />
              <Text style={styles.statText}>{revealed.size} محفوظة</Text>
            </View>
            <View style={[styles.statPill, { backgroundColor: "rgba(255,255,255,0.2)" }]}>
              <Feather name="book-open" size={12} color="#fff" />
              <Text style={styles.statText}>{surahData.ayahs.length - revealed.size} متبقية</Text>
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
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 20 }]}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View style={[styles.tipCard, { backgroundColor: ORANGE_LIGHT, borderColor: ORANGE + "40" }]}>
              <Feather name="info" size={16} color={ORANGE} />
              <Text style={[styles.tipText, { color: ORANGE }]}>
                الآيات مخفية — تلُ من حفظك وسيظهر النص عند الإجابة الصحيحة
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
            contentContainerStyle={[styles.ayahList, { paddingBottom: insets.bottom + 150 }]}
            showsVerticalScrollIndicator={false}
          >
            {surahData.ayahs.map((ayah, idx) => {
              const isRevealed = revealed.has(idx);
              const isActive = idx === activeIdx && !isRevealed;
              const isHint = hintIdx === idx;
              const isPast = idx < activeIdx && !isRevealed;

              return (
                <View
                  key={ayah.numberInSurah}
                  style={[
                    styles.ayahCard,
                    {
                      backgroundColor: isRevealed
                        ? GREEN_LIGHT
                        : isHint
                        ? ORANGE_LIGHT
                        : isActive
                        ? colors.card
                        : colors.card,
                      borderColor: isRevealed
                        ? GREEN_REVEAL + "60"
                        : isHint
                        ? ORANGE + "60"
                        : isActive
                        ? ORANGE + "50"
                        : colors.border,
                      opacity: idx > activeIdx && !isRevealed && !isHint ? 0.4 : 1,
                    },
                  ]}
                >
                  {/* Verse number badge */}
                  <View style={styles.ayahTopRow}>
                    <View
                      style={[
                        styles.verseBadge,
                        {
                          backgroundColor: isRevealed
                            ? GREEN_REVEAL
                            : isHint
                            ? ORANGE
                            : isActive
                            ? ORANGE
                            : colors.secondary,
                          borderColor: isRevealed
                            ? GREEN_REVEAL
                            : isHint
                            ? ORANGE
                            : isActive
                            ? ORANGE
                            : colors.border,
                        },
                      ]}
                    >
                      {isRevealed ? (
                        <Feather name="check" size={14} color="#fff" />
                      ) : (
                        <Text
                          style={[
                            styles.verseNumText,
                            {
                              color:
                                isActive || isHint
                                  ? "#fff"
                                  : colors.mutedForeground,
                            },
                          ]}
                        >
                          {toArabic(ayah.numberInSurah)}
                        </Text>
                      )}
                    </View>

                    {isActive && !isRevealed && (
                      <Text style={[styles.activeLabel, { color: ORANGE }]}>
                        {isRecording ? "🎙 استمع..." : "اتلُ الآية"}
                      </Text>
                    )}
                    {isHint && (
                      <View style={styles.hintLabelRow}>
                        <Feather name="eye" size={12} color={ORANGE} />
                        <Text style={[styles.hintLabel, { color: ORANGE }]}>مساعدة</Text>
                      </View>
                    )}
                  </View>

                  {/* Verse content */}
                  {isRevealed ? (
                    <Text
                      style={[styles.verseText, { color: GREEN_REVEAL }]}
                      writingDirection="rtl"
                      textBreakStrategy="balanced"
                    >
                      {ayah.text}
                    </Text>
                  ) : isHint ? (
                    <Text
                      style={[styles.verseText, { color: ORANGE }]}
                      writingDirection="rtl"
                      textBreakStrategy="balanced"
                    >
                      {ayah.text}
                    </Text>
                  ) : (
                    /* Hidden — show blank lines */
                    <View style={styles.hiddenLines}>
                      {Array.from({ length: 3 }).map((_, i) => (
                        <View
                          key={i}
                          style={[
                            styles.hiddenLine,
                            {
                              backgroundColor: isActive
                                ? ORANGE + "25"
                                : colors.secondary,
                              width: i === 0 ? "100%" : `${65 + Math.random() * 30}%`,
                            },
                          ]}
                        />
                      ))}
                    </View>
                  )}
                </View>
              );
            })}
          </ScrollView>

          {/* Hint + Mic controls */}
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
            {/* Hint button */}
            <Pressable
              onPress={hintIdx !== null ? hideHint : showHint}
              style={({ pressed }) => [
                styles.hintBtn,
                {
                  backgroundColor:
                    hintIdx !== null ? ORANGE + "20" : colors.secondary,
                  borderColor: hintIdx !== null ? ORANGE : colors.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Feather
                name={hintIdx !== null ? "eye-off" : "help-circle"}
                size={18}
                color={hintIdx !== null ? ORANGE : colors.primary}
              />
              <Text
                style={[
                  styles.hintBtnText,
                  { color: hintIdx !== null ? ORANGE : colors.primary },
                ]}
              >
                {hintIdx !== null ? "إخفاء المساعدة" : "ما هي الآية التالية؟"}
              </Text>
            </Pressable>

            {/* Mic button */}
            <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
              <Pressable
                onPress={isRecording ? stopRecording : startRecording}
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
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 32 },
  header: { paddingHorizontal: 16, paddingBottom: 14, gap: 10 },
  headerRow: { flexDirection: "row", alignItems: "center" },
  backBtn: { padding: 4 },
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
  tipText: { flex: 1, fontSize: 13, lineHeight: 20, textAlign: "right", writingDirection: "rtl" },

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
  numBadge: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  numText: { fontSize: 14, fontWeight: "800" },
  surahInfo: { flex: 1, alignItems: "flex-end", gap: 2 },
  surahAr: { fontSize: 18, fontWeight: "700", textAlign: "right" },
  surahSub: { fontSize: 12, textAlign: "right" },

  ayahList: { padding: 14, gap: 10 },
  ayahCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
    gap: 10,
  },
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
  verseNumText: { fontSize: 13, fontWeight: "700" },
  activeLabel: { fontSize: 12, fontWeight: "600" },
  hintLabelRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  hintLabel: { fontSize: 12, fontWeight: "600" },

  verseText: {
    fontSize: 22,
    lineHeight: 44,
    textAlign: "right",
    fontWeight: "400",
  },
  hiddenLines: { gap: 8 },
  hiddenLine: { height: 14, borderRadius: 7 },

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
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },

  loadingText: { fontSize: 14 },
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
