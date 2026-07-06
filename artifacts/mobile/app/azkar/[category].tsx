import { AZKAR_CATEGORIES, type AzkarItem } from "@/constants/azkar";
import { useColors } from "@/hooks/useColors";
import { Feather } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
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

// ── Storage keys ─────────────────────────────────────────────────────────────
const DAY_COUNTER_KEY = (id: string) => `@azkar_day_counter_${id}`;
const DAILY_DONE_KEY  = (id: string) => `azkar_done_${new Date().toISOString().split("T")[0]}_${id}`;

interface AzkarItemState extends AzkarItem {
  remaining: number;
  completed: boolean;
}

function AzkarCard({
  item,
  onDecrement,
}: {
  item: AzkarItemState;
  onDecrement: (id: number) => void;
}) {
  const colors = useColors();
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const glowAnim  = useRef(new Animated.Value(0)).current;

  const handlePress = async () => {
    if (item.completed) return;
    if (Platform.OS !== "web") {
      await Haptics.impactAsync(
        item.remaining === 1 ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light
      );
    }
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 0.96, duration: 80, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1,    duration: 80, useNativeDriver: true }),
    ]).start();
    if (item.remaining === 1) {
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 300, useNativeDriver: false }),
        Animated.timing(glowAnim, { toValue: 0, duration: 600, useNativeDriver: false }),
      ]).start();
    }
    onDecrement(item.id);
  };

  const progress = (item.count - item.remaining) / item.count;
  const bgColor  = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.card, colors.accent],
  });

  return (
    <Pressable onPress={handlePress} disabled={item.completed}>
      <Animated.View style={[styles.azkarCard, { borderColor: item.completed ? colors.primary + "60" : colors.border, backgroundColor: bgColor }]}>
        <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
          {item.completed && (
            <View style={[styles.completedBanner, { backgroundColor: colors.primary }]}>
              <Feather name="check" size={14} color={colors.primaryForeground} />
              <Text style={[styles.completedText, { color: colors.primaryForeground }]}>تمّ</Text>
            </View>
          )}
          <Text style={[styles.azkarText, { color: item.completed ? colors.mutedForeground : colors.foreground }]}>
            {item.text}
          </Text>
          <View style={styles.azkarMeta}>
            <View style={[styles.sourceTag, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.sourceText, { color: colors.mutedForeground }]}>{item.source}</Text>
            </View>
            <View style={styles.counterArea}>
              <View style={[styles.progressRing, { borderColor: colors.border }]}>
                <View style={[styles.progressFill, { backgroundColor: colors.primary, height: `${progress * 100}%` }]} />
              </View>
              <Text style={[styles.counterText, { color: item.completed ? colors.mutedForeground : colors.primary }]}>
                {item.remaining}/{item.count}
              </Text>
            </View>
          </View>
          {item.benefit.length > 0 && (
            <View style={[styles.benefitRow, { borderTopColor: colors.border }]}>
              <Feather name="star" size={12} color={colors.primary} />
              <Text style={[styles.benefitText, { color: colors.mutedForeground }]}>{item.benefit}</Text>
            </View>
          )}
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

export default function AzkarDetailScreen() {
  const { category } = useLocalSearchParams<{ category: string }>();
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const cat = AZKAR_CATEGORIES.find((c) => c.id === category);

  const [items, setItems] = useState<AzkarItemState[]>(
    () => cat?.items.map((item) => ({ ...item, remaining: item.count, completed: false })) ?? []
  );

  // ── Day counter state ─────────────────────────────────────────────────────
  const [dayCount,   setDayCount]   = useState(0);
  const [dayLoaded,  setDayLoaded]  = useState(false);
  const [justSaved,  setJustSaved]  = useState(false);

  useEffect(() => {
    if (!category) return;
    AsyncStorage.getItem(DAY_COUNTER_KEY(category)).then((v) => {
      setDayCount(v ? parseInt(v, 10) : 0);
      setDayLoaded(true);
    });
  }, [category]);

  const completedCount = items.filter((i) => i.completed).length;
  const allDone        = completedCount === items.length && items.length > 0;

  // ── Daily tracking: save to AsyncStorage when all items done ──────────────
  useEffect(() => {
    if (!allDone || !category) return;
    AsyncStorage.setItem(DAILY_DONE_KEY(category), "true");
  }, [allDone, category]);

  // ── Completion streak: tap "إتمام القراءة" to increment counter ────────────
  const handleComplete = async () => {
    if (!category || justSaved) return;
    if (Platform.OS !== "web") {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    const next = dayCount + 1;
    setDayCount(next);
    setJustSaved(true);
    await AsyncStorage.setItem(DAY_COUNTER_KEY(category), next.toString());
  };

  const handleReset = () => {
    setItems(cat?.items.map((item) => ({ ...item, remaining: item.count, completed: false })) ?? []);
    setJustSaved(false);
  };

  const handleDecrement = (id: number) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const newRemaining = item.remaining - 1;
        return { ...item, remaining: newRemaining, completed: newRemaining === 0 };
      })
    );
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  if (!cat) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Pressable onPress={() => router.back()} style={styles.backOnly}>
          <Feather name="chevron-right" size={24} color={colors.primary} />
        </Pressable>
        <View style={styles.center}>
          <Text style={[styles.notFound, { color: colors.mutedForeground }]}>التصنيف غير موجود</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* ── Header ── */}
      <View style={[styles.header, { paddingTop: topPad + 8, borderBottomColor: colors.border, backgroundColor: colors.background }]}>
        <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.6 : 1 }]}>
          <Feather name="chevron-right" size={24} color={colors.primary} />
        </Pressable>

        <View style={styles.headerCenter}>
          <View style={[styles.catIcon, { backgroundColor: cat.color + "20" }]}>
            <Feather name={cat.icon as any} size={18} color={cat.color} />
          </View>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>{cat.title}</Text>
        </View>

        {/* Day counter badge in header */}
        {dayLoaded && (
          <View style={[styles.dayBadge, { backgroundColor: cat.color + "20", borderColor: cat.color + "50" }]}>
            <Feather name="award" size={12} color={cat.color} />
            <Text style={[styles.dayBadgeText, { color: cat.color }]}>يوم {dayCount}</Text>
          </View>
        )}

        <Pressable
          onPress={handleReset}
          style={({ pressed }) => [styles.resetBtn, { backgroundColor: colors.secondary, opacity: pressed ? 0.7 : 1 }]}
        >
          <Feather name="refresh-ccw" size={16} color={colors.primary} />
        </Pressable>
      </View>

      {/* ── Progress bar ── */}
      <View style={[styles.progressHeader, { backgroundColor: colors.secondary, borderBottomColor: colors.border }]}>
        <View style={[styles.progressBarBg, { backgroundColor: colors.border }]}>
          <View style={[styles.progressBarFill, { backgroundColor: cat.color, width: `${(completedCount / items.length) * 100}%` }]} />
        </View>
        <Text style={[styles.progressLabel, { color: colors.mutedForeground }]}>
          {completedCount} / {items.length} ذِكر
        </Text>
      </View>

      {/* ── Completion banner + day counter button ── */}
      {allDone && (
        <View style={[styles.doneSection, { backgroundColor: colors.accent, borderBottomColor: colors.border }]}>
          <View style={styles.doneBannerRow}>
            <Feather name="check-circle" size={20} color={colors.primary} />
            <Text style={[styles.doneText, { color: colors.primary }]}>
              بارك الله فيك! أتممت جميع الأذكار
            </Text>
          </View>

          {!justSaved ? (
            <Pressable
              onPress={handleComplete}
              style={({ pressed }) => [
                styles.completeBtn,
                { backgroundColor: cat.color, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Feather name="award" size={18} color="#fff" />
              <Text style={styles.completeBtnText}>إتمام القراءة — اليوم {dayCount + 1}</Text>
            </Pressable>
          ) : (
            <View style={[styles.savedBanner, { backgroundColor: cat.color + "20", borderColor: cat.color + "40" }]}>
              <Feather name="star" size={16} color={cat.color} />
              <Text style={[styles.savedText, { color: cat.color }]}>
                رُسِّل اليوم {dayCount} — أحسنت!
              </Text>
            </View>
          )}
        </View>
      )}

      <ScrollView
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {items.map((item) => (
          <AzkarCard key={item.id} item={item} onDecrement={handleDecrement} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container:        { flex: 1 },
  header:           { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, gap: 8 },
  backBtn:          { padding: 4 },
  backOnly:         { padding: 16 },
  headerCenter:     { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  catIcon:          { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  headerTitle:      { fontSize: 18, fontWeight: "700", textAlign: "center" },
  dayBadge:         { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 14, borderWidth: 1 },
  dayBadgeText:     { fontSize: 12, fontWeight: "800" },
  resetBtn:         { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  progressHeader:   { paddingHorizontal: 16, paddingVertical: 10, gap: 6, borderBottomWidth: 1 },
  progressBarBg:    { height: 6, borderRadius: 3, overflow: "hidden" },
  progressBarFill:  { height: "100%", borderRadius: 3 },
  progressLabel:    { fontSize: 12, textAlign: "right" },
  doneSection:      { paddingHorizontal: 16, paddingVertical: 12, gap: 10, borderBottomWidth: 1 },
  doneBannerRow:    { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  doneText:         { fontSize: 15, fontWeight: "600", textAlign: "center" },
  completeBtn:      { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 13, paddingHorizontal: 20, borderRadius: 16, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 6, elevation: 4 },
  completeBtnText:  { fontSize: 16, fontWeight: "800", color: "#fff" },
  savedBanner:      { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
  savedText:        { fontSize: 14, fontWeight: "700" },
  list:             { paddingHorizontal: 16, paddingTop: 16, gap: 12 },
  azkarCard:        { borderRadius: 18, borderWidth: 1, padding: 16, gap: 12, marginBottom: 12, overflow: "hidden" },
  completedBanner:  { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, marginBottom: 8 },
  completedText:    { fontSize: 12, fontWeight: "700" },
  azkarText:        { fontSize: 20, lineHeight: 38, textAlign: "right", fontWeight: "500", writingDirection: "rtl" },
  azkarMeta:        { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 },
  sourceTag:        { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  sourceText:       { fontSize: 11, fontWeight: "500" },
  counterArea:      { flexDirection: "row", alignItems: "center", gap: 8 },
  progressRing:     { width: 24, height: 24, borderRadius: 12, borderWidth: 2, overflow: "hidden", justifyContent: "flex-end" },
  progressFill:     { width: "100%" },
  counterText:      { fontSize: 18, fontWeight: "800", minWidth: 48, textAlign: "center" },
  benefitRow:       { flexDirection: "row", alignItems: "flex-start", borderTopWidth: 1, paddingTop: 10, gap: 6, marginTop: 4 },
  benefitText:      { flex: 1, fontSize: 12, lineHeight: 18, textAlign: "right", writingDirection: "rtl" },
  center:           { flex: 1, alignItems: "center", justifyContent: "center" },
  notFound:         { fontSize: 16 },
});
