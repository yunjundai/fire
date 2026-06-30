// ============================================================
// particles.js - 粒子特效系統
// ============================================================
window.FireEscape = window.FireEscape || {};

function Particle(x, y, config) {
  this.x = x;
  this.y = y;
  this.vx = config.vx || (Math.random() - 0.5) * 2;
  this.vy = config.vy || -Math.random() * 3 - 1;
  this.life = config.life || 1;
  this.maxLife = this.life;
  this.size = config.size || 4;
  this.color = config.color || { r: 255, g: 100, b: 20 };
  this.gravity = config.gravity || 0;
  this.shrink = config.shrink !== undefined ? config.shrink : true;
  this.type = config.type || 'fire';
}

Particle.prototype.update = function (dt) {
  this.x += this.vx * 60 * dt;
  this.y += this.vy * 60 * dt;
  this.vy += this.gravity * dt;
  this.life -= dt;
};

Particle.prototype.render = function (ctx, camX, camY) {
  var alpha = Math.max(0, this.life / this.maxLife);
  var size = this.shrink ? this.size * alpha : this.size;
  var c = this.color;
  var fireSheet = (FireEscape.Assets && FireEscape.Assets.isReady()) ? FireEscape.Assets.get('fireEffects') : null;

  ctx.save();
  ctx.globalAlpha = alpha * 0.8;

  if (this.type === 'fire') {
    if (fireSheet) {
      ctx.globalAlpha = alpha;
      var srcW = Math.floor(fireSheet.width / 4);
      var srcH = Math.floor(fireSheet.height / 2);
      ctx.drawImage(fireSheet, 2 * srcW, srcH, srcW, srcH, this.x - camX - size, this.y - camY - size, size * 2, size * 2);
    } else {
      var grad = ctx.createRadialGradient(
        this.x - camX, this.y - camY, 0,
        this.x - camX, this.y - camY, size
      );
      grad.addColorStop(0, 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',1)');
      grad.addColorStop(1, 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(this.x - camX, this.y - camY, size, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (this.type === 'smoke') {
    if (fireSheet) {
      ctx.globalAlpha = alpha * 0.6;
      var srcW = Math.floor(fireSheet.width / 4);
      var srcH = Math.floor(fireSheet.height / 2);
      // 使用第一種或第二種煙霧（交替）
      var smokeIndex = Math.random() > 0.5 ? 0 : 1;
      ctx.drawImage(fireSheet, smokeIndex * srcW, srcH, srcW, srcH, this.x - camX - size, this.y - camY - size, size * 2, size * 2);
    } else {
      ctx.globalAlpha = alpha * 0.3;
      ctx.fillStyle = 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',0.5)';
      ctx.beginPath();
      ctx.arc(this.x - camX, this.y - camY, size, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (this.type === 'spark') {
    ctx.fillStyle = 'rgba(255,255,' + Math.floor(150 + 105 * alpha) + ',' + alpha + ')';
    ctx.fillRect(this.x - camX - 1, this.y - camY - 1, 2, 2);
  } else if (this.type === 'celebration') {
    ctx.fillStyle = 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + alpha + ')';
    ctx.beginPath();
    ctx.arc(this.x - camX, this.y - camY, size, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
};

// 粒子系統
function ParticleSystem() {
  this.particles = [];
}

ParticleSystem.prototype.emit = function (x, y, count, config) {
  for (var i = 0; i < count; i++) {
    var cfg = {};
    for (var k in config) cfg[k] = config[k];
    // 隨機化位置
    var px = x + (Math.random() - 0.5) * (config.spread || 10);
    var py = y + (Math.random() - 0.5) * (config.spread || 10);
    // 隨機化速度
    if (!config.vx) cfg.vx = (Math.random() - 0.5) * (config.speedX || 2);
    if (!config.vy) cfg.vy = -Math.random() * (config.speedY || 3) - 0.5;
    // 隨機化生命值
    cfg.life = (config.life || 1) * (0.5 + Math.random() * 0.5);
    cfg.size = (config.size || 4) * (0.5 + Math.random() * 0.5);
    this.particles.push(new Particle(px, py, cfg));
  }
};

ParticleSystem.prototype.emitFire = function (x, y, intensity) {
  var count = Math.ceil(intensity * 2);
  this.emit(x, y, count, {
    type: 'fire',
    color: { r: 255, g: Math.floor(50 + Math.random() * 100), b: 20 },
    spread: 12,
    speedX: 1.5,
    speedY: 3,
    life: 0.8,
    size: 6,
  });
  // 偶爾加入火花
  if (Math.random() < 0.3 * intensity) {
    this.emit(x, y, 1, {
      type: 'spark',
      spread: 8,
      speedX: 4,
      speedY: 5,
      life: 0.5,
      size: 2,
      gravity: 2,
    });
  }
};

ParticleSystem.prototype.emitSmoke = function (x, y) {
  this.emit(x, y, 1, {
    type: 'smoke',
    color: { r: 80, g: 80, b: 90 },
    spread: 16,
    speedX: 0.5,
    speedY: 1,
    life: 2,
    size: 12,
    shrink: false,
  });
};

ParticleSystem.prototype.emitCelebration = function (x, y) {
  var colors = [
    { r: 255, g: 100, b: 100 },
    { r: 100, g: 255, b: 100 },
    { r: 100, g: 100, b: 255 },
    { r: 255, g: 255, b: 100 },
    { r: 255, g: 100, b: 255 },
    { r: 100, g: 255, b: 255 },
  ];
  for (var i = 0; i < 20; i++) {
    var angle = Math.random() * Math.PI * 2;
    var speed = 2 + Math.random() * 4;
    this.emit(x, y, 1, {
      type: 'celebration',
      color: colors[Math.floor(Math.random() * colors.length)],
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1.5,
      size: 4,
      gravity: 3,
    });
  }
};

ParticleSystem.prototype.update = function (dt) {
  for (var i = this.particles.length - 1; i >= 0; i--) {
    this.particles[i].update(dt);
    if (this.particles[i].life <= 0) {
      this.particles.splice(i, 1);
    }
  }
};

ParticleSystem.prototype.render = function (ctx, camX, camY) {
  for (var i = 0; i < this.particles.length; i++) {
    this.particles[i].render(ctx, camX, camY);
  }
};

ParticleSystem.prototype.clear = function () {
  this.particles = [];
};

FireEscape.ParticleSystem = ParticleSystem;
