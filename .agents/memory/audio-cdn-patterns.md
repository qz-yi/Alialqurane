---
name: Audio CDN patterns
description: Multi-CDN reciter system, word-by-word audio URLs, and athan audio approach for this Quran app
---

## Reciter multi-CDN system (surah/[id].tsx)
Two CDN types via discriminated union `ReciterCdn`:
- `{ type: "islamic" }` → `https://cdn.islamic.network/quran/audio/128/{reciterId}/{globalAyahNum}.mp3`
- `{ type: "everyayah"; path: string }` → `https://everyayah.com/data/{path}/{globalNum:06d}.mp3`

**Why:** islamic.network covers standard reciters; everyayah.com covers Ahmad Al-Nainaa and Maytham Al-Tamar.

**WORD_RECITER_CODE** map only applies to islamic.network reciters — everyayah reciters fall back to Alafasy for word-level.

## Word-by-word audio URL (surah/[id].tsx playWord)
Primary: `https://audio.quran.com/v2/reciters/7/words/arabic/{surahId}_{ayahNum}_{wordIdx}.mp3`

**Why:** User requested this exact endpoint. Reciter 7 = clear spelling/word-by-word reciter on quran.com.

## Tajweed examples audio (learn.tsx ExampleChip)
- If `wordIdx` is set → `https://audio.qurancdn.com/wbw/{surah}_{ayah}_{wordIdx}_Husary.mp3` (specific word)
- Else → `https://cdn.islamic.network/quran/audio/128/ar.husary/{globalAyahNum}.mp3` (full ayah)

**Why:** Examples need Sheikh Al-Husary specifically, not the currently selected reciter.

## Athan audio
- Bundled as `assets/audio/athan.mp3` (currently a WAV-format placeholder tone — user should replace with real athan)
- Played via expo-av singleton `_athanSound` in prayers.tsx when foreground notification fires
- `app.json` expo-notifications `sounds` array references it for native build registration
- Notification content: `sound: Platform.OS === "web" ? true : "athan.mp3"`
