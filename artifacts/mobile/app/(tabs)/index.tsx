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

// ── Juz navigation data ───────────────────────────────────────────────────────
// Each entry is the exact Surah:Ayah where the Juz begins
const JUZ_STARTS: Array<{ juz: number; surah: number; ayah: number; openingAr: string }> = [
  { juz: 1,  surah: 1,  ayah: 1,   openingAr: "الحمد لله رب العالمين" },
  { juz: 2,  surah: 2,  ayah: 142, openingAr: "سيقول السفهاء" },
  { juz: 3,  surah: 2,  ayah: 253, openingAr: "تلك الرسل فضّلنا" },
  { juz: 4,  surah: 3,  ayah: 92,  openingAr: "لن تنالوا البر" },
  { juz: 5,  surah: 4,  ayah: 24,  openingAr: "والمحصنات من النساء" },
  { juz: 6,  surah: 4,  ayah: 148, openingAr: "لا يحب الله الجهر" },
  { juz: 7,  surah: 5,  ayah: 82,  openingAr: "لتجدنّ أشد الناس" },
  { juz: 8,  surah: 6,  ayah: 111, openingAr: "ولو أننا نزّلنا" },
  { juz: 9,  surah: 7,  ayah: 88,  openingAr: "قال الملأ الذين" },
  { juz: 10, surah: 8,  ayah: 41,  openingAr: "واعلموا أنما غنمتم" },
  { juz: 11, surah: 9,  ayah: 93,  openingAr: "إنما السبيل على الذين" },
  { juz: 12, surah: 11, ayah: 6,   openingAr: "وما من دابة في الأرض" },
  { juz: 13, surah: 12, ayah: 53,  openingAr: "وما أبرئ نفسي" },
  { juz: 14, surah: 15, ayah: 1,   openingAr: "الر تلك آيات الكتاب" },
  { juz: 15, surah: 17, ayah: 1,   openingAr: "سبحان الذي أسرى" },
  { juz: 16, surah: 18, ayah: 75,  openingAr: "قال ألم أقل لك" },
  { juz: 17, surah: 21, ayah: 1,   openingAr: "اقترب للناس حسابهم" },
  { juz: 18, surah: 23, ayah: 1,   openingAr: "قد أفلح المؤمنون" },
  { juz: 19, surah: 25, ayah: 21,  openingAr: "وقال الذين لا يرجون" },
  { juz: 20, surah: 27, ayah: 56,  openingAr: "وناداهم فقال" },
  { juz: 21, surah: 29, ayah: 46,  openingAr: "ولا تجادلوا أهل الكتاب" },
  { juz: 22, surah: 33, ayah: 31,  openingAr: "ومن يقنت منكن لله" },
  { juz: 23, surah: 36, ayah: 28,  openingAr: "وما أنزلنا على قومه" },
  { juz: 24, surah: 39, ayah: 32,  openingAr: "فمن أظلم ممن كذب" },
  { juz: 25, surah: 41, ayah: 47,  openingAr: "إليه يرد علم الساعة" },
  { juz: 26, surah: 46, ayah: 1,   openingAr: "حم تنزيل الكتاب" },
  { juz: 27, surah: 51, ayah: 31,  openingAr: "قال فما خطبكم" },
  { juz: 28, surah: 58, ayah: 1,   openingAr: "قد سمع الله قول" },
  { juz: 29, surah: 67, ayah: 1,   openingAr: "تبارك الذي بيده الملك" },
  { juz: 30, surah: 78, ayah: 1,   openingAr: "عم يتساءلون" },
];

export default function QuranScreen() {
  const colors  = useColors();
  const t       = useTranslations();
  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const { dailyStreak, lastReadDate, lastReadState } = useApp();
  const [search, setSearch]             = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [resumeState, setResumeState]   = useState<LastReadState | null>(null);
  const [viewMode, setViewMode]         = useState<"suwar" | "ajzaa">("suwar");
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

  const renderJuz = useCallback(
    ({ item }: { item: (typeof JUZ_STARTS)[0] }) => {
      const surah = SURAHS.find((s) => s.id === item.surah);
      return (
        <Pressable
          onPress={() => router.push(
            item.ayah > 1
              ? `/surah/${item.surah}?resumeAyah=${item.ayah}`
              : `/surah/${item.surah}`
          )}
          style={({ pressed }) => [
            styles.juzRow,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              opacity: pressed ? 0.85 : 1,
              transform: [{ scale: pressed ? 0.985 : 1 }],
            },
          ]}
        >
          <View style={[styles.juzBadge, { backgroundColor: colors.primary }]}>
            <Text style={styles.juzBadgeText}>{item.juz}</Text>
          </View>
          <View style={styles.juzInfo}>
            <Text style={[styles.juzTitle, { color: colors.foreground }]}>
              الجزء {ar(item.juz)}
            </Text>
            <Text style={[styles.juzOpening, { color: colors.mutedForeground }]} numberOfLines={1}>
              {item.openingAr}
            </Text>
            <Text style={[styles.juzSurah, { color: colors.primary }]}>
              {surah?.arabicName ?? ""} · الآية {ar(item.ayah)}
            </Text>
          </View>
          <Feather name="chevron-left" size={16} color={colors.mutedForeground} />
        </Pressable>
      );
    },
    [colors, router]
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
            <View style={[styles.resumeIconWrap, { backgroundColor: "rgba(255,255,255,0.2)" }]}>
              <Feather name="bookmark" size={20} color="#fff" />
            </View>
            <View style={styles.resumeTextWrap}>
              <Text style={styles.resumeLabel}>متابعة القراءة</Text>
              <Text style={styles.resumeSurahName} numberOfLines={1}>{resumeState.surahName}</Text>
              <Text style={styles.resumeAyah}>الآية {ar(resumeState.ayahNum)}</Text>
            </View>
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

        {/* ── Streak Reset Warning Banner ── */}
        <View style={styles.streakWarning}>
          <Feather name="alert-triangle" size={12} color="rgba(255,200,100,0.9)" />
          <Text style={styles.streakWarningText}>
            تنبيه: في حال ترك التطبيق لمدة يومين متتاليين، سيتم إعادة عداد الأيام المتواصلة إلى الصفر
          </Text>
        </View>

        {/* ── View toggle: السور / الأجزاء ── */}
        <View style={[styles.viewToggle, { backgroundColor: "rgba(255,255,255,0.15)" }]}>
          <Pressable
            onPress={() => setViewMode("suwar")}
            style={[
              styles.viewToggleBtn,
              viewMode === "suwar" && { backgroundColor: "rgba(255,255,255,0.9)" },
            ]}
          >
            <Text style={[
              styles.viewToggleTxt,
              { color: viewMode === "suwar" ? colors.primary : "rgba(255,255,255,0.85)" },
            ]}>
              السور
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setViewMode("ajzaa")}
            style={[
              styles.viewToggleBtn,
              viewMode === "ajzaa" && { backgroundColor: "rgba(255,255,255,0.9)" },
            ]}
          >
            <Text style={[
              styles.viewToggleTxt,
              { color: viewMode === "ajzaa" ? colors.primary : "rgba(255,255,255,0.85)" },
            ]}>
              الأجزاء
            </Text>
          </Pressable>
        </View>

        {viewMode === "suwar" && (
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
        )}
      </LinearGradient>

      {viewMode === "suwar" ? (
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
      ) : (
        <FlatList
          data={JUZ_STARTS}
          keyExtractor={(item) => item.juz.toString()}
          renderItem={renderJuz}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100, paddingTop: 12 }]}
          showsVerticalScrollIndicator={false}
        />
      )}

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

  // Streak warning
  streakWarning:     { flexDirection: "row", alignItems: "flex-start", gap: 6, backgroundColor: "rgba(255,200,100,0.15)", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7 },
  streakWarningText: { flex: 1, fontSize: 10, color: "rgba(255,220,130,0.95)", textAlign: "right", lineHeight: 15 },

  // View toggle (السور / الأجزاء)
  viewToggle:    { flexDirection: "row", borderRadius: 12, overflow: "hidden", padding: 3 },
  viewToggleBtn: { flex: 1, alignItems: "center", paddingVertical: 7, borderRadius: 10 },
  viewToggleTxt: { fontSize: 14, fontWeight: "700" },

  searchBox:       { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, borderWidth: 1, gap: 8 },
  searchInput:     { flex: 1, fontSize: 16, paddingVertical: 0 },
  list:            { paddingHorizontal: 16 },

  // ── Header cards ──
  headerCards:     { gap: 10, marginBottom: 10, marginTop: 12 },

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

  // Juz rows
  juzRow:          { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 13, borderRadius: 16, borderWidth: 1, gap: 12, marginBottom: 8 },
  juzBadge:        { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  juzBadgeText:    { fontSize: 15, fontWeight: "800", color: "#fff" },
  juzInfo:         { flex: 1, alignItems: "flex-end", gap: 3 },
  juzTitle:        { fontSize: 17, fontWeight: "800", textAlign: "right" },
  juzOpening:      { fontSize: 12, textAlign: "right" },
  juzSurah:        { fontSize: 11, fontWeight: "600", textAlign: "right" },

  empty:           { alignItems: "center", paddingTop: 60, gap: 12 },
  emptyText:       { fontSize: 16 },
});
