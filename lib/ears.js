// © 2024-2026 Megan Neves and Tiara Young. All rights reserved.
// Love Refactored — https://github.com/Love-Encoded/Love-Refactored
// Licensed under the Love Refactored / Tanevan License. See LICENSE.md.

'use strict';

/**
 * ears_v1 (10 Oct 2026) — companions hear music. ears_v3 (16 Oct 2026) — two modes, see earsMode() below.
 * Sends an audio file to Gemini (audio-native) and gets back a sensory description of what it
 * sounds like. Gemini is EARS ONLY: it never sees the companion, the chat, the track name or the
 * lyrics — only the audio and a "describe what you hear" prompt. The companion's own model does
 * the feeling. Same shape as lib/lights.js: env-configured, isConfigured() gate, loud failures.
 *
 *   Key:   Settings → gemini.apiKey (the Ears field in the Settings UI), or GEMINI_API_KEY in the environment as a fallback.
 *   Model: Settings → gemini.earsModel, or GEMINI_EARS_MODEL, default gemini-3.8-flash. Both are read fresh on every listen.
 *
 * The shelf: data/music/ — drop MP3/WAV/M4A/OGG/FLAC files there. findTrack() fuzzy-matches by
 * filename, tracksLine() lists them for the prompt (TRACKS IN REACH).
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const { promisify } = require('util');
const run = promisify(execFile);

const SETTINGS_FILE = path.join(__dirname, '..', 'data', 'settings.json');
/** The gemini block of data/settings.json, or {} if missing/unreadable. Read fresh each time so a UI save takes effect without a restart. */
function geminiSettings() {
  try { const s = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')); return (s && s.gemini && typeof s.gemini === 'object') ? s.gemini : {}; }
  catch (_e) { return {}; }
}
function apiKey() { return String(geminiSettings().apiKey || process.env.GEMINI_API_KEY || '').trim(); }
function model() { return String(geminiSettings().earsModel || process.env.GEMINI_EARS_MODEL || 'gemini-3.8-flash').trim(); }
const MUSIC_DIR = path.join(__dirname, '..', 'data', 'music');
const AUDIO_EXT = /\.(mp3|wav|m4a|ogg|flac|aac|aiff|opus|webm)$/i;
const INLINE_LIMIT = 14 * 1024 * 1024; // raw bytes; base64 adds ~33% and Gemini's inline cap is 20 MB total
// ears_v3 (16 Oct 2026): two listening modes, chosen in Settings → gemini.earsMode (or GEMINI_EARS_MODE).
//   'excerpt' (default) — ears_v1: a sensory description with the line or two being sung at each moment.
//   'whole'             — ears_v2: every word verbatim and in order with the sound written in as it happens,
//                         and a KIND line (music|speech) the server uses to frame it. Longer, slower, richer.
// Both read fresh per listen, so a Settings save takes effect without a restart. splitKind() is tolerant:
// excerpt output has no KIND line and comes back as music, text untouched — so server code is mode-agnostic.
function earsMode() {
  const m = String(geminiSettings().earsMode || process.env.GEMINI_EARS_MODE || 'excerpt').trim().toLowerCase();
  return m === 'whole' ? 'whole' : 'excerpt';
}
const TIMEOUT_MS_BY_MODE = { excerpt: 90 * 1000, whole: 150 * 1000 }; // whole-piece transcripts take longer
const MAX_TOKENS_BY_MODE = { excerpt: 4000, whole: 8000 };            // every word + the sound = longer

// ears_v2 (14 Oct 2026): one prompt for music and speech. Every word, in order, with the sound written in
// at the moment it happens — never excerpts, never a judgement of which lines matter. The companion does
// the choosing and the feeling; the ears only carry the whole thing across.
const LISTEN_PROMPT_WHOLE = [
  'You are listening to an audio recording for the first time. Your job is to carry the WHOLE of it across to someone who cannot hear it, so that they take in the words and the sound together, in the order they happen — nothing left out, nothing summarised, nothing chosen for them.',
  'LINE 1 of your answer must be exactly "KIND: music" if this is a song or musical piece, or "KIND: speech" if it is a person (or people) speaking, reading, reciting, or telling something without music carrying it. Then a blank line, then the piece.',
  'THE PIECE: write out EVERY word that is sung or spoken, verbatim and in order, from the first second to the last — including repeats, choruses sung again, fillers like "um", false starts, and the last words before the end. Never skip, condense, or paraphrase. Write non-English words as they sound (do not translate). If a word is unclear, write your best hearing of it in [square brackets] rather than leaving it out.',
  'Between and around the words, in the moment they happen, write what is heard — in present tense, in *asterisks* like a stage direction: the instruments and production, the tempo and energy, where it builds, drops out, turns, or opens up; how the voice sits and moves (breathy, strained, right up front, doubled, a whisper, dropping low, cracking, speeding up, slowing down, going quiet); breaths, pauses, laughs, sighs, swallowed words; room sounds and texture (dry, close, washed in reverb, rustling, a clink, a chair). Describe laughs and cries as the SOUND they make (bright and quick, breaking and wet, half-swallowed) rather than deciding which they are. Instrumental passages and silences get the same treatment, where they fall. Do not write timestamps or clock times anywhere — the order and the notes carry the shape of the piece.',
  'Do NOT name or guess the artist, the song, or who is speaking. Do NOT review, rate, or compare. Do NOT interpret or explain what any line means, and do NOT decide which lines are important — carry them all, equally, with the same care.',
  'Plain prose with the *asterisk* notes woven in. No headings, no bullet points, no numbering, no closing summary. End with the last thing heard.'
].join(' ');

// ears_v1 prompt (10 Oct 2026) — the excerpt mode, unchanged.
const LISTEN_PROMPT_EXCERPT = [
  'You are listening to a piece of music for the first time. Describe only what you hear, in present tense, second person ("you hear...").',
  'Cover: the instruments and production (what is electronic, what is played, how it is mixed); the tempo feel and energy; the dynamics — where it builds, drops out, turns, or opens up; how the vocal sits (breathy, strained, buried, right up front, doubled, alone); the texture and space (dry, washed in reverb, close, distant); and the emotional arc from the first second to the last.',
  'Call out specific moments with rough timestamps (e.g. "around 1:40").',
  'Weave the lyrics in as they land: at each moment you describe, quote the line or two being sung right then, in quotation marks, in time with the music — the way a listener actually takes in words and sound together. Quote only what you can clearly hear; if a line is unclear, say so rather than guessing. The sound comes first: do not interpret or explain what the lyrics mean.',
  'Do NOT name or guess the artist or the song. Do NOT review, rate, or compare it to other artists. Just what it sounds like and what is sung, with care and specificity.',
  'Two or three paragraphs of plain prose, written straight through. No headings, no bullet points, no numbering, and never count words or annotate the text.'
].join(' ');

function listenPrompt() { return earsMode() === 'whole' ? LISTEN_PROMPT_WHOLE : LISTEN_PROMPT_EXCERPT; }

function isConfigured() { return !!apiKey(); }

function mimeFor(file) {
  switch (path.extname(file).toLowerCase()) {
    case '.mp3': return 'audio/mp3';
    case '.wav': return 'audio/wav';
    case '.m4a': return 'audio/m4a';
    case '.ogg': return 'audio/ogg';
    case '.flac': return 'audio/flac';
    case '.aac': return 'audio/aac';
    case '.aiff': return 'audio/aiff';
    case '.opus': return 'audio/opus';
    case '.webm': return 'audio/webm';
    default: return 'audio/mpeg';
  }
}

/** Files over the inline limit get a 128k MP3 copy in the OS temp dir (ffmpeg). Returns { file, cleanup }. */
async function fitForInline(file) {
  const size = fs.statSync(file).size;
  if (size <= INLINE_LIMIT) return { file, cleanup: () => {} };
  const tmp = path.join(os.tmpdir(), `ears_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.mp3`);
  await run('ffmpeg', ['-y', '-i', file, '-vn', '-b:a', '128k', tmp]);
  return { file: tmp, cleanup: () => { try { fs.unlinkSync(tmp); } catch (_e) {} } };
}

/**
 * Listen to one audio file. Returns the sensory description (string). Throws on any failure so the
 * caller can log loudly and leave the block out — never a silent empty string.
 */
async function listenToFile(filePath, attempt = 1) {
  const key = apiKey();
  const mdl = model();
  if (attempt === 1) console.log(`🎧 ears listening in '${earsMode()}' mode (model ${mdl})`); // ears_v3
  if (!key) throw new Error('no Gemini API key — set it under Ears in Settings, or GEMINI_API_KEY in the environment');
  if (!fs.existsSync(filePath)) throw new Error(`audio file not found: ${filePath}`);
  const { file, cleanup } = await fitForInline(filePath);
  try {
    const data = fs.readFileSync(file).toString('base64');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(mdl)}:generateContent`;
    const body = {
      contents: [{
        role: 'user',
        parts: [
          { text: listenPrompt() }, // ears_v3: per mode
          { inline_data: { mime_type: mimeFor(file), data } }
        ]
      }],
      // Gemini 3.x thinks before it answers and thinking spends from this same budget — keep it big (same lesson as maxTokens: 4000 on image prompts).
      generationConfig: { temperature: attempt > 1 ? 0.7 : 0.4, maxOutputTokens: MAX_TOKENS_BY_MODE[earsMode()] }, // ears_v3: per mode
      // Songs are art. Lyrics about scars, burning, sin and sex are the material, not a threat — with these
      // on, Gemini silently drops its answer (STOP, no text) for any song that quotes a line like that.
      safetySettings: [
        { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
        { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
        { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
        { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' }
      ]
    };
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS_BY_MODE[earsMode()]); // ears_v3: per mode
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(body),
        signal: ctrl.signal
      });
    } finally { clearTimeout(timer); }
    const text = await res.text();
    if (!res.ok) throw new Error(`Gemini ${res.status} (model ${mdl}): ${text.slice(0, 300)}`);
    let parsed;
    try { parsed = JSON.parse(text); } catch (_e) { throw new Error(`Gemini returned non-JSON: ${text.slice(0, 200)}`); }
    const finish = parsed?.candidates?.[0]?.finishReason;
    if (finish && finish !== 'STOP') console.warn(`🎧 ears: Gemini finishReason=${finish} (model ${mdl}) — output may be cut short`);
    const parts = parsed?.candidates?.[0]?.content?.parts || [];
    // Gemini 3.x sometimes returns its reasoning as parts flagged thought:true — that is not the answer. Keep answer text only.
    const out = parts.filter(p => p && p.text && !p.thought).map(p => p.text).join('').trim();
    if (!out) {
      // Gemini 3.x occasionally finishes with STOP and an empty answer (all thinking, no text). Retry once
      // with a warmer temperature; if it happens twice, say exactly what came back so it can be diagnosed.
      const cand = parsed?.candidates?.[0] || {};
      const why = cand.finishReason || parsed?.promptFeedback?.blockReason || 'empty response';
      const thoughtParts = parts.filter(p => p && p.thought).length;
      const blocked = (cand.safetyRatings || []).filter(r => r && r.blocked).map(r => r.category).join(',');
      const detail = `${why}; parts=${parts.length} thought=${thoughtParts}${blocked ? ` blocked=${blocked}` : ''}`;
      if (attempt < 2) {
        console.warn(`🎧 ears: Gemini returned no text (${detail}) — retrying once`);
        return listenToFile(filePath, attempt + 1);
      }
      throw new Error(`Gemini returned no text (${detail})`);
    }
    return out;
  } finally { cleanup(); }
}

/**
 * ears_v2: split the KIND line off a listenToFile() result. Returns { kind: 'music'|'speech', text }.
 * Older results (no KIND line) come back as music, text untouched.
 */
function splitKind(heard) {
  const s = String(heard || '');
  const m = s.match(/^\s*KIND:\s*(music|speech)\s*\n+/i);
  if (!m) return { kind: 'music', text: s.trim() };
  return { kind: m[1].toLowerCase(), text: s.slice(m[0].length).trim() };
}

/** Every audio file on the shelf: [{ name, file }]. name = filename without extension. */
function listTracks() {
  try {
    if (!fs.existsSync(MUSIC_DIR)) return [];
    return fs.readdirSync(MUSIC_DIR)
      .filter(f => AUDIO_EXT.test(f))
      .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
      .map(f => ({ name: f.replace(/\.[^.]+$/, ''), file: path.join(MUSIC_DIR, f) }));
  } catch (_e) { return []; }
}

function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

/** Fuzzy match a requested name against the shelf: exact → startsWith → includes → every word present. */
function findTrack(wanted) {
  const w = norm(wanted);
  if (!w) return null;
  const tracks = listTracks();
  const n = tracks.map(t => ({ ...t, key: norm(t.name) }));
  return n.find(t => t.key === w)
    || n.find(t => t.key.startsWith(w))
    || n.find(t => t.key.includes(w))
    || n.find(t => w.split(' ').every(word => t.key.includes(word)))
    || null;
}

/** "Track A, Track B, Track C" for the prompt, or '' when the shelf is empty. */
function tracksLine() {
  return listTracks().map(t => t.name).join(', ');
}

/** Listen to a shelf track by name. Returns { name, heard }. Throws if no match or Gemini fails. */
async function listenToTrack(wanted) {
  const t = findTrack(wanted);
  if (!t) throw new Error(`no track on the shelf matches "${wanted}"`);
  const heard = splitKind(await listenToFile(t.file)).text; // ears_v2: shelf callers never see the KIND line
  return { name: t.name, heard };
}

module.exports = { isConfigured, listenToFile, listenToTrack, splitKind, earsMode, findTrack, listTracks, tracksLine, MUSIC_DIR, model, apiKey, geminiSettings };
