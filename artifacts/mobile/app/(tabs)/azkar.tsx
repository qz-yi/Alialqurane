import { AZKAR_CATEGORIES } from "@/constants/azkar";
import { useColors } from "@/hooks/useColors";
import { useTranslations } from "@/hooks/useTranslations";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function AzkarScreen() {
  const colors = useColors();
  const t = useTranslations();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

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
        <View style={[styles.banner, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.primary }]}>
          <Text style={[styles.bannerAyah, { color: colors.primary }]}>
            ﴿وَلَذِكْرُ اللَّهِ أَكْبَرُ﴾
          </Text>
          <Text style={[styles.bannerRef, { color: colors.mutedForeground }]}>
            العنكبوت: ٤٥
          </Text>
        </View>

        <View style={styles.grid}>
          {AZKAR_CATEGORIES.map((cat) => (
            <Pressable
              key={cat.id}
              onPress={() => router.push(`/azkar/${cat.id}`)}
              style={({ pressed }) => [
                styles.cardWrapper,
                {
                  opacity: pressed ? 0.88 : 1,
                  transform: [{ scale: pressed ? 0.97 : 1 }],
                },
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
                  <View style={[styles.countPill, { backgroundColor: "rgba(255,255,255,0.25)" }]}>
                    <Text style={styles.countText}>{cat.items.length}</Text>
                  </View>
                </View>
                <Text style={styles.cardTitle}>{cat.title}</Text>
                <Text style={styles.cardSubtitle} numberOfLines={2}>
                  {cat.subtitle}
                </Text>
              </LinearGradient>
            </Pressable>
          ))}
        </View>

        <View
          style={[
            styles.hadithCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              shadowColor: colors.primary,
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.07,
              shadowRadius: 10,
              elevation: 3,
            },
          ]}
        >
          <LinearGradient
            colors={[colors.gradientStart, colors.gradientEnd]}
            style={styles.hadithBar}
          />
          <View style={styles.hadithBody}>
            <Text style={[styles.hadithText, { color: colors.foreground }]}>
              «مَنْ قَالَ: لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ ـ مئة مرة في اليوم»
            </Text>
            <Text style={[styles.hadithSource, { color: colors.mutedForeground }]}>
              متفق عليه
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  gradientHeader: {
    paddingHorizontal: 20,
    paddingBottom: 18,
    gap: 4,
  },
  headerTitleWhite: {
    fontSize: 26,
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "right",
  },
  headerSubWhite: {
    fontSize: 14,
    color: "rgba(255,255,255,0.75)",
    textAlign: "right",
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 16,
  },
  banner: {
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 20,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 6,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  bannerAyah: {
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
    lineHeight: 36,
  },
  bannerRef: {
    fontSize: 13,
    textAlign: "center",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  cardWrapper: {
    width: "47%",
  },
  card: {
    borderRadius: 20,
    padding: 16,
    gap: 8,
    alignItems: "flex-end",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  cardIconRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  countPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  countText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "700",
    textAlign: "right",
    color: "#FFFFFF",
  },
  cardSubtitle: {
    fontSize: 11,
    textAlign: "right",
    lineHeight: 17,
    color: "rgba(255,255,255,0.85)",
  },
  hadithCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
    flexDirection: "row",
  },
  hadithBar: {
    width: 4,
  },
  hadithBody: {
    flex: 1,
    padding: 16,
    gap: 8,
    alignItems: "flex-end",
  },
  hadithText: {
    fontSize: 15,
    lineHeight: 26,
    textAlign: "right",
    fontWeight: "500",
  },
  hadithSource: {
    fontSize: 12,
  },
});
