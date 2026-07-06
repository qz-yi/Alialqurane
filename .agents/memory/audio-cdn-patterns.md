---
name: Audio CDN patterns
description: Multi-CDN reciter system, word-by-word audio URLs, and athan audio approach for this Quran app
---

## Reciter multi-CDN system (surah/[id].tsx)
Two CDN types via discriminated union `ReciterCdn`:
- `{ type: "islamic" }` → `https://cdn.islamic.network/quran/audio/128/{reciterId}/{globalAyahNum}.mp3`
- `{ type: "everyayah"; path: string }` → `https://everyayah.com/data/{path}/{globalNum:06d}.mp3`

**Why:** islamic.network covers standard reciters; everyayah.com covers Abdul Basit and Ahmad Al-Nainaa.

**WORD_RECITER_CODE** map only applies to islamic.network reciters — everyayah reciters fall back to Alafasy for word-level.

### Verified CDN status (tested Jul 2026 from Replit server):
- `cdn.islamic.network`: Returns 200 for ar.alafasy, ar.husary, ar.minshawi. Returns 403 for ar.abdulbasitmurattal.
- `everyayah.com`: Returns 404 from Replit server IP (blocks server-to-server), but works fine from mobile devices. Paths verified via recitations.js.
- `audio.quran.com`: HTTP 000 (connection refused from Replit server) — may work from real devices.
- `audio.qurancdn.com/wbw/`: Returns 404 — endpoint appears broken.

### Current RECITERS array (after refactor):
- Mishary Alafasy → `{ type: "islamic" }` id: `ar.alafasy`
- Mahmoud Al-Husary → `{ type: "islamic" }` id: `ar.husary`
- Mohamed Siddiq El-Minshawi → `{ type: "islamic" }` id: `ar.minshawi`
- Abdul Basit Abdul Samad → `{ type: "everyayah", path: "Abdul_Basit_Murattal_192kbps" }` (moved from islamic.network which returns 403)
- Ahmad Al-Nainaa → `{ type: "everyayah", path: "Ahmed_Neana_128kbps" }` (everyayah ID 56)
- **Maytham Al-Tamar: REMOVED** — no verified path on everyayah.com

**Why Abdul Basit moved:** `cdn.islamic.network/quran/audio/128/ar.abdulbasitmurattal/` returns HTTP 403.
**Why Maytham removed:** Not listed in everyayah recitations.js at all. No working endpoint found.

## Word-by-word audio URL (surah/[id].tsx playSingleWordAudio)
Primary: `https://audio.quran.com/v2/reciters/7/words/arabic/{surahId}_{ayahNum}_{wordIdx}.mp3`
Fallback: `https://cdn.islamic.network/quran/audio/128/ar.husary/{globalAyahNum}.mp3` (full ayah, not word-level)

**Why:** Primary CDN may be unreachable (HTTP 000 from Replit server). Fallback uses global ayah number via `getGlobalAyahNumber(surahId, ayahNum)`.

## Tajweed examples audio (learn.tsx ExampleChip)
Primary: `https://audio.qurancdn.com/wbw/{surah}_{ayah}_{wordIdx}_Husary.mp3`
Fallback: `https://cdn.islamic.network/quran/audio/128/ar.husary/{globalAyahNum}.mp3`

**Why:** qurancdn.com wbw returns 404 as of Jul 2026. Fallback provides full-ayah Husary audio as graceful degradation.
learn.tsx has its own `getGlobalAyah()` helper using a hardcoded SURAH_OFFSETS array.

## Athan audio
- Bundled as `assets/audio/athan.mp3` (currently a WAV-format placeholder tone — user should replace with real athan)
- Played via expo-av singleton `_athanSound` in prayers.tsx when foreground notification fires
- `app.json` expo-notifications `sounds` array references it for native build registration
- Notification content: `sound: Platform.OS === "web" ? true : "athan.mp3"`
