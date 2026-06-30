// ============================================================
// assets.js - 圖片資源載入管理器
// ============================================================
window.FireEscape = window.FireEscape || {};

(function () {
  var assets = {};
  var totalAssets = 0;
  var loadedAssets = 0;
  var allLoaded = false;
  var onReadyCallbacks = [];

  function loadImage(name, src) {
    totalAssets++;
    var img = new Image();
    img.onload = function () {
      assets[name] = img;
      loadedAssets++;
      if (loadedAssets >= totalAssets) {
        allLoaded = true;
        for (var i = 0; i < onReadyCallbacks.length; i++) {
          onReadyCallbacks[i]();
        }
        onReadyCallbacks = [];
      }
    };
    img.onerror = function () {
      console.warn('Failed to load asset: ' + name + ' (' + src + ')');
      loadedAssets++;
      if (loadedAssets >= totalAssets) {
        allLoaded = true;
        for (var i = 0; i < onReadyCallbacks.length; i++) {
          onReadyCallbacks[i]();
        }
        onReadyCallbacks = [];
      }
    };
    img.src = src;
  }

  function getAsset(name) {
    return assets[name] || null;
  }

  function isReady() {
    return allLoaded;
  }

  function onReady(callback) {
    if (allLoaded) {
      callback();
    } else {
      onReadyCallbacks.push(callback);
    }
  }

  function getProgress() {
    if (totalAssets === 0) return 1;
    return loadedAssets / totalAssets;
  }

  // 載入所有遊戲資源
  loadImage('tileset', 'assets/tileset.png');
  loadImage('player', 'assets/player.png');
  loadImage('playerCrouch', 'assets/player_crouch.png');
  loadImage('fireEffects', 'assets/fire_effects.png');
  loadImage('titleBg', 'assets/title_bg.png');

  // 公開 API
  FireEscape.Assets = {
    get: getAsset,
    isReady: isReady,
    onReady: onReady,
    getProgress: getProgress,
  };
})();
