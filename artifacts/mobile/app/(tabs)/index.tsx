import { SURAHS } from "@/constants/surahs";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { Feather } from "@expo/vector-icons";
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

export default function QuranScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { dailyStreak, lastReadDate } = useApp();
  const [search, setSearch] = useState("");
  const inputRef = useRef<TextInput>(null);

  const today = new Date().toISOString().split("T")[0];
  const readToday = lastReadDate === today;

  const filtered = search.trim()
    ? SURAHS.filter(
        (s) =>
          s.arabicName.includes(search) ||
          s.transliteration.toLowerCase().includes(search.toLowerCase()) ||
          s.id.toString() === search.trim()
      )
    : SURAHS;

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const renderSurah = useCallback(
    ({ item }: { item: (typeof SURAHS)[0] }) => (
      <Pressable
        onPress={() => router.push(`/surah/${item.id}`)}
        style={({ pressed }) => [
          styles.surahRow,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            opacity: pressed ? 0.8 : 1,
            transform: [{ scale: pressed ? 0.985 : 1 }],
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
                    ? colors.accent
                    : colors.secondary,
              },
            ]}
          >
            <Text style={[styles.typeText, { color: colors.accentForeground }]}>
              {item.revelationType}
            </Text>
          </View>
          <Text style={[styles.verseCount, { color: colors.mutedForeground }]}>
            {item.versesCount} آية
          </Text>
        </View>

        <Feather name="chevron-left" size={16} color={colors.mutedForeground} />
      </Pressable>
    ),
    [colors, router]
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <View style={styles.headerTop}>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>القرآن الكريم</Text>
          <View style={[styles.streakPill, { backgroundColor: colors.secondary }]}>
            <Feather name="zap" size={14} color={colors.primary} />
            <Text style={[styles.streakText, { color: colors.primary }]}>
              {dailyStreak} يوم
            </Text>
            {readToday && (
              <View style={[styles.dot, { backgroundColor: colors.primary }]} />
            )}
          </View>
        </View>

        {dailyStreak > 0 && (
          <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
            <View
              style={[
                styles.progressFill,
                { backgroundColor: colors.primary, width: `${Math.min(dailyStreak * 10, 100)}%` },
              ]}
            />
          </View>
        )}

        <View style={[styles.searchBox, { backgroundColor: colors.muted, borderColor: colors.border }]}>
          <Feather name="search" size={16} color={colors.mutedForeground} />
          <TextInput
            ref={inputRef}
            value={search}
            onChangeText={setSearch}
            placeholder="ابحث عن سورة..."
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
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderSurah}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!!filtered.length}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="book-open" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              لا توجد نتائج
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: "700",
  },
  streakPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 4,
  },
  streakText: {
    fontSize: 13,
    fontWeight: "600",
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  progressBar: {
    height: 4,
    borderRadius: 2,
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
    borderRadius: 12,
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
    gap: 8,
  },
  surahRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
    marginBottom: 8,
  },
  numberBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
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
    paddingVertical: 2,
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
});
