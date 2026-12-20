export interface SouvenirCardData {
  playerName: string;
  accentColor: string;
  achievement: string;
  phrase: string;
  worldsRestored: number;
  totalWorlds: number;
  actionsCompleted: number;
  totalActions: number;
  charmsCollected: number;
  totalCharms: number;
  guidesHeard: number;
  totalGuides: number;
  creatureCare: number;
  totalCreatureCare: number;
  completedAt: Date;
}

type Ink = CanvasRenderingContext2D;

const width = 1600;
const height = 1000;
const display = '"Cormorant Garamond", Georgia, serif';
const sans = '"Nunito Sans", system-ui, sans-serif';
const green = '#243e34';
const mutedInk = '#506553';
const ochre = '#856534';
const gilt = '#d6b878';
let painting: HTMLImageElement | undefined;
let prepared: Promise<void> | undefined;

/** Prepare the artwork ahead of the click so the PNG download retains its user gesture on iOS. */
export function prepareSouvenirCard(): Promise<void> {
  if (!prepared) {
    const image = new Image();
    image.src = '/ui/heart-grove.webp';
    prepared = Promise.allSettled([
      image.decode().then(() => { painting = image; }),
      document.fonts.load('600 80px "Cormorant Garamond"'),
      document.fonts.load('600 24px "Nunito Sans"'),
    ]).then(([artwork]) => {
      if (artwork.status === 'rejected') prepared = undefined;
    });
  }
  return prepared;
}

export function createSouvenirCard(data: SouvenirCardData): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to draw the keepsake.');
  const complete = data.totalActions > 0 && data.actionsCompleted >= data.totalActions;
  drawPaper(ctx);
  drawFrontispiece(ctx);
  drawDedication(ctx, data, complete);
  return canvas;
}

export function downloadSouvenirCard(data: SouvenirCardData): boolean {
  try {
    const canvas = createSouvenirCard(data);
    const base64 = canvas.toDataURL('image/png').split(',')[1];
    if (!base64) throw new Error('Unable to encode the keepsake.');
    const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `heart-grove-${data.playerName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'gardener'}-souvenir.png`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    return true;
  } catch (error) {
    console.warn('Keepsake export failed.', error);
    return false;
  }
}

function drawPaper(ctx: Ink): void {
  const paper = ctx.createLinearGradient(630, 0, width, height);
  paper.addColorStop(0, '#fff6df');
  paper.addColorStop(0.58, '#fcf4de');
  paper.addColorStop(1, '#eee0bd');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  // A fixed scattering of fine paper fibres keeps reprints consistent.
  let seed = 173;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  ctx.fillStyle = 'rgba(106, 80, 39, .075)';
  for (let i = 0; i < 4500; i++) ctx.fillRect(630 + random() * 970, random() * height, 0.7 + random() * 2, 0.8);
  ctx.strokeStyle = '#c5ad77';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(650, 23, 927, 954);
}

function arch(ctx: Ink, x: number, y: number, w: number, h: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + w / 2);
  ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, Math.PI * 2);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}

/** Line engraving used when a browser exports before the painting has decoded. */
function drawEngraving(ctx: Ink): void {
  const sky = ctx.createLinearGradient(0, 155, 0, 765);
  sky.addColorStop(0, '#e2b991');
  sky.addColorStop(0.47, '#edcd97');
  sky.addColorStop(1, '#779184');
  ctx.fillStyle = sky;
  ctx.fillRect(48, 140, 540, 630);
  ctx.fillStyle = '#f9dead';
  ctx.beginPath();
  ctx.arc(373, 343, 49, 0, Math.PI * 2);
  ctx.fill();
  for (const [tint, y, amplitude] of [['#929d88', 510, 49], ['#648475', 555, 37], ['#36584b', 634, 31], ['#284b3d', 691, 21]] as const) {
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(40, 772);
    for (let x = 40; x <= 590; x += 8) ctx.lineTo(x, y + amplitude * Math.sin(x / 87 + y) + 15 * Math.cos(x / 47));
    ctx.lineTo(590, 772);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#a49572';
  ctx.lineWidth = 33;
  ctx.beginPath();
  ctx.moveTo(206, 651);
  ctx.lineTo(206, 514);
  ctx.arc(317, 514, 111, Math.PI, 2 * Math.PI);
  ctx.lineTo(428, 630);
  ctx.stroke();
  ctx.strokeStyle = '#d4bc8e';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function flower(ctx: Ink, x: number, y: number, radius: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, radius / 18);
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.16);
    ctx.bezierCurveTo(-radius * 0.51, -radius * 0.62, -radius * 0.22, -radius * 1.05, 0, -radius);
    ctx.bezierCurveTo(radius * 0.26, -radius * 0.96, radius * 0.44, -radius * 0.56, 0, -radius * 0.16);
    ctx.stroke();
    ctx.rotate(2 * Math.PI / 5);
  }
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.14, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

function sprig(ctx: Ink, x: number, y: number, flip: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip, 1);
  ctx.strokeStyle = '#c5ac70';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-30, -36, -63, -77, -67, -121);
  ctx.stroke();
  for (const [lx, ly, angle] of [[-15,-18,-1.3],[-29,-37,0.2],[-42,-56,-1.22],[-54,-79,0.12],[-61,-96,-0.95]]) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-12, -15, 0, -33);
    ctx.quadraticCurveTo(11, -14, 0, 0);
    ctx.fillStyle = '#264a3d';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  flower(ctx, -67, -129, 12, '#f5deac');
  ctx.restore();
}

function drawFrontispiece(ctx: Ink): void {
  const cloth = ctx.createLinearGradient(0, 0, 630, height);
  cloth.addColorStop(0, '#142e29');
  cloth.addColorStop(0.5, '#244536');
  cloth.addColorStop(1, '#142e2a');
  ctx.fillStyle = cloth;
  ctx.fillRect(0, 0, 630, height);
  ctx.strokeStyle = '#7e835c';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(23, 23, 584, 954);
  ctx.fillStyle = gilt;
  ctx.fillRect(625, 0, 5, height);
  flower(ctx, 179, 91, 21, gilt);
  text(ctx, 'Heart Grove', 221, 108, 55, '#fbefcc', display);

  arch(ctx, 60, 156, 510, 596);
  ctx.save();
  ctx.clip();
  if (painting?.naturalWidth) {
    const sourceWidth = painting.naturalHeight * 510 / 596;
    const cropX = (painting.naturalWidth - sourceWidth) * 0.87;
    ctx.drawImage(painting, cropX, 0, sourceWidth, painting.naturalHeight, 60, 156, 510, 596);
  } else {
    drawEngraving(ctx);
  }
  ctx.restore();
  ctx.strokeStyle = gilt;
  ctx.lineWidth = 2;
  arch(ctx, 59, 155, 512, 598);
  ctx.stroke();
  ctx.strokeStyle = '#889370';
  ctx.lineWidth = 1;
  arch(ctx, 49, 145, 532, 619);
  ctx.stroke();
  sprig(ctx, 170, 808, 1);
  sprig(ctx, 460, 808, -1);
  ctx.textAlign = 'center';
  text(ctx, 'The Living Valley', 315, 868, 67, '#fff4d9', display);
  ctx.strokeStyle = '#b39c68';
  ctx.beginPath();
  ctx.moveTo(222, 911); ctx.lineTo(291, 911);
  ctx.moveTo(339, 911); ctx.lineTo(408, 911);
  ctx.stroke();
  flower(ctx, 315, 911, 14, gilt);
  ctx.textAlign = 'left';
}

function text(ctx: Ink, value: string, x: number, y: number, size: number, color: string, family = sans): void {
  ctx.fillStyle = color;
  ctx.font = `600 ${size}px ${family}`;
  ctx.fillText(value, x, y);
}

function fit(ctx: Ink, value: string, y: number, size: number, maxWidth: number, color: string): void {
  ctx.font = `600 ${size}px ${display}`;
  const fitted = Math.min(size, size * maxWidth / Math.max(1, ctx.measureText(value).width));
  text(ctx, value, 717, y, fitted, color, display);
}

function smallCaps(ctx: Ink, value: string, x: number, y: number, color: string): void {
  ctx.save();
  ctx.font = `600 20px ${sans}`;
  ctx.fillStyle = color;
  // Drawing separated letters also works in browsers without Canvas letterSpacing.
  for (const letter of value.toUpperCase()) {
    ctx.fillText(letter, x, y);
    x += ctx.measureText(letter).width + 3;
  }
  ctx.restore();
}

function drawInscription(ctx: Ink, phrase: string): void {
  let size = 39;
  let lines: string[] = [];
  do {
    ctx.font = `600 ${size}px ${display}`;
    lines = [''];
    for (const word of phrase.trim().split(/\s+/)) {
      const last = lines.length - 1;
      const candidate = lines[last] ? `${lines[last]} ${word}` : word;
      if (lines[last] && ctx.measureText(candidate).width > 720) lines.push(word);
      else lines[last] = candidate;
    }
    if (lines.length <= 3) break;
    size -= 2;
  } while (size > 23);
  ctx.fillStyle = mutedInk;
  for (const [i, line] of lines.slice(0, 3).entries()) {
    ctx.fillText(line, 721, 492 + i * (size + 3), 760);
  }
}

function drawSeal(ctx: Ink, accent: string): void {
  ctx.save();
  ctx.translate(758, 659);
  // Coloured sealing wax carries the gardener's chosen glow. The inked flower stays legible on pale wax.
  ctx.fillStyle = '#6d6848';
  ctx.beginPath();
  ctx.arc(1, 3, 40, 0, Math.PI * 2); ctx.fill();
  const wax = /^#[a-f\d]{6}$/i.test(accent) ? accent : '#e5c684';
  const [r, g, b] = [1, 3, 5].map(index => parseInt(wax.slice(index, index + 2), 16));
  const stamp = 0.2126 * r + 0.7152 * g + 0.0722 * b < 100 ? '#f3dfaf' : '#304239';
  ctx.fillStyle = wax;
  ctx.beginPath();
  for (let i = 0; i < 80; i++) {
    const a = i * Math.PI / 40;
    const r = 40 + 1.6 * Math.sin(5 * a) + 1.1 * Math.cos(9 * a);
    const x = r * Math.cos(a), y = r * Math.sin(a);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255, 242, 200, .28)';
  ctx.fill();
  ctx.strokeStyle = stamp; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, 32, 0, 2 * Math.PI); ctx.stroke();
  flower(ctx, 0, 0, 23, stamp);
  ctx.restore();
}

function drawDedication(ctx: Ink, data: SouvenirCardData, complete: boolean): void {
  smallCaps(ctx, complete ? 'Night Bloom Festival' : 'A garden keepsake', 721, 116, ochre);
  ctx.strokeStyle = '#baa674';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(721, 144); ctx.lineTo(1506, 144); ctx.stroke();
  text(ctx, 'For', 721, 245, 41, mutedInk, display);
  fit(ctx, data.playerName.trim() || 'Gardener', 345, 112, 788, green);
  fit(ctx, complete ? data.achievement : 'Traveler of Heart Grove', 411, 50, 788, green);
  drawInscription(ctx, complete ? data.phrase || 'The grove remembers every careful step.' : 'May the lanterns light your way back.');
  drawSeal(ctx, data.accentColor);
  text(ctx, complete ? 'Sable' : 'Heart Grove', 818, 658, 45, green, display);
  text(ctx, complete ? 'Portal Warden' : 'The lantern path', 820, 683, 21, mutedInk);
  ctx.beginPath(); ctx.moveTo(721, 739); ctx.lineTo(1506, 739); ctx.stroke();
  const record = [
    ['Gardens', data.worldsRestored, data.totalWorlds], ['Restorations', data.actionsCompleted, data.totalActions],
    ['Bloom Charms', data.charmsCollected, data.totalCharms], ['Guides met', data.guidesHeard, data.totalGuides],
    ['Creature care', data.creatureCare, data.totalCreatureCare],
  ] as const;
  for (const [i, [label, amount, total]] of record.entries()) {
    const x = 721 + 159 * i;
    text(ctx, String(amount), x, 811, 54, green, display);
    const advance = ctx.measureText(String(amount)).width;
    text(ctx, ` / ${total}`, x + advance + 1, 808, 28, mutedInk, display);
    text(ctx, label, x + 1, 846, 21, mutedInk);
  }
  const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(data.completedAt);
  text(ctx, `Pressed on ${date}`, 721, 932, 22, ochre);
}
