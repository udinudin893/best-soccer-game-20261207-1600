// Keyboard and mouse state for the human player. The game polls this every
// frame: `axis` is the movement direction, the buttons report both held
// state (for charging a shot) and an edge trigger (pressed this frame), and
// the mouse position is kept in canvas coordinates so a click can aim a
// pass or a shot at the pointer.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false, rightDown: false };
    this.mousePressed = false; // left button went down this frame
    this.mouseRightPressed = false;
    this.keyPressed = new Set(); // key codes that went down this frame

    window.addEventListener('keydown', (event) => {
      if (this.isGameKey(event.code)) event.preventDefault();
      if (!event.repeat) this.keyPressed.add(event.code);
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
      this.mouse.rightDown = false;
    });

    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    });
    canvas.addEventListener('mousedown', (event) => {
      if (event.button === 0) {
        this.mouse.down = true;
        this.mousePressed = true;
      } else if (event.button === 2) {
        this.mouse.rightDown = true;
        this.mouseRightPressed = true;
      }
    });
    window.addEventListener('mouseup', (event) => {
      if (event.button === 0) this.mouse.down = false;
      if (event.button === 2) this.mouse.rightDown = false;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  isGameKey(code) {
    return (
      code.startsWith('Arrow') ||
      code === 'Space' ||
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD'
    );
  }

  // Movement direction from the keys, normalised: {x, y} each in [-1, 1].
  axis() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = Math.SQRT1_2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  sprintHeld() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  passHeld() {
    return this.keys.has('KeyJ');
  }

  shootHeld() {
    return this.keys.has('KeyK') || this.keys.has('Space');
  }

  // Edge triggers, consumed once per frame by the match.
  pressed(code) {
    return this.keyPressed.has(code);
  }

  anyStartPressed() {
    return (
      this.pressed('Enter') ||
      this.pressed('Space') ||
      this.mousePressed
    );
  }

  // Call at the end of each frame so edge triggers last exactly one frame.
  endFrame() {
    this.keyPressed.clear();
    this.mousePressed = false;
    this.mouseRightPressed = false;
  }
}
