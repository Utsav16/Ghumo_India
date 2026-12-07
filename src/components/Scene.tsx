// The moving Indian landscape behind every page: the Himalaya far away, a skyline of India's monuments (the Taj Mahal,
// Qutub Minar, Hawa Mahal, a Rajasthani fort, India Gate, a South Indian temple tower, chhatris), and in front the
// palms, ghats, a Kochi fishing net and a houseboat on the backwaters. Clouds, birds, kites and a train pass by.
// Each band is a 1600-wide tile drawn three times; CSS slides it by one tile, so it loops without a seam.
// Colours come from CSS (they follow the season); motion stops for readers who ask for less (see scene.css).
const W = 1600;
const f = (n: number) => Math.round(n * 10) / 10;
const rect = (x: number, y: number, w: number, h: number) => `M${f(x)},${f(y)}h${f(w)}v${f(h)}h${f(-w)}Z`;
const poly = (pts: Array<[number, number]>) => 'M' + pts.map(([x, y]) => f(x) + ',' + f(y)).join('L') + 'Z';
/** An onion dome standing on (cx, y): r is half its base, h its height. */
const dome = (cx: number, y: number, r: number, h: number) =>
  `M${f(cx - r)},${f(y)}C${f(cx - r * 1.3)},${f(y - h * 0.5)} ${f(cx - r * 0.5)},${f(y - h * 0.86)} ${f(cx)},${f(y - h)}`
  + `C${f(cx + r * 0.5)},${f(y - h * 0.86)} ${f(cx + r * 1.3)},${f(y - h * 0.5)} ${f(cx + r)},${f(y)}Z`;
const circle = (cx: number, cy: number, r: number) => `M${f(cx - r)},${f(cy)}a${f(r)},${f(r)} 0 1,0 ${f(2 * r)},0a${f(r)},${f(r)} 0 1,0 ${f(-2 * r)},0Z`;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/** A jagged mountain ridge whose two ends meet, so it tiles; snow on the higher peaks. */
function ridge(seed: number, base: number, amp: number, snowAbove: number) {
  const r = rng(seed);
  const n = 20;
  const ys = Array.from({ length: n }, () => base - amp * (0.25 + 0.75 * Math.pow(r(), 1.6)));
  ys.push(ys[0]);
  const pts: Array<[number, number]> = [[0, 400]];
  const snow: string[] = [];
  ys.forEach((y, i) => {
    const x = (i * W) / n;
    if (i > 0) { // a smaller step between peaks
      const px = ((i - 0.5) * W) / n;
      pts.push([px, (ys[i - 1] + y) / 2 + amp * 0.12 * (r() + 0.3)]);
    }
    pts.push([x, y]);
    if (y < snowAbove && i < n) {
      const prev = ys[i - 1 < 0 ? n - 1 : i - 1], next = ys[i + 1];
      const dx = W / n / 2;
      const ly = y + (prev - y) * 0.3, ry = y + (next - y) * 0.3;
      snow.push(poly([[x - dx * 0.3, ly], [x, y], [x + dx * 0.3, ry], [x + dx * 0.16, ry + 5], [x + 2, Math.max(ly, ry) - 1], [x - dx * 0.14, ly + 6]]));
    }
  });
  pts.push([W, 400]);
  return { land: poly(pts), snow: snow.join('') };
}

const ground = (x: number) => 330 + 8 * Math.sin((2 * Math.PI * x) / 800) + 4 * Math.sin((2 * Math.PI * x) / 320 + 1.3);

function taj(x: number, b: number) {
  const d = [rect(x - 112, b - 10, 224, 10), rect(x - 60, b - 72, 120, 62), rect(x - 24, b - 86, 48, 14), rect(x - 27, b - 96, 54, 10),
    dome(x, b - 96, 27, 64), rect(x - 1.5, b - 176, 3, 18), dome(x - 46, b - 72, 9, 16), dome(x + 46, b - 72, 9, 16)];
  for (const m of [x - 104, x + 104]) d.push(rect(m - 4, b - 124, 8, 114), rect(m - 6, b - 90, 12, 3), rect(m - 6, b - 110, 12, 3), dome(m, b - 124, 6, 12));
  return d.join('');
}
function qutub(x: number, b: number) {
  const h = 196, d = [poly([[x - 13, b], [x - 6, b - h], [x + 6, b - h], [x + 13, b]])];
  for (const t of [0.32, 0.56, 0.76, 0.92]) { const half = 13 - 7 * t + 4; d.push(rect(x - half, b - h * t - 3, half * 2, 5)); }
  d.push(dome(x, b - h, 6, 12));
  return d.join('');
}
function hawaMahal(x: number, b: number) {
  const d: string[] = [];
  [130, 108, 86, 64, 42].forEach((w, i) => {
    const top = b - 20 * (i + 1);
    d.push(rect(x - w / 2, top, w, 20));
    for (let cx = x - w / 2 + 6; cx <= x + w / 2 - 5; cx += 12) d.push(dome(cx, top, 5, 9));
  });
  return d.join('');
}
function fort(x: number, b: number) {
  const d = [`M${x - 200},${b}C${x - 150},${b - 30} ${x - 140},${b - 62} ${x - 110},${b - 64}L${x + 110},${b - 64}C${x + 140},${b - 62} ${x + 150},${b - 30} ${x + 200},${b}Z`,
    rect(x - 112, b - 112, 224, 50)];
  for (let cx = x - 112; cx < x + 110; cx += 14) d.push(rect(cx, b - 118, 8, 6));
  for (const t of [x - 96, x - 22, x + 72]) d.push(rect(t - 13, b - 134, 26, 72), dome(t, b - 134, 10, 12));
  d.push(rect(x - 50, b - 148, 58, 36));
  for (let cx = x - 42; cx <= x + 2; cx += 14) d.push(dome(cx, b - 148, 6, 10));
  return d.join('');
}
function indiaGate(x: number, b: number) {
  return [rect(x - 38, b - 104, 76, 104), `M${x - 15},${b}L${x - 15},${b - 50}A15,15 0 0 1 ${x + 15},${b - 50}L${x + 15},${b}Z`,
    rect(x - 30, b - 116, 60, 12), dome(x, b - 116, 12, 14)].join('');
}
function gopuram(x: number, b: number) {
  const d = [rect(x - 48, b - 24, 96, 24)];
  let w = 92, y = b - 24;
  for (let i = 0; i < 6; i++) { const w2 = w - 8; d.push(poly([[x - w / 2, y], [x - w2 / 2, y - 18], [x + w2 / 2, y - 18], [x + w / 2, y]])); y -= 18; w = w2; }
  d.push(`M${x - w / 2 - 4},${y}C${x - w / 2 - 4},${y - 16} ${x + w / 2 + 4},${y - 16} ${x + w / 2 + 4},${y}Z`);
  for (let i = -2; i <= 2; i++) d.push(rect(x + i * 8 - 1.5, y - 20, 3, 9));
  return d.join('');
}
function chhatri(x: number, b: number, s = 1) {
  const d = [rect(x - 16 * s, b - 6 * s, 32 * s, 6 * s)];
  for (const px of [-12, -4, 4, 12]) d.push(rect(x + px * s - 1.2 * s, b - 26 * s, 2.4 * s, 20 * s));
  d.push(rect(x - 16 * s, b - 29 * s, 32 * s, 3 * s), dome(x, b - 29 * s, 14 * s, 18 * s));
  return d.join('');
}
const tree = (x: number, b: number, r: number) => rect(x - 1.5, b - r * 1.4, 3, r * 1.4) + circle(x, b - r * 2, r);

function midLayer() {
  const pts: Array<[number, number]> = [[0, 400]];
  for (let x = 0; x <= W; x += 20) pts.push([x, ground(x)]);
  pts.push([W, 400]);
  const at = (x: number) => ground(x) + 4;
  const solid = [taj(220, at(220)), qutub(470, at(470)), hawaMahal(650, at(650)), fort(905, at(905)), gopuram(1335, at(1335)),
    chhatri(1478, at(1478)), chhatri(1524, at(1524), 0.8), chhatri(1440, at(1440), 0.7)];
  const r = rng(7);
  for (const x of [40, 90, 340, 380, 560, 760, 1060, 1210, 1250, 1580]) solid.push(tree(x, at(x), 7 + r() * 7));
  return { ground: poly(pts), solid: solid.join(''), gate: indiaGate(1130, at(1130)) };
}

function palm(x: number, b: number, h: number, lean: number) {
  const tx = x + lean, ty = b - h;
  let fronds = '';
  for (const a of [-170, -140, -112, -80, -52, -24, 4]) {
    const rad = (a * Math.PI) / 180, L = h * 0.42;
    const ex = tx + Math.cos(rad) * L, ey = ty + Math.sin(rad) * L * 0.6 + L * 0.45;
    const cx = tx + Math.cos(rad) * L * 0.5, cy = ty + Math.sin(rad) * L * 0.7 - L * 0.1;
    fronds += `M${f(tx)},${f(ty)}Q${f(cx)},${f(cy)} ${f(ex)},${f(ey)}`;
  }
  return { trunk: `M${f(x)},${f(b)}Q${f(x + lean * 0.15)},${f(b - h * 0.55)} ${f(tx)},${f(ty)}`, fronds };
}
const bank = (x1: number, x2: number) => `M${x1},380C${x1 + (x2 - x1) * 0.2},352 ${x1 + (x2 - x1) * 0.8},352 ${x2},380Z`;
const shikhara = (x: number, b: number, w: number, h: number) =>
  `M${x - w},${b}L${x - w},${b - h * 0.32}C${x - w * 0.95},${b - h * 0.74} ${x - w * 0.36},${b - h * 0.96} ${x},${b - h}`
  + `C${x + w * 0.36},${b - h * 0.96} ${x + w * 0.95},${b - h * 0.74} ${x + w},${b - h * 0.32}L${x + w},${b}Z` + rect(x - 1.2, b - h - 10, 2.4, 10);

function nearLayer() {
  const land = [bank(-40, 230), bank(450, 720), bank(1370, 1640), rect(690, 334, 230, 46)];
  for (let i = 0; i <= 6; i++) land.push(rect(680 + i * 8, 334 + i * 6, 250 - i * 16, 6)); // the ghats' steps
  land.push(shikhara(745, 334, 22, 64), shikhara(860, 334, 15, 44), rect(800, 312, 3, 22), 'M803,312L822,317L803,322Z');
  // a houseboat is drawn separately, so it can rock
  const palms = [palm(40, 362, 128, 18), palm(120, 360, 104, -14), palm(190, 366, 86, 10), palm(520, 362, 140, -20), palm(600, 360, 112, 16),
    palm(1430, 362, 120, 14), palm(1510, 358, 140, -18), palm(1580, 366, 96, 12)];
  // a Chinese fishing net (Kochi): poles over the water, the net hanging from their tip
  const net = 'M1385,372L1290,292M1405,372L1290,292M1290,292L1248,356M1290,292L1318,360M1248,356Q1283,372 1318,360M1290,292L1416,330';
  return { land: land.join(''), trunks: palms.map((p) => p.trunk).join(''), fronds: palms.map((p) => p.fronds).join(''), net };
}

const FAR2 = ridge(11, 250, 150, 175);
const FAR = ridge(29, 300, 120, 225);
const MID = midLayer();
const NEAR = nearLayer();
const SHINE = Array.from({ length: 26 }, (_, i) => rect((i * 197) % W, 380 + ((i * 7) % 16), 30 + ((i * 13) % 50), 1.6)).join('');

function Tiled({ id, className, children }: { id: string; className: string; children: React.ReactNode }) {
  return (
    <div className={'scene-band ' + className}>
      <svg viewBox={`0 0 ${W * 3} 400`} preserveAspectRatio="xMinYMax meet">
        <defs><g id={id}>{children}</g></defs>
        <use href={'#' + id} x={0} /><use href={'#' + id} x={W} /><use href={'#' + id} x={W * 2} />
      </svg>
    </div>
  );
}

const cloud = (s: number) => circle(40 * s, 30 * s, 22 * s) + circle(72 * s, 22 * s, 28 * s) + circle(106 * s, 32 * s, 20 * s) + rect(18 * s, 30 * s, 110 * s, 22 * s);

export function Scene() {
  return (
    <div className="scene" aria-hidden="true">
      <div className="scene-sun" />
      {[1, 0.7, 1.2, 0.85].map((s, i) => (
        <svg key={i} className={'scene-cloud c' + i} viewBox="0 0 140 60"><path d={cloud(s)} /></svg>
      ))}
      <svg className="scene-birds" viewBox="0 0 120 50">
        {[[10, 20], [28, 12], [44, 24], [62, 8], [80, 18], [98, 26]].map(([x, y], i) => (
          <path key={i} className={'bird b' + (i % 3)} d={`M${x - 7},${y}Q${x - 3},${y - 5} ${x},${y}Q${x + 3},${y - 5} ${x + 7},${y}`} />
        ))}
      </svg>
      <svg className="scene-kite k0" viewBox="0 0 40 90"><path className="kite" d="M20,2L34,18L20,40L6,18Z" /><path className="kite-tail" d="M20,40C26,52 14,60 20,72C26,80 18,86 22,90" /></svg>
      <svg className="scene-kite k1" viewBox="0 0 40 90"><path className="kite" d="M20,2L34,18L20,40L6,18Z" /><path className="kite-tail" d="M20,40C14,52 26,60 20,72C14,80 22,86 18,90" /></svg>
      <Tiled id="scene-far2" className="far2"><path className="ls-far2" d={FAR2.land} /><path className="ls-snow" d={FAR2.snow} /></Tiled>
      <Tiled id="scene-far" className="far"><path className="ls-far" d={FAR.land} /><path className="ls-snow" d={FAR.snow} /></Tiled>
      <Tiled id="scene-mid" className="mid">
        <path className="ls-mid" d={MID.ground} /><path className="ls-mid" d={MID.solid} /><path className="ls-mid" fillRule="evenodd" d={MID.gate} />
      </Tiled>
      <div className="scene-rail">
        <svg className="scene-train" viewBox="0 0 420 40">
          <path className="train" d={'M8,14h62q10,0 12,10v8h-74z' + [0, 1, 2, 3, 4].map((i) => rect(86 + i * 66, 12, 62, 20)).join('') + 'M28,14l6,-8M40,14l-6,-8'} />
          <path className="train-win" d={[0, 1, 2, 3, 4].flatMap((i) => [0, 1, 2, 3, 4].map((j) => rect(92 + i * 66 + j * 11, 16, 7, 6))).join('') + rect(14, 17, 12, 6)} />
          <path className="train" d={Array.from({ length: 12 }, (_, i) => circle(16 + i * 33, 34, 3.5)).join('')} />
        </svg>
      </div>
      <Tiled id="scene-near" className="near">
        <rect className="ls-water" x={0} y={372} width={W} height={28} />
        <path className="ls-shine" d={SHINE} />
        <path className="ls-near" d={NEAR.land} />
        <path className="ls-trunk" d={NEAR.trunks} /><path className="ls-frond" d={NEAR.fronds} /><path className="ls-net" d={NEAR.net} />
      </Tiled>
      <svg className="scene-boat" viewBox="0 0 200 60">
        <path className="ls-near" d="M12,40Q100,66 188,40Q196,32 200,22Q186,36 168,38L32,38Q14,36 0,22Q4,32 12,40Z" />
        <path className="ls-near" d="M40,38C48,8 152,8 160,38Z" /><path className="boat-rib" d="M70,36C74,16 126,16 130,36M100,14V36" />
      </svg>
    </div>
  );
}
