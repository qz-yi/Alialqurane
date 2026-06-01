import { SURAHS } from "@/constants/surahs";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { useTranslations } from "@/hooks/useTranslations";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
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
}

async function fetchSurah(id: number): Promise<SurahData> {
  const res = await fetch(`https://api.alquran.cloud/v1/surah/${id}`);
  if (!res.ok) throw new Error("network error");
  const json = await res.json();
  return json.data;
}

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
function toArabicIndic(n: number): string {
  return n.toString().replace(/[0-9]/g, (d) => ARABIC_DIGITS[parseInt(d)]);
}

export default function SurahScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const t = useTranslations();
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
  const showBismillah = surahId !== 9;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={[colors.gradientStart, colors.gradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.gradientHeader, { paddingTop: topPad + 8 }]}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Pressable
              onPress={() => router.back()}
              style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Feather name="chevron-right" size={24} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={styles.headerCenter}>
            <Text style={styles.headerArabicWhite}>{meta?.arabicName ?? ""}</Text>
            <Text style={styles.headerSubWhite}>
              {meta?.transliteration} · {meta?.versesCount} {t.verses} · {meta?.revelationType}
            </Text>
          </View>

          <View style={styles.headerRight}>
            <Pressable
              onPress={increaseFontSize}
              style={({ pressed }) => [
                styles.fontBtn,
                { backgroundColor: "rgba(255,255,255,0.2)", opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text style={styles.fontBtnText}>{t.fontBigger}</Text>
            </Pressable>
            <Pressable
              onPress={decreaseFontSize}
              style={({ pressed }) => [
                styles.fontBtn,
                { backgroundColor: "rgba(255,255,255,0.2)", opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text style={styles.fontBtnText}>{t.fontSmaller}</Text>
            </Pressable>
          </View>
        </View>
      </LinearGradient>

      {isLoading && (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>
            {t.loading}
          </Text>
        </View>
      )}

      {isError && (
        <View style={styles.center}>
          <Feather name="wifi-off" size={40} color={colors.mutedForeground} />
          <Text style={[styles.errorText, { color: colors.mutedForeground }]}>{t.errorLoad}</Text>
          <Pressable
            onPress={() => refetch()}
            style={[styles.retryBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.retryText, { color: colors.primaryForeground }]}>{t.retry}</Text>
          </Pressable>
        </View>
      )}

      {data && !isLoading && (
        <ScrollView
          contentContainerStyle={[styles.ayahContainer, { paddingBottom: insets.bottom + 100 }]}
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="automatic"
        >
          {showBismillah && (
            <View style={[styles.bismillahCard, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Text style={[styles.bismillahText, { color: colors.primary, fontSize: fontSize + 2 }]}>
                بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ
              </Text>
            </View>
          )}

          <View
            style={[
              styles.paragraphCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                shadowColor: colors.primary,
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.06,
                shadowRadius: 12,
                elevation: 3,
              },
            ]}
          >
            <Text
              style={[
                styles.quranParagraph,
                {
                  fontSize,
                  lineHeight: fontSize * 2.1,
                  color: colors.foreground,
                  textAlign: "justify",
                },
              ]}
              writingDirection="rtl"
            >
              {data.ayahs.map((ayah) => (
                <React.Fragment key={ayah.numberInSurah}>
                  <Text style={{ color: colors.foreground }}>{ayah.text}</Text>
                  <Text style={{ color: colors.primary, fontSize: fontSize - 4, fontWeight: "700" }}>
                    {" "}﴿{toArabicIndic(ayah.numberInSurah)}﴾{" "}
                  </Text>
                </React.Fragment>
              ))}
            </Text>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  gradientHeader: {
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerLeft: { width: 40 },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    gap: 3,
  },
  headerRight: {
    flexDirection: "row",
    gap: 6,
  },
  backBtn: { padding: 4 },
  headerArabicWhite: {
    fontSize: 22,
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "center",
  },
  headerSubWhite: {
    fontSize: 12,
    color: "rgba(255,255,255,0.75)",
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
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingHorizontal: 32,
  },
  loadingText: { fontSize: 16 },
  errorText: { fontSize: 16, textAlign: "center" },
  retryBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 20,
  },
  retryText: {
    fontSize: 16,
    fontWeight: "600",
  },
  ayahContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
  },
  bismillahCard: {
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  bismillahText: {
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 44,
  },
  paragraphCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
  },
  quranParagraph: {
    fontWeight: "400",
    writingDirection: "rtl",
    letterSpacing: 0.3,
  },
});
