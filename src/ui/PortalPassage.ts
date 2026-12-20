import { MathUtils } from 'three';
import { crossingURL, gatePaintings, gatePaintingURL } from '../render/GatePainting';
import type { GameSceneId } from '../render/regions/types';
import { GateCrossing } from '../world/GateCrossing';
import './portalPassage.css';

type Point = { x: number; y: number };
type Context = CanvasRenderingContext2D;
const { lerp, smoothstep } = MathUtils;
const tau = Math.PI * 2;

function glimmer(c: Context, x: number, y: number, size: number) {
  c.beginPath();
  c.moveTo(x, y - size);
  c.quadraticCurveTo(x + size * .06, y - size * .04, x + size * .78, y);
  c.quadraticCurveTo(x + size * .06, y + size * .04, x, y + size);
  c.quadraticCurveTo(x - size * .06, y + size * .04, x - size * .78, y);
  c.quadraticCurveTo(x - size * .06, y - size * .04, x, y - size);
  c.fill();
}

function pollen(c: Context, x: number, y: number, radius: number, tint: string) {
  const light = c.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, '#ffffdb');
  light.addColorStop(.12, '#fff5a9ce');
  light.addColorStop(.34, tint + '65');
  light.addColorStop(1, tint + '00');
  c.fillStyle = light;
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** A flower-shaped iris. The inner and outer gold threads wind at different
 * speeds. The whole contour rounds off again as it reaches the corners. */
function iris(x: number, y: number, radius: number, swell: number, spin: number) {
  const path = new Path2D();
  for (let i = 0; i <= 216; i++) {
    const angle = tau * i / 216;
    const petal = Math.cos(8 * (angle - spin));
    const r = radius * (1 + swell * (petal - .16 * Math.cos(16 * (angle - spin))));
    path.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
  }
  path.closePath();
  return path;
}

/** This canvas is independent of both WebGL scenes. It remains painted while
 * the old garden is released and the first frame of the next one compiles. */
export class PortalPassage {
  private readonly veil = document.createElement('dialog');
  private readonly canvas = document.createElement('canvas');
  private readonly sign = document.createElement('div');
  private readonly painting = new Image();
  private fallback = false;
  private readonly clock: GateCrossing;
  private readonly art;
  private readonly brush = this.canvas.getContext('2d');
  private landing?: Point;
  private covered = false;

  constructor(
    private readonly root: HTMLElement,
    readonly destination: GameSceneId,
    name: string,
    private readonly gate: Point,
    private readonly cape: Point | undefined,
    still: boolean,
    private readonly healing: number,
  ) {
    this.clock = new GateCrossing(still);
    this.art = gatePaintings[destination];
    if (!still && this.brush) {
      this.painting.onload = () => {
        // On a cold visit the image can arrive while the portal is waiting
        // for the horizon. Repaint the closed iris before the first reveal.
        if (this.covered) this.draw(1, false);
      };
      this.painting.onerror = () => {
        this.painting.onerror = null;
        this.fallback = true;
        this.painting.src = gatePaintingURL(destination);
      };
      // Match the door's TextureLoader so a warm image can be reused.
      this.painting.crossOrigin = 'anonymous';
      this.painting.fetchPriority = 'high';
      this.painting.src = crossingURL(destination, healing, window.innerWidth < window.innerHeight);
    }
    this.veil.className = 'portal-passage';
    this.veil.setAttribute('aria-label', name);
    this.veil.addEventListener('cancel', event => event.preventDefault());
    this.canvas.setAttribute('aria-hidden', 'true');
    this.sign.className = 'passage-name';
    this.sign.textContent = name;
    this.veil.append(this.canvas, this.sign);
    if (!still) {
      this.veil.classList.add('in-motion');
      // Keep a few seeds in flight even when WebGL is busy compiling shaders.
      for (let i = 0; i < 13; i++) {
        const seed = document.createElement('i');
        seed.style.left = (i * 38.196 % 98) + '%';
        seed.style.top = (11 + i * 25.18 % 80) + '%';
        seed.style.animationDelay = (-i * .41) + 's';
        this.veil.append(seed);
      }
    }
    root.append(this.veil);
    root.classList.add('scene-transitioning');
    this.veil.showModal();
  }

  catchSpark(at: Point) { this.landing = at; }

  advance(now: number, ready: boolean) {
    const painted = this.clock.still || !this.brush || this.painting.complete;
    const frame = this.clock.advance(now, ready && painted);
    if ('progress' in frame) {
      this.covered = frame.phase === 'enter' && frame.progress === 1;
      this.draw(frame.progress, frame.phase === 'leave');
      this.veil.classList.toggle('through', frame.phase === 'enter' ? frame.progress > .31 : frame.progress < .56);
    }
    return frame.phase;
  }

  private draw(t: number, leaving: boolean) {
    const c = this.brush;
    const fade = leaving ? 1 - t : t;
    if (!c || this.clock.still) {
      this.veil.style.background = 'radial-gradient(ellipse,#495f60,#172e38)';
      this.veil.style.opacity = String(smoothstep(fade, 0, 1));
      this.sign.style.opacity = '1';
      return;
    }
    const w = window.innerWidth, h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio, 2.5, Math.sqrt(3600000 / (w*h)));
    if (this.canvas.width !== Math.round(w*dpr) || this.canvas.height !== Math.round(h*dpr)) {
      this.canvas.width = Math.round(w*dpr);
      this.canvas.height = Math.round(h*dpr);
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.clearRect(0, 0, w, h);
    const clock = t + Number(leaving);
    const travel = smoothstep(clock, .18, .95);
    const x = w * lerp(this.gate.x, .5, travel);
    const y = h * lerp(this.gate.y, .49, travel);
    const unit = Math.min(w, h);
    const far = Math.hypot(Math.max(x, w-x), Math.max(y, h-y));
    const growth = smoothstep(t, leaving ? .12 : .20, leaving ? .98 : .97);
    const radius = growth * (far + unit * .12);
    const spin = clock * .36;
    const swell = Math.sin(growth * Math.PI) * .103;
    const edge = iris(x,y,radius,swell,spin);
    const { tint, petal } = this.art;
    this.sign.style.opacity = String(smoothstep(clock, .57, .87) * (1 - smoothstep(clock, 1.12, 1.42)));
    c.save();
    if (!leaving) c.clip(edge);
    this.paintVista(c, w, h, x, y, clock);
    if (leaving && radius > 0) {
      c.globalCompositeOperation = 'destination-out';
      c.fillStyle = '#000';
      c.fill(edge);
    }
    c.restore();

    c.save();
    c.globalCompositeOperation = 'screen';
    if (growth > 0 && growth < 1) {
      const scale = Math.min(unit * .0018, 2);
      for (const [width, opacity, color] of [[65, .16, tint], [28, .21, tint], [9, .62, '#ffcc7a'], [2.6, .96, '#fff6d1']] as const) {
        c.lineWidth = width * scale;
        c.globalAlpha = opacity;
        c.strokeStyle = color;
        c.stroke(edge);
      }
      for (const dir of [-1, 1]) {
        c.globalAlpha = .83;
        c.lineWidth = scale;
        c.strokeStyle = '#ffe6a4';
        c.stroke(iris(x,y,radius*(1+dir*.049),swell*.74,spin+dir*.12));
      }
    }
    c.globalAlpha = 1;
    if (this.cape && clock <= .6) this.carrySpark(c, w, h, x, y, clock, this.cape);
    if (leaving && this.landing) this.returnSpark(c, w, h, x, y, t, this.landing);
    if (leaving && t < .32) {
      c.globalAlpha = Math.sin(Math.PI*t/.32);
      pollen(c, x, y, unit*.17, tint);
    }
    this.scatter(c, x, y, clock, far, unit, radius, tint, petal);
    c.restore();
  }

  private paintVista(c: Context, w: number, h: number, x: number, y: number, clock: number) {
    const { tint } = this.art;
    const { u, v, size } = this.fallback ? this.art : { u: 0, v: 0, size: 1 };
    const image = this.painting;
    c.fillStyle = '#24404d';
    c.fillRect(0, 0, w, h);
    if (image.complete && image.naturalWidth) {
      const sw = size * image.naturalWidth, sh = size * image.naturalHeight;
      const zoom = Math.max(w / sw, h / sh) * (1 + .04 * clock);
      c.drawImage(image, u * image.naturalWidth, v * image.naturalHeight, sw, sh,
        (w - sw*zoom)*.5, (h - sh*zoom)*.47, sw*zoom, sh*zoom);
    }
    // Lift the cold mist with each local repair. Dusk is painted into the festival sky.
    const home = this.destination === 'hub';
    c.fillStyle = '#576d8e';
    c.globalAlpha = (home ? .23 : .32) * (1 - this.healing);
    c.fillRect(0,0,w,h);
    c.globalAlpha = 1;
    const lens = c.createRadialGradient(x,y,0,x,y,Math.hypot(w,h)*.54);
    lens.addColorStop(0, tint + '12');
    lens.addColorStop(.47, '#11323c22');
    lens.addColorStop(1, '#0e263dfc');
    c.fillStyle = lens;
    c.fillRect(0,0,w,h);
    const shade = c.createLinearGradient(0,h*.44,0,h);
    shade.addColorStop(0,'#0e263d00');
    shade.addColorStop(.56,'#0b242ead');
    shade.addColorStop(1,'#122339e8');
    c.fillStyle = shade;
    c.fillRect(0,0,w,h);
  }

  private carrySpark(c: Context, w: number, h: number, x: number, y: number, t: number, cape: Point) {
    const scale = Math.min(w, h);
    for (let i = 20; i >= 0; i--) {
      const k = i / 20;
      const along = smoothstep(t - k*.147, 0, .26);
      const arc = Math.sin(Math.PI * along);
      const a = lerp(cape.x*w, x, along) + arc*scale*.058;
      const b = lerp(cape.y*h, y, along) - arc*scale*.111;
      c.globalAlpha = (1-k) * (1-smoothstep(t,.32,.53));
      pollen(c, a, b, scale*(i ? .022 : .057 + .17*smoothstep(t,.16,.34)), '#ffc55d');
      if (!i) {
        c.fillStyle = '#ffffdc';
        glimmer(c,a,b,scale*(.035+smoothstep(t,.16,.32)*.086));
      }
    }
  }

  private returnSpark(c: Context, w: number, h: number, x: number, y: number, t: number, cape: Point) {
    const unit = Math.min(w,h);
    const fade = smoothstep(t,.12,.28) * (1-smoothstep(t,.78,.98));
    for (let i=15; i>=0; i--) {
      const along = smoothstep(t-i*.012,.17,.73);
      const arc = Math.sin(Math.PI*along);
      const px = lerp(x,cape.x*w,along) - unit*arc*.108;
      const py = lerp(y,cape.y*h,along) - unit*arc*.053;
      c.globalAlpha = fade*(1-i/16);
      pollen(c,px,py,unit*(i ? .015 : .065),'#ffae50');
      if (!i) {
        c.fillStyle = '#fff6cb';
        glimmer(c,px,py,unit*(.032 + .033 * along**7));
      }
    }
  }

  private scatter(c: Context, x: number, y: number, time: number, far: number, unit: number, radius: number,
    tint: string, petal: string) {
    const visible = smoothstep(time,.06,.35) * (1-smoothstep(time,1.64,2));
    for (let i = 0; i < 118; i++) {
      const seed = (i*.618034)%1, phase = (i*.15486 + time*(.24+seed*.19))%1;
      const a = i*2.395 + 1.21*phase;
      const near = i%3 === 1;
      const r = near ? radius*(.8+seed*.32) : far * (.036+phase*phase);
      if (r < 3) continue;
      const px = x + Math.cos(a)*r, py = y + Math.sin(a)*r;
      const size = unit*(.002 + .011*phase*phase);
      const strength = visible * Math.sin(phase*Math.PI);
      c.globalAlpha = strength;
      if (i%6 === 0) {
        c.save();
        c.globalCompositeOperation = 'source-over';
        c.translate(px,py);
        c.rotate(a + 5*phase);
        c.scale(size*(1+seed)*1.7, size*(.28+Math.abs(Math.sin(a*3+time*4))));
        c.beginPath();
        c.moveTo(-1,0);
        c.bezierCurveTo(.25,-1.7,1.25,-.87,1,.09);
        c.bezierCurveTo(.78,.97,-.24,.92,-1,0);
        c.fillStyle = petal;
        c.fill();
        c.restore();
      } else {
        c.fillStyle = i % 2 ? '#fff4b1' : tint;
        if (i % 4 === 1) {
          glimmer(c,px,py,size*2.28);
          pollen(c,px,py,size*3.1,'#ffb839');
        } else {
          c.beginPath();
          c.ellipse(px,py, size*(.68+phase), size*.42,a,0,tau);
          c.fill();
        }
      }
    }
  }

  dispose() {
    this.painting.onload = this.painting.onerror = null;
    this.veil.close();
    this.veil.remove();
    this.root.classList.remove('scene-transitioning');
  }
}
