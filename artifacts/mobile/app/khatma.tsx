import AsyncStorage from "@react-native-async-storage/async-storage";
import { useColors } from "@/hooks/useColors";
import { useApp } from "@/context/AppContext";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// ── Local Quran data ──────────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-require-imports
const QURAN_DATA = require("../assets/quran.json") as {
  surahs: Array<{
    number: number;
    name: string;
    englishName: string;
    ayahs: Array<{ numberInSurah: number; text: string }>;
  }>;
};

// ── Arabic numerals ───────────────────────────────────────────────────────────
const AR = "٠١٢٣٤٥٦٧٨٩";
const ar = (n: number) => n.toString().replace(/[0-9]/g, (d) => AR[+d]);
const ayahGlyph = (n: number) => `\u06DD${ar(n)} `;

// ═══════════════════════════════════════════════════════════════════════════════
// JUZ BOUNDARY TABLE
// Each entry marks where that Juz STARTS.  Index 30 is the sentinel (past Quran).
// ═══════════════════════════════════════════════════════════════════════════════
const JUZ_START: { s: number; a: number }[] = [
  { s: 1,   a: 1   }, // Juz  1
  { s: 2,   a: 142 }, // Juz  2
  { s: 2,   a: 253 }, // Juz  3
  { s: 3,   a: 93  }, // Juz  4
  { s: 4,   a: 24  }, // Juz  5
  { s: 5,   a: 82  }, // Juz  6
  { s: 6,   a: 111 }, // Juz  7
  { s: 7,   a: 88  }, // Juz  8
  { s: 8,   a: 41  }, // Juz  9
  { s: 9,   a: 93  }, // Juz 10
  { s: 11,  a: 6   }, // Juz 11
  { s: 12,  a: 53  }, // Juz 12
  { s: 15,  a: 1   }, // Juz 13
  { s: 17,  a: 1   }, // Juz 14
  { s: 18,  a: 75  }, // Juz 15
  { s: 21,  a: 1   }, // Juz 16
  { s: 23,  a: 1   }, // Juz 17
  { s: 25,  a: 21  }, // Juz 18
  { s: 27,  a: 56  }, // Juz 19
  { s: 29,  a: 46  }, // Juz 20
  { s: 33,  a: 31  }, // Juz 21
  { s: 36,  a: 28  }, // Juz 22
  { s: 39,  a: 32  }, // Juz 23
  { s: 41,  a: 47  }, // Juz 24
  { s: 46,  a: 1   }, // Juz 25
  { s: 51,  a: 31  }, // Juz 26
  { s: 58,  a: 1   }, // Juz 27
  { s: 67,  a: 1   }, // Juz 28
  { s: 78,  a: 1   }, // Juz 29
  { s: 84,  a: 1   }, // Juz 30
  { s: 115, a: 1   }, // sentinel
];

// ── Juz metadata labels ───────────────────────────────────────────────────────
const JUZ_LABELS = [
  "الأوّل","الثاني","الثالث","الرابع","الخامس","السادس","السابع","الثامن",
  "التاسع","العاشر","الحادي عشر","الثاني عشر","الثالث عشر","الرابع عشر",
  "الخامس عشر","السادس عشر","السابع عشر","الثامن عشر","التاسع عشر","العشرون",
  "الحادي والعشرون","الثاني والعشرون","الثالث والعشرون","الرابع والعشرون",
  "الخامس والعشرون","السادس والعشرون","السابع والعشرون","الثامن والعشرون",
  "التاسع والعشرون","الثلاثون",
];

// ═══════════════════════════════════════════════════════════════════════════════
// AYAH RANGE HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

interface AyahRange { fromS: number; fromA: number; toS: number; toA: number }

function getJuzRange(juzIdx: number): AyahRange {
  const start = JUZ_START[juzIdx];
  const next  = JUZ_START[juzIdx + 1];
  let toS: number, toA: number;
  if (next.a > 1) {
    toS = next.s; toA = next.a - 1;
  } else {
    toS = next.s - 1;
    toA = QURAN_DATA.surahs[toS - 1]?.ayahs.length ?? 1;
  }
  return { fromS: start.s, fromA: start.a, toS, toA };
}

function countAyahsInRange(r: AyahRange): number {
  let n = 0;
  for (let s = r.fromS; s <= r.toS; s++) {
    const len = QURAN_DATA.surahs[s - 1].ayahs.length;
    n += (s === r.toS ? r.toA : len) - (s === r.fromS ? r.fromA : 1) + 1;
  }
  return n;
}

/** Advance `count` ayahs from (s,a), returns the position of the last included ayah */
function advanceAyahs(fromS: number, fromA: number, count: number): { s: number; a: number } {
  let rem = count - 1; // -1 because fromA counts as the first ayah
  let s = fromS, a = fromA;
  while (rem > 0 && s <= 114) {
    const len = QURAN_DATA.surahs[s - 1].ayahs.length;
    const left = len - a;
    if (rem <= left) { a += rem; rem = 0; }
    else { rem -= left + 1; s++; a = 1; }
  }
  return { s: Math.min(s, 114), a };
}

/** Given a juz range, return the start of its Nth third (0-indexed 0,1,2) */
function juzThirdStart(juzIdx: number, third: number): { s: number; a: number } {
  const r = getJuzRange(juzIdx);
  if (third === 0) return { s: r.fromS, a: r.fromA };
  const total = countAyahsInRange(r);
  const skip  = Math.floor((total * third) / 3);
  return advanceAyahs(r.fromS, r.fromA, skip + 1);
}

// ── Plan day-range computation ─────────────────────────────────────────────────

// 7-day grouping: [startJuzIdx, endJuzIdx) exclusive
const PLAN_7_BOUNDS = [[0,5],[5,10],[10,14],[14,18],[18,22],[22,26],[26,30]];

function getDayRange(planDays: number, dayIdx: number): AyahRange | null {
  if (dayIdx < 0) return null;

  if (planDays === 30) {
    if (dayIdx >= 30) return null;
    return getJuzRange(dayIdx);
  }

  if (planDays === 7) {
    if (dayIdx >= 7) return null;
    const [startJ, endJ] = PLAN_7_BOUNDS[dayIdx];
    const first = getJuzRange(startJ);
    const last  = getJuzRange(endJ - 1);
    return { fromS: first.fromS, fromA: first.fromA, toS: last.toS, toA: last.toA };
  }

  if (planDays === 60) {
    // half-juz per day: day D → juzIdx=D÷2, half=D%2
    if (dayIdx >= 60) return null;
    const juzIdx = Math.floor(dayIdx / 2);
    const half   = dayIdx % 2;
    const r      = getJuzRange(juzIdx);
    const total  = countAyahsInRange(r);
    const halfN  = Math.floor(total / 2);
    if (half === 0) {
      const end = advanceAyahs(r.fromS, r.fromA, halfN);
      return { fromS: r.fromS, fromA: r.fromA, toS: end.s, toA: end.a };
    } else {
      const start = advanceAyahs(r.fromS, r.fromA, halfN + 1);
      return { fromS: start.s, fromA: start.a, toS: r.toS, toA: r.toA };
    }
  }

  if (planDays === 90) {
    // third-juz per day
    if (dayIdx >= 90) return null;
    const juzIdx = Math.floor(dayIdx / 3);
    const third  = dayIdx % 3;
    const r      = getJuzRange(juzIdx);
    const st     = juzThirdStart(juzIdx, third);
    const en     = third < 2 ? (() => {
      const nextSt = juzThirdStart(juzIdx, third + 1);
      // end is one before nextSt
      if (nextSt.a > 1) return { s: nextSt.s, a: nextSt.a - 1 };
      const ps = nextSt.s - 1;
      return { s: ps, a: QURAN_DATA.surahs[ps - 1].ayahs.length };
    })() : { s: r.toS, a: r.toA };
    return { fromS: st.s, fromA: st.a, toS: en.s, toA: en.a };
  }

  return null;
}

// ── Collect actual ayah entries for rendering ─────────────────────────────────
interface AyahEntry {
  surahNum:    number;
  surahName:   string;
  ayahNum:     number;
  text:        string;
  isNewSurah:  boolean;
}

function collectAyahs(r: AyahRange): AyahEntry[] {
  const result: AyahEntry[] = [];
  for (let s = r.fromS; s <= r.toS && s <= 114; s++) {
    const surahData = QURAN_DATA.surahs[s - 1];
    const startA = s === r.fromS ? r.fromA : 1;
    const endA   = s === r.toS   ? r.toA   : surahData.ayahs.length;
    for (let a = startA; a <= endA; a++) {
      result.push({
        surahNum:   s,
        surahName:  surahData.name,
        ayahNum:    a,
        text:       surahData.ayahs[a - 1]?.text ?? "",
        isNewSurah: a === 1,
      });
    }
  }
  return result;
}

// Determine which juz(es) a range belongs to (for display label)
function rangeJuzLabel(r: AyahRange): string {
  let startJuz = -1, endJuz = -1;
  for (let i = 0; i < 30; i++) {
    const jr = getJuzRange(i);
    if (startJuz < 0 && (r.fromS > jr.fromS || (r.fromS === jr.fromS && r.fromA >= jr.fromA))) startJuz = i + 1;
    if (r.toS < jr.toS || (r.toS === jr.toS && r.toA <= jr.toA)) { endJuz = i + 1; break; }
  }
  if (endJuz < 0) endJuz = 30;
  return startJuz === endJuz ? `الجزء ${JUZ_LABELS[startJuz - 1]}` : `الجزء ${ar(startJuz)}–${ar(endJuz)}`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// PLANS
// ═══════════════════════════════════════════════════════════════════════════════
const PLANS = [
  { days: 7,  label: "٧ أيام",  sub: "٤–٥ أجزاء يومياً", color: "#EF4444", intensity: "مكثّف"  },
  { days: 30, label: "٣٠ يوماً", sub: "جزء يومياً",       color: "#10B981", intensity: "متوازن" },
  { days: 60, label: "٦٠ يوماً", sub: "نصف جزء يومياً",   color: "#6366F1", intensity: "مريح"   },
  { days: 90, label: "٩٠ يوماً", sub: "ثلث جزء يومياً",   color: "#F59E0B", intensity: "هادئ"   },
];

// ═══════════════════════════════════════════════════════════════════════════════
// DATA MODEL  (v2 — day-based progress)
// ═══════════════════════════════════════════════════════════════════════════════
interface KhatmaData {
  planDays:         number;
  startDate:        string;
  completedDays:    number[];   // day indices (0-based) marked as done, in order
  remindersEnabled: boolean;
}

const STORAGE_KEY = "khatma_v2";

export default function KhatmaScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { fontSize, isDark } = useApp();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [khatma, setKhatma] = useState<KhatmaData | null>(null);
  const [loaded, setLoaded]  = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((v) => {
      if (v) { try { setKhatma(JSON.parse(v)); } catch {} }
      setLoaded(true);
    });
  }, []);

  const save = useCallback(async (data: KhatmaData) => {
    setKhatma(data);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, []);

  const startPlan = useCallback(async (days: number) => {
    const data: KhatmaData = {
      planDays:         days,
      startDate:        new Date().toISOString().split("T")[0],
      completedDays:    [],
      remindersEnabled: false,
    };
    await save(data);
  }, [save]);

  const markTodayDone = useCallback(async () => {
    if (!khatma) return;
    const currentDayIdx = khatma.completedDays.length;
    const updated: KhatmaData = {
      ...khatma,
      completedDays: [...khatma.completedDays, currentDayIdx],
    };
    await save(updated);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    if (updated.completedDays.length >= updated.planDays) {
      setTimeout(() => {
        Alert.alert("مبارك! 🎉", "بارك الله فيك — أتممت ختمة القرآن الكريم كاملة.\nنسألك أن تدعو لنا بظهر الغيب.", [{ text: "الحمد لله" }]);
      }, 400);
    }
  }, [khatma, save]);

  const resetPlan = useCallback(() => {
    Alert.alert(
      "إعادة الختمة",
      "هل تريد حذف التقدم الحالي وبدء ختمة جديدة؟",
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: "إعادة", style: "destructive",
          onPress: async () => { await AsyncStorage.removeItem(STORAGE_KEY); setKhatma(null); },
        },
      ],
    );
  }, []);

  const toggleReminders = useCallback(async () => {
    if (!khatma) return;
    if (!khatma.remindersEnabled) {
      if (Platform.OS !== "web") {
        const { status } = await Notifications.requestPermissionsAsync();
        if (status !== "granted") {
          Alert.alert("الإشعارات", "يرجى السماح للتطبيق بإرسال الإشعارات من الإعدادات.");
          return;
        }
        await Notifications.scheduleNotificationAsync({
          content: { title: "📖 موعد ورد القرآن اليومي", body: "حان وقت قراءة وردك من القرآن الكريم", sound: true },
          trigger:  { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 8, minute: 0 },
        });
      }
      await save({ ...khatma, remindersEnabled: true });
    } else {
      if (Platform.OS !== "web") await Notifications.cancelAllScheduledNotificationsAsync();
      await save({ ...khatma, remindersEnabled: false });
    }
  }, [khatma, save]);

  // ── Derived data ─────────────────────────────────────────────────────────────
  const plan          = PLANS.find((p) => p.days === (khatma?.planDays ?? 30)) ?? PLANS[1];
  const currentDayIdx = khatma?.completedDays.length ?? 0;
  const isFinished    = khatma ? currentDayIdx >= khatma.planDays : false;
  const pct           = khatma ? Math.min(100, (currentDayIdx / khatma.planDays) * 100) : 0;

  const dayRange  = useMemo(() => khatma ? getDayRange(khatma.planDays, currentDayIdx) : null, [khatma, currentDayIdx]);
  const dayAyahs  = useMemo(() => dayRange ? collectAyahs(dayRange) : [], [dayRange]);
  const juzLabel  = useMemo(() => dayRange ? rangeJuzLabel(dayRange) : "", [dayRange]);
  const ayahCount = dayAyahs.length;

  // ── Colours ───────────────────────────────────────────────────────────────────
  const parchment   = isDark ? "#1C1A14" : "#FBF9F4";
  const inkColor    = isDark ? "#EDE8D9" : "#1A1008";
  const borderColor = isDark ? "#6B5A3A" : "#C9A84C";

  if (!loaded) return null;

  // ═══ PLAN SELECTION SCREEN ═══════════════════════════════════════════════════
  if (!khatma) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <LinearGradient
          colors={[colors.gradientStart, colors.gradientEnd]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={[styles.header, { paddingTop: topPad + 10 }]}
        >
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Feather name="chevron-right" size={22} color="#fff" />
          </Pressable>
          <Text style={styles.headerTitle}>ختمة القرآن الكريم</Text>
          <Text style={styles.headerSub}>اختر خطة القراءة المناسبة لك</Text>
        </LinearGradient>

        <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]} showsVerticalScrollIndicator={false}>
          <View style={[styles.introBanner, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.introAyah, { color: colors.primary }]}>﴿وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا﴾</Text>
            <Text style={[styles.introRef, { color: colors.mutedForeground }]}>المزمل: ٤</Text>
          </View>

          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>اختر مدة الختمة</Text>

          {PLANS.map((p) => (
            <Pressable key={p.days} onPress={() => startPlan(p.days)}
              style={({ pressed }) => [styles.planCard, { opacity: pressed ? 0.88 : 1 }]}
            >
              <LinearGradient colors={[p.color + "EE", p.color + "AA"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.planGradient}>
                <View style={styles.planLeft}>
                  <Text style={styles.planDays}>{p.label}</Text>
                  <Text style={styles.planSub}>{p.sub}</Text>
                </View>
                <View style={[styles.planBadge, { backgroundColor: "rgba(255,255,255,0.25)" }]}>
                  <Text style={styles.planIntensity}>{p.intensity}</Text>
                </View>
                <Feather name="chevron-left" size={20} color="rgba(255,255,255,0.8)" />
              </LinearGradient>
            </Pressable>
          ))}

          <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="info" size={16} color={colors.primary} />
            <Text style={[styles.infoText, { color: colors.mutedForeground }]}>
              ستُعرض عليك الآيات المقررة لكل يوم مباشرةً داخل الشاشة. اقرأ وردك ثم اضغط "تمت قراءة ورد اليوم" للانتقال إلى اليوم التالي.
            </Text>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ═══ COMPLETION SCREEN ════════════════════════════════════════════════════════
  if (isFinished) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <LinearGradient colors={[colors.gradientStart, colors.gradientEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={[styles.header, { paddingTop: topPad + 10 }]}
        >
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Feather name="chevron-right" size={22} color="#fff" />
          </Pressable>
          <Text style={styles.headerTitle}>ختمة القرآن الكريم</Text>
          <Text style={styles.headerSub}>اكتملت الختمة 🎉</Text>
        </LinearGradient>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32, alignItems: "center" }]}>
          <View style={[styles.completionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.completionEmoji]}>🌙</Text>
            <Text style={[styles.completionTitle, { color: colors.foreground }]}>بارك الله فيك!</Text>
            <Text style={[styles.completionSub, { color: colors.mutedForeground }]}>
              أتممت ختمة القرآن الكريم في {ar(khatma.planDays)} يوماً.{"\n"}
              نسأل الله أن يجعلها في ميزان حسناتك.
            </Text>
            <Pressable onPress={resetPlan} style={[styles.newKhatmaBtn, { backgroundColor: colors.primary }]}>
              <Feather name="refresh-cw" size={16} color="#fff" />
              <Text style={styles.newKhatmaBtnText}>بدء ختمة جديدة</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ═══ MAIN READING SCREEN ═════════════════════════════════════════════════════
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <LinearGradient colors={[colors.gradientStart, colors.gradientEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: topPad + 10 }]}
      >
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="chevron-right" size={22} color="#fff" />
        </Pressable>
        <Text style={styles.headerTitle}>ختمة القرآن الكريم</Text>
        <Text style={styles.headerSub}>خطة {plan.label} · اليوم {ar(currentDayIdx + 1)} من {ar(khatma.planDays)}</Text>
      </LinearGradient>

      {/* Progress bar strip */}
      <View style={[styles.progressStrip, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={styles.progressStripRow}>
          <Text style={[styles.progressLabel, { color: colors.mutedForeground }]}>
            {ar(currentDayIdx)} / {ar(khatma.planDays)} يوماً
          </Text>
          <Text style={[styles.progressPct, { color: plan.color }]}>{ar(Math.round(pct))}٪</Text>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
          <View style={[styles.progressFill, { width: `${pct}%` as any, backgroundColor: plan.color }]} />
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 120 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Today's portion header */}
        <View style={[styles.portionHeader, { backgroundColor: plan.color + "18", borderColor: plan.color + "40" }]}>
          <View style={styles.portionHeaderLeft}>
            <Feather name="book-open" size={16} color={plan.color} />
            <Text style={[styles.portionHeaderTitle, { color: plan.color }]}>{juzLabel}</Text>
          </View>
          <Text style={[styles.portionHeaderCount, { color: colors.mutedForeground }]}>
            {ar(ayahCount)} آية
          </Text>
        </View>

        {/* ── Parchment reading area ─────────────────────────────────────────── */}
        <View style={[styles.pageOuter, { borderColor: borderColor + "AA", backgroundColor: parchment }]}>
          <View style={[styles.pageInner, { borderColor: borderColor + "55" }]}>

            <View style={[styles.ornamentRow, { borderBottomColor: borderColor + "60" }]}>
              <Text style={[styles.ornamentText, { color: borderColor }]}>❧ ✦ ❧</Text>
            </View>

            {/* Render ayahs continuously; insert surah dividers when crossing surahs */}
            <Text
              style={[styles.pageText, { fontSize, lineHeight: fontSize * 2.4, color: inkColor }]}
              textBreakStrategy="balanced"
            >
              {dayAyahs.map((entry, idx) => {
                const prevEntry = idx > 0 ? dayAyahs[idx - 1] : null;
                const showDivider = entry.isNewSurah && prevEntry && entry.surahNum !== prevEntry.surahNum;
                return (
                  <Text key={`${entry.surahNum}-${entry.ayahNum}`}>
                    {showDivider
                      ? <Text style={{ color: borderColor, fontSize: fontSize * 0.72, fontWeight: "700" }}>
                          {`\n― ${entry.surahName} ―\n`}
                        </Text>
                      : null}
                    {/* Bismillah before each new surah (except Tawba & Fatiha) */}
                    {entry.isNewSurah && entry.surahNum !== 9 && idx > 0
                      ? <Text style={{ color: borderColor, fontSize: fontSize * 0.85, fontWeight: "500" }}>
                          {"بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\n"}
                        </Text>
                      : null}
                    <Text style={{ color: inkColor }}>{entry.text}</Text>
                    <Text style={{ color: borderColor, fontSize: fontSize * 0.82 }}>
                      {"\u00A0"}{ayahGlyph(entry.ayahNum)}
                    </Text>
                  </Text>
                );
              })}
            </Text>

            <View style={[styles.ornamentRowBottom, { borderTopColor: borderColor + "60" }]}>
              <Text style={[styles.ornamentText, { color: borderColor }]}>❧ ✦ ❧</Text>
            </View>
          </View>
        </View>

        {/* Actions */}
        <View style={styles.actionsRow}>
          <Pressable
            onPress={toggleReminders}
            style={[styles.actionBtn, {
              backgroundColor: khatma.remindersEnabled ? colors.primary + "18" : colors.card,
              borderColor:     khatma.remindersEnabled ? colors.primary + "50" : colors.border,
            }]}
          >
            <Feather name={khatma.remindersEnabled ? "bell" : "bell-off"} size={14}
              color={khatma.remindersEnabled ? colors.primary : colors.mutedForeground} />
            <Text style={[styles.actionBtnText, { color: khatma.remindersEnabled ? colors.primary : colors.mutedForeground }]}>
              {khatma.remindersEnabled ? "تنبيه مفعّل" : "تفعيل التنبيه"}
            </Text>
          </Pressable>
          <Pressable onPress={resetPlan} style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="refresh-cw" size={14} color="#EF4444" />
            <Text style={[styles.actionBtnText, { color: "#EF4444" }]}>إعادة الختمة</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* ── Sticky "Mark Done" button ── */}
      <View style={[styles.markDoneContainer, { paddingBottom: insets.bottom + 10, backgroundColor: colors.background, borderTopColor: colors.border }]}>
        <Pressable
          onPress={markTodayDone}
          style={({ pressed }) => [styles.markDoneBtn, { backgroundColor: plan.color, opacity: pressed ? 0.88 : 1 }]}
        >
          <Feather name="check-circle" size={20} color="#fff" />
          <Text style={styles.markDoneBtnText}>تمت قراءة ورد اليوم</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container:         { flex: 1 },
  header:            { paddingHorizontal: 20, paddingBottom: 20 },
  backBtn:           { marginBottom: 8 },
  headerTitle:       { fontSize: 22, fontWeight: "700", color: "#fff", textAlign: "center" },
  headerSub:         { fontSize: 13, color: "rgba(255,255,255,0.8)", textAlign: "center", marginTop: 4 },
  scroll:            { paddingHorizontal: 14, paddingTop: 14, gap: 14 },

  // ── Progress strip ──
  progressStrip:     { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, gap: 6 },
  progressStripRow:  { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  progressLabel:     { fontSize: 12, fontWeight: "500" },
  progressPct:       { fontSize: 14, fontWeight: "800" },
  progressTrack:     { height: 6, borderRadius: 4, overflow: "hidden" },
  progressFill:      { height: 6, borderRadius: 4 },

  // ── Plan selection ──
  introBanner:       { borderRadius: 16, borderWidth: 1, padding: 18, alignItems: "center", gap: 4 },
  introAyah:         { fontSize: 20, fontWeight: "700", textAlign: "center", writingDirection: "rtl" },
  introRef:          { fontSize: 12 },
  sectionTitle:      { fontSize: 15, fontWeight: "700", textAlign: "right" },
  planCard:          { borderRadius: 16, overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 4 },
  planGradient:      { flexDirection: "row", alignItems: "center", paddingVertical: 18, paddingHorizontal: 18, gap: 14 },
  planLeft:          { flex: 1, gap: 2 },
  planDays:          { fontSize: 20, fontWeight: "800", color: "#fff" },
  planSub:           { fontSize: 13, color: "rgba(255,255,255,0.85)" },
  planBadge:         { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  planIntensity:     { fontSize: 12, fontWeight: "700", color: "#fff" },
  infoCard:          { flexDirection: "row", gap: 10, padding: 14, borderRadius: 12, borderWidth: 1, alignItems: "flex-start" },
  infoText:          { flex: 1, fontSize: 13, lineHeight: 22, textAlign: "right" },

  // ── Portion header ──
  portionHeader:     { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
  portionHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  portionHeaderTitle: { fontSize: 15, fontWeight: "700" },
  portionHeaderCount: { fontSize: 13, fontWeight: "500" },

  // ── Book-page ──
  pageOuter:         { borderWidth: 2, borderRadius: 4, padding: 6, shadowColor: "#000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.12, shadowRadius: 8, elevation: 4 },
  pageInner:         { borderWidth: 1, borderRadius: 2, overflow: "hidden" },
  ornamentRow:       { alignItems: "center", paddingVertical: 10, borderBottomWidth: 1 },
  ornamentRowBottom: { alignItems: "center", paddingVertical: 10, borderTopWidth: 1 },
  ornamentText:      { fontSize: 14, letterSpacing: 8 },
  pageText:          { paddingHorizontal: 22, paddingVertical: 18, textAlign: "right", writingDirection: "rtl", fontWeight: "400", letterSpacing: 0.3 },

  // ── Actions ──
  actionsRow:        { flexDirection: "row", gap: 10 },
  actionBtn:         { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
  actionBtnText:     { fontSize: 12, fontWeight: "600" },

  // ── Mark Done ──
  markDoneContainer: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1 },
  markDoneBtn:       { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 16, borderRadius: 16, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
  markDoneBtnText:   { fontSize: 18, fontWeight: "800", color: "#fff" },

  // ── Completion ──
  completionCard:    { borderRadius: 20, borderWidth: 1, padding: 32, alignItems: "center", gap: 16, width: "100%" },
  completionEmoji:   { fontSize: 64 },
  completionTitle:   { fontSize: 26, fontWeight: "800", textAlign: "center" },
  completionSub:     { fontSize: 15, textAlign: "center", lineHeight: 26 },
  newKhatmaBtn:      { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 24, paddingVertical: 14, borderRadius: 14 },
  newKhatmaBtnText:  { fontSize: 16, fontWeight: "700", color: "#fff" },
});
