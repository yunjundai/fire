// ============================================================
// main.js - 遊戲初始化與事件綁定
// ============================================================
window.FireEscape = window.FireEscape || {};

// 預設語言與字典
FireEscape.lang = 'zh';
FireEscape.i18n = {
  title: { zh: '火場求生', en: 'Fire Escape' },
  subtitle: { zh: '火災逃生演練互動遊戲', en: 'Interactive Fire Escape Drill' },
  start: { zh: '開始遊戲', en: 'Start Game' },
  sound_on: { zh: '♪ 音效：開', en: '♪ Sound: ON' },
  sound_off: { zh: '♪ 音效：關', en: '♪ Sound: OFF' },
  hint_move: { zh: '🎮 WASD / 方向鍵 / 虛擬搖桿移動　⇧ Shift / 按鈕蹲低避煙', en: '🎮 WASD/Arrows/Joystick to move  ⇧ Shift/Btn to crouch' },
  hint_goal: { zh: '💡 到達出口即可過關　正確回答問題獲得加分', en: '💡 Reach the exit to win. Answer quizzes for bonus!' },
  enter_level: { zh: '進入關卡', en: 'Enter Level' },
  level_clear: { zh: '關卡完成！', en: 'Level Clear!' },
  score: { zh: '得分', en: 'Score' },
  quiz_correct: { zh: '問答正確', en: 'Quiz Correct' },
  hp_left: { zh: '剩餘體力', en: 'HP Left' },
  time_left: { zh: '剩餘時間', en: 'Time Left' },
  next_level: { zh: '下一關', en: 'Next Level' },
  game_over: { zh: '逃生失敗', en: 'Game Over' },
  game_over_tip: { zh: '提示：壓低姿勢可減少煙霧傷害，注意觀察逃生路線。', en: 'Tip: Crawl low to avoid smoke and watch your route.' },
  retry: { zh: '再試一次', en: 'Try Again' },
  main_menu: { zh: '回到主選單', en: 'Main Menu' },
  congrats: { zh: '恭喜通關', en: 'Congratulations' },
  total_score: { zh: '總分：', en: 'Total Score: ' },
  review_title: { zh: '📚 防災知識回顧', en: '📚 Knowledge Review' },
  crouch: { zh: '蹲低', en: 'Crouch' }
};

// 取得多語系字串
FireEscape.t = function(key) {
  if (FireEscape.i18n[key]) {
    return FireEscape.i18n[key][FireEscape.lang];
  }
  return key;
};

// 處理帶有 {zh:"", en:""} 的物件翻譯
FireEscape.tObj = function(obj) {
  if (obj && obj[FireEscape.lang]) {
    return obj[FireEscape.lang];
  }
  return obj;
};

(function () {
  'use strict';

  var game = null;

  // 更新畫面上所有帶有 data-i18n 的元素
  function updateLanguageDOM() {
    var elements = document.querySelectorAll('[data-i18n]');
    elements.forEach(function(el) {
      var key = el.getAttribute('data-i18n');
      if (key === 'sound_on' || key === 'sound_off') {
        // 音效按鈕要判斷狀態
        var isSoundOn = game && game.audioManager && game.audioManager.enabled !== false;
        el.textContent = isSoundOn ? FireEscape.t('sound_on') : FireEscape.t('sound_off');
      } else {
        el.textContent = FireEscape.t(key);
      }
    });
    
    // 更新語言切換按鈕本身文字
    document.getElementById('btn-lang').textContent = FireEscape.lang === 'zh' ? 'EN / 中文' : '中文 / EN';
  }

  function init() {
    var canvases = {
      bg: document.getElementById('canvas-bg'),
      entities: document.getElementById('canvas-entities'),
      fog: document.getElementById('canvas-fog'),
      ui: document.getElementById('canvas-ui')
    };

    // 初始化虛擬搖桿
    FireEscape.joystick = new FireEscape.VirtualJoystick();

    game = new FireEscape.Game(canvases);

    // 處理視窗縮放
    handleResize();
    window.addEventListener('resize', handleResize);

    // 初始化語言
    updateLanguageDOM();

    // ===== 語言切換按鈕 =====
    document.getElementById('btn-lang').addEventListener('click', function () {
      if(game.audioManager) game.audioManager.playClick();
      FireEscape.lang = FireEscape.lang === 'zh' ? 'en' : 'zh';
      updateLanguageDOM();
    });

    // ===== 標題畫面按鈕 =====
    document.getElementById('btn-start').addEventListener('click', function () {
      game.audioManager.init();
      game.audioManager.resume();
      game.audioManager.playClick();
      document.getElementById('title-screen').classList.remove('active');
      document.getElementById('title-screen').classList.add('hidden');
      game.showLevelIntro(0);
    });

    document.getElementById('btn-sound').addEventListener('click', function () {
      game.audioManager.init();
      var enabled = game.audioManager.toggle();
      this.textContent = enabled ? FireEscape.t('sound_on') : FireEscape.t('sound_off');
    });

    // ===== 關卡介紹按鈕 =====
    document.getElementById('intro-start').addEventListener('click', function () {
      game.audioManager.playClick();
      game.hideLevelIntro();
      game.startLevel(game.currentLevel);
    });

    // ===== 過關畫面按鈕 =====
    document.getElementById('complete-next').addEventListener('click', function () {
      game.audioManager.playClick();
      game.onNextLevel();
    });

    // ===== 遊戲結束按鈕 =====
    document.getElementById('gameover-retry').addEventListener('click', function () {
      game.audioManager.playClick();
      game.onRetry();
    });

    document.getElementById('gameover-menu').addEventListener('click', function () {
      game.audioManager.playClick();
      game.onBackToTitle();
      document.getElementById('title-screen').classList.remove('hidden');
      document.getElementById('title-screen').classList.add('active');
    });

    // ===== 遊戲完成按鈕 =====
    document.getElementById('final-menu').addEventListener('click', function () {
      game.audioManager.playClick();
      game.onBackToTitle();
      document.getElementById('title-screen').classList.remove('hidden');
      document.getElementById('title-screen').classList.add('active');
    });

    // 顯示標題畫面
    document.getElementById('title-screen').classList.add('active');

    // 啟動遊戲迴圈
    game.start();
  }

  function handleResize() {
    var wrapper = document.getElementById('canvas-wrapper');
    var windowW = window.innerWidth;
    var windowH = window.innerHeight;
    var gameRatio = 800 / 600;
    var windowRatio = windowW / windowH;

    var scale;
    if (windowRatio > gameRatio) {
      scale = windowH / 600;
    } else {
      scale = windowW / 800;
    }

    wrapper.style.width = Math.floor(800 * scale) + 'px';
    wrapper.style.height = Math.floor(600 * scale) + 'px';
  }

  // DOM 載入完成後初始化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
