import { PanelPointer } from '../ui/PanelPointer';

export interface LookDelta {
  x: number;
  y: number;
}

export class Input {
  private readonly pressed = new Set<string>();
  private readonly virtualPressed = new Set<string>();
  private lookDelta: LookDelta = { x: 0, y: 0 };
  private zoomDelta = 0;
  private lookTravel = 0;
  private mode: 'play' | 'paused' | HTMLElement = 'paused';
  private readonly pointer = new PanelPointer();
  private wantsCapture = false;
  private explainedDrag = false;
  private pendingJumps = 0;
  private dragFrom?: LookDelta;
  private padMove: LookDelta = { x: 0, y: 0 };
  private padSprint = false;
  private virtualMove: LookDelta = { x: 0, y: 0 };

  constructor(private readonly target: HTMLElement, private readonly onMouseHint: (hint: 'free' | 'drag') => void) {
    this.bindEvents();
  }

  get isPointerLocked(): boolean {
    return document.pointerLockElement === this.target;
  }

  get steering(): boolean {
    return this.pendingJumps > 0 || this.padMove.x !== 0 || this.padMove.y !== 0 || this.virtualMove.x !== 0 || this.virtualMove.y !== 0 ||
      this.isDown('KeyW') || this.isDown('KeyS') || this.isDown('KeyA') || this.isDown('KeyD');
  }

  // A portal, story shot or modal owns input temporarily, not the browser
  // cursor. Discard stale motion so returning to play never turns the camera.
  setMode(mode: 'play' | 'paused' | HTMLElement): void {
    this.clearControls();
    this.mode = mode;
    if (this.isPointerLocked && mode instanceof HTMLElement) this.pointer.open(mode);
    else this.pointer.close();
  }

  releasePointerLock(): void {
    this.wantsCapture = false;
    this.clearControls();
    this.pointer.close();
    if (this.isPointerLocked) document.exitPointerLock();
  }

  private requestPointerLock(): void {
    if (this.wantsCapture) return;
    this.wantsCapture = true;
    if (!this.target.requestPointerLock) return this.handlePointerLockError();
    // Request only from a real press in the world, never on a timer, after
    // a transition, or on focus. Dragging still works if the browser refuses.
    try {
      void Promise.resolve(this.target.requestPointerLock()).catch(this.handlePointerLockError);
    } catch { this.handlePointerLockError(); }
  }

  isDown(code: string): boolean {
    return this.pressed.has(code) || this.virtualPressed.has(code) || (code === 'ShiftLeft' && this.padSprint);
  }

  requestJump(): void {
    this.pendingJumps = Math.min(this.pendingJumps + 1, 2);
  }

  consumeJumpRequest(): boolean {
    if (this.pendingJumps === 0) return false;
    this.pendingJumps -= 1;
    return true;
  }

  clearJumpRequests(): void { this.pendingJumps = 0; }

  setVirtualKey(code: string, active: boolean): void {
    if (active) {
      this.virtualPressed.add(code);
      return;
    }
    this.virtualPressed.delete(code);
  }

  setVirtualMove(x: number, y: number): void {
    this.virtualMove = {
      x: Math.max(-1, Math.min(1, x)),
      y: Math.max(-1, Math.min(1, y)),
    };
  }

  setGamepad(x: number, y: number, sprint: boolean): void {
    this.padMove.x = x;
    this.padMove.y = y;
    this.padSprint = sprint;
  }

  getVirtualMove(): LookDelta {
    return { ...(this.padMove.x || this.padMove.y ? this.padMove : this.virtualMove) };
  }

  addLookDelta(x: number, y: number): void {
    this.lookDelta.x += x;
    this.lookDelta.y += y;
  }

  addZoomDelta(delta: number): void {
    this.zoomDelta += delta;
  }

  consumeZoomDelta(deltaSeconds: number, holdCamera = false): number {
    const keys = Number(this.isDown('Minus') || this.isDown('NumpadSubtract'))
      - Number(this.isDown('Equal') || this.isDown('NumpadAdd'));
    const zoom = (holdCamera && this.isPointerLocked ? 0 : this.zoomDelta) + keys * deltaSeconds * 1.8;
    this.zoomDelta = 0;
    return zoom;
  }

  consumeLookDelta(deltaSeconds = 0, view: 'free' | 'guided' | 'story' = 'free'): LookDelta {
    const current = { ...this.lookDelta };
    this.lookDelta = { x: 0, y: 0 };
    // With continuous mouse look, setting the mouse down can end a dance
    // or interrupt an approach. Require a deliberate turn in a guided view.
    // During the dance and escort, explicit keyboard steering can still stop it.
    if (this.isPointerLocked && view !== 'free') {
      this.lookTravel = this.lookTravel * Math.exp(-deltaSeconds * 4) + Math.hypot(current.x, current.y);
      if (view === 'story' || this.lookTravel < 12) current.x = current.y = 0;
    } else {
      this.lookTravel = 0;
    }
    const keySpeed = 740 * deltaSeconds;
    current.x += (Number(this.isDown('ArrowRight')) - Number(this.isDown('ArrowLeft'))) * keySpeed;
    current.y += (Number(this.isDown('ArrowDown')) - Number(this.isDown('ArrowUp'))) * keySpeed;
    return current;
  }

  dispose(): void {
    this.releasePointerLock();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('blur', this.clearControls);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('pointerlockerror', this.handlePointerLockError);
    this.target.removeEventListener('pointerdown', this.handlePointerDown);
    this.target.removeEventListener('click', this.handleClick);
    this.target.removeEventListener('contextmenu', this.handleContextMenu);
    this.target.removeEventListener('wheel', this.handleWheel);
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('blur', this.clearControls);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('pointerlockerror', this.handlePointerLockError);
    this.target.addEventListener('pointerdown', this.handlePointerDown);
    this.target.addEventListener('click', this.handleClick);
    this.target.addEventListener('contextmenu', this.handleContextMenu);
    this.target.addEventListener('wheel', this.handleWheel, { passive: false });
  }

  private readonly handleContextMenu = (event: MouseEvent): void => {
    if (this.isPointerLocked) event.preventDefault();
  };

  private readonly handleWheel = (event: WheelEvent): void => {
    if (event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this.target.clientHeight : 1;
    if (this.mode === 'play') this.addZoomDelta(event.deltaY * unit * 0.0018);
    else if (this.isPointerLocked && this.mode instanceof HTMLElement) this.pointer.scroll(event.deltaY * unit);
  };

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'touch' || event.button !== 0) return;
    if (this.isPointerLocked) {
      event.preventDefault();
      if (this.mode instanceof HTMLElement) this.pointer.down();
      return;
    }
    if (this.mode !== 'play') return;
    this.dragFrom = { x: event.clientX, y: event.clientY };
    this.requestPointerLock();
  };

  private readonly handleClick = (event: MouseEvent): void => {
    if (event.button === 0 && this.isPointerLocked && this.mode instanceof HTMLElement) this.pointer.click();
  };

  private readonly handlePointerLockChange = (): void => {
    if (this.isPointerLocked) {
      // A delayed grant must not trap the pointer after leaving the game.
      if (!this.wantsCapture) this.releasePointerLock();
      else if (this.mode instanceof HTMLElement) this.pointer.open(this.mode);
      return;
    }
    this.wantsCapture = false;
    this.clearControls();
    this.pointer.close();
    if (this.mode === 'play' && document.hasFocus()) this.onMouseHint('free');
  };

  private readonly handlePointerLockError = (): void => {
    if (this.isPointerLocked || !this.wantsCapture) return;
    this.wantsCapture = false;
    if (!this.explainedDrag && this.mode === 'play') {
      this.onMouseHint('drag');
      this.explainedDrag = true;
    }
  };

  private readonly clearControls = (): void => {
    this.dragFrom = undefined;
    this.lookDelta = { x: 0, y: 0 };
    this.lookTravel = 0;
    this.virtualPressed.clear();
    this.setGamepad(0, 0, false);
    this.virtualMove = { x: 0, y: 0 };
    this.zoomDelta = 0;
    this.pressed.clear();
    this.clearJumpRequests();
  };

  private readonly handleVisibilityChange = (): void => {
    if (document.hidden) this.clearControls();
  };

  private readonly handleMouseMove = (event: MouseEvent): void => {
    if (this.isPointerLocked) {
      if (this.mode instanceof HTMLElement) this.pointer.move(event.movementX, event.movementY);
      else if (this.mode === 'play') this.addLookDelta(event.movementX, event.movementY);
      return;
    }
    if (!(event.buttons & 1)) this.dragFrom = undefined;
    // Some browsers also omit relative deltas when capture is denied.
    if (this.mode === 'play' && this.dragFrom) {
      this.addLookDelta(event.clientX - this.dragFrom.x, event.clientY - this.dragFrom.y);
      this.dragFrom.x = event.clientX;
      this.dragFrom.y = event.clientY;
    }
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (this.mode !== 'play') return;
    if (event.code === 'Space' && !event.repeat && !this.pressed.has(event.code)) {
      const editing = event.target instanceof Element && event.target.closest('input, textarea, button, select, dialog, [contenteditable=true]');
      if (!editing) {
        event.preventDefault();
        this.requestJump();
      }
    }
    this.pressed.add(event.code);
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.pressed.delete(event.code);
  };
}
