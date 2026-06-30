// ============================================================
// audio.js - 音效管理（Web Audio API 合成）
// ============================================================
window.FireEscape = window.FireEscape || {};

function AudioManager() {
  this.ctx = null;
  this.enabled = true;
  this.initialized = false;
  this.masterGain = null;
  this.fireNode = null;
  this.fireGain = null;
}

AudioManager.prototype.init = function () {
  if (this.initialized) return;
  try {
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.3;
    this.masterGain.connect(this.ctx.destination);
    this.initialized = true;
  } catch (e) {
    this.enabled = false;
  }
};

AudioManager.prototype.resume = function () {
  if (this.ctx && this.ctx.state === 'suspended') {
    this.ctx.resume();
  }
};

// 播放音調
AudioManager.prototype.playTone = function (freq, duration, type, volume) {
  if (!this.enabled || !this.ctx) return;
  var osc = this.ctx.createOscillator();
  var gain = this.ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume || 0.2, this.ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
  osc.connect(gain);
  gain.connect(this.masterGain);
  osc.start();
  osc.stop(this.ctx.currentTime + duration);
};

// 正確答案音效
AudioManager.prototype.playCorrect = function () {
  this.playTone(523, 0.15, 'sine', 0.3);
  var self = this;
  setTimeout(function () {
    self.playTone(659, 0.15, 'sine', 0.3);
  }, 100);
  setTimeout(function () {
    self.playTone(784, 0.3, 'sine', 0.3);
  }, 200);
};

// 錯誤答案音效
AudioManager.prototype.playWrong = function () {
  this.playTone(200, 0.3, 'sawtooth', 0.2);
  var self = this;
  setTimeout(function () {
    self.playTone(150, 0.4, 'sawtooth', 0.2);
  }, 200);
};

// 警報音效
AudioManager.prototype.playAlarm = function () {
  if (!this.enabled || !this.ctx) return;
  var osc = this.ctx.createOscillator();
  var gain = this.ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(800, this.ctx.currentTime);
  osc.frequency.setValueAtTime(600, this.ctx.currentTime + 0.2);
  osc.frequency.setValueAtTime(800, this.ctx.currentTime + 0.4);
  osc.frequency.setValueAtTime(600, this.ctx.currentTime + 0.6);
  gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.8);
  osc.connect(gain);
  gain.connect(this.masterGain);
  osc.start();
  osc.stop(this.ctx.currentTime + 0.8);
};

// 腳步聲
AudioManager.prototype.playFootstep = function () {
  if (!this.enabled || !this.ctx) return;
  var osc = this.ctx.createOscillator();
  var gain = this.ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = 80 + Math.random() * 40;
  gain.gain.setValueAtTime(0.05, this.ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);
  osc.connect(gain);
  gain.connect(this.masterGain);
  osc.start();
  osc.stop(this.ctx.currentTime + 0.08);
};

// 開啟/關閉火焰持續音效
AudioManager.prototype.startFireAmbient = function () {
  if (!this.enabled || !this.ctx || this.fireNode) return;
  // 使用白噪音模擬火焰聲
  var bufferSize = 2 * this.ctx.sampleRate;
  var buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
  var data = buffer.getChannelData(0);
  for (var i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  this.fireNode = this.ctx.createBufferSource();
  this.fireNode.buffer = buffer;
  this.fireNode.loop = true;

  // 低通濾波讓它聽起來像火焰
  var filter = this.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 500;

  this.fireGain = this.ctx.createGain();
  this.fireGain.gain.value = 0.04;

  this.fireNode.connect(filter);
  filter.connect(this.fireGain);
  this.fireGain.connect(this.masterGain);
  this.fireNode.start();
};

AudioManager.prototype.stopFireAmbient = function () {
  if (this.fireNode) {
    try { this.fireNode.stop(); } catch (e) { /* ignore */ }
    this.fireNode = null;
    this.fireGain = null;
  }
};

// 調整火焰音量（根據距離）
AudioManager.prototype.setFireIntensity = function (intensity) {
  if (this.fireGain) {
    this.fireGain.gain.value = Math.min(0.15, intensity * 0.08);
  }
};

// 遊戲結束音效
AudioManager.prototype.playGameOver = function () {
  this.playTone(400, 0.3, 'sawtooth', 0.15);
  var self = this;
  setTimeout(function () {
    self.playTone(300, 0.3, 'sawtooth', 0.15);
  }, 250);
  setTimeout(function () {
    self.playTone(200, 0.6, 'sawtooth', 0.15);
  }, 500);
};

// 過關音效
AudioManager.prototype.playLevelComplete = function () {
  var notes = [523, 587, 659, 784, 880, 1047];
  var self = this;
  notes.forEach(function (freq, i) {
    setTimeout(function () {
      self.playTone(freq, 0.2, 'sine', 0.2);
    }, i * 80);
  });
};

// 按鈕點擊音效
AudioManager.prototype.playClick = function () {
  this.playTone(440, 0.08, 'sine', 0.1);
};

// 受傷音效
AudioManager.prototype.playHurt = function () {
  this.playTone(200, 0.15, 'square', 0.1);
};

// 靜音切換
AudioManager.prototype.toggle = function () {
  this.enabled = !this.enabled;
  if (this.masterGain) {
    this.masterGain.gain.value = this.enabled ? 0.3 : 0;
  }
  return this.enabled;
};

FireEscape.AudioManager = AudioManager;
