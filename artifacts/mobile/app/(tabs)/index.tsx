import { SURAHS } from "@/constants/surahs";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { useTranslations } from "@/hooks/useTranslations";
import { formatHijri, gregorianToHijri } from "@/utils/hijri";
import HijriCalendarModal from "@/components/HijriCalendarModal";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { LastReadState } from "@/context/AppContext";

const AR = "٠١٢٣٤٥٦٧٨٩";
const ar = (n: number) => n.toString().replace(/[0-9]/g, (d) => AR[+d]);

const todayHijri = gregorianToHijri(new Date());

export default function QuranScreen() {
  const colors  = useColors();
  const t       = useTranslations();
  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const { dailyStreak, lastReadDate, lastReadState } = useApp();
  const [search, setSearch]           = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [resumeState, setResumeState] = useState<LastReadState | null>(null);
  const inputRef = useRef<TextInput>(null);

  const today    = new Date().toISOString().split("T")[0];
  const readToday = lastReadDate === today;
  const topPad   = Platform.OS === "web" ? 67 : insets.top;

  // Sync lastReadState from context (also re-read on focus so it's fresh)
  useEffect(() => {
    if (lastReadState) { setResumeState(lastReadState); return; }
    AsyncStorage.getItem("@last_read_state").then((v) => {
      if (v) { try { setResumeState(JSON.parse(v)); } catch {} }
    });
  }, [lastReadState]);

  const handleResume = useCallback(() => {
    if (!resumeState) return;
    router.push(`/surah/${resumeState.surahId}?resumeAyah=${resumeState.ayahNum}`);
  }, [resumeState, router]);

  const filtered = search.trim()
    ? SURAHS.filter(
        (s) =>
          s.arabicName.includes(search) ||
          s.transliteration.toLowerCase().includes(search.toLowerCase()) ||
          s.id.toString() === search.trim()
      )
    : SURAHS;

  const renderSurah = useCallback(
    ({ item }: { item: (typeof SURAHS)[0] }) => (
      <Pressable
        onPress={() => router.push(`/surah/${item.id}`)}
        style={({ pressed }) => [
          styles.surahRow,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            opacity: pressed ? 0.85 : 1,
            transform: [{ scale: pressed ? 0.985 : 1 }],
            shadowColor: colors.primary,
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.06,
            shadowRadius: 8,
            elevation: 2,
          },
        ]}
      >
        <View style={[styles.numberBadge, { backgroundColor: colors.secondary }]}>
          <Text style={[styles.numberText, { color: colors.primary }]}>{item.id}</Text>
        </View>
        <View style={styles.surahInfo}>
          <Text style={[styles.arabicName, { color: colors.foreground }]}>{item.arabicName}</Text>
          <Text style={[styles.translitName, { color: colors.mutedForeground }]}>{item.transliteration}</Text>
        </View>
        <View style={styles.surahMeta}>
          <View style={[styles.typeBadge, { backgroundColor: item.revelationType === "مكية" ? colors.secondary : colors.accent }]}>
            <Text style={[styles.typeText, { color: item.revelationType === "مكية" ? colors.primary : colors.accentForeground }]}>
              {item.revelationType}
            </Text>
          </View>
          <Text style={[styles.verseCount, { color: colors.mutedForeground }]}>{item.versesCount} {t.verses}</Text>
        </View>
        <Feather name="chevron-left" size={16} color={colors.mutedForeground} />
      </Pressable>
    ),
    [colors, router, t]
  );

  // ── List header: Resume Reading + Khatma cards ────────────────────────────
  const ListHeader = (
    <View style={styles.headerCards}>
      {/* Resume Reading Card — only visible when a saved position exists */}
      {resumeState && (
        <Pressable
          onPress={handleResume}
          style={({ pressed }) => [
            styles.resumeCard,
            {
              borderColor: colors.primary + "60",
              opacity: pressed ? 0.88 : 1,
              transform: [{ scale: pressed ? 0.98 : 1 }],
            },
          ]}
        >
          <LinearGradient
            colors={[colors.gradientStart + "EE", colors.gradientEnd + "CC"]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={styles.resumeGradient}
          >
            {/* Left: icon */}
            <View style={[styles.resumeIconWrap, { backgroundColor: "rgba(255,255,255,0.2)" }]}>
              <Feather name="bookmark" size={20} color="#fff" />
            </View>

            {/* Center: text */}
            <View style={styles.resumeTextWrap}>
              <Text style={styles.resumeLabel}>متابعة القراءة</Text>
              <Text style={styles.resumeSurahName} numberOfLines={1}>{resumeState.surahName}</Text>
              <Text style={styles.resumeAyah}>الآية {ar(resumeState.ayahNum)}</Text>
            </View>

            {/* Right: chevron */}
            <Feather name="chevron-left" size={20} color="rgba(255,255,255,0.8)" />
          </LinearGradient>
        </Pressable>
      )}

      {/* Khatma Card */}
      <Pressable
        onPress={() => router.push("/khatma")}
        style={({ pressed }) => [
          styles.khatmaCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            opacity: pressed ? 0.88 : 1,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          },
        ]}
      >
        <View style={[styles.khatmaIcon, { backgroundColor: colors.primary + "18" }]}>
          <Feather name="book" size={18} color={colors.primary} />
        </View>
        <View style={styles.khatmaInfo}>
          <Text style={[styles.khatmaTitle, { color: colors.foreground }]}>ختمة القرآن الكريم</Text>
          <Text style={[styles.khatmaSub, { color: colors.mutedForeground }]}>تتبّع قراءتك وأتمّ ختمتك</Text>
        </View>
        <Feather name="chevron-left" size={16} color={colors.mutedForeground} />
      </Pressable>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={[colors.gradientStart, colors.gradientEnd]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[styles.gradientHeader, { paddingTop: topPad + 12 }]}
      >
        <View style={styles.headerTop}>
          <Text style={styles.headerTitleWhite}>{t.quranTitle}</Text>
          <Pressable
            onPress={() => inputRef.current?.focus()}
            style={[styles.streakPill, { backgroundColor: "rgba(255,255,255,0.2)" }]}
          >
            <Feather name="zap" size={14} color={readToday ? colors.streakGold : "rgba(255,255,255,0.7)"} />
            <Text style={[styles.streakText, { color: readToday ? colors.streakGold : "rgba(255,255,255,0.9)" }]}>
              {dailyStreak} {t.days}
            </Text>
            {readToday && <View style={[styles.dot, { backgroundColor: colors.streakGold }]} />}
          </Pressable>
        </View>

        <Pressable
          onPress={() => setCalendarOpen(true)}
          style={({ pressed }) => [styles.hijriRow, { opacity: pressed ? 0.75 : 1 }]}
        >
          <Feather name="moon" size={12} color="rgba(255,255,255,0.7)" />
          <Text style={styles.hijriText}>{formatHijri(todayHijri)}</Text>
          <Feather name="chevron-down" size={12} color="rgba(255,255,255,0.6)" />
        </Pressable>

        {dailyStreak > 0 && (
          <View style={styles.progressBarBg}>
            <View style={[styles.progressFill, { backgroundColor: colors.streakGold, width: `${Math.min(dailyStreak * 10, 100)}%` }]} />
          </View>
        )}

        <View style={[styles.searchBox, { backgroundColor: "rgba(255,255,255,0.95)", borderColor: "transparent" }]}>
          <Feather name="search" size={16} color={colors.mutedForeground} />
          <TextInput
            ref={inputRef}
            value={search}
            onChangeText={setSearch}
            placeholder={t.search}
            placeholderTextColor={colors.mutedForeground}
            style={[styles.searchInput, { color: colors.foreground }]}
            textAlign="right"
            returnKeyType="search"
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch("")}>
              <Feather name="x" size={16} color={colors.mutedForeground} />
            </Pressable>
          )}
        </View>
      </LinearGradient>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderSurah}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={ListHeader}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="book-open" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>{t.noResults}</Text>
          </View>
        }
      />

      <HijriCalendarModal visible={calendarOpen} onClose={() => setCalendarOpen(false)} today={todayHijri} />
    </View>
  );
}

const styles = StyleSheet.create({
  container:       { flex: 1 },
  gradientHeader:  { paddingHorizontal: 20, paddingBottom: 16, gap: 10 },
  headerTop:       { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerTitleWhite: { fontSize: 26, fontWeight: "700", color: "#FFFFFF" },
  streakPill:      { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, gap: 4 },
  streakText:      { fontSize: 13, fontWeight: "700" },
  dot:             { width: 6, height: 6, borderRadius: 3 },
  hijriRow:        { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, alignSelf: "center", paddingHorizontal: 14, paddingVertical: 5, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.12)" },
  hijriText:       { fontSize: 13, fontWeight: "600", color: "rgba(255,255,255,0.92)", textAlign: "center" },
  progressBarBg:   { height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.3)", overflow: "hidden" },
  progressFill:    { height: "100%", borderRadius: 2 },
  searchBox:       { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, borderWidth: 1, gap: 8 },
  searchInput:     { flex: 1, fontSize: 16, paddingVertical: 0 },
  list:            { paddingHorizontal: 16, paddingTop: 12 },

  // ── Header cards ──
  headerCards:     { gap: 10, marginBottom: 10 },

  // Resume Reading Card
  resumeCard:      { borderRadius: 18, overflow: "hidden", borderWidth: 1, shadowColor: "#000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.15, shadowRadius: 10, elevation: 5 },
  resumeGradient:  { flexDirection: "row", alignItems: "center", paddingVertical: 16, paddingHorizontal: 16, gap: 14 },
  resumeIconWrap:  { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  resumeTextWrap:  { flex: 1, alignItems: "flex-end", gap: 2 },
  resumeLabel:     { fontSize: 11, fontWeight: "600", color: "rgba(255,255,255,0.75)", textAlign: "right" },
  resumeSurahName: { fontSize: 20, fontWeight: "800", color: "#fff", textAlign: "right" },
  resumeAyah:      { fontSize: 13, fontWeight: "500", color: "rgba(255,255,255,0.85)", textAlign: "right" },

  // Khatma Card
  khatmaCard:      { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 16, borderWidth: 1, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 },
  khatmaIcon:      { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  khatmaInfo:      { flex: 1, alignItems: "flex-end", gap: 2 },
  khatmaTitle:     { fontSize: 15, fontWeight: "700", textAlign: "right" },
  khatmaSub:       { fontSize: 12, textAlign: "right" },

  // Surah rows
  surahRow:        { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 13, borderRadius: 16, borderWidth: 1, gap: 12, marginBottom: 8 },
  numberBadge:     { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  numberText:      { fontSize: 15, fontWeight: "700" },
  surahInfo:       { flex: 1, alignItems: "flex-end", gap: 2 },
  arabicName:      { fontSize: 19, fontWeight: "700", textAlign: "right" },
  translitName:    { fontSize: 12, textAlign: "right" },
  surahMeta:       { alignItems: "flex-end", gap: 4 },
  typeBadge:       { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  typeText:        { fontSize: 11, fontWeight: "600" },
  verseCount:      { fontSize: 11, textAlign: "right" },
  empty:           { alignItems: "center", paddingTop: 60, gap: 12 },
  emptyText:       { fontSize: 16 },
});
