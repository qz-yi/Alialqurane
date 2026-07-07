import { AZKAR_CATEGORIES } from "@/constants/azkar";
import { useColors } from "@/hooks/useColors";
import { useTranslations } from "@/hooks/useTranslations";
import { gregorianToHijri } from "@/utils/hijri";
import { Feather } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useFocusEffect } from "expo-router";
import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const TASBEEH_PHRASES = [
  "سبحان الله",
  "الحمد لله",
  "الله أكبر",
  "أستغفر الله",
  "لا إله إلا الله",
  "لا حول ولا قوة إلا بالله",
];

// ── Fasting day detection ─────────────────────────────────────────────────────
interface FastingDay { name: string; icon: string }

function getTodayFasting(): FastingDay | null {
  const h = gregorianToHijri(new Date());
  const { month, day } = h;

  // Fixed fasting days
  if (month === 1  && day === 9)  return { name: "تاسوعاء",         icon: "🌙" };
  if (month === 1  && day === 10) return { name: "عاشوراء",          icon: "🌙" };
  if (month === 12 && day === 9)  return { name: "يوم عرفة",        icon: "🕋" };
  if (month === 12 && day === 18) return { name: "عيد الغدير",      icon: "✨" };
  if (month === 11 && day === 25) return { name: "دحو الأرض",       icon: "🌍" };
  // White Days (13, 14, 15 every month)
  if (day === 13 || day === 14 || day === 15) return { name: "الأيام البيض", icon: "🤍" };

  return null;
}

// ── Compact TasbeehCard ───────────────────────────────────────────────────────
function TasbeehCard() {
  const colors = useColors();
  const [count, setCount] = useState(0);
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [showPhrases, setShowPhrases] = useState(false);
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const glowAnim  = useRef(new Animated.Value(0)).current;

  const handleTap = async () => {
    if (Platform.OS !== "web") {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 0.92, duration: 60, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1,    duration: 110, useNativeDriver: true }),
    ]).start();
    Animated.sequence([
      Animated.timing(glowAnim, { toValue: 1, duration: 70,  useNativeDriver: false }),
      Animated.timing(glowAnim, { toValue: 0, duration: 280, useNativeDriver: false }),
    ]).start();
    setCount((c) => {
      const next = c + 1;
      if (next % 33 === 0 && Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      return next;
    });
  };

  const handleReset = async () => {
    if (Platform.OS !== "web") {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    setCount(0);
  };

  const ringBg = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["rgba(255,255,255,0.08)", "rgba(255,255,255,0.30)"],
  });

  // How many complete rounds of 33
  const rounds    = Math.floor(count / 33);
  const remainder = count % 33;

  return (
    <View style={[styles.tasbeehCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {/* Phrase selector dropdown trigger */}
      <Pressable
        onPress={() => setShowPhrases((v) => !v)}
        style={[styles.phraseSelector, { backgroundColor: colors.secondary, borderColor: colors.border }]}
      >
        <Feather name={showPhrases ? "chevron-up" : "chevron-down"} size={15} color={colors.primary} />
        <Text style={[styles.phraseSelectorText, { color: colors.foreground }]}>
          {TASBEEH_PHRASES[phraseIndex]}
        </Text>
      </Pressable>

      {showPhrases && (
        <View style={[styles.phraseDropdown, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {TASBEEH_PHRASES.map((phrase, i) => (
            <Pressable
              key={i}
              onPress={() => { setPhraseIndex(i); setShowPhrases(false); setCount(0); }}
              style={({ pressed }) => [
                styles.phraseOption,
                {
                  backgroundColor: i === phraseIndex
                    ? colors.primary + "20"
                    : pressed ? colors.secondary : "transparent",
                  borderBottomColor: colors.border,
                  borderBottomWidth: i < TASBEEH_PHRASES.length - 1 ? 1 : 0,
                },
              ]}
            >
              <Text style={[
                styles.phraseOptionText,
                { color: i === phraseIndex ? colors.primary : colors.foreground, fontWeight: i === phraseIndex ? "700" : "400" }
              ]}>
                {phrase}
              </Text>
              {i === phraseIndex && <Feather name="check" size={13} color={colors.primary} />}
            </Pressable>
          ))}
        </View>
      )}

      {/* ── Compact counter row ── */}
      <View style={styles.tasbeehMain}>
        {/* Compact circular button */}
        <Pressable onPress={handleTap} style={styles.tasbeehBtnWrap}>
          <Animated.View style={[styles.tasbeehOuter, { backgroundColor: colors.primary + "18", transform: [{ scale: scaleAnim }] }]}>
            <Animated.View style={[styles.tasbeehGlow, { backgroundColor: ringBg }]}>
              <LinearGradient
                colors={[colors.gradientStart, colors.gradientEnd]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.tasbeehInner}
              >
                <Text style={styles.tasbeehCount}>{count}</Text>
              </LinearGradient>
            </Animated.View>
          </Animated.View>
        </Pressable>

        {/* Right: info + controls */}
        <View style={styles.tasbeehSide}>
          <Text style={[styles.tasbeehPhrase, { color: colors.primary }]}>
            {TASBEEH_PHRASES[phraseIndex]}
          </Text>

          {/* Sub-row: rounds + reset */}
          <View style={styles.tasbeehSubRow}>
            <View style={[styles.roundsPill, { backgroundColor: colors.secondary }]}>
              <Feather name="rotate-cw" size={11} color={colors.mutedForeground} />
              <Text style={[styles.roundsText, { color: colors.mutedForeground }]}>
                {rounds > 0 ? `×${rounds}` : "٣٣"}
              </Text>
            </View>
            <View style={[styles.remainderPill, { backgroundColor: colors.primary + "15" }]}>
              <Text style={[styles.remainderText, { color: colors.primary }]}>
                {remainder}/33
              </Text>
            </View>
            <Pressable
              onPress={handleReset}
              style={({ pressed }) => [
                styles.resetBtn,
                { backgroundColor: colors.secondary, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Feather name="refresh-ccw" size={13} color={colors.primary} />
              <Text style={[styles.resetText, { color: colors.primary }]}>صفر</Text>
            </Pressable>
          </View>
          <Text style={[styles.tapHint, { color: colors.mutedForeground }]}>
            اضغط على الدائرة للتسبيح
          </Text>
        </View>
      </View>
    </View>
  );
}

export default function AzkarScreen() {
  const colors = useColors();
  const t = useTranslations();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  // Today's fasting status (computed once, stable)
  const todayFasting = useMemo(() => getTodayFasting(), []);

  // ── Daily completion + day-counter tracking ───────────────────────────────
  const [completedToday, setCompletedToday] = useState<Set<string>>(new Set());
  const [dayCounters,    setDayCounters]    = useState<Record<string, number>>({});

  useFocusEffect(
    useCallback(() => {
      const today = new Date().toISOString().split("T")[0];
      Promise.all(
        AZKAR_CATEGORIES.map(async (cat) => {
          const [done, countRaw] = await Promise.all([
            AsyncStorage.getItem(`azkar_done_${today}_${cat.id}`),
            AsyncStorage.getItem(`@azkar_day_counter_${cat.id}`),
          ]);
          return { id: cat.id, done: done === "true", count: countRaw ? parseInt(countRaw, 10) : 0 };
        })
      ).then((results) => {
        setCompletedToday(new Set(results.filter((r) => r.done).map((r) => r.id)));
        const counters: Record<string, number> = {};
        results.forEach((r) => { counters[r.id] = r.count; });
        setDayCounters(counters);
      });
    }, [])
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={[colors.gradientStart, colors.gradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.gradientHeader, { paddingTop: topPad + 12 }]}
      >
        <Text style={styles.headerTitleWhite}>{t.azkarTitle}</Text>
        <Text style={styles.headerSubWhite}>{t.azkarTagline}</Text>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Fasting day contextual banner (shown only when applicable) ── */}
        {todayFasting && (
          <View style={[styles.fastingBanner, { backgroundColor: "#D97706" + "18", borderColor: "#D97706" + "40" }]}>
            <Text style={styles.fastingBannerIcon}>{todayFasting.icon}</Text>
            <Text style={[styles.fastingBannerText, { color: "#92400E" }]}>
              تذكير: يصادف اليوم صيام {todayFasting.name} · تقبّل الله أعمالكم
            </Text>
          </View>
        )}

        <View style={[styles.banner, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.primary }]}>
          <Text style={[styles.bannerAyah, { color: colors.primary }]}>
            ﴿وَلَذِكْرُ اللَّهِ أَكْبَرُ﴾
          </Text>
          <Text style={[styles.bannerRef, { color: colors.mutedForeground }]}>
            العنكبوت: ٤٥
          </Text>
        </View>

        {/* Electronic Tasbeeh — compact refactored */}
        <TasbeehCard />

        {/* Featured cards — full width */}
        {AZKAR_CATEGORIES.filter((c) => c.featured).map((cat) => (
          <Pressable
            key={cat.id}
            onPress={() => router.push(`/azkar/${cat.id}`)}
            style={({ pressed }) => [
              styles.featuredWrapper,
              { opacity: pressed ? 0.88 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
            ]}
          >
            <LinearGradient
              colors={[cat.color, cat.color + "BB"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.featuredCard, { shadowColor: cat.color }]}
            >
              <View style={styles.featuredContent}>
                <View style={styles.featuredLeft}>
                  <View style={[styles.iconWrapLg, { backgroundColor: "rgba(255,255,255,0.2)" }]}>
                    <Feather name={cat.icon as any} size={32} color="#FFFFFF" />
                  </View>
                  {(dayCounters[cat.id] ?? 0) > 0 && (
                    <View style={[styles.dayCountWrap, { backgroundColor: "rgba(255,255,255,0.25)" }]}>
                      <Feather name="award" size={10} color="#fff" />
                      <Text style={styles.dayCountText}>يوم {dayCounters[cat.id]}</Text>
                    </View>
                  )}
                </View>
                <View style={styles.featuredText}>
                  <Text style={styles.featuredTitle}>{cat.title}</Text>
                  <Text style={styles.featuredSubtitle} numberOfLines={2}>{cat.subtitle}</Text>
                  <View style={styles.featuredMeta}>
                    {completedToday.has(cat.id) && (
                      <View style={[styles.donePill, { backgroundColor: "rgba(255,255,255,0.3)" }]}>
                        <Feather name="check-circle" size={11} color="#FFFFFF" />
                        <Text style={styles.donePillText}>اليوم ✓</Text>
                      </View>
                    )}
                    <View style={[styles.countPill, { backgroundColor: "rgba(255,255,255,0.2)" }]}>
                      <Text style={styles.countText}>{cat.items.length} أذكار</Text>
                    </View>
                  </View>
                </View>
              </View>
            </LinearGradient>
          </Pressable>
        ))}

        {/* Regular 2-column grid */}
        <View style={styles.grid}>
          {AZKAR_CATEGORIES.filter((c) => !c.featured).map((cat) => (
            <Pressable
              key={cat.id}
              onPress={() => router.push(`/azkar/${cat.id}`)}
              style={({ pressed }) => [
                styles.cardWrapper,
                { opacity: pressed ? 0.88 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
              ]}
            >
              <LinearGradient
                colors={[cat.color + "EE", cat.color + "99"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.card, { shadowColor: cat.color }]}
              >
                <View style={styles.cardIconRow}>
                  <View style={[styles.iconWrap, { backgroundColor: "rgba(255,255,255,0.25)" }]}>
                    <Feather name={cat.icon as any} size={22} color="#FFFFFF" />
                  </View>
                  <View style={styles.cardPillsRow}>
                    {completedToday.has(cat.id) && (
                      <View style={[styles.donePill, { backgroundColor: "rgba(255,255,255,0.35)" }]}>
                        <Feather name="check-circle" size={11} color="#FFFFFF" />
                        <Text style={styles.donePillText}>اليوم ✓</Text>
                      </View>
                    )}
                    <View style={[styles.countPill, { backgroundColor: "rgba(255,255,255,0.25)" }]}>
                      <Text style={styles.countText}>{cat.items.length}</Text>
                    </View>
                  </View>
                </View>
                <Text style={styles.cardTitle}>{cat.title}</Text>
                <Text style={styles.cardSubtitle} numberOfLines={2}>{cat.subtitle}</Text>
                {(dayCounters[cat.id] ?? 0) > 0 && (
                  <View style={[styles.cardDayRow, { backgroundColor: "rgba(255,255,255,0.22)" }]}>
                    <Feather name="award" size={12} color="#fff" />
                    <Text style={styles.cardDayText}>يوم {dayCounters[cat.id]}</Text>
                  </View>
                )}
              </LinearGradient>
            </Pressable>
          ))}
        </View>

        <View style={[styles.hadithCard, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 10, elevation: 3 }]}>
          <LinearGradient colors={[colors.gradientStart, colors.gradientEnd]} style={styles.hadithBar} />
          <View style={styles.hadithBody}>
            <Text style={[styles.hadithText, { color: colors.foreground }]}>
              «مَنْ قَالَ: لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ ـ مئة مرة في اليوم»
            </Text>
            <Text style={[styles.hadithSource, { color: colors.mutedForeground }]}>متفق عليه</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  gradientHeader: { paddingHorizontal: 20, paddingBottom: 18, gap: 4 },
  headerTitleWhite: { fontSize: 26, fontWeight: "700", color: "#FFFFFF", textAlign: "right" },
  headerSubWhite:   { fontSize: 14, color: "rgba(255,255,255,0.75)", textAlign: "right" },
  content:          { paddingHorizontal: 16, paddingTop: 16, gap: 16 },

  // Fasting banner
  fastingBanner:     { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12 },
  fastingBannerIcon: { fontSize: 20 },
  fastingBannerText: { flex: 1, fontSize: 13, fontWeight: "600", textAlign: "right", lineHeight: 20 },

  banner: { borderRadius: 18, borderWidth: 1, paddingVertical: 20, paddingHorizontal: 20, alignItems: "center", gap: 6, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 10, elevation: 2 },
  bannerAyah: { fontSize: 22, fontWeight: "700", textAlign: "center", lineHeight: 36 },
  bannerRef:  { fontSize: 13, textAlign: "center" },

  // ── Compact TasbeehCard ────────────────────────────────────────────────────
  tasbeehCard:    { borderRadius: 20, borderWidth: 1, padding: 14, gap: 10, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 4 },
  phraseSelector: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  phraseSelectorText: { fontSize: 15, fontWeight: "600", flex: 1, textAlign: "right", marginRight: 8, writingDirection: "rtl" },
  phraseDropdown: { borderRadius: 12, borderWidth: 1, overflow: "hidden" },
  phraseOption:   { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 10 },
  phraseOptionText: { fontSize: 14, flex: 1, textAlign: "right", writingDirection: "rtl" },

  // Compact main area (circle + side info)
  tasbeehMain:    { flexDirection: "row", alignItems: "center", gap: 14 },
  tasbeehBtnWrap: { alignItems: "center" },
  tasbeehOuter:   { width: 120, height: 120, borderRadius: 60, alignItems: "center", justifyContent: "center" },
  tasbeehGlow:    { width: 108, height: 108, borderRadius: 54, alignItems: "center", justifyContent: "center" },
  tasbeehInner:   { width: 96, height: 96, borderRadius: 48, alignItems: "center", justifyContent: "center" },
  tasbeehCount:   { fontSize: 36, fontWeight: "800", color: "#FFFFFF", lineHeight: 42 },

  // Side info column
  tasbeehSide:    { flex: 1, alignItems: "flex-end", gap: 8 },
  tasbeehPhrase:  { fontSize: 17, fontWeight: "700", textAlign: "right", writingDirection: "rtl" },
  tasbeehSubRow:  { flexDirection: "row", alignItems: "center", gap: 6 },
  roundsPill:     { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  roundsText:     { fontSize: 11, fontWeight: "600" },
  remainderPill:  { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  remainderText:  { fontSize: 11, fontWeight: "700" },
  resetBtn:       { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  resetText:      { fontSize: 12, fontWeight: "600" },
  tapHint:        { fontSize: 10, textAlign: "right" },

  // ── Featured card ─────────────────────────────────────────────────────────
  featuredWrapper: { width: "100%" },
  featuredCard:    { borderRadius: 22, padding: 20, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 14, elevation: 8 },
  featuredContent: { flexDirection: "row", alignItems: "center", gap: 16 },
  featuredLeft:    { alignItems: "center", gap: 8 },
  iconWrapLg:      { width: 64, height: 64, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  featuredText:    { flex: 1, alignItems: "flex-end", gap: 6 },
  featuredTitle:   { fontSize: 22, fontWeight: "800", color: "#FFFFFF", textAlign: "right" },
  featuredSubtitle:{ fontSize: 13, color: "rgba(255,255,255,0.85)", textAlign: "right" },
  featuredMeta:    { flexDirection: "row", gap: 8, alignItems: "center" },

  // Categories Grid
  grid:            { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  cardWrapper:     { width: "47%" },
  card:            { borderRadius: 20, padding: 16, gap: 8, alignItems: "flex-end", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 6 },
  cardIconRow:     { flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "100%" },
  iconWrap:        { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  cardPillsRow:    { flexDirection: "row", alignItems: "center", gap: 6 },
  donePill:        { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 20 },
  donePillText:    { fontSize: 10, fontWeight: "700", color: "#FFFFFF" },
  countPill:       { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  countText:       { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },
  dayCountWrap:    { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  dayCountText:    { fontSize: 11, fontWeight: "800", color: "#FFFFFF" },
  cardDayRow:      { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 10, alignSelf: "flex-end", marginTop: 2 },
  cardDayText:     { fontSize: 12, fontWeight: "800", color: "#FFFFFF" },
  cardTitle:       { fontSize: 17, fontWeight: "700", textAlign: "right", color: "#FFFFFF" },
  cardSubtitle:    { fontSize: 11, textAlign: "right", lineHeight: 17, color: "rgba(255,255,255,0.85)" },

  hadithCard:      { borderRadius: 18, borderWidth: 1, overflow: "hidden", flexDirection: "row" },
  hadithBar:       { width: 4 },
  hadithBody:      { flex: 1, padding: 16, gap: 8, alignItems: "flex-end" },
  hadithText:      { fontSize: 15, lineHeight: 26, textAlign: "right", fontWeight: "500" },
  hadithSource:    { fontSize: 12 },
});
