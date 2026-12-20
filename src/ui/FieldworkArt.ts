import { blossom } from './GardenMarks';
import { inlay, mothMark } from './EchoInlays';

// Give pitch a silhouette as well as a colour. A child can copy the whole
// tune by matching flowers, even with sound off and before they can read.
export function noteFlower(pitch: number): string {
  const petals = [5, 10, 6][pitch];
  const shape = [
    'M32 35C1 15 24 -6 32 9C40 -6 63 15 32 35Z',
    'M32 35Q18 15 32 2Q46 15 32 35Z',
    'M32 33C11 21 30 10 32 1C34 10 53 21 32 33Z',
  ][pitch];
  const petal = (index: number) => `<g transform="rotate(${360 * index / petals} 32 32)">
    <path d="${shape}" stroke="var(--petal-edge)" stroke-width="1.6"/>
    <path d="M32 30L30 17L34 17Z" fill="#fff" opacity=".42"/></g>`;
  return `<svg class="note-flower" viewBox="0 0 64 64" aria-hidden="true" fill="var(--petal)">
    ${Array.from({length: petals}, (_, i) => petal(i)).join('')}
    <circle cx="32" cy="32" r="11" fill="#624830" stroke="#ffffc7" stroke-width="2.5"/>
    <text fill="#fff9db" font-size="17" font-weight="900" text-anchor="middle" x="32" y="38">${pitch + 1}</text></svg>`;
}

const picture = (art: string) =>
  `<svg viewBox="0 0 64 64" aria-hidden="true" stroke="#fff0c2" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" fill="none">${art}</svg>`;

const drawings: Record<string, string> = {
  Spring: `<path fill="#61dbee" d="M32 6C25 20 12 28 15 41C19 63 52 60 49 37C47 25 38 20 32 6Z"/>
    <path d="M22 37Q25 26 32 22M23 43Q24 47 28 48" stroke-width="4"/>`,
  Basin: `<path d="M5 33C9 60 55 60 59 33" fill="#82ae92"/><ellipse cx="32" cy="33" rx="27" ry="8" fill="#45bdd2"/>
    <path fill="#f593a0" d="M32 35Q17 37 13 19L23 22Q22 15 32 6Q42 15 41 22L51 19Q47 37 32 35Z"/><path d="M23 22L32 34L41 22"/>`,
  Root: `<path fill="#c68f55" d="M32 37Q6 33 17 12C37 1 51 23 32 37Z"/><path d="M32 37C34 45 22 48 26 58M32 43L46 50L50 56M29 47L18 46L12 51M24 17L28 22"/>`,
  Shoot: `<path d="M31 55Q32 39 42 22M32 48L21 32M17 55H48"/><path fill="#91db84" d="M34 42C24 19 41 11 58 10C61 26 55 38 34 42ZM30 47Q4 48 5 23Q30 18 30 47Z"/>`,
  Spore: `<path d="M18 57Q26 33 44 22M28 37L17 25M26 41L43 43"/><g fill="#adf7a1"><circle cx="45" cy="18" r="10"/><circle cx="15" cy="19" r="6"/><circle cx="47" cy="43" r="6"/></g>`,
  Lantern: `<path fill="#f2d8a1" d="M26 31Q14 60 32 58Q50 60 38 31Z"/><path fill="#84dcb5" d="M5 33C6 6 55 -7 59 33Q51 40 5 33Z"/><path d="M32 13V29M25 21H39M18 26V25M47 22V21" stroke-width="3"/>`,
  Wind: `<path d="M6 30H47C64 30 56 9 44 18M12 23H26C40 23 36 4 24 12M10 37H36C52 37 46 58 34 51" stroke-width="5"/>`,
  Mill: `<path d="M26 26L18 57H46L38 26Z" fill="#a56648"/>
   ${[0, 90, 180, 270].map(a => `<path transform="rotate(${a+30} 32 28)" d="M32 28V4H41V21H32" fill="#ffcf81"/>`).join('')}
   <circle cx="32" cy="28" r="5" fill="#b8673a"/>`,
};

export function portSign(name: string): string {
  return drawings[name] ? picture(drawings[name]) : blossom;
}

// Keep the same pictures on the walk, in the field guide and at the ends
// of channels. They need different silhouettes even on a small screen.
export const taskPictures: Record<string, string | undefined> = {
  repair_irrigation: portSign('Spring'),
  plant_lotus_seeds: portSign('Basin'),
  free_pollinators: picture(`<g transform="rotate(-18 32 32)">
    <path fill="#90e8ed" d="M28 33C-3 18 23 -5 32 26C42 -2 62 20 36 32Z"/>
    <path fill="#ffbd48" d="M5 38L11 35C17 20 47 21 47 38S17 55 11 41Z"/>
    <path d="M22 27Q15 38 21 49M33 26Q26 38 32 50" stroke="#6b3933" stroke-width="5"/>
    <path d="M45 30Q44 22 49 21M49 31Q52 25 57 27"/>
    <circle fill="#714238" cx="46" cy="39" r="10"/><circle fill="#fffbea" stroke="none" cx="50" cy="37" r="2.5"/>
    </g>`),
  clear_ash_beds: portSign('Shoot'),
  ring_wind_chimes: inlay('bell'),
  guide_foxes_home: picture(`<path fill="#eb8236" d="M10 28Q6 17 9 7Q22 12 25 20Q32 18 39 20Q45 11 55 7Q58 13 54 28L59 40Q45 43 32 56Q19 43 5 40Z"/>
    <path fill="#84413a" stroke="none" d="M14 25L12 13L21 22ZM50 25L52 13L43 22Z"/>
    <path fill="#fff2cf" d="M8 39Q23 35 32 48Q41 35 56 39Q43 44 32 56Q21 44 8 39Z"/>
    <g fill="#3d292d" stroke="none"><ellipse cx="21" cy="33" rx="2.8" ry="3.7"/><ellipse cx="43" cy="33" rx="2.8" ry="3.7"/>
    <path d="M27 46Q32 43 37 46Q37 51 32 52Q27 51 27 46Z"/></g>`),
  awaken_fungi_lanterns: portSign('Lantern'),
  free_forest_spirit: mothMark,
  listen_to_whisper_tree: picture(`<path fill="#64c99a" d="M30 37C20 46 1 38 8 24Q9 15 20 16C21 2 44 2 45 16C65 16 59 49 36 37Z"/>
    <path fill="#b66f53" d="M20 55Q31 49 28 39L17 26L30 34L32 18L35 35L48 26L36 40Q34 49 45 55Z"/>
    <path d="M18 27V23M46 27V23M29 16H35" stroke="#ffe085" stroke-width="4"/>`),
  restart_windmill: portSign('Mill'),
  mend_rope_route: picture(`<path d="M9 17Q32 39 55 17M10 35Q32 54 54 35M22 26V42M42 26V42"/>
    <path fill="#d88b53" d="M7 13H14V45H7ZM50 13H57V45H50Z"/><path d="M8 30Q32 49 56 30" stroke="#ffbc70" stroke-width="5"/>
    <path d="M20 50Q26 54 32 50T44 50" stroke="#87e5fc" stroke-width="4"/>`),
  guide_birds_skyward: picture(`<path fill="#ffc458" d="M51 24L61 29L49 32Z"/>
    <path fill="#7fd4bc" d="M32 32C32 10 55 12 54 30C51 48 37 51 20 45L6 51L12 39L7 33Z"/>
    <path fill="#54a4be" d="M38 35Q22 43 9 14Q37 11 38 35Z"/><path d="M19 20L29 29"/>
    <circle fill="#34283a" stroke="none" cx="46" cy="25" r="3"/>`),
};

export function waterway([start, end]: number[]): string {
  const ports = ['50 0', '100 50', '50 100', '0 50'];
  const d = `M${ports[start]} Q50 50 ${ports[end]}`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true" fill="none">
    <path d="${d}" stroke="#e4eec0" stroke-opacity=".48" stroke-width="28"/>
    <path d="${d}" stroke="#142f33" stroke-width="24"/>
    <path d="${d}" class="channel-water" stroke-width="16"/>
    <path d="${d}" class="channel-foam" stroke-width="4" stroke-dasharray="6 24" stroke-linecap="round"/></svg>`;
}
