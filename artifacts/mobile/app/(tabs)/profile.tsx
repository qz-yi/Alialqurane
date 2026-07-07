import AvatarModal, { PRESET_AVATARS } from "@/components/AvatarModal";
import { useApp, type AvatarData, type AppBg } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { useTranslations } from "@/hooks/useTranslations";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// ── Preset wallpapers ─────────────────────────────────────────────────────────
const WALLPAPER_PRESETS: Array<{ id: string; nameAr: string; gradient: [string, string] }> = [
  { id: "kaaba",   nameAr: "الكعبة المشرفة",           gradient: ["#0f0c29", "#302b63"] },
  { id: "medina",  nameAr: "المسجد النبوي",             gradient: ["#1a3a1a", "#2d6a4f"] },
  { id: "ali",     nameAr: "ضريح الإمام علي",          gradient: ["#3d1a00", "#7a3b0a"] },
  { id: "hussain", nameAr: "ضريح الإمام الحسين",       gradient: ["#3d0000", "#7a0000"] },
  { id: "abbas",   nameAr: "ضريح أبو الفضل العباس",    gradient: ["#00142b", "#003366"] },
  { id: "emerald", nameAr: "الطبيعة الخضراء",           gradient: ["#065F46", "#064E3B"] },
  { id: "night",   nameAr: "السماء الليلية",            gradient: ["#0a0a1f", "#1a1a4e"] },
  { id: "dawn",    nameAr: "الفجر",                    gradient: ["#6b2737", "#c06c3c"] },
];

function AvatarDisplay({ avatar, userName, size = 78 }: { avatar: AvatarData | null; userName: string; size?: number }) {
  const colors = useColors();

  if (avatar?.type === "custom") {
    return (
      <Image
        source={{ uri: avatar.uri }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    );
  }
  if (avatar?.type === "preset") {
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: avatar.bg, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontSize: size * 0.42, fontWeight: "700", color: avatar.textColor }}>
          {avatar.letter}
        </Text>
      </View>
    );
  }
  const defaultLetter = (userName || "م")[0];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontSize: size * 0.42, fontWeight: "700", color: colors.primary }}>
        {defaultLetter}
      </Text>
    </View>
  );
}

export default function ProfileScreen() {
  const colors = useColors();
  const t = useTranslations();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    isDark, toggleDarkMode,
    language, setLanguage,
    userName, setUserName,
    avatar, setAvatar,
    dailyStreak, lastReadDate,
    appBg, setAppBg,
  } = useApp();

  const [editingName,         setEditingName]         = useState(false);
  const [nameInput,           setNameInput]           = useState(userName);
  const [avatarModalVisible,  setAvatarModalVisible]  = useState(false);

  const today     = new Date().toISOString().split("T")[0];
  const readToday = lastReadDate === today;
  const topPad    = Platform.OS === "web" ? 67 : insets.top;

  const saveUserName = () => {
    setUserName(nameInput.trim() || "مسلم");
    setEditingName(false);
  };

  const handleAvatarSelect = async (data: AvatarData) => {
    await setAvatar(data);
  };

  const handlePickCustomBg = async () => {
    if (Platform.OS === "web") {
      Alert.alert("غير متاح", "اختيار الصور متاح على التطبيق المحمول فقط.");
      return;
    }
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("الإذن مرفوض", "يجب منح إذن الوصول إلى الصور لاستخدام هذه الميزة.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      await setAppBg({ type: "custom", uri: result.assets[0].uri });
    }
  };

  const handleSelectPreset = async (preset: typeof WALLPAPER_PRESETS[0]) => {
    const isActive = appBg?.type === "preset" && appBg.id === preset.id;
    if (isActive) {
      await setAppBg(null); // Deselect = reset to default
    } else {
      await setAppBg({ type: "preset", id: preset.id, colors: preset.gradient });
    }
  };

  const handleRemoveBg = async () => {
    await setAppBg(null);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border, backgroundColor: colors.background }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>{t.profileTitle}</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={[colors.gradientStart, colors.gradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.profileCard}
        >
          <Pressable
            onPress={() => setAvatarModalVisible(true)}
            style={({ pressed }) => [styles.avatarTap, { opacity: pressed ? 0.85 : 1 }]}
          >
            <View style={styles.avatarRing}>
              <AvatarDisplay avatar={avatar} userName={userName} size={74} />
            </View>
            <View style={styles.editBadge}>
              <Feather name="camera" size={11} color="#FFFFFF" />
            </View>
          </Pressable>

          {editingName ? (
            <View style={styles.nameEditRow}>
              <TextInput
                value={nameInput}
                onChangeText={setNameInput}
                style={[styles.nameInput, { borderColor: "rgba(255,255,255,0.5)", backgroundColor: "rgba(255,255,255,0.15)", color: "#FFFFFF" }]}
                placeholder={t.addName}
                placeholderTextColor="rgba(255,255,255,0.6)"
                textAlign="right"
                autoFocus
                onSubmitEditing={saveUserName}
              />
              <Pressable onPress={saveUserName} style={styles.saveBtn}>
                <Text style={styles.saveBtnText}>{t.save}</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={() => { setNameInput(userName); setEditingName(true); }} style={styles.nameRow}>
              <Text style={styles.userNameWhite}>{userName || t.addName}</Text>
              <Feather name="edit-2" size={14} color="rgba(255,255,255,0.7)" />
            </Pressable>
          )}

          <Text style={styles.bismillahWhite}>بسم الله الرحمن الرحيم</Text>
        </LinearGradient>

        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: colors.streakGoldBg, borderColor: colors.streakGold + "40", shadowColor: colors.streakGold, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 3 }]}>
            <Feather name="zap" size={22} color={colors.streakGold} />
            <Text style={[styles.statValue, { color: colors.streakGold }]}>{dailyStreak}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{t.streakLabel}</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: readToday ? colors.secondary : colors.muted, borderColor: readToday ? colors.primary + "40" : colors.border, shadowColor: colors.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 2 }]}>
            <Feather name="check-circle" size={22} color={readToday ? colors.primary : colors.mutedForeground} />
            <Text style={[styles.statValue, { color: readToday ? colors.primary : colors.mutedForeground }]}>
              {readToday ? "✓" : "–"}
            </Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{t.readToday}</Text>
          </View>
        </View>

        {/* ── Background Customization Section ── */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHeaderRow}>
            <Feather name="image" size={16} color={colors.primary} />
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>تغيير خلفية التطبيق</Text>
          </View>

          {/* Current background indicator */}
          {appBg && (
            <View style={[styles.activeBgRow, { borderTopColor: colors.border }]}>
              {appBg.type === "preset" ? (
                <>
                  <LinearGradient colors={appBg.colors} style={styles.activeBgSwatch} />
                  <Text style={[styles.activeBgLabel, { color: colors.foreground }]}>
                    {WALLPAPER_PRESETS.find(p => p.id === appBg.id)?.nameAr ?? "خلفية مخصصة"}
                  </Text>
                </>
              ) : (
                <>
                  <Image source={{ uri: appBg.uri }} style={styles.activeBgSwatch} />
                  <Text style={[styles.activeBgLabel, { color: colors.foreground }]}>صورة مخصصة</Text>
                </>
              )}
              <Pressable onPress={handleRemoveBg} style={[styles.removeBgBtn, { borderColor: colors.border }]}>
                <Feather name="x" size={13} color={colors.mutedForeground} />
                <Text style={[styles.removeBgText, { color: colors.mutedForeground }]}>إزالة</Text>
              </Pressable>
            </View>
          )}

          {/* Preset grid */}
          <View style={[styles.wallpaperGrid, { borderTopColor: colors.border }]}>
            {WALLPAPER_PRESETS.map((preset) => {
              const isActive = appBg?.type === "preset" && appBg.id === preset.id;
              return (
                <Pressable
                  key={preset.id}
                  onPress={() => handleSelectPreset(preset)}
                  style={[
                    styles.wallpaperCell,
                    isActive && { borderColor: colors.primary, borderWidth: 2.5 },
                  ]}
                >
                  <LinearGradient colors={preset.gradient} style={styles.wallpaperGradient}>
                    {isActive && (
                      <View style={styles.activeCheck}>
                        <Feather name="check" size={12} color="#fff" />
                      </View>
                    )}
                  </LinearGradient>
                  <Text style={[styles.wallpaperName, { color: colors.foreground }]} numberOfLines={1}>
                    {preset.nameAr}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Custom image picker */}
          <Pressable
            onPress={handlePickCustomBg}
            style={({ pressed }) => [
              styles.customBgBtn,
              { backgroundColor: colors.secondary, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Feather name="upload" size={16} color={colors.primary} />
            <Text style={[styles.customBgText, { color: colors.primary }]}>
              اختر صورة من معرض الصور
            </Text>
          </Pressable>
        </View>

        {/* Settings */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground, paddingHorizontal: 16, paddingVertical: 12 }]}>{t.settings}</Text>

          <View style={[styles.settingRow, { borderTopColor: colors.border }]}>
            <Switch
              value={isDark}
              onValueChange={toggleDarkMode}
              trackColor={{ false: colors.muted, true: colors.primary + "80" }}
              thumbColor={isDark ? colors.primary : colors.card}
            />
            <View style={styles.settingInfo}>
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>{t.darkMode}</Text>
              <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>
                {isDark ? t.darkModeOn : t.darkModeOff}
              </Text>
            </View>
            <Feather name={isDark ? "moon" : "sun"} size={18} color={colors.primary} />
          </View>

          <View style={[styles.settingRow, { borderTopColor: colors.border }]}>
            <View style={styles.langToggleRow}>
              <Pressable
                onPress={() => setLanguage("ar")}
                style={[styles.langOption, { backgroundColor: language === "ar" ? colors.primary : colors.muted, borderColor: language === "ar" ? colors.primary : colors.border }]}
              >
                <Text style={[styles.langOptionText, { color: language === "ar" ? "#FFFFFF" : colors.mutedForeground }]}>عربي</Text>
              </Pressable>
              <Pressable
                onPress={() => setLanguage("en")}
                style={[styles.langOption, { backgroundColor: language === "en" ? colors.primary : colors.muted, borderColor: language === "en" ? colors.primary : colors.border }]}
              >
                <Text style={[styles.langOptionText, { color: language === "en" ? "#FFFFFF" : colors.mutedForeground }]}>EN</Text>
              </Pressable>
            </View>
            <View style={styles.settingInfo}>
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>{t.language}</Text>
              <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>{t.langName}</Text>
            </View>
            <Feather name="globe" size={18} color={colors.primary} />
          </View>
        </View>

        {/* Offline Quran */}
        <Pressable
          onPress={() => router.push("/offline-quran")}
          style={({ pressed }) => [styles.dedicationBtn, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.85 : 1, shadowColor: colors.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 }]}
        >
          <View style={styles.dedicationContent}>
            <View style={styles.dedicationText}>
              <Text style={[styles.dedicationTitle, { color: colors.primary }]}>القرآن بدون إنترنت</Text>
              <Text style={[styles.dedicationDesc, { color: colors.mutedForeground }]}>تحميل التلاوة للاستماع في أي وقت</Text>
            </View>
            <LinearGradient colors={[colors.gradientStart, colors.gradientEnd]} style={styles.dedicationIcon}>
              <Feather name="download-cloud" size={18} color="#FFFFFF" />
            </LinearGradient>
          </View>
        </Pressable>

        <Pressable
          onPress={() => router.push("/splash")}
          style={({ pressed }) => [styles.dedicationBtn, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.85 : 1, shadowColor: colors.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 }]}
        >
          <View style={styles.dedicationContent}>
            <View style={styles.dedicationText}>
              <Text style={[styles.dedicationTitle, { color: colors.primary }]}>{t.dedication}</Text>
              <Text style={[styles.dedicationDesc, { color: colors.mutedForeground }]}>{t.dedicationDesc}</Text>
            </View>
            <LinearGradient colors={[colors.gradientStart, colors.gradientEnd]} style={styles.dedicationIcon}>
              <Feather name="heart" size={18} color="#FFFFFF" />
            </LinearGradient>
          </View>
        </Pressable>

        <View style={[styles.aboutCard, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.primary, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 6, elevation: 1 }]}>
          <Text style={[styles.aboutTitle, { color: colors.foreground }]}>{t.about}</Text>
          <Text style={[styles.aboutText, { color: colors.mutedForeground }]}>{t.aboutText}</Text>
          <View style={[styles.versionRow, { borderTopColor: colors.border }]}>
            <Text style={[styles.versionText, { color: colors.mutedForeground }]}>{t.version}</Text>
            <View style={[styles.dot, { backgroundColor: colors.primary }]} />
          </View>
        </View>
      </ScrollView>

      <AvatarModal
        visible={avatarModalVisible}
        current={avatar}
        onSelect={handleAvatarSelect}
        onClose={() => setAvatarModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header:    { paddingHorizontal: 20, paddingBottom: 14, borderBottomWidth: 1 },
  headerTitle: { fontSize: 26, fontWeight: "700", textAlign: "right" },
  content:   { paddingHorizontal: 16, paddingTop: 16, gap: 16 },

  profileCard:   { borderRadius: 24, padding: 24, alignItems: "center", gap: 12, shadowColor: "#065F46", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.25, shadowRadius: 16, elevation: 8 },
  avatarTap:     { position: "relative" },
  avatarRing:    { width: 84, height: 84, borderRadius: 42, borderWidth: 3, borderColor: "rgba(255,255,255,0.5)", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  editBadge:     { position: "absolute", bottom: 0, right: 0, width: 26, height: 26, borderRadius: 13, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#FFFFFF" },
  nameRow:       { flexDirection: "row", alignItems: "center", gap: 8 },
  userNameWhite: { fontSize: 22, fontWeight: "700", color: "#FFFFFF" },
  nameEditRow:   { flexDirection: "row", alignItems: "center", gap: 8, width: "100%", justifyContent: "center" },
  nameInput:     { flex: 1, fontSize: 17, borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  saveBtn:       { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.25)" },
  saveBtnText:   { fontSize: 15, fontWeight: "700", color: "#FFFFFF" },
  bismillahWhite:{ fontSize: 13, color: "rgba(255,255,255,0.75)" },

  statsRow:  { flexDirection: "row", gap: 12 },
  statCard:  { flex: 1, borderRadius: 18, borderWidth: 1, padding: 16, alignItems: "center", gap: 6 },
  statValue: { fontSize: 30, fontWeight: "800" },
  statLabel: { fontSize: 12, textAlign: "center" },

  // Background customization
  section:          { borderRadius: 20, borderWidth: 1, overflow: "hidden" },
  sectionHeaderRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 12, justifyContent: "flex-end" },
  sectionTitle:     { fontSize: 16, fontWeight: "700" },
  activeBgRow:      { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  activeBgSwatch:   { width: 36, height: 36, borderRadius: 8 },
  activeBgLabel:    { flex: 1, fontSize: 13, fontWeight: "600", textAlign: "right" },
  removeBgBtn:      { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1 },
  removeBgText:     { fontSize: 12 },
  wallpaperGrid:    { flexDirection: "row", flexWrap: "wrap", gap: 10, padding: 14, borderTopWidth: StyleSheet.hairlineWidth },
  wallpaperCell:    { width: "22%", alignItems: "center", gap: 4, borderRadius: 12, borderWidth: 1.5, borderColor: "transparent", overflow: "visible" },
  wallpaperGradient:{ width: "100%", aspectRatio: 1, borderRadius: 10, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  activeCheck:      { width: 22, height: 22, borderRadius: 11, backgroundColor: "rgba(255,255,255,0.3)", alignItems: "center", justifyContent: "center" },
  wallpaperName:    { fontSize: 9, textAlign: "center", lineHeight: 13 },
  customBgBtn:      { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginHorizontal: 14, marginBottom: 14, paddingVertical: 11, borderRadius: 12, borderWidth: 1 },
  customBgText:     { fontSize: 14, fontWeight: "600" },

  settingRow:       { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1, gap: 12 },
  settingInfo:      { flex: 1, alignItems: "flex-end", gap: 2 },
  settingLabel:     { fontSize: 16, fontWeight: "500" },
  settingDesc:      { fontSize: 12 },
  langToggleRow:    { flexDirection: "row", gap: 6 },
  langOption:       { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1.5 },
  langOptionText:   { fontSize: 13, fontWeight: "700" },

  dedicationBtn:     { borderRadius: 20, borderWidth: 1, padding: 16 },
  dedicationContent: { flexDirection: "row", alignItems: "center", gap: 12 },
  dedicationText:    { flex: 1, alignItems: "flex-end", gap: 4 },
  dedicationTitle:   { fontSize: 17, fontWeight: "700" },
  dedicationDesc:    { fontSize: 13, textAlign: "right" },
  dedicationIcon:    { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },

  aboutCard:    { borderRadius: 20, borderWidth: 1, padding: 16, gap: 10, alignItems: "flex-end" },
  aboutTitle:   { fontSize: 16, fontWeight: "700" },
  aboutText:    { fontSize: 14, lineHeight: 24, textAlign: "right" },
  versionRow:   { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 8, borderTopWidth: 1, paddingTop: 10, width: "100%" },
  versionText:  { fontSize: 12 },
  dot:          { width: 6, height: 6, borderRadius: 3 },
});
