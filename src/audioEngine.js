// Campfire Rainy Night Audio Engine: Purrple Cat Lofi MP3s + Web Audio Fire Crackle & Pine Rain
const TRACKS = [
  { name: 'Cold & Rainy', file: './assets/audio/lofi_cold_rainy.mp3' },
  { name: 'Short Walk', file: './assets/audio/lofi_short_walk.mp3' },
  { name: 'Friends Forever', file: './assets/audio/lofi_friends_forever.mp3' },
  { name: 'Just a Dream', file: './assets/audio/lofi_just_a_dream.mp3' },
];

export class CampAudioEngine {
  constructor() {
    this.trackIndex = 0;
    this.levels = { music: 5, fire: 6, rain: 5 }; // 0..8
    this.isPlaying = false;
    this.userPaused = false;
    this.ctx = null;
    this.fireGain = null;
    this.rainGain = null;
    this.crackleTimer = null;

    this.audioEl = new Audio();
    this.audioEl.preload = 'auto';
    this.audioEl.loop = false;
    this.audioEl.src = TRACKS[0].file;
    this.audioEl.volume = (this.levels.music / 8) * 0.55;
    this.audioEl.addEventListener('ended', () => {
      this.nextTrack(true);
    });
  }

  getTrackName() {
    return TRACKS[this.trackIndex].name;
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();

    // 1) Pine Rain & Soft Wind: filtered brown-ish noise buffer
    const len = this.ctx.sampleRate * 3;
    const rainBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const rData = rainBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.06 * white) / 1.06;
      rData[i] = last * 2.4 + white * 0.12;
    }
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = rainBuf;
    rainSrc.loop = true;

    const rainLP = this.ctx.createBiquadFilter();
    rainLP.type = 'bandpass';
    rainLP.frequency.value = 1150;
    rainLP.Q.value = 0.55;

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = (this.levels.rain / 8) * 0.16;

    rainSrc.connect(rainLP);
    rainLP.connect(this.rainGain);
    this.rainGain.connect(this.ctx.destination);
    rainSrc.start();

    // 2) Campfire warm low rumble + random crackle pops
    const fireBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const fData = fireBuf.getChannelData(0);
    let fLast = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      fLast = (fLast + 0.02 * w) / 1.02;
      fData[i] = fLast * 3.2;
    }
    const fireSrc = this.ctx.createBufferSource();
    fireSrc.buffer = fireBuf;
    fireSrc.loop = true;

    const fireLP = this.ctx.createBiquadFilter();
    fireLP.type = 'lowpass';
    fireLP.frequency.value = 260;

    this.fireGain = this.ctx.createGain();
    this.fireGain.gain.value = (this.levels.fire / 8) * 0.24;

    fireSrc.connect(fireLP);
    fireLP.connect(this.fireGain);
    this.fireGain.connect(this.ctx.destination);
    fireSrc.start();

    this.startCrackles();
  }

  startCrackles() {
    if (this.crackleTimer) return;
    const schedule = () => {
      if (!this.ctx || !this.isPlaying || this.levels.fire <= 0) {
        this.crackleTimer = setTimeout(schedule, 400);
        return;
      }
      const now = this.ctx.currentTime;
      const dur = 0.014 + Math.random() * 0.025;
      const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) {
        const env = Math.pow(1 - i / d.length, 2.2);
        d[i] = (Math.random() * 2 - 1) * env;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1800 + Math.random() * 2800;
      bp.Q.value = 2.4;

      const g = this.ctx.createGain();
      g.gain.value = (this.levels.fire / 8) * (0.06 + Math.random() * 0.11);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.ctx.destination);
      src.start(now);

      this.crackleTimer = setTimeout(schedule, 120 + Math.random() * 620);
    };
    schedule();
  }

  async start() {
    this.userPaused = false;
    this.ensureContext();
    try {
      await this.audioEl.play();
      this.isPlaying = true;
      this.applyLevels();
      return true;
    } catch {
      this.isPlaying = false;
      return false;
    }
  }

  pause() {
    this.userPaused = true;
    this.isPlaying = false;
    this.audioEl.pause();
    if (this.fireGain) this.fireGain.gain.value = 0;
    if (this.rainGain) this.rainGain.gain.value = 0;
  }

  async toggle() {
    if (this.isPlaying) {
      this.pause();
      return false;
    }
    return this.start();
  }

  setLevel(channel, val) {
    this.levels[channel] = Math.max(0, Math.min(8, val));
    this.applyLevels();
  }

  applyLevels() {
    this.audioEl.volume = (this.levels.music / 8) * 0.55;
    if (this.fireGain) {
      this.fireGain.gain.value = this.isPlaying ? (this.levels.fire / 8) * 0.24 : 0;
    }
    if (this.rainGain) {
      this.rainGain.gain.value = this.isPlaying ? (this.levels.rain / 8) * 0.16 : 0;
    }
  }

  nextTrack(autoPlay = false) {
    this.trackIndex = (this.trackIndex + 1) % TRACKS.length;
    this.audioEl.src = TRACKS[this.trackIndex].file;
    if (this.isPlaying || autoPlay) this.audioEl.play().catch(() => {});
  }

  prevTrack() {
    this.trackIndex = (this.trackIndex - 1 + TRACKS.length) % TRACKS.length;
    this.audioEl.src = TRACKS[this.trackIndex].file;
    if (this.isPlaying) this.audioEl.play().catch(() => {});
  }
}
