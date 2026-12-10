import { ProfileStore } from "../storage/ProfileStore";

interface AudioEntry {
  key: string;
  url: string;
  oggUrl?: string;
  type: "bgm" | "sfx";
  loop?: boolean;
  volume?: number;
}

class AudioManagerImpl {
  private entries = new Map<string, AudioEntry>();
  private currentBgm: HTMLAudioElement | null = null;
  private currentBgmKey = "";
  private pendingBgmKey = "";
  private sfxPool = new Map<string, HTMLAudioElement[]>();
  private loaded = false;

  async init(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    try {
      const base = (import.meta.env.BASE_URL ?? "./").replace(/\/$/, "") + "/";
      const resp = await fetch(`${base}assets/audio/audio-manifest.json`,{cache:'no-cache'});
      if (!resp.ok) return;
      const json = (await resp.json()) as { assets?: AudioEntry[] };
      for (const a of json.assets ?? []) {
        this.entries.set(a.key, a);
      }
      if (this.pendingBgmKey) {
        const k = this.pendingBgmKey;
        this.pendingBgmKey = "";
        this.playBgm(k);
      }
    } catch {
      // ignore offline audio manifest error
    }
  }

  private resolveSrc(entry: AudioEntry): string {
    const path = entry.oggUrl ?? entry.url;
    const base = (import.meta.env.BASE_URL ?? "./").replace(/\/$/, "") + "/";
    return `${base}assets/${path}`;
  }

  playBgm(key: string, crossfadeSec = 0.28): void {
    if (!this.entries.size && !this.loaded) {
      this.pendingBgmKey = key;
    }
    if (this.currentBgmKey === key && this.currentBgm) {
      this.syncBgmVolume();
      if (this.currentBgm.paused && !ProfileStore.get().muted) {
        void this.currentBgm.play().catch(() => undefined);
      }
      return;
    }
    const entry = this.entries.get(key);
    if (!entry) {
      this.pendingBgmKey = key;
      return;
    }

    const prof = ProfileStore.get();
    const targetVol = Math.max(0, Math.min(1, (entry.volume ?? 0.55) * prof.bgmVolume));

    // Smooth crossfade out of existing track
    const oldBgm = this.currentBgm;
    if (oldBgm) {
      if (crossfadeSec > 0 && !prof.muted) {
        const startVol = oldBgm.volume;
        const startTime = performance.now();
        const fadeDuration = crossfadeSec * 1000;
        const fadeOutStep = () => {
          const elapsed = performance.now() - startTime;
          const progress = Math.min(1, elapsed / fadeDuration);
          oldBgm.volume = Math.max(0, startVol * (1 - progress));
          if (progress < 1) {
            requestAnimationFrame(fadeOutStep);
          } else {
            oldBgm.pause();
            oldBgm.src = "";
          }
        };
        requestAnimationFrame(fadeOutStep);
      } else {
        oldBgm.pause();
        oldBgm.src = "";
      }
      this.currentBgm = null;
    }

    const el = new Audio(this.resolveSrc(entry));
    el.loop = true;
    this.currentBgm = el;
    this.currentBgmKey = key;

    if (prof.muted) {
      el.volume = 0;
      el.pause();
      return;
    }

    // Smooth crossfade in of new track
    if (crossfadeSec > 0) {
      el.volume = 0;
      void el.play().then(() => {
        const startTime = performance.now();
        const fadeDuration = crossfadeSec * 1000;
        const fadeInStep = () => {
          if (this.currentBgm !== el || ProfileStore.get().muted) return;
          const elapsed = performance.now() - startTime;
          const progress = Math.min(1, elapsed / fadeDuration);
          const currentTarget = Math.max(0, Math.min(1, (entry.volume ?? 0.55) * ProfileStore.get().bgmVolume));
          el.volume = Math.min(1, currentTarget * progress);
          if (progress < 1) {
            requestAnimationFrame(fadeInStep);
          } else {
            el.volume = currentTarget;
          }
        };
        requestAnimationFrame(fadeInStep);
      }).catch(() => undefined);
    } else {
      el.volume = targetVol;
      void el.play().catch(() => undefined);
    }
  }

  playSfx(key: string, volumeScale = 1): void {
    const prof = ProfileStore.get();
    if (prof.muted) return;
    const entry = this.entries.get(key);
    if (!entry) return;
    const vol = Math.max(0, Math.min(1, (entry.volume ?? 0.5) * prof.sfxVolume * volumeScale));
    if (vol <= 0.01) return;

    const pool = this.sfxPool.get(key) ?? [];
    let el = pool.find((item) => item.paused || item.ended);
    if (!el && pool.length < 4) {
      el = new Audio(this.resolveSrc(entry));
      pool.push(el);
      this.sfxPool.set(key, pool);
    }
    if (!el) el = pool[0];
    if (!el) return;
    el.currentTime = 0;
    el.volume = vol;
    void el.play().catch(() => undefined);
  }

  syncBgmVolume(): void {
    if (!this.currentBgm) return;
    const prof = ProfileStore.get();
    const entry = this.entries.get(this.currentBgmKey);
    if (prof.muted) {
      this.currentBgm.volume = 0;
      this.currentBgm.pause();
    } else {
      this.currentBgm.volume = Math.max(0, Math.min(1, (entry?.volume ?? 0.55) * prof.bgmVolume));
      if (this.currentBgm.paused) {
        void this.currentBgm.play().catch(() => undefined);
      }
    }
  }

  toggleMute(): boolean {
    const muted = !ProfileStore.get().muted;
    ProfileStore.save({ muted });
    this.syncBgmVolume();
    return muted;
  }

  playParry(): void {
    if (ProfileStore.get().muted) return;
    this.playSfx('sfx_crit', 1.2);
    try {
      const ctx = (window as unknown as { __audioCtx?: AudioContext }).__audioCtx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      if (ctx.state === 'suspended') void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.04);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.28);
      gain.gain.setValueAtTime(0.35, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.005, ctx.currentTime + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.33);
    } catch {}
  }

  playBlock(): void {
    if (ProfileStore.get().muted) return;
    this.playSfx('sfx_hit', 0.9);
    try {
      const ctx = (window as unknown as { __audioCtx?: AudioContext }).__audioCtx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      if (ctx.state === 'suspended') void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.005, ctx.currentTime + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.16);
    } catch {}
  }

  playGuardBreak(): void {
    if (ProfileStore.get().muted) return;
    this.playSfx('sfx_hero_down', 1.0);
    try {
      const ctx = (window as unknown as { __audioCtx?: AudioContext }).__audioCtx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      if (ctx.state === 'suspended') void ctx.resume();
      const now = ctx.currentTime;

      // 1. High shattering crystal/glass transient burst
      const bufferSize = Math.floor(ctx.sampleRate * 0.25);
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.045));
      }
      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'highpass';
      noiseFilter.frequency.setValueAtTime(1300, now);
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.55, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      whiteNoise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      whiteNoise.start(now);

      // 2. Heavy snapping metallic tone plunging downwards
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.28);
      gain.gain.setValueAtTime(0.5, now);
      gain.gain.exponentialRampToValueAtTime(0.005, now + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.31);

      // 3. High-pitched crystalline dissonance ping
      const ping = ctx.createOscillator();
      const pingGain = ctx.createGain();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(1920, now);
      ping.frequency.exponentialRampToValueAtTime(740, now + 0.18);
      pingGain.gain.setValueAtTime(0.4, now);
      pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      ping.connect(pingGain);
      pingGain.connect(ctx.destination);
      ping.start(now);
      ping.stop(now + 0.21);
    } catch {}
  }

  playAnvilHammer(): void {
    if (ProfileStore.get().muted) return;
    this.playSfx('sfx_hit', 0.85);
    try {
      const ctx = (window as unknown as { __audioCtx?: AudioContext }).__audioCtx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      if (ctx.state === 'suspended') void ctx.resume();
      const now = ctx.currentTime;
      // High bright metallic clink
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(1480, now);
      osc1.frequency.exponentialRampToValueAtTime(2960, now + 0.02);
      osc1.frequency.exponentialRampToValueAtTime(740, now + 0.22);
      gain1.gain.setValueAtTime(0.4, now);
      gain1.gain.exponentialRampToValueAtTime(0.005, now + 0.25);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.26);
      // Low resonant iron body
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(320, now);
      osc2.frequency.exponentialRampToValueAtTime(160, now + 0.35);
      gain2.gain.setValueAtTime(0.35, now);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now);
      osc2.stop(now + 0.39);
    } catch {}
  }

  playPortalActivate(): void {
    if (ProfileStore.get().muted) return;
    this.playSfx('sfx_wave_start', 0.8);
    try {
      const ctx = (window as unknown as { __audioCtx?: AudioContext }).__audioCtx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      if (ctx.state === 'suspended') void ctx.resume();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.45);
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.35, now + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.005, now + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.58);
    } catch {}
  }

  unlock(): void {
    try {
      const ctx = (window as unknown as { __audioCtx?: AudioContext }).__audioCtx;
      if (ctx && ctx.state === 'suspended') void ctx.resume();
    } catch {}
    this.syncBgmVolume();
    if (this.currentBgm && this.currentBgm.paused && !ProfileStore.get().muted) {
      void this.currentBgm.play().catch(() => undefined);
    }
  }
}

export const AudioManager = new AudioManagerImpl();
