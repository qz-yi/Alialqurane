---
name: Audio CDN patterns
description: Multi-CDN reciter system, word-by-word audio URLs, and athan audio approach for this Quran app
---

## Reciter multi-CDN system (surah/[id].tsx)
Two CDN types via discriminated union `ReciterCdn`:
- `{ type: "islamic"; bitrate?: 64 | 128 | 192 }` → `https://cdn.islamic.network/quran/audio/{bitrate}/{reciterId}/{globalAyahNum}.mp3` (default 128)
- `{ type: "everyayah"; path: string }` → `https://everyayah.com/data/{path}/{globalNum:06d}.mp3`

### Verified CDN status (tested Jul 2026 from Replit server):
- `cdn.islamic.network` at **128kbps**: 200 for ar.alafasy, ar.husary, ar.minshawi. **403** for ar.abdulbasitmurattal.
- `cdn.islamic.network` at **192kbps**: **200** for ar.abdulbasitmurattal ✓
- `cdn.islamic.network` at **64kbps**: 200 for ar.abdulbasitmurattal (but lower quality)
- `everyayah.com`: Returns 404 from Replit server IP (blocks server-to-server). Works from mobile devices.
- Ahmad Al-Nainaa (Ahmed Neana): 403 on islamic.network for all IDs tried, 404 on everyayah from device — **removed entirely**. No working endpoint found.
- Maytham Al-Tamar: Not in everyayah catalog — **removed entirely**.

### Current RECITERS array (verified working):
1. Mishary Alafasy → `{ type: "islamic" }` id: `ar.alafasy` (128kbps)
2. Mahmoud Al-Husary → `{ type: "islamic" }` id: `ar.husary` (128kbps)
3. Mohamed Siddiq El-Minshawi → `{ type: "islamic" }` id: `ar.minshawi` (128kbps)
4. Abdul Basit Abdul Samad → `{ type: "islamic", bitrate: 192 }` id: `ar.abdulbasitmurattal` (**must use 192kbps**, 128kbps returns 403)

**Why bitrate field exists:** Islamic CDN returns 403 for Abdul Basit at 128kbps but 200 at 192kbps.

## Word-by-word audio — REMOVED from Quran screen
Word mode (كلمة/مصحف toggle) was removed entirely from `surah/[id].tsx`.

**Why:** No verified word-audio CDN found.
- `audio.quran.com/v2/reciters/7/words/arabic/`: HTTP 000 (unreachable)
- `audio.qurancdn.com/wbw/`: HTTP 404
All word playback code (_wordSound, _wordBusy, playSingleWordAudio, killWordSound, WORD_RECITER_CODE) removed.

## Tajweed examples audio (learn.tsx ExampleChip)
Single URL: `https://audio.qurancdn.com/wbw/{surah}_{ayah}_{wordIdx}_Husary.mp3`
**No fallback** — fails silently (calls onDone()) if CDN unavailable.

**Why no fallback:** Previous full-ayah fallback (`cdn.islamic.network/ar.husary/`) was playing unrelated full ayahs when user tapped individual word examples. Better to be silent than play wrong audio.

## Athan audio
- Bundled as `assets/audio/athan.mp3` (currently a WAV-format placeholder tone)
- Played via expo-av singleton `_athanSound` in prayers.tsx when foreground notification fires
- `app.json` expo-notifications `sounds` array references it for native build registration
