import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
} from "react-native";
import * as Location from "expo-location";
import { Magnetometer } from "expo-sensors";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Svg, {
  Circle,
  Line,
  Path,
  Text as SvgText,
  G,
  Defs,
  RadialGradient,
  LinearGradient as SvgLinearGradient,
  Stop,
  Ellipse,
} from "react-native-svg";

import { useColors } from "@/hooks/useColors";
import { useTranslations } from "@/hooks/useTranslations";

const KAABA_LAT = 21.4225241;
const KAABA_LNG = 39.8261818;

const COMPASS_SIZE = 300;
const R = COMPASS_SIZE / 2;

// Low-pass filter — smooths sensor noise (0 = frozen, 1 = raw)
const LPF_ALPHA = 0.12;

function _degree(angle: number): number {
  return (angle + 360) % 360;
}

function calculateQiblaBearing(lat1: number, lng1: number): number {
  const dLng = (KAABA_LNG - lng1) * (Math.PI / 180);
  const lat1Rad = lat1 * (Math.PI / 180);
  const lat2Rad = KAABA_LAT * (Math.PI / 180);
  const y = Math.sin(dLng) * Math.cos(lat2Rad);
  const x =
    Math.cos(lat1Rad) * Math.sin(lat2Rad) -
    Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLng);
  return (Math.atan2(y, x) * (180 / Math.PI) + 360) % 360;
}

// Degree tick data
const MAJOR_TICKS = [0, 45, 90, 135, 180, 225, 270, 315];
const CARDINAL_LABELS: { angle: number; label: string }[] = [
  { angle: 0, label: "ش" },
  { angle: 90, label: "شرق" },
  { angle: 180, label: "ج" },
  { angle: 270, label: "غرب" },
];

export default function QiblaScreen() {
  const colors = useColors();
  const t = useTranslations();
  const insets = useSafeAreaInsets();

  const [status, setStatus] = useState<"asking" | "locating" | "ready" | "denied" | "error">("asking");
  const [qiblaBearing, setQiblaBearing] = useState<number | null>(null);
  const [magnetAvail, setMagnetAvail] = useState(true);
  const [currentHeading, setCurrentHeading] = useState<number>(0);

  const rotateAnim = useRef(new Animated.Value(0)).current;
  const lastAccumulatedRef = useRef(0);
  const lastRawNeedleRef = useRef(0);
  const lpfXRef = useRef<number | null>(null);
  const lpfYRef = useRef<number | null>(null);
  const qiblaBearingRef = useRef<number | null>(null);

  // Pulse animation for the kaaba icon when aligned
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    qiblaBearingRef.current = qiblaBearing;
  }, [qiblaBearing]);

  const animateNeedle = useCallback((rawNeedle: number) => {
    let diff = rawNeedle - lastRawNeedleRef.current;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    const newAccumulated = lastAccumulatedRef.current + diff;
    lastAccumulatedRef.current = newAccumulated;
    lastRawNeedleRef.current = rawNeedle;

    Animated.spring(rotateAnim, {
      toValue: newAccumulated,
      useNativeDriver: true,
      tension: 45,
      friction: 12,
    }).start();
  }, [rotateAnim]);

  const requestAndLocate = useCallback(async () => {
    setStatus("locating");
    try {
      const { status: perm } = await Location.requestForegroundPermissionsAsync();
      if (perm !== "granted") { setStatus("denied"); return; }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const bearing = calculateQiblaBearing(loc.coords.latitude, loc.coords.longitude);
      setQiblaBearing(bearing);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => { requestAndLocate(); }, [requestAndLocate]);

  useEffect(() => {
    if (status !== "ready") return;
    let sub: ReturnType<typeof Magnetometer.addListener> | null = null;
    (async () => {
      const avail = await Magnetometer.isAvailableAsync();
      setMagnetAvail(avail);
      if (!avail) return;

      Magnetometer.setUpdateInterval(80);
      sub = Magnetometer.addListener(({ x, y }) => {
        const fX = lpfXRef.current === null ? x : LPF_ALPHA * x + (1 - LPF_ALPHA) * lpfXRef.current;
        const fY = lpfYRef.current === null ? y : LPF_ALPHA * y + (1 - LPF_ALPHA) * lpfYRef.current;
        lpfXRef.current = fX;
        lpfYRef.current = fY;

        // Correct compass heading formula (degrees CW from North):
        //   B_x = -B_h·sin(heading),  B_y = B_h·cos(heading)
        //   → heading = atan2(-B_x, B_y) = atan2(-x, y)
        // Using atan2(y,x) is the classic mistake — it measures from East (+90° error).
        const trueHeading = _degree(Math.atan2(-fX, fY) * (180 / Math.PI));
        setCurrentHeading(Math.round(trueHeading));

        const qb = qiblaBearingRef.current;
        if (qb === null) return;
        const needleRotation = _degree(qb - trueHeading);
        animateNeedle(needleRotation);
      });
    })();
    return () => { sub?.remove(); };
  }, [status, animateNeedle]);

  useEffect(() => {
    if (status === "ready" && !magnetAvail && qiblaBearing !== null) {
      animateNeedle(qiblaBearing);
    }
  }, [status, magnetAvail, qiblaBearing, animateNeedle]);

  const rotation = rotateAnim.interpolate({
    inputRange: [-360, 360],
    outputRange: ["-360deg", "360deg"],
    extrapolate: "extend",
  });

  const topPad = Platform.OS === "web" ? 60 : insets.top;

  // ── Gold palette
  const GOLD = "#C9A84C";
  const GOLD_LIGHT = "#F0D080";
  const GOLD_DIM = "#8B6914";
  const DARK_BG = "#0D1117";
  const DARK_CARD = "#161B22";
  const EMERALD = "#1DB954";

  const renderLoading = (msg: string) => (
    <View style={styles.center}>
      <ActivityIndicator color={GOLD} size="large" />
      <Text style={[styles.statusText, { color: GOLD_LIGHT }]}>{msg}</Text>
    </View>
  );

  const renderError = (msg: string, retry?: boolean) => (
    <View style={styles.center}>
      <Text style={styles.errorIcon}>🧭</Text>
      <Text style={[styles.statusText, { color: "#AAA", textAlign: "center" }]}>{msg}</Text>
      {retry && (
        <Pressable
          onPress={requestAndLocate}
          style={[styles.retryBtn, { backgroundColor: GOLD }]}
        >
          <Text style={{ color: "#000", fontWeight: "700" }}>إعادة المحاولة</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: DARK_BG }]}>
      {/* ── Premium Header ─────────────────────────────────────────────── */}
      <LinearGradient
        colors={["#1A1400", "#0D1117"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.header, { paddingTop: topPad + 12 }]}
      >
        <View style={styles.headerKaabaRow}>
          <Text style={styles.kaabaEmoji}>🕋</Text>
          <View>
            <Text style={[styles.headerTitle, { color: GOLD_LIGHT }]}>{t.qiblaTitle}</Text>
            <Text style={[styles.headerSub, { color: GOLD + "AA" }]}>مكة المكرمة · الكعبة المشرفة</Text>
          </View>
        </View>
        {/* Decorative gold line */}
        <LinearGradient
          colors={["transparent", GOLD, "transparent"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.headerDivider}
        />
      </LinearGradient>

      {status === "locating" && renderLoading(t.qiblaSearching)}
      {status === "denied" && renderError(t.qiblaDenied)}
      {status === "error" && renderError("تعذّر تحديد موقعك", true)}

      {status === "ready" && (
        <View style={styles.body}>
          {/* No-magnetometer warning */}
          {!magnetAvail && (
            <View style={[styles.noMagnetBanner, { backgroundColor: "#1A1400", borderColor: GOLD_DIM }]}>
              <Text style={{ color: GOLD, fontSize: 13, textAlign: "center" }}>
                هذا الجهاز لا يدعم مستشعر البوصلة
              </Text>
            </View>
          )}

          {/* Bearing + Heading badges */}
          {qiblaBearing !== null && (
            <View style={styles.badgeRow}>
              <View style={[styles.badge, { backgroundColor: DARK_CARD, borderColor: GOLD_DIM }]}>
                <Text style={[styles.badgeDeg, { color: GOLD_LIGHT }]}>
                  {Math.round(qiblaBearing)}°
                </Text>
                <Text style={[styles.badgeLabel, { color: GOLD + "99" }]}>
                  {t.qiblaBearingLabel}
                </Text>
              </View>
              {magnetAvail && (
                <View style={[styles.badge, { backgroundColor: DARK_CARD, borderColor: GOLD_DIM }]}>
                  <Text style={[styles.badgeDeg, { color: GOLD_LIGHT }]}>
                    {currentHeading}°
                  </Text>
                  <Text style={[styles.badgeLabel, { color: GOLD + "99" }]}>الاتجاه الحالي</Text>
                </View>
              )}
            </View>
          )}

          {/* ── Premium Compass ──────────────────────────────────────── */}
          <View style={[styles.compassWrapper, { shadowColor: GOLD }]}>
            {/* Outer glow ring */}
            <View style={[styles.compassGlowRing, { borderColor: GOLD + "30" }]} />

            {/* Static dial */}
            <Svg
              width={COMPASS_SIZE}
              height={COMPASS_SIZE}
              viewBox={`0 0 ${COMPASS_SIZE} ${COMPASS_SIZE}`}
            >
              <Defs>
                <RadialGradient id="dialGrad" cx="50%" cy="50%" r="50%">
                  <Stop offset="0%" stopColor="#1A1E2A" stopOpacity="1" />
                  <Stop offset="80%" stopColor="#0F1318" stopOpacity="1" />
                  <Stop offset="100%" stopColor="#050708" stopOpacity="1" />
                </RadialGradient>
                <SvgLinearGradient id="goldRing" x1="0%" y1="0%" x2="100%" y2="100%">
                  <Stop offset="0%" stopColor={GOLD_LIGHT} stopOpacity="1" />
                  <Stop offset="50%" stopColor={GOLD} stopOpacity="1" />
                  <Stop offset="100%" stopColor={GOLD_DIM} stopOpacity="1" />
                </SvgLinearGradient>
              </Defs>

              {/* Background disc */}
              <Circle cx={R} cy={R} r={R - 1} fill="url(#dialGrad)" />

              {/* Outer gold border ring */}
              <Circle cx={R} cy={R} r={R - 2} fill="none" stroke="url(#goldRing)" strokeWidth="3.5" />

              {/* Second inner ring */}
              <Circle cx={R} cy={R} r={R - 18} fill="none" stroke={GOLD_DIM} strokeWidth="0.8" opacity="0.6" />

              {/* Degree tick marks — 72 ticks every 5° */}
              {Array.from({ length: 72 }).map((_, i) => {
                const ang = (i * 5 * Math.PI) / 180;
                const isMajor = i % 9 === 0; // every 45°
                const isMid = i % 3 === 0;   // every 15°
                const outerR = R - 4;
                const innerR = isMajor ? R - 22 : isMid ? R - 14 : R - 10;
                return (
                  <Line
                    key={i}
                    x1={R + Math.sin(ang) * innerR}
                    y1={R - Math.cos(ang) * innerR}
                    x2={R + Math.sin(ang) * outerR}
                    y2={R - Math.cos(ang) * outerR}
                    stroke={isMajor ? GOLD_LIGHT : isMid ? GOLD + "88" : GOLD_DIM + "66"}
                    strokeWidth={isMajor ? 2.5 : isMid ? 1.5 : 0.8}
                  />
                );
              })}

              {/* Degree labels every 45° */}
              {MAJOR_TICKS.map((deg) => {
                const rad = (deg * Math.PI) / 180;
                const dist = R - 34;
                const cx = R + Math.sin(rad) * dist;
                const cy = R - Math.cos(rad) * dist + 4;
                return (
                  <SvgText
                    key={deg}
                    x={cx}
                    y={cy}
                    textAnchor="middle"
                    fontSize={9}
                    fontWeight="600"
                    fill={GOLD + "99"}
                  >
                    {deg}
                  </SvgText>
                );
              })}

              {/* Cardinal labels */}
              {CARDINAL_LABELS.map(({ angle, label }) => {
                const rad = (angle * Math.PI) / 180;
                const dist = R - 50;
                const cx = R + Math.sin(rad) * dist;
                const cy = R - Math.cos(rad) * dist + 5;
                const isNorth = angle === 0;
                return (
                  <SvgText
                    key={angle}
                    x={cx}
                    y={cy}
                    textAnchor="middle"
                    fontSize={isNorth ? 17 : 12}
                    fontWeight={isNorth ? "800" : "600"}
                    fill={isNorth ? GOLD_LIGHT : GOLD + "CC"}
                  >
                    {label}
                  </SvgText>
                );
              })}

              {/* North indicator dot */}
              <Circle cx={R} cy={R - R + 8} r={4} fill={GOLD_LIGHT} />

              {/* Inner decorative circle */}
              <Circle cx={R} cy={R} r={42} fill="#0D1117" stroke={GOLD_DIM} strokeWidth="1" />

              {/* Centre kaaba medallion */}
              <Circle cx={R} cy={R} r={30} fill="#1A1400" stroke={GOLD} strokeWidth="1.5" />
              <SvgText x={R} y={R + 8} textAnchor="middle" fontSize={24}>
                🕋
              </SvgText>
            </Svg>

            {/* ── Animated needle ─────────────────────────────────── */}
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                {
                  transform: [{ rotate: rotation }],
                  alignItems: "center",
                  justifyContent: "center",
                  pointerEvents: "none",
                },
              ]}
            >
              <Svg
                width={COMPASS_SIZE}
                height={COMPASS_SIZE}
                viewBox={`0 0 ${COMPASS_SIZE} ${COMPASS_SIZE}`}
              >
                <Defs>
                  <SvgLinearGradient id="needleGold" x1="0%" y1="0%" x2="0%" y2="100%">
                    <Stop offset="0%" stopColor={GOLD_LIGHT} stopOpacity="1" />
                    <Stop offset="100%" stopColor={GOLD} stopOpacity="1" />
                  </SvgLinearGradient>
                  <SvgLinearGradient id="needleRed" x1="0%" y1="0%" x2="0%" y2="100%">
                    <Stop offset="0%" stopColor="#FF5252" stopOpacity="1" />
                    <Stop offset="100%" stopColor="#B71C1C" stopOpacity="1" />
                  </SvgLinearGradient>
                </Defs>
                <G>
                  {/* Needle glow shadow */}
                  <Path
                    d={`M${R} ${R - COMPASS_SIZE * 0.37} L${R + 11} ${R} L${R} ${R + 14} L${R - 11} ${R} Z`}
                    fill={GOLD}
                    opacity="0.15"
                  />
                  {/* Gold tip — points toward Mecca */}
                  <Path
                    d={`M${R} ${R - COMPASS_SIZE * 0.37} L${R + 9} ${R - 4} L${R} ${R + 14} L${R - 9} ${R - 4} Z`}
                    fill="url(#needleGold)"
                  />
                  {/* Red south tail */}
                  <Path
                    d={`M${R} ${R + 14} L${R + 7} ${R + 8} L${R} ${R + COMPASS_SIZE * 0.31} L${R - 7} ${R + 8} Z`}
                    fill="url(#needleRed)"
                    opacity="0.9"
                  />
                  {/* Pivot cap outer */}
                  <Circle cx={R} cy={R} r={9} fill="#0D1117" stroke={GOLD} strokeWidth="2" />
                  {/* Pivot cap inner dot */}
                  <Circle cx={R} cy={R} r={3.5} fill={GOLD_LIGHT} />
                </G>
              </Svg>
            </Animated.View>
          </View>

          <Text style={[styles.hint, { color: GOLD + "BB" }]}>
            {magnetAvail
              ? t.qiblaPoint
              : `اتجاه القبلة: ${Math.round(qiblaBearing ?? 0)}° من الشمال`}
          </Text>

          {/* Bottom info card */}
          <View style={[styles.infoCard, { backgroundColor: DARK_CARD, borderColor: GOLD_DIM }]}>
            <Text style={[styles.infoText, { color: GOLD + "CC" }]}>
              الكعبة المشرفة · مكة المكرمة · المملكة العربية السعودية
            </Text>
            <Text style={[styles.infoCoords, { color: GOLD_DIM }]}>
              {KAABA_LAT}°N  {KAABA_LNG}°E
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 10,
  },
  headerKaabaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  kaabaEmoji: {
    fontSize: 36,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "700",
    textAlign: "left",
  },
  headerSub: {
    fontSize: 13,
    textAlign: "left",
  },
  headerDivider: {
    height: 1,
    width: "100%",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingHorizontal: 32,
  },
  statusText: { fontSize: 16, textAlign: "center" },
  errorIcon: { fontSize: 48, marginBottom: 8 },
  retryBtn: {
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 20,
    marginTop: 8,
  },
  body: {
    flex: 1,
    alignItems: "center",
    paddingTop: 20,
    paddingHorizontal: 20,
    gap: 16,
  },
  noMagnetBanner: {
    width: "100%",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: 1,
  },
  badgeRow: {
    flexDirection: "row",
    gap: 12,
  },
  badge: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1,
  },
  badgeDeg: {
    fontSize: 26,
    fontWeight: "800",
  },
  badgeLabel: {
    fontSize: 12,
    fontWeight: "500",
  },
  compassWrapper: {
    width: COMPASS_SIZE,
    height: COMPASS_SIZE,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 12,
  },
  compassGlowRing: {
    position: "absolute",
    top: -8,
    left: -8,
    right: -8,
    bottom: -8,
    borderRadius: COMPASS_SIZE / 2 + 8,
    borderWidth: 1,
  },
  hint: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: 16,
    maxWidth: 300,
  },
  infoCard: {
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: "center",
    gap: 3,
    width: "100%",
  },
  infoText: {
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
  },
  infoCoords: {
    fontSize: 11,
    textAlign: "center",
    letterSpacing: 0.5,
  },
});
