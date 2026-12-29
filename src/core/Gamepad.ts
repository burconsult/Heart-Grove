// Button positions in the browser's standard mapping, independent of printed labels.
export const Pad = {
  confirm: 0, back: 1, use: 2, walk: 3, left: 4, right: 5,
  view: 8, menu: 9, recenter: 11, up: 12, down: 13, west: 14, east: 15,
} as const;

export function stick(x: number, y: number) {
  const length = Math.hypot(x, y);
  if (!(length > .18)) return { x: 0, y: 0 };
  const scale = Math.min(1, (length - .18) / .82) / length;
  return { x: x * scale, y: y * scale };
}

export interface PadFrame {
  move: { x: number; y: number };
  look: { x: number; y: number };
  zoom: number;
  sprint: boolean;
  dx: number;
  dy: number;
  pressed: (button: number) => boolean;
  changed: boolean;
}

export class Controller {
  private index = -1;
  private held = 0;
  private direction = 0;
  private repeatAt = 0;
  private waitForRelease = false;
  private unavailable = false;
  private suppressMove = false;
  private suppressLook = false;
  private suppressZoom = false;
  active = false;

  constructor() {
    window.addEventListener('blur', this.suspend);
    window.addEventListener('keydown', this.switchDevice, true);
    window.addEventListener('pointerdown', this.switchDevice, true);
  }

  dispose() {
    window.removeEventListener('blur', this.suspend);
    window.removeEventListener('keydown', this.switchDevice, true);
    window.removeEventListener('pointerdown', this.switchDevice, true);
  }

  private readonly switchDevice = () => { this.active = false; };
  private readonly suspend = () => {
    if (this.index !== -1) this.waitForRelease = true;
    this.direction = this.held = 0;
  };

  poll(inMenu: boolean): PadFrame | undefined {
    if (this.unavailable || !navigator.getGamepads) return;
    if (document.hidden || !document.hasFocus()) {
      this.suspend();
      return;
    }
    let devices;
    try { devices = navigator.getGamepads(); }
    catch {
      // Embedded pages may disallow gamepad access via Permissions Policy.
      this.unavailable = true;
      this.active = false;
      return;
    }
    return this.sample(devices, performance.now(), inMenu);
  }

  sample(devices: (Gamepad | null)[], now: number, inMenu = false): PadFrame | undefined {
    // A sleeping controller in slot zero shouldn't claim the game.
    let device: Gamepad | undefined;
    for (const pad of devices) {
      if (!pad?.connected || pad.mapping !== 'standard') continue;
      if (pad.index === this.index) device = pad;
      if (pad.buttons.some(b => b.pressed) || pad.axes.some(axis => Math.abs(axis) > .18)) {
        device = pad;
        break;
      }
    }
    if (!device) {
      this.active = this.waitForRelease = false;
      this.index = -1;
      this.direction = this.held = 0;
      return;
    }
    if (device.index !== this.index) {
      this.index = device.index;
      this.suppressMove = this.suppressLook = this.suppressZoom = false;
      this.direction = this.held = 0;
    }
    const { axes, buttons } = device;
    const move = stick(axes[0], -axes[1]);
    const look = stick(axes[2], axes[3]);
    let zoom = (buttons[6]?.value || 0) - (buttons[7]?.value || 0);
    let held = 0;
    for (let i = 0; i < 16; i++) if (buttons[i]?.pressed) held |= 1 << i;
    const pressedBits = held & ~this.held;
    this.held = held;
    const moving = move.x || move.y || look.x || look.y || Math.abs(zoom) > .06;
    if (this.waitForRelease) {
      if (!held && !moving) this.waitForRelease = false;
      return;
    }
    if (pressedBits || moving) this.active = true;
    if (!this.active) return;
    // Returning from a menu must not turn a scroll into a camera pan or
    // cancel a newly selected route. R3 also tends to tilt the stick.
    this.suppressMove = !!(move.x || move.y) && (inMenu || this.suppressMove);
    this.suppressLook = !!(look.x || look.y) &&
      (inMenu || this.suppressLook || !!(held & (1 << Pad.recenter)));
    this.suppressZoom = Math.abs(zoom) > .06 && (inMenu || this.suppressZoom);
    if (!inMenu) {
      if (this.suppressMove) move.x = move.y = 0;
      if (this.suppressLook) look.x = look.y = 0;
      if (this.suppressZoom) zoom = 0;
    }
    const down = (key: number) => Number(!!(held & (1 << key)));
    let dx = down(Pad.east) - down(Pad.west);
    let dy = down(Pad.down) - down(Pad.up);
    if (!dx && !dy) {
      if (Math.abs(move.x) > Math.abs(move.y) && Math.abs(move.x) > .48) dx = Math.sign(move.x);
      else if (Math.abs(move.y) > .48) dy = -Math.sign(move.y);
    }
    // Repeat only menu directions. Holding a face button across a scene
    // transition never advances dialogue or jumps in the next scene.
    const direction = dx + dy * 3;
    if (direction && (direction !== this.direction || now >= this.repeatAt)) {
      this.repeatAt = now + (direction === this.direction ? 155 : 380);
    } else dx = dy = 0;
    this.direction = direction;
    return {
      move, look, zoom: Math.abs(zoom) > .06 ? zoom : 0,
      sprint: !!(down(Pad.right) || down(10)), dx, dy,
      pressed: button => !!(pressedBits & (1 << button)), changed: !!pressedBits,
    };
  }
}
