// ============================================================
// map.js - 地圖渲染與碰撞偵測（精靈圖紋理版本）
// ============================================================
window.FireEscape = window.FireEscape || {};

function GameMap(levelData) {
  this.tiles = levelData.tiles;
  this.width = levelData.width;
  this.height = levelData.height;
  this.tileSize = levelData.tileSize;
  this.pixelWidth = this.width * this.tileSize;
  this.pixelHeight = this.height * this.tileSize;

  // 預先產生地板紋理雜訊
  this.floorNoise = [];
  for (var y = 0; y < this.height; y++) {
    this.floorNoise[y] = [];
    for (var x = 0; x < this.width; x++) {
      this.floorNoise[y][x] = Math.random() * 0.08;
    }
  }

  // 磁磚到精靈圖的映射（行, 列）
  // 精靈圖布局：4 欄 x 2 列
  // Row 0: 地板(0,0) 牆壁(0,1) 出口(0,2) 樓梯(0,3)
  // Row 1: 電梯(1,0) 滅火器(1,1) 家具(1,2) 門(1,3)
  this.tileMapping = {};
  this.tileMapping[FireEscape.TILES.FLOOR] = { row: 0, col: 0 };
  this.tileMapping[FireEscape.TILES.WALL] = { row: 0, col: 1 };
  this.tileMapping[FireEscape.TILES.EXIT] = { row: 0, col: 2 };
  this.tileMapping[FireEscape.TILES.STAIRS] = { row: 0, col: 3 };
  this.tileMapping[FireEscape.TILES.ELEVATOR] = { row: 1, col: 0 };
  this.tileMapping[FireEscape.TILES.EXTINGUISHER] = { row: 1, col: 1 };
  this.tileMapping[FireEscape.TILES.FURNITURE] = { row: 1, col: 2 };
  this.tileMapping[FireEscape.TILES.DOOR] = { row: 1, col: 3 };

  // 預渲染紋理 canvas（效能最佳化）
  this.textureCanvas = null;
  this.textureReady = false;
}

GameMap.prototype.getTile = function (tileX, tileY) {
  if (tileX < 0 || tileX >= this.width || tileY < 0 || tileY >= this.height) {
    return FireEscape.TILES.WALL;
  }
  return this.tiles[tileY][tileX];
};

GameMap.prototype.setTile = function (tileX, tileY, tile) {
  if (tileX >= 0 && tileX < this.width && tileY >= 0 && tileY < this.height) {
    this.tiles[tileY][tileX] = tile;
    // 如果有預渲染紋理，需要局部重繪該磁磚
    if (this.textureReady && this.textureCanvas) {
      var ctx = this.textureCanvas.getContext('2d');
      var ts = this.tileSize;
      var tileset = FireEscape.Assets.get('tileset');
      var mapping = this.tileMapping[tile];
      
      if (tileset && mapping) {
        var srcTileW = Math.floor(tileset.width / 4);
        var srcTileH = Math.floor(tileset.height / 2);
        var srcX = mapping.col * srcTileW;
        var srcY = mapping.row * srcTileH;
        
        ctx.clearRect(tileX * ts, tileY * ts, ts, ts);

        if (tile === FireEscape.TILES.FLOOR) {
          var rot = Math.floor(Math.random() * 4) * (Math.PI / 2);
          ctx.save();
          ctx.translate(tileX * ts + ts / 2, tileY * ts + ts / 2);
          ctx.rotate(rot);
          ctx.drawImage(tileset, srcX, srcY, srcTileW, srcTileH, -ts / 2, -ts / 2, ts, ts);
          ctx.restore();
        } else {
          ctx.drawImage(tileset, srcX, srcY, srcTileW, srcTileH, tileX * ts, tileY * ts, ts, ts);
        }
        this.renderTileOverlay(ctx, tile, tileX * ts, tileY * ts, ts, tileX, tileY);
      }
    }
  }
};

GameMap.prototype.isWalkable = function (tileX, tileY) {
  var tile = this.getTile(tileX, tileY);
  return tile !== FireEscape.TILES.WALL &&
         tile !== FireEscape.TILES.FURNITURE &&
         tile !== FireEscape.TILES.LOCKED_DOOR;
};

// 像素座標碰撞檢查（玩家中心點 + 半徑）
GameMap.prototype.canMoveTo = function (px, py, radius) {
  var ts = this.tileSize;
  var r = radius || 6;
  // 檢查四個角落
  var corners = [
    { x: px - r, y: py - r },
    { x: px + r, y: py - r },
    { x: px - r, y: py + r },
    { x: px + r, y: py + r },
  ];
  for (var i = 0; i < corners.length; i++) {
    var tx = Math.floor(corners[i].x / ts);
    var ty = Math.floor(corners[i].y / ts);
    if (!this.isWalkable(tx, ty)) return false;
  }
  return true;
};

// 預渲染整張地圖到離屏 canvas
GameMap.prototype.prerenderMap = function () {
  var tileset = FireEscape.Assets.get('tileset');
  if (!tileset || this.textureReady) return;

  this.textureCanvas = document.createElement('canvas');
  this.textureCanvas.width = this.pixelWidth;
  this.textureCanvas.height = this.pixelHeight;
  var ctx = this.textureCanvas.getContext('2d');

  var ts = this.tileSize;
  var srcTileW = Math.floor(tileset.width / 4);
  var srcTileH = Math.floor(tileset.height / 2);

  for (var y = 0; y < this.height; y++) {
    for (var x = 0; x < this.width; x++) {
      var tile = this.tiles[y][x];
      var mapping = this.tileMapping[tile];

      if (mapping) {
        var srcX = mapping.col * srcTileW;
        var srcY = mapping.row * srcTileH;
        
        if (tile === FireEscape.TILES.FLOOR) {
          // 為地板加入隨機旋轉，打破連續拼貼的重複感
          var rot = Math.floor(Math.random() * 4) * (Math.PI / 2);
          ctx.save();
          ctx.translate(x * ts + ts / 2, y * ts + ts / 2);
          ctx.rotate(rot);
          ctx.drawImage(tileset, srcX, srcY, srcTileW, srcTileH, -ts / 2, -ts / 2, ts, ts);
          ctx.restore();
        } else {
          ctx.drawImage(tileset, srcX, srcY, srcTileW, srcTileH, x * ts, y * ts, ts, ts);
        }
      } else {
        // 未知磁磚，用深色填充
        ctx.fillStyle = '#2d2d44';
        ctx.fillRect(x * ts, y * ts, ts, ts);
      }

      // 在磁磚上疊加特殊效果
      this.renderTileOverlay(ctx, tile, x * ts, y * ts, ts, x, y);
    }
  }

  this.textureReady = true;
};

// 磁磚上的疊加效果（額外細節）
GameMap.prototype.renderTileOverlay = function (ctx, tile, sx, sy, ts, tx, ty) {
  var T = FireEscape.TILES;

  switch (tile) {
    case T.FLOOR:
      // 微妙的格線
      ctx.strokeStyle = 'rgba(255,255,255,0.02)';
      ctx.strokeRect(sx + 0.5, sy + 0.5, ts - 1, ts - 1);
      break;

    case T.WALL:
      // 牆壁高光/陰影加強
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(sx, sy, ts, 1);
      ctx.fillRect(sx, sy, 1, ts);
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(sx, sy + ts - 1, ts, 1);
      ctx.fillRect(sx + ts - 1, sy, 1, ts);
      break;

    case T.EXIT:
      // EXIT 文字標記
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.font = 'bold 7px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('EXIT', sx + ts / 2, sy + ts / 2 + 3);
      ctx.textAlign = 'left';
      break;

    case T.ELEVATOR:
      // 電梯圖示
      ctx.fillStyle = 'rgba(196,168,53,0.6)';
      ctx.font = '9px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('EV', sx + ts / 2, sy + ts / 2 + 3);
      ctx.textAlign = 'left';
      break;

    case T.EXTINGUISHER:
      // 滅火器紅色標記
      ctx.fillStyle = 'rgba(233,69,96,0.3)';
      ctx.beginPath();
      ctx.arc(sx + ts / 2, sy + ts / 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 8px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', sx + ts / 2, sy + ts / 2 + 3);
      ctx.textAlign = 'left';
      break;

    case T.WET_TOWEL:
      ctx.fillStyle = '#4facfe';
      ctx.beginPath();
      ctx.arc(sx + ts / 2, sy + ts / 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 8px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('W', sx + ts / 2, sy + ts / 2 + 3);
      ctx.textAlign = 'left';
      break;

    case T.FLASHLIGHT:
      ctx.fillStyle = '#f6d365';
      ctx.beginPath();
      ctx.arc(sx + ts / 2, sy + ts / 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#333';
      ctx.font = 'bold 8px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('L', sx + ts / 2, sy + ts / 2 + 3);
      ctx.textAlign = 'left';
      break;

    case T.KEYCARD:
      ctx.fillStyle = '#ff0844';
      ctx.fillRect(sx + ts / 2 - 6, sy + ts / 2 - 4, 12, 8);
      ctx.fillStyle = '#fff';
      ctx.fillRect(sx + ts / 2 - 4, sy + ts / 2 - 2, 4, 4);
      break;

    case T.LOCKED_DOOR:
      // 紅色的門代表上鎖
      ctx.fillStyle = 'rgba(255,8,68,0.3)';
      ctx.fillRect(sx, sy, ts, ts);
      break;

    case T.SURVIVOR:
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(sx + ts / 2, sy + ts / 2, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('H', sx + ts / 2, sy + ts / 2 + 3);
      ctx.textAlign = 'left';
      break;
  }
};

GameMap.prototype.render = function (ctx, camX, camY, canvasW, canvasH) {
  var tileset = FireEscape.Assets.get('tileset');

  // 有精靈圖時使用預渲染紋理
  if (tileset) {
    if (!this.textureReady) {
      this.prerenderMap();
    }

    if (this.textureReady && this.textureCanvas) {
      // 使用預渲染的整張地圖
      ctx.drawImage(this.textureCanvas, -camX, -camY);

      // 動態效果（出口脈衝光）需要即時渲染
      this.renderDynamicEffects(ctx, camX, camY, canvasW, canvasH);
      return;
    }
  }

  // 備用：程式繪製
  this.renderFallback(ctx, camX, camY, canvasW, canvasH);
};

// 動態效果（需要即時更新的元素）
GameMap.prototype.renderDynamicEffects = function (ctx, camX, camY, canvasW, canvasH) {
  var ts = this.tileSize;
  var startX = Math.max(0, Math.floor(camX / ts));
  var startY = Math.max(0, Math.floor(camY / ts));
  var endX = Math.min(this.width, Math.ceil((camX + canvasW) / ts) + 1);
  var endY = Math.min(this.height, Math.ceil((camY + canvasH) / ts) + 1);

  for (var y = startY; y < endY; y++) {
    for (var x = startX; x < endX; x++) {
      var tile = this.tiles[y][x];

      if (tile === FireEscape.TILES.EXIT) {
        var sx = x * ts - camX;
        var sy = y * ts - camY;
        var pulse = 0.4 + 0.6 * Math.sin(Date.now() / 300);

        // 出口脈衝發光
        ctx.save();
        ctx.globalAlpha = pulse * 0.4;
        ctx.shadowColor = '#16c79a';
        ctx.shadowBlur = 15 * pulse;
        ctx.fillStyle = 'rgba(22, 199, 154, 0.3)';
        ctx.fillRect(sx, sy, ts, ts);
        ctx.restore();
      }
    }
  }
};

// 備用渲染（無精靈圖時）
GameMap.prototype.renderFallback = function (ctx, camX, camY, canvasW, canvasH) {
  var ts = this.tileSize;
  var startX = Math.max(0, Math.floor(camX / ts));
  var startY = Math.max(0, Math.floor(camY / ts));
  var endX = Math.min(this.width, Math.ceil((camX + canvasW) / ts) + 1);
  var endY = Math.min(this.height, Math.ceil((camY + canvasH) / ts) + 1);

  for (var y = startY; y < endY; y++) {
    for (var x = startX; x < endX; x++) {
      var tile = this.tiles[y][x];
      var sx = x * ts - camX;
      var sy = y * ts - camY;

      this.renderTileFallback(ctx, tile, sx, sy, ts, x, y);
    }
  }
};

GameMap.prototype.renderTileFallback = function (ctx, tile, sx, sy, ts, tx, ty) {
  var T = FireEscape.TILES;

  switch (tile) {
    case T.FLOOR:
      var brightness = 45 + this.floorNoise[ty][tx] * 30;
      ctx.fillStyle = 'hsl(240, 20%, ' + brightness + '%)';
      ctx.fillRect(sx, sy, ts, ts);
      ctx.strokeStyle = 'rgba(255,255,255,0.03)';
      ctx.strokeRect(sx + 0.5, sy + 0.5, ts - 1, ts - 1);
      break;

    case T.WALL:
      ctx.fillStyle = '#1a1a2e';
      ctx.fillRect(sx, sy, ts, ts);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(sx, sy, ts, 2);
      ctx.fillRect(sx, sy, 2, ts);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(sx, sy + ts - 2, ts, 2);
      ctx.fillRect(sx + ts - 2, sy, 2, ts);
      break;

    case T.EXIT:
      var pulse = 0.6 + 0.4 * Math.sin(Date.now() / 300);
      ctx.fillStyle = 'hsl(160, 70%, ' + (25 + pulse * 20) + '%)';
      ctx.fillRect(sx, sy, ts, ts);
      ctx.save();
      ctx.shadowColor = '#16c79a';
      ctx.shadowBlur = 10 * pulse;
      ctx.fillStyle = '#16c79a';
      ctx.fillRect(sx + 4, sy + 4, ts - 8, ts - 8);
      ctx.shadowBlur = 0;
      ctx.restore();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 8px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('EXIT', sx + ts / 2, sy + ts / 2 + 3);
      break;

    case T.STAIRS:
      ctx.fillStyle = '#1a3a5e';
      ctx.fillRect(sx, sy, ts, ts);
      ctx.strokeStyle = '#3282b8';
      ctx.lineWidth = 1;
      for (var i = 0; i < 4; i++) {
        var ly = sy + 4 + i * 7;
        ctx.beginPath();
        ctx.moveTo(sx + 4, ly);
        ctx.lineTo(sx + ts - 4, ly);
        ctx.stroke();
      }
      break;

    case T.ELEVATOR:
      ctx.fillStyle = '#3d3520';
      ctx.fillRect(sx, sy, ts, ts);
      ctx.strokeStyle = '#c4a835';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 3, sy + 3, ts - 6, ts - 6);
      ctx.fillStyle = '#c4a835';
      ctx.font = '10px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('EV', sx + ts / 2, sy + ts / 2 + 4);
      break;

    case T.EXTINGUISHER:
      ctx.fillStyle = '#2d2d44';
      ctx.fillRect(sx, sy, ts, ts);
      ctx.strokeStyle = 'rgba(255,255,255,0.03)';
      ctx.strokeRect(sx + 0.5, sy + 0.5, ts - 1, ts - 1);
      ctx.fillStyle = '#e94560';
      ctx.beginPath();
      ctx.arc(sx + ts / 2, sy + ts / 2 + 2, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 9px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', sx + ts / 2, sy + ts / 2 + 6);
      break;

    case T.FURNITURE:
      ctx.fillStyle = '#2a2a3e';
      ctx.fillRect(sx, sy, ts, ts);
      ctx.fillStyle = '#3d3d56';
      ctx.fillRect(sx + 3, sy + 3, ts - 6, ts - 6);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(sx + 3, sy + 3, ts - 6, 2);
      break;

    case T.DOOR:
      ctx.fillStyle = '#2d2d44';
      ctx.fillRect(sx, sy, ts, ts);
      ctx.fillStyle = '#6b4c1e';
      ctx.fillRect(sx + 6, sy + 2, ts - 12, ts - 4);
      ctx.fillStyle = '#c4a835';
      ctx.beginPath();
      ctx.arc(sx + ts - 10, sy + ts / 2, 2, 0, Math.PI * 2);
      ctx.fill();
      break;

    case T.LOCKED_DOOR:
      ctx.fillStyle = '#2d2d44';
      ctx.fillRect(sx, sy, ts, ts);
      ctx.fillStyle = '#802020';
      ctx.fillRect(sx + 6, sy + 2, ts - 12, ts - 4);
      ctx.fillStyle = '#ff0844';
      ctx.beginPath();
      ctx.arc(sx + ts - 10, sy + ts / 2, 2, 0, Math.PI * 2);
      ctx.fill();
      break;

    case T.WET_TOWEL:
    case T.FLASHLIGHT:
    case T.KEYCARD:
    case T.SURVIVOR:
      // 依賴 renderTileOverlay，底層畫地板即可
      var brightness = 45 + this.floorNoise[ty][tx] * 30;
      ctx.fillStyle = 'hsl(240, 20%, ' + brightness + '%)';
      ctx.fillRect(sx, sy, ts, ts);
      this.renderTileOverlay(ctx, tile, sx, sy, ts, tx, ty);
      break;

    default:
      ctx.fillStyle = '#2d2d44';
      ctx.fillRect(sx, sy, ts, ts);
  }

  ctx.textAlign = 'left';
};

FireEscape.GameMap = GameMap;
