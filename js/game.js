// ============================================================
// game.js - 核心遊戲迴圈與狀態管理
// ============================================================
window.FireEscape = window.FireEscape || {};

// 遊戲狀態
var STATES = {
  TITLE: 'TITLE',
  LEVEL_INTRO: 'LEVEL_INTRO',
  PLAYING: 'PLAYING',
  QUIZ: 'QUIZ',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  GAME_OVER: 'GAME_OVER',
  GAME_COMPLETE: 'GAME_COMPLETE',
};

function Game(canvases) {
  this.canvases = canvases;
  this.ctxs = {
    bg: canvases.bg.getContext('2d'),
    entities: canvases.entities.getContext('2d'),
    fog: canvases.fog.getContext('2d'),
    ui: canvases.ui.getContext('2d')
  };
  this.canvasW = 800;
  this.canvasH = 600;
  this.state = STATES.TITLE;
  this.currentLevel = 0;
  this.lastTime = 0;

  // 子系統
  this.map = null;
  this.player = null;
  this.fireSystem = null;
  this.particleSystem = new FireEscape.ParticleSystem();
  this.audioManager = new FireEscape.AudioManager();
  this.hud = new FireEscape.HUD();
  this.quizSystem = new FireEscape.QuizSystem();

  // 遊戲數據
  this.score = 0;
  this.totalScore = 0;
  this.timeLeft = 0;
  this.quizzesCorrect = 0;
  this.quizzesTotal = 0;
  this.triggeredQuizzes = {};
  this.levelScores = [];

  // 輸入狀態
  this.keys = {};
  this.setupInput();

  // 火焰粒子計時器
  this.fireParticleTimer = 0;
  this.footstepTimer = 0;

  // 標題畫面粒子
  this.titleParticles = new FireEscape.ParticleSystem();
  this.titleFireTimer = 0;

  // 過關動畫
  this.celebrationTimer = 0;

  // 漸變效果
  this.fadeAlpha = 0;
  this.fadeTarget = 0;
  this.fadeCallback = null;
}

Game.prototype.setupInput = function () {
  var self = this;
  window.addEventListener('keydown', function (e) {
    self.keys[e.code] = true;
    // 防止方向鍵捲動頁面
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) !== -1) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', function (e) {
    self.keys[e.code] = false;
  });
};

// ===== 關卡管理 =====

Game.prototype.startLevel = function (index) {
  var levelData = FireEscape.LEVELS[index];
  this.currentLevel = index;
  this.map = new FireEscape.GameMap(levelData);
  this.player = new FireEscape.Player(
    levelData.playerStart.x * levelData.tileSize + levelData.tileSize / 2,
    levelData.playerStart.y * levelData.tileSize + levelData.tileSize / 2
  );
  this.fireSystem = new FireEscape.FireSystem(this.map, levelData.fires);
  this.timeLeft = levelData.timeLimit;
  this.score = 0;
  this.quizzesCorrect = 0;
  this.quizzesTotal = 0;
  this.triggeredQuizzes = {};
  this.particleSystem.clear();
  this.fireParticleTimer = 0;
  this.footstepTimer = 0;

  // 預渲染地圖紋理
  if (FireEscape.Assets.isReady()) {
    this.map.prerenderMap();
  }

  // 啟動火焰音效
  this.audioManager.startFireAmbient();
  this.audioManager.playAlarm();

  this.state = STATES.PLAYING;
};

Game.prototype.showLevelIntro = function (index) {
  this.currentLevel = index;
  this.state = STATES.LEVEL_INTRO;
  this.audioManager.init();
  this.audioManager.resume();
  this.audioManager.playClick();

  // 更新 DOM
  var level = FireEscape.LEVELS[index];
  var introEl = document.getElementById('level-intro');
  document.getElementById('intro-title').textContent = FireEscape.tObj(level.name);
  document.getElementById('intro-desc').textContent = FireEscape.tObj(level.description);
  introEl.classList.remove('hidden');
  introEl.classList.add('active');
};

Game.prototype.hideLevelIntro = function () {
  var introEl = document.getElementById('level-intro');
  introEl.classList.remove('active');
  introEl.classList.add('hidden');
};

// ===== 更新邏輯 =====

Game.prototype.update = function (dt) {
  // 漸變
  if (this.fadeAlpha !== this.fadeTarget) {
    var diff = this.fadeTarget - this.fadeAlpha;
    this.fadeAlpha += diff * dt * 5;
    if (Math.abs(diff) < 0.01) {
      this.fadeAlpha = this.fadeTarget;
      if (this.fadeCallback) {
        this.fadeCallback();
        this.fadeCallback = null;
      }
    }
  }

  if (this.state === STATES.TITLE) {
    this.updateTitle(dt);
  } else if (this.state === STATES.PLAYING) {
    this.updatePlaying(dt);
  } else if (this.state === STATES.LEVEL_COMPLETE) {
    this.updateLevelComplete(dt);
  }
};

Game.prototype.updateTitle = function (dt) {
  // 標題畫面火焰粒子
  this.titleFireTimer += dt;
  if (this.titleFireTimer > 0.05) {
    this.titleFireTimer = 0;
    var cx = this.canvasW / 2;
    var cy = this.canvasH / 2 + 30;
    this.titleParticles.emitFire(
      cx + (Math.random() - 0.5) * 200,
      cy + Math.random() * 50,
      0.5
    );
  }
  this.titleParticles.update(dt);
};

Game.prototype.updatePlaying = function (dt) {
  // 更新玩家
  this.player.update(dt, this.map, this.keys, this.fireSystem, this.particleSystem, this.audioManager);

  // 更新火焰
  this.fireSystem.update(dt);

  // 火焰粒子
  this.fireParticleTimer += dt;
  if (this.fireParticleTimer > 0.08) {
    this.fireParticleTimer = 0;
    var self = this;
    var ts = this.map.tileSize;
    var gTemp = this.fireSystem.globalTemperature || 1.0;
    
    Object.keys(this.fireSystem.fireMap).forEach(function (k) {
      var fire = self.fireSystem.fireMap[k];
      
      // 根據火焰強度與溫度決定發射次數與範圍
      var emitCount = Math.min(3, Math.floor(fire.intensity * gTemp));
      if (emitCount < 1) emitCount = 1;
      
      for (var i = 0; i < emitCount; i++) {
        var offsetX = (Math.random() - 0.5) * ts;
        var offsetY = (Math.random() - 0.5) * ts;
        self.particleSystem.emitFire(
          fire.x * ts + ts / 2 + offsetX,
          fire.y * ts + ts / 2 + offsetY,
          fire.intensity * 0.3 * gTemp
        );
      }
      
      if (Math.random() < 0.2 * gTemp) {
        self.particleSystem.emitSmoke(
          fire.x * ts + ts / 2,
          fire.y * ts - 5
        );
      }
    });
  }

  // 更新粒子
  this.particleSystem.update(dt);

  // 火焰傷害
  var damage = this.fireSystem.getDamageAt(
    this.player.x, this.player.y, this.player
  );
  if (damage > 0) {
    this.player.takeDamage(damage * dt);
    if (Math.random() < 0.1) this.audioManager.playHurt();
  }

  // 窒息懲罰 (氧氣耗盡)
  if (this.player.oxygen <= 0) {
    this.player.takeDamage(20 * dt);
  }

  // 火焰音量
  var smokeDensity = this.fireSystem.getSmokeDensity(this.player.x, this.player.y);
  this.audioManager.setFireIntensity(0.3 + smokeDensity);

  // 腳步聲
  if (this.player.isMoving) {
    this.footstepTimer += dt;
    if (this.footstepTimer > 0.35) {
      this.footstepTimer = 0;
      this.audioManager.playFootstep();
    }
  }

  // 檢查問答觸發
  this.checkQuizTriggers();

  // 檢查出口
  this.checkExit();

  // 更新計時器
  this.timeLeft -= dt;
  if (this.timeLeft <= 0) {
    this.timeLeft = 0;
    this.onGameOver();
  }

  // 檢查 HP
  if (this.player.hp <= 0) {
    this.onGameOver();
  }
};

Game.prototype.updateLevelComplete = function (dt) {
  this.celebrationTimer += dt;
  if (this.celebrationTimer < 3 && Math.random() < 0.3) {
    this.titleParticles.emitCelebration(
      Math.random() * this.canvasW,
      Math.random() * this.canvasH * 0.5
    );
  }
  this.titleParticles.update(dt);
};

// ===== 檢查邏輯 =====

Game.prototype.checkQuizTriggers = function () {
  var level = FireEscape.LEVELS[this.currentLevel];
  var tilePos = this.player.getTilePos(this.map.tileSize);

  for (var i = 0; i < level.quizzes.length; i++) {
    var quiz = level.quizzes[i];
    if (tilePos.x === quiz.triggerX && tilePos.y === quiz.triggerY) {
      var qk = quiz.triggerX + ',' + quiz.triggerY;
      if (!this.triggeredQuizzes[qk]) {
        this.triggeredQuizzes[qk] = true;
        this.triggerQuiz(quiz);
        break;
      }
    }
  }
};

Game.prototype.triggerQuiz = function (quiz) {
  this.state = STATES.QUIZ;
  this.quizzesTotal++;
  var self = this;
  this.quizSystem.show(quiz, function (isCorrect) {
    if (isCorrect) {
      self.quizzesCorrect++;
      self.score += 200;
      self.audioManager.playCorrect();
    } else {
      self.player.takeDamage(15);
      self.audioManager.playWrong();
    }
    self.state = STATES.PLAYING;
  });
};

Game.prototype.checkExit = function () {
  var tilePos = this.player.getTilePos(this.map.tileSize);
  var tile = this.map.getTile(tilePos.x, tilePos.y);
  if (tile === FireEscape.TILES.EXIT) {
    this.onLevelComplete();
  }
};

// ===== 事件處理 =====

Game.prototype.onLevelComplete = function () {
  this.state = STATES.LEVEL_COMPLETE;
  this.audioManager.stopFireAmbient();
  this.audioManager.playLevelComplete();
  this.celebrationTimer = 0;

  // 計算分數
  var timeBonus = Math.floor(this.timeLeft * 5);
  var hpBonus = Math.floor(this.player.hp * 3);
  this.score += timeBonus + hpBonus;

  // 星級評定
  var stars = 1;
  var level = FireEscape.LEVELS[this.currentLevel];
  var quizRatio = this.quizzesTotal > 0 ? this.quizzesCorrect / this.quizzesTotal : 0;
  var hpRatio = this.player.hp / this.player.maxHp;
  var timeRatio = this.timeLeft / level.timeLimit;

  if (quizRatio >= 0.75 && hpRatio >= 0.5 && timeRatio >= 0.3) stars = 2;
  if (quizRatio >= 1.0 && hpRatio >= 0.7 && timeRatio >= 0.5) stars = 3;

  this.levelScores.push({
    level: this.currentLevel,
    score: this.score,
    stars: stars,
    quizzesCorrect: this.quizzesCorrect,
    quizzesTotal: this.quizzesTotal,
    hpRemaining: Math.ceil(this.player.hp),
    timeRemaining: Math.floor(this.timeLeft),
  });

  this.totalScore += this.score;

  // 更新 DOM
  this.showLevelCompleteUI(stars);
};

Game.prototype.showLevelCompleteUI = function (stars) {
  var el = document.getElementById('level-complete');
  var level = FireEscape.LEVELS[this.currentLevel];

  document.getElementById('complete-title').textContent = FireEscape.tObj(level.name) + ' - ' + FireEscape.t('level_clear');

  // 星星
  var starsStr = '';
  for (var i = 0; i < 3; i++) {
    starsStr += i < stars ? '\u2605' : '\u2606';
  }
  document.getElementById('complete-stars').textContent = starsStr;

  // 數據
  document.getElementById('complete-score').textContent = this.score;
  document.getElementById('complete-quiz').textContent =
    this.quizzesCorrect + ' / ' + this.quizzesTotal;
  document.getElementById('complete-hp').textContent = Math.ceil(this.player.hp);
  document.getElementById('complete-time').textContent = Math.floor(this.timeLeft) + (FireEscape.lang === 'zh' ? ' 秒' : ' s');

  // 按鈕
  var nextBtn = document.getElementById('complete-next');
  if (this.currentLevel >= FireEscape.LEVELS.length - 1) {
    nextBtn.textContent = FireEscape.lang === 'zh' ? '查看總結' : 'Summary';
  } else {
    nextBtn.textContent = FireEscape.t('next_level');
  }

  el.classList.remove('hidden');
  el.classList.add('active');
};

Game.prototype.onNextLevel = function () {
  var el = document.getElementById('level-complete');
  el.classList.remove('active');
  el.classList.add('hidden');

  if (this.currentLevel >= FireEscape.LEVELS.length - 1) {
    this.onGameComplete();
  } else {
    this.showLevelIntro(this.currentLevel + 1);
  }
};

Game.prototype.onGameOver = function () {
  this.state = STATES.GAME_OVER;
  this.audioManager.stopFireAmbient();
  this.audioManager.playGameOver();

  var el = document.getElementById('game-over');
  document.getElementById('gameover-level').textContent =
    FireEscape.tObj(FireEscape.LEVELS[this.currentLevel].name);
  el.classList.remove('hidden');
  el.classList.add('active');
};

Game.prototype.onRetry = function () {
  var el = document.getElementById('game-over');
  el.classList.remove('active');
  el.classList.add('hidden');
  this.startLevel(this.currentLevel);
};

Game.prototype.onGameComplete = function () {
  this.state = STATES.GAME_COMPLETE;

  var el = document.getElementById('game-complete');
  document.getElementById('final-score').textContent = this.totalScore;

  // 總知識回顧
  var reviewEl = document.getElementById('knowledge-review');
  reviewEl.innerHTML = '';
  var allQuizzes = [];
  for (var i = 0; i < FireEscape.LEVELS.length; i++) {
    allQuizzes = allQuizzes.concat(FireEscape.LEVELS[i].quizzes);
  }
  allQuizzes.forEach(function (q) {
    var div = document.createElement('div');
    div.className = 'review-item';
    div.innerHTML =
      '<strong>' + FireEscape.tObj(q.question) + '</strong>' +
      '<p>\u2714 ' + FireEscape.tObj(q.options)[q.correct] + '</p>' +
      '<p class="review-explain">' + FireEscape.tObj(q.explanation) + '</p>';
    reviewEl.appendChild(div);
  });

  el.classList.remove('hidden');
  el.classList.add('active');
};

Game.prototype.onBackToTitle = function () {
  // 隱藏所有 UI
  ['game-over', 'game-complete', 'level-complete', 'level-intro'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) { el.classList.remove('active'); el.classList.add('hidden'); }
  });

  this.state = STATES.TITLE;
  this.totalScore = 0;
  this.levelScores = [];
  this.audioManager.stopFireAmbient();
};

// ===== 渲染 =====

// ===== 渲染 =====

Game.prototype.render = function () {
  var w = this.canvasW;
  var h = this.canvasH;

  // 清除所有圖層
  this.ctxs.bg.clearRect(0, 0, w, h);
  this.ctxs.entities.clearRect(0, 0, w, h);
  this.ctxs.fog.clearRect(0, 0, w, h);
  this.ctxs.ui.clearRect(0, 0, w, h);

  // 資源載入中顯示進度條 (繪製在 UI 層)
  if (!FireEscape.Assets.isReady()) {
    this.renderLoading(this.ctxs.ui, w, h);
    return;
  }

  if (this.state === STATES.TITLE || this.state === STATES.LEVEL_INTRO || this.state === STATES.GAME_COMPLETE) {
    this.renderTitle(this.ctxs.ui, w, h);
  } else if (this.state === STATES.PLAYING || this.state === STATES.QUIZ || this.state === STATES.LEVEL_COMPLETE || this.state === STATES.GAME_OVER) {
    this.renderGame(w, h);
    if (this.state === STATES.LEVEL_COMPLETE) {
      this.titleParticles.render(this.ctxs.ui, 0, 0);
    }
  }
};

// 載入進度畫面
Game.prototype.renderLoading = function (ctx, w, h) {
  // 背景
  var grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0a0a1a');
  grad.addColorStop(1, '#1a1a2e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // 火焰圖示動畫
  var bounce = Math.sin(Date.now() / 400) * 5;
  ctx.font = '48px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('\uD83D\uDD25', w / 2, h / 2 - 50 + bounce);

  // 載入文字
  ctx.fillStyle = '#f0f0f0';
  ctx.font = 'bold 18px "Noto Sans TC", sans-serif';
  var loadingText = FireEscape.lang === 'zh' ? '載入中...' : 'Loading...';
  ctx.fillText(loadingText, w / 2, h / 2 + 10);

  // 進度條
  var progress = FireEscape.Assets.getProgress();
  var barW = 240;
  var barH = 8;
  var barX = (w - barW) / 2;
  var barY = h / 2 + 35;

  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath();
  ctx.moveTo(barX + 4, barY);
  ctx.lineTo(barX + barW - 4, barY);
  ctx.quadraticCurveTo(barX + barW, barY, barX + barW, barY + 4);
  ctx.lineTo(barX + barW, barY + barH - 4);
  ctx.quadraticCurveTo(barX + barW, barY + barH, barX + barW - 4, barY + barH);
  ctx.lineTo(barX + 4, barY + barH);
  ctx.quadraticCurveTo(barX, barY + barH, barX, barY + barH - 4);
  ctx.lineTo(barX, barY + 4);
  ctx.quadraticCurveTo(barX, barY, barX + 4, barY);
  ctx.fill();

  var fillW = barW * progress;
  if (fillW > 0) {
    var barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    barGrad.addColorStop(0, '#e94560');
    barGrad.addColorStop(1, '#ff6b35');
    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.moveTo(barX + 4, barY);
    ctx.lineTo(barX + fillW - 4, barY);
    ctx.quadraticCurveTo(barX + fillW, barY, barX + fillW, barY + 4);
    ctx.lineTo(barX + fillW, barY + barH - 4);
    ctx.quadraticCurveTo(barX + fillW, barY + barH, barX + fillW - 4, barY + barH);
    ctx.lineTo(barX + 4, barY + barH);
    ctx.quadraticCurveTo(barX, barY + barH, barX, barY + barH - 4);
    ctx.lineTo(barX, barY + 4);
    ctx.quadraticCurveTo(barX, barY, barX + 4, barY);
    ctx.fill();
  }

  // 百分比文字
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '12px Outfit, sans-serif';
  ctx.fillText(Math.floor(progress * 100) + '%', w / 2, barY + barH + 20);
};

Game.prototype.renderTitle = function (ctx, w, h) {
  // 嘗試使用背景圖片
  var titleBg = FireEscape.Assets.get('titleBg');
  if (titleBg) {
    // 繪製背景圖片（填滿畫面）
    var imgRatio = titleBg.width / titleBg.height;
    var canvasRatio = w / h;
    var drawW, drawH, drawX, drawY;
    if (canvasRatio > imgRatio) {
      drawW = w;
      drawH = w / imgRatio;
      drawX = 0;
      drawY = (h - drawH) / 2;
    } else {
      drawH = h;
      drawW = h * imgRatio;
      drawX = (w - drawW) / 2;
      drawY = 0;
    }
    ctx.drawImage(titleBg, drawX, drawY, drawW, drawH);

    // 暗化疊層讓文字更可讀
    ctx.fillStyle = 'rgba(10, 10, 26, 0.55)';
    ctx.fillRect(0, 0, w, h);
  } else {
    // 備用漸層背景
    var grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0a0a1a');
    grad.addColorStop(0.5, '#1a1a2e');
    grad.addColorStop(1, '#16213e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  // 粒子
  this.titleParticles.render(ctx, 0, 0);

  // 底部火焰光暈
  var fireGrad = ctx.createRadialGradient(w / 2, h, 0, w / 2, h, h * 0.6);
  fireGrad.addColorStop(0, 'rgba(233,69,96,0.2)');
  fireGrad.addColorStop(0.5, 'rgba(200,60,20,0.08)');
  fireGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fireGrad;
  ctx.fillRect(0, 0, w, h);
};

Game.prototype.renderGame = function (w, h) {
  // 震動幅度
  var shakeAmt = 0;
  if (this.player.damageFlash > 0) {
    shakeAmt = 8;
  } else if (this.player.oxygen < 20) {
    shakeAmt = 1.5 + (20 - this.player.oxygen) * 0.15;
  }
  var sx = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
  var sy = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;

  // 計算攝影機
  var camX = this.player.x - w / 2;
  var camY = this.player.y - h / 2;

  // 限制攝影機邊界
  camX = Math.max(0, Math.min(camX, this.map.pixelWidth - w));
  camY = Math.max(0, Math.min(camY, this.map.pixelHeight - h));

  // 若地圖小於畫面則置中
  if (this.map.pixelWidth <= w) camX = (this.map.pixelWidth - w) / 2;
  if (this.map.pixelHeight <= h) camY = (this.map.pixelHeight - h) / 2;

  // ===== 背景層 =====
  this.ctxs.bg.save();
  this.ctxs.bg.translate(sx, sy);
  this.ctxs.bg.fillStyle = '#0a0a1a';
  this.ctxs.bg.fillRect(0, 0, w, h);
  this.map.render(this.ctxs.bg, camX, camY, w, h);
  this.ctxs.bg.restore();

  // ===== 實體層 =====
  this.ctxs.entities.save();
  this.ctxs.entities.translate(sx, sy);
  this.fireSystem.renderFire(this.ctxs.entities, camX, camY, w, h);
  this.player.render(this.ctxs.entities, camX, camY);
  this.particleSystem.render(this.ctxs.entities, camX, camY);
  this.ctxs.entities.restore();

  // ===== 迷霧/煙霧層 =====
  this.ctxs.fog.save();
  this.ctxs.fog.translate(sx, sy);
  this.fireSystem.renderFog(this.ctxs.fog, camX, camY, w, h, this.player);
  this.ctxs.fog.restore();

  // ===== UI 層 =====
  var levelName = FireEscape.tObj(FireEscape.LEVELS[this.currentLevel].name);
  this.hud.render(this.ctxs.ui, w, h, this.player, this.timeLeft, this.score, levelName);
};

// ===== 遊戲迴圈 =====

Game.prototype.loop = function (timestamp) {
  var dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
  this.lastTime = timestamp;

  this.update(dt);
  this.render();

  var self = this;
  requestAnimationFrame(function (t) { self.loop(t); });
};

Game.prototype.start = function () {
  this.lastTime = performance.now();
  var self = this;
  requestAnimationFrame(function (t) { self.loop(t); });
};

FireEscape.Game = Game;
FireEscape.STATES = STATES;
