import { useColors } from "@/hooks/useColors";
import { useTranslations } from "@/hooks/useTranslations";
import * as ImagePicker from "expo-image-picker";
import { Feather } from "@expo/vector-icons";
import React from "react";
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { AvatarData } from "@/context/AppContext";

export const PRESET_AVATARS: Array<{
  id: number;
  bg: string;
  letter: string;
  textColor: string;
}> = [
  { id: 1, bg: "#065F46", letter: "م", textColor: "#FFFFFF" },
  { id: 2, bg: "#6D28D9", letter: "أ", textColor: "#FFFFFF" },
  { id: 3, bg: "#B45309", letter: "ع", textColor: "#FFFFFF" },
  { id: 4, bg: "#0369A1", letter: "خ", textColor: "#FFFFFF" },
  { id: 5, bg: "#BE185D", letter: "ن", textColor: "#FFFFFF" },
  { id: 6, bg: "#0F766E", letter: "ح", textColor: "#FFFFFF" },
  { id: 7, bg: "#9D174D", letter: "ص", textColor: "#FFFFFF" },
  { id: 8, bg: "#1D4ED8", letter: "ف", textColor: "#FFFFFF" },
  { id: 9, bg: "#047857", letter: "ق", textColor: "#FFFFFF" },
  { id: 10, bg: "#7C3AED", letter: "ر", textColor: "#FFFFFF" },
  { id: 11, bg: "#B91C1C", letter: "ط", textColor: "#FFFFFF" },
  { id: 12, bg: "#1E3A5F", letter: "✦", textColor: "#D4AF37" },
];

interface Props {
  visible: boolean;
  current: AvatarData | null;
  onSelect: (avatar: AvatarData) => void;
  onClose: () => void;
}

export default function AvatarModal({ visible, current, onSelect, onClose }: Props) {
  const colors = useColors();
  const t = useTranslations();
  const insets = useSafeAreaInsets();

  const pickFromGallery = async () => {
    if (Platform.OS !== "web") {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      onSelect({ type: "custom", uri: result.assets[0].uri });
      onClose();
    }
  };

  const handlePreset = (preset: (typeof PRESET_AVATARS)[0]) => {
    onSelect({ type: "preset", id: preset.id, bg: preset.bg, letter: preset.letter, textColor: preset.textColor });
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              paddingBottom: insets.bottom + 16,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />

          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: colors.foreground }]}>
              {t.chooseAvatar}
            </Text>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeBtn,
                { backgroundColor: colors.muted, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Feather name="x" size={16} color={colors.mutedForeground} />
            </Pressable>
          </View>

          <FlatList
            data={PRESET_AVATARS}
            keyExtractor={(item) => item.id.toString()}
            numColumns={4}
            scrollEnabled={false}
            contentContainerStyle={styles.grid}
            renderItem={({ item }) => {
              const isSelected =
                current?.type === "preset" && current.id === item.id;
              return (
                <Pressable
                  onPress={() => handlePreset(item)}
                  style={({ pressed }) => [
                    styles.avatarOption,
                    {
                      opacity: pressed ? 0.8 : 1,
                      transform: [{ scale: pressed ? 0.94 : 1 }],
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.avatarCircle,
                      {
                        backgroundColor: item.bg,
                        borderWidth: isSelected ? 3 : 0,
                        borderColor: colors.primary,
                      },
                    ]}
                  >
                    <Text style={[styles.avatarLetter, { color: item.textColor }]}>
                      {item.letter}
                    </Text>
                  </View>
                  {isSelected && (
                    <View style={[styles.checkBadge, { backgroundColor: colors.primary }]}>
                      <Feather name="check" size={10} color={colors.primaryForeground} />
                    </View>
                  )}
                </Pressable>
              );
            }}
          />

          <Pressable
            onPress={pickFromGallery}
            style={({ pressed }) => [
              styles.galleryBtn,
              {
                backgroundColor: colors.secondary,
                borderColor: colors.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Feather name="image" size={18} color={colors.primary} />
            <Text style={[styles.galleryText, { color: colors.primary }]}>
              {t.chooseGallery}
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 16,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: "700",
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  grid: {
    gap: 12,
    paddingBottom: 16,
  },
  avatarOption: {
    flex: 1,
    alignItems: "center",
    margin: 4,
    position: "relative",
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLetter: {
    fontSize: 26,
    fontWeight: "700",
  },
  checkBadge: {
    position: "absolute",
    top: 0,
    right: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  galleryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 4,
  },
  galleryText: {
    fontSize: 16,
    fontWeight: "600",
  },
});
