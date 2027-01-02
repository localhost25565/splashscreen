// Hand-drawn SVG icon set (no emoji, no image files), soft duotone style to match the UI:
// rounded 1.8px lines in one color, with a pale tint of the same color as fill. Icons use
// `currentColor`: inside toolbar/tab/button contexts they take the label color (see styles.css);
// elsewhere each icon has a default tone from the palette.
// `icon(name)` returns inline SVG markup; `hydrateIcons()` fills every `<i data-icon="name">` placeholder.

/** pale tint fill */
const T = `fill="currentColor" fill-opacity=".2"`;
/** stronger tint fill */
const T2 = `fill="currentColor" fill-opacity=".45"`;
/** solid detail, no line */
const S = `fill="currentColor" stroke="none"`;

const TONE = {
  pink: "#ff6a9a",
  red: "#ff4d5e",
  orange: "#ff8a3d",
  amber: "#f0a000",
  green: "#2fc27a",
  teal: "#22b3c4",
  blue: "#3fa9ff",
  purple: "#9a74e0",
  brown: "#a8693c",
  slate: "#5d7a82",
};
type Tone = keyof typeof TONE;

/** cog outline: n teeth between inner radius r and outer radius R */
function cog(n: number, r: number, R: number) {
  const pts: string[] = [];
  const step = (Math.PI * 2) / n;
  const p = (rad: number, a: number) => `${(12 + rad * Math.cos(a)).toFixed(2)} ${(12 + rad * Math.sin(a)).toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const a = i * step;
    pts.push(p(r, a - step * 0.3), p(R, a - step * 0.18), p(R, a + step * 0.18), p(r, a + step * 0.3));
  }
  return `M${pts.join("L")}z`;
}

/** six-armed snowflake */
function snowflake() {
  let d = "";
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 2;
    const tip = `${(12 + 9 * Math.cos(a)).toFixed(2)} ${(12 + 9 * Math.sin(a)).toFixed(2)}`;
    const bx = 12 + 5.8 * Math.cos(a);
    const by = 12 + 5.8 * Math.sin(a);
    const br = (da: number) => `${(bx + 2.6 * Math.cos(a + da)).toFixed(2)} ${(by + 2.6 * Math.sin(a + da)).toFixed(2)}`;
    d += `M12 12L${tip}M${br(Math.PI * 0.78)}L${bx.toFixed(2)} ${by.toFixed(2)}L${br(-Math.PI * 0.78)}`;
  }
  return d;
}

const HAND =
  "M7 13V7.5a1.5 1.5 0 0 1 3 0V12V5.5a1.5 1.5 0 0 1 3 0V12V6.5a1.5 1.5 0 0 1 3 0V12.5V9a1.5 1.5 0 0 1 3 0v5.5c0 4-2.7 7-6.5 7-2.6 0-4.3-1.2-5.6-3.2L4.6 14.6a1.5 1.5 0 0 1 2.4-1.8z";
const HEART = "M12 20.2C5.6 16.1 3 12.6 3 9.3 3 6.6 5.1 4.6 7.7 4.6c1.8 0 3.3.9 4.3 2.3 1-1.4 2.5-2.3 4.3-2.3 2.6 0 4.7 2 4.7 4.7 0 3.3-2.6 6.8-9 10.9z";
const SPEAKER = `<path d="M3.5 9.5h3.4L11.5 5.6v12.8l-4.6-3.9H3.5z" ${T}/>`;
const FACE = `<circle cx="12" cy="12" r="9" ${T}/>`;
const EYES = `<circle cx="9" cy="10.2" r="1.15" ${S}/><circle cx="15" cy="10.2" r="1.15" ${S}/>`;

const ICONS: Record<string, [Tone, string]> = {
  eyeOff: ["slate", `<path d="M2.5 12c2.5-4.2 5.7-6.3 9.5-6.3s7 2.1 9.5 6.3c-2.5 4.2-5.7 6.3-9.5 6.3S5 16.2 2.5 12z" ${T}/><circle cx="12" cy="12" r="3.2"/><path d="M4 4l16 16"/>`],
  look: ["blue", `<path d="M2.5 12c2.5-4.2 5.7-6.3 9.5-6.3s7 2.1 9.5 6.3c-2.5 4.2-5.7 6.3-9.5 6.3S5 16.2 2.5 12z" ${T}/><circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="1.4" ${S}/>`],
  feed: ["orange", `<g transform="rotate(50 12 11)"><rect x="8" y="5" width="8" height="12" rx="2" ${T}/><path d="M8 8.2h8"/></g>
    <circle cx="19.2" cy="14.4" r="1.1" ${S}/><circle cx="21" cy="18.4" r=".95" ${S}/><circle cx="17.2" cy="19.6" r="1" ${S}/>`],
  clean: ["teal", `<rect x="3" y="10.2" width="14" height="8.8" rx="2.6" ${T}/><path d="M3 14h14"/>
    <circle cx="18.4" cy="6.4" r="2.4"/><circle cx="13" cy="4.6" r="1.5"/><circle cx="21" cy="11" r="1.2"/>`],
  move: ["slate", `<path d="${HAND}" ${T}/>`],
  vacuum: ["teal", `<path d="M4 9.5h7V20H4z" ${T}/><path d="M4 9.5 6 6.4h3l2 3.1"/><path d="M7.5 6.4c0-5 8-4.600 8 .6v9.200c0 3.200 4.500 3.200 4.500 0"/><path d="M6.600 16.800h.01M8.600 14.200h.01" stroke-width="2"/>`],
  net: ["teal", `<path d="M13.4 10.6 20.6 3.4"/><path d="M4.2 9.6c2.2-2.2 6.4-1.8 8.4.4s2.4 6 .2 8.2c-2.6 2.6-7 2.8-9 .8s-1.9-7.1.4-9.4z" ${T}/><path d="M4 13.2l7 6M7.6 9l5.8 6.2M12 9.8l-7.4 9"/>`],
  scissors: ["teal", `<circle cx="6.600" cy="17.800" r="2.900" ${T}/><circle cx="17.400" cy="17.800" r="2.900" ${T}/><path d="M8.300 15.400 15.800 3.200M15.700 15.400 8.200 3.200"/><path d="M12 9.400h.01" stroke-width="2.400"/>`],
  rotateCw: ["slate", `<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 3.5v4.6h-4.6"/>`],
  rotateCcw: ["slate", `<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 3.5v4.6h4.6"/>`],
  wave: ["slate", `<g transform="rotate(-14 12 13)"><path d="${HAND}" ${T}/></g><path d="M3.2 6.5a5 5 0 0 1 2.5-3.2M20.2 15.5a5 5 0 0 1-1.6 3.4"/>`],
  // a vivarium: a wide glass box under a lamp bar, with soil, a plant and a stone (the Tank button, My tanks, a pet's Home;
  // still named aquarium, for the same reason as fish below)
  // the tank's lid: a flat cover with its handle, resting on the rim of the glass
  lid: ["teal", `<path d="M10 5.6V4.4h4v1.2"/><rect x="2.5" y="5.6" width="19" height="3.8" rx="1.4" ${T2}/><path d="M4.4 9.4v8.8a2 2 0 0 0 2 2h11.2a2 2 0 0 0 2-2V9.4" ${T}/>`],
  aquarium: ["teal", `<path d="M7 3.6h10"/><rect x="2.5" y="6.5" width="19" height="14" rx="1.8" ${T}/><path d="M2.5 16.9h19v1.8a1.8 1.8 0 0 1-1.8 1.8H4.3a1.8 1.8 0 0 1-1.8-1.8z" stroke-width="1.4" ${T2}/>
    <path d="M9 16.5c-2.7-1.3-3.5-3.9-2.5-7.2 2.8 1.7 3.7 4.2 2.5 7.2z" ${S}/><path d="M9.4 16.5c-.4-3 .9-5 3.9-6 .6 3.2-.7 5.3-3.9 6z" ${S}/><path d="M14.5 16.6a2.2 2 0 0 1 4.4 0z" ${S}/>`],
  // a square with a solid top and dashed sides and bottom (Tank style: framed vs rimless glass)
  tankStyle: ["slate", `<path d="M14 21h1"/><path d="M21 14v1"/><path d="M21 19a2 2 0 0 1-2 2"/><path d="M21 9v1"/><path d="M3 14v1"/><path d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2"/><path d="M3 9v1"/><path d="M5 21a2 2 0 0 1-2-2"/><path d="M9 21h1"/>`],
  // two arrows trading places (switch to another tank)
  players: ["teal", `<circle cx="9" cy="8" r="3.4" ${T}/><path d="M2.8 19.5c.6-3.6 3-5.6 6.2-5.6s5.6 2 6.2 5.6z" ${T}/><circle cx="16.6" cy="8.6" r="2.6"/><path d="M17 13.9c2.4.3 4 2 4.4 4.9h-3.6"/>`],
  gift: ["pink", `<rect x="3.5" y="8.5" width="17" height="4" rx="1" ${T2}/><path d="M5 12.5v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" ${T}/><path d="M12 8.5v12"/><path d="M12 8.5C10.6 5 6.8 4.6 7 6.8c.2 1.6 2.8 1.7 5 1.7zM12 8.5c1.4-3.5 5.2-3.9 5-1.7-.2 1.6-2.8 1.7-5 1.7z"/>`],
  swap: ["slate", `<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>`],
  // a phone buzzing (the Haptics setting)
  vibrate: ["purple", `<rect x="8" y="5" width="8" height="14" rx="2" ${T}/><path d="m2 8 2 2-2 2 2 2-2 2"/><path d="m22 8-2 2 2 2-2 2 2 2"/>`],
  // an arcade joystick (Play mode controls setting)
  joystick: ["blue", `<path d="M21 17a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z" ${T}/><path d="M6 15v-2"/><path d="M12 15V9"/><circle cx="12" cy="6" r="3" ${T}/>`],
  // a screen on its foot (Settings → Display)
  screen: ["teal", `<rect x="2.5" y="4" width="19" height="12.5" rx="2.2" ${T}/><path d="M12 16.5v3.5M8 20h8"/>`],
  // a film camera (Settings → Camera speed)
  camera: ["teal", `<rect x="2.5" y="7" width="12.5" height="10.5" rx="2.4" ${T}/><path d="M15 11l5.2-2.9a.8.8 0 0 1 1.3.7v7a.8.8 0 0 1-1.3.7L15 13.6z" ${T2}/>`],
  // a dot let go of, still rolling (Settings → Glide)
  glide: ["blue", `<circle cx="16.5" cy="12" r="4.5" ${T}/><path d="M9.3 12H4.5M10.2 7.8H7M10.2 16.2H7"/>`],
  // a dashed circle trailing a solid one: motion, toned down (the Reduce motion setting)
  calm: ["teal", `<circle cx="9" cy="12" r="6.5" stroke-dasharray="2.6 2.4"/><circle cx="15" cy="12" r="6.5" ${T}/>`],
  // two beamed notes (the Music setting)
  music: ["purple", `<path d="M21 16V3a1 1 0 0 0-1.28-.96l-10 2.917a1 1 0 0 0-.72.96V19"/><path d="M21 6 9 9.5"/><circle cx="18" cy="16" r="3" ${T}/><circle cx="6" cy="19" r="3" ${T}/>`],
  // the soundscapes (Settings → Soundscape): a curling wave, a rain cloud, water round stones
  ocean: ["blue", `<path d="M2.5 17c3.2-.2 4.4-2.4 5.4-5 1.4-3.7 4-6.5 8-6.5 3 0 5.1 1.8 5.6 4.2-1.7-1.2-4-1.1-5.2.4-1.6 1.9-.6 4.9 1.7 6.1 1.1.6 2.3.8 3.5.8z" ${T}/><path d="M2.5 20.7c1.6-1 3.1-1 4.7 0s3.1 1 4.7 0 3.1-1 4.7 0 3.1 1 4.9 0"/>`],
  rain: ["blue", `<path d="M7.2 14a4 4 0 0 1-.5-7.96 5.6 5.6 0 0 1 10.7 1.12A3.45 3.45 0 0 1 17 14z" ${T}/><path d="M8.2 17.2l-1 3M12.6 17.2l-1 3M17 17.2l-1 3"/>`],
  stream: ["teal", `<path d="M3.4 10.2c.2-2.8 1.9-4.6 4.4-4.6s4.3 1.8 4.6 4.6z" ${T2}/><path d="M14.4 12.6c.2-1.9 1.4-3 3.1-3s3 1.1 3.2 3z" ${T2}/><path d="M2.6 14.6c2-1.4 3.8-1.4 5.8 0s3.8 1.4 5.8 0 3.8-1.4 5.8 0M4.6 19c1.8-1.3 3.4-1.3 5.2 0s3.4 1.3 5.2 0 3-1.3 4.6-.2"/>`],
  // a cloud with arrows going round (Settings → Updates)
  cloudSync: ["blue", `<path d="M20.996 15.251A4.5 4.5 0 0 0 17.495 8h-1.79a7 7 0 1 0-12.709 5.607"/><path d="m17 18-1.535 1.605a5 5 0 0 1-8-1.5"/><path d="M17 22v-4h-4"/><path d="M7 10v4h4"/><path d="m7 14 1.535-1.605a5 5 0 0 1 8 1.5"/>`],
  // a database drum (Settings → Backup)
  database: ["blue", `<ellipse cx="12" cy="5" rx="9" ry="3" ${T}/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>`],
  // an exclamation mark in a circle (Settings → Start Over)
  alert: ["red", `<circle cx="12" cy="12" r="10" ${T}/><path d="M12 8v4"/><path d="M12 16h.01"/>`],
  // a price tag (the Market)
  market: ["amber", `<path d="M3.5 4.5v7.2a1.6 1.6 0 0 0 .5 1.1l7.4 7.4a1.6 1.6 0 0 0 2.2 0l6.6-6.6a1.6 1.6 0 0 0 0-2.2L12.8 4a1.6 1.6 0 0 0-1.1-.5H4.5a1 1 0 0 0-1 1z" ${T}/><circle cx="8" cy="8" r="1.6"/>`],
  shop: ["amber", `<path d="M6.2 7h14.3l-2.3 8.3H7.8z" ${T}/><path d="M2.5 4h2.6l2.6 11.8h11"/><circle cx="9" cy="19.4" r="1.5" ${S}/><circle cx="17" cy="19.4" r="1.5" ${S}/>`],
  soundOn: ["slate", `${SPEAKER}<path d="M15.2 9.2a4 4 0 0 1 0 5.6M17.8 6.6a7.6 7.6 0 0 1 0 10.8"/>`],
  soundOff: ["slate", `${SPEAKER}<path d="M15.5 9.5l5 5M20.5 9.5l-5 5"/>`],
  flake: ["orange", `<path d="M6 7.5l5-2.8 6.2 1.6 1.8 5.4-2.4 5.6-6 1.6-4.4-4z" ${T2}/>`],
  pellet: ["brown", `<circle cx="9" cy="14" r="4.8" ${T2}/><circle cx="16.5" cy="8.4" r="3.4" ${T2}/>`],
  brine: ["orange", `<circle cx="7" cy="9" r="1.6" ${T2}/><circle cx="12.5" cy="6.5" r="1.4" ${T2}/><circle cx="16.5" cy="11" r="1.7" ${T2}/><circle cx="10" cy="14.5" r="1.5" ${T2}/><circle cx="15" cy="17" r="1.4" ${T2}/><circle cx="6.5" cy="18" r="1.2" ${T2}/>`],
  heart: ["pink", `<path d="${HEART}" ${T2}/>`],
  heartBroken: ["red", `<path d="${HEART}" ${T}/><path d="M12 6.9l-1.6 3.5 2.6 2.3-1.9 3.3.6 4"/>`],
  sparkle: ["teal", `<path d="M11 3l1.9 6.1 6.1 1.9-6.1 1.9L11 19l-1.9-6.1L3 11l6.1-1.9z" ${T}/><path d="M18.5 14.6l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7z" ${S}/>`],
  bubbles: ["blue", `<circle cx="9" cy="14.5" r="4.4" ${T}/><circle cx="16.6" cy="7.4" r="2.8" ${T}/><circle cx="17.4" cy="16.8" r="1.9" ${T}/>`],
  // salt water: a drop with two little salt crystals
  salt: ["teal", `<path d="M10 3.6c2.6 3.4 5.2 6.4 5.2 9.6a5.2 5.2 0 0 1-10.4 0c0-3.2 2.6-6.2 5.2-9.6z" ${T}/><rect x="15.6" y="13.6" width="4.2" height="4.2" rx=".8" transform="rotate(12 17.7 15.7)" ${T2}/><rect x="17.2" y="7.4" width="3" height="3" rx=".6" transform="rotate(-10 18.7 8.9)" ${T2}/>`],
  temp: ["red", `<path d="M10 14.4V5a2 2 0 0 1 4 0v9.4a4.2 4.2 0 1 1-4 0z" ${T}/><path d="M12 9.5v6.5"/><circle cx="12" cy="17.8" r="1.9" ${S}/>`],
  // a pet of any kind: a frog's face, at home in water and on land (still named fish: inbox messages in old saves use it)
  fish: ["green", `<path d="M5.2 9.3a2.9 2.9 0 1 1 5-1.9c.6-.1 1.2-.1 1.8-.1s1.2 0 1.8.1a2.9 2.9 0 1 1 5 1.9c1.5 1.2 2.4 2.8 2.4 4.6 0 3.7-4 6.1-9.2 6.1s-9.2-2.4-9.2-6.1c0-1.8.9-3.4 2.4-4.6z" ${T}/>
    <circle cx="7.3" cy="7.3" r="1.15" ${S}/><circle cx="16.7" cy="7.3" r="1.15" ${S}/><path d="M6.4 14.4c1.7.9 3.6 1.3 5.6 1.3s3.9-.4 5.6-1.3"/>`],
  gear: ["slate", `<path d="${cog(8, 6.2, 9.4)}" ${T}/><circle cx="12" cy="12" r="2.6"/>`],
  pause: ["slate", `<rect x="6.5" y="5" width="3.6" height="14" rx="1.2" ${T2}/><rect x="13.9" y="5" width="3.6" height="14" rx="1.2" ${T2}/>`],
  play: ["green", `<path d="M8 5.2v13.6a1 1 0 0 0 1.5.9l10.6-6.8a1 1 0 0 0 0-1.7L9.5 4.3a1 1 0 0 0-1.5.9z" ${T2}/>`],
  boost: ["blue", `<path d="M3 8.5h9.5a2.6 2.6 0 1 0-2.6-2.6M3 12.5h14.5a2.6 2.6 0 1 1-2.6 2.6M3 16.5h6.5"/>`],
  trash: ["red", `<path d="M4 7h16M9.5 7V4.8h5V7M6.5 7l.9 12.2a1.8 1.8 0 0 0 1.8 1.6h5.6a1.8 1.8 0 0 0 1.8-1.6L17.5 7M10.2 10.8v6M13.8 10.8v6"/>`],
  // four corners pulling apart (full screen)
  expand: ["slate", `<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke-width="2.1"/>`],
  // a small mark in a viewfinder (the Watch screen's view)
  frame: ["slate", `<path d="M4 8.5V6a2 2 0 0 1 2-2h2.5M20 8.5V6a2 2 0 0 0-2-2h-2.5M4 15.5V18a2 2 0 0 0 2 2h2.5M20 15.5V18a2 2 0 0 1-2 2h-2.5"/><circle cx="12" cy="12" r="3.4" ${T}/>`],
  // the tank from each of the Watch screen's angles: low at the corner, straight on, its end, down into it, up at it, and near
  angleCorner: ["slate", `<path d="M14.5 4.2 3.5 7.8v9l11 3.4 6-3.6V7.6z" ${T}/><path d="M14.5 4.2v16"/>`],
  angleFront: ["slate", `<rect x="3" y="6" width="18" height="12" rx="1.6" ${T}/><path d="M3 9.6h18"/>`],
  angleSide: ["slate", `<rect x="7" y="5" width="10" height="14" rx="1.6" ${T}/><path d="M7 8.8h10"/>`],
  angleTop: ["slate", `<path d="M4.8 5h14.4l1.6 9.6H3.2z" ${T2}/><path d="M3.2 14.6h17.6L19 19H5z" ${T}/>`],
  angleLow: ["slate", `<path d="M4.4 4.6h15.2l1.2 10.8H3.2z" ${T}/><path d="M3.2 15.4h17.6L18.6 19H5.4z" ${T2}/>`],
  angleClose: ["slate", `<circle cx="10.6" cy="10.6" r="6.6" ${T}/><path d="M15.5 15.5l5 5M10.6 8v5.2M8 10.6h5.2"/>`],
  // the actions that place things (a castle and a plant), play as a pet (a gamepad's arrows) and follow one (the path it takes)
  raise: ["brown", `<path d="M2.500 20c3.500 0 5-6.500 9.500-6.500s6 6.500 9.500 6.500z" ${T}/><path d="M12 9.800V3.500M9 6.300l3-3 3 3"/>`],
  dig: ["brown", `<path d="M2.500 12.500H6c1.800 0 2.500 5 6 5s4.200-5 6-5h3.500V20.500h-19z" ${T}/><path d="M12 3.500v8.800M9 9.400l3 3 3-3"/>`],
  smooth: ["brown", `<path d="M2.500 16h19v4.500h-19z" ${T}/><path d="M2.500 11c2.400-3.400 4.400-3.400 6.300 0M12 11.500h9.500M18.500 8.500l3 3-3 3"/>`],
  land: ["brown", `<path d="M2.5 19.5c2.2-.2 3.6-2.2 5.3-5.3C9.4 11.3 10.6 9.5 12.5 9.5s3 1.9 4.4 4.4c1.3 2.3 2.6 3.4 4.6 3.6v2z" ${T}/><path d="M12.5 7V3M10.5 5l2-2 2 2"/>`],
  decorate: ["purple", `<path d="M3.5 20.5V6h2.3v2h2.1V6h2.2v2h2.1V6h2.3v14.5z" ${T}/><path d="M7.2 20.5v-3.2a1.8 1.8 0 0 1 3.6 0v3.2"/><path d="M18 20.5c-2-2.6-2-6.2.6-9.5 2.6 3.3 2.4 7-.6 9.5z" ${T2}/><path d="M2.5 20.5h19"/>`],
  gamepad: ["blue", `<path d="M11.146 15.854a1.207 1.207 0 0 1 1.708 0l1.56 1.56A2 2 0 0 1 15 18.828V21a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-2.172a2 2 0 0 1 .586-1.414zM18.828 15a2 2 0 0 1-1.414-.586l-1.56-1.56a1.207 1.207 0 0 1 0-1.708l1.56-1.56A2 2 0 0 1 18.828 9H21a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1zM6.586 14.414A2 2 0 0 1 5.172 15H3a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h2.172a2 2 0 0 1 1.414.586l1.56 1.56a1.207 1.207 0 0 1 0 1.708zM9 3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2.172a2 2 0 0 1-.586 1.414l-1.56 1.56a1.207 1.207 0 0 1-1.708 0l-1.56-1.56A2 2 0 0 1 9 5.172z" ${T}/>`], // (Lucide's "gamepad-directional", ISC license)
  follow: ["green", `<path d="m10.628 11.163 3.744 2.674M16.895 13.21l2.21-4.42M5.163 15.372l2.674-3.744"/><g ${T}><circle cx="16" cy="15" r="2"/><circle cx="20" cy="7" r="2"/><circle cx="4" cy="17" r="2"/><circle cx="9" cy="10" r="2"/></g>`], // (Lucide's "graph-path", ISC license)
  // four tiles (the Watch screen's actions)
  actions: ["slate", `<rect x="4" y="4" width="6.6" height="6.6" rx="2" ${T}/><rect x="13.4" y="4" width="6.6" height="6.6" rx="2" ${T}/><rect x="4" y="13.4" width="6.6" height="6.6" rx="2" ${T}/><rect x="13.4" y="13.4" width="6.6" height="6.6" rx="2" ${T}/>`],
  caret: ["slate", `<path d="M7 14.5l5-5 5 5"/>`],
  close: ["slate", `<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke-width="2.4"/>`],
  check: ["green", `<path d="M5 12.5l4.5 4.5L19 7.5" stroke-width="2.4"/>`],
  undo: ["slate", `<path d="M8.5 4.5L4 9l4.5 4.5M4.5 9h9.2a5.6 5.6 0 0 1 0 11.2H9" stroke-width="2.1"/>`],
  redo: ["slate", `<path d="M15.5 4.5L20 9l-4.5 4.5M19.5 9h-9.2a5.6 5.6 0 0 0 0 11.2H15" stroke-width="2.1"/>`],
  up: ["green", `<path d="M12 19.5V5.5M6 11.5l6-6 6 6" stroke-width="2.4"/>`],
  plant: ["green", `<path d="M12 21C10.6 15.4 8 11 3.8 8.2c.3 5.6 3 10.2 8.2 12.8z" ${T}/><path d="M12 21c3.6-1.8 6.6-5.4 7.8-10.6-4.6 1.6-7.2 5.6-7.8 10.6z" ${T}/>
    <path d="M12 21c-1.8-5.2-1.4-11 0-17.6 1.6 6.6 2 12.4 0 17.6z" ${T2}/>`],
  sprout: ["green", `<path d="M12 20.5v-7"/><path d="M12 13.5c-.4-3.2-2.5-5.4-6.4-5.4.1 3.6 2.6 5.5 6.4 5.4z" ${T}/>
    <path d="M12 14.6c.3-3.4 2.7-6 6.6-6-.2 3.8-2.8 6-6.6 6z" ${T2}/><path d="M5 20.5h14"/>`],
  decor: ["purple", `<path d="M4 21V7h2.4v2.2h2.2V7H11v2.2h2V7h2.4v2.2h2.2V7H20v14z" ${T}/><path d="M9.8 21v-3.6a2.2 2.2 0 0 1 4.4 0V21"/>`],
  // an open box of put-away things (the storage in the tank stand)
  storage: ["amber", `<path d="M4.5 10v8.5A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5V10" ${T}/><rect x="3" y="5" width="18" height="5" rx="1.4" ${T2}/><path d="M10 14h4" stroke-width="2.2"/>`],
  wrench: ["slate", `<g transform="rotate(45 12 12)"><path d="M7.5 6a4.5 4.5 0 0 0 3 4.24V20.5a1.5 1.5 0 0 0 3 0V10.24A4.5 4.5 0 0 0 16.5 6c0-1.2-.5-2.4-1.3-3.2V6.5H8.8V2.8C8 3.6 7.5 4.8 7.5 6z" ${T}/></g>`],
  pill: ["pink", `<g transform="rotate(-45 12 12)"><path d="M12 7.5H8.5a4.5 4.5 0 0 0 0 9H12z" ${T2}/><path d="M12 7.5h3.5a4.5 4.5 0 0 1 0 9H12z" ${T}/></g>`],
  flame: ["orange", `<path d="M12 21.5c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.3-5.4 3.6-8 .9 1.4 1.5 2.8 1.6 4.2C12.6 9.8 13.5 6 12.6 2.5c3.7 2 6.9 6.5 6.9 11.6 0 4.3-3.1 7.4-7.5 7.4z" ${T}/>
    <path d="M12 21.5c-1.9 0-3.2-1.3-3.2-3.1 0-1.8 1.3-3 2.3-4.6.9 1.1 1.4 1.7 1.8 2.8.5-.8.8-1.6.9-2.6 1.2 1.2 1.9 2.6 1.9 4.2 0 1.9-1.6 3.3-3.7 3.3z" ${T2} stroke="none"/>`],
  sun: ["amber", `<circle cx="12" cy="12" r="4" ${T}/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M5.6 18.4l1.6-1.6M16.8 7.2l1.6-1.6"/>`],
  moon: ["purple", `<path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z" ${T}/>`],
  // a dial with its needle up (how hard a pet is to keep)
  gauge: ["purple", `<path d="M4.6 18.5a9 9 0 1 1 14.8 0z" ${T}/><path d="M12 14l3.6-4.4"/><circle cx="12" cy="14" r="1.5" ${S}/>`],
  ruler: ["green", `<path d="M3.5 12h17M7 8.5 3.5 12 7 15.5M17 8.5l3.5 3.5-3.5 3.5"/>`],
  clock: ["blue", `<circle cx="12" cy="12" r="8.5" ${T}/><path d="M12 7.2V12l3.2 2"/>`],
  bulb: ["amber", `<path d="M9 17.2v-1.6c0-1.3-.6-2.3-1.6-3.3A5.6 5.6 0 0 1 12 3a5.6 5.6 0 0 1 4.6 9.3c-1 1-1.6 2-1.6 3.3v1.6z" ${T}/><path d="M9.4 19.6h5.2M10.4 21.8h3.2M12 17v-4"/>`],
  snowflake: ["blue", `<path d="${snowflake()}"/>`],
  mist: ["blue", `<path d="M4 4h16M12 4v3.5M9 7.5h6l-1 3h-4z"/><path d="M8.5 14l-1 1.6M12 14v1.8M15.5 14l1 1.6M6.5 18.4l-.8 1.4M10 18.6l-.2 1.6M14 18.6l.2 1.6M17.5 18.4l.8 1.4"/>`],
  fog: ["blue", `<path d="M7.2 11.5a4.6 4.6 0 0 1 9-1.6 3.4 3.4 0 0 1 1.6 6.1"/><path d="M3 15h9M6 18.5h13M3.5 12h1M14.5 15h1M9 21.5h6"/>`],
  swirl: ["blue", `<path d="M12 12a1.5 1.5 0 0 1 3 0 3 3 0 0 1-3 3 4.5 4.5 0 0 1-4.5-4.5 6 6 0 0 1 6-6 7.5 7.5 0 0 1 7.5 7.5"/>`],
  pencil: ["amber", `<g transform="rotate(45 12 12)"><path d="M9.5 3.5a1.5 1.5 0 0 1 1.5-1.5h2a1.5 1.5 0 0 1 1.5 1.5V16L12 21l-2.5-5z" ${T}/><path d="M9.5 5.5h5M9.5 16h5"/></g>`],
  info: ["blue", `<circle cx="12" cy="12" r="9" ${T}/><circle cx="12" cy="7.8" r="1.2" ${S}/><path d="M12 11v5.6" stroke-width="2.2"/>`],
  happy: ["green", `${FACE}${EYES}<path d="M8 13.8c1 1.9 2.4 2.8 4 2.8s3-.9 4-2.8"/>`],
  worried: ["amber", `${FACE}${EYES}<path d="M7.4 7.4l2.6-.9M16.6 7.4L14 6.5M8.6 16.8c1-1.3 2.1-1.9 3.4-1.9s2.4.6 3.4 1.9"/>`],
  sick: ["green", `${FACE}<path d="M7.6 10.3h2.8M13.6 10.3h2.8M8 15.6c.7-.8 1.3-.8 2 0s1.3.8 2 0 1.3-.8 2 0 1.3.8 2 0"/>`],
  warning: ["amber", `<path d="M10.3 4.4a2 2 0 0 1 3.4 0l7.6 13.1a2 2 0 0 1-1.7 3H4.4a2 2 0 0 1-1.7-3z" ${T}/><path d="M12 9.3v4.9" stroke-width="2"/><circle cx="12" cy="17" r="1.1" ${S}/>`],
  book: ["brown", `<path d="M12 6.5C10 5 7 4.6 4 5v13c3-.4 6 0 8 1.5 2-1.5 5-1.9 8-1.5V5c-3-.4-6 0-8 1.5z" ${T}/><path d="M12 6.5v13"/><path d="M7 9c1.2 0 2.3.2 3 .6M7 12c1.2 0 2.3.2 3 .6"/>`],
  star: ["amber", `<path d="M12 3l2.7 5.5 6 .9-4.4 4.2 1 6L12 16.8l-5.3 2.8 1-6-4.4-4.2 6-.9z" ${T2}/>`],
  // a pearl in an open shell (pearl oysters and mussels, the Pearl Collection)
  shell: ["slate", `<path d="M9.6 17.6 3.6 10.8c-.2-2.6 1.1-4.2 2.9-4.2.6-2 2.8-3.3 5.5-3.3s4.9 1.3 5.5 3.3c1.8 0 3.1 1.6 2.9 4.2l-6 6.8z" ${T}/><path d="M11 17.4 6.8 7M12 17.4V3.6M13 17.4 17.2 7"/><path d="M9.6 17.6h4.8l.9 2.8H8.7z"/>`],
  pearl: ["purple", `<path d="M3 13.6h18l-1.9 4.1a3 3 0 0 1-2.7 1.8H7.6a3 3 0 0 1-2.7-1.8z" ${T}/><path d="M4.2 11.2C5.3 6.4 9 4 13.2 4.4c3.6.4 6.2 2.9 6.8 6.4"/><path d="M9 16.6l1-3M15 16.6l-1-3M12 17.2v-3.6" stroke-width="1.2"/><circle cx="12" cy="11" r="2.6" ${T2}/>`],
  // a bell (the notification inbox)
  bell: ["slate", `<path d="M5.5 16.8c1-1.2 1.3-2.6 1.3-4.6V10a5.2 5.2 0 0 1 10.4 0v2.2c0 2 .3 3.4 1.3 4.6z" ${T}/><path d="M4.5 16.8h15"/><path d="M10 19.6a2.2 2.2 0 0 0 4 0"/>`],
  // a banknote (the allowance pill and money banners)
  money: ["green", `<rect x="2" y="6" width="20" height="12" rx="2" ${T}/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>`],
  flower: ["pink", `${[0, 1, 2, 3, 4]
    .map((i) => {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      return `<circle cx="${(12 + 4.7 * Math.cos(a)).toFixed(2)}" cy="${(12 + 4.7 * Math.sin(a)).toFixed(2)}" r="3.5" ${T}/>`;
    })
    .join("")}<circle cx="12" cy="12" r="2.2" ${S}/>`],
};

export type IconName =
 | "actions" | "market" | "decorate" | "gamepad" | "follow" | "frame" | "angleCorner" | "angleFront" | "angleSide" | "angleTop" | "angleLow" | "angleClose" | "caret" | "look" | "expand" | "eyeOff" | "feed" | "clean" | "move" | "net" | "vacuum" | "raise" | "dig" | "smooth" | "scissors" | "wave" | "aquarium" | "lid" | "tankStyle" | "swap" | "vibrate" | "screen" | "camera" | "glide" | "joystick" | "calm" | "music" | "ocean" | "rain" | "stream" | "cloudSync" | "database" | "alert" | "shop" | "soundOn" | "soundOff" | "flake" | "pellet" | "brine"
  | "heart" | "heartBroken" | "sparkle" | "bubbles" | "temp" | "fish" | "boost" | "close" | "trash" | "check" | "plant"
  | "sprout" | "decor" | "wrench" | "pill" | "flame" | "bulb" | "sun" | "moon" | "clock" | "gauge" | "ruler" | "snowflake" | "swirl" | "mist" | "fog" | "pencil" | "info" | "happy"
  | "worried" | "sick" | "warning" | "star" | "money" | "flower" | "pause" | "play" | "gear" | "rotateCw" | "rotateCcw" | "undo" | "redo" | "up" | "players" | "gift" | "salt" | "book" | "storage" | "shell" | "pearl" | "bell";

/** inline SVG markup for an icon (colored with its default tone unless the context overrides it) */
export function icon(name: IconName, cls = "") {
  const [tone, body] = ICONS[name];
  return `<svg class="ic${cls ? " " + cls : ""}" style="--tone:${TONE[tone]}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

/** icon followed by plain text (the text is escaped) */
export function iconText(name: IconName | undefined, text: string) {
  const span = document.createElement("span");
  span.textContent = text;
  return (name ? icon(name) + " " : "") + span.innerHTML;
}

/** the same for a line with a name in it: where there is no room for all of it, it ends in "…" (`.cut`) */
export function iconLine(name: IconName | undefined, text: string) {
  return `${iconText(name, "")}<span class="cut">${iconText(undefined, text)}</span>`;
}

/** fill every `[data-icon]` placeholder under root */
export function hydrateIcons(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>("[data-icon]").forEach((el) => (el.innerHTML = icon(el.dataset.icon as IconName)));
}

/** a name from this icon set (for icon names read back from storage) */
export const isIcon = (v: unknown): v is IconName => typeof v === "string" && Object.hasOwn(ICONS, v);
