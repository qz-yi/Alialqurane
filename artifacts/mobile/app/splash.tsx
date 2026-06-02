import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useRef } from "react";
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

export default function SplashScreen() {
  const router = useRouter();
  const { setHasSeenSplash } = useApp();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handleProceed = async () => {
    if (Platform.OS !== "web") {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 700,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1.04,
        duration: 700,
        useNativeDriver: true,
      }),
    ]).start(async () => {
      await setHasSeenSplash(true);
      router.replace("/(tabs)");
    });
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          backgroundColor: colors.background,
          opacity: fadeAnim,
          transform: [{ scale: scaleAnim }],
        },
      ]}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: topPad + 32, paddingBottom: bottomPad + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topSection}>
          <View style={[styles.photoFrame, { borderColor: colors.primary }]}>
            <Image
              source={require("@/assets/images/mohammed.jpg")}
              style={styles.photo}
              contentFit="cover"
              transition={400}
              placeholder={{ color: colors.secondary }}
            />
          </View>

          <Text style={[styles.bismillah, { color: colors.primary }]}>
            بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ
          </Text>
        </View>

        <View
          style={[
            styles.cardContainer,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              shadowColor: colors.primary,
            },
          ]}
        >
          <View style={[styles.greenBar, { backgroundColor: colors.primary }]} />

          <View style={styles.dedicationBody}>
            <Text style={[styles.dedicationLine, { color: colors.mutedForeground }]}>
              ثواب هذا المشروع يُهدى إلى
            </Text>
            <Text style={[styles.dedicationLine, { color: colors.mutedForeground }]}>
              المرحوم
            </Text>
            <Text style={[styles.dedicationName, { color: colors.primary }]}>
              محمد مسلم عبدعلي
            </Text>
            <Text style={[styles.dedicationLine, { color: colors.mutedForeground }]}>
              صدقةً جاريةً إلى يوم القيامة
            </Text>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <Text style={[styles.prayer, { color: colors.foreground }]}>
              يرحم الله أمواتنا وأمواتكم
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.fatihaCard,
            {
              backgroundColor: colors.secondary,
              borderColor: colors.primary + "30",
            },
          ]}
        >
          <Text style={[styles.fatihaLabel, { color: colors.mutedForeground }]}>
            اقرأ
          </Text>
          <Text style={[styles.fatihaTitle, { color: colors.primary }]}>
            الفاتحة
          </Text>
          <View style={[styles.fatihaLine, { backgroundColor: colors.primary }]} />
          <Text style={[styles.fatihaSubtitle, { color: colors.mutedForeground }]}>
            أمَّ القرآن
          </Text>
        </View>

        <Pressable
          onPress={handleProceed}
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: colors.primary,
              opacity: pressed ? 0.85 : 1,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            },
          ]}
        >
          <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>
            حسناً
          </Text>
        </Pressable>

        <Text style={[styles.footer, { color: colors.mutedForeground }]}>
          ادخل للتطبيق
        </Text>
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    alignItems: "center",
    paddingHorizontal: 28,
    gap: 24,
  },
  topSection: {
    alignItems: "center",
    gap: 16,
    width: "100%",
  },
  photoFrame: {
    width: 114,
    height: 114,
    borderRadius: 57,
    borderWidth: 2.5,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#065F46",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
  photo: {
    width: 110,
    height: 110,
    borderRadius: 55,
  },
  bismillah: {
    fontSize: 20,
    textAlign: "center",
    fontWeight: "600",
    letterSpacing: 0.5,
    lineHeight: 32,
  },
  cardContainer: {
    width: "100%",
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 4,
  },
  greenBar: {
    height: 4,
    width: "100%",
  },
  dedicationBody: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 24,
    gap: 8,
  },
  dedicationLine: {
    fontSize: 17,
    textAlign: "center",
    lineHeight: 28,
    fontWeight: "400",
  },
  dedicationName: {
    fontSize: 26,
    textAlign: "center",
    fontWeight: "700",
    letterSpacing: 0.5,
    marginVertical: 4,
  },
  divider: {
    width: 60,
    height: 1,
    marginVertical: 8,
  },
  prayer: {
    fontSize: 16,
    textAlign: "center",
    fontWeight: "500",
    lineHeight: 26,
  },
  fatihaCard: {
    width: "100%",
    alignItems: "center",
    paddingVertical: 28,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  fatihaLabel: {
    fontSize: 13,
    letterSpacing: 2,
    fontWeight: "500",
  },
  fatihaTitle: {
    fontSize: 56,
    fontWeight: "800",
    letterSpacing: 2,
    lineHeight: 72,
  },
  fatihaLine: {
    width: 48,
    height: 3,
    borderRadius: 2,
  },
  fatihaSubtitle: {
    fontSize: 14,
    fontWeight: "400",
  },
  button: {
    paddingHorizontal: 72,
    paddingVertical: 18,
    borderRadius: 50,
    alignItems: "center",
    minWidth: 200,
  },
  buttonText: {
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: 1,
  },
  footer: {
    fontSize: 13,
    textAlign: "center",
  },
});
