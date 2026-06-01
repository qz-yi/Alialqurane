import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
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

export default function ProfileScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isDark, toggleDarkMode, userName, setUserName, dailyStreak, lastReadDate } = useApp();
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(userName);

  const today = new Date().toISOString().split("T")[0];
  const readToday = lastReadDate === today;
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const saveUserName = () => {
    setUserName(nameInput.trim() || "مسلم");
    setEditingName(false);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { paddingTop: topPad + 12, borderBottomColor: colors.border, backgroundColor: colors.background },
        ]}
      >
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>الملف الشخصي</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.profileCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.avatarRing, { borderColor: colors.primary + "50" }]}>
            <View style={[styles.avatarInner, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.avatarEmoji, { color: colors.primary }]}>
                {(userName || "م")[0]}
              </Text>
            </View>
          </View>

          {editingName ? (
            <View style={styles.nameEditRow}>
              <TextInput
                value={nameInput}
                onChangeText={setNameInput}
                style={[styles.nameInput, { color: colors.foreground, borderColor: colors.primary, backgroundColor: colors.secondary }]}
                placeholder="اسمك"
                placeholderTextColor={colors.mutedForeground}
                textAlign="right"
                autoFocus
                onSubmitEditing={saveUserName}
              />
              <Pressable onPress={saveUserName} style={[styles.saveBtn, { backgroundColor: colors.primary }]}>
                <Text style={[styles.saveBtnText, { color: colors.primaryForeground }]}>حفظ</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={() => { setNameInput(userName); setEditingName(true); }} style={styles.nameRow}>
              <Text style={[styles.userName, { color: colors.foreground }]}>
                {userName || "اضف اسمك"}
              </Text>
              <Feather name="edit-2" size={14} color={colors.mutedForeground} />
            </Pressable>
          )}

          <Text style={[styles.userLabel, { color: colors.mutedForeground }]}>بسم الله الرحمن الرحيم</Text>
        </View>

        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
            <View style={styles.statIcon}>
              <Feather name="zap" size={20} color={colors.primary} />
            </View>
            <Text style={[styles.statValue, { color: colors.foreground }]}>{dailyStreak}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>يوم متواصل</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
            <View style={styles.statIcon}>
              <Feather name="check-circle" size={20} color={readToday ? colors.primary : colors.mutedForeground} />
            </View>
            <Text style={[styles.statValue, { color: colors.foreground }]}>{readToday ? "✓" : "–"}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>قرأت اليوم</Text>
          </View>
        </View>

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>الإعدادات</Text>

          <View style={[styles.settingRow, { borderTopColor: colors.border }]}>
            <Switch
              value={isDark}
              onValueChange={toggleDarkMode}
              trackColor={{ false: colors.muted, true: colors.primary }}
              thumbColor={colors.primaryForeground}
            />
            <View style={styles.settingInfo}>
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>الوضع الليلي</Text>
              <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>
                {isDark ? "تفعيل" : "إيقاف"}
              </Text>
            </View>
            <Feather name={isDark ? "moon" : "sun"} size={18} color={colors.primary} />
          </View>

          <View style={[styles.settingRow, { borderTopColor: colors.border }]}>
            <View style={[styles.langBadge, { backgroundColor: colors.accent }]}>
              <Text style={[styles.langText, { color: colors.primary }]}>عربي</Text>
            </View>
            <View style={styles.settingInfo}>
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>اللغة</Text>
              <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>العربية</Text>
            </View>
            <Feather name="globe" size={18} color={colors.mutedForeground} />
          </View>
        </View>

        <Pressable
          onPress={() => router.push("/splash")}
          style={({ pressed }) => [
            styles.dedicationBtn,
            {
              backgroundColor: colors.secondary,
              borderColor: colors.primary + "40",
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <View style={styles.dedicationContent}>
            <View style={styles.dedicationText}>
              <Text style={[styles.dedicationTitle, { color: colors.primary }]}>إهداء المشروع</Text>
              <Text style={[styles.dedicationDesc, { color: colors.mutedForeground }]}>
                رحم الله محمد مسلم عبدعلي
              </Text>
            </View>
            <View style={[styles.dedicationIcon, { backgroundColor: colors.primary + "20" }]}>
              <Feather name="heart" size={20} color={colors.primary} />
            </View>
          </View>
        </Pressable>

        <View style={[styles.aboutCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.aboutTitle, { color: colors.foreground }]}>عن التطبيق</Text>
          <Text style={[styles.aboutText, { color: colors.mutedForeground }]}>
            تطبيق القرآن الكريم والأذكار — مرافق روحاني يومي يجمع بين تلاوة القرآن وأذكار الصباح والمساء وأدعية السنة النبوية.
          </Text>
          <View style={[styles.versionRow, { borderTopColor: colors.border }]}>
            <Text style={[styles.versionText, { color: colors.mutedForeground }]}>الإصدار 1.0</Text>
            <View style={[styles.dot, { backgroundColor: colors.primary }]} />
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
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: "700",
    textAlign: "right",
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 16,
  },
  profileCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  avatarRing: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInner: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarEmoji: {
    fontSize: 36,
    fontWeight: "700",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  userName: {
    fontSize: 22,
    fontWeight: "700",
  },
  nameEditRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    width: "100%",
    justifyContent: "center",
  },
  nameInput: {
    flex: 1,
    fontSize: 18,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: "600",
  },
  userLabel: {
    fontSize: 13,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
  },
  statCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    alignItems: "center",
    gap: 6,
  },
  statIcon: { marginBottom: 2 },
  statValue: {
    fontSize: 28,
    fontWeight: "800",
  },
  statLabel: {
    fontSize: 12,
    textAlign: "center",
  },
  section: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    paddingHorizontal: 16,
    paddingVertical: 12,
    textAlign: "right",
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    gap: 12,
  },
  settingInfo: {
    flex: 1,
    alignItems: "flex-end",
    gap: 2,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: "500",
  },
  settingDesc: {
    fontSize: 13,
  },
  langBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  langText: {
    fontSize: 13,
    fontWeight: "700",
  },
  dedicationBtn: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  dedicationContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  dedicationText: {
    flex: 1,
    alignItems: "flex-end",
    gap: 4,
  },
  dedicationTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  dedicationDesc: {
    fontSize: 13,
    textAlign: "right",
  },
  dedicationIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  aboutCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 10,
    alignItems: "flex-end",
  },
  aboutTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  aboutText: {
    fontSize: 14,
    lineHeight: 24,
    textAlign: "right",
  },
  versionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
    borderTopWidth: 1,
    paddingTop: 10,
    width: "100%",
  },
  versionText: {
    fontSize: 12,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
