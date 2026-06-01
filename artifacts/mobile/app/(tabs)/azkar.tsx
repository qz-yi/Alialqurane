import { AZKAR_CATEGORIES } from "@/constants/azkar";
import { useColors } from "@/hooks/useColors";
import { Feather } from "@expo/vector-icons";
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
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { paddingTop: topPad + 12, borderBottomColor: colors.border, backgroundColor: colors.background },
        ]}
      >
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>
          الأذكار والأدعية
        </Text>
        <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
          حصن المسلم اليومي
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.banner, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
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
                styles.card,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  opacity: pressed ? 0.85 : 1,
                  transform: [{ scale: pressed ? 0.97 : 1 }],
                },
              ]}
            >
              <View style={[styles.iconWrap, { backgroundColor: cat.color + "20" }]}>
                <Feather name={cat.icon as any} size={28} color={cat.color} />
              </View>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>{cat.title}</Text>
              <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]} numberOfLines={2}>
                {cat.subtitle}
              </Text>
              <View style={[styles.countPill, { backgroundColor: colors.secondary }]}>
                <Text style={[styles.countText, { color: colors.primary }]}>
                  {cat.items.length} ذِكر
                </Text>
              </View>
            </Pressable>
          ))}
        </View>

        <View style={[styles.hadithCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.hadithBar, { backgroundColor: colors.primary }]} />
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
  header: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    gap: 4,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: "700",
    textAlign: "right",
  },
  headerSubtitle: {
    fontSize: 14,
    textAlign: "right",
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 16,
  },
  banner: {
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 20,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 6,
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
  card: {
    width: "47%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 8,
    alignItems: "flex-end",
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "700",
    textAlign: "right",
  },
  cardSubtitle: {
    fontSize: 12,
    textAlign: "right",
    lineHeight: 18,
  },
  countPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  countText: {
    fontSize: 12,
    fontWeight: "600",
  },
  hadithCard: {
    borderRadius: 16,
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
