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
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { useTranslations } from "@/hooks/useTranslations";

// ── Isolated audio singleton for learn screen ────────────────────────────────
// NEVER plays a full ayah — only single-word clips via qurancdn.com wbw/Husary
let _learnSound: Audio.Sound | null = null;
let _learnBusy  = false;

async function stopLearnAudio(): Promise<void> {
  const s = _learnSound;
  _learnSound = null;
  if (!s) return;
  try { await s.stopAsync();   } catch {}
  try { await s.unloadAsync(); } catch {}
}

// Global ayah offset table — first ayah number of each surah (1-indexed)
const SURAH_OFFSETS = [
  0,1,8,294,494,670,790,955,1162,1237,1365,1474,1597,1708,1751,1803,1902,2030,2141,2251,2349,2484,2562,2680,2744,2821,2898,3125,3218,3306,3375,3409,3439,3512,3566,3611,3694,3876,3964,4039,4124,4178,4231,4320,4379,4416,4451,4489,4518,4537,4582,4642,4691,4753,4808,4886,4982,5011,5033,5057,5070,5084,5095,5106,5124,5136,5148,5178,5230,5282,5326,5354,5382,5402,5458,5498,5529,5579,5619,5665,5707,5736,5755,5791,5816,5838,5855,5874,5900,5930,5950,5965,5986,5997,6005,6013,6032,6037,6045,6053,6064,6075,6083,6086,6095,6100,6104,6111,6114,6120,6123,6128,6132,6137,6143,
];

function getGlobalAyah(surahId: number, ayahInSurah: number): number {
  const offset = SURAH_OFFSETS[surahId] ?? 0;
  return offset + ayahInSurah;
}

async function playSingleExampleWord(
  surahId: number,
  ayahInSurah: number,
  wordIdx: number,
  onDone: () => void
): Promise<void> {
  if (_learnBusy) return;
  _learnBusy = true;
  await stopLearnAudio();

  // Primary: word-by-word Husary on qurancdn (only that specific word)
  // Fallback: full-ayah Husary on cdn.islamic.network (ayah-level, still Husary)
  const primaryUrl  = `https://audio.qurancdn.com/wbw/${surahId}_${ayahInSurah}_${wordIdx}_Husary.mp3`;
  const globalAyah  = getGlobalAyah(surahId, ayahInSurah);
  const fallbackUrl = `https://cdn.islamic.network/quran/audio/128/ar.husary/${globalAyah}.mp3`;

  const tryLoad = async (uri: string) => {
    const { sound } = await Audio.Sound.createAsync({ uri }, { shouldPlay: true });
    return sound;
  };

  try {
    let sound: Audio.Sound;
    try {
      sound = await tryLoad(primaryUrl);
    } catch {
      // qurancdn word endpoint unavailable — fall back to full ayah
      sound = await tryLoad(fallbackUrl);
    }
    _learnSound = sound;
    sound.setOnPlaybackStatusUpdate((s) => {
      if (s.isLoaded && s.didJustFinish) {
        if (_learnSound === sound) _learnSound = null;
        onDone();
      }
    });
  } catch {
    onDone();
  } finally {
    _learnBusy = false;
  }
}

// ── Types ────────────────────────────────────────────────────────────────────
interface TajweedExample {
  arabic:      string;
  highlight:   string;
  ruleLabel:   string;
  surahId:     number;
  ayahInSurah: number;
  wordIdx:     number;
}

interface TajweedRule {
  name:        string;
  iconName:    string;   // MaterialCommunityIcons name
  accentColor: string;
  bgColor:     string;
  description: string;
  note:        string;   // concise memory aid
  letters:     string;
  lettersDesc: string;
  examples:    TajweedExample[];
}

interface TajweedCategory {
  id:         string;
  title:      string;
  shortTitle: string;
  label:      string;   // Arabic letter/symbol shown in tab
  gradient:   [string, string];
  rules:      TajweedRule[];
}

// ── Tajweed database ──────────────────────────────────────────────────────────
const TAJWEED: TajweedCategory[] = [
  {
    id: "noon", title: "أحكام النون الساكنة والتنوين",
    shortTitle: "النون", label: "نـ",
    gradient: ["#1B5E20", "#2E7D32"],
    rules: [
      {
        name: "الإظهار الحلقي",
        iconName: "volume-high",
        accentColor: "#1565C0", bgColor: "#E3F2FD",
        description: "تُنطق النون الساكنة أو التنوين واضحةً تمامًا بلا غنة إذا جاء بعدهما أحد الحروف الحلقية الستة.",
        note: "النون تظهر مثل جرس صافٍ — لا تخفى ولا تُدغم",
        letters: "أ  ه  ع  ح  غ  خ",
        lettersDesc: "حروف الحلق الستة",
        examples: [
          { arabic: "كُفُوًا أَحَدٌ",  highlight: "كُفُوًا", ruleLabel: "تنوين + همزة",  surahId: 112, ayahInSurah: 4, wordIdx: 4 },
          { arabic: "غَاسِقٍ إِذَا",   highlight: "غَاسِقٍ", ruleLabel: "تنوين + همزة",  surahId: 113, ayahInSurah: 3, wordIdx: 3 },
        ],
      },
      {
        name: "الإدغام بغنة",
        iconName: "music-note-eighth",
        accentColor: "#6A1B9A", bgColor: "#F3E5F5",
        description: "تُدغم النون الساكنة أو التنوين في أحد الحروف الأربعة مع بقاء الغنة (الطنين في الأنف).",
        note: "النون تختفي وتصبح جزءًا من الحرف التالي مع طنين",
        letters: "ي  ن  م  و",
        lettersDesc: "(يَنْمُو) — حروف الإدغام بغنة",
        examples: [
          { arabic: "مَن يَقُولُ",    highlight: "مَن",    ruleLabel: "ن + ياء",  surahId: 2,  ayahInSurah: 8,  wordIdx: 3 },
          { arabic: "خَيْرٌ وَأَبْقَى", highlight: "خَيْرٌ", ruleLabel: "تنوين + واو", surahId: 87, ayahInSurah: 17, wordIdx: 2 },
        ],
      },
      {
        name: "الإدغام بلا غنة",
        iconName: "call-merge",
        accentColor: "#4A148C", bgColor: "#EDE7F6",
        description: "تُدغم النون الساكنة أو التنوين في اللام أو الراء بدون غنة — الاندماج تام وصامت.",
        note: "الاندماج التام بصمت — لا طنين، لا إظهار",
        letters: "ل  ر",
        lettersDesc: "حرفان فقط",
        examples: [
          { arabic: "مِّن رَّبِّهِمْ",  highlight: "مِّن",   ruleLabel: "ن + راء",  surahId: 2,  ayahInSurah: 5,   wordIdx: 4 },
          { arabic: "غَفُورٌ رَّحِيمٌ", highlight: "غَفُورٌ", ruleLabel: "تنوين + راء", surahId: 2,  ayahInSurah: 199, wordIdx: 11 },
        ],
      },
      {
        name: "الإقلاب",
        iconName: "swap-horizontal",
        accentColor: "#B71C1C", bgColor: "#FFEBEE",
        description: "تُقلب النون الساكنة أو التنوين ميمًا خفية مع الغنة إذا جاء بعدها حرف الباء — علامته (م) صغيرة فوق النون في المصحف.",
        note: "النون تتحوّل إلى ميم خفية — ابحث عن العلامة الصغيرة (م) في المصحف",
        letters: "ب",
        lettersDesc: "حرف واحد فقط",
        examples: [
          { arabic: "مِن بَعْدِ", highlight: "مِن", ruleLabel: "ن ← م + باء", surahId: 2, ayahInSurah: 27, wordIdx: 5 },
        ],
      },
      {
        name: "الإخفاء الحقيقي",
        iconName: "eye-off-outline",
        accentColor: "#E65100", bgColor: "#FFF3E0",
        description: "تُخفى النون الساكنة أو التنوين مع بقاء الغنة — النطق بين الإظهار والإدغام. خمسة عشر حرفًا.",
        note: "النون تختبئ لكن صوتها يبقى — بين الإظهار والإدغام",
        letters: "ت  ث  ج  د  ذ  ز  س  ش  ص  ض  ط  ظ  ف  ق  ك",
        lettersDesc: "خمسة عشر حرفًا",
        examples: [
          { arabic: "مِن شَرِّ",       highlight: "مِن", ruleLabel: "ن + شين", surahId: 113, ayahInSurah: 2, wordIdx: 1 },
          { arabic: "عَن صَلَاتِهِمْ", highlight: "عَن", ruleLabel: "ن + صاد", surahId: 107, ayahInSurah: 5, wordIdx: 1 },
        ],
      },
    ],
  },
  {
    id: "meem", title: "أحكام الميم الساكنة",
    shortTitle: "الميم", label: "مـ",
    gradient: ["#1565C0", "#1976D2"],
    rules: [
      {
        name: "الإخفاء الشفوي",
        iconName: "eye-off-outline",
        accentColor: "#E65100", bgColor: "#FFF3E0",
        description: "تُخفى الميم الساكنة مع الغنة إذا جاء بعدها حرف الباء — الشفتان لا تنطبقان انطباقًا كاملًا.",
        note: "الميم تختبئ خلف الشفة — الشفتان لا تلتقيان بالكامل",
        letters: "ب",
        lettersDesc: "حرف واحد فقط",
        examples: [
          { arabic: "تَرْمِيهِم بِحِجَارَةٍ", highlight: "هِم", ruleLabel: "م + باء", surahId: 105, ayahInSurah: 4, wordIdx: 1 },
        ],
      },
      {
        name: "الإدغام الشفوي",
        iconName: "link-variant",
        accentColor: "#6A1B9A", bgColor: "#F3E5F5",
        description: "تُدغم الميم الساكنة في الميم التي تليها مع الغنة — تصبح ميم واحدة مشددة.",
        note: "ميمان تصيران ميمًا واحدة مشددة — كالحرف المزدوج",
        letters: "م",
        lettersDesc: "الميم فقط",
        examples: [
          { arabic: "لَّهُم مِّن", highlight: "لَّهُم", ruleLabel: "م + م", surahId: 30, ayahInSurah: 13, wordIdx: 3 },
        ],
      },
      {
        name: "الإظهار الشفوي",
        iconName: "eye-outline",
        accentColor: "#1565C0", bgColor: "#E3F2FD",
        description: "تُنطق الميم الساكنة واضحةً بلا غنة إذا جاء بعدها أي حرف غير الباء والميم.",
        note: "الميم تظهر واضحة تمامًا — مع جميع الحروف ما عدا الباء والميم",
        letters: "جميع الحروف ما عدا ب وم",
        lettersDesc: "٢٦ حرفًا",
        examples: [
          { arabic: "عَلَيْهِمْ وَلَا", highlight: "هِمْ", ruleLabel: "م + واو", surahId: 1, ayahInSurah: 7, wordIdx: 4 },
        ],
      },
    ],
  },
  {
    id: "madd", title: "أحكام المدود",
    shortTitle: "المدود", label: "ـا",
    gradient: ["#00695C", "#00796B"],
    rules: [
      {
        name: "المد الطبيعي",
        iconName: "minus-circle-outline",
        accentColor: "#00695C", bgColor: "#E0F2F1",
        description: "مد حرف العلة (ا، و، ي) بشرط ألّا يعقبها همز أو سكون — مقداره حركتان. هو أساس المدود كلّها.",
        note: "الأصل الثابت — حركتان بلا زيادة ولا نقصان",
        letters: "ا  و  ي",
        lettersDesc: "حروف المد الثلاثة بلا همز أو سكون بعدها",
        examples: [
          { arabic: "قَالَ",    highlight: "قَا", ruleLabel: "٢ حركتان", surahId: 2,   ayahInSurah: 30, wordIdx: 1 },
          { arabic: "يَقُولُ", highlight: "قُو", ruleLabel: "٢ حركتان", surahId: 2,   ayahInSurah: 8,  wordIdx: 4 },
          { arabic: "قِيلَ",   highlight: "قِي", ruleLabel: "٢ حركتان", surahId: 2,   ayahInSurah: 11, wordIdx: 2 },
        ],
      },
      {
        name: "المد المتصل",
        iconName: "arrow-up-bold-circle-outline",
        accentColor: "#2E7D32", bgColor: "#E8F5E9",
        description: "إذا جاءت همزة بعد حرف المد في نفس الكلمة — واجب مقداره ٤ أو ٥ حركات ولا يجوز تقصيره.",
        note: "الهمزة في نفس الكلمة = مد واجب — لا اختيار",
        letters: "همزة بعد حرف المد (في كلمة واحدة)",
        lettersDesc: "مثل: جَاءَ / السَّمَاءِ / يَشَاءُ",
        examples: [
          { arabic: "اقْرَأْ",     highlight: "رَأْ",  ruleLabel: "٤ - ٥ حركات", surahId: 96, ayahInSurah: 1, wordIdx: 1 },
          { arabic: "السَّمَاءِ",  highlight: "مَاءِ", ruleLabel: "٤ - ٥ حركات", surahId: 2,  ayahInSurah: 22, wordIdx: 10 },
        ],
      },
      {
        name: "المد المنفصل",
        iconName: "arrow-expand-horizontal",
        accentColor: "#1565C0", bgColor: "#E3F2FD",
        description: "إذا جاءت همزة بعد حرف المد في كلمة منفصلة — جائز مقداره ٢ حتى ٥ حركات حسب رواية القارئ.",
        note: "الهمزة في كلمة منفصلة = جائز — يمكن تطويله أو تقصيره",
        letters: "همزة في كلمة تلي المد",
        lettersDesc: "مثل: يَا أَيُّهَا / بِمَا أُنزِلَ",
        examples: [
          { arabic: "يَا أَيُّهَا",  highlight: "يَا",  ruleLabel: "٢ - ٥ حركات", surahId: 2, ayahInSurah: 21, wordIdx: 1 },
          { arabic: "بِمَا أُنزِلَ", highlight: "بِمَا", ruleLabel: "٢ - ٥ حركات", surahId: 2, ayahInSurah: 4,  wordIdx: 3 },
        ],
      },
      {
        name: "مد البدل",
        iconName: "cached",
        accentColor: "#00695C", bgColor: "#E0F2F1",
        description: "همزة تقع قبل حرف مد أصله همزة ساكنة — مقداره حركتان في الغالب. مثل: آدَمُ، آمَنُوا، إِيمَانًا.",
        note: "الهمزة قبل المد — أصل المد همزة ساكنة تحوّلت",
        letters: "إِيمَانًا  ·  آدَمُ  ·  أُوتُوا",
        lettersDesc: "همزة ممدودة في أول الكلمة",
        examples: [
          { arabic: "آمَنُوا", highlight: "آ", ruleLabel: "٢ حركتان", surahId: 2, ayahInSurah: 9, wordIdx: 4 },
        ],
      },
      {
        name: "المد العارض للسكون",
        iconName: "pause-circle-outline",
        accentColor: "#EF6C00", bgColor: "#FFF8E1",
        description: "عند الوقف على كلمة آخرها حرف مد أو لين — يجوز المد ٢ أو ٤ أو ٦ حركات.",
        note: "عند الوقف فقط — الحركات ٢ أو ٤ أو ٦، لك الاختيار",
        letters: "حرف مد أو لين قبل سكون الوقف",
        lettersDesc: "عند الوقف — مثل: نَسْتَعِينُ / ٱلرَّحِيمِ",
        examples: [
          { arabic: "نَسْتَعِينُ", highlight: "عِينُ", ruleLabel: "٢-٤-٦ عند الوقف", surahId: 1, ayahInSurah: 5, wordIdx: 4 },
          { arabic: "ٱلرَّحِيمِ",  highlight: "حِيمِ", ruleLabel: "٢-٤-٦ عند الوقف", surahId: 1, ayahInSurah: 3, wordIdx: 2 },
        ],
      },
      {
        name: "مد اللين",
        iconName: "waves",
        accentColor: "#4CAF50", bgColor: "#F1F8E9",
        description: "الواو أو الياء الساكنتان المفتوح ما قبلهما عند وجود سكون بعدهما — مقداره ٢ أو ٤ أو ٦ عند الوقف.",
        note: "واو أو ياء هادئة تسبقها فتحة — تمتد برفق عند الوقف",
        letters: "خَوْف  ·  بَيْت",
        lettersDesc: "الواو أو الياء الساكنتان المفتوح ما قبلهما",
        examples: [
          { arabic: "خَوْفٍ", highlight: "خَوْ", ruleLabel: "لين — ٢ إلى ٦", surahId: 106, ayahInSurah: 4, wordIdx: 7 },
        ],
      },
      {
        name: "المد اللازم",
        iconName: "lock-outline",
        accentColor: "#6A1B9A", bgColor: "#F3E5F5",
        description: "إذا جاء بعد حرف المد سكون أصلي في نفس الكلمة — واجب مقداره ٦ حركات دائمًا بلا استثناء.",
        note: "ست حركات ثابتة لا تتغير أبدًا — الأقوى والأطول",
        letters: "سكون أصلي بعد حرف المد",
        lettersDesc: "مثل: دَابَّة / الصَّاخَّة",
        examples: [
          { arabic: "الصَّاخَّةُ", highlight: "اخَّ", ruleLabel: "٦ حركات ثابتة", surahId: 80, ayahInSurah: 33, wordIdx: 3 },
        ],
      },
    ],
  },
  {
    id: "makhraj", title: "مخارج الحروف والصفات",
    shortTitle: "المخارج", label: "خج",
    gradient: ["#6A1B9A", "#7B1FA2"],
    rules: [
      {
        name: "حروف الجوف",
        iconName: "circle-outline",
        accentColor: "#00695C", bgColor: "#E0F2F1",
        description: "مخرجها الجوف — الفراغ الداخلي للفم والحلق. وهي حروف المد الثلاثة الممدودة.",
        note: "تخرج من الفراغ الكبير داخل الفم — مثل الهواء الحر",
        letters: "ا  و  ي",
        lettersDesc: "الألف المدية · الواو الساكنة المضموم ما قبلها · الياء الساكنة المكسور ما قبلها",
        examples: [
          { arabic: "قَالُوا", highlight: "قَالُوا", ruleLabel: "جوف", surahId: 2, ayahInSurah: 11, wordIdx: 8 },
        ],
      },
      {
        name: "الحروف الحلقية",
        iconName: "microphone-outline",
        accentColor: "#B71C1C", bgColor: "#FFEBEE",
        description: "تخرج من الحلق وهي ستة حروف على ثلاثة مخارج: أقصى الحلق (ء ه)، وسطه (ع ح)، أدناه (غ خ).",
        note: "ضع يدك على رقبتك وانطق هذه الحروف — تشعر باهتزاز الحلق",
        letters: "ء  ه  —  ع  ح  —  غ  خ",
        lettersDesc: "أقصى الحلق · وسط الحلق · أدنى الحلق",
        examples: [
          { arabic: "ٱلْحَمْدُ", highlight: "حَـ",  ruleLabel: "وسط الحلق", surahId: 1,   ayahInSurah: 2, wordIdx: 1 },
          { arabic: "قُلْ أَعُوذُ", highlight: "أَعُوذُ", ruleLabel: "أقصى الحلق", surahId: 113, ayahInSurah: 1, wordIdx: 2 },
        ],
      },
      {
        name: "حروف اللسان",
        iconName: "text-recognition",
        accentColor: "#1565C0", bgColor: "#E3F2FD",
        description: "تخرج من اللسان وهي ثمانية عشر حرفًا موزعة على عشرة مخارج مختلفة.",
        note: "اللسان يعمل بجد — ١٨ حرفًا في ١٠ مخارج مختلفة",
        letters: "ق  ك  ج  ش  ي  ض  ل  ن  ر  ط  د  ت  ص  ز  س  ظ  ذ  ث",
        lettersDesc: "١٨ حرفًا · ١٠ مخارج من اللسان",
        examples: [
          { arabic: "قُلْ",      highlight: "قُ",   ruleLabel: "أقصى اللسان", surahId: 112, ayahInSurah: 1, wordIdx: 1 },
          { arabic: "ٱلنَّاسِ", highlight: "نَّ",  ruleLabel: "طرف اللسان",  surahId: 114, ayahInSurah: 1, wordIdx: 4 },
        ],
      },
      {
        name: "الحروف الشفوية",
        iconName: "account-voice",
        accentColor: "#2E7D32", bgColor: "#E8F5E9",
        description: "تخرج من الشفتين وهي أربعة حروف. الفاء: الشفة السفلى مع الثنايا العليا. و ب م: الشفتان معًا.",
        note: "ضع إصبعك على شفتيك وانطق هذه الحروف — تشعر بالحركة",
        letters: "ف  —  و  ب  م",
        lettersDesc: "الفاء · الواو والباء والميم",
        examples: [
          { arabic: "بِسْمِ", highlight: "بِـ", ruleLabel: "الشفتان", surahId: 1, ayahInSurah: 1, wordIdx: 1 },
        ],
      },
      {
        name: "الغنة — الخيشوم",
        iconName: "tune-vertical-variant",
        accentColor: "#E65100", bgColor: "#FFF3E0",
        description: "الخيشوم هو تجويف الأنف — مصدر صوت الغنة في النون والميم المشددتين والساكنتين.",
        note: "أمسك أنفك وانطق الميم أو النون — هل تشعر بالاهتزاز؟ هذه الغنة",
        letters: "ن  م  (المشددتان والساكنتان)",
        lettersDesc: "الغنة في النون والميم",
        examples: [
          { arabic: "إِنَّ",  highlight: "نَّ", ruleLabel: "غنة مشددة", surahId: 2,  ayahInSurah: 6, wordIdx: 1 },
          { arabic: "ثُمَّ",  highlight: "مَّ", ruleLabel: "غنة مشددة", surahId: 2,  ayahInSurah: 28, wordIdx: 1 },
        ],
      },
    ],
  },
];

// ── ExampleChip ───────────────────────────────────────────────────────────────
function ExampleChip({
  ex, accentColor, bgColor,
}: { ex: TajweedExample; accentColor: string; bgColor: string }) {
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");

  const handlePlay = async () => {
    if (state === "loading") return;
    if (state === "playing") {
      await stopLearnAudio();
      setState("idle");
      return;
    }
    setState("loading");
    await playSingleExampleWord(ex.surahId, ex.ayahInSurah, ex.wordIdx, () => setState("idle"));
    setState("playing");
  };

  const idx = ex.arabic.indexOf(ex.highlight);

  return (
    <View style={[chipStyles.wrap, { backgroundColor: bgColor, borderColor: accentColor + "40" }]}>
      <Text style={chipStyles.arabic}>
        {idx === -1 ? (
          ex.arabic
        ) : (
          <>
            {ex.arabic.slice(0, idx)}
            <Text style={[chipStyles.hilite, { color: accentColor }]}>{ex.highlight}</Text>
            {ex.arabic.slice(idx + ex.highlight.length)}
          </>
        )}
      </Text>
      <View style={chipStyles.footer}>
        <Text style={[chipStyles.label, { color: accentColor, borderColor: accentColor }]}>
          {ex.ruleLabel}
        </Text>
        <Pressable
          onPress={handlePlay}
          style={[
            chipStyles.playBtn,
            {
              backgroundColor: state === "playing" ? accentColor : "transparent",
              borderColor: accentColor,
            },
          ]}
        >
          {state === "loading" ? (
            <Feather name="rotate-cw" size={12} color={accentColor} />
          ) : (
            <Feather
              name={state === "playing" ? "pause" : "play"}
              size={12}
              color={state === "playing" ? "#fff" : accentColor}
            />
          )}
        </Pressable>
      </View>
    </View>
  );
}

const chipStyles = StyleSheet.create({
  wrap:    { borderRadius: 12, padding: 12, gap: 8, borderWidth: 1 },
  arabic:  { fontSize: 20, lineHeight: 34, fontWeight: "400", textAlign: "right", writingDirection: "rtl", color: "#1A1A1A" },
  hilite:  { fontSize: 20, lineHeight: 34, fontWeight: "800" },
  footer:  { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 8 },
  label:   { fontSize: 11, fontWeight: "700", borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  playBtn: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
});

// ── RuleCard ──────────────────────────────────────────────────────────────────
function RuleCard({ rule }: { rule: TajweedRule }) {
  const [open, setOpen] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;

  const toggle = () => {
    Animated.spring(anim, { toValue: open ? 0 : 1, useNativeDriver: true, tension: 60, friction: 9 }).start();
    setOpen((v) => !v);
  };

  const rot = anim.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] });

  return (
    <View style={[ruleStyles.card, { borderColor: rule.accentColor + "40" }]}>
      {/* ── Header ── */}
      <Pressable onPress={toggle} style={({ pressed }) => [ruleStyles.header, { backgroundColor: rule.accentColor + (pressed ? "22" : "14") }]}>
        <View style={ruleStyles.headerLeft}>
          <View style={[ruleStyles.iconBox, { backgroundColor: rule.accentColor }]}>
            <MaterialCommunityIcons name={rule.iconName as any} size={18} color="#fff" />
          </View>
          <Text style={[ruleStyles.name, { color: rule.accentColor }]}>{rule.name}</Text>
        </View>
        <Animated.View style={{ transform: [{ rotate: rot }] }}>
          <Feather name="chevron-down" size={18} color={rule.accentColor} />
        </Animated.View>
      </Pressable>

      {/* ── Body ── */}
      {open && (
        <View style={ruleStyles.body}>
          {/* Memory aid */}
          <View style={[ruleStyles.noteBox, { backgroundColor: rule.bgColor }]}>
            <MaterialCommunityIcons name="lightbulb-outline" size={15} color={rule.accentColor} />
            <Text style={[ruleStyles.note, { color: rule.accentColor }]}>{rule.note}</Text>
          </View>

          {/* Full description */}
          <Text style={ruleStyles.desc}>{rule.description}</Text>

          {/* Letters */}
          <View style={[ruleStyles.lettersBox, { backgroundColor: rule.accentColor + "10", borderColor: rule.accentColor + "40" }]}>
            <Text style={[ruleStyles.letters, { color: rule.accentColor }]}>{rule.letters}</Text>
            <Text style={[ruleStyles.lettersDesc, { color: rule.accentColor + "BB" }]}>{rule.lettersDesc}</Text>
          </View>

          {/* Examples */}
          {rule.examples.length > 0 && (
            <View style={ruleStyles.examplesSection}>
              <View style={ruleStyles.examplesHeader}>
                <MaterialCommunityIcons name="headphones" size={13} color={rule.accentColor} />
                <Text style={[ruleStyles.examplesTitle, { color: rule.accentColor }]}>
                  أمثلة بصوت الشيخ الحصري — كلمة واحدة فقط
                </Text>
              </View>
              {rule.examples.map((ex, i) => (
                <ExampleChip key={i} ex={ex} accentColor={rule.accentColor} bgColor={rule.bgColor} />
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const ruleStyles = StyleSheet.create({
  card:           { borderRadius: 14, borderWidth: 1.5, overflow: "hidden", marginBottom: 10 },
  header:         { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 14, paddingHorizontal: 14 },
  headerLeft:     { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  iconBox:        { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  name:           { fontSize: 15, fontWeight: "800", flex: 1, textAlign: "right" },
  body:           { padding: 14, gap: 12 },
  noteBox:        { flexDirection: "row", alignItems: "flex-start", gap: 8, borderRadius: 10, padding: 12 },
  note:           { fontSize: 14, fontWeight: "600", flex: 1, textAlign: "right", lineHeight: 22 },
  desc:           { fontSize: 13, lineHeight: 22, textAlign: "right", color: "#333" },
  lettersBox:     { borderRadius: 12, borderWidth: 1, paddingVertical: 12, paddingHorizontal: 16, alignItems: "center", gap: 4 },
  letters:        { fontSize: 18, fontWeight: "800", textAlign: "center", letterSpacing: 6 },
  lettersDesc:    { fontSize: 11, fontWeight: "500", textAlign: "center" },
  examplesSection: { gap: 8 },
  examplesHeader:  { flexDirection: "row", alignItems: "center", gap: 6, justifyContent: "flex-end" },
  examplesTitle:   { fontSize: 12, fontWeight: "700" },
});

// ── Tab bar ───────────────────────────────────────────────────────────────────
function TabBar({
  categories, activeIdx, onSelect,
}: { categories: TajweedCategory[]; activeIdx: number; onSelect: (i: number) => void }) {
  return (
    <View style={tabStyles.container}>
      {categories.map((cat, i) => {
        const active = activeIdx === i;
        return (
          <Pressable
            key={cat.id}
            onPress={() => onSelect(i)}
            style={({ pressed }) => [tabStyles.tab, { opacity: pressed ? 0.75 : 1 }]}
          >
            <Text style={[tabStyles.tabLabel, { fontSize: 16, color: active ? cat.gradient[0] : "#666", fontWeight: active ? "800" : "500" }]}>
              {cat.label}
            </Text>
            <Text style={[tabStyles.tabSub, { color: active ? cat.gradient[0] : "#999", fontWeight: active ? "700" : "400" }]}>
              {cat.shortTitle}
            </Text>
            {active && <View style={[tabStyles.indicator, { backgroundColor: cat.gradient[0] }]} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const tabStyles = StyleSheet.create({
  container: { flexDirection: "row", backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: "#E8E8E8" },
  tab:       { flex: 1, alignItems: "center", paddingTop: 9, paddingBottom: 8, gap: 2, position: "relative" },
  tabLabel:  { textAlign: "center" },
  tabSub:    { fontSize: 10, textAlign: "center" },
  indicator: { position: "absolute", bottom: 0, left: 6, right: 6, height: 3, borderRadius: 2 },
});

// ── Feature cards ─────────────────────────────────────────────────────────────
const FEATURES = [
  { title: "تصحيح التلاوة",  subtitle: "تلاوة صوتية وتصحيح فوري",    iconName: "microphone-outline",   path: "/quran/correction", colors: ["#E65100", "#FF8F00"] as [string, string] },
  { title: "حفظ القرآن",     subtitle: "المصحف الفارغ — اختبر حفظك", iconName: "book-open-page-variant", path: "/quran/memorize",   colors: ["#1565C0", "#1976D2"] as [string, string] },
];

// ── Main Screen ────────────────────────────────────────────────────────────────
export default function LearnScreen() {
  const colors = useColors();
  const t      = useTranslations();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 60 : insets.top;

  const [activeTab, setActiveTab] = useState(0);
  const activeCat = TAJWEED[activeTab];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* ── Gradient header ── */}
      <LinearGradient
        colors={activeCat.gradient}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: topPad + 10 }]}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerIconWrap}>
            <MaterialCommunityIcons name="book-education-outline" size={28} color="#fff" />
          </View>
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>{t.learnTitle}</Text>
            <Text style={styles.headerSub} numberOfLines={1}>{activeCat.title}</Text>
          </View>
        </View>
      </LinearGradient>

      {/* ── Tab bar ── */}
      <TabBar categories={TAJWEED} activeIdx={activeTab} onSelect={setActiveTab} />

      {/* ── Scrollable content ── */}
      <ScrollView
        key={activeTab}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Feature cards — only on first tab */}
        {activeTab === 0 && (
          <View style={styles.featureSection}>
            {FEATURES.map((f) => (
              <Pressable
                key={f.path}
                onPress={() => router.push(f.path as never)}
                style={({ pressed }) => [styles.featureCard, { opacity: pressed ? 0.88 : 1 }]}
              >
                <LinearGradient colors={f.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.featureGrad}>
                  <View style={styles.featureIconWrap}>
                    <MaterialCommunityIcons name={f.iconName as any} size={24} color="#fff" />
                  </View>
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

        {/* Category overview */}
        <View style={[styles.catCard, { backgroundColor: activeCat.gradient[0] + "12", borderColor: activeCat.gradient[0] + "30" }]}>
          <View style={styles.catCardRow}>
            <View style={[styles.catIconWrap, { backgroundColor: activeCat.gradient[0] }]}>
              <MaterialCommunityIcons name="book-open-variant" size={18} color="#fff" />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.catTitle, { color: activeCat.gradient[0] }]}>{activeCat.title}</Text>
              <Text style={[styles.catCount, { color: activeCat.gradient[0] + "AA" }]}>
                {activeCat.rules.length} أحكام · اضغط لتفصيل الحكم والأمثلة المصوّتة
              </Text>
            </View>
          </View>
        </View>

        {/* Rule cards */}
        {activeCat.rules.map((rule, i) => <RuleCard key={i} rule={rule} />)}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container:     { flex: 1 },
  header:        { paddingHorizontal: 20, paddingBottom: 16 },
  headerRow:     { flexDirection: "row", alignItems: "center", gap: 12 },
  headerIconWrap:{ width: 46, height: 46, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  headerText:    { flex: 1, gap: 2 },
  headerTitle:   { fontSize: 22, fontWeight: "800", color: "#fff" },
  headerSub:     { fontSize: 12, color: "rgba(255,255,255,0.82)" },
  scroll:        { paddingHorizontal: 14, paddingTop: 14 },
  featureSection:{ gap: 8, marginBottom: 14 },
  featureCard:   { borderRadius: 16, overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.12, shadowRadius: 6, elevation: 3 },
  featureGrad:   { flexDirection: "row", alignItems: "center", paddingVertical: 14, paddingHorizontal: 14, gap: 12 },
  featureIconWrap:{ width: 40, height: 40, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  featureTitle:  { fontSize: 15, fontWeight: "800", color: "#fff" },
  featureSub:    { fontSize: 11, color: "rgba(255,255,255,0.8)" },
  catCard:       { borderRadius: 14, borderWidth: 1.5, padding: 14, marginBottom: 12 },
  catCardRow:    { flexDirection: "row", alignItems: "center", gap: 12 },
  catIconWrap:   { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  catTitle:      { fontSize: 15, fontWeight: "800", textAlign: "right" },
  catCount:      { fontSize: 12, textAlign: "right" },
});
