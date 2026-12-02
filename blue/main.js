const CONFIG = {
  recipient: 'Celia',
  logo: 'CELIA',
  sender: 'Barry',
  dateShort: '2026.12.25',
  dateLong: 'DECEMBER 25, 2026',
  envelopeTop: 'A LITTLE MAGIC, SEALED FOR YOU',
  envelopeHint: '点击火漆印 · OPEN YOUR LITTLE UNIVERSE',
  letterKicker: 'WITH LOVE & STARDUST',
  letterTitle: 'Merry Christmas',
  tagline: 'A CHRISTMAS WRITTEN IN THE STARS',
  wishEN: 'May every light this winter find its way to you.',
  wishCN: '愿这个冬天的每一束光，都温柔地落在你身上。',
  music: '../music/bgm.mp3',
  musicStart: 0, //从第几秒开始播放
  musicVolume: 0.5,
  //date 留空则拍立得底边不写日期；找不到的文件显示为空白占位
  photos: [
    { src: '../photos/01.jpg', date: '' },
    { src: '../photos/02.jpg', date: '' },
    { src: '../photos/03.jpg', date: '' },
    { src: '../photos/04.jpg', date: '' },
    { src: '../photos/05.jpg', date: '' },
    { src: '../photos/06.jpg', date: '' },
    { src: '../photos/07.jpg', date: '' },
    { src: '../photos/08.jpg', date: '' },
    { src: '../photos/09.jpg', date: '' },
    { src: '../photos/10.jpg', date: '' },
    { src: '../photos/11.jpg', date: '' },
    { src: '../photos/12.jpg', date: '' },
    { src: '../photos/13.jpg', date: '' },
    { src: '../photos/14.jpg', date: '' },
    { src: '../photos/15.jpg', date: '' },
    { src: '../photos/16.jpg', date: '' },
    { src: '../photos/17.jpg', date: '' },
    { src: '../photos/18.jpg', date: '' },
    { src: '../photos/19.jpg', date: '' },
  ],
};

//场景常量
const H = 10, R = 3.8;
//树冠从 LIFT 高度开始（下面是树干）；TURNS 为聚拢/散开时额外绕的圈数
const LIFT = 0.75, HC = H - LIFT, TAU = Math.PI * 2, TURNS = 1;
const TARGET_Y = 4.5, BASE_DIST = Math.hypot(24, 1.5), BASE_ELEV = Math.atan2(1.5, 24);
const BASE_SPEED = 0.15, DELAY_SPAN = 0.6;
const PITCH_MAX = (8 * Math.PI) / 180, DEG = Math.PI / 180;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const MP_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MP_MODEL = 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';
const GESTURE_IDLE = '开启摄像头 · 张掌散开 · 握拳聚合 · 捏住看照片';

//小工具
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);
const itemEase = (p, d) => easeInOutCubic(clamp(p * (1 + DELAY_SPAN) - d * DELAY_SPAN, 0, 1));
const pad = (n) => String(n).padStart(2, '0');
const fmtDate = (d) => `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;

//运行时状态
let THREE, EX, renderer, scene, camera, treeGroup, star, halos = [], sky, treeProxy, raycaster, spins = [];
let bloomComposer, finalComposer, goldMesh, wineMesh;
let photoGeo, glowGeo, glowTex, darkMat, maxAniso = 1;
let _v, _v2, _m, _q, _q2, _qI, _qInv, _s, _ndc, AXIS_Y, AXIS_Z;
const U = { time: { value: 0 }, progress: { value: 1 }, scale: { value: 1 }, pr: { value: 1 }, dir: { value: 1 } };
const S = {
  P: 1, target: 'chaos', time: 0, sceneReady: false, sceneActive: false, wantMain: false,
  extraVel: 0, dragVel: 0, baseFactor: 1, pitch: 0,
  dist: BASE_DIST, targetDist: BASE_DIST, baseDist: BASE_DIST, layoutOffset: 0.4,
  envOpened: false, envExited: false, reread: false, fileNotice: false,
};
const ornaments = [], gifts = [], photos = [];
const pointer = { x: 0, y: 0, inside: false, down: false, moved: false, sx: 0, sy: 0, lx: 0, ly: 0, t0: 0, lastMove: 0 };
const V = { open: false, closing: false, photo: null, anim: null };
const G = { on: false, busy: false, stream: null, rec: null, recP: null, lastTs: 0, lastVT: -1, cand: null, count: 0, cool: 0, px: null, ppx: null, kind: '', aim: null, cx: null, cy: 0, pf: 0, pinching: false, pcool: 0, held: false, rel: 0 };
const M = { ok: true, on: false, raf: 0, warned: false };
const audio = new Audio();
const ui = {};
let hovered = null;

//——————————————————— 着色器 ———————————————————
const PARTICLE_VS = `
uniform float uTime;
uniform float uProgress;
uniform float uScale;
uniform float uPR;
uniform float uSizeMul;
uniform float uChaosDim;
uniform float uDir;
#ifdef HELIX
uniform float uFlow;
attribute vec4 aHelix;
#endif
attribute vec3 aChaos;
attribute vec3 aColor;
attribute float aSize;
attribute float aPhase;
attribute float aDelay;
varying vec3 vColor;
varying float vAlpha;

float ease(float t){ return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) * 0.5; }

void main(){
  vec3 tp = position;
  float fade = 1.0;
#ifdef HELIX
  //光带粒子沿螺旋向上流动
  float u = fract(aHelix.x + uTime * uFlow);
  float hy = CROWN_LIFT + u * (HELIX_TOP - CROWN_LIFT);
  float ha = u * HELIX_TURNS * 6.2831853;
  float hr = ENV_K * TREE_R * pow(1.0 - (hy - CROWN_LIFT) / (TREE_H - CROWN_LIFT), ENV_P);
  tp = vec3(cos(ha) * hr, hy, sin(ha) * hr) + aHelix.yzw;
  fade = smoothstep(0.0, 0.04, u) * (1.0 - smoothstep(0.93, 1.0, u));
#endif
  //树形与星空之间在圆柱坐标里插值：半径、高度渐变，角度始终顺时针多绕一圈，像小龙卷风
  float k = clamp(uProgress * (1.0 + DELAY_SPAN) - aDelay * DELAY_SPAN, 0.0, 1.0);
  float e = ease(k), sp = 1.0 - e;
  float at = atan(tp.z, tp.x), ac = atan(aChaos.z, aChaos.x);
  float d0 = mod(at - ac, 6.2831853);
  float D = uDir > 0.0 ? d0 + 6.2831853 * TURNS : d0 - 6.2831853 * (TURNS + 1.0);
  float ang = ac + D * sp;
  //途中先汇成上宽下窄、一直旋转的漏斗（小龙卷风），再自下而上展开成树
  float yM = 0.4 + tp.y * 0.92, rM = (0.28 + 0.62 * yM / TREE_HH) * FUNNEL_R;
  float s1 = smoothstep(0.0, 0.55, sp), s2 = smoothstep(0.45, 1.0, sp);
  float rr = mix(mix(length(aChaos.xz), rM, s1), length(tp.xz), s2);
  vec3 p = vec3(cos(ang) * rr, mix(mix(aChaos.y, yM, s1), tp.y, s2), sin(ang) * rr);
  p += e * 0.22 * vec3(sin(uTime * 0.37 + aPhase * 11.0), sin(uTime * 0.29 + aPhase * 17.0), cos(uTime * 0.33 + aPhase * 7.0));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = max(-mv.z, 0.001);
  float tw = 0.6 + 0.4 * (0.5 + 0.5 * sin(uTime * (0.8 + fract(aPhase * 3.17) * 2.6) + aPhase * 6.2831853));
  gl_PointSize = min(aSize * uSizeMul * uScale / depth, 24.0 * uPR);
  vColor = aColor;
  vAlpha = tw * mix(fade, 1.0, e) * smoothstep(3.0, 9.0, depth) * mix(1.0, uChaosDim, e) * (1.0 + 0.6 * sin(3.14159265 * e));
}`;

const PARTICLE_FS = `
uniform float uIntensity;
varying vec3 vColor;
varying float vAlpha;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float glow = pow(1.0 - d, 2.0);
  float core = smoothstep(0.45, 0.0, d);
  float a = (glow * 0.6 + core * 0.7) * vAlpha;
  vec3 col = mix(vColor, vec3(1.0), core * 0.5);
  gl_FragColor = vec4(col * a * uIntensity, a);
}`;

const SKY_VS = `
uniform float uTime;
uniform float uPR;
attribute float aSize;
attribute float aPhase;
attribute float aBright;
varying float vA;
void main(){
  vec3 p = position;
#ifdef DUST
  p += vec3(sin(uTime * 0.11 + aPhase * 20.0), sin(uTime * 0.09 + aPhase * 13.0) * 0.6, cos(uTime * 0.1 + aPhase * 7.0)) * 1.4;
#endif
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uPR;
  float tw = aPhase > 0.86 ? 0.3 + 0.7 * (0.5 + 0.5 * sin(uTime * (0.8 + aPhase * 2.0) + aPhase * 50.0)) : 1.0;
  vA = aBright * tw;
}`;

const SKY_FS = `
uniform vec3 uColor;
varying float vA;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float a = pow(1.0 - d, 1.5) * vA;
  gl_FragColor = vec4(uColor * a, a);
}`;

const ALPHA_FS = `
uniform sampler2D tDiffuse;
varying vec2 vUv;
void main(){
  vec4 c = texture2D(tDiffuse, vUv);
  gl_FragColor = vec4(c.rgb, clamp(max(c.a, max(c.r, max(c.g, c.b))), 0.0, 1.0));
}`;
const MIX_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const MIX_FS = `
uniform sampler2D baseTexture;
uniform sampler2D bloomTexture;
varying vec2 vUv;
void main(){
  vec4 b = texture2D(baseTexture, vUv);
  gl_FragColor = vec4(b.rgb + texture2D(bloomTexture, vUv).rgb, b.a);
}`;

//手势图标（内联 SVG）
const ICON_PALM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13V6.2a1.4 1.4 0 0 1 2.8 0V11"/><path d="M10.8 10.6V4.6a1.4 1.4 0 0 1 2.8 0v6"/><path d="M13.6 10.8V6a1.4 1.4 0 0 1 2.8 0v5.2"/><path d="M16.4 11.2V8.4a1.4 1.4 0 0 1 2.8 0v5.4a7 7 0 0 1-7 7h-.6a6.2 6.2 0 0 1-5-2.6l-2.8-3.9a1.45 1.45 0 0 1 2.3-1.7L8 14.6"/></svg>';
const ICON_FIST = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 11.2V10a1.5 1.5 0 0 1 3 0v1"/><path d="M10.5 10.6V9.4a1.5 1.5 0 0 1 3 0v1.3"/><path d="M13.5 10.6V9.8a1.5 1.5 0 0 1 3 0v1.6"/><path d="M16.5 11.4a1.5 1.5 0 0 1 3 0v2.4a6.6 6.6 0 0 1-6.6 6.6h-1.2a6.2 6.2 0 0 1-6.2-6.2v-1.6a2.1 2.1 0 0 1 2.1-2.1h3.6a1.6 1.6 0 0 1 0 3.2H9"/></svg>';
const ICON_PINCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 20.5v-4.3L5.6 12.6a1.5 1.5 0 0 1 2.2-2l1.7 1.7V6.2a1.5 1.5 0 0 1 3 0v3.4"/><path d="M12.5 9.6c2.8-.6 5.5.4 6.3 2.6.7 2-.3 3.8-2.4 4.2v4.1"/><circle cx="16.6" cy="6.2" r="2.2"/></svg>';
const CAM_TEXT = {
  open: [ICON_PALM, '张掌 · 星光散开'],
  fist: [ICON_FIST, '握拳 · 聚合成树'],
  hand: ['·', '识别中…'],
  none: ['·', '未检测到手'],
  loading: ['·', '手势模型加载中…'],
  paused: [ICON_PINCH, '松开手指 · 放回照片'],
  viewing: ['·', '查看照片中'],
  aim: [ICON_PINCH, '对准照片 · 捏住查看'],
  pinch: [ICON_PINCH, '捏住 · 查看照片'],
};

main();

//——————————————————— 启动 ———————————————————
async function main() {
  for (const el of document.querySelectorAll('[id]')) ui[el.id] = el;
  fillTexts();
  buildBgStars();
  buildSeal();
  setupAudio();
  setupEnvelope();
  setupUI();
  try {
    await loadThree();
    initScene();
    S.sceneReady = true;
    if (S.wantMain) enterMain();
    loadPhotos();
  } catch (err) {
    console.error(err);
    toast('3D 场景加载失败，请检查网络后刷新', 6000);
  }
}

//从 CDN 动态加载 three 和后期模块（经 importmap 解析）
async function loadThree() {
  const mods = await Promise.all([
    import('three'),
    import('three/addons/postprocessing/EffectComposer.js'),
    import('three/addons/postprocessing/RenderPass.js'),
    import('three/addons/postprocessing/UnrealBloomPass.js'),
    import('three/addons/postprocessing/ShaderPass.js'),
    import('three/addons/postprocessing/OutputPass.js'),
    import('three/addons/environments/RoomEnvironment.js'),
    import('three/addons/geometries/RoundedBoxGeometry.js'),
  ]);
  THREE = mods[0];
  EX = Object.assign({}, ...mods.slice(1));
}

function fillTexts() {
  const t = (id, s) => { ui[id].textContent = s; };
  document.title = `${CONFIG.letterTitle}, ${CONFIG.recipient}`;
  t('envTop', CONFIG.envelopeTop);
  t('envHint', CONFIG.envelopeHint);
  t('lKicker', CONFIG.letterKicker);
  t('lTitle', CONFIG.letterTitle);
  t('lName', CONFIG.recipient);
  t('lDate', CONFIG.dateShort);
  t('lFrom', `from ${CONFIG.sender}`);
  t('logo', `✧ ${CONFIG.logo}`);
  t('tagline', CONFIG.tagline);
  t('heroDate', CONFIG.dateLong);
  t('heroLine', `${CONFIG.letterTitle},`);
  t('heroName', `${CONFIG.recipient}.`);
  t('wishEn', CONFIG.wishEN);
  t('wishCn', CONFIG.wishCN);
  t('gStatus', GESTURE_IDLE);
}

//CSS 背景层的稀疏星点，少数闪烁
function buildBgStars() {
  const cv = ui.bgStars;
  const draw = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    const x = cv.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round((w * h) / 5200);
    for (let i = 0; i < n; i++) {
      x.globalAlpha = 0.12 + Math.random() * 0.5;
      x.fillStyle = Math.random() < 0.25 ? '#BFDDFF' : '#FFFFFF';
      x.beginPath();
      x.arc(Math.random() * w, Math.random() * h, 0.25 + Math.pow(Math.random(), 4) * 1.1, 0, Math.PI * 2);
      x.fill();
    }
  };
  draw();
  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 250); });
  for (let i = 0; i < 18; i++) {
    const s = document.createElement('i'), sz = rand(1.2, 2.4);
    s.className = 'twinkle';
    Object.assign(s.style, { left: rand(2, 98) + '%', top: rand(2, 98) + '%', width: sz + 'px', height: sz + 'px', animationDelay: rand(0, 4) + 's', animationDuration: rand(2.4, 4.6) + 's' });
    ui.twinkles.appendChild(s);
  }
}

//——————————————————— 火漆印 ———————————————————
function buildSeal() {
  //不规则蜡滴轮廓
  const N = 72, pts = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    let r = 43 + 2.4 * Math.sin(a * 5 + 0.7) + 1.6 * Math.sin(a * 9 + 2.1) + 1.1 * Math.sin(a * 14 + 0.3);
    r += 4.5 * Math.exp(-((a - 1.9) ** 2) / 0.02) + 3.2 * Math.exp(-((a - 4.3) ** 2) / 0.015) + 2.6 * Math.exp(-((a - 5.6) ** 2) / 0.02);
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const f = (p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let d = `M${f(mid(pts[0], pts[1]))}`;
  for (let i = 1; i <= N; i++) d += ` Q${f(pts[i % N])} ${f(mid(pts[i % N], pts[(i + 1) % N]))}`;
  d += 'Z';
  //雪花压纹
  const arm = 'M0 -5V-24M0 -10.5L-5.6 -15.6M0 -10.5L5.6 -15.6M0 -16.5L-3.9 -20.6M0 -16.5L3.9 -20.6';
  const flake = [0, 60, 120, 180, 240, 300].map((a) => `<path d="${arm}" transform="rotate(${a})"/>`).join('') + '<circle r="2.6"/>';
  const svg = `<svg viewBox="-52 -52 104 104" aria-hidden="true">
    <defs>
      <radialGradient id="sealWax" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#DCE7F5"/><stop offset=".45" stop-color="#98AAC6"/><stop offset="1" stop-color="#56667F"/></radialGradient>
      <radialGradient id="sealIn" cx="55%" cy="58%" r="60%"><stop offset="0" stop-color="#A1B3CE"/><stop offset=".8" stop-color="#8C9FBC"/><stop offset="1" stop-color="#7486A2"/></radialGradient>
      <clipPath id="sealClip"><circle r="29"/></clipPath>
      <filter id="sealSoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
      <g id="sealFlake">${flake}</g>
    </defs>
    <path d="${d}" fill="url(#sealWax)"/>
    <circle r="29" fill="url(#sealIn)"/>
    <g clip-path="url(#sealClip)" fill="none">
      <circle r="29" stroke="rgba(38,40,46,.55)" stroke-width="2.4" transform="translate(-1.1 -1.3)"/>
      <circle r="29" stroke="rgba(236,238,244,.6)" stroke-width="1.8" transform="translate(1.1 1.3)"/>
    </g>
    <g fill="none" stroke-linecap="round" stroke-width="2.3">
      <use href="#sealFlake" stroke="rgba(246,247,251,.75)" transform="translate(-.75 -.85)"/>
      <use href="#sealFlake" stroke="rgba(32,34,40,.55)" transform="translate(.85 .95)"/>
      <use href="#sealFlake" stroke="#AABBD4"/>
    </g>
    <ellipse cx="-17" cy="-22" rx="13" ry="6" fill="rgba(255,255,255,.35)" transform="rotate(-38 -17 -22)" filter="url(#sealSoft)"/>
  </svg>`;
  document.querySelectorAll('.seal-half').forEach((el) => { el.innerHTML = svg; });
}

//——————————————————— 第一幕：信封 ———————————————————
function setupEnvelope() {
  ui.seal.addEventListener('click', openEnvelope);
  ui.envStage.addEventListener('click', (e) => {
    if (S.reread && !e.target.closest('.env-wrap')) closeReread();
  });
}

async function openEnvelope(e) {
  e?.stopPropagation();
  if (S.envOpened) return;
  S.envOpened = true;
  startMusic();
  const st = ui.envStage;
  st.classList.add('s-crack');
  await wait(380);
  st.classList.add('s-flap');
  await wait(400);
  st.classList.add('s-behind');
  await wait(420);
  st.classList.add('s-letter');
  await wait(1050);
  await waitOrClick(2500);
  exitEnvelope();
}

//等待一段时间，期间点击任意处可提前结束
function waitOrClick(ms) {
  return new Promise((res) => {
    const done = () => { clearTimeout(t); removeEventListener('pointerdown', done, true); res(); };
    const t = setTimeout(done, ms);
    addEventListener('pointerdown', done, true);
  });
}

function exitEnvelope() {
  if (S.envExited) return;
  S.envExited = true;
  ui.envStage.classList.add('exit');
  document.body.classList.add('stage-main');
  S.wantMain = true;
  if (S.sceneReady) enterMain();
  else toast('星光加载中…');
  setTimeout(() => {
    ui.envStage.classList.add('gone');
    ui.envStage.classList.remove('exit');
  }, 1250);
}

//主场景入场：先是满天星光，再聚合成树
function enterMain() {
  if (S.sceneActive) return;
  S.sceneActive = true;
  S.P = 1;
  setState('chaos');
  setTimeout(() => setState('formed'), 900);
  if (S.fileNotice) setTimeout(() => toast('直接打开文件时读不到 photos/，请用本地服务器运行', 5000), 1600);
}

//重读圣诞信：直接显示已拆开的信
function openReread() {
  const st = ui.envStage;
  S.reread = true;
  st.classList.add('instant', 'reread', 's-crack', 's-flap', 's-behind', 's-letter');
  st.classList.remove('gone', 'exit', 'reread-in');
  ui.envHint.textContent = '点击空白处关闭';
  void st.offsetWidth;
  st.classList.remove('instant');
  requestAnimationFrame(() => st.classList.add('reread-in'));
}

function closeReread() {
  S.reread = false;
  ui.envStage.classList.remove('reread-in');
  setTimeout(() => { if (!S.reread) ui.envStage.classList.add('gone'); }, 520);
}

//——————————————————— 音乐 ———————————————————
function setupAudio() {
  audio.src = CONFIG.music;
  audio.loop = true;
  audio.preload = 'auto';
  audio.addEventListener('error', musicFailed);
  updateMusicBtn();
}

function musicFailed() {
  if (!M.ok) return;
  M.ok = false;
  M.on = false;
  updateMusicBtn();
  if (S.envOpened) warnMusic();
}

function warnMusic() {
  if (M.warned) return;
  M.warned = true;
  toast('未找到音乐文件');
}

function fadeVolume(to, ms, done) {
  cancelAnimationFrame(M.raf);
  const from = audio.volume, t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms);
    audio.volume = clamp(from + (to - from) * k, 0, 1);
    if (k < 1) M.raf = requestAnimationFrame(step);
    else done?.();
  };
  M.raf = requestAnimationFrame(step);
}

//借拆信这次点击解锁自动播放，3 秒淡入
function startMusic() {
  if (!M.ok) { warnMusic(); return; }
  try { audio.currentTime = CONFIG.musicStart || 0; } catch {}
  audio.volume = 0;
  audio.play().then(() => {
    M.on = true;
    updateMusicBtn();
    fadeVolume(CONFIG.musicVolume, 3000);
  }).catch((err) => {
    console.warn(err);
    musicFailed();
    warnMusic();
  });
}

function toggleMusic() {
  if (!M.ok) { toast('未找到音乐文件'); return; }
  if (M.on) {
    M.on = false;
    fadeVolume(0, 800, () => { if (!M.on) audio.pause(); });
  } else {
    M.on = true;
    audio.play().then(() => fadeVolume(CONFIG.musicVolume, 800)).catch(() => { musicFailed(); warnMusic(); });
  }
  updateMusicBtn();
}

function updateMusicBtn() {
  ui.musicBtn.textContent = M.on ? '♫ 音乐开启' : '♫ 音乐关闭';
  ui.musicBtn.classList.toggle('on', M.on);
  ui.musicBtn.classList.toggle('disabled', !M.ok);
}

//——————————————————— 界面绑定 ———————————————————
function setupUI() {
  ui.musicBtn.addEventListener('click', toggleMusic);
  ui.gestureBtn.addEventListener('click', toggleGesture);
  ui.rereadBtn.addEventListener('click', openReread);
  ui.seg.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.act === 'add') ui.fileInput.click();
    else setState(b.dataset.act);
  }));
  ui.fileInput.addEventListener('change', onFiles);
  ui.viewer.addEventListener('click', (e) => { if (!e.target.closest('.pol')) closeViewer(); });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (V.open) closeViewer();
    else if (S.reread) closeReread();
  });
  addEventListener('wheel', onWheel, { passive: false });
  addEventListener('resize', moveThumb);
  document.fonts?.ready.then(moveThumb);
  setCamResult('none');
  setState(S.target);
}

function setState(s) {
  S.target = s;
  ui.stateInd.textContent = s === 'formed' ? '● FORMED / 聚合态' : '● CHAOS / 混沌态';
  moveThumb();
}

//分段控件的淡紫色胶囊滑到当前状态
function moveThumb() {
  const b = ui.seg.querySelector(`[data-act="${S.target}"]`);
  if (!b) return;
  ui.segThumb.style.width = b.offsetWidth + 'px';
  ui.segThumb.style.transform = `translateX(${b.offsetLeft}px)`;
  ui.seg.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
}

let toastTimer;
function toast(msg, ms = 2800) {
  ui.toast.textContent = msg;
  ui.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove('show'), ms);
}

//——————————————————— 3D 场景 ———————————————————
function initScene() {
  _v = new THREE.Vector3(); _v2 = new THREE.Vector3(); _s = new THREE.Vector3();
  _m = new THREE.Matrix4(); _q = new THREE.Quaternion(); _q2 = new THREE.Quaternion(); _qI = new THREE.Quaternion(); _qInv = new THREE.Quaternion();
  _ndc = new THREE.Vector2(); AXIS_Y = new THREE.Vector3(0, 1, 0); AXIS_Z = new THREE.Vector3(0, 0, 1);

  renderer = new THREE.WebGLRenderer({ canvas: ui.gl, antialias: false, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  maxAniso = renderer.capabilities.getMaxAnisotropy();

  scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new EX.RoomEnvironment(renderer), 0.04).texture;
  camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 300);
  raycaster = new THREE.Raycaster();

  treeGroup = new THREE.Group();
  scene.add(treeGroup);
  const key = new THREE.DirectionalLight('#CFE0FF', 0.6);
  key.position.set(4, 9, 12);
  scene.add(key);

  buildBody();
  buildBand();
  buildDisk();
  buildSky();
  buildStar();
  const spots = buildGifts();
  buildOrnaments(spots);
  initPhotoAssets();
  treeProxy = new THREE.Mesh(new THREE.ConeGeometry(R * 1.05, H * 1.02, 24, 1, true), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  treeProxy.position.y = H * 0.51;
  treeProxy.visible = false;
  treeGroup.add(treeProxy);

  setupComposer();
  onResize();
  S.dist = S.targetDist;
  addEventListener('resize', onResize);
  bindCanvas();
  updateCamera(1);
  renderer.compile(scene, camera);
  render();
  requestAnimationFrame(frame);
}

//粒子材质：加法混合，alpha 通道保持不变，CSS 背景透出
function particleMaterial({ intensity = 1, sizeMul = 1, helix = false, chaosDim = 1 } = {}) {
  const defines = { DELAY_SPAN: DELAY_SPAN.toFixed(3), TURNS: TURNS.toFixed(1), TREE_HH: H.toFixed(2), FUNNEL_R: (R * 0.95).toFixed(2) };
  if (helix) Object.assign(defines, { HELIX: '', TREE_H: H.toFixed(2), TREE_R: R.toFixed(2), HELIX_TOP: (H * 0.8).toFixed(2), HELIX_TURNS: '3.5', CROWN_LIFT: LIFT.toFixed(2), ENV_K: '0.98', ENV_P: '1.25' });
  return new THREE.ShaderMaterial({
    defines,
    uniforms: { uTime: U.time, uProgress: U.progress, uScale: U.scale, uPR: U.pr, uIntensity: { value: intensity }, uSizeMul: { value: sizeMul }, uChaosDim: { value: chaosDim }, uFlow: { value: 0.018 }, uDir: U.dir },
    vertexShader: PARTICLE_VS,
    fragmentShader: PARTICLE_FS,
    transparent: true,
    depthWrite: false,
    ...addBlend(),
  });
}

function addBlend(srcAlpha = false) {
  return {
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: srcAlpha ? THREE.SrcAlphaFactor : THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  };
}

function makeAttrs(n) {
  return { pos: new Float32Array(n * 3), chaos: new Float32Array(n * 3), col: new Float32Array(n * 3), size: new Float32Array(n), phase: new Float32Array(n), delay: new Float32Array(n) };
}

//写入一个粒子：树形位置、星空位置、颜色、尺寸、相位、延迟
function setPoint(A, i, v, c, size) {
  A.pos[i * 3] = v.x; A.pos[i * 3 + 1] = v.y; A.pos[i * 3 + 2] = v.z;
  inEllipsoid(_v2, 20, 10, H / 2, 0);
  A.chaos[i * 3] = _v2.x; A.chaos[i * 3 + 1] = _v2.y; A.chaos[i * 3 + 2] = _v2.z;
  A.col[i * 3] = c.r; A.col[i * 3 + 1] = c.g; A.col[i * 3 + 2] = c.b;
  A.size[i] = size;
  A.phase[i] = Math.random();
  A.delay[i] = heightDelay(v.y);
}

//聚拢顺序：越低越先到位（散开时反过来，树尖先飞走）
function heightDelay(y) {
  return clamp(1 - (y / H) * 0.9 + rand(-0.1, 0.1), 0, 1);
}

//修长云杉：外轮廓微微内收
function envR(y) {
  return R * 0.92 * Math.pow(1 - clamp((y - LIFT) / HC, 0, 1), 1.25);
}

//树冠表面半径：在外轮廓上叠细碎的小层次，像一层层枝叶
function crownR(y) {
  const u = 1 - clamp((y - LIFT) / HC, 0, 1);
  return envR(y) * (0.9 + 0.1 * Math.pow((u * 9) % 1, 1.4));
}

function pointsFrom(A, mat) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(A.pos, 3));
  g.setAttribute('aChaos', new THREE.BufferAttribute(A.chaos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(A.col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(A.size, 1));
  g.setAttribute('aPhase', new THREE.BufferAttribute(A.phase, 1));
  g.setAttribute('aDelay', new THREE.BufferAttribute(A.delay, 1));
  const p = new THREE.Points(g, mat);
  p.frustumCulled = false;
  return p;
}

//椭球内均匀取点，可排除中心柱附近
function inEllipsoid(out, rx, ry, cy, minR = 0) {
  let x, y, z;
  do { x = rand(-1, 1); y = rand(-1, 1); z = rand(-1, 1); } while (x * x + y * y + z * z > 1 || Math.hypot(x * rx, z * rx) < minR);
  return out.set(x * rx, cy + y * ry, z * rx);
}

function weighted(list) {
  const cols = list.map(([h]) => new THREE.Color(h)), cum = [];
  let acc = 0;
  for (const [, w] of list) cum.push((acc += w));
  return () => {
    const r = Math.random() * acc;
    for (let i = 0; i < cum.length; i++) if (r <= cum[i]) return cols[i];
    return cols[0];
  };
}

//树身：修长云杉形，自下而上深海蓝 → 宝蓝 → 冰蓝的渐变粒子 + 约 10% 白色闪点；底部一截树干把树冠托起；顶部一条冰白色螺旋丝带
function buildBody() {
  const NB = 22000, NK = 1500, NT = 4600, A = makeAttrs(NB + NK + NT);
  const grad = ['#0A2470', '#123AA8', '#1C55E6', '#2F7BFF', '#46A6FF', '#7CD2FF'].map((h) => new THREE.Color(h));
  const accents = ['#0B1E5C', '#2A6BFF', '#3FD0FF', '#5B8CFF'].map((h) => new THREE.Color(h));
  const blueAt = (t, out) => { const f = clamp(t, 0, 0.999) * (grad.length - 1), i = Math.floor(f); return out.copy(grad[i]).lerp(grad[i + 1], f - i); };
  const v = new THREE.Vector3(), c = new THREE.Color(), white = new THREE.Color('#ffffff'), pink = new THREE.Color('#D4F0FF');
  const bodyColor = (h, sparkle) => {
    if (sparkle) return c.copy(Math.random() < 0.8 ? white : pink).multiplyScalar(1.7);
    if (Math.random() < 0.18) c.copy(accents[(Math.random() * accents.length) | 0]);
    else blueAt(h * 1.05 + rand(-0.16, 0.16), c);
    return c.multiplyScalar(0.72);
  };
  const put = (i, h) => {
    const sp = Math.random() < 0.1;
    setPoint(A, i, v, bodyColor(h, sp), sp ? rand(0.035, 0.075) : rand(0.06, 0.14));
  };
  const TOP = 0.97, K = 2.3, UMAX = 1 - Math.pow(1 - TOP, K);
  let n = 0;
  for (let i = 0; i < NB; i++, n++) {
    const h = 1 - Math.pow(1 - Math.random() * UMAX, 1 / K);
    const y = LIFT + h * HC, th = Math.random() * TAU;
    const rs = crownR(y) * (1 + 0.035 * Math.sin(h * 46 + th * 3));
    const r = rs * (0.75 + 0.25 * Math.pow(Math.random(), 0.45));
    v.set(Math.cos(th) * r, y, Math.sin(th) * r);
    put(n, h);
  }
  //树干：深蓝细柱，偶有冰蓝闪点
  const trunkTop = LIFT + 0.8;
  for (let i = 0; i < NK; i++, n++) {
    const y = Math.random() * trunkTop, th = Math.random() * TAU, rr = (0.42 - 0.1 * (y / trunkTop)) * Math.sqrt(rand(0.35, 1));
    v.set(Math.cos(th) * rr, y, Math.sin(th) * rr);
    const sp = Math.random() < 0.08;
    c.copy(sp ? pink : accents[0]).multiplyScalar(sp ? 1.4 : rand(0.8, 1.2));
    setPoint(A, n, v, c, sp ? rand(0.03, 0.06) : rand(0.05, 0.1));
  }
  //螺旋尖顶：从 0.8H 绕约 1.4 圈收进树尖，丝带中间亮、两边淡
  const S0 = 0.8, cream = new THREE.Color('#EAF6FF'), r0 = envR(S0 * H);
  for (let j = 0; j < NT; j++, n++) {
    const t = 1 - Math.sqrt(Math.random());
    const y = (S0 + (0.995 - S0) * t) * H;
    const rr = r0 * Math.pow(1 - t, 0.85) * 1.1;
    const w = Math.PI * 1.1 * (1 - 0.45 * t), sd = Math.random() - 0.5;
    const a = t * Math.PI * 2 * 1.4 + sd * w;
    v.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
    c.copy(cream).multiplyScalar(rand(1.2, 1.7) * (1 - 0.55 * (2 * sd) ** 2));
    setPoint(A, n, v, c, rand(0.04, 0.08));
  }
  treeGroup.add(pointsFrom(A, particleMaterial({ intensity: 0.5, chaosDim: 0.45 })));
}

//螺旋光带：位置在 shader 里按时间沿螺旋计算
function buildBand() {
  const N = 3000, A = makeAttrs(N), hx = new Float32Array(N * 4);
  const v = new THREE.Vector3(), c = new THREE.Color(), base = new THREE.Color('#FFFFFF'), tint = new THREE.Color('#9FD8FF');
  const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.11;
  for (let i = 0; i < N; i++) {
    hx[i * 4] = (i + Math.random()) / N;
    hx[i * 4 + 1] = g(); hx[i * 4 + 2] = g() * 0.8; hx[i * 4 + 3] = g();
    c.copy(Math.random() < 0.75 ? base : tint).multiplyScalar(rand(1.0, 1.4));
    setPoint(A, i, v, c, rand(0.045, 0.09));
  }
  const pts = pointsFrom(A, particleMaterial({ intensity: 0.7, helix: true }));
  pts.geometry.setAttribute('aHelix', new THREE.BufferAttribute(hx, 4));
  treeGroup.add(pts);
}

//星环：倾斜的枢轴 + 绕自身轴转的内层；speed 为相对树转速的倍数
function ringPivot(y, tx, tz, speed = 1) {
  const pivot = new THREE.Group(), spin = new THREE.Group();
  pivot.position.y = y;
  pivot.rotation.set(tx, 0, tz);
  pivot.add(spin);
  scene.add(pivot);
  spins.push({ spin, speed });
  return spin;
}

//银河旋涡：三条顺时针拖尾的旋臂铺在树下，中心一圈亮环，比树转得稍快
function buildDisk() {
  const N = 16000, A = makeAttrs(N), v = new THREE.Vector3(), c = new THREE.Color();
  const inner = new THREE.Color('#EAF6FF'), mid = new THREE.Color('#5FB2FF'), outer = new THREE.Color('#3C55D8'), lav = new THREE.Color('#9AA8FF');
  const g = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  for (let i = 0; i < N; i++) {
    let rr, th;
    const kind = Math.random();
    if (kind < 0.62) {
      rr = 1.15 + 2.1 * Math.pow(Math.random(), 0.9);
      th = ((i % 3) * TAU) / 3 - 2.4 * Math.log(rr / 1.15) + g() * 0.32 * (0.6 + 0.4 * rr / 3);
    } else if (kind < 0.78) {
      rr = rand(1.12, 1.32); th = Math.random() * TAU;
    } else {
      rr = 1.1 + 2.3 * Math.pow(Math.random(), 1.3); th = Math.random() * TAU;
    }
    v.set(Math.cos(th) * rr * R, g() * 0.05 * rr, Math.sin(th) * rr * R);
    const t = clamp((rr - 1.1) / 2.2, 0, 1);
    if (t < 0.4) c.copy(inner).lerp(mid, t / 0.4); else c.copy(mid).lerp(Math.random() < 0.3 ? lav : outer, (t - 0.4) / 0.6);
    c.multiplyScalar((kind < 0.62 ? 1.0 : kind < 0.78 ? 1.15 : 0.5) * rand(0.7, 1.05) * (1 - 0.35 * t));
    setPoint(A, i, v, c, rand(0.025, 0.065));
  }
  ringPivot(0.05, 0.1, 0, 1.25).add(pointsFrom(A, particleMaterial({ intensity: 1.0, chaosDim: 0.7 })));
}

//远处的暗星球面 + 缓慢漂浮的尘埃
function buildSky() {
  const mk = (n, place, sizeR, brR, color, dust) => {
    const pos = new Float32Array(n * 3), size = new Float32Array(n), ph = new Float32Array(n), br = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      place(_v);
      pos.set([_v.x, _v.y, _v.z], i * 3);
      size[i] = rand(...sizeR); ph[i] = Math.random(); br[i] = rand(...brR);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
    g.setAttribute('aBright', new THREE.BufferAttribute(br, 1));
    const mat = new THREE.ShaderMaterial({
      defines: dust ? { DUST: '' } : {},
      uniforms: { uTime: U.time, uPR: U.pr, uColor: { value: new THREE.Color(color) } },
      vertexShader: SKY_VS, fragmentShader: SKY_FS, transparent: true, depthWrite: false, ...addBlend(),
    });
    const p = new THREE.Points(g, mat);
    p.frustumCulled = false;
    scene.add(p);
    return p;
  };
  sky = mk(1500, (o) => { const z = rand(-1, 1), t = rand(0, Math.PI * 2), s = Math.sqrt(1 - z * z); o.set(s * Math.cos(t), z, s * Math.sin(t)).multiplyScalar(80); }, [0.8, 2.2], [0.12, 0.55], '#E2EEFF', false);
  mk(260, (o) => o.set(rand(-26, 26), rand(-6, 18), rand(-22, 12)), [1.2, 2.8], [0.1, 0.3], '#8CC6FF', true);
}

function radialTexture(stops, size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d'), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

//顶部星星：前后两个尖顶的多面体五角星（像切面宝石），跟树一起转；冰蓝光晕 + 缓慢旋转的十字星芒
function buildStar() {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.22 : 0.54, a = Math.PI / 2 + (i * Math.PI) / 5;
    pts.push([Math.cos(a) * r, Math.sin(a) * r, 0]);
  }
  const F = [0, 0, 0.17], B = [0, 0, -0.17], pos = [];
  for (let i = 0; i < 10; i++) {
    const p = pts[i], q = pts[(i + 1) % 10];
    pos.push(...F, ...p, ...q, ...B, ...q, ...p);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  star = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color: '#7FA4DC', emissive: '#2F6BFF', emissiveIntensity: 0.4, metalness: 0.9, roughness: 0.22, flatShading: true, envMapIntensity: 1.2,
  }));
  star.position.set(0, H + 0.44, 0);
  star.userData.toCam = new THREE.Vector3();
  scene.add(star);
  //光晕只进最终画面、不进 bloom；每帧放到星星背后，不盖住切面
  const tex = radialTexture([[0, 'rgba(255,255,255,1)'], [0.14, 'rgba(210,236,255,.6)'], [0.4, 'rgba(110,175,255,.16)'], [1, 'rgba(60,120,255,0)']]);
  [[1.7, 0.45], [3.8, 0.1]].forEach(([s, o]) => addHalo(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: o, ...addBlend(true) }), s, o));
  addHalo(new THREE.SpriteMaterial({ map: burstTexture(), transparent: true, depthWrite: false, opacity: 0.6, ...addBlend(true) }), 3, 0.6).userData.burst = true;
  const light = new THREE.PointLight('#CFE6FF', 12, 14, 2);
  light.position.set(0, H + 0.4, 1.2);
  scene.add(light);
}

function addHalo(mat, s, o) {
  const h = new THREE.Sprite(mat);
  h.scale.set(s, s, 1);
  h.position.copy(star.position);
  h.userData.base = o;
  scene.add(h);
  halos.push(h);
  return h;
}

//十字星芒贴图：4 条长芒 + 4 条短芒，中心一点白
function burstTexture() {
  const N = 256, c = document.createElement('canvas');
  c.width = c.height = N;
  const x = c.getContext('2d');
  x.translate(N / 2, N / 2);
  for (let i = 0; i < 8; i++) {
    const L = i % 2 ? N * 0.26 : N * 0.5, w = i % 2 ? 3 : 4.5;
    const g = x.createLinearGradient(0, 0, L, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.25, 'rgba(190,225,255,0.45)');
    g.addColorStop(1, 'rgba(120,180,255,0)');
    x.save();
    x.rotate((i * Math.PI) / 4 - Math.PI / 2);
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(0, -w);
    x.lineTo(L, 0);
    x.lineTo(0, w);
    x.closePath();
    x.fill();
    x.restore();
  }
  const core = x.createRadialGradient(0, 0, 0, 0, 0, N * 0.08);
  core.addColorStop(0, 'rgba(255,255,255,0.9)');
  core.addColorStop(1, 'rgba(200,230,255,0)');
  x.fillStyle = core;
  x.fillRect(-N / 2, -N / 2, N, N);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

//礼物盒：盒身 + 交叉丝带 + 两个 torus 蝴蝶结
function buildGifts() {
  const boxGeo = new EX.RoundedBoxGeometry(1, 1, 1, 3, 0.07);
  const ribGeo = new THREE.BoxGeometry(1, 1, 1);
  const torGeo = new THREE.TorusGeometry(1, 0.3, 10, 28);
  const knotGeo = new THREE.SphereGeometry(1, 14, 10);
  const mk = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const schemes = [
    { box: mk('#13306E', 0.2, 0.5), rib: mk('#DCE6F4', 0.85, 0.28) },
    { box: mk('#7FB0EA', 0.35, 0.4), rib: mk('#1E4FD8', 0.5, 0.35) },
    { box: mk('#3A6FE0', 0.3, 0.38), rib: mk('#CFE6FF', 0.8, 0.3) },
  ];
  const spots = [];
  for (let i = 0; i < 14; i++) {
    const s = rand(0.35, 0.7), p = new THREE.Vector3();
    for (let k = 0; k < 60; k++) {
      const a = (i / 14) * Math.PI * 2 + rand(-0.22, 0.22), dd = R * rand(0.72, 1.5);
      p.set(Math.cos(a) * dd, 0, Math.sin(a) * dd);
      if (!spots.some((q) => q.p.distanceTo(p) < (q.s + s) * 0.8)) break;
    }
    spots.push({ p: p.clone(), s });
    const sc = schemes[i % 3], g = new THREE.Group();
    const w = s * rand(0.9, 1.15), h = s * rand(0.72, 1.05), d = s * rand(0.9, 1.15), rb = s * 0.12;
    const add = (geo, mat, sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); g.add(m); return m; };
    add(boxGeo, sc.box, w, h, d, 0, h / 2, 0);
    add(ribGeo, sc.rib, w * 1.02, h * 1.02, rb, 0, h / 2, 0);
    add(ribGeo, sc.rib, rb, h * 1.02, d * 1.02, 0, h / 2, 0);
    add(torGeo, sc.rib, s * 0.13, s * 0.1, s * 0.13, -s * 0.1, h + s * 0.07, 0).rotation.set(0, 0.35, 0.55);
    add(torGeo, sc.rib, s * 0.13, s * 0.1, s * 0.13, s * 0.1, h + s * 0.07, 0).rotation.set(0, -0.35, -0.55);
    add(knotGeo, sc.rib, s * 0.05, s * 0.05, s * 0.05, 0, h + s * 0.02, 0);
    g.position.copy(p);
    g.rotation.y = rand(0, Math.PI * 2);
    treeGroup.add(g);
    gifts.push({
      obj: g, tree: p.clone(), qTree: g.quaternion.clone(),
      qChaos: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(-1, 1), rand(0, 6.28), rand(-1, 1))),
      axis: new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(),
      chaos: inEllipsoid(new THREE.Vector3(), 12, 6, H / 2, 2.5), delay: heightDelay(0), phase: Math.random() * 10,
    });
  }
  return spots;
}

//彩球：金色和酒红色贴在树表面，另有几颗散落地面
function buildOrnaments(spots) {
  const geo = new THREE.SphereGeometry(1, 32, 20);
  const goldMat = new THREE.MeshStandardMaterial({ color: '#7F9CCB', metalness: 1, roughness: 0.2 });
  const wineMat = new THREE.MeshStandardMaterial({ color: '#1E4FD8', metalness: 0.7, roughness: 0.26 });
  const placed = [], v = new THREE.Vector3();
  const A0 = (0.95 * H) ** 2, A1 = (0.16 * H) ** 2;
  const types = [...Array(58).fill('g'), ...Array(37).fill('w')].sort(() => Math.random() - 0.5);
  for (const t of types) {
    for (let k = 0; k < 120; k++) {
      const y = Math.max(LIFT + 0.25, H - Math.sqrt(A1 + Math.random() * (A0 - A1))), h = y / H;
      const r = (t === 'g' ? rand(0.12, 0.28) : rand(0.12, 0.26)) * (1 - 0.35 * h);
      const th = Math.random() * Math.PI * 2, rr = crownR(y) + r * 0.35;
      v.set(Math.cos(th) * rr, y, Math.sin(th) * rr);
      if (k < 119 && placed.some((o) => o.tree.distanceTo(v) < o.r + r + 0.1)) continue;
      placed.push({ type: t, tree: v.clone(), r });
      break;
    }
  }
  for (let i = 0; i < 9; i++) {
    for (let k = 0; k < 60; k++) {
      const r = rand(0.09, 0.17), th = Math.random() * Math.PI * 2, d = R * rand(0.8, 1.75);
      v.set(Math.cos(th) * d, r, Math.sin(th) * d);
      if (k < 59 && spots.some((q) => Math.hypot(q.p.x - v.x, q.p.z - v.z) < q.s * 0.8 + r)) continue;
      placed.push({ type: 'g', tree: v.clone(), r });
      break;
    }
  }
  const golds = placed.filter((o) => o.type === 'g'), wines = placed.filter((o) => o.type === 'w');
  goldMesh = new THREE.InstancedMesh(geo, goldMat, golds.length);
  wineMesh = new THREE.InstancedMesh(geo, wineMat, wines.length);
  [[goldMesh, golds], [wineMesh, wines]].forEach(([mesh, list]) => {
    mesh.frustumCulled = false;
    list.forEach((o, i) => ornaments.push({ mesh, i, tree: o.tree, r: o.r, chaos: inEllipsoid(new THREE.Vector3(), 14, 7, H / 2, 0), delay: heightDelay(o.tree.y), phase: Math.random() * 10 }));
    treeGroup.add(mesh);
  });
  updateOrnaments();
}

//——————————————————— 后期：选择性 bloom ———————————————————
function setupComposer() {
  const w = innerWidth, h = innerHeight;
  const renderPass = new EX.RenderPass(scene, camera);
  const bloomPass = new EX.UnrealBloomPass(new THREE.Vector2(w, h), 0.55, 0.35, 0.35);
  bloomComposer = new EX.EffectComposer(renderer);
  bloomComposer.renderToScreen = false;
  bloomComposer.addPass(renderPass);
  bloomComposer.addPass(bloomPass);
  //只取 bloom 本身的光晕，和正常渲染的画面相加
  const mix = new EX.ShaderPass(new THREE.ShaderMaterial({
    uniforms: { baseTexture: { value: null }, bloomTexture: { value: bloomPass.renderTargetsHorizontal[0].texture } },
    vertexShader: MIX_VS, fragmentShader: MIX_FS,
  }), 'baseTexture');
  mix.needsSwap = true;
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
  finalComposer = new EX.EffectComposer(renderer, rt);
  finalComposer.addPass(renderPass);
  finalComposer.addPass(mix);
  finalComposer.addPass(new EX.OutputPass());
  //加法混合的粒子 alpha 为 0，浏览器合成时会被裁掉；按亮度补 alpha，CSS 背景照样透出
  finalComposer.addPass(new EX.ShaderPass(new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null } }, vertexShader: MIX_VS, fragmentShader: ALPHA_FS,
  })));
}

//照片在 bloom 通道里换成纯黑、星星光晕暂时隐藏，避免被冲白
function render() {
  for (const p of photos) p.mesh.material = darkMat;
  for (const h of halos) h.visible = false;
  bloomComposer.render();
  for (const p of photos) p.mesh.material = p.mat;
  for (const h of halos) h.visible = true;
  finalComposer.render();
}

function onResize() {
  const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  bloomComposer.setPixelRatio(pr);
  finalComposer.setPixelRatio(pr);
  bloomComposer.setSize(w, h);
  finalComposer.setSize(w, h);
  camera.aspect = w / h;
  //树心放在视口横向约 63%，窄屏再右移一点
  const frac = w >= 1100 ? 0.63 : Math.min(0.7, 0.63 + ((1100 - w) / 1100) * 0.3);
  camera.setViewOffset(w, h, -(frac - 0.5) * w, 0, w, h);
  camera.updateProjectionMatrix();
  U.scale.value = (h * pr) / (2 * Math.tan((camera.fov * DEG) / 2));
  U.pr.value = pr;
  const nb = BASE_DIST * clamp(1.45 / camera.aspect, 1, 1.35);
  S.targetDist = clamp((S.targetDist * nb) / S.baseDist, 14, 34);
  S.baseDist = nb;
}

//——————————————————— 每帧更新 ———————————————————
let lastT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min((now - (lastT || now)) / 1000, 0.05);
  lastT = now;
  const dt = real * (V.open ? 0.35 : 1);
  S.time += dt;
  U.time.value = S.time;

  //状态过渡：散开约 2.6s，聚拢约 3.6s；静止时才切换旋转方向，保证两种过渡都是顺时针
  const goal = S.target === 'chaos' ? 1 : 0;
  if (S.P === 0 || S.P === 1) U.dir.value = goal ? -1 : 1;
  if (S.P !== goal) S.P = clamp(S.P + (goal ? dt : -dt) / (goal ? 2.6 : 3.6), 0, 1);
  U.progress.value = S.P;

  updateRotation(dt);
  for (const r of spins) r.spin.rotation.y = treeGroup.rotation.y * r.speed;
  updateCamera(real);
  star.rotation.y = treeGroup.rotation.y;
  const toCam = star.userData.toCam.copy(camera.position).sub(star.position).normalize();
  halos.forEach((h, i) => {
    h.position.copy(star.position).addScaledVector(toCam, -0.45);
    h.material.opacity = h.userData.base * (0.82 + 0.18 * Math.sin(S.time * 1.7 + i));
    if (h.userData.burst) h.material.rotation = S.time * 0.12;
  });
  sky.rotation.y -= dt * 0.004;
  updateOrnaments();
  updateGifts();
  updatePhotos(dt, real);
  updateGesture(now);
  if (S.sceneActive) {
    updateHover();
    render();
  }
}

//自转：从上往下看顺时针，即 rotation.y 递减，正面从右往左走
function updateRotation(dt) {
  if (pointer.down && pointer.moved) return;
  S.baseFactor = Math.min(1, S.baseFactor + dt / 1.5);
  S.extraVel *= Math.pow(0.92, dt * 60);
  const base = BASE_SPEED * smoothstep(0, 1, S.baseFactor);
  treeGroup.rotation.y += (-base + S.extraVel) * dt;
  S.pitch *= Math.pow(0.965, dt * 60);
}

function updateCamera(dt) {
  S.dist += (S.targetDist - S.dist) * (1 - Math.exp(-dt * 6));
  const el = BASE_ELEV + S.pitch;
  camera.position.set(0, TARGET_Y + S.dist * Math.sin(el), S.dist * Math.cos(el));
  camera.lookAt(0, TARGET_Y, 0);
}

//两种状态之间的位置：和粒子同一条路径，先汇成旋转漏斗再展开，始终顺时针
function swirl(a, b, e, d, out) {
  const sp = 1 - e, at = Math.atan2(a.z, a.x), ac = Math.atan2(b.z, b.x);
  const d0 = (((at - ac) % TAU) + TAU) % TAU;
  const D = U.dir.value > 0 ? d0 + TAU * TURNS : d0 - TAU * (TURNS + 1);
  const yM = 0.4 + a.y * 0.92, rM = (0.28 + (0.62 * yM) / H) * R * 0.95;
  const s1 = smoothstep(0, 0.55, sp), s2 = smoothstep(0.45, 1, sp), ang = ac + D * sp;
  const r = lerp(lerp(Math.hypot(b.x, b.z), rM, s1), Math.hypot(a.x, a.z), s2);
  return out.set(Math.cos(ang) * r, lerp(lerp(b.y, yM, s1), a.y, s2), Math.sin(ang) * r);
}

function drift(out, e, ph) {
  if (e <= 0) return;
  out.x += e * 0.25 * Math.sin(S.time * 0.37 + ph * 11);
  out.y += e * 0.25 * Math.sin(S.time * 0.29 + ph * 17);
  out.z += e * 0.25 * Math.cos(S.time * 0.33 + ph * 7);
}

function updateOrnaments() {
  for (const o of ornaments) {
    const e = itemEase(S.P, o.delay);
    swirl(o.tree, o.chaos, e, o.delay, _v);
    drift(_v, e, o.phase);
    _m.compose(_v, _qI, _s.setScalar(o.r));
    o.mesh.setMatrixAt(o.i, _m);
  }
  goldMesh.instanceMatrix.needsUpdate = true;
  wineMesh.instanceMatrix.needsUpdate = true;
}

function updateGifts() {
  for (const g of gifts) {
    const e = itemEase(S.P, g.delay);
    swirl(g.tree, g.chaos, e, g.delay, g.obj.position);
    drift(g.obj.position, e, g.phase);
    _q.copy(g.qChaos).multiply(_q2.setFromAxisAngle(g.axis, S.time * 0.3));
    g.obj.quaternion.slerpQuaternions(g.qTree, _q, e);
  }
}

//——————————————————— 拍立得照片 ———————————————————
function initPhotoAssets() {
  photoGeo = new THREE.PlaneGeometry(1, 1 / 0.82);
  glowGeo = new THREE.PlaneGeometry(1.5, 1.5 / 0.82);
  const c = document.createElement('canvas');
  c.width = 192; c.height = 234;
  const x = c.getContext('2d');
  x.filter = 'blur(16px)';
  x.fillStyle = '#fff';
  x.fillRect(36, 36, 120, 162);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  darkMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
}

function loadImage(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

//object-fit: cover 裁切
function drawCover(ctx, src, x, y, w, h) {
  const iw = src.naturalWidth || src.width, ih = src.naturalHeight || src.height;
  const s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s;
  ctx.drawImage(src, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

//生成拍立得纹理：白边左右上 6%，底边 22%，底部斜体日期；画布被污染时返回 null
function polaroidCanvas(data) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 624;
  const x = c.getContext('2d'), W = c.width, Hc = c.height;
  const m = W * 0.06, bot = Hc * 0.22;
  x.fillStyle = '#F3F5F9';
  x.fillRect(0, 0, W, Hc);
  const g = x.createLinearGradient(0, 0, W, Hc);
  g.addColorStop(0, 'rgba(255,255,255,.35)');
  g.addColorStop(1, 'rgba(170,190,225,.16)');
  x.fillStyle = g;
  x.fillRect(0, 0, W, Hc);
  drawCover(x, data.img || data.placeholder, m, m, W - 2 * m, Hc - m - bot);
  x.strokeStyle = 'rgba(0,0,0,.12)';
  x.lineWidth = 2;
  x.strokeRect(m + 1, m + 1, W - 2 * m - 2, Hc - m - bot - 2);
  x.fillStyle = '#2E3B52';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = `italic 500 ${Math.round(W * 0.062)}px "Cormorant Garamond", "EB Garamond", Georgia, serif`;
  x.fillText(data.date || '', W / 2, Hc - bot * 0.52);
  x.strokeStyle = 'rgba(80,100,140,.22)';
  x.lineWidth = 3;
  x.strokeRect(0, 0, W, Hc);
  try { x.getImageData(0, 0, 1, 1); return c; } catch { return null; }
}

//没有照片时的渐变占位图
const PH_PALETTES = [
  ['#0A1F5C', '#2F6BFF', '#BFE6FF'], ['#071838', '#1C55E6', '#8FD8FF'], ['#0B2A4A', '#2A8BD8', '#D2F1FF'],
  ['#101C4E', '#4A6CFF', '#D6E2FF'], ['#06243A', '#1F9BD6', '#C4F2FF'], ['#0E1A40', '#3A5BD0', '#B9CCFF'],
];
function makePlaceholder(i) {
  const c = document.createElement('canvas');
  c.width = c.height = 640;
  const x = c.getContext('2d'), [a, b, d] = PH_PALETTES[i % PH_PALETTES.length];
  const ang = rand(0, Math.PI * 2), g = x.createLinearGradient(320 - Math.cos(ang) * 450, 320 - Math.sin(ang) * 450, 320 + Math.cos(ang) * 450, 320 + Math.sin(ang) * 450);
  g.addColorStop(0, a); g.addColorStop(0.55, b); g.addColorStop(1, d);
  x.fillStyle = g;
  x.fillRect(0, 0, 640, 640);
  x.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 8; k++) {
    const cx = rand(0, 640), cy = rand(0, 640), r = rand(60, 220), rg = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    rg.addColorStop(0, d + Math.round(rand(20, 60)).toString(16).padStart(2, '0'));
    rg.addColorStop(1, d + '00');
    x.fillStyle = rg;
    x.fillRect(0, 0, 640, 640);
  }
  for (let k = 0; k < 46; k++) {
    x.fillStyle = `rgba(255,255,255,${rand(0.15, 0.6)})`;
    x.beginPath();
    x.arc(rand(0, 640), rand(0, 640), rand(0.8, 2.6), 0, Math.PI * 2);
    x.fill();
  }
  x.globalCompositeOperation = 'source-over';
  x.fillStyle = 'rgba(255,255,255,.62)';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = '300 84px "Cormorant Garamond", Georgia, serif';
  x.fillText('✧', 320, 296);
  x.font = '400 18px Jost, sans-serif';
  x.letterSpacing = '8px';
  x.fillText(`PHOTO ${pad(i + 1)}`, 324, 372);
  return c;
}

function createPhoto(data, popIn, at = -1) {
  let cnv = polaroidCanvas(data);
  if (!cnv) {
    data.img = null;
    data.viewSrc = null;
    data.placeholder = makePlaceholder(photos.length);
    data.isPlaceholder = true;
    cnv = polaroidCanvas(data);
  }
  const tex = new THREE.CanvasTexture(cnv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  const mesh = new THREE.Mesh(photoGeo, mat);
  const glow = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ map: glowTex, color: '#9FD0FF', transparent: true, opacity: 0, depthWrite: false, ...addBlend(true) }));
  glow.position.z = -0.02;
  mesh.add(glow);
  treeGroup.add(mesh);
  const tilt = rand(-10, 10);
  const ph = {
    mesh, mat, glow, tex, data, th: 0, y: H / 2, size: 0.8, from: null, to: null, layoutT: 1,
    tree: new THREE.Vector3(), chaos: photoChaos(), delay: heightDelay(rand(2.5, 8)), phase: Math.random() * 10,
    tilt, tiltQ: new THREE.Quaternion().setFromAxisAngle(AXIS_Z, tilt * DEG),
    pop: popIn ? 0 : 1, removing: false, hover: 0, fresh: true, pickable: true,
  };
  mesh.userData.photo = ph;
  if (at >= 0) photos.splice(at, 0, ph);
  else photos.push(ph);
  return ph;
}

//散开时照片的位置：彼此保持距离，不贴近树轴
function photoChaos() {
  const v = new THREE.Vector3();
  for (let t = 0; t < 80; t++) {
    inEllipsoid(v, 10.5, 4.6, 5.2, 3.2);
    if (photos.every((p) => p.chaos.distanceTo(v) > 2.3)) break;
  }
  return v;
}

//黄金角螺旋排布在树表面 0.12H–0.85H，再做几轮松弛消除重叠
function computeLayout(n, offset) {
  const y0 = LIFT + 0.12 * HC, y1 = 0.85 * H, A0 = (H - y0) ** 2, A1 = (H - y1) ** 2;
  const sz = (y) => 0.9 * (1 - 0.42 * clamp((y / H - 0.12) / 0.73, 0, 1));
  const rad = (y) => crownR(y) + 0.2;
  const L = [];
  for (let i = 0; i < n; i++) L.push({ y: H - Math.sqrt(A1 + ((i + 0.5) / n) * (A0 - A1)), th: offset + i * GOLDEN });
  for (let it = 0; it < 60; it++) {
    let hit = false;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = L[i], b = L[j], wa = sz(a.y), wb = sz(b.y), rm = (rad(a.y) + rad(b.y)) / 2;
        const dx = Math.atan2(Math.sin(b.th - a.th), Math.cos(b.th - a.th)) * rm, dy = b.y - a.y;
        const mx = (wa + wb) * 0.53, my = ((wa + wb) / 0.82) * 0.53;
        if (Math.abs(dx) >= mx || Math.abs(dy) >= my) continue;
        hit = true;
        const px = mx - Math.abs(dx), py = my - Math.abs(dy);
        if (px / mx < py / my) {
          const s = ((dx >= 0 ? 1 : -1) * px) / 2 / rm;
          a.th -= s; b.th += s;
        } else {
          const s = ((dy >= 0 ? 1 : -1) * py) / 2;
          a.y = clamp(a.y - s, y0, y1); b.y = clamp(b.y + s, y0, y1);
        }
      }
    }
    if (!hit) break;
  }
  return L.map((p) => ({ th: p.th, y: p.y, size: sz(p.y) }));
}

//重新排布；focusNewest 时把最新一张转到正面偏右
function relayout(focusNewest) {
  const live = photos.filter((p) => !p.removing);
  if (!live.length) return;
  if (focusNewest) S.layoutOffset = Math.PI / 2 - (0.35 - treeGroup.rotation.y) - (live.length - 1) * GOLDEN;
  const L = computeLayout(live.length, S.layoutOffset);
  live.forEach((p, i) => {
    const t = L[i];
    if (p.fresh) {
      Object.assign(p, { th: t.th, y: t.y, size: t.size, layoutT: 1, fresh: false });
    } else {
      p.from = { th: p.th, y: p.y, size: p.size };
      p.to = t;
      p.layoutT = 0;
    }
  });
}

function updatePhotos(dt, real) {
  const ry = treeGroup.rotation.y, cr = Math.cos(ry), sr = Math.sin(ry);
  _qInv.setFromAxisAngle(AXIS_Y, -ry);
  const cx = camera.position.x, cz = camera.position.z, cl = Math.hypot(cx, cz) || 1;
  for (let i = photos.length - 1; i >= 0; i--) {
    const p = photos[i];
    if (p.layoutT < 1) {
      p.layoutT = Math.min(1, p.layoutT + dt / 1.2);
      const k = easeInOutCubic(p.layoutT), dth = Math.atan2(Math.sin(p.to.th - p.from.th), Math.cos(p.to.th - p.from.th));
      p.th = p.from.th + dth * k;
      p.y = lerp(p.from.y, p.to.y, k);
      p.size = lerp(p.from.size, p.to.size, k);
    }
    const r = crownR(p.y) + 0.2;
    p.tree.set(Math.cos(p.th) * r, p.y, Math.sin(p.th) * r);
    const e = itemEase(S.P, p.delay);
    swirl(p.tree, p.chaos, e, p.delay, p.mesh.position);
    drift(p.mesh.position, e, p.phase);
    //弹出 / 移除动画
    if (p.removing) {
      p.pop = Math.max(0, p.pop - real / 0.6);
      if (p.pop === 0) { disposePhoto(p, i); continue; }
    } else if (p.pop < 1) p.pop = Math.min(1, p.pop + real / 0.75);
    const ps = p.removing ? easeInOutCubic(p.pop) : easeOutBack(p.pop);
    p.hover += ((hovered === p ? 1 : 0) - p.hover) * (1 - Math.exp(-real * 12));
    p.mesh.scale.setScalar(Math.max(0.0001, p.size * ps * (1 + 0.08 * p.hover)));
    //billboard：位置随树转，脸始终朝向镜头，再叠加 z 轴倾斜
    p.mesh.quaternion.copy(_qInv).multiply(camera.quaternion).multiply(p.tiltQ);
    //树背面的照片压暗，像被前面的星光挡住
    const px = p.mesh.position.x, pz = p.mesh.position.z;
    const wx = cr * px + sr * pz, wz = -sr * px + cr * pz;
    const f = (wx * cx + wz * cz) / ((Math.hypot(wx, wz) || 1) * cl);
    const face = lerp(smoothstep(-0.45, 0.2, f), 1, e);
    p.mat.color.setScalar(lerp(0.5, 1.1, face) * (1 + 0.12 * p.hover));
    p.pickable = face > 0.45 && !p.removing;
    p.glow.material.opacity = 0.5 * p.hover;
  }
}

function disposePhoto(p, i) {
  treeGroup.remove(p.mesh);
  p.tex.dispose();
  p.mat.dispose();
  p.glow.material.dispose();
  photos.splice(i, 1);
  if (hovered === p) hovered = null;
}

//按 CONFIG 逐个读取照片，读不到的位置留作空白占位；本地添加过的照片优先填进空白位
async function loadPhotos() {
  await Promise.race([
    Promise.all([document.fonts.load('italic 500 32px "Cormorant Garamond"'), document.fonts.load('300 84px "Cormorant Garamond"'), document.fonts.load('400 18px "Jost"')]),
    wait(2500),
  ]).catch(() => {});
  const isFile = location.protocol === 'file:';
  if (isFile) S.fileNotice = true;
  const src = CONFIG.photos.length ? CONFIG.photos : Array.from({ length: 12 }, () => ({}));
  const list = await Promise.all(src.map((p, i) =>
    (p.src && !isFile ? loadImage(p.src) : Promise.reject())
      .then((img) => ({ img, date: p.date || '', viewSrc: p.src }))
      .catch(() => ({ placeholder: makePlaceholder(i), date: p.date || '', isPlaceholder: true }))));
  try {
    for (const rec of await dbAll()) {
      const url = URL.createObjectURL(rec.blob);
      try {
        const d = { img: await loadImage(url), date: rec.date, viewSrc: url };
        const k = list.findIndex((x) => x.isPlaceholder);
        if (k >= 0) list[k] = d;
        else list.push(d);
      } catch { URL.revokeObjectURL(url); }
    }
  } catch (err) { console.warn('IndexedDB', err); }
  list.forEach((d) => createPhoto(d, S.sceneActive));
  relayout(false);
}

//添加照片：先填空白位（原地替换），没有空位再加到树上；日期优先读 EXIF；存进 IndexedDB
async function onFiles() {
  const files = [...ui.fileInput.files];
  ui.fileInput.value = '';
  if (!files.length) return;
  if (!S.sceneReady) { toast('星光还在加载，请稍后再试'); return; }
  let n = 0, grow = false;
  for (const f of files) {
    const date = (await readExifDate(f)) || fmtDate(new Date(f.lastModified || Date.now()));
    const url = URL.createObjectURL(f);
    let img;
    try { img = await loadImage(url); } catch { URL.revokeObjectURL(url); continue; }
    const blank = photos.find((p) => p.data.isPlaceholder && !p.removing);
    if (blank) {
      const ph = createPhoto({ img, date, viewSrc: url }, true, photos.indexOf(blank));
      Object.assign(ph, { th: blank.th, y: blank.y, size: blank.size, delay: blank.delay, fresh: false });
      ph.chaos.copy(blank.chaos);
      blank.removing = true;
    } else {
      createPhoto({ img, date, viewSrc: url }, true);
      grow = true;
    }
    n++;
    dbAdd({ blob: f, date, added: Date.now() }).catch((err) => console.warn('IndexedDB', err));
  }
  if (!n) { toast('这些文件无法作为图片读取'); return; }
  if (grow) relayout(true);
  toast(n === 1 ? '已添加 1 张照片' : `已添加 ${n} 张照片`);
}

//读取 JPEG EXIF 的拍摄日期，返回 YYYY.MM.DD
async function readExifDate(file) {
  try {
    const v = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
    if (v.getUint16(0) !== 0xffd8) return null;
    let off = 2;
    while (off + 4 < v.byteLength) {
      const marker = v.getUint16(off), len = v.getUint16(off + 2);
      if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) break;
      if (marker === 0xffe1 && v.getUint32(off + 4) === 0x45786966) return parseTiffDate(v, off + 10);
      off += 2 + len;
    }
  } catch {}
  return null;
}

function parseTiffDate(v, start) {
  const le = v.getUint16(start) === 0x4949;
  const u16 = (o) => v.getUint16(start + o, le), u32 = (o) => v.getUint32(start + o, le);
  const ascii = (o, n) => { let s = ''; for (let i = 0; i < n; i++) { const c = v.getUint8(start + o + i); if (!c) break; s += String.fromCharCode(c); } return s; };
  const scan = (ifd, tags) => {
    const out = {}, n = u16(ifd);
    for (let i = 0; i < n; i++) {
      const e = ifd + 2 + i * 12, tag = u16(e);
      if (!tags.includes(tag)) continue;
      const type = u16(e + 2), cnt = u32(e + 4);
      out[tag] = type === 2 ? ascii(cnt > 4 ? u32(e + 8) : e + 8, cnt) : u32(e + 8);
    }
    return out;
  };
  const t0 = scan(u32(4), [0x0132, 0x8769]);
  let date = null;
  if (t0[0x8769]) { const t1 = scan(t0[0x8769], [0x9003, 0x9004]); date = t1[0x9003] || t1[0x9004]; }
  const m = (date || t0[0x0132] || '').match(/^(\d{4}):(\d{2}):(\d{2})/);
  return m && m[1] !== '0000' ? `${m[1]}.${m[2]}.${m[3]}` : null;
}

//IndexedDB：本地保存添加的照片
const DB_NAME = 'xmas-card-photos', DB_STORE = 'photos';
function dbOpen() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(DB_STORE, { keyPath: 'id', autoIncrement: true });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function dbAll() {
  const db = await dbOpen();
  return new Promise((res, rej) => {
    const q = db.transaction(DB_STORE).objectStore(DB_STORE).getAll();
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}
async function dbAdd(rec) {
  const db = await dbOpen();
  return new Promise((res, rej) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).add(rec);
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
}

//——————————————————— 鼠标交互 ———————————————————
function bindCanvas() {
  const cv = ui.gl;
  cv.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !S.sceneActive) return;
    const now = performance.now();
    Object.assign(pointer, { down: true, moved: false, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, t0: now, lastMove: now });
    S.dragVel = 0;
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.inside = true;
    if (!pointer.down) return;
    if (!pointer.moved && Math.hypot(e.clientX - pointer.sx, e.clientY - pointer.sy) > 5) {
      pointer.moved = true;
      cv.classList.add('dragging');
    }
    if (pointer.moved) {
      //水平拖动直接转树并记录角速度，竖直拖动小幅俯仰
      const now = performance.now(), dts = Math.max(8, now - pointer.lastMove) / 1000;
      const dRot = (e.clientX - pointer.lx) * 0.0055;
      treeGroup.rotation.y += dRot;
      S.dragVel = lerp(S.dragVel, dRot / dts, 0.35);
      S.pitch = clamp(S.pitch + (e.clientY - pointer.ly) * 0.0022, -PITCH_MAX, PITCH_MAX);
      S.baseFactor = 0;
      pointer.lastMove = now;
    }
    pointer.lx = e.clientX;
    pointer.ly = e.clientY;
  });
  const up = (e) => {
    if (!pointer.down) return;
    pointer.down = false;
    cv.classList.remove('dragging');
    if (pointer.moved) {
      S.extraVel = performance.now() - pointer.lastMove > 90 ? 0 : clamp(S.dragVel, -5, 5);
    } else if (performance.now() - pointer.t0 < 600) {
      handleClick(e.clientX, e.clientY);
    }
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', () => { pointer.inside = false; });
}

//滚轮 / 触控板双指缩放，相机距离限制在 [14, 34]
function onWheel(e) {
  if (e.ctrlKey) e.preventDefault();
  if (!S.sceneActive || V.open || S.reread) return;
  e.preventDefault();
  const d = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
  S.targetDist = clamp(S.targetDist * Math.exp(d * (e.ctrlKey ? 0.01 : 0.0012)), 14, 34);
}

function setRay(x, y) {
  _ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  raycaster.setFromCamera(_ndc, camera);
}

function pickPhoto() {
  const list = photos.filter((p) => p.mesh.visible && p.pickable).map((p) => p.mesh);
  const hit = raycaster.intersectObjects(list, false)[0];
  return hit ? hit.object.userData.photo : null;
}

function handleClick(x, y) {
  setRay(x, y);
  const p = pickPhoto();
  if (p) { openViewer(p); return; }
  if (raycaster.intersectObject(treeProxy, false).length) setState(S.target === 'formed' ? 'chaos' : 'formed');
}

function updateHover() {
  if (G.aim && !V.open && !S.reread) { hovered = G.aim; return; }
  if (!pointer.inside || pointer.down || V.open || S.reread) {
    hovered = null;
    if (!pointer.down) ui.gl.style.cursor = '';
    return;
  }
  setRay(pointer.x, pointer.y);
  hovered = pickPhoto();
  const overTree = !hovered && raycaster.intersectObject(treeProxy, false).length > 0;
  ui.gl.style.cursor = hovered || overTree ? 'pointer' : '';
}

//——————————————————— 照片大图 ———————————————————
function viewSrc(p) {
  if (!p.data.viewSrc && p.data.placeholder) p.data.viewSrc = p.data.placeholder.toDataURL('image/jpeg', 0.92);
  return p.data.viewSrc;
}

//照片在屏幕上的中心、像素宽度和倾斜角
function screenRect(p) {
  p.mesh.updateWorldMatrix(true, false);
  const c = _v.setFromMatrixPosition(p.mesh.matrixWorld);
  const right = _v2.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(p.mesh.scale.x / 2).add(c);
  c.project(camera);
  right.project(camera);
  const x = ((c.x + 1) / 2) * innerWidth, y = ((1 - c.y) / 2) * innerHeight;
  const xr = ((right.x + 1) / 2) * innerWidth, yr = ((1 - right.y) / 2) * innerHeight;
  return { x, y, w: Math.max(8, 2 * Math.hypot(xr - x, yr - y)), rot: -p.tilt };
}

function rectTransform(r) {
  return `translate(${r.x - innerWidth / 2}px, ${r.y - innerHeight / 2}px) scale(${r.w / ui.pol.offsetWidth}) rotate(${r.rot}deg)`;
}

function openViewer(p) {
  if (V.open) return;
  V.open = true;
  V.photo = p;
  hovered = null;
  ui.polImg.src = viewSrc(p);
  ui.polDate.textContent = p.data.date || '';
  ui.viewer.classList.add('show');
  const r = screenRect(p);
  p.mesh.visible = false;
  V.anim?.cancel();
  V.anim = ui.pol.animate(
    [{ transform: rectTransform(r) }, { transform: 'translate(0px, 0px) scale(1) rotate(-3deg)' }],
    { duration: 760, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' },
  );
  requestAnimationFrame(() => ui.viewer.classList.add('open'));
  updateGestureStatus();
  if (G.on) setCamResult(G.held ? 'paused' : 'viewing');
}

function closeViewer() {
  if (!V.open || V.closing) return;
  V.closing = true;
  const p = V.photo;
  ui.viewer.classList.remove('open');
  const cur = getComputedStyle(ui.pol).transform;
  const to = rectTransform(screenRect(p));
  V.anim?.cancel();
  V.anim = ui.pol.animate([{ transform: cur === 'none' ? 'none' : cur }, { transform: to }], { duration: 640, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' });
  V.anim.onfinish = () => {
    p.mesh.visible = true;
    ui.viewer.classList.remove('show');
    V.anim.cancel();
    V.open = V.closing = false;
    V.photo = null;
    G.held = false;
    updateGestureStatus();
    if (G.on) setCamResult('none');
  };
}

//——————————————————— 手势控制 ———————————————————
async function toggleGesture() {
  if (G.busy) return;
  if (G.on) { stopGesture(); return; }
  if (!navigator.mediaDevices?.getUserMedia) { toast('摄像头需要在 https 网址下使用'); return; }
  G.busy = true;
  setGestureUI('loading');
  const recP = G.rec ? Promise.resolve(G.rec) : (G.recP ||= createRecognizer());
  recP.catch(() => {});
  try {
    G.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 }, audio: false });
  } catch (err) {
    G.busy = false;
    setGestureUI('off');
    const name = err?.name || '';
    if (name === 'NotFoundError' || name === 'OverconstrainedError') toast('未找到摄像头', 4000);
    else if (name === 'NotReadableError' || name === 'AbortError') toast('摄像头被其他程序占用，请先关闭微信视频、Zoom 等再试', 5000);
    else toast('未获得摄像头权限：点地址栏左侧的图标，把「摄像头」改成允许后刷新', 6000);
    return;
  }
  ui.camVideo.srcObject = G.stream;
  ui.camCard.classList.add('show');
  setCamResult('loading');
  try { await ui.camVideo.play(); } catch {}
  try {
    G.rec = await recP;
  } catch (err) {
    console.error(err);
    G.recP = null;
    G.busy = false;
    stopGesture();
    toast('手势模型加载失败，请检查网络', 4000);
    return;
  }
  G.busy = false;
  if (!G.stream) return;
  Object.assign(G, { on: true, cand: null, count: 0, px: null, ppx: null });
  setGestureUI('on');
  setCamResult(V.open ? 'paused' : 'none');
}

function stopGesture() {
  G.on = false;
  G.held = false;
  setAim(null);
  G.stream?.getTracks().forEach((t) => t.stop());
  G.stream = null;
  ui.camVideo.srcObject = null;
  ui.camCard.classList.remove('show');
  setGestureUI('off');
}

//CDN 加载 GestureRecognizer，GPU 不可用时退回 CPU
async function createRecognizer() {
  let mod;
  try { mod = await import('@mediapipe/tasks-vision'); } catch { mod = await import(`${MP_BASE}/+esm`); }
  const lib = mod.FilesetResolver ? mod : mod.default;
  const files = await lib.FilesetResolver.forVisionTasks(`${MP_BASE}/wasm`);
  const make = (delegate) => lib.GestureRecognizer.createFromOptions(files, { baseOptions: { modelAssetPath: MP_MODEL, delegate }, runningMode: 'VIDEO', numHands: 1 });
  try { return await make('GPU'); } catch { return await make('CPU'); }
}

function setGestureUI(mode) {
  ui.gestureBtn.textContent = mode === 'on' ? '◉ 关闭手势' : '◎ 开启手势';
  ui.gestureBtn.classList.toggle('active', mode === 'on');
  ui.gestureBtn.classList.toggle('busy', mode === 'loading');
  updateGestureStatus(mode);
}

function updateGestureStatus(mode = G.on ? 'on' : G.busy ? 'loading' : 'off') {
  ui.gStatus.textContent = mode === 'loading' ? '手势模型加载中…'
    : V.open && mode === 'on' ? (G.held ? '松开手指放回照片' : '点击空白处返回')
    : mode === 'on' ? '手势控制中 · 移动手掌旋转 · 捏住看照片'
    : GESTURE_IDLE;
}

function setCamResult(kind) {
  if (G.kind === kind) return;
  G.kind = kind;
  const [icon, text] = CAM_TEXT[kind];
  ui.camResult.innerHTML = `${icon}<span>${text}</span>`;
}

//约 30fps 识别一次；查看照片时只认捏合（松开即放回）
function updateGesture(now) {
  if (!G.on || !G.rec) return;
  const vid = ui.camVideo;
  if (now - G.lastTs < 33 || vid.readyState < 2 || vid.currentTime === G.lastVT) return;
  G.lastTs = now;
  G.lastVT = vid.currentTime;
  let res;
  try { res = G.rec.recognizeForVideo(vid, now); } catch { return; }
  onGesture(res, now);
}

function onGesture(res, now) {
  const lm = res.landmarks?.[0];
  if (!lm) {
    //捏住看照片时手短暂丢失不算松开，连续约 0.2 秒没有手才放回
    if (G.held && ++G.rel >= 6) release();
    setCamResult(V.open ? (G.held ? 'paused' : 'viewing') : 'none');
    Object.assign(G, { cand: null, count: 0, px: null, pf: 0, pinching: G.held });
    setAim(null);
    return;
  }
  const top = res.gestures?.[0]?.[0];
  //捏合：拇指尖和食指尖靠近（相对手掌大小），且食指没有握进掌心，用来和握拳区分；捏住后只看两指距离
  const d = (a, b) => Math.hypot((lm[a].x - lm[b].x) * 1.333, lm[a].y - lm[b].y);
  const span = d(0, 9) || 1e-3, gap = d(4, 8) / span;
  const ready = d(8, 0) > d(5, 0) * 1.15 && !(top?.categoryName === 'Closed_Fist' && top.score > 0.5) && gap < 0.6;
  const pinch = G.held ? gap < 0.38 : ready && gap < (G.pinching ? 0.38 : 0.26);
  G.pf = pinch ? G.pf + 1 : 0;
  if (!pinch) G.pinching = false;
  //捏住时打开对准的照片，两指松开（连续两帧）就放回
  if (G.held) {
    G.rel = pinch ? 0 : G.rel + 1;
    if (G.rel >= 2) release();
  }
  if (ready || V.open) {
    moveCursor(lm);
    if (!V.open && G.pf >= 2 && !G.pinching && now > G.pcool && G.aim) {
      Object.assign(G, { pinching: true, held: true, rel: 0, pcool: now + 300 });
      const p = G.aim;
      setAim(null);
      openViewer(p);
    }
    setCamResult(V.open ? (G.held ? 'paused' : 'viewing') : pinch ? 'pinch' : 'aim');
    Object.assign(G, { cand: null, count: 0, px: null });
    return;
  }
  setAim(null);
  //识别结果：分数 > 0.6；None 时用伸直手指数兜底
  let kind = null;
  if (top?.categoryName === 'Open_Palm' && top.score > 0.6) kind = 'open';
  else if (top?.categoryName === 'Closed_Fist' && top.score > 0.6) kind = 'fist';
  else if (!top || top.categoryName === 'None') {
    const n = countFingers(lm);
    kind = n >= 4 ? 'open' : n <= 1 ? 'fist' : null;
  }
  setCamResult(kind || 'hand');
  if (kind === G.cand) G.count++;
  else { G.cand = kind; G.count = kind ? 1 : 0; }
  if (kind && G.count >= 8 && now > G.cool) {
    const want = kind === 'open' ? 'chaos' : 'formed';
    if (S.target !== want) { setState(want); G.cool = now + 800; }
  }
  //手掌中心水平位移 → 旋转角速度；镜像校正：手往自己右边移，树的正面也往右转
  const px = 1 - (lm[0].x + lm[5].x + lm[9].x + lm[13].x + lm[17].x) / 5;
  if (G.px === null) { G.px = G.ppx = px; return; }
  G.px += (px - G.px) * 0.35;
  const dx = G.px - G.ppx;
  G.ppx = G.px;
  const DEAD = 0.004;
  if (Math.abs(dx) > DEAD) {
    const vel = ((dx - Math.sign(dx) * DEAD) * 4.2) / 0.033;
    S.extraVel = lerp(S.extraVel, clamp(vel, -5, 5), 0.6);
  }
}

//松开手指：放回正在看的照片
function release() {
  G.held = false;
  G.rel = 0;
  closeViewer();
}

//捏合点（拇指尖与食指尖中点）映射到屏幕，镜像校正；取画面中间 70% 作为可达范围
function moveCursor(lm) {
  const mx = 1 - (lm[4].x + lm[8].x) / 2, my = (lm[4].y + lm[8].y) / 2;
  const x = clamp((mx - 0.15) / 0.7, 0, 1) * innerWidth, y = clamp((my - 0.12) / 0.7, 0, 1) * innerHeight;
  if (G.cx === null) { G.cx = x; G.cy = y; }
  G.cx += (x - G.cx) * 0.5;
  G.cy += (y - G.cy) * 0.5;
  ui.handCursor.style.transform = `translate(${G.cx}px, ${G.cy}px)`;
  ui.handCursor.classList.add('show');
  ui.handCursor.classList.toggle('pinch', G.pf > 0);
  if (!V.open) setAim(nearestPhoto(G.cx, G.cy));
}

//选中的照片（发光提示）；null 时隐藏光标
function setAim(p) {
  G.aim = p;
  if (p) return;
  G.cx = null;
  ui.handCursor?.classList.remove('show', 'pinch');
}

//光标下的照片；没有正好压住时取屏幕上最近、且不在树背后的那张
function nearestPhoto(x, y) {
  setRay(x, y);
  const hit = pickPhoto();
  if (hit) return hit;
  let best = null, bd = Infinity;
  for (const p of photos) {
    if (!p.mesh.visible || !p.pickable) continue;
    const r = screenRect(p);
    p.mesh.getWorldPosition(_v);
    const back = S.P < 0.5 && _v.x * camera.position.x + _v.z * camera.position.z < 0;
    const dist = Math.hypot(r.x - x, r.y - y) + (back ? 400 : 0);
    if (dist < bd) { bd = dist; best = p; }
  }
  return best;
}

function countFingers(lm) {
  const d = (a, b) => Math.hypot((lm[a].x - lm[b].x) * 1.333, lm[a].y - lm[b].y);
  let n = 0;
  for (const [tip, pip] of [[8, 6], [12, 10], [16, 14], [20, 18]]) if (d(tip, 0) > d(pip, 0) * 1.12) n++;
  if (d(4, 9) > d(3, 9) * 1.1 && d(4, 17) > d(2, 17)) n++;
  return n;
}
