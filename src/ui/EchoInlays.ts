import type { Echo } from '../world/MothSong';

// Enamel miniatures of the five keepsakes. The same outlines remain legible in shadow.
const inlays: Record<Echo['symbol'], string> = {
  ribbon: `<g fill="#de7761"><path d="M29 26Q31 46 15 55L16 47 8 48Q22 40 24 25M35 24Q48 32 48 51L41 46 36 54Q41 39 30 28"/>
    <path d="M30 23C17 5 7 6 6 20S17 35 30 27M34 23C47 5 57 6 58 20S47 35 34 27"/>
    <path fill="#913f45" d="M28 25Q7 16 9 25T28 25M36 25Q57 16 55 25T36 25"/>
    <rect x="26" y="18" width="12" height="14" rx="4"/></g>`,
  key: `<g transform="rotate(38 32 32)" fill="#e7ad51"><path d="M29 28V59H35V55H43V51H39V48H45V43H35V28Z"/>
    <path fill-rule="evenodd" d="M25 11C25 1 39 1 39 11C49 11 49 25 39 25C39 35 25 35 25 25C15 25 15 11 25 11ZM29 15C29 9 35 9 35 15C41 15 41 21 35 21C35 27 29 27 29 21C23 21 23 15 29 15Z"/>
    <path d="M26 33H38M27 37H37"/></g>`,
  bell: `<g transform="rotate(12 32 32)"><circle cx="32" cy="11" r="6"/><circle fill="#c97f48" cx="32" cy="50" r="7"/>
    <path fill="#dc9557" d="M10 47C23 33 10 17 32 14C54 17 41 33 54 47Z"/>
    <path fill="#774136" d="M26 27L30 30H34L38 27L37 36L32 40L27 36Z"/>
    <rect x="9" y="45" width="46" height="5" rx="2" fill="#f1bf66"/><path d="M24 20H40"/></g>`,
  vial: `<path fill="#966540" d="M25 6H39L38 17H26Z"/><path fill="#385b53" d="M25 14V25A18 18 0 1 0 39 25V14Z"/>
    <path fill="#66bba2" d="M18 40Q25 34 32 39T46 38A14 14 0 0 1 18 40Z"/>
    <path d="M23 14H41V18H23ZM29 23V28L24 32M31 48H33M37 43H39M27 42H28"/>`,
  pennant: `<path d="M15 7L22 58" stroke-width="4"/><circle cx="15" cy="7" r="3" fill="#ffdb91"/>
    <path fill="#6a93cb" d="M16 13C32 1 40 22 58 10L49 25 60 33C40 46 38 23 19 37Z"/>
    <path d="M20 32C34 20 47 40 56 32M29 18L35 22 30 26Z"/>`,
};

export function inlay(symbol: Echo['symbol']): string {
  return `<svg viewBox="0 0 64 64" fill="none" stroke="#ffdca1" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${inlays[symbol]}</svg>`;
}

const wing = `<path fill="#a2d5b4" d="M38 21C27 9 15 5 2 10C6 21 14 25 25 25C10 35 30 36 20 48C35 42 35 28 38 21Z"/>
  <path d="M7 11Q20 10 38 21L24 25M37 20Q39 10 31 5"/><circle cx="22" cy="18" r="3.5" fill="#415959"/><circle cx="28" cy="31" r="2.5" fill="#415959"/>`;
export const mothMark = `<svg viewBox="0 0 80 52" stroke="#fae0a0" fill="none" stroke-width="1.6" aria-hidden="true">${wing}<g transform="translate(80 0) scale(-1 1)">${wing}</g><ellipse cx="40" cy="24" rx="2.5" ry="10" fill="#fae0a0"/></svg>`;
