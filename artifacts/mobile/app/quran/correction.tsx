import AsyncStorage from "@react-native-async-storage/async-storage";
import { SURAHS } from "@/constants/surahs";
import { useColors } from "@/hooks/useColors";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
const GREEN_REVEAL = "#065F46";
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

// ── Arabic diacritic helpers ─────────────────────────────────────────────────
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

function bareWords(text: string): string[] {
  return removeDiacritics(text)
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

// ── Surah data fetcher (mirrors surah/[id].tsx) ───────────────────────────────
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

// ── Arabic-Indic digits ───────────────────────────────────────────────────────
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
function toArabic(n: number): string {
  return n.toString().replace(/[0-9]/g, (d) => AR_DIGITS[+d]);
}

// ── Simulation engine ─────────────────────────────────────────────────────────
// Simulates STT comparison since expo-speech-recognition requires a dev build.
// Returns null on "correct", or { wrongWord, correctWord } on "error".
function simulateComparison(
  ayah: Ayah
): null | { wrongWord: string; correctWord: string } {
  const words = bareWords(ayah.text);
  if (words.length === 0) return null;
  // 60% chance correct, 40% error for demo
  if (Math.random() < 0.6) return null;
  const idx = Math.floor(Math.random() * words.length);
  const correctWord = words[idx];
  // Produce a plausible "wrong" version by swapping a letter
  const substitutions: Record<string, string> = {
    ب: "ت",
    ت: "ث",
    ج: "ح",
    د: "ذ",
    ر: "ز",
    س: "ش",
    ص: "ض",
    ط: "ظ",
    ع: "غ",
    ف: "ق",
    ك: "ل",
    م: "ن",
  };
  const wrongWord =
    correctWord
      .split("")
      .map((ch) => substitutions[ch] ?? ch)
      .join("") || correctWord + "ا";
  return { wrongWord, correctWord };
}

type Phase = "pick" | "loading" | "reciting" | "done";

interface ErrorModal {
  visible: boolean;
  ayahNum: number;
  wrongWord: string;
  correctWord: string;
}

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

  // Pulse animation when recording
  useEffect(() => {
    if (isRecording) {
      pulseLoop.current = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.28,
            duration: 600,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 600,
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
    return () => {
      pulseLoop.current?.stop();
    };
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
      setLoadError("تعذّر تحميل السورة. تحقق من الاتصال بالإنترنت.");
      setPhase("pick");
    }
  }, []);

  const startRecording = useCallback(() => {
    if (isRecording || !surahData) return;
    setIsRecording(true);

    timerRef.current = setTimeout(() => {
      setIsRecording(false);
      const ayah = surahData.ayahs[currentAyahIdx];
      if (!ayah) return;

      const result = simulateComparison(ayah);

      if (result === null) {
        // Correct — advance
        const newCompleted = new Set(completedIdx);
        newCompleted.add(currentAyahIdx);
        setCompletedIdx(newCompleted);

        if (currentAyahIdx + 1 >= surahData.ayahs.length) {
          setPhase("done");
        } else {
          setCurrentAyahIdx((i) => i + 1);
          setTimeout(() => scrollRef.current?.scrollTo({ y: (currentAyahIdx + 1) * 120, animated: true }), 200);
        }
      } else {
        setErrorModal({
          visible: true,
          ayahNum: ayah.numberInSurah,
          wrongWord: result.wrongWord,
          correctWord: result.correctWord,
        });
      }
    }, 2500);
  }, [isRecording, surahData, currentAyahIdx, completedIdx]);

  const stopRecording = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setIsRecording(false);
  }, []);

  const dismissError = useCallback(() => {
    setErrorModal((m) => ({ ...m, visible: false }));
  }, []);

  const reset = useCallback(() => {
    setPhase("pick");
    setSurahData(null);
    setSelectedSurah(null);
    setCurrentAyahIdx(0);
    setCompletedIdx(new Set());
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

  // ── Screens ───────────────────────────────────────────────────────────────

  if (phase === "loading") {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={ORANGE} />
        <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>جاري تحميل السورة...</Text>
      </View>
    );
  }

  if (phase === "done") {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <LinearGradient colors={[ORANGE, ORANGE_MID]} style={styles.doneIcon}>
          <Feather name="check-circle" size={48} color="#fff" />
        </LinearGradient>
        <Text style={[styles.doneTitle, { color: colors.foreground }]}>أحسنتَ!</Text>
        <Text style={[styles.doneSub, { color: colors.mutedForeground }]}>
          لقد أتممتَ تلاوة سورة {selectedSurah?.arabicName} دون أخطاء
        </Text>
        <Pressable onPress={reset} style={[styles.doneBtn, { backgroundColor: ORANGE }]}>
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
            style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Feather name="chevron-right" size={24} color="#fff" />
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>تصحيح التلاوة</Text>
            {phase === "reciting" && selectedSurah && (
              <Text style={styles.headerSub}>سورة {selectedSurah.arabicName}</Text>
            )}
            {phase === "pick" && (
              <Text style={styles.headerSub}>اختر السورة لبدء الجلسة</Text>
            )}
          </View>
          <View style={{ width: 36 }} />
        </View>

        {phase === "reciting" && surahData && (
          <View style={styles.progressRow}>
            <View style={[styles.progressBg, { backgroundColor: "rgba(255,255,255,0.25)" }]}>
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
              {completedIdx.size}/{surahData.ayahs.length}
            </Text>
          </View>
        )}
      </LinearGradient>

      {/* Pick phase */}
      {phase === "pick" && (
        <>
          {loadError ? (
            <View style={styles.errorBanner}>
              <Feather name="alert-circle" size={16} color="#C62828" />
              <Text style={styles.errorBannerText}>{loadError}</Text>
            </View>
          ) : null}
          <FlatList
            data={SURAHS}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderSurahItem}
            contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 20 }]}
            showsVerticalScrollIndicator={false}
          />
        </>
      )}

      {/* Reciting phase */}
      {phase === "reciting" && surahData && (
        <>
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={[styles.ayahList, { paddingBottom: insets.bottom + 130 }]}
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
                        ? GREEN_REVEAL + "60"
                        : isCurrent
                        ? ORANGE + "80"
                        : colors.border,
                      opacity: isPending ? 0.5 : 1,
                    },
                  ]}
                >
                  <View style={styles.ayahHeader}>
                    <View
                      style={[
                        styles.ayahNumBadge,
                        {
                          backgroundColor: isDone
                            ? GREEN_REVEAL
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
                              color: isCurrent ? "#fff" : colors.primary,
                            },
                          ]}
                        >
                          {toArabic(ayah.numberInSurah)}
                        </Text>
                      )}
                    </View>
                    {isCurrent && (
                      <View style={styles.currentLabel}>
                        <Text style={[styles.currentLabelText, { color: ORANGE }]}>
                          {isRecording ? "🎙 جاري الاستماع..." : "اضغط المايك لبدء التلاوة"}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text
                    style={[
                      styles.ayahText,
                      {
                        color: isDone
                          ? GREEN_REVEAL
                          : isCurrent
                          ? colors.foreground
                          : colors.mutedForeground,
                      },
                    ]}
                    writingDirection="rtl"
                    textBreakStrategy="balanced"
                  >
                    {ayah.text}
                  </Text>
                </View>
              );
            })}
          </ScrollView>

          {/* Floating mic button */}
          <View style={[styles.micContainer, { paddingBottom: insets.bottom + 12 }]}>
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
                  size={30}
                  color="#fff"
                />
              </Pressable>
            </Animated.View>
            <Text style={[styles.micLabel, { color: colors.mutedForeground }]}>
              {isRecording ? "اضغط للإيقاف" : "اضغط للتلاوة"}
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
            <View style={[styles.modalIconWrap, { backgroundColor: "#FFEBEE" }]}>
              <Feather name="alert-triangle" size={30} color="#C62828" />
            </View>

            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              خطأ في الآية {toArabic(errorModal.ayahNum)}
            </Text>

            <View style={[styles.modalRow, { backgroundColor: "#FFEBEE", borderColor: "#FFCDD2" }]}>
              <Text style={[styles.modalRowLabel, { color: "#C62828" }]}>نطقتَ:</Text>
              <Text style={[styles.modalWord, { color: "#C62828" }]} writingDirection="rtl">
                {errorModal.wrongWord}
              </Text>
            </View>

            <View style={[styles.modalRow, { backgroundColor: "#E8F5E9", borderColor: "#A5D6A7" }]}>
              <Text style={[styles.modalRowLabel, { color: GREEN_REVEAL }]}>الصواب:</Text>
              <Text style={[styles.modalWord, { color: GREEN_REVEAL }]} writingDirection="rtl">
                {errorModal.correctWord}
              </Text>
            </View>

            <Text style={[styles.modalHint, { color: colors.mutedForeground }]}>
              أعِد النطق بعناية ثم استمر في التلاوة من حيث توقفتَ.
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
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 32 },
  header: { paddingHorizontal: 16, paddingBottom: 14, gap: 10 },
  headerRow: { flexDirection: "row", alignItems: "center" },
  backBtn: { padding: 4 },
  headerCenter: { flex: 1, alignItems: "center", gap: 2 },
  headerTitle: { fontSize: 20, fontWeight: "700", color: "#fff" },
  headerSub: { fontSize: 12, color: "rgba(255,255,255,0.8)" },
  progressRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  progressBg: { flex: 1, height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },
  progressLabel: { fontSize: 12, color: "#fff", fontWeight: "700", minWidth: 40, textAlign: "right" },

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
  surahAr: { fontSize: 18, fontWeight: "700", textAlign: "right" },
  surahSub: { fontSize: 12, textAlign: "right" },

  ayahList: { padding: 14, gap: 12 },
  ayahBlock: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
    gap: 10,
  },
  ayahHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  ayahNumBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  ayahNum: { fontSize: 13, fontWeight: "700" },
  currentLabel: {},
  currentLabelText: { fontSize: 12, fontWeight: "600" },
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
    backgroundColor: "transparent",
  },
  micBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  micLabel: { fontSize: 12, fontWeight: "600" },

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

  loadingText: { fontSize: 14, textAlign: "center" },

  doneIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  doneTitle: { fontSize: 28, fontWeight: "800" },
  doneSub: { fontSize: 14, textAlign: "center", lineHeight: 22 },
  doneBtn: {
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 16,
  },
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
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
  },
  modalRow: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 4,
    alignItems: "flex-end",
  },
  modalRowLabel: { fontSize: 11, fontWeight: "700" },
  modalWord: { fontSize: 24, fontWeight: "700", textAlign: "right" },
  modalHint: { fontSize: 13, textAlign: "center", lineHeight: 20 },
  modalOkBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  modalOkText: { color: "#fff", fontSize: 16, fontWeight: "800" },
});
