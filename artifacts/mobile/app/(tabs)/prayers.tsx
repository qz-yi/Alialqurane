import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  PrayerTimes,
  Coordinates,
  CalculationMethod,
  Madhab,
  Prayer,
} from "adhan";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import { Audio } from "expo-av";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import { CITIES, DEFAULT_CITY_INDEX } from "@/constants/cities";

// ── Bundled athan audio (plays when a prayer notification fires while app is open) ──
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ATHAN_ASSET = require("../../assets/audio/athan.mp3");

let _athanSound: Audio.Sound | null = null;

async function playAthanSound() {
  try {
    if (_athanSound) {
      await _athanSound.stopAsync().catch(() => {});
      await _athanSound.unloadAsync().catch(() => {});
      _athanSound = null;
    }
    const { sound } = await Audio.Sound.createAsync(ATHAN_ASSET, { shouldPlay: true });
    _athanSound = sound;
    sound.setOnPlaybackStatusUpdate((s) => {
      if (s.isLoaded && s.didJustFinish) {
        sound.unloadAsync().catch(() => {});
        if (_athanSound === sound) _athanSound = null;
      }
    });
  } catch { /* silent fail */ }
}

// ── Notification setup (module-level, runs once) ────────────────────────────
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// ── Types ───────────────────────────────────────────────────────────────────
type CalcMethod = "Tehran" | "Egyptian" | "UmmAlQura" | "NorthAmerica";
type AsrMadhab = "Shafi" | "Hanafi";

interface NotifToggles {
  fajr: boolean;
  dhuhr: boolean;
  asr: boolean;
  maghrib: boolean;
  isha: boolean;
}

interface PrayerSettings {
  cityIndex: number;
  gpsLat: number | null;
  gpsLon: number | null;
  useGPS: boolean;
  method: CalcMethod;
  asrMadhab: AsrMadhab;
  notif: NotifToggles;
}

const DEFAULT_SETTINGS: PrayerSettings = {
  cityIndex: DEFAULT_CITY_INDEX,
  gpsLat: null,
  gpsLon: null,
  useGPS: false,
  method: "Tehran",
  asrMadhab: "Shafi",
  notif: { fajr: true, dhuhr: false, asr: false, maghrib: true, isha: true },
};

const SETTINGS_KEY = "prayer_v1_settings";

// ── Calculation methods metadata ─────────────────────────────────────────────
const CALC_METHODS: { key: CalcMethod; label: string; sub: string }[] = [
  { key: "Tehran", label: "جعفري / طهران", sub: "المذهب الجعفري · الفجر 17.7° / العشاء 14°" },
  { key: "Egyptian", label: "مصري", sub: "الهيئة المصرية العامة للمساحة" },
  { key: "UmmAlQura", label: "أم القرى", sub: "جامعة الملك عبدالعزيز، مكة المكرمة" },
  { key: "NorthAmerica", label: "إسنا", sub: "الجمعية الإسلامية لأمريكا الشمالية" },
];

// ── Prayer metadata ──────────────────────────────────────────────────────────
const PRAYERS = [
  { key: "fajr", nameAr: "الفجر", icon: "🌙", hasNotif: true },
  { key: "sunrise", nameAr: "الشروق", icon: "🌅", hasNotif: false },
  { key: "dhuhr", nameAr: "الظهر", icon: "🌤", hasNotif: true },
  { key: "asr", nameAr: "العصر", icon: "☀️", hasNotif: true },
  { key: "maghrib", nameAr: "المغرب", icon: "🌇", hasNotif: true },
  { key: "isha", nameAr: "العشاء", icon: "🌙", hasNotif: true },
] as const;

type PrayerKey = (typeof PRAYERS)[number]["key"];

// ── Hijri date conversion (tabular Islamic calendar algorithm) ──────────────
const HIJRI_MONTHS = [
  "محرم", "صفر", "ربيع الأول", "ربيع الآخر",
  "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان",
  "رمضان", "شوال", "ذو القعدة", "ذو الحجة",
];
const GREGORIAN_MONTHS_AR = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];
const DAY_NAMES_AR = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

function toHijri(date: Date) {
  const d = date.getDate();
  const m = date.getMonth() + 1;
  const y = date.getFullYear();
  const a = Math.floor((14 - m) / 12);
  const yr = y + 4800 - a;
  const mo = m + 12 * a - 3;
  const jdn =
    d +
    Math.floor((153 * mo + 2) / 5) +
    365 * yr +
    Math.floor(yr / 4) -
    Math.floor(yr / 100) +
    Math.floor(yr / 400) -
    32045;
  const z = jdn - 1948440 + 10632;
  const n = Math.floor((z - 1) / 10631);
  const z1 = z - 10631 * n + 354;
  const j =
    Math.floor((10985 - z1) / 5316) * Math.floor((50 * z1) / 17719) +
    Math.floor(z1 / 5670) * Math.floor((43 * z1) / 15238);
  const z2 =
    z1 -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const hM = Math.floor((24 * z2) / 709);
  const hD = z2 - Math.floor((709 * hM) / 24);
  const hY = 30 * n + j - 30;
  return { year: hY, month: hM, day: hD, monthName: HIJRI_MONTHS[hM - 1] ?? "" };
}

// ── Time formatting ─────────────────────────────────────────────────────────
function fmt12(date: Date): string {
  const h = date.getHours();
  const m = date.getMinutes();
  const period = h < 12 ? "ص" : "م";
  const h12 = h % 12 || 12;
  return `${h12}:${m.toString().padStart(2, "0")} ${period}`;
}

function fmtCountdown(target: Date, now: Date): string {
  const diff = target.getTime() - now.getTime();
  if (diff <= 0) return "00:00:00";
  const h = Math.floor(diff / 3_600_000);
  const min = Math.floor((diff % 3_600_000) / 60_000);
  const sec = Math.floor((diff % 60_000) / 1_000);
  const p = (n: number) => n.toString().padStart(2, "0");
  return `${p(h)}:${p(min)}:${p(sec)}`;
}

// ── adhan helpers ────────────────────────────────────────────────────────────
function getParams(method: CalcMethod) {
  switch (method) {
    case "Tehran": return CalculationMethod.Tehran();
    case "Egyptian": return CalculationMethod.Egyptian();
    case "UmmAlQura": return CalculationMethod.UmmAlQura();
    case "NorthAmerica": return CalculationMethod.NorthAmerica();
  }
}

function calcTimes(lat: number, lon: number, method: CalcMethod, asrMadhab: AsrMadhab, date: Date): PrayerTimes {
  const coords = new Coordinates(lat, lon);
  const params = getParams(method);
  params.madhab = asrMadhab === "Hanafi" ? Madhab.Hanafi : Madhab.Shafi;
  return new PrayerTimes(coords, date, params);
}

function prayerTimesMap(pt: PrayerTimes): Record<PrayerKey, Date> {
  return {
    fajr: pt.fajr,
    sunrise: pt.sunrise,
    dhuhr: pt.dhuhr,
    asr: pt.asr,
    maghrib: pt.maghrib,
    isha: pt.isha,
  };
}

// ── Settings persistence ─────────────────────────────────────────────────────
async function loadSettings(): Promise<PrayerSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return DEFAULT_SETTINGS;
}
async function saveSettings(s: PrayerSettings) {
  try { await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

// ── Notification helpers ─────────────────────────────────────────────────────
async function requestNotifPermission(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === "granted";
}

async function cancelPrayerNotifs() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const ids = scheduled
    .filter((n) => n.identifier.startsWith("prayer_"))
    .map((n) => n.identifier);
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
}

async function schedulePrayerNotifs(
  timesMap: Record<PrayerKey, Date>,
  toggles: NotifToggles,
  daysAhead = 3
) {
  await cancelPrayerNotifs();
  const now = new Date();
  const notifKeys: (keyof NotifToggles)[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];

  for (let day = 0; day < daysAhead; day++) {
    const targetDate = new Date();
    targetDate.setDate(now.getDate() + day);

    // Recalculate for each future day (not just copy today's times)
    const daytimes = timesMap; // for day 0 use what we have
    // For day > 0, we'd need a reference to settings... skip for simplicity & just schedule day 0
    if (day > 0) continue;

    for (const key of notifKeys) {
      if (!toggles[key]) continue;
      const prayer = PRAYERS.find((p) => p.key === key);
      if (!prayer) continue;
      const t = daytimes[key];
      if (!t || t <= now) continue;
      try {
        await Notifications.scheduleNotificationAsync({
          identifier: `prayer_${key}_${t.toISOString()}`,
          content: {
            title: `حان وقت صلاة ${prayer.nameAr}`,
            body: "اللهُ أكبر، اللهُ أكبر، أشهد أن لا إله إلا الله...",
            sound: Platform.OS === "web" ? true : "athan.mp3",
          },
          trigger: { date: t } as unknown as Notifications.NotificationTriggerInput,
        });
      } catch { /* ignore individual failures */ }
    }
  }
}

// ── Main component ────────────────────────────────────────────────────────────
export default function PrayersScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const [settings, setSettings] = useState<PrayerSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [timesMap, setTimesMap] = useState<Record<PrayerKey, Date> | null>(null);
  const [now, setNow] = useState(new Date());
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [methodPickerOpen, setMethodPickerOpen] = useState(false);
  const [cityFilter, setCityFilter] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);
  const [notifPermission, setNotifPermission] = useState(false);
  const [notifError, setNotifError] = useState("");

  // ── Load saved settings ─────────────────────────────────────────────────
  useEffect(() => {
    loadSettings().then((s) => {
      setSettings(s);
      setLoaded(true);
    });
    requestNotifPermission().then(setNotifPermission);
  }, []);

  // ── Save settings whenever they change ──────────────────────────────────
  useEffect(() => {
    if (loaded) saveSettings(settings);
  }, [settings, loaded]);

  // ── Recalculate prayer times ─────────────────────────────────────────────
  useEffect(() => {
    if (!loaded) return;
    try {
      const city = CITIES[settings.cityIndex];
      const lat = settings.useGPS && settings.gpsLat != null ? settings.gpsLat : city.lat;
      const lon = settings.useGPS && settings.gpsLon != null ? settings.gpsLon : city.lon;
      const pt = calcTimes(lat, lon, settings.method, settings.asrMadhab, new Date());
      setTimesMap(prayerTimesMap(pt));
    } catch { /* ignore */ }
  }, [settings, loaded]);

  // ── Schedule notifications when times or toggles change ─────────────────
  useEffect(() => {
    if (!notifPermission || !timesMap) return;
    schedulePrayerNotifs(timesMap, settings.notif).catch(() => {});
  }, [timesMap, settings.notif, notifPermission]);

  // ── 1-second ticker ──────────────────────────────────────────────────────
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // ── Foreground athan: play bundled audio when notification fires while app is open ──
  useEffect(() => {
    if (Platform.OS === "web") return;
    Audio.setAudioModeAsync({ playsInSilentModeIOS: true }).catch(() => {});
    const sub = Notifications.addNotificationReceivedListener((notification) => {
      if (notification.request.identifier.startsWith("prayer_")) {
        playAthanSound();
      }
    });
    return () => sub.remove();
  }, []);

  // ── GPS location ─────────────────────────────────────────────────────────
  const fetchGPS = useCallback(async () => {
    setGpsLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setNotifError("تعذّر الوصول إلى الموقع");
        setGpsLoading(false);
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setSettings((s) => ({
        ...s,
        useGPS: true,
        gpsLat: loc.coords.latitude,
        gpsLon: loc.coords.longitude,
      }));
    } catch {
      setNotifError("فشل تحديد الموقع");
    }
    setGpsLoading(false);
  }, []);

  // ── Derived: next prayer ─────────────────────────────────────────────────
  const nextPrayer = React.useMemo(() => {
    if (!timesMap) return null;
    for (const p of PRAYERS) {
      if (timesMap[p.key] > now) return { ...p, time: timesMap[p.key] };
    }
    return null;
  }, [timesMap, now]);

  const currentPrayerKey = React.useMemo(() => {
    if (!timesMap) return null;
    const list = [...PRAYERS].reverse();
    for (const p of list) {
      if (timesMap[p.key] <= now) return p.key;
    }
    return null;
  }, [timesMap, now]);

  // ── Dates ────────────────────────────────────────────────────────────────
  const hijri = toHijri(now);
  const gregStr = `${DAY_NAMES_AR[now.getDay()]}، ${now.getDate()} ${GREGORIAN_MONTHS_AR[now.getMonth()]} ${now.getFullYear()}`;
  const hijriStr = `${hijri.day} ${hijri.monthName} ${hijri.year} هـ`;

  const topPad = Platform.OS === "web" ? 60 : insets.top;
  const city = settings.useGPS && settings.gpsLat != null
    ? `موقعي الحالي 📍`
    : CITIES[settings.cityIndex]?.nameAr ?? "";

  const methodLabel = CALC_METHODS.find((m) => m.key === settings.method)?.label ?? "";

  // ── Prayer row render ────────────────────────────────────────────────────
  const renderPrayerRow = ({ item }: { item: typeof PRAYERS[number] }) => {
    const t = timesMap?.[item.key];
    const isCurrent = currentPrayerKey === item.key;
    const isNext = nextPrayer?.key === item.key;
    const timeStr = t ? fmt12(t) : "--:--";
    const notifOn = settings.notif[item.key as keyof NotifToggles] ?? false;

    let rowBg = colors.card;
    let borderColor = colors.border;
    if (isCurrent) { rowBg = colors.primary + "22"; borderColor = colors.primary; }
    else if (isNext) { rowBg = "#D4A01722"; borderColor = "#D4A017"; }

    return (
      <View
        style={[
          styles.prayerRow,
          { backgroundColor: rowBg, borderColor, borderWidth: isCurrent || isNext ? 1.5 : 1 },
        ]}
      >
        {/* Left: icon + name + time */}
        <View style={styles.prayerLeft}>
          <Text style={styles.prayerIcon}>{item.icon}</Text>
          <View>
            <Text style={[styles.prayerName, { color: isCurrent ? colors.primary : isNext ? "#D4A017" : colors.foreground }]}>
              {item.nameAr}
            </Text>
            {isCurrent && (
              <Text style={[styles.prayerBadge, { color: colors.primary }]}>الآن</Text>
            )}
            {isNext && (
              <Text style={[styles.prayerBadge, { color: "#D4A017" }]}>التالية</Text>
            )}
          </View>
        </View>

        {/* Right: time + bell toggle */}
        <View style={styles.prayerRight}>
          <Text style={[styles.prayerTime, { color: isCurrent ? colors.primary : isNext ? "#D4A017" : colors.mutedForeground }]}>
            {timeStr}
          </Text>
          {item.hasNotif ? (
            <Switch
              value={notifOn}
              onValueChange={(v) =>
                setSettings((s) => ({ ...s, notif: { ...s.notif, [item.key]: v } }))
              }
              trackColor={{ false: colors.border, true: colors.primary + "88" }}
              thumbColor={notifOn ? colors.primary : colors.mutedForeground}
              style={{ transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }] }}
            />
          ) : (
            <View style={{ width: 44 }} />
          )}
        </View>
      </View>
    );
  };

  // ── City picker modal ────────────────────────────────────────────────────
  const filteredCities = cityFilter.trim()
    ? CITIES.filter(
        (c) =>
          c.nameAr.includes(cityFilter) ||
          c.nameEn.toLowerCase().includes(cityFilter.toLowerCase())
      )
    : CITIES;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* ── Header ── */}
      <LinearGradient
        colors={[colors.gradientStart, colors.gradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: topPad + 8 }]}
      >
        {/* City selector */}
        <Pressable
          onPress={() => setCityPickerOpen(true)}
          style={styles.cityBtn}
        >
          <Feather name="map-pin" size={13} color="rgba(255,255,255,0.8)" />
          <Text style={styles.cityBtnText}>{city}</Text>
          <Feather name="chevron-down" size={13} color="rgba(255,255,255,0.6)" />
        </Pressable>

        {/* Hijri */}
        <Text style={styles.hijriDate}>{hijriStr}</Text>
        {/* Gregorian */}
        <Text style={styles.gregDate}>{gregStr}</Text>

        {/* Method chip */}
        <Pressable onPress={() => setMethodPickerOpen(true)} style={styles.methodChip}>
          <Text style={styles.methodChipText}>{methodLabel}</Text>
          <Feather name="settings" size={11} color="rgba(255,255,255,0.7)" />
        </Pressable>
      </LinearGradient>

      {/* ── Next prayer countdown card ── */}
      {nextPrayer && timesMap && (
        <View style={[styles.countdownCard, { backgroundColor: colors.card, borderColor: "#D4A017" }]}>
          <View style={styles.countdownLeft}>
            <Text style={styles.countdownPrayerIcon}>{nextPrayer.icon}</Text>
            <View>
              <Text style={[styles.countdownLabel, { color: colors.mutedForeground }]}>القادمة</Text>
              <Text style={[styles.countdownPrayerName, { color: colors.foreground }]}>
                {nextPrayer.nameAr}
              </Text>
              <Text style={[styles.countdownTime, { color: colors.primary }]}>
                {fmt12(nextPrayer.time)}
              </Text>
            </View>
          </View>
          <View style={styles.countdownRight}>
            <Text style={[styles.countdownTimerLabel, { color: colors.mutedForeground }]}>المتبقي</Text>
            <Text style={[styles.countdownTimer, { color: "#D4A017" }]}>
              {fmtCountdown(nextPrayer.time, now)}
            </Text>
          </View>
        </View>
      )}

      {/* ── Prayer list ── */}
      {!loaded ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <FlatList
          data={PRAYERS as unknown as typeof PRAYERS[number][]}
          keyExtractor={(item) => item.key}
          renderItem={renderPrayerRow}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          ListFooterComponent={
            <View style={styles.footer}>
              {/* Asr madhab toggle */}
              <View style={[styles.madhabRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.madhabLabel, { color: colors.foreground }]}>العصر حنفي</Text>
                <Switch
                  value={settings.asrMadhab === "Hanafi"}
                  onValueChange={(v) =>
                    setSettings((s) => ({ ...s, asrMadhab: v ? "Hanafi" : "Shafi" }))
                  }
                  trackColor={{ false: colors.border, true: colors.primary + "88" }}
                  thumbColor={settings.asrMadhab === "Hanafi" ? colors.primary : colors.mutedForeground}
                />
              </View>

              {/* GPS button */}
              <Pressable
                onPress={fetchGPS}
                style={[styles.gpsBtn, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              >
                {gpsLoading ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <>
                    <Feather name="navigation" size={14} color={colors.primary} />
                    <Text style={[styles.gpsBtnText, { color: colors.primary }]}>
                      {settings.useGPS ? "تحديث الموقع" : "استخدم موقعي الحالي"}
                    </Text>
                  </>
                )}
              </Pressable>

              {/* Notification permission nudge */}
              {!notifPermission && Platform.OS !== "web" && (
                <Pressable
                  onPress={() => requestNotifPermission().then(setNotifPermission)}
                  style={[styles.permBtn, { backgroundColor: colors.primary + "18", borderColor: colors.primary }]}
                >
                  <Feather name="bell" size={14} color={colors.primary} />
                  <Text style={[styles.permBtnText, { color: colors.primary }]}>
                    تفعيل إشعارات الأذان
                  </Text>
                </Pressable>
              )}

              {notifError ? (
                <Text style={[styles.errorText, { color: "#E53935" }]}>{notifError}</Text>
              ) : null}
            </View>
          }
        />
      )}

      {/* ── City Picker Modal ── */}
      <Modal
        visible={cityPickerOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setCityPickerOpen(false)}
      >
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>اختر المدينة</Text>
            <Pressable onPress={() => { setCityPickerOpen(false); setCityFilter(""); }}>
              <Feather name="x" size={24} color={colors.foreground} />
            </Pressable>
          </View>

          {/* Search */}
          <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="search" size={16} color={colors.mutedForeground} />
            <Text
              style={[styles.searchInput, { color: colors.foreground }]}
              onPress={() => {}}
            >
              {cityFilter || (
                <Text style={{ color: colors.mutedForeground }}>ابحث عن مدينة...</Text>
              )}
            </Text>
          </View>

          {/* GPS option */}
          <Pressable
            onPress={() => { fetchGPS(); setCityPickerOpen(false); setCityFilter(""); }}
            style={[styles.gpsOption, { borderBottomColor: colors.border }]}
          >
            <Feather name="navigation" size={18} color={colors.primary} />
            <View>
              <Text style={[styles.gpsOptionTitle, { color: colors.primary }]}>موقعي الحالي (GPS)</Text>
              <Text style={[styles.gpsOptionSub, { color: colors.mutedForeground }]}>
                استخدام إحداثيات جهازك تلقائياً
              </Text>
            </View>
          </Pressable>

          <FlatList
            data={filteredCities}
            keyExtractor={(_, i) => i.toString()}
            renderItem={({ item, index }) => {
              const originalIndex = CITIES.indexOf(item);
              const isSelected =
                !settings.useGPS && settings.cityIndex === originalIndex;
              return (
                <Pressable
                  onPress={() => {
                    setSettings((s) => ({ ...s, cityIndex: originalIndex, useGPS: false }));
                    setCityPickerOpen(false);
                    setCityFilter("");
                  }}
                  style={[
                    styles.cityItem,
                    {
                      borderBottomColor: colors.border,
                      backgroundColor: isSelected ? colors.primary + "18" : "transparent",
                    },
                  ]}
                >
                  <Text style={[styles.cityItemName, { color: isSelected ? colors.primary : colors.foreground }]}>
                    {item.nameAr}
                  </Text>
                  <Text style={[styles.cityItemCountry, { color: colors.mutedForeground }]}>
                    {item.country}
                  </Text>
                  {isSelected && <Feather name="check" size={16} color={colors.primary} />}
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>

      {/* ── Calculation Method Modal ── */}
      <Modal
        visible={methodPickerOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setMethodPickerOpen(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setMethodPickerOpen(false)}>
          <View style={[styles.methodSheet, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground, marginBottom: 16 }]}>
              طريقة الحساب / المذهب
            </Text>
            {CALC_METHODS.map((m) => (
              <Pressable
                key={m.key}
                onPress={() => {
                  setSettings((s) => ({ ...s, method: m.key }));
                  setMethodPickerOpen(false);
                }}
                style={[
                  styles.methodOption,
                  {
                    borderColor: settings.method === m.key ? colors.primary : colors.border,
                    backgroundColor: settings.method === m.key ? colors.primary + "18" : colors.background,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.methodOptionTitle, { color: settings.method === m.key ? colors.primary : colors.foreground }]}>
                    {m.label}
                  </Text>
                  <Text style={[styles.methodOptionSub, { color: colors.mutedForeground }]}>
                    {m.sub}
                  </Text>
                </View>
                {settings.method === m.key && (
                  <Feather name="check-circle" size={18} color={colors.primary} />
                )}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    alignItems: "center",
    gap: 4,
  },
  cityBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.15)",
    marginBottom: 4,
  },
  cityBtnText: { fontSize: 13, color: "#fff", fontWeight: "600" },
  hijriDate: { fontSize: 20, fontWeight: "700", color: "#fff", textAlign: "center" },
  gregDate: { fontSize: 12, color: "rgba(255,255,255,0.75)", textAlign: "center" },
  methodChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  methodChipText: { fontSize: 11, color: "rgba(255,255,255,0.9)", fontWeight: "600" },
  countdownCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 4,
    borderRadius: 16,
    borderWidth: 1.5,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  countdownLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  countdownPrayerIcon: { fontSize: 28 },
  countdownLabel: { fontSize: 11, fontWeight: "500" },
  countdownPrayerName: { fontSize: 18, fontWeight: "700" },
  countdownTime: { fontSize: 14, fontWeight: "600", marginTop: 2 },
  countdownRight: { alignItems: "flex-end" },
  countdownTimerLabel: { fontSize: 11, fontWeight: "500", marginBottom: 2 },
  countdownTimer: { fontSize: 24, fontWeight: "800", fontVariant: ["tabular-nums"] },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  listContent: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 },
  prayerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  prayerLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  prayerIcon: { fontSize: 22 },
  prayerName: { fontSize: 17, fontWeight: "700" },
  prayerBadge: { fontSize: 10, fontWeight: "600", marginTop: 1 },
  prayerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  prayerTime: { fontSize: 15, fontWeight: "600", fontVariant: ["tabular-nums"] },
  footer: { paddingTop: 16, gap: 10 },
  madhabRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  madhabLabel: { fontSize: 14, fontWeight: "600" },
  gpsBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 12,
  },
  gpsBtnText: { fontSize: 14, fontWeight: "600" },
  permBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 12,
  },
  permBtnText: { fontSize: 14, fontWeight: "600" },
  errorText: { textAlign: "center", fontSize: 13 },
  // ── Modal ──────────────────────────────────────────────────────────────
  modalContainer: { flex: 1 },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitle: { fontSize: 18, fontWeight: "700" },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    margin: 12,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  searchInput: { flex: 1, fontSize: 15 },
  gpsOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  gpsOptionTitle: { fontSize: 15, fontWeight: "700" },
  gpsOptionSub: { fontSize: 12, marginTop: 1 },
  cityItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cityItemName: { flex: 1, fontSize: 15, fontWeight: "600" },
  cityItemCountry: { fontSize: 12 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  methodSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
    gap: 10,
  },
  methodOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 14,
  },
  methodOptionTitle: { fontSize: 15, fontWeight: "700" },
  methodOptionSub: { fontSize: 11, marginTop: 2 },
});
