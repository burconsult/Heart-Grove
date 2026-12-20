import type { StoryPage } from '../world/GroveStory';

/** Small shadow plays in Juniper's telling. Keep the faces, hat, reed and
 * trailing cape legible even when the whole stage is a thumb high. */
const juniper = `<path d="M-24 5Q-19-20-10-40L-13-57Q-6-68 4-60L11-36L24 5Z" fill="#aa5849"/>
  <path d="M-14 4Q-6-20-7-40L4-50Q7-24 19 5" fill="#f2c792"/>
  <path d="M-12-49Q-1-33 16-42L21-50" stroke="#f8ddb0" stroke-width="9" stroke-linecap="round" fill="none"/>
  <path d="M-12-71C-12-48 10-50 10-61L14-63L10-69L9-76Z" fill="#efae83"/>
  <path d="M-16-65Q-18-48-5-56L2-74L-11-72C-23-79-24-61-16-65" fill="#a59686"/>
  <path d="M-32-74Q-23-80-14-80Q1-108 13-78Q23-77 29-71Q6-67-32-74" fill="#ecb96f"/>
  <path d="M-15-79L13-77L12-81L-12-84" fill="#935043"/>
  <path d="M-15-75Q-32-89-14-84Q-4-93-9-81Q-3-73-15-75" fill="#fff1c2"/>
  <circle cx="6" cy="-67" r="1.5" fill="#322838"/>`;
const ferrin = `<path d="M-16 5L-14-44H9L18 5H6L0-22L-5 5" fill="#284655"/>
  <path d="M-15-33L-13-56Q-2-71 9-56L13-33" fill="#ffdbac"/>
  <path d="M-15-29L-7-64L-3-62L-2-52H8L14-31" fill="#49988b"/>
  <path d="M-6-53Q0-32 18-49" fill="none" stroke="#ebbc85" stroke-width="9" stroke-linecap="round"/>
  <path d="M-12-81Q-11-55 6-58L11-61L11-67L15-69L11-73L11-83" fill="#c17d57"/>
  <path d="M-10-65Q-22-71-15-81Q-19-91-8-90Q-2-98 5-91Q16-94 16-83Q9-75 5-80L-5-76L-6-68" fill="#ae592d" stroke="#f5ad58" stroke-width="1.4"/>
  <circle cx="6" cy="-73" r="1.6" fill="#312534"/>
  <path d="M22 6L25-82" stroke="#774b36" stroke-width="3.3"/>
  <path d="M24-68Q10-80 23-79Q23-103 30-82Q43-82 24-68" fill="#ccc6f0"/>`;
function gardener(accent: string) {
  return `<path d="M-16 6L-11-48H9L17 6H6L0-23L-6 6" fill="#553e3b"/>
    <path fill="#b36833" d="M-14-63L-30-25Q-8-15 12-22L16-61"/>
    <path fill="${accent}" d="M-4-76Q26-83 41-72T60-81Q62-56 41-64T-2-69"/>
    <path fill="#633b2b" stroke="#b9763c" stroke-width="1.8" d="M-12-60Q-25-71-15-81Q-19-103-4-93Q7-105 13-88Q27-90 17-78Q12-55 6-60"/>
    <path fill="#f1ae44" d="M-12-64Q5-69 16-60Q25-35 49-21Q27-13 16-16L-22-17Z"/>
    <path d="M-18-24Q16-19 39-24M-14-62Q1-53 18-59" fill="none" stroke="#ffe1a3" stroke-width="3"/>
    <path d="M1-44V-21Q-6-25-10-36Q-4-36 1-29Q8-38 16-36Q9-26 1-22" fill="none" stroke="#bc6a36" stroke-width="1.7"/>
    <g class="caught-spark"><circle cy="-44" r="49" fill="url(#story-fire)"/>
      <path fill="#fffadd" d="M0-62Q2-46 15-44Q3-42 0-26Q-2-41-15-44Q-2-46 0-62"/></g>`;
}

function lamp(x: number, y: number, scale = 1, className = '') {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M0 11V45M-13-9Q-4-9 0-19Q5-9 13-9M-11 10H11L6 14H-6Z" stroke="#80463a" stroke-width="3.5" fill="#c87946"/>
    <path d="M-9-8H9L7 9H-7Z" fill="#ffca51"/>
    <g class="${className}"><circle r="47" fill="url(#story-fire)"/>
    <path d="M0-12Q13 7 0 8Q-9 8 0-12" fill="#ffffbe"/></g></g>`;
}

function notes(mended: boolean) {
  return [0, 1, ...(mended ? [2, 3] : [])].map((i) => {
    const right = i > 1;
    return `<g transform="translate(${[167,204,310,346][i]} ${[63,42,40,60][i]}) rotate(${right?15:-12})">
      <g class="singing" style="--beat:${i*.29}s">
      <circle r="26" fill="url(#story-fire)" opacity=".58"/>
      <path fill="${right?'#a3fff7':'#fff8be'}" d="M2-13V1Q-9-1-7 6Q-3 12 5 5V-7Q15-4 10 1Q20-4 2-13"/></g></g>`;
  }).join('');
}

const mist = `<g class="cold-mist" fill="url(#story-haze)">
  <path d="M-15 91Q31 64 68 91C163 155 161 35 259 63C343 91 317 45 358 48C424 68 442 10 534 28V191H-15Z"/>
  <path d="M-15 82C22 98 82 119 115 108C190 79 236 120 305 74Q373 22 429 60T555 38V185H-15Z" opacity=".62"/>
  <g stroke="#d8fafa" stroke-width="2" fill="none" opacity=".64" stroke-linecap="round">
    <path d="M25 146C107 153 128 130 164 125C205 120 266 158 278 118C287 85 233 85 239 111Q245 126 255 115"/>
    <path d="M232 62C300 52 325 90 395 63S447 33 512 41M134 121Q170 95 228 108M319 114Q391 79 438 94T536 75"/>
  </g></g>`;

function foliage(seed: number, color: string) {
  return Array.from({length:43}, (_,i) => {
    const x = i * 13 + Math.cos(i*43+seed)*6;
    const y = 171+Math.sin(i*5.3+seed)*8;
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${Math.round(33*Math.sin(i*6.79+seed))})">
      <path d="M0 13Q-1-6-12-9Q-13 4 0 6Q4 0 12-1Q8 11 0 12" fill="${i%3?'#256464':'#73a689'}"/>
      ${i%3===1?`<path d="M0 0Q-15-7 -5-8Q1-17 3-8Q16-10 0 0" fill="${i%2?color:'#ffd688'}"/>`:''}</g>`;
  }).join('');
}

/** All interpolated values are internal coordinates or the profile's validated hex dye. */
export function storyWindow(line: StoryPage['line'], accent: string): string {
  if (line === 'farewell') return '';
  const cold = line === 'quiet' || line === 'watch';
  const solo = line === 'watch';
  const spark = line === 'spark';
  const home = !cold && !spark;
  const story = {
    quiet: 'A mist rolls between Juniper and Ferrin. Two notes hang in the air.',
    watch: 'Juniper cups a tiny flame. Four lamps shine on the far shore.',
    spark: 'A gold spark flies to the gardener’s cape and a path opens.',
    answer: 'Two little notes return from across the gate.',
    reunion: 'Ferrin and Juniper are together under the festival lanterns.',
    welcome: 'All three friends stand under the light of the gate.',
  }[line];
  const gate = `<path d="M200 137V84C200 1 320 1 320 84V137" stroke="#365563" stroke-width="24" fill="none"/>
    <path d="M200 137V84C200 1 320 1 320 84V137" stroke="#7f8885" stroke-dasharray="18 2" stroke-width="20" fill="none"/>
    <path d="M211 137V84C211 13 309 13 309 84V137" stroke="${cold?'#93bcbd':'#ffdd8e'}" stroke-width="4" fill="none"/>
    <path d="M243 13L260 3L277 13L260 37" fill="#da9350" stroke="#ffedbc" stroke-width="2"/>
    <path d="M260 9L265 18L260 27L255 18Z" fill="#fff2ad"/>`;
  return `<svg role="img" aria-label="${story}" viewBox="0 0 520 184" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="story-sky" x2="0" y2="1">
        <stop stop-color="${cold?'#253c66':home?'#4f4471':'#38637b'}"/>
        <stop offset=".62" stop-color="${cold?'#72a6b0':home?'#cd7e83':'#bde2bb'}"/>
        <stop offset="1" stop-color="#ffd387"/>
      </linearGradient>
      <linearGradient id="story-haze" x1="0" y1=".15" x2=".85" y2="0">
        <stop stop-color="#94a9ce" stop-opacity="0"/><stop offset=".44" stop-color="#83a8bc" stop-opacity=".83"/>
        <stop offset="1" stop-color="#395378" stop-opacity=".94"/>
      </linearGradient>
      <radialGradient id="story-fire"><stop stop-color="#fffdd3"/><stop offset=".32" stop-color="#ffe385" stop-opacity=".69"/><stop offset="1" stop-color="#ffaf52" stop-opacity="0"/></radialGradient>
    </defs>
    <path fill="url(#story-sky)" d="M0 0H520V184H0Z"/>
    <circle cx="260" cy="${solo?50:79}" r="68" fill="url(#story-fire)" opacity=".65"/>
    <circle cx="260" cy="${solo?50:79}" r="22" fill="#ffecc3"/>
    ${Array.from({length:41},(_,i)=>`<circle cx="${(i*97)%500+10}" cy="${(i*i*17)%88+6}" r="${i%3===1?1.65:.86}" fill="#fffbd0" opacity=".7"/>`).join('')}
    <path fill="#686383" opacity=".72" d="M0 98L70 61L164 105L215 62L246 82L283 67L336 95L435 50L520 73V141H0"/>
    <path fill="#39576a" d="M0 68Q73 70 134 108L215 89Q280 123 331 82L396 102L520 72V132H0Z"/>
    <path d="M0 112H520V184H0Z" fill="#61a2a0"/>
    <path d="M0 131H230L188 135H0M316 139H500L333 145M87 117H210L120 120" fill="#b4dbbd"/>
    ${solo ? '' : gate}
    <path fill="#294151" d="M0 138Q150 119 259 119Q389 119 520 134V184H383Q259 124 131 184H0Z"/>
    <path d="M0 138Q265 103 520 134" stroke="${cold?'#d3c58f':'#ffd979'}" fill="none" stroke-width="6"/>
    <g transform="translate(${solo?133:home?176:119} 144) scale(${solo?1.42:1.1})">${juniper}</g>
    ${solo ? '' :
      `<g transform="translate(${home?345:406} 144) scale(-1.08 1.08)">${ferrin}</g>`}
    ${cold?mist:''}
    ${solo ? [249,307,365,423].map((x,i)=>lamp(x,85+Math.sin(i*4)*9,.69)).join('') : ''}
    ${solo ? lamp(165,73,1.21,'flicker') : lamp(home?110:148,94)}
    ${spark || line === 'welcome' ? `<g transform="translate(257 153) scale(1.24)">${gardener(accent)}</g>` : ''}
    ${home?lamp(412,94):''}
    ${home||line==='quiet'?notes(home):''}
    <path d="M0 0H74Q31 22 36 47Q34 53 16 56Q28 114 69 154L0 166M520 0H444Q452 35 490 24Q468 60 501 77Q475 154 436 151L520 174" fill="#1e4148"/>
    <path d="M0 167Q48 131 155 160T346 158T520 150V184H0Z" fill="#143e43"/>
    ${foliage(1,cold?'#b2bbdd':'#ff9980')}
  </svg>`;
}
