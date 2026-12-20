import type { Input } from '../core/Input';
import { prefersTouchControls } from '../utils/device';
import { marks } from './GardenMarks';

type TouchAction = 'Jump' | 'Use' | 'Dash' | 'Pulse';

interface MobileControlsCallbacks {
  onActivate: () => void;
  onTap: (x: number, y: number) => void;
  onInteract: () => void;
  onPulse: () => void;
}

const LOOK_SENSITIVITY = 1.15;

export class MobileControls {
  private readonly root = document.createElement('section');
  private readonly stick = document.createElement('div');
  private readonly knob = document.createElement('div');
  private readonly lookPad = document.createElement('div');
  private activeStickPointer: number | null = null;
  private readonly lookTouches = new Map<number, { x: number; y: number }>();
  private tap?: { id: number; since: number };
  private visible = false;
  private active = true;

  constructor(
    parent: HTMLElement,
    private readonly input: Input,
    private readonly callbacks: MobileControlsCallbacks,
  ) {
    this.root.className = 'mobile-controls';
    this.root.setAttribute('aria-label', 'Mobile touch controls');

    this.lookPad.className = 'mobile-look-pad';
    this.lookPad.setAttribute('aria-label', 'Drag to look around or pinch to zoom');

    const moveCluster = document.createElement('div');
    moveCluster.className = 'mobile-move-cluster';
    this.stick.className = 'mobile-stick';
    this.knob.className = 'mobile-stick-knob';
    this.stick.appendChild(this.knob);
    this.stick.setAttribute('aria-label', 'Movement pad');
    moveCluster.append(this.stick);

    const buttons = document.createElement('div');
    buttons.className = 'mobile-action-cluster';
    buttons.append(
      this.createHoldButton('Dash', 'ShiftLeft', callbacks.onActivate),
      this.createActionButton('Jump', () => {
        callbacks.onActivate();
        this.input.requestJump();
      }),
      this.createActionButton('Use', callbacks.onInteract, true),
      this.createActionButton('Pulse', callbacks.onPulse),
    );

    this.root.append(this.lookPad, moveCluster, buttons);
    parent.appendChild(this.root);

    this.bindStick();
    this.bindLookPad();
    this.setVisible(prefersTouchControls());
  }

  setActive(active: boolean): void {
    if (this.active === active) {
      return;
    }

    this.active = active;
    this.root.classList.toggle('is-disabled', !active);
    this.root
      .querySelectorAll<HTMLButtonElement>('button')
      .forEach((button) => {
        button.disabled = !active;
      });

    if (!active) {
      this.resetStick();
      this.tap = undefined;
      this.lookTouches.clear();
      this.input.setVirtualKey('ShiftLeft', false);
      this.input.clearJumpRequests();
    }
  }

  get isVisible(): boolean {
    return this.visible;
  }

  dispose(): void {
    document.body.classList.remove('touch-controls');
    this.root.remove();
  }

  private setVisible(visible: boolean): void {
    this.visible = visible;
    document.body.classList.toggle('touch-controls', visible);
    this.root.classList.toggle('is-visible', visible);
  }

  private bindStick(): void {
    this.stick.addEventListener('pointerdown', (event) => {
      if (!this.visible || !this.active || this.activeStickPointer !== null) {
        return;
      }
      event.preventDefault();
      this.callbacks.onActivate();
      this.tap = undefined;
      this.activeStickPointer = event.pointerId;
      this.stick.setPointerCapture(event.pointerId);
      this.updateStick(event);
    });

    this.stick.addEventListener('pointermove', (event) => {
      if (!this.active || event.pointerId !== this.activeStickPointer) {
        return;
      }
      event.preventDefault();
      this.updateStick(event);
    });

    for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      this.stick.addEventListener(eventName, event => {
        if (event.pointerId === this.activeStickPointer) this.resetStick();
      });
    }
  }

  private bindLookPad(): void {
    this.lookPad.addEventListener('pointerdown', (event) => {
      if (!this.visible || !this.active || this.lookTouches.size >= 2) {
        return;
      }
      event.preventDefault();
      this.callbacks.onActivate();
      this.tap = this.lookTouches.size || this.activeStickPointer !== null
        ? undefined : { id: event.pointerId, since: event.timeStamp };
      this.lookTouches.set(event.pointerId, { x: event.clientX, y: event.clientY });
      this.lookPad.setPointerCapture(event.pointerId);
    });

    this.lookPad.addEventListener('pointermove', (event) => {
      const touch = this.lookTouches.get(event.pointerId);
      if (!this.active || !touch) return;
      event.preventDefault();
      if (this.lookTouches.size === 1) {
        // A finger wiggles a little while tapping. Wait for a deliberate drag
        // before rotating the camera or interrupting a walk.
        if (this.tap && Math.hypot(event.clientX - touch.x, event.clientY - touch.y) < 9) return;
        this.tap = undefined;
        this.input.addLookDelta((event.clientX - touch.x) * LOOK_SENSITIVITY,
          (event.clientY - touch.y) * LOOK_SENSITIVITY);
      } else {
        for (const other of this.lookTouches.values()) {
          if (other === touch) continue;
          const before = Math.hypot(touch.x - other.x, touch.y - other.y);
          const after = Math.hypot(event.clientX - other.x, event.clientY - other.y);
          if (before > 8 && after > 8) this.input.addZoomDelta(Math.log(before / after));
        }
      }
      touch.x = event.clientX;
      touch.y = event.clientY;
    });

    for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      this.lookPad.addEventListener(eventName, event => {
        this.lookTouches.delete(event.pointerId);
        if (this.tap?.id !== event.pointerId) return;
        const short = event.timeStamp - this.tap.since < 550;
        this.tap = undefined;
        if (eventName === 'pointerup' && short && this.active) {
          this.callbacks.onTap(event.clientX, event.clientY);
        }
      });
    }
  }

  private updateStick(event: PointerEvent): void {
    const bounds = this.stick.getBoundingClientRect();
    const centerX = bounds.left + bounds.width / 2;
    const centerY = bounds.top + bounds.height / 2;
    const rawX = event.clientX - centerX;
    const rawY = event.clientY - centerY;
    const radius = Math.max(1, (this.stick.clientWidth - this.knob.offsetWidth) / 2);
    const distance = Math.min(radius, Math.hypot(rawX, rawY));
    const angle = Math.atan2(rawY, rawX);
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;

    this.knob.style.transform = `translate(${x}px, ${y}px)`;
    // Small hands can rest on the pad and ease into a walk.
    const pressure = Math.max(0, (distance / radius - .13) / .87);
    this.input.setVirtualMove(Math.cos(angle) * pressure, -Math.sin(angle) * pressure);
  }

  private resetStick(): void {
    this.activeStickPointer = null;
    this.knob.style.transform = 'translate(0, 0)';
    this.input.setVirtualMove(0, 0);
  }

  private createHoldButton(
    label: TouchAction,
    keyCode: string,
    onActivate: () => void,
  ): HTMLButtonElement {
    const button = this.createButton(label);
    button.addEventListener('pointerdown', (event) => {
      if (!this.active) {
        return;
      }
      event.preventDefault();
      onActivate();
      button.setPointerCapture(event.pointerId);
      this.input.setVirtualKey(keyCode, true);
    });
    for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(eventName, () => {
        this.input.setVirtualKey(keyCode, false);
      });
    }
    return button;
  }

  private createActionButton(
    label: TouchAction,
    action: () => void,
    primary = false,
  ): HTMLButtonElement {
    const button = this.createButton(label);
    button.classList.toggle('is-primary', primary);
    button.addEventListener('click', (event) => {
      if (!this.active) {
        return;
      }
      event.preventDefault();
      action();
    });
    return button;
  }

  private createButton(label: TouchAction): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mobile-control-button';
    button.innerHTML = marks[label] + label;
    return button;
  }
}
