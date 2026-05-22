/**
 * AudioManager — singleton for BGM, SFX, and Pokémon cries.
 *
 * BGM:   HTML <audio> element with loop. Place files in apps/web/public/audio/:
 *          bgm-home.mp3   — ambient music for the home screen
 *          bgm-lobby.mp3  — selection music for the lobby
 *          bgm-battle.mp3 — battle music
 *        Missing files are handled gracefully (silent failure).
 *
 * SFX:   Web Audio API generated tones — no external files needed.
 *          "hit"             — short attack thud
 *          "super-effective" — sharp high-pitched sting
 *          "not-very"        — dull low thud
 *          "critical"        — metallic ring
 *          "faint"           — descending sweep
 *          "mega"            — ascending power chord
 *
 * Cries: Played from URL stored in PokéDoc (PokéAPI GitHub CDN OGG files).
 *        Falls back to silence on network error.
 *
 * Mute: persisted in localStorage key "audio_muted".
 */

const MUTE_KEY = "audio_muted";

class AudioManager {
  private bgmEl: HTMLAudioElement | null = null;
  private bgmUrl: string | null = null;
  private ctx: AudioContext | null = null;
  private _muted: boolean;

  constructor() {
    this._muted = localStorage.getItem(MUTE_KEY) === "true";
  }

  // ─── Mute ────────────────────────────────────────────────────────────────

  get muted(): boolean {
    return this._muted;
  }

  setMuted(val: boolean) {
    this._muted = val;
    localStorage.setItem(MUTE_KEY, String(val));
    if (this.bgmEl) this.bgmEl.muted = val;
  }

  toggleMute(): boolean {
    this.setMuted(!this._muted);
    return this._muted;
  }

  // ─── BGM ─────────────────────────────────────────────────────────────────

  playBgm(url: string, volume = 0.4) {
    // Already playing the same track — do nothing
    if (this.bgmEl && this.bgmUrl === url && !this.bgmEl.paused) return;

    this.stopBgm();

    const el = new Audio(url);
    el.loop = true;
    el.volume = volume;
    el.muted = this._muted;
    el.play().catch(() => {/* autoplay blocked or file missing — silent */});
    this.bgmEl = el;
    this.bgmUrl = url;
  }

  stopBgm() {
    if (this.bgmEl) {
      this.bgmEl.pause();
      this.bgmEl.src = "";
      this.bgmEl = null;
      this.bgmUrl = null;
    }
  }

  // ─── Cries ───────────────────────────────────────────────────────────────

  playCry(url: string | undefined) {
    if (!url || this._muted) return;
    const el = new Audio(url);
    el.volume = 0.7;
    el.play().catch(() => {/* network error or format unsupported — silent */});
  }

  // ─── SFX (Web Audio API tones) ───────────────────────────────────────────

  playSfx(type: "hit" | "super-effective" | "not-very" | "critical" | "faint" | "mega") {
    if (this._muted) return;
    this._ensureCtx();
    const ctx = this.ctx!;
    switch (type) {
      case "hit":           return this._tone(ctx, 220, 0.08, "square", 0.18);
      case "super-effective": return this._chord(ctx, [440, 660, 880], 0.07, "sine", 0.25);
      case "not-very":      return this._tone(ctx, 110, 0.05, "triangle", 0.22);
      case "critical":      return this._chord(ctx, [523, 659, 784], 0.08, "sine", 0.30);
      case "faint":         return this._sweep(ctx, 440, 55, 0.08, 0.60);
      case "mega":          return this._arpeggio(ctx, [261, 329, 392, 523], 0.08, 0.08, "sine");
    }
  }

  // ─── Web Audio helpers ───────────────────────────────────────────────────

  private _ensureCtx() {
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
  }

  /** Single tone with quick fade-out */
  private _tone(
    ctx: AudioContext,
    freq: number,
    gain: number,
    type: OscillatorType,
    duration: number,
  ) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  }

  /** Simultaneous chord */
  private _chord(
    ctx: AudioContext,
    freqs: number[],
    gain: number,
    type: OscillatorType,
    duration: number,
  ) {
    for (const f of freqs) this._tone(ctx, f, gain / freqs.length, type, duration);
  }

  /** Frequency sweep (descending/ascending) */
  private _sweep(
    ctx: AudioContext,
    fromFreq: number,
    toFreq: number,
    gain: number,
    duration: number,
  ) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(fromFreq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(toFreq, ctx.currentTime + duration * 0.8);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  }

  /** Sequential arpeggio */
  private _arpeggio(
    ctx: AudioContext,
    freqs: number[],
    gain: number,
    step: number,
    type: OscillatorType,
  ) {
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.value = f;
      const t = ctx.currentTime + i * step;
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + step * 1.5);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + step * 2);
    });
  }
}

export const audio = new AudioManager();

// BGM URLs — Vite resolves these to hashed asset paths at build time.
import bgmHome    from "../assets/audio/bgm-home.mp3";
import bgmPokedex from "../assets/audio/bgm-pokedex.mp3";
import bgmLobby   from "../assets/audio/bgm-lobby.mp3";
import bgmDraft   from "../assets/audio/bgm-draft.mp3";
import bgmBattle1 from "../assets/audio/bgm-battle-1.mp3";
import bgmBattle2 from "../assets/audio/bgm-battle-2.mp3";
import bgmBattle3 from "../assets/audio/bgm-battle-3.mp3";

export const BGM = {
  home:    bgmHome,
  pokedex: bgmPokedex,
  lobby:   bgmLobby,
  draft:   bgmDraft,
  battle:  bgmBattle1, // legacy; prefer randomBattle()
} as const;

const BATTLE_TRACKS = [bgmBattle1, bgmBattle2, bgmBattle3];
export function randomBattleBgm(): string {
  return BATTLE_TRACKS[Math.floor(Math.random() * BATTLE_TRACKS.length)];
}
