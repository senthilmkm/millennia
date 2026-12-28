import { Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { AudioPlayer } from 'expo-audio';

const TICK_ASSET = require('../../assets/sounds/tick.wav');
const ECLIPSE_ASSET = require('../../assets/sounds/eclipse.wav');
const DISCOVERY_ASSET = require('../../assets/sounds/discovery.wav');

/**
 * Cross-platform Horology Sound Engine:
 * - iOS & Android: uses Expo SDK 58 `expo-audio` with bundled offline WAV assets
 *   and `playsInSilentMode: true` + `interruptionMode: 'mixWithOthers'`.
 * - Web: uses zero-latency pure Web Audio API synthesis.
 */
class HorologySoundEngine {
  private ctx: AudioContext | null = null;
  private lastTickMs = 0;

  // Native expo-audio players (lazily initialized)
  private nativeReady = false;
  private tickPlayer: AudioPlayer | null = null;
  private eclipsePlayer: AudioPlayer | null = null;
  private discoveryPlayer: AudioPlayer | null = null;

  private ensureNativePlayers() {
    if (Platform.OS === 'web' || this.nativeReady) return;
    this.nativeReady = true;
    try {
      setAudioModeAsync({
        playsInSilentMode: true,
        interruptionMode: 'mixWithOthers',
      }).catch(() => {});

      this.tickPlayer = createAudioPlayer(TICK_ASSET);
      this.tickPlayer.volume = 0.55;

      this.eclipsePlayer = createAudioPlayer(ECLIPSE_ASSET);
      this.eclipsePlayer.volume = 0.85;

      this.discoveryPlayer = createAudioPlayer(DISCOVERY_ASSET);
      this.discoveryPlayer.volume = 0.85;
    } catch {
      // Gracefully ignore if audio module unavailable in headless test runner
    }
  }

  private replayNative(player: AudioPlayer | null) {
    if (!player) return;
    try {
      player.seekTo(0).catch(() => {});
      player.play();
    } catch {
      // Ignore playback race errors
    }
  }

  private getCtx(): AudioContext | null {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return null;
      try {
        this.ctx = new Ctx();
      } catch {
        return null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Crisp Swiss mechanical watch escapement tick */
  playTick(enabled: boolean) {
    if (!enabled) return;
    const nowMs = Date.now();
    const minInterval = Platform.OS === 'web' ? 28 : 75;
    if (nowMs - this.lastTickMs < minInterval) return;
    this.lastTickMs = nowMs;

    if (Platform.OS !== 'web') {
      this.ensureNativePlayers();
      this.replayNative(this.tickPlayer);
      return;
    }

    const ctx = this.getCtx();
    if (!ctx) return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1650, t);
      osc.frequency.exponentialRampToValueAtTime(520, t + 0.018);

      gain.gain.setValueAtTime(0.035, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.025);
    } catch {
      // Ignore Web Audio autoplay blocks
    }
  }

  /** Deep cinematic sub-bass + harmonic chime when locking onto an eclipse or omen */
  playEclipseChime(enabled: boolean, kind: 'solar' | 'lunar' | 'history' = 'solar') {
    if (!enabled) return;

    if (Platform.OS !== 'web') {
      this.ensureNativePlayers();
      this.replayNative(this.eclipsePlayer);
      return;
    }

    const ctx = this.getCtx();
    if (!ctx) return;
    try {
      const t = ctx.currentTime;
      const baseFreq = kind === 'solar' ? 110 : kind === 'lunar' ? 146.83 : 220;

      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(baseFreq, t);
      sub.frequency.exponentialRampToValueAtTime(baseFreq * 0.92, t + 0.9);
      subGain.gain.setValueAtTime(0.001, t);
      subGain.gain.linearRampToValueAtTime(0.11, t + 0.06);
      subGain.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
      sub.connect(subGain);
      subGain.connect(ctx.destination);
      sub.start(t);
      sub.stop(t + 1.05);

      const chime = ctx.createOscillator();
      const chimeGain = ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(baseFreq * 3, t);
      chimeGain.gain.setValueAtTime(0.001, t);
      chimeGain.gain.linearRampToValueAtTime(0.045, t + 0.03);
      chimeGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
      chime.connect(chimeGain);
      chimeGain.connect(ctx.destination);
      chime.start(t);
      chime.stop(t + 0.8);
    } catch {
      // Ignore
    }
  }

  /** Ascending celestial chord when solving a Cosmic Detective clue */
  playDiscoveryChord(enabled: boolean) {
    if (!enabled) return;

    if (Platform.OS !== 'web') {
      this.ensureNativePlayers();
      this.replayNative(this.discoveryPlayer);
      return;
    }

    const ctx = this.getCtx();
    if (!ctx) return;
    try {
      const notes = [392.0, 493.88, 587.33, 783.99];
      notes.forEach((freq, idx) => {
        const t = ctx.currentTime + idx * 0.07;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.055, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.7);
      });
    } catch {
      // Ignore
    }
  }
}

export const SoundEngine = new HorologySoundEngine();
