// ============================================================
// quiz.js - 知識問答系統（DOM 介面）
// ============================================================
window.FireEscape = window.FireEscape || {};

function QuizSystem() {
  this.isActive = false;
  this.currentQuiz = null;
  this.onComplete = null; // callback(isCorrect, quiz)
  this.modal = null;
  this.buildDOM();
}

QuizSystem.prototype.buildDOM = function () {
  // 檢查是否已存在
  if (document.getElementById('quiz-modal')) {
    this.modal = document.getElementById('quiz-modal');
    return;
  }

  this.modal = document.createElement('div');
  this.modal.id = 'quiz-modal';
  this.modal.className = 'quiz-modal hidden';
  this.modal.innerHTML = [
    '<div class="quiz-backdrop"></div>',
    '<div class="quiz-card">',
    '  <div class="quiz-icon">&#128293;</div>',
    '  <h2 class="quiz-title">' + (FireEscape.lang === 'zh' ? '防災知識問答' : 'Fire Safety Quiz') + '</h2>',
    '  <p class="quiz-question" id="quiz-question"></p>',
    '  <div class="quiz-options" id="quiz-options"></div>',
    '  <div class="quiz-result hidden" id="quiz-result">',
    '    <div class="quiz-result-icon" id="quiz-result-icon"></div>',
    '    <p class="quiz-explanation" id="quiz-explanation"></p>',
    '    <button class="quiz-continue-btn" id="quiz-continue">' + (FireEscape.lang === 'zh' ? '繼續逃生' : 'Continue') + '</button>',
    '  </div>',
    '</div>',
  ].join('\n');

  document.body.appendChild(this.modal);
};

QuizSystem.prototype.show = function (quiz, onComplete) {
  this.isActive = true;
  this.currentQuiz = quiz;
  this.onComplete = onComplete;

  var questionEl = document.getElementById('quiz-question');
  var optionsEl = document.getElementById('quiz-options');
  var resultEl = document.getElementById('quiz-result');

  questionEl.textContent = FireEscape.tObj(quiz.question);
  resultEl.classList.add('hidden');
  optionsEl.innerHTML = '';

  var self = this;
  var options = FireEscape.tObj(quiz.options);
  options.forEach(function (option, index) {
    var btn = document.createElement('button');
    btn.className = 'quiz-option-btn';
    btn.textContent = option;
    btn.addEventListener('click', function () {
      self.handleAnswer(index);
    });
    optionsEl.appendChild(btn);
  });

  this.modal.classList.remove('hidden');
  // 觸發動畫
  requestAnimationFrame(function () {
    self.modal.classList.add('active');
  });
};

QuizSystem.prototype.handleAnswer = function (selectedIndex) {
  var quiz = this.currentQuiz;
  var isCorrect = selectedIndex === quiz.correct;

  // 停用所有按鈕
  var buttons = document.querySelectorAll('.quiz-option-btn');
  buttons.forEach(function (btn, i) {
    btn.disabled = true;
    if (i === quiz.correct) {
      btn.classList.add('correct');
    } else if (i === selectedIndex && !isCorrect) {
      btn.classList.add('wrong');
    }
  });

  // 顯示結果
  var resultEl = document.getElementById('quiz-result');
  var iconEl = document.getElementById('quiz-result-icon');
  var explanationEl = document.getElementById('quiz-explanation');

  iconEl.innerHTML = isCorrect ? '&#10004;' : '&#10008;';
  iconEl.className = 'quiz-result-icon ' + (isCorrect ? 'correct' : 'wrong');
  explanationEl.textContent = FireEscape.tObj(quiz.explanation);
  resultEl.classList.remove('hidden');

  // 繼續按鈕
  var continueBtn = document.getElementById('quiz-continue');
  var self = this;
  var handler = function () {
    continueBtn.removeEventListener('click', handler);
    self.hide();
    if (self.onComplete) self.onComplete(isCorrect, quiz);
  };
  continueBtn.addEventListener('click', handler);
};

QuizSystem.prototype.hide = function () {
  this.isActive = false;
  this.currentQuiz = null;
  var self = this;
  this.modal.classList.remove('active');
  setTimeout(function () {
    self.modal.classList.add('hidden');
  }, 300);
};

FireEscape.QuizSystem = QuizSystem;
