import AsyncStorage from "@react-native-async-storage/async-storage";
import { useColors } from "@/hooks/useColors";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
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

const AR = "٠١٢٣٤٥٦٧٨٩";
const ar = (n: number) => n.toString().replace(/[0-9]/g, (d) => AR[+d]);

// ── Juz metadata ─────────────────────────────────────────────────────────────
const JUZ_INFO = [
  { num: 1,  label: "الأوّل",            start: "الفاتحة ١",    end: "البقرة ١٤١"    },
  { num: 2,  label: "الثاني",            start: "البقرة ١٤٢",  end: "البقرة ٢٥٢"   },
  { num: 3,  label: "الثالث",            start: "البقرة ٢٥٣",  end: "آل عمران ٩٢"  },
  { num: 4,  label: "الرابع",            start: "آل عمران ٩٣", end: "النساء ٢٣"    },
  { num: 5,  label: "الخامس",            start: "النساء ٢٤",   end: "المائدة ٨١"   },
  { num: 6,  label: "السادس",            start: "المائدة ٨٢",  end: "الأنعام ١١٠"  },
  { num: 7,  label: "السابع",            start: "الأنعام ١١١", end: "الأعراف ٨٧"   },
  { num: 8,  label: "الثامن",            start: "الأعراف ٨٨",  end: "الأنفال ٤٠"   },
  { num: 9,  label: "التاسع",            start: "الأنفال ٤١",  end: "التوبة ٩٢"    },
  { num: 10, label: "العاشر",            start: "التوبة ٩٣",   end: "هود ٥"        },
  { num: 11, label: "الحادي عشر",        start: "هود ٦",       end: "يوسف ٥٢"      },
  { num: 12, label: "الثاني عشر",        start: "يوسف ٥٣",    end: "إبراهيم ٥٢"   },
  { num: 13, label: "الثالث عشر",        start: "الحجر ١",     end: "النحل ١٢٨"    },
  { num: 14, label: "الرابع عشر",        start: "الإسراء ١",   end: "الكهف ٧٤"     },
  { num: 15, label: "الخامس عشر",        start: "الكهف ٧٥",   end: "طه ١٣٥"       },
  { num: 16, label: "السادس عشر",        start: "الأنبياء ١",  end: "الحج ٧٨"      },
  { num: 17, label: "السابع عشر",        start: "المؤمنون ١",  end: "الفرقان ٢٠"   },
  { num: 18, label: "الثامن عشر",        start: "الفرقان ٢١",  end: "النمل ٥٥"     },
  { num: 19, label: "التاسع عشر",        start: "النمل ٥٦",    end: "العنكبوت ٤٥"  },
  { num: 20, label: "العشرون",           start: "العنكبوت ٤٦", end: "الأحزاب ٣٠"   },
  { num: 21, label: "الحادي والعشرون",   start: "الأحزاب ٣١",  end: "يس ٢٧"        },
  { num: 22, label: "الثاني والعشرون",   start: "يس ٢٨",       end: "الزمر ٣١"     },
  { num: 23, label: "الثالث والعشرون",   start: "الزمر ٣٢",    end: "فصّلت ٤٦"     },
  { num: 24, label: "الرابع والعشرون",   start: "فصّلت ٤٧",   end: "الجاثية ٣٧"   },
  { num: 25, label: "الخامس والعشرون",   start: "الأحقاف ١",   end: "الذاريات ٣٠"  },
  { num: 26, label: "السادس والعشرون",   start: "الذاريات ٣١", end: "الحديد ٢٩"    },
  { num: 27, label: "السابع والعشرون",   start: "المجادلة ١",  end: "التحريم ١٢"   },
  { num: 28, label: "الثامن والعشرون",   start: "الملك ١",     end: "المرسلات ٥٠"  },
  { num: 29, label: "التاسع والعشرون",   start: "النبأ ١",     end: "المطففين ٣٦"  },
  { num: 30, label: "الثلاثون",          start: "عبس ١",       end: "الناس ٦"      },
];

const PLANS = [
  { days: 7,  label: "٧ أيام",  sub: "٤ أجزاء يومياً",  color: "#EF4444", intensity: "مكثّف" },
  { days: 30, label: "٣٠ يوماً", sub: "جزء يومياً",      color: "#10B981", intensity: "متوازن" },
  { days: 60, label: "٦٠ يوماً", sub: "نصف جزء يومياً",  color: "#6366F1", intensity: "مريح" },
  { days: 90, label: "٩٠ يوماً", sub: "ثلث جزء يومياً",  color: "#F59E0B", intensity: "هادئ" },
];

interface KhatmaData {
  planDays: number;
  startDate: string;
  completedJuz: number[];
  remindersEnabled: boolean;
}

const STORAGE_KEY = "khatma_v1";

export default function KhatmaScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [khatma, setKhatma] = useState<KhatmaData | null>(null);
  const [loaded, setLoaded] = useState(false);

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
      planDays: days,
      startDate: new Date().toISOString().split("T")[0],
      completedJuz: [],
      remindersEnabled: false,
    };
    await save(data);
  }, [save]);

  const toggleJuz = useCallback(async (juzNum: number) => {
    if (!khatma) return;
    const set = new Set(khatma.completedJuz);
    if (set.has(juzNum)) set.delete(juzNum); else set.add(juzNum);
    const updated = { ...khatma, completedJuz: Array.from(set).sort((a, b) => a - b) };
    await save(updated);

    if (set.size === 30) {
      Alert.alert("مبارك! 🎉", "بارك الله فيك — أتممت ختمة القرآن الكريم كاملة.", [{ text: "الحمد لله" }]);
    }
  }, [khatma, save]);

  const resetPlan = useCallback(() => {
    Alert.alert(
      "إعادة الختمة",
      "هل تريد حذف التقدم الحالي وبدء ختمة جديدة؟",
      [
        { text: "إلغاء", style: "cancel" },
        { text: "إعادة", style: "destructive", onPress: async () => { await AsyncStorage.removeItem(STORAGE_KEY); setKhatma(null); } },
      ]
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
          content: { title: "📖 موعد القراءة اليومي", body: "لا تنسَ قراءة وردك اليومي من القرآن الكريم", sound: true },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 8, minute: 0 },
        });
      }
      await save({ ...khatma, remindersEnabled: true });
    } else {
      if (Platform.OS !== "web") await Notifications.cancelAllScheduledNotificationsAsync();
      await save({ ...khatma, remindersEnabled: false });
    }
  }, [khatma, save]);

  // ── Derived stats ────────────────────────────────────────────────────────────
  const stats = khatma ? (() => {
    const done = khatma.completedJuz.length;
    const pct = (done / 30) * 100;
    const startMs = new Date(khatma.startDate).getTime();
    const elapsed = Math.max(1, Math.floor((Date.now() - startMs) / 86400000));
    const pace = done / elapsed;
    const remaining = 30 - done;
    const etaDays = pace > 0 ? Math.ceil(remaining / pace) : null;
    const eta = etaDays
      ? new Date(Date.now() + etaDays * 86400000).toLocaleDateString("ar-SA", { day: "numeric", month: "long", year: "numeric" })
      : null;
    const daysElapsed = elapsed;
    const targetPace = 30 / khatma.planDays;
    const expectedDone = Math.min(30, Math.round(elapsed * targetPace));
    const onTrack = done >= expectedDone;
    return { done, pct, pace, etaDays, eta, daysElapsed, onTrack, expectedDone };
  })() : null;

  if (!loaded) return null;

  // ── Plan selection screen ────────────────────────────────────────────────────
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
            <Text style={[styles.introAyah, { color: colors.primary }]}>
              ﴿وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا﴾
            </Text>
            <Text style={[styles.introRef, { color: colors.mutedForeground }]}>المزمل: ٤</Text>
          </View>

          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>اختر مدة الختمة</Text>

          {PLANS.map((plan) => (
            <Pressable
              key={plan.days}
              onPress={() => startPlan(plan.days)}
              style={({ pressed }) => [styles.planCard, { opacity: pressed ? 0.88 : 1 }]}
            >
              <LinearGradient
                colors={[plan.color + "EE", plan.color + "AA"]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={styles.planGradient}
              >
                <View style={styles.planLeft}>
                  <Text style={styles.planDays}>{plan.label}</Text>
                  <Text style={styles.planSub}>{plan.sub}</Text>
                </View>
                <View style={[styles.planBadge, { backgroundColor: "rgba(255,255,255,0.25)" }]}>
                  <Text style={styles.planIntensity}>{plan.intensity}</Text>
                </View>
                <Feather name="chevron-left" size={20} color="rgba(255,255,255,0.8)" />
              </LinearGradient>
            </Pressable>
          ))}

          <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="info" size={16} color={colors.primary} />
            <Text style={[styles.infoText, { color: colors.mutedForeground }]}>
              القرآن الكريم يحتوي على ٣٠ جزءاً. يمكنك وضع علامة على الأجزاء التي أتممت قراءتها وتتبع تقدمك يوماً بيوم.
            </Text>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ── Progress screen ──────────────────────────────────────────────────────────
  const plan = PLANS.find((p) => p.days === khatma.planDays) ?? PLANS[1];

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
        <Text style={styles.headerSub}>خطة {plan.label}</Text>
      </LinearGradient>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]} showsVerticalScrollIndicator={false}>
        {/* Progress card */}
        <View style={[styles.progressCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.progressTop}>
            <Text style={[styles.progressFraction, { color: colors.foreground }]}>
              {ar(stats!.done)} / {ar(30)} جزء
            </Text>
            <Text style={[styles.progressPct, { color: colors.primary }]}>
              {ar(Math.round(stats!.pct))}٪
            </Text>
          </View>

          {/* Progress bar */}
          <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
            <View style={[styles.progressFill, { width: `${stats!.pct}%` as any, backgroundColor: plan.color }]} />
          </View>

          <View style={styles.progressStats}>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.foreground }]}>{ar(stats!.daysElapsed)}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>يوم مضى</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.foreground }]}>{ar(30 - stats!.done)}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>جزء متبقٍ</Text>
            </View>
            <View style={styles.statItem}>
              <View style={[styles.trackBadge, { backgroundColor: stats!.onTrack ? "#10B981" + "20" : "#EF4444" + "20" }]}>
                <Feather name={stats!.onTrack ? "trending-up" : "trending-down"} size={12} color={stats!.onTrack ? "#10B981" : "#EF4444"} />
                <Text style={[styles.trackBadgeText, { color: stats!.onTrack ? "#10B981" : "#EF4444" }]}>
                  {stats!.onTrack ? "في الموعد" : "متأخر"}
                </Text>
              </View>
            </View>
          </View>

          {stats!.eta && (
            <View style={[styles.etaBanner, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "30" }]}>
              <Feather name="calendar" size={13} color={colors.primary} />
              <Text style={[styles.etaText, { color: colors.primary }]}>
                إتمام الختمة المتوقّع: {stats!.eta}
              </Text>
            </View>
          )}
        </View>

        {/* Actions row */}
        <View style={styles.actionRow}>
          <Pressable
            onPress={toggleReminders}
            style={[styles.actionBtn, { backgroundColor: khatma.remindersEnabled ? colors.primary + "20" : colors.card, borderColor: khatma.remindersEnabled ? colors.primary + "60" : colors.border }]}
          >
            <Feather name={khatma.remindersEnabled ? "bell" : "bell-off"} size={15} color={khatma.remindersEnabled ? colors.primary : colors.mutedForeground} />
            <Text style={[styles.actionBtnText, { color: khatma.remindersEnabled ? colors.primary : colors.mutedForeground }]}>
              {khatma.remindersEnabled ? "تنبيه يومي · مفعّل" : "تفعيل التنبيه"}
            </Text>
          </Pressable>
          <Pressable
            onPress={resetPlan}
            style={[styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Feather name="refresh-cw" size={15} color="#EF4444" />
            <Text style={[styles.actionBtnText, { color: "#EF4444" }]}>إعادة الختمة</Text>
          </Pressable>
        </View>

        {/* Juz list */}
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>الأجزاء — اضغط للتحديد</Text>

        {JUZ_INFO.map((juz) => {
          const done = khatma.completedJuz.includes(juz.num);
          return (
            <Pressable
              key={juz.num}
              onPress={() => toggleJuz(juz.num)}
              style={({ pressed }) => [
                styles.juzRow,
                {
                  backgroundColor: done ? colors.primary + "12" : colors.card,
                  borderColor: done ? colors.primary + "60" : colors.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              {/* Juz number badge */}
              <View style={[styles.juzNumBadge, { backgroundColor: done ? colors.primary : colors.border }]}>
                <Text style={[styles.juzNumText, { color: done ? "#fff" : colors.mutedForeground }]}>{ar(juz.num)}</Text>
              </View>

              <View style={styles.juzInfo}>
                <Text style={[styles.juzLabel, { color: colors.foreground }]}>الجزء {juz.label}</Text>
                <Text style={[styles.juzRange, { color: colors.mutedForeground }]}>
                  {juz.start} — {juz.end}
                </Text>
              </View>

              <View style={[styles.juzCheck, { borderColor: done ? colors.primary : colors.border, backgroundColor: done ? colors.primary : "transparent" }]}>
                {done && <Feather name="check" size={13} color="#fff" />}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 20 },
  backBtn: { marginBottom: 8 },
  headerTitle: { fontSize: 24, fontWeight: "700", color: "#fff", textAlign: "center" },
  headerSub: { fontSize: 13, color: "rgba(255,255,255,0.78)", textAlign: "center", marginTop: 4 },
  scroll: { paddingHorizontal: 16, paddingTop: 16, gap: 12 },
  introBanner: { borderRadius: 16, borderWidth: 1, padding: 18, alignItems: "center", gap: 4 },
  introAyah: { fontSize: 20, fontWeight: "700", textAlign: "center", writingDirection: "rtl" },
  introRef: { fontSize: 12 },
  sectionTitle: { fontSize: 15, fontWeight: "700", textAlign: "right" },
  planCard: { borderRadius: 16, overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 4 },
  planGradient: { flexDirection: "row", alignItems: "center", paddingVertical: 18, paddingHorizontal: 18, gap: 14 },
  planLeft: { flex: 1, gap: 2 },
  planDays: { fontSize: 20, fontWeight: "800", color: "#fff" },
  planSub: { fontSize: 13, color: "rgba(255,255,255,0.85)" },
  planBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  planIntensity: { fontSize: 12, fontWeight: "700", color: "#fff" },
  infoCard: { flexDirection: "row", gap: 10, padding: 14, borderRadius: 12, borderWidth: 1, alignItems: "flex-start" },
  infoText: { flex: 1, fontSize: 13, lineHeight: 20, textAlign: "right" },
  // Progress
  progressCard: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 14 },
  progressTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  progressFraction: { fontSize: 18, fontWeight: "700" },
  progressPct: { fontSize: 22, fontWeight: "800" },
  progressTrack: { height: 10, borderRadius: 8, overflow: "hidden" },
  progressFill: { height: 10, borderRadius: 8 },
  progressStats: { flexDirection: "row", justifyContent: "space-around" },
  statItem: { alignItems: "center", gap: 4 },
  statValue: { fontSize: 20, fontWeight: "700" },
  statLabel: { fontSize: 11, fontWeight: "500" },
  trackBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  trackBadgeText: { fontSize: 12, fontWeight: "700" },
  etaBanner: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 10, borderWidth: 1 },
  etaText: { fontSize: 13, fontWeight: "600" },
  // Actions
  actionRow: { flexDirection: "row", gap: 10 },
  actionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
  actionBtnText: { fontSize: 13, fontWeight: "600" },
  // Juz
  juzRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1 },
  juzNumBadge: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  juzNumText: { fontSize: 16, fontWeight: "800" },
  juzInfo: { flex: 1, gap: 2 },
  juzLabel: { fontSize: 14, fontWeight: "700", textAlign: "right" },
  juzRange: { fontSize: 11, textAlign: "right" },
  juzCheck: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: "center", justifyContent: "center" },
});
