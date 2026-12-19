/**
 * Web Audio API Tabanlı Düşük Gecikmeli & Sıfır Bellek Sızıntılı Ses Yöneticisi:
 * - Kilitli Aşama 1: buttonHoverSound.mp3 (Navbar, Contact, Works hover)
 * - Kilitli Aşama 2: paperBurnSound.wav, particlesSceneWhooshSound.wav, portalExplosionSound.wav, Slice_Whoosh.wav
 *   (Intro bitiminde yalnızca intro'ya ait 3 büyük WAV PCM tamponu `unload()` ile RAM'den serbest bırakılır!)
 */

export const SOUND_PATHS = {
  buttonHover: "/sounds/hoverSounds/buttonHoverSound.mp3",
  enterHover: "/sounds/hoverSounds/enterHoverSound.wav",
  paperBurn: "/sounds/otherSounds/paperBurnSound.wav",
  particlesWhoosh: "/sounds/otherSounds/particlesSceneWhooshSound.wav",
  portalExplosion: "/sounds/otherSounds/portalExplosionSound.wav",
  sliceWhoosh: "/sounds/otherSounds/Slice_Whoosh.wav",
};

export const DEFAULT_SOUND_CONFIG = {
  enabled: true,
  masterVolume: 0.6,
  // Kilitlenen Aşama 1: Buton Hover
  buttonHover: {
    volume: 0.6,
    playbackRate: 0.92,
    pitchJitter: 0.075,
    cooldownMs: 110,
    maxVoices: 4,
  },
  // Kilitlenen Aşama 2: Sahne & Geçiş Sesleri
  paperBurn: {
    volume: 0.55,
    playbackRate: 0.66,
    delayMs: 0,
    loop: true,
    fadeInSec: 0.18,
    fadeOutSec: 0.4,
    maxDurationSec: 2.8,
  },
  particlesWhoosh: {
    volume: 0.65,
    playbackRate: 0.8,
    delayMs: 460,
    fadeInSec: 0.04,
    fadeOutSec: 0.3,
  },
  portalExplosion: {
    volume: 0.3,
    playbackRate: 1.0,
    delayMs: 380,
    fadeInSec: 0.02,
    fadeOutSec: 0.59,
  },
  sliceWhoosh: {
    volume: 0.4,
    openRate: 0.95,
    closeRate: 0.91,
    fadeInSec: 0.02,
    fadeOutSec: 0.0,
  },
  // Kilitlenen Adım 2: Masaüstü ENTER Hover Parçacık Döngüsü (Kinetik Kıvılcım Sağanağı · 5.8s)
  // Kullanıcı ayarı: master 0.32 × vol 0.16 = 0.0512 etkin kazanç -> site geneli master 0.60 korunarak vol 0.085 ile birebir eşitlendi!
  enterHover: {
    volume: 0.085,
    playbackRate: 1.07,
    filterHz: 3400,
    fadeInSec: 1.16,
    fadeOutSec: 1.36,
  },
};

class SoundManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.buffers = new Map();
    this.loadingPromises = new Map();
    this.lastPlayedAt = new Map();
    this.activeVoices = new Map();
    this.activeNodes = new Map();
    this.enterHoverVoice = null;
    this.fadingEnterVoices = new Set();
    this.unlockListenersBound = false;
    this.stateListeners = new Set();

    this.config = this._cloneDefaults();
  }

  _cloneDefaults() {
    return {
      enabled: DEFAULT_SOUND_CONFIG.enabled,
      masterVolume: DEFAULT_SOUND_CONFIG.masterVolume,
      buttonHover: { ...DEFAULT_SOUND_CONFIG.buttonHover },
      paperBurn: { ...DEFAULT_SOUND_CONFIG.paperBurn },
      particlesWhoosh: { ...DEFAULT_SOUND_CONFIG.particlesWhoosh },
      portalExplosion: { ...DEFAULT_SOUND_CONFIG.portalExplosion },
      sliceWhoosh: { ...DEFAULT_SOUND_CONFIG.sliceWhoosh },
      enterHover: { ...DEFAULT_SOUND_CONFIG.enterHover },
    };
  }

  _ensureContext() {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.config.enabled
        ? this.config.masterVolume
        : 0;
      this.masterGain.connect(this.ctx.destination);
      this.ctx.addEventListener("statechange", () => this._notifyState());
    }
    return this.ctx;
  }

  _notifyState() {
    const state = this.getStatus();
    this.stateListeners.forEach((cb) => {
      try {
        cb(state);
      } catch {
        // Ignore subscriber errors
      }
    });
  }

  subscribeStatus(cb) {
    this.stateListeners.add(cb);
    cb(this.getStatus());
    return () => {
      this.stateListeners.delete(cb);
    };
  }

  getStatus() {
    return {
      contextState: this.ctx ? this.ctx.state : "uninitialized",
      unlocked: Boolean(this.ctx && this.ctx.state === "running"),
      buttonHoverLoaded: this.buffers.has("buttonHover"),
      loadedKeys: Array.from(this.buffers.keys()),
      enterHoverActive: Boolean(this.enterHoverVoice),
      enabled: this.config.enabled,
    };
  }

  bindAutoUnlock() {
    if (typeof window === "undefined" || this.unlockListenersBound) return;
    this.unlockListenersBound = true;

    const handleGesture = () => {
      this.unlock();
      if (this.ctx && this.ctx.state === "running") {
        window.removeEventListener("pointerdown", handleGesture);
        window.removeEventListener("keydown", handleGesture);
        window.removeEventListener("touchstart", handleGesture);
        this.unlockListenersBound = false;
      }
    };

    window.addEventListener("pointerdown", handleGesture, { passive: true });
    window.addEventListener("keydown", handleGesture, { passive: true });
    window.addEventListener("touchstart", handleGesture, { passive: true });
  }

  async unlock() {
    const ctx = this._ensureContext();
    if (!ctx) return false;
    try {
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
    } catch {
      return false;
    }
    this._notifyState();
    return ctx.state === "running";
  }

  async preload(key) {
    const url = SOUND_PATHS[key];
    if (!url || typeof window === "undefined") return null;
    if (this.buffers.has(key)) return this.buffers.get(key);
    if (this.loadingPromises.has(key)) return this.loadingPromises.get(key);

    const ctx = this._ensureContext();
    if (!ctx) return null;

    const promise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
        const contentType = res.headers.get("content-type") || "";
        if (contentType.includes("text/html")) {
          throw new Error(`Unexpected HTML response for audio asset: ${url}`);
        }
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.buffers.set(key, decoded);
        this.loadingPromises.delete(key);
        this._notifyState();
        return decoded;
      })
      .catch(() => {
        this.loadingPromises.delete(key);
        return null;
      });

    this.loadingPromises.set(key, promise);
    return promise;
  }

  preloadAll(keys = Object.keys(SOUND_PATHS)) {
    return Promise.all(keys.map((k) => this.preload(k)));
  }

  /**
   * Tek seferlik intro seslerinin (paperBurn, particlesWhoosh, portalExplosion)
   * decode edilmiş PCM RAM tamponlarını intro bitiminde bellekten serbest bırakır.
   */
  unload(keys = []) {
    keys.forEach((key) => {
      this.stopEffect(key, 0.05);
      if (key === "enterHover") {
        this.stopEnterHoverLoop(0.05, true);
      }
      this.buffers.delete(key);
      this.loadingPromises.delete(key);
      this.lastPlayedAt.delete(key);
    });
    this._notifyState();
  }

  syncMasterGain() {
    if (!this.ctx || !this.masterGain) return;
    const target = this.config.enabled
      ? Math.max(0, Math.min(1, this.config.masterVolume))
      : 0;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
    this._notifyState();
  }

  setEnabled(enabled) {
    this.config.enabled = Boolean(enabled);
    if (!this.config.enabled) {
      this.stopAllEffects(0.12);
    }
    this.syncMasterGain();
    this._notifyState();
    return this.config.enabled;
  }

  stopEffect(key, fadeOutSec = 0.08) {
    const entries = this.activeNodes.get(key);
    if (!entries || !entries.size) return;

    const ctx = this.ctx;
    entries.forEach((entry) => {
      if (entry.timer) {
        clearTimeout(entry.timer);
        entry.timer = null;
      }
      if (entry.source && ctx) {
        try {
          const now = ctx.currentTime;
          if (entry.gain && fadeOutSec > 0.005) {
            entry.gain.gain.cancelScheduledValues(now);
            entry.gain.gain.setValueAtTime(
              Math.max(0.0001, entry.gain.gain.value),
              now,
            );
            entry.gain.gain.linearRampToValueAtTime(0.0001, now + fadeOutSec);
            entry.source.stop(now + fadeOutSec + 0.015);
          } else {
            entry.source.stop(now);
          }
        } catch {
          // Source already stopped
        }
      }
    });
    entries.clear();
  }

  stopAllEffects(fadeOutSec = 0.08) {
    Array.from(this.activeNodes.keys()).forEach((key) =>
      this.stopEffect(key, fadeOutSec),
    );
    this.stopEnterHoverLoop(fadeOutSec);
  }

  /**
   * Sahne & geçiş efektlerini çalar.
   * İlk kullanıcı tıklamasıyla (örn. ENTER) eşzamanlı çağrıldığında AudioContext henüz resume
   * oluyorsa bile `delayMs` veya micro-resume sonrası sorunsuz tetiklenir.
   */
  playEffect(key, overrides = {}) {
    if (!this.config.enabled) return false;
    const ctx = this._ensureContext();
    if (!ctx) return false;

    const cfg = this.config[key] || {};
    const volume = overrides.volume ?? cfg.volume ?? 0.6;
    const playbackRate = overrides.playbackRate ?? cfg.playbackRate ?? 1.0;
    const delayMs = overrides.delayMs ?? cfg.delayMs ?? 0;
    const loop = overrides.loop ?? cfg.loop ?? false;
    const fadeInSec = overrides.fadeInSec ?? cfg.fadeInSec ?? 0.02;
    const fadeOutSec = overrides.fadeOutSec ?? cfg.fadeOutSec ?? 0.15;
    const maxDurationSec = overrides.maxDurationSec ?? cfg.maxDurationSec ?? 0;
    const replacePrevious = overrides.replacePrevious ?? true;

    // If non-delayed and context is strictly suspended (no gesture yet), skip quietly
    if (delayMs === 0 && ctx.state !== "running" && !overrides.waitForUnlock) {
      return false;
    }

    const needsBuffer = !this.buffers.has(key);
    if (needsBuffer) {
      this.preload(key);
      if (delayMs === 0 && !overrides.waitForUnlock) return false;
    }

    if (replacePrevious) {
      this.stopEffect(key, 0.05);
    }

    let bucket = this.activeNodes.get(key);
    if (!bucket) {
      bucket = new Set();
      this.activeNodes.set(key, bucket);
    }

    const entry = { source: null, gain: null, timer: null };
    bucket.add(entry);

    const startPlayback = () => {
      entry.timer = null;
      const buffer = this.buffers.get(key);
      if (
        !buffer ||
        !this.config.enabled ||
        !this.ctx ||
        this.ctx.state !== "running"
      ) {
        bucket.delete(entry);
        return;
      }

      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = Boolean(loop);
      source.playbackRate.value = Math.max(0.4, Math.min(2.2, playbackRate));

      const gainNode = this.ctx.createGain();
      const now = this.ctx.currentTime;
      const targetVol = Math.max(0, Math.min(1.5, volume));

      if (fadeInSec > 0.005) {
        gainNode.gain.setValueAtTime(0.0001, now);
        gainNode.gain.linearRampToValueAtTime(targetVol, now + fadeInSec);
      } else {
        gainNode.gain.setValueAtTime(targetVol, now);
      }

      source.connect(gainNode);
      gainNode.connect(this.masterGain);

      entry.source = source;
      entry.gain = gainNode;

      const naturalDur = buffer.duration / source.playbackRate.value;
      const effectiveDur =
        maxDurationSec > 0
          ? loop
            ? maxDurationSec
            : Math.min(naturalDur, maxDurationSec)
          : loop
            ? 0
            : naturalDur;

      if (effectiveDur > 0 && fadeOutSec > 0.005) {
        const fadeStart = Math.max(
          now + fadeInSec,
          now + effectiveDur - fadeOutSec,
        );
        gainNode.gain.setValueAtTime(targetVol, fadeStart);
        gainNode.gain.linearRampToValueAtTime(0.0001, now + effectiveDur);
      }

      source.onended = () => {
        try {
          source.disconnect();
          gainNode.disconnect();
        } catch {
          // Already disconnected
        }
        bucket.delete(entry);
      };

      source.start(now);
      if (effectiveDur > 0 && (loop || maxDurationSec > 0)) {
        source.stop(now + effectiveDur + 0.02);
      }
    };

    if (delayMs > 0) {
      entry.timer = setTimeout(startPlayback, delayMs);
    } else if (
      overrides.waitForUnlock &&
      (ctx.state !== "running" || !this.buffers.has(key))
    ) {
      Promise.all([this.unlock(), this.preload(key)]).then(([ok, buf]) => {
        if (ok && buf && bucket.has(entry)) startPlayback();
        else bucket.delete(entry);
      });
    } else {
      startPlayback();
    }

    return true;
  }

  /**
   * Kilitli Aşama 1: Buton hover sesi (buttonHoverSound.mp3)
   */
  playButtonHover(options = {}) {
    if (!this.config.enabled) return false;
    const ctx = this._ensureContext();
    if (!ctx || ctx.state !== "running") return false;

    const buffer = this.buffers.get("buttonHover");
    if (!buffer) {
      this.preload("buttonHover");
      return false;
    }

    const cfg = this.config.buttonHover;
    const now = performance.now();
    const last = this.lastPlayedAt.get("buttonHover") || 0;
    if (!options.bypassCooldown && now - last < cfg.cooldownMs) {
      return false;
    }

    const activeCount = this.activeVoices.get("buttonHover") || 0;
    if (activeCount >= cfg.maxVoices) {
      return false;
    }

    this.lastPlayedAt.set("buttonHover", now);
    this.activeVoices.set("buttonHover", activeCount + 1);

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const jitter =
      cfg.pitchJitter > 0 ? (Math.random() * 2 - 1) * cfg.pitchJitter : 0;
    const rate = Math.max(0.5, Math.min(2.0, cfg.playbackRate + jitter));
    source.playbackRate.value = rate;

    const gainNode = ctx.createGain();
    const volumeScale = options.volumeScale ?? 1.0;
    gainNode.gain.value = Math.max(0, Math.min(1.5, cfg.volume * volumeScale));

    source.connect(gainNode);
    gainNode.connect(this.masterGain);

    source.onended = () => {
      try {
        source.disconnect();
        gainNode.disconnect();
      } catch {
        // Already disconnected
      }
      const cur = this.activeVoices.get("buttonHover") || 1;
      this.activeVoices.set("buttonHover", Math.max(0, cur - 1));
    };

    source.start(0);
    return true;
  }

  /**
   * Kilitli Aşama 2: Navbar Hamburger açılış / kapanış Slice Whoosh sesi
   */
  playSliceWhoosh(isOpening = true) {
    const cfg = this.config.sliceWhoosh;
    return this.playEffect("sliceWhoosh", {
      playbackRate: isOpening ? cfg.openRate : cfg.closeRate,
      delayMs: 0,
      waitForUnlock: true,
    });
  }

  /**
   * Kilitlenen Masaüstü ENTER Hover Parçacık Döngüsü (Kinetik Kıvılcım Sağanağı · 5.8s):
   * - BufferSource (loop: true) -> BiquadFilter (yumuşak açılan 3400Hz lowpass) -> Gain -> masterGain
   * - Hızlı ardışık hover-in/out girişimlerinde birikme olmaz; eski fading sesler hızla söndürülür
   * - Hover bırakılınca 1.36s pürüzsüz sönümlenir ve tüm düğümler disconnect() ile bellekten temizlenir.
   */
  startEnterHoverLoop() {
    if (!this.config.enabled) return false;
    const ctx = this._ensureContext();
    if (!ctx || ctx.state !== "running") return false;

    const buffer = this.buffers.get("enterHover");
    if (!buffer) {
      this.preload("enterHover");
      return false;
    }

    // Stop any previous active or lingering fading enterHover voice swiftly (prevents voice pile-up!)
    if (this.enterHoverVoice || this.fadingEnterVoices.size > 0) {
      this.stopEnterHoverLoop(0.12, true);
    }

    const cfg = this.config.enterHover;
    const now = ctx.currentTime;
    const fadeIn = Math.max(0.04, cfg.fadeInSec);
    const targetVol = Math.max(0.001, Math.min(1.5, cfg.volume));
    const targetHz = Math.max(400, Math.min(18000, cfg.filterHz));

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.setValueAtTime(
      Math.max(0.5, Math.min(1.8, cfg.playbackRate)),
      now,
    );

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.setValueAtTime(0.75, now);
    filter.frequency.setValueAtTime(Math.max(350, targetHz * 0.45), now);
    filter.frequency.exponentialRampToValueAtTime(targetHz, now + fadeIn * 1.15);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(targetVol, now + fadeIn);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    const voice = { source, filter, gain };
    source.onended = () => {
      this.fadingEnterVoices.delete(voice);
      try {
        source.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // Already disconnected
      }
      if (this.enterHoverVoice === voice) {
        this.enterHoverVoice = null;
        this._notifyState();
      }
    };

    source.start(now);
    this.enterHoverVoice = voice;
    this._notifyState();
    return true;
  }

  _rampStopEnterVoice(voice, fadeOutSec) {
    const ctx = this.ctx;
    if (!ctx) return;
    const fadeOut = Math.max(0.04, fadeOutSec);
    const now = ctx.currentTime;
    this.fadingEnterVoices.add(voice);
    try {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(
        Math.max(0.0001, voice.gain.gain.value),
        now,
      );
      // Logarithmic exponential fade-out feels natural and smooth to human hearing (zero abrupt cutoff!)
      voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + fadeOut);
      voice.filter.frequency.cancelScheduledValues(now);
      voice.filter.frequency.setValueAtTime(
        Math.max(350, voice.filter.frequency.value),
        now,
      );
      voice.filter.frequency.exponentialRampToValueAtTime(
        Math.max(280, voice.filter.frequency.value * 0.35),
        now + fadeOut,
      );
      voice.source.stop(now + fadeOut + 0.04);
    } catch {
      this.fadingEnterVoices.delete(voice);
      try {
        voice.source.disconnect();
        voice.filter.disconnect();
        voice.gain.disconnect();
      } catch {
        // Ignore cleanup edge case
      }
    }
  }

  stopEnterHoverLoop(customFadeOutSec, flushFading = false) {
    const fadeOut = customFadeOutSec ?? this.config.enterHover.fadeOutSec;

    if (flushFading && this.fadingEnterVoices.size > 0) {
      Array.from(this.fadingEnterVoices).forEach((v) =>
        this._rampStopEnterVoice(v, fadeOut),
      );
    }

    const voice = this.enterHoverVoice;
    if (!voice) return;
    this.enterHoverVoice = null;
    this._notifyState();
    this._rampStopEnterVoice(voice, fadeOut);
  }
}

export const soundManager = new SoundManager();
export default soundManager;
