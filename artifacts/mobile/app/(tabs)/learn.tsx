import React, { useRef, useState } from "react";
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
import { LinearGradient } from "expo-linear-gradient";
import { Audio } from "expo-av";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { useColors } from "@/hooks/useColors";
import { useTranslations } from "@/hooks/useTranslations";
import { getGlobalAyahNumber } from "@/utils/ayahNumbers";

const ORANGE = "#E65100";
const ORANGE_MID = "#FF8F00";

function FeatureCard({
  title,
  subtitle,
  icon,
  gradient,
  onPress,
}: {
  title: string;
  subtitle: string;
  icon: string;
  gradient: [string, string];
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [featureStyles.card, { opacity: pressed ? 0.88 : 1 }]}
    >
      <LinearGradient
        colors={gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={featureStyles.gradient}
      >
        <Text style={featureStyles.icon}>{icon}</Text>
        <View style={featureStyles.textBlock}>
          <Text style={featureStyles.title}>{title}</Text>
          <Text style={featureStyles.subtitle}>{subtitle}</Text>
        </View>
        <Feather name="chevron-left" size={20} color="rgba(255,255,255,0.8)" />
      </LinearGradient>
    </Pressable>
  );
}

const featureStyles = StyleSheet.create({
  card: {
    borderRadius: 18,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  gradient: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 18,
    paddingHorizontal: 16,
    gap: 14,
  },
  icon: { fontSize: 28 },
  textBlock: { flex: 1, gap: 2 },
  title: { fontSize: 17, fontWeight: "800", color: "#fff" },
  subtitle: { fontSize: 12, color: "rgba(255,255,255,0.82)", lineHeight: 18 },
});

interface TajweedExample {
  arabic: string;
  highlight: string;
  ruleLabel: string;
  surahId?: number;
  ayahInSurah?: number;
}

interface TajweedRule {
  name: string;
  accentColor: string;
  bgColor: string;
  description: string;
  letters: string;
  examples: TajweedExample[];
}

interface TajweedCategory {
  id: string;
  title: string;
  icon: string;
  accent: string;
  rules: TajweedRule[];
}

const TAJWEED_DATA: TajweedCategory[] = [
  {
    id: "noon",
    title: "أحكام النون الساكنة والتنوين",
    icon: "نـ",
    accent: "#1B5E20",
    rules: [
      {
        name: "الإظهار الحلقي",
        accentColor: "#1565C0",
        bgColor: "#E3F2FD",
        description:
          "تُنطق النون الساكنة أو التنوين واضحةً بلا غنة إذا جاء بعدهما أحد الحروف الحلقية:",
        letters: "أ  ه  ع  ح  غ  خ",
        examples: [
          { arabic: "مَنْ أَرَادَ", highlight: "نْ أَ", ruleLabel: "إظهار", surahId: 2, ayahInSurah: 185 },
          { arabic: "عَلِيمٌ حَكِيمٌ", highlight: "ٌ حَ", ruleLabel: "إظهار", surahId: 2, ayahInSurah: 32 },
        ],
      },
      {
        name: "الإدغام",
        accentColor: "#6A1B9A",
        bgColor: "#F3E5F5",
        description:
          "تُدغم النون الساكنة أو التنوين في الحرف التالي إذا كان من حروف (يَرْمَلُونَ):",
        letters: "ي  ر  م  ل  و  ن",
        examples: [
          { arabic: "مِن رَّبِّهِمْ", highlight: "نْ رَّ", ruleLabel: "إدغام بلا غنة", surahId: 2, ayahInSurah: 5 },
          { arabic: "مَن يَقُولُ", highlight: "نْ يَـ", ruleLabel: "إدغام بغنة", surahId: 2, ayahInSurah: 8 },
        ],
      },
      {
        name: "الإقلاب",
        accentColor: "#B71C1C",
        bgColor: "#FFEBEE",
        description:
          "تُقلب النون الساكنة أو التنوين ميماً مع الغنة إذا جاء بعدهما حرف الباء:",
        letters: "ب",
        examples: [
          { arabic: "أَنبِئُونِي", highlight: "نب", ruleLabel: "إقلاب", surahId: 2, ayahInSurah: 31 },
          { arabic: "سَمِيعٌ بَصِيرٌ", highlight: "ٌ بَـ", ruleLabel: "إقلاب", surahId: 2, ayahInSurah: 137 },
        ],
      },
      {
        name: "الإخفاء الحقيقي",
        accentColor: "#E65100",
        bgColor: "#FFF3E0",
        description:
          "تُخفى النون الساكنة أو التنوين مع الغنة إذا جاء بعدهما أحد الحروف الخمسة عشر:",
        letters: "ت  ث  ج  د  ذ  ز  س  ش  ص  ض  ط  ظ  ف  ق  ك",
        examples: [
          { arabic: "مِن دُونِهِ", highlight: "نْ دُ", ruleLabel: "إخفاء", surahId: 2, ayahInSurah: 48 },
          { arabic: "كِتَابٌ كَرِيمٌ", highlight: "ٌ كَـ", ruleLabel: "إخفاء", surahId: 27, ayahInSurah: 29 },
        ],
      },
    ],
  },
  {
    id: "meem",
    title: "أحكام الميم الساكنة",
    icon: "مـ",
    accent: "#1565C0",
    rules: [
      {
        name: "الإخفاء الشفوي",
        accentColor: "#E65100",
        bgColor: "#FFF3E0",
        description: "تُخفى الميم الساكنة مع الغنة إذا جاء بعدها حرف الباء:",
        letters: "ب",
        examples: [
          { arabic: "تَرْمِيهِم بِحِجَارَةٍ", highlight: "مْ بِـ", ruleLabel: "إخفاء شفوي", surahId: 105, ayahInSurah: 4 },
        ],
      },
      {
        name: "الإدغام الشفوي",
        accentColor: "#6A1B9A",
        bgColor: "#F3E5F5",
        description: "تُدغم الميم الساكنة في الميم التي تليها مع الغنة:",
        letters: "م",
        examples: [
          { arabic: "لَكُم مَا", highlight: "مْ مَـ", ruleLabel: "إدغام شفوي", surahId: 2, ayahInSurah: 139 },
        ],
      },
      {
        name: "الإظهار الشفوي",
        accentColor: "#1565C0",
        bgColor: "#E3F2FD",
        description:
          "تُنطق الميم الساكنة واضحةً إذا جاء بعدها أي حرف غير الباء والميم.",
        letters: "بقية الحروف (٢٦ حرفًا)",
        examples: [
          { arabic: "هُمْ فِيهَا", highlight: "مْ فِـ", ruleLabel: "إظهار شفوي", surahId: 2, ayahInSurah: 25 },
        ],
      },
    ],
  },
  {
    id: "madd",
    title: "أحكام المدود",
    icon: "مد",
    accent: "#00695C",
    rules: [
      {
        name: "المد الطبيعي (الأصلي)",
        accentColor: "#00695C",
        bgColor: "#E0F2F1",
        description:
          "مد حرف العلة (ا، و، ي) بدون همز أو سكون بعده — مقداره حركتان.",
        letters: "ا  و  ي  (بشرط ألّا يعقبها همز أو سكون)",
        examples: [
          { arabic: "قَالَ", highlight: "قَا", ruleLabel: "حركتان", surahId: 2, ayahInSurah: 30 },
          { arabic: "يَقُولُ", highlight: "قُو", ruleLabel: "حركتان", surahId: 2, ayahInSurah: 8 },
          { arabic: "قِيلَ", highlight: "قِي", ruleLabel: "حركتان", surahId: 2, ayahInSurah: 11 },
        ],
      },
      {
        name: "المد المتصل",
        accentColor: "#2E7D32",
        bgColor: "#E8F5E9",
        description:
          "إذا جاءت همزة بعد حرف المد في نفس الكلمة — مقداره ٤ أو ٥ حركات وجوبًا.",
        letters: "همزة بعد حرف المد (في كلمة واحدة)",
        examples: [
          { arabic: "جَاءَ", highlight: "اءَ", ruleLabel: "٤ - ٥ حركات", surahId: 2, ayahInSurah: 87 },
          { arabic: "السَّمَاءِ", highlight: "مَاءِ", ruleLabel: "٤ - ٥ حركات", surahId: 2, ayahInSurah: 22 },
        ],
      },
      {
        name: "المد المنفصل",
        accentColor: "#1565C0",
        bgColor: "#E3F2FD",
        description:
          "إذا جاءت همزة بعد حرف المد في كلمة أخرى — مقداره ٢ حتى ٥ حركات.",
        letters: "همزة في كلمة منفصلة تلي المد",
        examples: [
          { arabic: "يَا أَيُّهَا", highlight: "يَا أَ", ruleLabel: "٢ - ٥ حركات", surahId: 2, ayahInSurah: 21 },
          { arabic: "بِمَا أُنزِلَ", highlight: "مَا أُ", ruleLabel: "٢ - ٥ حركات", surahId: 2, ayahInSurah: 4 },
        ],
      },
    ],
  },
  {
    id: "makhraj",
    title: "مخارج الحروف والصفات",
    icon: "حرف",
    accent: "#6A1B9A",
    rules: [
      {
        name: "الحروف الحلقية",
        accentColor: "#B71C1C",
        bgColor: "#FFEBEE",
        description: "تخرج من منطقة الحلق وهي ستة حروف موزعة على ثلاثة مخارج:",
        letters: "ء  ه  (أقصى الحلق)   ع  ح  (وسط الحلق)   غ  خ  (أدنى الحلق)",
        examples: [],
      },
      {
        name: "حروف اللسان",
        accentColor: "#1565C0",
        bgColor: "#E3F2FD",
        description:
          "تخرج من اللسان وهي ثمانية عشر حرفًا موزعة على عشر مخارج.",
        letters: "ق  ك  ج  ش  ي  ض  ل  ن  ر  ط  د  ت  ص  ز  س  ظ  ذ  ث",
        examples: [],
      },
      {
        name: "الحروف الشفوية",
        accentColor: "#2E7D32",
        bgColor: "#E8F5E9",
        description: "تخرج من الشفتين وهي أربعة حروف:",
        letters: "ف  (الشفة السفلى مع الثنايا)   و  ب  م  (الشفتان معًا)",
        examples: [],
      },
      {
        name: "حروف الجوف",
        accentColor: "#00695C",
        bgColor: "#E0F2F1",
        description:
          "مخرجها الجوف (الفراغ الداخلي للفم والحلق) وهي حروف المد الثلاثة:",
        letters: "ا  (الألف المدية)   و  (الواو الساكنة المضموم ما قبلها)   ي  (الياء الساكنة المكسور ما قبلها)",
        examples: [],
      },
    ],
  },
];

function ExampleChip({
  example,
  accentColor,
  bgColor,
}: {
  example: TajweedExample;
  accentColor: string;
  bgColor: string;
}) {
  const [playing, setPlaying] = useState(false);
  const soundRef = useRef<Audio.Sound | null>(null);

  const handlePlay = async () => {
    if (playing) {
      await soundRef.current?.stopAsync().catch(() => {});
      await soundRef.current?.unloadAsync().catch(() => {});
      soundRef.current = null;
      setPlaying(false);
      return;
    }

    if (!example.surahId || !example.ayahInSurah) return;

    try {
      setPlaying(true);
      const global = getGlobalAyahNumber(example.surahId, example.ayahInSurah);
      const url = `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${global}.mp3`;
      const { sound } = await Audio.Sound.createAsync(
        { uri: url },
        { shouldPlay: true }
      );
      soundRef.current = sound;
      sound.setOnPlaybackStatusUpdate((s) => {
        if (s.isLoaded && s.didJustFinish) {
          setPlaying(false);
          soundRef.current = null;
        }
      });
    } catch {
      setPlaying(false);
    }
  };

  // Render the Arabic text as a single RTL Text block with inline highlights.
  // We do NOT split into flex rows — that causes RTL word-order scrambling.
  // Instead we use nested <Text> spans inside one parent <Text> which respects
  // the bidirectional text algorithm natively.
  const renderArabicText = () => {
    const { arabic, highlight } = example;
    const idx = arabic.indexOf(highlight);
    if (idx === -1) {
      return (
        <Text style={[styles.exampleArabic, { color: "#333" }]}>{arabic}</Text>
      );
    }
    const before = arabic.slice(0, idx);
    const after = arabic.slice(idx + highlight.length);
    return (
      <Text style={[styles.exampleArabic, { color: "#333" }]}>
        {before}
        <Text style={[styles.exampleHighlight, { color: accentColor }]}>
          {highlight}
        </Text>
        {after}
      </Text>
    );
  };

  return (
    <View style={[styles.exampleChip, { backgroundColor: bgColor }]}>
      {/* Single RTL text block — no flex row splitting */}
      <View style={styles.exampleTextRow}>
        {renderArabicText()}
      </View>
      <View style={styles.exampleMeta}>
        <Text style={[styles.ruleLabel, { color: accentColor, borderColor: accentColor }]}>
          {example.ruleLabel}
        </Text>
        {example.surahId && (
          <Pressable
            onPress={handlePlay}
            style={[
              styles.playBtn,
              { backgroundColor: playing ? accentColor : "transparent", borderColor: accentColor },
            ]}
          >
            <Feather
              name={playing ? "pause" : "play"}
              size={12}
              color={playing ? "#fff" : accentColor}
            />
          </Pressable>
        )}
      </View>
    </View>
  );
}

function RuleCard({ rule }: { rule: TajweedRule }) {
  const colors = useColors();
  return (
    <View style={[styles.ruleCard, { borderLeftColor: rule.accentColor, backgroundColor: colors.card }]}>
      <Text style={[styles.ruleName, { color: rule.accentColor }]}>{rule.name}</Text>
      <Text style={[styles.ruleDesc, { color: colors.foreground }]}>{rule.description}</Text>

      <View style={[styles.lettersBox, { backgroundColor: rule.bgColor }]}>
        <Text style={[styles.letters, { color: rule.accentColor }]}>{rule.letters}</Text>
      </View>

      {rule.examples.length > 0 && (
        <View style={styles.examplesRow}>
          {rule.examples.map((ex, i) => (
            <ExampleChip
              key={i}
              example={ex}
              accentColor={rule.accentColor}
              bgColor={rule.bgColor}
            />
          ))}
        </View>
      )}
    </View>
  );
}

function CategoryAccordion({ cat }: { cat: TajweedCategory }) {
  const colors = useColors();
  const [expanded, setExpanded] = useState(false);
  const animVal = useRef(new Animated.Value(0)).current;

  const toggle = () => {
    Animated.spring(animVal, {
      toValue: expanded ? 0 : 1,
      useNativeDriver: true,
      tension: 50,
      friction: 8,
    }).start();
    setExpanded((v) => !v);
  };

  const rotate = animVal.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "180deg"],
  });

  return (
    <View style={[styles.catCard, { borderColor: cat.accent + "50" }]}>
      <Pressable
        onPress={toggle}
        style={({ pressed }) => [
          styles.catHeader,
          { backgroundColor: cat.accent + (pressed ? "22" : "15") },
        ]}
      >
        <View style={styles.catHeaderLeft}>
          <View style={[styles.catIconBadge, { backgroundColor: cat.accent }]}>
            <Text style={styles.catIconText}>{cat.icon}</Text>
          </View>
          <Text style={[styles.catTitle, { color: cat.accent }]}>{cat.title}</Text>
        </View>
        <Animated.View style={{ transform: [{ rotate }] }}>
          <Feather name="chevron-down" size={20} color={cat.accent} />
        </Animated.View>
      </Pressable>

      {expanded && (
        <View style={styles.catBody}>
          {cat.rules.map((rule, i) => (
            <RuleCard key={i} rule={rule} />
          ))}
        </View>
      )}
    </View>
  );
}

export default function LearnScreen() {
  const colors = useColors();
  const t = useTranslations();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 60 : insets.top;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={[colors.gradientStart, colors.gradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: topPad + 10 }]}
      >
        <Text style={styles.headerTitle}>{t.learnTitle}</Text>
        <Text style={styles.headerSub}>{t.learnSubtitle}</Text>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── AI-powered feature cards ── */}
        <View style={styles.featureSection}>
          <Text style={[styles.featureSectionTitle, { color: colors.foreground }]}>
            ميزات تفاعلية
          </Text>
          <FeatureCard
            title="تصحيح التلاوة بالاستماع"
            subtitle="تلُ وسيكتشف التطبيق الأخطاء ويصحّحها فورًا"
            icon="🎙"
            gradient={[ORANGE, ORANGE_MID]}
            onPress={() => router.push("/quran/correction")}
          />
          <FeatureCard
            title="حفظ القرآن · المصحف الفارغ"
            subtitle="اختبر حفظك — الآيات مخفية وتظهر عند الإجابة الصحيحة"
            icon="🧠"
            gradient={["#1565C0", "#1976D2"]}
            onPress={() => router.push("/quran/memorize")}
          />
        </View>

        <Text style={[styles.intro, { color: colors.mutedForeground }]}>
          اضغط على كل قسم لاستعراض أحكامه وأمثلته، مع إمكانية الاستماع إلى الآية المثال.
        </Text>

        {TAJWEED_DATA.map((cat) => (
          <CategoryAccordion key={cat.id} cat={cat} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  featureSection: { gap: 10, marginBottom: 4 },
  featureSectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    textAlign: "right",
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 18,
    alignItems: "center",
    gap: 4,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "center",
  },
  headerSub: {
    fontSize: 13,
    color: "rgba(255,255,255,0.78)",
    textAlign: "center",
  },
  scroll: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
  },
  intro: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 4,
    paddingHorizontal: 8,
  },
  catCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    overflow: "hidden",
  },
  catHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  catHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  catIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  catIconText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 15,
  },
  catTitle: {
    fontSize: 15,
    fontWeight: "700",
    flex: 1,
    textAlign: "right",
    writingDirection: "rtl",
  },
  catBody: {
    padding: 12,
    gap: 10,
  },
  ruleCard: {
    borderRadius: 12,
    borderLeftWidth: 4,
    padding: 14,
    gap: 8,
  },
  ruleName: {
    fontSize: 15,
    fontWeight: "800",
    textAlign: "right",
    writingDirection: "rtl",
  },
  ruleDesc: {
    fontSize: 13,
    lineHeight: 21,
    textAlign: "right",
    writingDirection: "rtl",
  },
  lettersBox: {
    borderRadius: 10,
    padding: 10,
    alignItems: "center",
  },
  letters: {
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: 2,
    writingDirection: "rtl",
  },
  examplesRow: {
    gap: 8,
  },
  exampleChip: {
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 6,
  },
  exampleTextRow: {
    alignItems: "flex-end",
  },
  exampleArabic: {
    fontSize: 18,
    lineHeight: 30,
    fontWeight: "400",
    textAlign: "right",
    writingDirection: "rtl",
  },
  exampleHighlight: {
    fontSize: 18,
    lineHeight: 30,
    fontWeight: "800",
  },
  exampleMeta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
  },
  ruleLabel: {
    fontSize: 11,
    fontWeight: "700",
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  playBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
});
