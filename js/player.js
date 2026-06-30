// ============================================================
// player.js - 玩家角色控制（精靈圖版本）
// ============================================================
window.FireEscape = window.FireEscape || {};

function Player(x, y) {
  this.x = x;
  this.y = y;
  this.radius = 6;
  this.speed = 120; // 像素/秒
  this.crouchSpeed = 60;
  this.hp = 100;
  this.maxHp = 100;
  this.isCrouching = false;
  this.direction = 0; // 0=下 1=左 2=上 3=右
  this.isMoving = false;
  this.animTimer = 0;
  this.footstepTimer = 0;
  this.invulnTimer = 0; // 無敵幀（受傷後短暫無敵）
  this.damageFlash = 0;

  // 精靈圖動畫參數
  this.frameIndex = 0;      // 目前動畫幀（0-3）
  this.frameTimer = 0;      // 幀計時器
  this.frameInterval = 0.15; // 每幀間隔（秒）
  this.spriteSize = 128;    // 精靈圖中每格像素尺寸
  this.drawSize = 42;       // 在遊戲中的繪製尺寸
  this.extinguishers = 0;   // 滅火器數量
  this.pushTimer = 0;       // 推動物件計時器
  this.lastSpace = false;
  
  // 新增生存物資與狀態
  this.hasWetTowel = false;
  this.hasFlashlight = false;
  this.keys = 0;
  this.rescuedCount = 0;

  // 氧氣系統
  this.oxygen = 100;
  this.maxOxygen = 100;

  // 浮動提示訊息
  this.toastMessages = [];
}

Player.prototype.update = function (dt, map, keys, fireSystem, particleSystem, audioManager) {
  var dx = 0;
  var dy = 0;

  // 蹲低
  var virtualCrouch = FireEscape.joystick ? FireEscape.joystick.crouchPressed : false;
  this.isCrouching = keys['ShiftLeft'] || keys['ShiftRight'] || virtualCrouch;

  // 滅火器使用
  if (keys['Space'] && !this.lastSpace) {
    if (this.extinguishers > 0 && fireSystem) {
      this.extinguishers--;
      fireSystem.extinguishFire(this.x, this.y, this.direction);
      if (particleSystem) {
        for (var i = 0; i < 15; i++) {
          particleSystem.emitSmoke(this.x + (Math.random() - 0.5) * 40, this.y + (Math.random() - 0.5) * 40);
        }
      }
    }
  }
  this.lastSpace = !!keys['Space'];

  // 方向輸入
  if (keys['ArrowUp'] || keys['KeyW']) { dy = -1; this.direction = 2; }
  if (keys['ArrowDown'] || keys['KeyS']) { dy = 1; this.direction = 0; }
  if (keys['ArrowLeft'] || keys['KeyA']) { dx = -1; this.direction = 1; }
  if (keys['ArrowRight'] || keys['KeyD']) { dx = 1; this.direction = 3; }

  // 虛擬搖桿輸入
  if (FireEscape.joystick && FireEscape.joystick.active) {
    dx = FireEscape.joystick.dx;
    dy = FireEscape.joystick.dy;
    // 依據搖桿方向決定面向
    if (Math.abs(dx) > Math.abs(dy)) {
      this.direction = dx > 0 ? 3 : 1;
    } else {
      this.direction = dy > 0 ? 0 : 2;
    }
  }

  // 對角線正規化 (僅針對鍵盤，虛擬搖桿已正規化)
  if (keys['ShiftLeft'] || keys['ShiftRight'] || (FireEscape.joystick && FireEscape.joystick.crouchPressed)) {
    this.isCrouching = true;
  } else {
    this.isCrouching = false;
  }

  // 處理氧氣系統
  var smokeDensity = fireSystem.getSmokeDensity(this.x, this.y);
  if (smokeDensity > 0.05 && !this.hasWetTowel) {
    if (this.isCrouching) {
      // 蹲下時勉強能呼吸，緩慢恢復
      this.oxygen = Math.min(this.maxOxygen, this.oxygen + dt * 5);
    } else {
      // 站立在煙霧中會快速消耗氧氣
      this.oxygen = Math.max(0, this.oxygen - dt * 20 * smokeDensity);
    }
  } else {
    // 無煙處或有濕毛巾快速恢復
    this.oxygen = Math.min(this.maxOxygen, this.oxygen + dt * 15);
  }

  // 更新浮動提示
  for (var i = this.toastMessages.length - 1; i >= 0; i--) {
    this.toastMessages[i].life -= dt;
    if (this.toastMessages[i].life <= 0) {
      this.toastMessages.splice(i, 1);
    }
  }

  var spd = this.isCrouching ? this.crouchSpeed : this.speed;
  var mx = dx * spd * dt;
  var my = dy * spd * dt;

  var oldX = this.x;
  var oldY = this.y;

  // X 軸碰撞
  if (mx !== 0 && map.canMoveTo(this.x + mx, this.y, this.radius)) {
    this.x += mx;
  }
  // Y 軸碰撞
  if (my !== 0 && map.canMoveTo(this.x, this.y + my, this.radius)) {
    this.y += my;
  }

  // 互動判定：拾取與推動
  this.handleInteractions(dt, map, oldX, oldY);

  // 動畫計時器
  if (this.isMoving) {
    this.animTimer += dt * (this.isCrouching ? 3 : 5);
    this.footstepTimer += dt;

    // 更新精靈圖幀
    this.frameTimer += dt;
    if (this.frameTimer >= this.frameInterval) {
      this.frameTimer -= this.frameInterval;
      this.frameIndex = (this.frameIndex + 1) % 4;
    }
  } else {
    // 靜止時重設為第一幀
    this.frameIndex = 0;
    this.frameTimer = 0;
  }

  // 無敵幀倒數
  if (this.invulnTimer > 0) {
    this.invulnTimer -= dt;
  }

  // 受傷閃爍倒數
  if (this.damageFlash > 0) {
    this.damageFlash -= dt;
  }
};

Player.prototype.handleInteractions = function (dt, map, oldX, oldY) {
  var tp = this.getTilePos(map.tileSize);
  var currentTile = map.getTile(tp.x, tp.y);

  // 1. 拾取物資與生還者
  if (currentTile === FireEscape.TILES.EXTINGUISHER) {
    this.extinguishers++;
    this.addToast('獲得滅火器！', '#e94560');
    map.setTile(tp.x, tp.y, FireEscape.TILES.FLOOR);
  } else if (currentTile === FireEscape.TILES.WET_TOWEL) {
    this.hasWetTowel = true;
    this.addToast('獲得濕毛巾！(免疫濃煙傷害)', '#4facfe');
    map.setTile(tp.x, tp.y, FireEscape.TILES.FLOOR);
  } else if (currentTile === FireEscape.TILES.FLASHLIGHT) {
    this.hasFlashlight = true;
    this.addToast('獲得手電筒！(視野大增)', '#f6d365');
    map.setTile(tp.x, tp.y, FireEscape.TILES.FLOOR);
  } else if (currentTile === FireEscape.TILES.KEYCARD) {
    this.keys++;
    this.addToast('獲得門禁卡！', '#ff0844');
    map.setTile(tp.x, tp.y, FireEscape.TILES.FLOOR);
  } else if (currentTile === FireEscape.TILES.SURVIVOR) {
    this.rescuedCount++;
    this.speed = 120 * Math.pow(0.8, this.rescuedCount);
    this.crouchSpeed = 60 * Math.pow(0.8, this.rescuedCount);
    this.addToast('救出生還者！(移動變慢)', '#ffb347');
    map.setTile(tp.x, tp.y, FireEscape.TILES.FLOOR);
  }

  // 2. 推動家具或開啟上鎖門
  if (this.isMoving && this.x === oldX && this.y === oldY) {
    // 撞到障礙物了
    this.pushTimer += dt;
    if (this.pushTimer > 0.5) { // 持續推擠 0.5 秒
      var dirDirs = [{ x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }, { x: 1, y: 0 }]; // 0=下 1=左 2=上 3=右
      var pDir = dirDirs[this.direction];
      var targetX = tp.x + pDir.x;
      var targetY = tp.y + pDir.y;
      var targetTile = map.getTile(targetX, targetY);

      if (targetTile === FireEscape.TILES.FURNITURE) {
        var behindX = targetX + pDir.x;
        var behindY = targetY + pDir.y;
        if (map.getTile(behindX, behindY) === FireEscape.TILES.FLOOR) {
          // 推動成功
          map.setTile(targetX, targetY, FireEscape.TILES.FLOOR);
          map.setTile(behindX, behindY, FireEscape.TILES.FURNITURE);
          this.pushTimer = 0; // 重置計時
        }
      } else if (targetTile === FireEscape.TILES.LOCKED_DOOR) {
        if (this.keys > 0) {
          this.keys--; // 消耗鑰匙
          map.setTile(targetX, targetY, FireEscape.TILES.FLOOR);
          this.pushTimer = 0;
        }
      }
    }
  } else {
    this.pushTimer = 0;
  }
};

Player.prototype.takeDamage = function (amount) {
  if (this.invulnTimer > 0) return;
  this.hp = Math.max(0, this.hp - amount);
  this.damageFlash = 0.2;
};

Player.prototype.render = function (ctx, camX, camY) {
  var sx = this.x - camX;
  var sy = this.y - camY;

  ctx.save();

  // 受傷閃爍效果
  if (this.damageFlash > 0 && Math.sin(this.damageFlash * 40) > 0) {
    ctx.globalAlpha = 0.5;
  }

  // 嘗試使用精靈圖渲染
  var spriteSheet = this.isCrouching
    ? FireEscape.Assets.get('playerCrouch')
    : FireEscape.Assets.get('player');

  if (spriteSheet) {
    this.renderSprite(ctx, sx, sy, spriteSheet);
  } else {
    this.renderFallback(ctx, sx, sy);
  }

  this.renderToasts(ctx, sx, sy);
  ctx.restore();
};

// 精靈圖渲染
Player.prototype.renderSprite = function (ctx, sx, sy, spriteSheet) {
  var ss = this.spriteSize;
  var ds = this.isCrouching ? this.drawSize * 0.85 : this.drawSize;

  // 精靈圖行列：Row 0=下 1=左 2=上 3=右
  var row = this.direction;
  var col = this.frameIndex;

  // 計算精靈圖中的實際尺寸（自動偵測）
  var srcW = Math.floor(spriteSheet.width / 4);
  var srcH = Math.floor(spriteSheet.height / 4);

  // 陰影
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + ds / 2 + 2, ds * 0.45, ds * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();

  // 繪製精靈
  ctx.drawImage(
    spriteSheet,
    col * srcW, row * srcH, srcW, srcH,
    sx - ds / 2, sy - ds / 2, ds, ds
  );

  // 蹲低指示光環
  if (this.isCrouching) {
    ctx.strokeStyle = 'rgba(90,160,233,0.35)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.ellipse(sx, sy + 2, ds * 0.6, ds * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 移動動畫波紋
  if (this.isMoving) {
    var wave = Math.sin(this.animTimer * Math.PI) * 0.5;
    ctx.strokeStyle = 'rgba(90,160,233,' + (0.15 + wave * 0.15) + ')';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sx, sy, ds / 2 + 2 + wave * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
};

// 備用渲染（圖片載入失敗時）
Player.prototype.renderFallback = function (ctx, sx, sy) {
  var size = this.isCrouching ? 5 : 7;

  // 陰影
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + size + 2, size, size * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // 身體
  var bodyColor = this.isCrouching ? '#4a90d9' : '#5ba0e9';
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.arc(sx, sy, size, 0, Math.PI * 2);
  ctx.fill();

  // 身體高光
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.arc(sx - 2, sy - 2, size * 0.5, 0, Math.PI * 2);
  ctx.fill();

  // 安全帽（白色小圓）
  ctx.fillStyle = '#f0f0f0';
  ctx.beginPath();
  ctx.arc(sx, sy - 2, size * 0.45, 0, Math.PI * 2);
  ctx.fill();

  // 安全背心（橘色條紋）
  ctx.strokeStyle = '#ff8c00';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sx - size * 0.5, sy + 1);
  ctx.lineTo(sx + size * 0.5, sy + 1);
  ctx.stroke();

  // 方向指示器
  var dirAngles = [Math.PI / 2, Math.PI, -Math.PI / 2, 0];
  var angle = dirAngles[this.direction];
  var eyeX = sx + Math.cos(angle) * 3;
  var eyeY = sy + Math.sin(angle) * 3;

  ctx.fillStyle = '#333';
  ctx.beginPath();
  ctx.arc(eyeX - 1.2, eyeY, 1.2, 0, Math.PI * 2);
  ctx.arc(eyeX + 1.2, eyeY, 1.2, 0, Math.PI * 2);
  ctx.fill();

  // 蹲低指示
  if (this.isCrouching) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.arc(sx, sy, size + 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 移動動畫（腳步波紋）
  if (this.isMoving) {
    var wave = Math.sin(this.animTimer * Math.PI) * 0.5;
    ctx.strokeStyle = 'rgba(90,160,233,' + (0.2 + wave * 0.2) + ')';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sx, sy, size + 2 + wave * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
};

// 取得玩家所在磁磚座標
Player.prototype.getTilePos = function (tileSize) {
  return {
    x: Math.floor(this.x / tileSize),
    y: Math.floor(this.y / tileSize),
  };
};
Player.prototype.addToast = function(text, color) {
  this.toastMessages.push({ text: text, color: color, life: 3.0 });
};

Player.prototype.renderToasts = function(ctx, sx, sy) {
  for (var i = 0; i < this.toastMessages.length; i++) {
    var toast = this.toastMessages[i];
    var alpha = Math.min(1.0, toast.life * 2); // 最後 0.5 秒開始淡出
    var offset = (3.0 - toast.life) * 15; // 向上飄動
    
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = toast.color || '#fff';
    ctx.font = 'bold 12px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    
    // 繪製文字陰影
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 1;
    ctx.shadowOffsetY = 1;
    
    ctx.fillText(toast.text, sx, sy - 25 - offset);
    ctx.restore();
  }
};

FireEscape.Player = Player;
