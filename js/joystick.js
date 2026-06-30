// ============================================================
// joystick.js - 虛擬搖桿與觸控按鈕控制
// ============================================================
window.FireEscape = window.FireEscape || {};

function VirtualJoystick() {
  this.dx = 0;
  this.dy = 0;
  this.active = false;
  
  this.container = document.getElementById('joystick-container');
  this.knob = document.getElementById('joystick-knob');
  this.btnCrouch = document.getElementById('btn-crouch');
  this.virtualControls = document.getElementById('virtual-controls');
  
  // 紀錄是否有觸控能力
  this.hasTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  
  // 初始化虛擬搖桿事件與顯示
  if (this.virtualControls) {
    this.virtualControls.classList.remove('hidden');
    this.initEvents();
  }
}

VirtualJoystick.prototype.initEvents = function() {
  var self = this;
  var rect, centerX, centerY, maxDist;

  // 搖桿事件
  this.container.addEventListener('touchstart', function(e) {
    e.preventDefault();
    self.active = true;
    rect = self.container.getBoundingClientRect();
    centerX = rect.left + rect.width / 2;
    centerY = rect.top + rect.height / 2;
    maxDist = rect.width / 2;
    self.updateJoystick(e.touches[0].clientX, e.touches[0].clientY, centerX, centerY, maxDist);
  }, {passive: false});

  this.container.addEventListener('touchmove', function(e) {
    if (!self.active) return;
    e.preventDefault();
    self.updateJoystick(e.touches[0].clientX, e.touches[0].clientY, centerX, centerY, maxDist);
  }, {passive: false});

  var endJoystick = function(e) {
    if (!self.active) return;
    e.preventDefault();
    self.active = false;
    self.dx = 0;
    self.dy = 0;
    self.knob.style.transform = 'translate(-50%, -50%)';
  };

  this.container.addEventListener('touchend', endJoystick);
  this.container.addEventListener('touchcancel', endJoystick);

  // 蹲低按鈕事件
  this.crouchPressed = false;
  this.btnCrouch.addEventListener('touchstart', function(e) {
    e.preventDefault();
    self.crouchPressed = true;
    self.btnCrouch.classList.add('active');
  }, {passive: false});
  
  var endCrouch = function(e) {
    e.preventDefault();
    self.crouchPressed = false;
    self.btnCrouch.classList.remove('active');
  };
  
  this.btnCrouch.addEventListener('touchend', endCrouch, {passive: false});
  this.btnCrouch.addEventListener('touchcancel', endCrouch, {passive: false});

  // 加入滑鼠事件支援 (方便電腦測試)
  this.container.addEventListener('mousedown', function(e) {
    e.preventDefault();
    self.active = true;
    rect = self.container.getBoundingClientRect();
    centerX = rect.left + rect.width / 2;
    centerY = rect.top + rect.height / 2;
    maxDist = rect.width / 2;
    self.updateJoystick(e.clientX, e.clientY, centerX, centerY, maxDist);
  });

  window.addEventListener('mousemove', function(e) {
    if (!self.active) return;
    self.updateJoystick(e.clientX, e.clientY, centerX, centerY, maxDist);
  });

  window.addEventListener('mouseup', function(e) {
    if (self.active) {
      self.active = false;
      self.dx = 0;
      self.dy = 0;
      self.knob.style.transform = 'translate(-50%, -50%)';
    }
    if (self.crouchPressed) {
      self.crouchPressed = false;
      self.btnCrouch.classList.remove('active');
    }
  });

  this.btnCrouch.addEventListener('mousedown', function(e) {
    e.preventDefault();
    self.crouchPressed = true;
    self.btnCrouch.classList.add('active');
  });
};

VirtualJoystick.prototype.updateJoystick = function(x, y, cx, cy, max) {
  var dx = x - cx;
  var dy = y - cy;
  var dist = Math.sqrt(dx * dx + dy * dy);
  
  if (dist > max) {
    dx = (dx / dist) * max;
    dy = (dy / dist) * max;
  }
  
  this.knob.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
  
  // 正規化為 -1 到 1 之間的方向向量
  this.dx = dx / max;
  this.dy = dy / max;
};

FireEscape.VirtualJoystick = VirtualJoystick;
