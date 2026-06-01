import { SURAHS } from "@/constants/surahs";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";

interface Ayah {
  numberInSurah: number;
  text: string;
}

interface SurahData {
  ayahs: Ayah[];
  name: string;
  englishName: string;
}

async function fetchSurah(id: number): Promise<SurahData> {
  const res = await fetch(`https://api.alquran.cloud/v1/surah/${id}`);
  if (!res.ok) throw new Error("فشل تحميل السورة");
  const json = await res.json();
  return json.data;
}

export default function SurahScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { recordRead, fontSize, increaseFontSize, decreaseFontSize } = useApp();

  const surahId = parseInt(id ?? "1", 10);
  const meta = SURAHS.find((s) => s.id === surahId);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["surah", surahId],
    queryFn: () => fetchSurah(surahId),
    staleTime: 1000 * 60 * 30,
    retry: 2,
  });

  useEffect(() => {
    recordRead();
  }, []);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const showBismillah = surahId !== 1 && surahId !== 9;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { paddingTop: topPad + 8, borderBottomColor: colors.border, backgroundColor: colors.background },
        ]}
      >
        <View style={styles.headerLeft}>
          <Pressable
            onPress={() => router.back()}
            style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Feather name="chevron-right" size={24} color={colors.primary} />
          </Pressable>
        </View>

        <View style={styles.headerCenter}>
          <Text style={[styles.headerArabic, { color: colors.foreground }]}>
            {meta?.arabicName ?? ""}
          </Text>
          <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
            {meta?.transliteration} · {meta?.versesCount} آية · {meta?.revelationType}
          </Text>
        </View>

        <View style={styles.headerRight}>
          <Pressable
            onPress={increaseFontSize}
            style={({ pressed }) => [styles.fontBtn, { backgroundColor: colors.secondary, opacity: pressed ? 0.7 : 1 }]}
          >
            <Text style={[styles.fontBtnText, { color: colors.primary }]}>أ+</Text>
          </Pressable>
          <Pressable
            onPress={decreaseFontSize}
            style={({ pressed }) => [styles.fontBtn, { backgroundColor: colors.secondary, opacity: pressed ? 0.7 : 1 }]}
          >
            <Text style={[styles.fontBtnText, { color: colors.primary }]}>أ-</Text>
          </Pressable>
        </View>
      </View>

      {isLoading && (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>
            جاري تحميل السورة...
          </Text>
        </View>
      )}

      {isError && (
        <View style={styles.center}>
          <Feather name="wifi-off" size={40} color={colors.mutedForeground} />
          <Text style={[styles.errorText, { color: colors.mutedForeground }]}>
            تعذّر تحميل السورة
          </Text>
          <Pressable
            onPress={() => refetch()}
            style={[styles.retryBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.retryText, { color: colors.primaryForeground }]}>إعادة المحاولة</Text>
          </Pressable>
        </View>
      )}

      {data && !isLoading && (
        <ScrollView
          contentContainerStyle={[styles.ayahList, { paddingBottom: insets.bottom + 100 }]}
          showsVerticalScrollIndicator={false}
        >
          {surahId !== 9 && (
            <View style={[styles.bismillahCard, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Text style={[styles.bismillahText, { color: colors.primary, fontSize: fontSize + 4 }]}>
                بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ
              </Text>
            </View>
          )}

          {data.ayahs
            .filter((a) => !(surahId === 1 && a.numberInSurah === 1 && showBismillah === false) ? true : true)
            .map((ayah) => (
              <View
                key={ayah.numberInSurah}
                style={[styles.ayahRow, { borderBottomColor: colors.border }]}
              >
                <View style={[styles.ayahNumBadge, { backgroundColor: colors.secondary }]}>
                  <Text style={[styles.ayahNum, { color: colors.primary }]}>
                    {ayah.numberInSurah}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.ayahText,
                    { color: colors.foreground, fontSize: fontSize, lineHeight: fontSize * 1.9 },
                  ]}
                >
                  {ayah.text}
                </Text>
              </View>
            ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  headerLeft: {
    width: 48,
    alignItems: "flex-start",
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  headerRight: {
    flexDirection: "row",
    gap: 6,
  },
  backBtn: {
    padding: 4,
  },
  headerArabic: {
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
  },
  headerSub: {
    fontSize: 12,
    textAlign: "center",
  },
  fontBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  fontBtnText: {
    fontSize: 14,
    fontWeight: "700",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingHorizontal: 32,
  },
  loadingText: {
    fontSize: 16,
  },
  errorText: {
    fontSize: 16,
    textAlign: "center",
  },
  retryBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 20,
  },
  retryText: {
    fontSize: 16,
    fontWeight: "600",
  },
  ayahList: {
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 0,
  },
  bismillahCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
    marginBottom: 16,
  },
  bismillahText: {
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 44,
  },
  ayahRow: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    gap: 12,
    alignItems: "flex-end",
  },
  ayahNumBadge: {
    alignSelf: "flex-start",
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  ayahNum: {
    fontSize: 13,
    fontWeight: "700",
  },
  ayahText: {
    textAlign: "right",
    fontWeight: "400",
    letterSpacing: 0.5,
    writingDirection: "rtl",
  },
});
