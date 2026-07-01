import { SURAHS } from "@/constants/surahs";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { useTranslations } from "@/hooks/useTranslations";
import { formatHijri, gregorianToHijri } from "@/utils/hijri";
import HijriCalendarModal from "@/components/HijriCalendarModal";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useCallback, useRef, useState } from "react";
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

const todayHijri = gregorianToHijri(new Date());

export default function QuranScreen() {
  const colors = useColors();
  const t = useTranslations();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { dailyStreak, lastReadDate } = useApp();
  const [search, setSearch] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const today = new Date().toISOString().split("T")[0];
  const readToday = lastReadDate === today;
  const topPad = Platform.OS === "web" ? 67 : insets.top;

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
          <Text style={[styles.translitName, { color: colors.mutedForeground }]}>
            {item.transliteration}
          </Text>
        </View>

        <View style={styles.surahMeta}>
          <View
            style={[
              styles.typeBadge,
              {
                backgroundColor:
                  item.revelationType === "مكية"
                    ? colors.secondary
                    : colors.accent,
              },
            ]}
          >
            <Text
              style={[
                styles.typeText,
                {
                  color:
                    item.revelationType === "مكية"
                      ? colors.primary
                      : colors.accentForeground,
                },
              ]}
            >
              {item.revelationType}
            </Text>
          </View>
          <Text style={[styles.verseCount, { color: colors.mutedForeground }]}>
            {item.versesCount} {t.verses}
          </Text>
        </View>

        <Feather name="chevron-left" size={16} color={colors.mutedForeground} />
      </Pressable>
    ),
    [colors, router, t]
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={[colors.gradientStart, colors.gradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.gradientHeader, { paddingTop: topPad + 12 }]}
      >
        <View style={styles.headerTop}>
          <Text style={styles.headerTitleWhite}>{t.quranTitle}</Text>
          <Pressable
            onPress={() => inputRef.current?.focus()}
            style={[styles.streakPill, { backgroundColor: "rgba(255,255,255,0.2)" }]}
          >
            <Feather
              name="zap"
              size={14}
              color={readToday ? colors.streakGold : "rgba(255,255,255,0.7)"}
            />
            <Text style={[styles.streakText, { color: readToday ? colors.streakGold : "rgba(255,255,255,0.9)" }]}>
              {dailyStreak} {t.days}
            </Text>
            {readToday && (
              <View style={[styles.dot, { backgroundColor: colors.streakGold }]} />
            )}
          </Pressable>
        </View>

        {/* Interactive Hijri date — tap to open monthly calendar */}
        <Pressable
          onPress={() => setCalendarOpen(true)}
          style={({ pressed }) => [
            styles.hijriRow,
            { opacity: pressed ? 0.75 : 1 },
          ]}
        >
          <Feather name="moon" size={12} color="rgba(255,255,255,0.7)" />
          <Text style={styles.hijriText}>{formatHijri(todayHijri)}</Text>
          <Feather name="chevron-down" size={12} color="rgba(255,255,255,0.6)" />
        </Pressable>

        {dailyStreak > 0 && (
          <View style={styles.progressBarBg}>
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: colors.streakGold,
                  width: `${Math.min(dailyStreak * 10, 100)}%`,
                },
              ]}
            />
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
        ListHeaderComponent={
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
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="book-open" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              {t.noResults}
            </Text>
          </View>
        }
      />

      {/* Hijri Calendar Modal */}
      <HijriCalendarModal
        visible={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        today={todayHijri}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  gradientHeader: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 10,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitleWhite: {
    fontSize: 26,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  streakPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  streakText: {
    fontSize: 13,
    fontWeight: "700",
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  hijriRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    alignSelf: "center",
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  hijriText: {
    fontSize: 13,
    fontWeight: "600",
    color: "rgba(255,255,255,0.92)",
    textAlign: "center",
  },
  progressBarBg: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.3)",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 0,
  },
  list: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  surahRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
    marginBottom: 8,
  },
  numberBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  numberText: {
    fontSize: 15,
    fontWeight: "700",
  },
  surahInfo: {
    flex: 1,
    alignItems: "flex-end",
    gap: 2,
  },
  arabicName: {
    fontSize: 19,
    fontWeight: "700",
    textAlign: "right",
  },
  translitName: {
    fontSize: 12,
    textAlign: "right",
  },
  surahMeta: {
    alignItems: "flex-end",
    gap: 4,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  typeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  verseCount: {
    fontSize: 11,
    textAlign: "right",
  },
  empty: {
    alignItems: "center",
    paddingTop: 60,
    gap: 12,
  },
  emptyText: {
    fontSize: 16,
  },
  khatmaCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  khatmaIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  khatmaInfo: {
    flex: 1,
    alignItems: "flex-end",
    gap: 2,
  },
  khatmaTitle: {
    fontSize: 15,
    fontWeight: "700",
    textAlign: "right",
  },
  khatmaSub: {
    fontSize: 12,
    textAlign: "right",
  },
});
