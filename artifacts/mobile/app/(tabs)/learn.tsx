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

// ── Audio singleton for learn screen ────────────────────────────────────────
let _learnSound: Audio.Sound | null = null;
async function playExampleAudio(url: string, onEnd: () => void): Promise<Audio.Sound | null> {
  try {
    if (_learnSound) {
      await _learnSound.stopAsync().catch(() => {});
      await _learnSound.unloadAsync().catch(() => {});
      _learnSound = null;
    }
    const { sound } = await Audio.Sound.createAsync({ uri: url }, { shouldPlay: true });
    _learnSound = sound;
    sound.setOnPlaybackStatusUpdate((s) => {
      if (s.isLoaded && s.didJustFinish) {
        if (_learnSound === sound) _learnSound = null;
        onEnd();
      }
    });
    return sound;
  } catch {
    onEnd();
    return null;
  }
}
async function stopExampleAudio() {
  if (_learnSound) {
    await _learnSound.stopAsync().catch(() => {});
    await _learnSound.unloadAsync().catch(() => {});
    _learnSound = null;
  }
}

// ── Types ────────────────────────────────────────────────────────────────────
interface TajweedExample {
  arabic: string;
  highlight: string;
  ruleLabel: string;
  desc?: string;
  surahId: number;
  ayahInSurah: number;
  wordIdx?: number; // if set → plays just that word (wbw endpoint); else → full ayah
}

interface TajweedRule {
  name: string;
  emoji: string;
  accentColor: string;
  bgColor: string;
  description: string;
  childFriendly: string;
  letters: string;
  lettersDesc?: string;
  examples: TajweedExample[];
}

interface TajweedCategory {
  id: string;
  title: string;
  shortTitle: string;
  emoji: string;
  gradient: [string, string];
  rules: TajweedRule[];
}

// ── Comprehensive Tajweed database ───────────────────────────────────────────
const TAJWEED_DATA: TajweedCategory[] = [
  {
    id: "noon",
    title: "أحكام النون الساكنة والتنوين",
    shortTitle: "النون",
    emoji: "نـ",
    gradient: ["#1B5E20", "#2E7D32"],
    rules: [
      {
        name: "الإظهار الحلقي",
        emoji: "🔊",
        accentColor: "#1565C0",
        bgColor: "#E3F2FD",
        description: "تُنطق النون الساكنة أو التنوين واضحةً تمامًا بلا غنة إذا جاء بعدهما أحد الحروف الحلقية الستة.",
        childFriendly: "النون تظهر واضحة مثل صوت جرس 🔔 عندما يأتي بعدها هذه الحروف",
        letters: "أ  ه  ع  ح  غ  خ",
        lettersDesc: "حروف الحلق الستة",
        examples: [
          { arabic: "مَنْ أَرَادَ", highlight: "نْ أَ", ruleLabel: "إظهار حلقي", surahId: 2, ayahInSurah: 185, wordIdx: 1 },
          { arabic: "عَلِيمٌ حَكِيمٌ", highlight: "ٌ حَ", ruleLabel: "إظهار تنوين", surahId: 2, ayahInSurah: 32 },
          { arabic: "مِنْ عِنْدِ", highlight: "نْ عِ", ruleLabel: "إظهار حلقي", surahId: 3, ayahInSurah: 7 },
        ],
      },
      {
        name: "الإدغام بغنة",
        emoji: "🎶",
        accentColor: "#6A1B9A",
        bgColor: "#F3E5F5",
        description: "تُدغم النون الساكنة أو التنوين في أربعة حروف مع بقاء الغنة (طنين في الأنف).",
        childFriendly: "النون تختفي وتصبح جزءًا من الحرف التالي مع صوت طنين لطيف 🎵",
        letters: "ي  ن  م  و",
        lettersDesc: "(يَنْمُو) — حروف الإدغام بغنة",
        examples: [
          { arabic: "مَن يَقُولُ", highlight: "نْ يَـ", ruleLabel: "إدغام بغنة", surahId: 2, ayahInSurah: 8, wordIdx: 1 },
          { arabic: "خَيْرٌ وَأَبْقَى", highlight: "ٌ وَ", ruleLabel: "إدغام بغنة", surahId: 87, ayahInSurah: 17 },
        ],
      },
      {
        name: "الإدغام بلا غنة",
        emoji: "🤫",
        accentColor: "#4A148C",
        bgColor: "#EDE7F6",
        description: "تُدغم النون الساكنة أو التنوين في حرفي اللام والراء بدون غنة — الاندماج تام وسريع.",
        childFriendly: "النون تختفي تمامًا بصمت 🤫 عندما يأتي بعدها اللام أو الراء",
        letters: "ل  ر",
        lettersDesc: "حرفان فقط",
        examples: [
          { arabic: "مِن رَّبِّهِمْ", highlight: "نْ رَّ", ruleLabel: "إدغام بلا غنة", surahId: 2, ayahInSurah: 5, wordIdx: 1 },
          { arabic: "غَفُورٌ رَّحِيمٌ", highlight: "ٌ رَّ", ruleLabel: "إدغام بلا غنة", surahId: 2, ayahInSurah: 173 },
        ],
      },
      {
        name: "الإقلاب",
        emoji: "🔄",
        accentColor: "#B71C1C",
        bgColor: "#FFEBEE",
        description: "تُقلب النون الساكنة أو التنوين ميمًا خفية مع الغنة إذا جاء بعدها حرف الباء — علامته (م) صغيرة فوق النون.",
        childFriendly: "النون تتحول إلى ميم 🔄 عند الباء — انظر العلامة الصغيرة في المصحف!",
        letters: "ب",
        lettersDesc: "حرف واحد فقط",
        examples: [
          { arabic: "أَنبِئُونِي", highlight: "نب", ruleLabel: "إقلاب", surahId: 2, ayahInSurah: 31 },
          { arabic: "سَمِيعٌ بَصِيرٌ", highlight: "ٌ بَـ", ruleLabel: "إقلاب", surahId: 2, ayahInSurah: 137 },
        ],
      },
      {
        name: "الإخفاء الحقيقي",
        emoji: "🫥",
        accentColor: "#E65100",
        bgColor: "#FFF3E0",
        description: "تُخفى النون الساكنة أو التنوين مع بقاء الغنة — النطق بينَ الإظهار والإدغام. يكون قبل خمسة عشر حرفًا.",
        childFriendly: "النون تختبئ قليلًا 🫥 ولكن صوتها لا يزال موجودًا — مثل الصوت عبر الباب!",
        letters: "ت  ث  ج  د  ذ  ز  س  ش  ص  ض  ط  ظ  ف  ق  ك",
        lettersDesc: "خمسة عشر حرفًا",
        examples: [
          { arabic: "مِن دُونِهِ", highlight: "نْ دُ", ruleLabel: "إخفاء", surahId: 2, ayahInSurah: 48, wordIdx: 1 },
          { arabic: "كِتَابٌ كَرِيمٌ", highlight: "ٌ كَـ", ruleLabel: "إخفاء", surahId: 27, ayahInSurah: 29 },
          { arabic: "عَن صَلَاتِهِمْ", highlight: "نْ صَ", ruleLabel: "إخفاء", surahId: 107, ayahInSurah: 5, wordIdx: 1 },
        ],
      },
    ],
  },
  {
    id: "meem",
    title: "أحكام الميم الساكنة",
    shortTitle: "الميم",
    emoji: "مـ",
    gradient: ["#1565C0", "#1976D2"],
    rules: [
      {
        name: "الإخفاء الشفوي",
        emoji: "🫦",
        accentColor: "#E65100",
        bgColor: "#FFF3E0",
        description: "تُخفى الميم الساكنة مع الغنة إذا جاء بعدها حرف الباء — الشفتان لا تنطبقان انطباقًا كاملًا.",
        childFriendly: "الميم تختبئ خلف الشفة 🫦 عند الباء — شفتاك لا تلتقيان بالكامل!",
        letters: "ب",
        lettersDesc: "حرف واحد فقط",
        examples: [
          { arabic: "تَرْمِيهِم بِحِجَارَةٍ", highlight: "مْ بِـ", ruleLabel: "إخفاء شفوي", surahId: 105, ayahInSurah: 4 },
          { arabic: "وَهُم بِٱلْأَخِرَةِ", highlight: "مْ بِـ", ruleLabel: "إخفاء شفوي", surahId: 27, ayahInSurah: 3 },
        ],
      },
      {
        name: "الإدغام الشفوي",
        emoji: "🔗",
        accentColor: "#6A1B9A",
        bgColor: "#F3E5F5",
        description: "تُدغم الميم الساكنة في الميم التي تليها مع الغنة — تصبح ميم واحدة مشددة.",
        childFriendly: "ميمان تصيران ميمًا واحدة مشددة 🔗 مثل الحروف المزدوجة!",
        letters: "م",
        lettersDesc: "الميم فقط",
        examples: [
          { arabic: "لَكُم مَا", highlight: "مْ مَـ", ruleLabel: "إدغام شفوي", surahId: 2, ayahInSurah: 139 },
          { arabic: "هُم مَن", highlight: "مْ مَـ", ruleLabel: "إدغام شفوي", surahId: 30, ayahInSurah: 13 },
        ],
      },
      {
        name: "الإظهار الشفوي",
        emoji: "👄",
        accentColor: "#1565C0",
        bgColor: "#E3F2FD",
        description: "تُنطق الميم الساكنة واضحةً بلا غنة إذا جاء بعدها أي حرف من الحروف الستة والعشرين الباقية غير الباء والميم.",
        childFriendly: "الميم تظهر واضحة 👄 مثل صوت المُوسيقى! — مع جميع الحروف ما عدا الباء والميم",
        letters: "بقية الحروف (٢٦ حرفًا)",
        lettersDesc: "جميع الحروف ما عدا الباء والميم",
        examples: [
          { arabic: "هُمْ فِيهَا", highlight: "مْ فِـ", ruleLabel: "إظهار شفوي", surahId: 2, ayahInSurah: 25 },
          { arabic: "عَلَيْهِمْ وَلَا", highlight: "مْ وَ", ruleLabel: "إظهار شفوي", surahId: 1, ayahInSurah: 7 },
        ],
      },
    ],
  },
  {
    id: "madd",
    title: "أحكام المدود",
    shortTitle: "المدود",
    emoji: "📏",
    gradient: ["#00695C", "#00796B"],
    rules: [
      {
        name: "المد الطبيعي (الأصلي)",
        emoji: "〰️",
        accentColor: "#00695C",
        bgColor: "#E0F2F1",
        description: "مد حرف العلة (ا، و، ي) بشرط ألّا يعقبها همز أو سكون — مقداره حركتان. هو أساس المدود كلّها.",
        childFriendly: "مثل مط الحبل 〰️ بقدر ضربتين فقط — لا أقل ولا أكثر!",
        letters: "ا  و  ي",
        lettersDesc: "حروف المد الثلاثة بلا همز أو سكون بعدها",
        examples: [
          { arabic: "قَالَ", highlight: "قَا", ruleLabel: "حركتان", surahId: 2, ayahInSurah: 30, wordIdx: 1 },
          { arabic: "يَقُولُ", highlight: "قُو", ruleLabel: "حركتان", surahId: 2, ayahInSurah: 8, wordIdx: 1 },
          { arabic: "قِيلَ", highlight: "قِي", ruleLabel: "حركتان", surahId: 2, ayahInSurah: 11, wordIdx: 1 },
        ],
      },
      {
        name: "المد المتصل",
        emoji: "⬆️",
        accentColor: "#2E7D32",
        bgColor: "#E8F5E9",
        description: "إذا جاءت همزة بعد حرف المد في نفس الكلمة — واجب مقداره ٤ أو ٥ حركات ولا يجوز تقصيره.",
        childFriendly: "عندما يأتي الهمزة في نفس الكلمة ⬆️ نمدّ أكثر — واجب لا يتغير!",
        letters: "همزة بعد حرف المد (في كلمة واحدة)",
        lettersDesc: "مثل: جَاءَ / السَّمَاءِ / يَشَاءُ",
        examples: [
          { arabic: "جَاءَ", highlight: "اءَ", ruleLabel: "٤ - ٥ حركات", surahId: 2, ayahInSurah: 87 },
          { arabic: "ٱلسَّمَآءِ", highlight: "مَاءِ", ruleLabel: "٤ - ٥ حركات", surahId: 2, ayahInSurah: 22 },
          { arabic: "يَشَاءُ", highlight: "اءُ", ruleLabel: "٤ - ٥ حركات", surahId: 2, ayahInSurah: 90 },
        ],
      },
      {
        name: "المد المنفصل",
        emoji: "↔️",
        accentColor: "#1565C0",
        bgColor: "#E3F2FD",
        description: "إذا جاءت همزة بعد حرف المد في كلمة منفصلة — جائز مقداره ٢ حتى ٥ حركات حسب رواية القارئ.",
        childFriendly: "كلمتان منفصلتان ↔️ لكن الصوت يمتد — يمكن تطويله أو تقصيره!",
        letters: "همزة في كلمة تلي المد",
        lettersDesc: "مثل: يَا أَيُّهَا / فِي أَنفُسِهِمْ",
        examples: [
          { arabic: "يَا أَيُّهَا", highlight: "يَا أَ", ruleLabel: "٢ - ٥ حركات", surahId: 2, ayahInSurah: 21 },
          { arabic: "بِمَا أُنزِلَ", highlight: "مَا أُ", ruleLabel: "٢ - ٥ حركات", surahId: 2, ayahInSurah: 4 },
        ],
      },
      {
        name: "مد البدل",
        emoji: "♻️",
        accentColor: "#00695C",
        bgColor: "#E0F2F1",
        description: "همزة تقع قبل حرف مد أصله همزة ساكنة — مقداره حركتان في الغالب. يُعرف بالهمزتين في كلمة.",
        childFriendly: "همزة تتحول ♻️ إلى مد — مقداره حركتان فقط في الأصل",
        letters: "إِيمَانًا / آدَمُ / أُوتُوا",
        lettersDesc: "همزة ممدودة في أول الكلمة",
        examples: [
          { arabic: "آمَنُوا", highlight: "آ", ruleLabel: "حركتان", surahId: 2, ayahInSurah: 9 },
          { arabic: "إِيمَانًا", highlight: "إِي", ruleLabel: "حركتان", surahId: 9, ayahInSurah: 124 },
        ],
      },
      {
        name: "المد العارض للسكون",
        emoji: "⏸️",
        accentColor: "#EF6C00",
        bgColor: "#FFF8E1",
        description: "إذا وقفنا على كلمة آخرها حرف مد أو لين تسبقه حرف متحرك — يجوز المد ٢ أو ٤ أو ٦ حركات.",
        childFriendly: "عند التوقف في نهاية الكلمة ⏸️ يمكن أن تمد الصوت!",
        letters: "عند الوقف على حرف مد أو لين",
        lettersDesc: "عند الوقف — مثل: نَسْتَعِينُ / ٱلرَّحِيمِ",
        examples: [
          { arabic: "نَسْتَعِينُ", highlight: "عِينُ", ruleLabel: "٢-٤-٦ حركات", surahId: 1, ayahInSurah: 5 },
          { arabic: "ٱلرَّحِيمِ", highlight: "حِيمِ", ruleLabel: "٢-٤-٦ حركات", surahId: 1, ayahInSurah: 3 },
        ],
      },
      {
        name: "مد اللين",
        emoji: "🌊",
        accentColor: "#4CAF50",
        bgColor: "#F1F8E9",
        description: "حرفا اللين (الواو والياء الساكنتان المفتوح ما قبلهما) إذا وقع بعدهما سكون — عند الوقف يُمد ٢ أو ٤ أو ٦ حركات.",
        childFriendly: "الواو والياء الهادئتان 🌊 — عند التوقف تجري بسلاسة",
        letters: "خَوْف  ·  بَيْت",
        lettersDesc: "الواو أو الياء الساكنتان المفتوح ما قبلهما",
        examples: [
          { arabic: "خَوْفٍ", highlight: "خَوْ", ruleLabel: "لين — ٢ إلى ٦", surahId: 2, ayahInSurah: 38 },
          { arabic: "بَيْتِ", highlight: "بَيْ", ruleLabel: "لين — ٢ إلى ٦", surahId: 3, ayahInSurah: 97 },
        ],
      },
      {
        name: "المد اللازم الكلمي",
        emoji: "🔒",
        accentColor: "#6A1B9A",
        bgColor: "#F3E5F5",
        description: "إذا جاء بعد حرف المد سكون أصلي (غير عارض) في نفس الكلمة — واجب مقداره ٦ حركات دائمًا بلا استثناء.",
        childFriendly: "مد ثابت 🔒 مثل إشارة المرور الحمراء — لا يتغير أبدًا ٦ حركات!",
        letters: "مثل: دَابَّة / الصَّاخَّة / تَأْمُرُونِّي",
        lettersDesc: "سكون أصلي بعد حرف المد في نفس الكلمة",
        examples: [
          { arabic: "دَابَّةٍ", highlight: "ابَّ", ruleLabel: "٦ حركات", surahId: 2, ayahInSurah: 164 },
        ],
      },
    ],
  },
  {
    id: "makhraj",
    title: "مخارج الحروف والصفات",
    shortTitle: "المخارج",
    emoji: "🗣",
    gradient: ["#6A1B9A", "#7B1FA2"],
    rules: [
      {
        name: "حروف الجوف (حروف المد)",
        emoji: "🌀",
        accentColor: "#00695C",
        bgColor: "#E0F2F1",
        description: "مخرجها الجوف — الفراغ الداخلي للفم والحلق. وهي حروف المد الثلاثة الممدودة.",
        childFriendly: "هذه الحروف تخرج من الفضاء الكبير داخل الفم 🌀 — مثل الهواء الحر!",
        letters: "ا  و  ي",
        lettersDesc: "الألف المدية · الواو الساكنة المضموم ما قبلها · الياء الساكنة المكسور ما قبلها",
        examples: [
          { arabic: "قَالُوا", highlight: "قَالُوا", ruleLabel: "جوف", surahId: 2, ayahInSurah: 11 },
        ],
      },
      {
        name: "الحروف الحلقية",
        emoji: "🎙️",
        accentColor: "#B71C1C",
        bgColor: "#FFEBEE",
        description: "تخرج من الحلق وهي ستة حروف على ثلاثة مخارج: أقصى الحلق (ء ه)، وسطه (ع ح)، أدناه (غ خ).",
        childFriendly: "هذه الحروف تخرج من حلقك 🎙️ — ضع يدك على رقبتك وانطق هذه الحروف!",
        letters: "ء  ه  —  ع  ح  —  غ  خ",
        lettersDesc: "أقصى الحلق · وسط الحلق · أدنى الحلق",
        examples: [
          { arabic: "ٱلْحَمْدُ", highlight: "حَـ", ruleLabel: "وسط الحلق", surahId: 1, ayahInSurah: 2, wordIdx: 1 },
          { arabic: "عَلِيمٌ", highlight: "عَـ", ruleLabel: "وسط الحلق", surahId: 2, ayahInSurah: 32 },
        ],
      },
      {
        name: "حروف اللسان",
        emoji: "👅",
        accentColor: "#1565C0",
        bgColor: "#E3F2FD",
        description: "تخرج من اللسان وهي ثمانية عشر حرفًا موزعة على عشرة مخارج مختلفة.",
        childFriendly: "اللسان يعمل بجد 👅 — يصنع ١٨ حرفًا في ١٠ أماكن مختلفة!",
        letters: "ق  ك  ج  ش  ي  ض  ل  ن  ر  ط  د  ت  ص  ز  س  ظ  ذ  ث",
        lettersDesc: "١٨ حرفًا · ١٠ مخارج من اللسان",
        examples: [
          { arabic: "قُلْ", highlight: "قُ", ruleLabel: "أقصى اللسان", surahId: 112, ayahInSurah: 1, wordIdx: 1 },
          { arabic: "ٱلنَّاسِ", highlight: "لنَّ", ruleLabel: "طرف اللسان", surahId: 114, ayahInSurah: 1 },
        ],
      },
      {
        name: "الحروف الشفوية",
        emoji: "💋",
        accentColor: "#2E7D32",
        bgColor: "#E8F5E9",
        description: "تخرج من الشفتين وهي أربعة حروف. الفاء: الشفة السفلى مع الثنايا العليا. و ب م: الشفتان معًا.",
        childFriendly: "هذه الحروف تخرج من شفتيك 💋 — ضع إصبعك على شفتيك وانطقها!",
        letters: "ف  —  و  ب  م",
        lettersDesc: "الفاء · الواو والباء والميم",
        examples: [
          { arabic: "بِسْمِ", highlight: "بِـ", ruleLabel: "الشفتان", surahId: 1, ayahInSurah: 1, wordIdx: 1 },
          { arabic: "فَاتِحَةِ", highlight: "فَا", ruleLabel: "الشفة السفلى", surahId: 1, ayahInSurah: 1 },
        ],
      },
      {
        name: "الخيشوم (الغنة)",
        emoji: "👃",
        accentColor: "#E65100",
        bgColor: "#FFF3E0",
        description: "الخيشوم هو تجويف الأنف — مصدر صوت الغنة في النون والميم المشددتين، والنون والميم الساكنتين.",
        childFriendly: "أمسك أنفك 👃 وانطق الميم أو النون — هل تشعر بالاهتزاز؟ هذه الغنة!",
        letters: "ن  م  (المشددتان والساكنتان)",
        lettersDesc: "الغنة في النون والميم",
        examples: [
          { arabic: "إِنَّ", highlight: "نَّ", ruleLabel: "غنة مشددة", surahId: 2, ayahInSurah: 6, wordIdx: 1 },
          { arabic: "ثُمَّ", highlight: "مَّ", ruleLabel: "غنة مشددة", surahId: 2, ayahInSurah: 28 },
        ],
      },
    ],
  },
];

// ── Feature cards data ────────────────────────────────────────────────────────
const FEATURES = [
  { title: "تصحيح التلاوة", subtitle: "تلاوة صوتية وتصحيح فوري", emoji: "🎙️", path: "/quran/correction", colors: ["#E65100", "#FF8F00"] as [string,string] },
  { title: "حفظ القرآن", subtitle: "المصحف الفارغ — اختبر حفظك", emoji: "🧠", path: "/quran/memorize", colors: ["#1565C0", "#1976D2"] as [string,string] },
];

// ── Example chip component ────────────────────────────────────────────────────
function ExampleChip({
  example, accentColor, bgColor,
}: { example: TajweedExample; accentColor: string; bgColor: string }) {
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");

  const handlePlay = async () => {
    if (state === "loading") return;
    if (state === "playing") {
      await stopExampleAudio();
      setState("idle");
      return;
    }
    setState("loading");

    // Use quran.com word-by-word if wordIdx is set, else full ayah via Husary
    let url: string;
    if (example.wordIdx) {
      url = `https://audio.qurancdn.com/wbw/${example.surahId}_${example.ayahInSurah}_${example.wordIdx}_Husary.mp3`;
    } else {
      const globalNum = getGlobalAyahNumber(example.surahId, example.ayahInSurah);
      url = `https://cdn.islamic.network/quran/audio/128/ar.husary/${globalNum}.mp3`;
    }

    setState("playing");
    await playExampleAudio(url, () => setState("idle"));
  };

  const { arabic, highlight, ruleLabel } = example;
  const idx = arabic.indexOf(highlight);

  return (
    <View style={[chipStyles.chip, { backgroundColor: bgColor, borderColor: accentColor + "40" }]}>
      <View style={chipStyles.textRow}>
        <Text style={chipStyles.arabic}>
          {idx === -1 ? (
            arabic
          ) : (
            <>
              {arabic.slice(0, idx)}
              <Text style={[chipStyles.highlight, { color: accentColor }]}>{highlight}</Text>
              {arabic.slice(idx + highlight.length)}
            </>
          )}
        </Text>
      </View>
      <View style={chipStyles.meta}>
        <Text style={[chipStyles.label, { color: accentColor, borderColor: accentColor }]}>
          {ruleLabel}
        </Text>
        <Pressable
          onPress={handlePlay}
          style={[chipStyles.playBtn, { backgroundColor: state === "playing" ? accentColor : "transparent", borderColor: accentColor }]}
        >
          {state === "loading" ? (
            <Text style={[chipStyles.playIcon, { color: accentColor }]}>⏳</Text>
          ) : (
            <Feather name={state === "playing" ? "pause" : "play"} size={12} color={state === "playing" ? "#fff" : accentColor} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

const chipStyles = StyleSheet.create({
  chip:       { borderRadius: 12, padding: 12, gap: 8, borderWidth: 1 },
  textRow:    { alignItems: "flex-end" },
  arabic:     { fontSize: 20, lineHeight: 34, fontWeight: "400", textAlign: "right", writingDirection: "rtl", color: "#1A1A1A" },
  highlight:  { fontSize: 20, lineHeight: 34, fontWeight: "800" },
  meta:       { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 8 },
  label:      { fontSize: 11, fontWeight: "700", borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  playBtn:    { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  playIcon:   { fontSize: 12 },
});

// ── Rule card (expandable) ────────────────────────────────────────────────────
function RuleCard({ rule, catAccent }: { rule: TajweedRule; catAccent: string }) {
  const [open, setOpen] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;

  const toggle = () => {
    Animated.spring(anim, { toValue: open ? 0 : 1, useNativeDriver: true, tension: 60, friction: 9 }).start();
    setOpen((v) => !v);
  };

  const rot = anim.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] });

  return (
    <View style={[ruleStyles.card, { borderColor: rule.accentColor + "40" }]}>
      {/* Header */}
      <Pressable onPress={toggle} style={({ pressed }) => [ruleStyles.header, { backgroundColor: rule.accentColor + (pressed ? "20" : "12") }]}>
        <View style={ruleStyles.headerLeft}>
          <View style={[ruleStyles.emojiWrap, { backgroundColor: rule.accentColor }]}>
            <Text style={ruleStyles.emoji}>{rule.emoji}</Text>
          </View>
          <Text style={[ruleStyles.name, { color: rule.accentColor }]}>{rule.name}</Text>
        </View>
        <Animated.View style={{ transform: [{ rotate: rot }] }}>
          <Feather name="chevron-down" size={18} color={rule.accentColor} />
        </Animated.View>
      </Pressable>

      {/* Body (only rendered when open) */}
      {open && (
        <View style={ruleStyles.body}>
          {/* Child-friendly hint */}
          <View style={[ruleStyles.hintBox, { backgroundColor: rule.bgColor }]}>
            <Text style={[ruleStyles.hint, { color: rule.accentColor }]}>{rule.childFriendly}</Text>
          </View>

          {/* Description */}
          <Text style={ruleStyles.desc}>{rule.description}</Text>

          {/* Letters box */}
          <View style={[ruleStyles.lettersBox, { backgroundColor: rule.accentColor + "12", borderColor: rule.accentColor + "40" }]}>
            <Text style={[ruleStyles.letters, { color: rule.accentColor }]}>{rule.letters}</Text>
            {rule.lettersDesc && (
              <Text style={[ruleStyles.lettersDesc, { color: rule.accentColor + "AA" }]}>{rule.lettersDesc}</Text>
            )}
          </View>

          {/* Examples */}
          {rule.examples.length > 0 && (
            <View style={ruleStyles.examples}>
              <View style={ruleStyles.examplesHeader}>
                <Feather name="headphones" size={13} color={rule.accentColor} />
                <Text style={[ruleStyles.examplesTitle, { color: rule.accentColor }]}>
                  أمثلة — صوت الشيخ الحصري
                </Text>
              </View>
              {rule.examples.map((ex, i) => (
                <ExampleChip key={i} example={ex} accentColor={rule.accentColor} bgColor={rule.bgColor} />
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const ruleStyles = StyleSheet.create({
  card:          { borderRadius: 14, borderWidth: 1.5, overflow: "hidden", marginBottom: 10 },
  header:        { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 14, paddingHorizontal: 14 },
  headerLeft:    { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  emojiWrap:     { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  emoji:         { fontSize: 18 },
  name:          { fontSize: 15, fontWeight: "800", flex: 1, textAlign: "right" },
  body:          { padding: 14, gap: 12 },
  hintBox:       { borderRadius: 10, padding: 12 },
  hint:          { fontSize: 14, fontWeight: "600", textAlign: "right", lineHeight: 22 },
  desc:          { fontSize: 13, lineHeight: 22, textAlign: "right", color: "#333" },
  lettersBox:    { borderRadius: 12, borderWidth: 1, paddingVertical: 12, paddingHorizontal: 16, alignItems: "center", gap: 4 },
  letters:       { fontSize: 18, fontWeight: "800", textAlign: "center", letterSpacing: 6 },
  lettersDesc:   { fontSize: 11, fontWeight: "500", textAlign: "center" },
  examples:      { gap: 8 },
  examplesHeader: { flexDirection: "row", alignItems: "center", gap: 6, justifyContent: "flex-end" },
  examplesTitle:  { fontSize: 12, fontWeight: "700" },
});

// ── Tab bar ───────────────────────────────────────────────────────────────────
function TabBar({
  categories, activeIdx, onSelect,
}: { categories: TajweedCategory[]; activeIdx: number; onSelect: (i: number) => void }) {
  const indicatorAnim = useRef(new Animated.Value(0)).current;

  const select = (i: number) => {
    Animated.spring(indicatorAnim, { toValue: i, useNativeDriver: false, tension: 80, friction: 12 }).start();
    onSelect(i);
  };

  return (
    <View style={tabStyles.container}>
      {categories.map((cat, i) => (
        <Pressable key={cat.id} onPress={() => select(i)} style={({ pressed }) => [tabStyles.tab, { opacity: pressed ? 0.75 : 1 }]}>
          <Text style={tabStyles.tabEmoji}>{cat.emoji}</Text>
          <Text style={[tabStyles.tabLabel, { color: activeIdx === i ? cat.gradient[0] : "#888", fontWeight: activeIdx === i ? "800" : "500" }]}>
            {cat.shortTitle}
          </Text>
          {activeIdx === i && (
            <View style={[tabStyles.indicator, { backgroundColor: cat.gradient[0] }]} />
          )}
        </Pressable>
      ))}
    </View>
  );
}

const tabStyles = StyleSheet.create({
  container:  { flexDirection: "row", backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: "#E8E8E8" },
  tab:        { flex: 1, alignItems: "center", paddingTop: 10, paddingBottom: 8, gap: 3, position: "relative" },
  tabEmoji:   { fontSize: 16 },
  tabLabel:   { fontSize: 11, textAlign: "center" },
  indicator:  { position: "absolute", bottom: 0, left: 8, right: 8, height: 3, borderRadius: 2 },
});

// ── Main Screen ────────────────────────────────────────────────────────────────
export default function LearnScreen() {
  const colors  = useColors();
  const t       = useTranslations();
  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const topPad  = Platform.OS === "web" ? 60 : insets.top;

  const [activeTab, setActiveTab] = useState(0);
  const activeCat = TAJWEED_DATA[activeTab];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* ── Gradient header ── */}
      <LinearGradient
        colors={activeCat.gradient}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: topPad + 10 }]}
      >
        <View style={styles.headerTop}>
          <Text style={styles.headerEmoji}>{activeCat.emoji}</Text>
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>{t.learnTitle}</Text>
            <Text style={styles.headerSub} numberOfLines={1}>{activeCat.title}</Text>
          </View>
        </View>
      </LinearGradient>

      {/* ── Animated tab bar ── */}
      <TabBar categories={TAJWEED_DATA} activeIdx={activeTab} onSelect={setActiveTab} />

      {/* ── Content scroll ── */}
      <ScrollView
        key={activeTab}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Feature cards (only on first tab) */}
        {activeTab === 0 && (
          <View style={styles.featureRow}>
            {FEATURES.map((f) => (
              <Pressable
                key={f.path}
                onPress={() => router.push(f.path as never)}
                style={({ pressed }) => [styles.featureCard, { opacity: pressed ? 0.88 : 1 }]}
              >
                <LinearGradient colors={f.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.featureGradient}>
                  <Text style={styles.featureEmoji}>{f.emoji}</Text>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.featureTitle}>{f.title}</Text>
                    <Text style={styles.featureSub} numberOfLines={1}>{f.subtitle}</Text>
                  </View>
                  <Feather name="chevron-left" size={16} color="rgba(255,255,255,0.7)" />
                </LinearGradient>
              </Pressable>
            ))}
          </View>
        )}

        {/* Category overview card */}
        <View style={[styles.catOverview, { backgroundColor: activeCat.gradient[0] + "12", borderColor: activeCat.gradient[0] + "30" }]}>
          <Text style={[styles.catOverviewTitle, { color: activeCat.gradient[0] }]}>{activeCat.title}</Text>
          <Text style={[styles.catOverviewCount, { color: activeCat.gradient[0] + "BB" }]}>
            {activeCat.rules.length} أحكام · اضغط على كل حكم للتفصيل والأمثلة المصوّتة
          </Text>
        </View>

        {/* Rule cards */}
        {activeCat.rules.map((rule, i) => (
          <RuleCard key={i} rule={rule} catAccent={activeCat.gradient[0]} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container:         { flex: 1 },
  header:            { paddingHorizontal: 20, paddingBottom: 16 },
  headerTop:         { flexDirection: "row", alignItems: "center", gap: 12 },
  headerEmoji:       { fontSize: 32 },
  headerText:        { flex: 1, gap: 2 },
  headerTitle:       { fontSize: 22, fontWeight: "800", color: "#fff" },
  headerSub:         { fontSize: 12, color: "rgba(255,255,255,0.82)" },
  scroll:            { paddingHorizontal: 14, paddingTop: 14, gap: 0 },
  featureRow:        { gap: 8, marginBottom: 14 },
  featureCard:       { borderRadius: 16, overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.12, shadowRadius: 6, elevation: 3 },
  featureGradient:   { flexDirection: "row", alignItems: "center", paddingVertical: 14, paddingHorizontal: 14, gap: 12 },
  featureEmoji:      { fontSize: 24 },
  featureTitle:      { fontSize: 15, fontWeight: "800", color: "#fff" },
  featureSub:        { fontSize: 11, color: "rgba(255,255,255,0.8)" },
  catOverview:       { borderRadius: 14, borderWidth: 1.5, padding: 14, marginBottom: 12, alignItems: "flex-end", gap: 4 },
  catOverviewTitle:  { fontSize: 16, fontWeight: "800", textAlign: "right" },
  catOverviewCount:  { fontSize: 12, textAlign: "right" },
});
