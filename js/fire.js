// ============================================================
// fire.js - 火焰與煙霧系統
// ============================================================
window.FireEscape = window.FireEscape || {};

function FireSystem(map, initialFires) {
  this.map = map;
  this.tileSize = map.tileSize;

  // 火焰磁磚（含強度）
  this.fireMap = {};
  this.smokeMap = {};
  this.spreadTimer = 0;
  this.spreadInterval = 3; // 縮短蔓延判定間隔
  this.globalTemperature = 1.0; // 全局溫度起始值

  // 初始化火源
  for (var i = 0; i < initialFires.length; i++) {
    var f = initialFires[i];
    this.addFire(f.x, f.y, 1.0);
  }

  // 建立煙霧快取 Canvas
  this.smokeCanvas = document.createElement('canvas');
  this.smokeCanvas.width = map.pixelWidth;
  this.smokeCanvas.height = map.pixelHeight;
  this.smokeCtx = this.smokeCanvas.getContext('2d');

  // 初始煙霧
  this.updateSmoke();
}

FireSystem.prototype.key = function (x, y) {
  return x + ',' + y;
};

FireSystem.prototype.addFire = function (x, y, intensity) {
  this.fireMap[this.key(x, y)] = {
    x: x, y: y,
    intensity: intensity || 1.0,
    timer: Math.random() * Math.PI * 2,
  };
};

FireSystem.prototype.updateSmoke = function () {
  // 清除舊煙霧
  this.smokeMap = {};

  // 在火源周圍產生煙霧
  var self = this;
  Object.keys(this.fireMap).forEach(function (k) {
    var fire = self.fireMap[k];
    // 煙霧範圍：火源周圍 3 格
    for (var dy = -3; dy <= 3; dy++) {
      for (var dx = -3; dx <= 3; dx++) {
        var sx = fire.x + dx;
        var sy = fire.y + dy;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= 3.5) {
          var tile = self.map.getTile(sx, sy);
          if (tile !== FireEscape.TILES.WALL) {
            var density = Math.max(0, 1 - dist / 3.5) * fire.intensity;
            var sk = self.key(sx, sy);
            if (!self.smokeMap[sk] || self.smokeMap[sk] < density) {
              self.smokeMap[sk] = density;
            }
          }
        }
      }
    }
  });

  // 更新煙霧快取 Canvas
  var ts = this.tileSize;
  var ctx = this.smokeCtx;
  ctx.clearRect(0, 0, this.smokeCanvas.width, this.smokeCanvas.height);
  ctx.save();
  var fireSheet = (FireEscape.Assets && FireEscape.Assets.isReady()) ? FireEscape.Assets.get('fireEffects') : null;
  Object.keys(this.smokeMap).forEach(function (k) {
    var density = self.smokeMap[k];
    if (density < 0.05) return;
    var parts = k.split(',');
    var tx = parseInt(parts[0]);
    var ty = parseInt(parts[1]);
    var sx = tx * ts;
    var sy = ty * ts;
    var alpha = density * 0.4;

    if (fireSheet) {
      ctx.globalAlpha = alpha;
      var srcW = Math.floor(fireSheet.width / 4);
      var srcH = Math.floor(fireSheet.height / 2);
      var smokeIndex = (tx + ty) % 2; // 交替使用兩種煙霧
      ctx.drawImage(fireSheet, smokeIndex * srcW, srcH, srcW, srcH, sx - ts * 0.5, sy - ts * 0.5, ts * 2, ts * 2);
    } else {
      ctx.fillStyle = 'rgba(80,75,70,' + alpha + ')';
      ctx.beginPath();
      ctx.arc(sx + ts / 2, sy + ts / 2, ts * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.restore();
};

FireSystem.prototype.update = function (dt) {
  var self = this;
  
  // 溫度隨時間指數上升
  this.globalTemperature += dt * 0.02;

  // 更新火焰動畫與環境破壞
  Object.keys(this.fireMap).forEach(function (k) {
    var fire = self.fireMap[k];
    fire.timer += dt * 5;
    
    var tile = self.map.getTile(fire.x, fire.y);
    if (tile === FireEscape.TILES.DOOR || tile === FireEscape.TILES.FURNITURE || tile === FireEscape.TILES.LOCKED_DOOR) {
      fire.burnDuration = (fire.burnDuration || 0) + dt;
      // 溫度越高，燒毀速度越快（基礎 10 秒）
      if (fire.burnDuration > (10 / self.globalTemperature)) {
        self.map.setTile(fire.x, fire.y, FireEscape.TILES.FLOOR);
      }
    } else {
      // 正常火焰強度會隨著時間與溫度成長
      fire.intensity = Math.min(3.0, fire.intensity + dt * 0.02 * self.globalTemperature);
    }
  });

  // 火焰蔓延
  this.spreadTimer += dt;
  if (this.spreadTimer >= this.spreadInterval) {
    this.spreadTimer = 0;
    this.spread();
    this.updateSmoke();
  }
};

FireSystem.prototype.spread = function () {
  var newFires = [];
  var self = this;
  var dirs = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }];

  Object.keys(this.fireMap).forEach(function (k) {
    var fire = self.fireMap[k];
    // 蔓延機率受全局溫度與本身強度加成
    var baseChance = 0.15;
    var spreadChance = Math.min(0.8, baseChance * self.globalTemperature * fire.intensity);
    
    for (var d = 0; d < dirs.length; d++) {
      if (Math.random() < spreadChance) {
        var nx = fire.x + dirs[d].x;
        var ny = fire.y + dirs[d].y;
        var nk = self.key(nx, ny);
        if (!self.fireMap[nk]) {
          var tile = self.map.getTile(nx, ny);
          // 可蔓延至家具與木門
          if (tile === FireEscape.TILES.FLOOR || 
              tile === FireEscape.TILES.DOOR || 
              tile === FireEscape.TILES.LOCKED_DOOR || 
              tile === FireEscape.TILES.FURNITURE) {
            newFires.push({ x: nx, y: ny, intensity: 0.5 });
          }
        }
      }
    }
  });

  for (var i = 0; i < newFires.length; i++) {
    this.addFire(newFires[i].x, newFires[i].y, newFires[i].intensity);
  }
};

// 取得某像素位置的傷害值
FireSystem.prototype.getDamageAt = function (px, py, player) {
  var tx = Math.floor(px / this.tileSize);
  var ty = Math.floor(py / this.tileSize);
  var k = this.key(tx, ty);

  var damage = 0;

  // 火焰傷害（高）
  if (this.fireMap[k]) {
    damage += 30 * this.fireMap[k].intensity;
  }

  // 煙霧傷害（低）
  if (this.smokeMap[k]) {
    var smokeDmg = 8 * this.smokeMap[k];
    // 蹲低減少 70% 煙霧傷害
    if (player.isCrouching) smokeDmg *= 0.3;
    // 濕毛巾免疫煙霧傷害
    if (player.hasWetTowel) smokeDmg = 0;
    damage += smokeDmg;
  }

  return damage;
};

// 取得某位置的煙霧濃度（用於視野限制）
FireSystem.prototype.getSmokeDensity = function (px, py) {
  var tx = Math.floor(px / this.tileSize);
  var ty = Math.floor(py / this.tileSize);
  var k = this.key(tx, ty);
  return this.smokeMap[k] || 0;
};

// 渲染火焰
FireSystem.prototype.renderFire = function (ctx, camX, camY, canvasW, canvasH) {
  var ts = this.tileSize;
  var self = this;
  var fireSheet = FireEscape.Assets.get('fireEffects');

  Object.keys(this.fireMap).forEach(function (k) {
    var fire = self.fireMap[k];
    var sx = fire.x * ts - camX;
    var sy = fire.y * ts - camY;

    // 可見範圍檢查
    if (sx < -ts || sx > canvasW || sy < -ts || sy > canvasH) return;

    var flicker = 0.7 + 0.3 * Math.sin(fire.timer);
    var intensity = fire.intensity * flicker;

    if (fireSheet) {
      // 使用精靈圖渲染火焰
      var frameIndex = Math.floor(fire.timer * 1.5) % 4;
      var srcW = Math.floor(fireSheet.width / 4);
      var srcH = Math.floor(fireSheet.height / 2);
      var srcX = frameIndex * srcW;
      var srcY = 0; // 第一行是火焰幀

      ctx.save();
      ctx.globalAlpha = Math.min(1, 0.6 + intensity * 0.4);

      // 火焰底色光暈
      ctx.fillStyle = 'rgba(200, 60, 20, ' + (0.3 * intensity) + ')';
      ctx.fillRect(sx, sy, ts, ts);

      // 精靈圖火焰
      ctx.drawImage(fireSheet, srcX, srcY, srcW, srcH, sx - 2, sy - 4, ts + 4, ts + 4);

      // 疊加發光效果
      ctx.shadowColor = 'rgba(255, 100, 0, ' + intensity + ')';
      ctx.shadowBlur = 12 * intensity;
      ctx.fillStyle = 'rgba(255, 200, 50, ' + (0.15 * intensity) + ')';
      ctx.fillRect(sx + 4, sy + 4, ts - 8, ts - 8);

      ctx.restore();
    } else {
      // 備用：程式繪製火焰
      // 火焰底色
      ctx.fillStyle = 'rgba(200, 60, 20, ' + (0.6 * intensity) + ')';
      ctx.fillRect(sx, sy, ts, ts);

      // 火焰核心
      ctx.fillStyle = 'rgba(255, 150, 30, ' + (0.5 * intensity) + ')';
      var coreSize = ts * 0.6 * intensity;
      ctx.beginPath();
      ctx.arc(
        sx + ts / 2 + Math.sin(fire.timer * 1.3) * 3,
        sy + ts / 2 + Math.cos(fire.timer * 0.7) * 3,
        coreSize / 2, 0, Math.PI * 2
      );
      ctx.fill();

      // 火焰發光
      ctx.save();
      ctx.shadowColor = 'rgba(255, 100, 0, ' + intensity + ')';
      ctx.shadowBlur = 15 * intensity;
      ctx.fillStyle = 'rgba(255, 200, 50, ' + (0.3 * intensity) + ')';
      ctx.fillRect(sx + 4, sy + 4, ts - 8, ts - 8);
      ctx.restore();
    }
  });
};

// 渲染煙霧/迷霧（視野限制系統）
FireSystem.prototype.renderFog = function (ctx, camX, camY, canvasW, canvasH, player) {
  var smokeDensity = this.getSmokeDensity(player.x, player.y);

  // 基礎視野半徑（無煙時足以看清大部分地圖）
  var baseRadius = player.hasFlashlight ? 650 : 400;
  // 在煙霧中視野大幅縮小 (有手電筒時衰減較少)
  var radius = baseRadius * (1 - smokeDensity * (player.hasFlashlight ? 0.4 : 0.75));
  // 蹲低時視野稍微恢復
  if (player.isCrouching && smokeDensity > 0) {
    radius *= 1.25;
  }
  // 最小視野
  radius = Math.max(player.hasFlashlight ? 200 : 80, radius);

  // 遮罩透明度：無煙時較淡（營造氛圍），有煙時增濃
  var fogOpacity = 0.4 + smokeDensity * 0.5;
  if (player.hasFlashlight) fogOpacity = Math.min(fogOpacity, 0.5);

  var px = player.x - camX;
  var py = player.y - camY;

  // 使用徑向漸層遮罩
  ctx.save();
  ctx.fillStyle = 'rgba(10,10,15,' + fogOpacity + ')';
  ctx.fillRect(0, 0, canvasW, canvasH);

  ctx.globalCompositeOperation = 'destination-out';

  // 1. 挖掘玩家周圍的基礎圓形視野
  var grad = ctx.createRadialGradient(px, py, 0, px, py, radius);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.85)');
  grad.addColorStop(0.8, 'rgba(0,0,0,0.4)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(px, py, radius, 0, Math.PI * 2);
  ctx.fill();

  // 2. 如果有手電筒，挖掘前方扇形長距離視野
  if (player.hasFlashlight) {
    var dirAngles = [Math.PI / 2, Math.PI, -Math.PI / 2, 0]; // 0=下 1=左 2=上 3=右
    var faceAngle = dirAngles[player.direction];
    var coneAngle = Math.PI / 2.5; // 扇形展開角度
    var flashDist = 700; // 手電筒照射距離

    var coneGrad = ctx.createRadialGradient(px, py, 0, px, py, flashDist);
    coneGrad.addColorStop(0, 'rgba(0,0,0,1)');
    coneGrad.addColorStop(0.6, 'rgba(0,0,0,0.8)');
    coneGrad.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, flashDist, faceAngle - coneAngle / 2, faceAngle + coneAngle / 2);
    ctx.closePath();
    ctx.fill();
    
    // 切換回 source-over 繪製手電筒黃色微光
    ctx.globalCompositeOperation = 'source-over';
    var yellowGrad = ctx.createRadialGradient(px, py, 0, px, py, flashDist);
    yellowGrad.addColorStop(0, 'rgba(255,220,100,0.15)');
    yellowGrad.addColorStop(0.8, 'rgba(255,200,50,0.05)');
    yellowGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = yellowGrad;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, flashDist, faceAngle - coneAngle / 2, faceAngle + coneAngle / 2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  // 煙霧粒子層（從快取繪製，加入整體微幅飄動感）
  ctx.save();
  var driftX = Math.sin(Date.now() / 2000) * 8;
  var driftY = Math.cos(Date.now() / 1500) * 4;
  ctx.globalCompositeOperation = 'source-over'; // 蓋在迷霧上方
  ctx.drawImage(this.smokeCanvas, -camX + driftX, -camY + driftY);
  ctx.restore();
};

// 檢查位置是否有火
FireSystem.prototype.isFireAt = function (tileX, tileY) {
  return !!this.fireMap[this.key(tileX, tileY)];
};

// 取得目前火焰數量
FireSystem.prototype.getFireCount = function () {
  return Object.keys(this.fireMap).length;
};

// 撲滅火焰 (滅火器功能)
FireSystem.prototype.extinguishFire = function (px, py, direction) {
  var ts = this.tileSize;
  var tx = Math.floor(px / ts);
  var ty = Math.floor(py / ts);
  var dirs = [{ x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }, { x: 1, y: 0 }]; // 0=下 1=左 2=上 3=右
  var pDir = dirs[direction];

  // 影響範圍：玩家所在格，以及前方扇形區域
  var targets = [
    { x: tx, y: ty }, // 腳下
    { x: tx + pDir.x, y: ty + pDir.y }, // 前方 1 格
    { x: tx + pDir.x * 2, y: ty + pDir.y * 2 }, // 前方 2 格
    { x: tx + pDir.x + pDir.y, y: ty + pDir.y + pDir.x }, // 前斜方
    { x: tx + pDir.x - pDir.y, y: ty + pDir.y - pDir.x }
  ];

  var extinguished = false;
  for (var i = 0; i < targets.length; i++) {
    var k = this.key(targets[i].x, targets[i].y);
    if (this.fireMap[k]) {
      this.fireMap[k].intensity -= 0.5; // 每次降低 0.5 強度
      if (this.fireMap[k].intensity <= 0) {
        delete this.fireMap[k];
      }
      extinguished = true;
    }
  }

  // 若有影響火焰，立即更新煙霧快取
  if (extinguished) {
    this.updateSmoke();
  }
};

FireEscape.FireSystem = FireSystem;
