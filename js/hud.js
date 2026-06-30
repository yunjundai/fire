// ============================================================
// hud.js - HUD 介面渲染
// ============================================================
window.FireEscape = window.FireEscape || {};

function HUD() {
  this.damageVignette = 0;
  this.lowHpPulse = 0;
}

HUD.prototype.render = function (ctx, canvasW, canvasH, player, timeLeft, score, levelName) {
  ctx.save();

  this.renderHPBar(ctx, player.hp, player.maxHp);
  this.renderOxygenBar(ctx, player.oxygen, player.maxOxygen);
  this.renderTimer(ctx, canvasW, timeLeft);
  this.renderScore(ctx, canvasW, score);
  this.renderInventory(ctx, canvasW, player);
  this.renderLevelName(ctx, canvasW, levelName);
  this.renderControls(ctx, canvasH);
  this.renderDamageOverlay(ctx, canvasW, canvasH, player);

  ctx.restore();
};

HUD.prototype.renderHPBar = function (ctx, hp, maxHp) {
  var barX = 16;
  var barY = 16;
  var barW = 180;
  var barH = 18;
  var ratio = hp / maxHp;

  // 背景
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  this.roundRect(ctx, barX - 2, barY - 2, barW + 4, barH + 4, 4);
  ctx.fill();

  // 血條底色
  ctx.fillStyle = 'rgba(50,50,60,0.8)';
  this.roundRect(ctx, barX, barY, barW, barH, 3);
  ctx.fill();

  // 血條
  var hue = ratio * 120; // 120=綠 0=紅
  ctx.fillStyle = 'hsl(' + hue + ', 70%, 50%)';
  if (ratio > 0) {
    this.roundRect(ctx, barX, barY, barW * ratio, barH, 3);
    ctx.fill();
  }

  // 血條高光
  if (ratio > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    this.roundRect(ctx, barX, barY, barW * ratio, barH / 2, 3);
    ctx.fill();
  }

  // 血量文字
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(Math.ceil(hp) + ' / ' + maxHp, barX + barW / 2, barY + 13);

  // HP 圖示
  ctx.fillStyle = '#e94560';
  ctx.font = '14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('\u2764', barX + 2, barY - 4);
};

HUD.prototype.renderOxygenBar = function (ctx, oxygen, maxOxygen) {
  var barW = 160;
  var barH = 10;
  var x = 16;
  var y = 50; // 顯示在血條下方

  // 背景
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  this.roundRect(ctx, x, y, barW, barH, 3);
  ctx.fill();

  // 氧氣量
  var pct = Math.max(0, oxygen / maxOxygen);
  ctx.fillStyle = pct > 0.3 ? '#00bcd4' : '#ff9800';
  if (pct > 0) {
    this.roundRect(ctx, x, y, barW * pct, barH, 3);
    ctx.fill();
  }
  
  // 閃爍效果 (快沒氧氣時)
  if (pct < 0.2 && Math.sin(Date.now() / 150) > 0) {
    ctx.fillStyle = 'rgba(255, 0, 0, 0.4)';
    this.roundRect(ctx, x, y, barW, barH, 3);
    ctx.fill();
  }
  
  // 文字
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 9px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('O2', x + 10, y + 8);
};

HUD.prototype.renderTimer = function (ctx, canvasW, timeLeft) {
  var x = canvasW - 16;
  var y = 16;

  var minutes = Math.floor(timeLeft / 60);
  var seconds = Math.floor(timeLeft % 60);
  var timeStr = minutes + ':' + (seconds < 10 ? '0' : '') + seconds;

  // 背景
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  this.roundRect(ctx, x - 90, y - 2, 92, 28, 4);
  ctx.fill();

  // 時間不足警示
  var isWarning = timeLeft <= 30;
  var color = '#fff';
  if (isWarning) {
    var flash = Math.sin(Date.now() / 200) > 0;
    color = flash ? '#e94560' : '#fff';
  }

  ctx.fillStyle = color;
  ctx.font = 'bold 16px Outfit, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(timeStr, x - 6, y + 18);

  // 時鐘圖示
  ctx.font = '14px sans-serif';
  ctx.fillText('\u23F1', x - 72, y + 18);
};

HUD.prototype.renderScore = function (ctx, canvasW, score) {
  var x = canvasW - 16;
  var y = 52;

  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  this.roundRect(ctx, x - 90, y - 2, 92, 24, 4);
  ctx.fill();

  ctx.fillStyle = '#ffd700';
  ctx.font = 'bold 13px Outfit, sans-serif';
  ctx.textAlign = 'right';
  var scoreText = FireEscape.lang === 'zh' ? ' 分' : ' pts';
  ctx.fillText('\u2605 ' + score + scoreText, x - 6, y + 16);
};

HUD.prototype.renderInventory = function (ctx, canvasW, player) {
  var x = canvasW - 16;
  var baseY = 84;
  var spacing = 28;
  
  // 統計要顯示的項目數量 (滅火器、鑰匙、毛巾、手電筒、生還者)
  var items = [];
  if (player.extinguishers > 0) items.push({ icon: '\uD83E\uDDEF', text: player.extinguishers, color: '#e94560' });
  if (player.keys > 0) items.push({ icon: '\uD83D\uDDDD', text: player.keys, color: '#ff0844' });
  if (player.hasWetTowel) items.push({ icon: '\uD83E\uDDFB', text: 'ON', color: '#4facfe' });
  if (player.hasFlashlight) items.push({ icon: '\uD83D\uDD26', text: 'ON', color: '#f6d365' });
  if (player.rescuedCount > 0) items.push({ icon: '\uD83D\uDC64', text: player.rescuedCount, color: '#ffb347' });

  if (items.length === 0) return;

  // 背景框
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  this.roundRect(ctx, x - 90, baseY - 2, 92, items.length * spacing + 4, 4);
  ctx.fill();

  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    ctx.fillStyle = item.color;
    ctx.font = 'bold 13px Outfit, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(item.icon + ' ' + item.text, x - 6, baseY + 16 + i * spacing);
  }
};

HUD.prototype.renderLevelName = function (ctx, canvasW, name) {
  if (!name) return;
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.font = '12px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(name, canvasW / 2, 28);
};

HUD.prototype.renderControls = function (ctx, canvasH) {
  var y = canvasH - 16;
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.font = '10px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'left';
  var controlsText = FireEscape.lang === 'zh' ? 'WASD/方向鍵 移動　Shift 蹲低　Space 滅火 (需滅火器)' : 'WASD/Arrows: Move  Shift: Crouch  Space: Extinguish';
  ctx.fillText(controlsText, 16, y);
};

HUD.prototype.renderDamageOverlay = function (ctx, canvasW, canvasH, player) {
  // 低血量紅色脈動邊框
  if (player.hp < 30) {
    this.lowHpPulse += 0.05;
    var alpha = 0.1 + 0.15 * Math.sin(this.lowHpPulse);
    ctx.fillStyle = 'rgba(233,69,96,' + alpha + ')';
    ctx.fillRect(0, 0, canvasW, canvasH);

    // 邊框
    var grad = ctx.createRadialGradient(
      canvasW / 2, canvasH / 2, Math.min(canvasW, canvasH) * 0.3,
      canvasW / 2, canvasH / 2, Math.min(canvasW, canvasH) * 0.7
    );
    grad.addColorStop(0, 'rgba(233,69,96,0)');
    grad.addColorStop(1, 'rgba(233,69,96,' + (alpha * 2) + ')');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  // 受傷紅暈
  if (player.damageFlash > 0) {
    ctx.fillStyle = 'rgba(255, 0, 0, ' + (player.damageFlash * 0.5) + ')';
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  // 窒息黑視效果
  if (player.oxygen < 30) {
    var suffocation = 1 - (player.oxygen / 30);
    var gradient = ctx.createRadialGradient(
      canvasW / 2, canvasH / 2, canvasH * 0.4,
      canvasW / 2, canvasH / 2, canvasW * 0.8
    );
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, ' + suffocation * 0.9 + ')');
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvasW, canvasH);
  }
};

// 圓角矩形工具
HUD.prototype.roundRect = function (ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
};

FireEscape.HUD = HUD;
