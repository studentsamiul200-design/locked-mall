// Touch joystick + right-side look drag + desktop keyboard/mouse fallback
export class InputController {
  constructor(onInteract, onTorch, onSprintToggle, onInventory, onUserGesture) {
    this.moveX = 0;
    this.moveY = 0; // -1 forward, +1 backward
    this.lookDX = 0;
    this.lookDY = 0;
    this.sprinting = false;
    this.keys = new Set();

    this.joyZone = document.getElementById('joystick-zone');
    this.joyBase = document.getElementById('joystick-base');
    this.joyKnob = document.getElementById('joystick-knob');
    this.lookZone = document.getElementById('look-zone');

    this.joyId = null;
    this.joyCenter = { x: 0, y: 0 };
    this.lookId = null;
    this.lookLast = { x: 0, y: 0 };

    const btnInteract = document.getElementById('btn-interact');
    const btnTorch = document.getElementById('btn-torch');
    const btnSprint = document.getElementById('btn-sprint');
    const btnInv = document.getElementById('btn-inv');

    this.btnSprint = btnSprint;
    this.btnTorch = btnTorch;

    const bindBtn = (el, fn) => {
      if (!el) return;
      el.addEventListener('touchstart', (e) => {
        e.preventDefault();
        onUserGesture();
        fn();
      }, { passive: false });
      el.addEventListener('mousedown', (e) => {
        e.preventDefault();
        onUserGesture();
        fn();
      });
    };

    bindBtn(btnInteract, onInteract);
    bindBtn(btnTorch, onTorch);
    bindBtn(btnSprint, () => {
      this.sprinting = !this.sprinting;
      onSprintToggle(this.sprinting);
      btnSprint.classList.toggle('active', this.sprinting);
    });
    bindBtn(btnInv, onInventory);

    // Joystick touch
    this.joyZone.addEventListener('touchstart', (e) => {
      if (this.joyId !== null) return;
      const t = e.changedTouches[0];
      this.joyId = t.identifier;
      const rect = this.joyBase.getBoundingClientRect();
      this.joyCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      this.updateJoystick(t.clientX, t.clientY);
      onUserGesture();
    }, { passive: true });

    this.joyZone.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyId) {
          this.updateJoystick(t.clientX, t.clientY);
          break;
        }
      }
    }, { passive: true });

    const endJoy = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyId) {
          this.joyId = null;
          this.moveX = 0;
          this.moveY = 0;
          this.joyKnob.style.transform = 'translate(0px, 0px)';
          break;
        }
      }
    };
    this.joyZone.addEventListener('touchend', endJoy, { passive: true });
    this.joyZone.addEventListener('touchcancel', endJoy, { passive: true });

    // Look touch drag
    this.lookZone.addEventListener('touchstart', (e) => {
      if (this.lookId !== null) return;
      const t = e.changedTouches[0];
      this.lookId = t.identifier;
      this.lookLast = { x: t.clientX, y: t.clientY };
      onUserGesture();
    }, { passive: true });

    this.lookZone.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookId) {
          this.lookDX += t.clientX - this.lookLast.x;
          this.lookDY += t.clientY - this.lookLast.y;
          this.lookLast = { x: t.clientX, y: t.clientY };
          break;
        }
      }
    }, { passive: true });

    const endLook = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookId) {
          this.lookId = null;
          break;
        }
      }
    };
    this.lookZone.addEventListener('touchend', endLook, { passive: true });
    this.lookZone.addEventListener('touchcancel', endLook, { passive: true });

    // Desktop mouse drag fallback
    let mouseDown = false;
    this.lookZone.addEventListener('mousedown', (e) => {
      mouseDown = true;
      this.lookLast = { x: e.clientX, y: e.clientY };
      onUserGesture();
    });
    window.addEventListener('mousemove', (e) => {
      if (!mouseDown) return;
      this.lookDX += e.clientX - this.lookLast.x;
      this.lookDY += e.clientY - this.lookLast.y;
      this.lookLast = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('mouseup', () => { mouseDown = false; });

    // Desktop keyboard fallback
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'KeyE') onInteract();
      if (e.code === 'KeyF') onTorch();
      if (e.code === 'Tab' || e.code === 'KeyI') {
        e.preventDefault();
        onInventory();
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.sprinting = true;
        onSprintToggle(true);
        btnSprint?.classList.add('active');
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.sprinting = false;
        onSprintToggle(false);
        btnSprint?.classList.remove('active');
      }
    });
  }

  updateJoystick(cx, cy) {
    const maxR = 38;
    let dx = cx - this.joyCenter.x;
    let dy = cy - this.joyCenter.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    this.moveX = dx / maxR;
    this.moveY = dy / maxR;
    this.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  getMove() {
    let x = this.moveX;
    let y = this.moveY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  consumeLook() {
    const dx = this.lookDX;
    const dy = this.lookDY;
    this.lookDX = 0;
    this.lookDY = 0;
    return { dx, dy };
  }

  setTorchActive(on) {
    this.btnTorch?.classList.toggle('active', on);
  }
}
