// Bake an orthographic turntable of the sculpted head for the Canvas battle renderer.
// Run from the repo root with GERSANG_ART_NODE pointing to the node_modules containing sharp.
const sharp = require(process.env.GERSANG_ART_NODE + '/sharp');

const SIZE = 112;
const COLUMNS = 8;
const VIEWS = 32;
const TAU = Math.PI * 2;
const clay = [];
const red = [172, 51, 27], bright = [220, 85, 36], dark = [94, 30, 24];
const gold = [232, 162, 74], bone = [248, 217, 153], ink = [48, 21, 21];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => a.map(v => v / Math.hypot(...a));
const sub = (a, b) => a.map((v, i) => v - b[i]);
const along = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const basis = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

function ellipsoid(center, radii, color, axis = basis) {
  clay.push({ center, axis, radii, color });
}

function stroke(points, widths, color, flatness = 1) {
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const vector = sub(b, a);
    const direction = norm(vector);
    const across = norm(cross(direction, Math.abs(direction[2]) > .9 ? basis[1] : basis[2]));
    const up = cross(across, direction);
    for (let j = 0; j <= 4; j++) {
      const t = j / 4, w = widths[i] + (widths[i + 1] - widths[i]) * t;
      ellipsoid(along(a, b, t), [Math.hypot(...vector) / 6 + w * .63, w, w * flatness],
        color, [direction, across, up]);
    }
  }
}

ellipsoid([-.22, 0, -.10], [.82, .64, .68], dark);
ellipsoid([.11, 0, .05], [.75, .64, .57], red);
ellipsoid([.70, 0, .19], [.83, .43, .29], bright);
ellipsoid([1.31, 0, .09], [.37, .39, .22], red);
ellipsoid([.81, 0, -.29], [.68, .38, .16], dark);
ellipsoid([.83, 0, -.35], [.66, .35, .105], bright);
ellipsoid([.94, 0, -.20], [.53, .26, .085], ink);
ellipsoid([.35, 0, .51], [.43, .22, .12], gold);

for (const side of [-1, 1]) {
  const p = (x, y, z) => [x, y * side, z];
  ellipsoid(p(.21, .51, -.12), [.52, .25, .30], bright);
  ellipsoid(p(1.43, .29, .21), [.13, .10, .06], ink);
  ellipsoid(p(.36, .568, .19), [.28, .102, .166], ink);
  ellipsoid(p(.39, .638, .197), [.17, .061, .092], gold);
  ellipsoid(p(.44, .687, .201), [.052, .022, .071], ink);
  ellipsoid(p(.457, .704, .233), [.019, .009, .022], bone);
  stroke([p(.66, .48, .31), p(.34, .61, .34), p(.01, .61, .44)], [.075, .108, .023], red, .77);
  stroke([p(.00, .36, .53), p(-.35, .47, .83), p(-.53, .54, 1.10), p(-.55, .67, 1.43)],
    [.163, .136, .094, .018], gold);
  stroke([p(-.40, .51, .94), p(-.65, .60, 1.06), p(-.83, .65, 1.25)], [.082, .065, .014], gold);
  stroke([p(.34, .48, -.12), p(-.09, .72, -.17), p(-.70, .88, .01), p(-1.25, .86, .51)],
    [.105, .167, .105, .018], bright, .68);
  stroke([p(-.04, .49, .29), p(-.56, .68, .36), p(-1.26, .63, .49)],
    [.20, .145, .018], red, .76);
  stroke([p(-.29, .41, -.34), p(-.69, .60, -.42), p(-1.21, .71, -.22)],
    [.178, .121, .014], dark, .75);
  stroke([p(1.24, .29, -.02), p(1.10, .55, -.16), p(.83, .78, -.19), p(.53, .92, -.09)],
    [.046, .039, .030, .013], gold);
  for (const x of [.66, .95, 1.15]) {
    stroke([p(x, .30, -.092), p(x - .03, .32, -.235)], [.05, .013], bone);
  }
}
stroke([[-.28, 0, .53], [-.73, 0, .68], [-1.37, 0, .82]], [.20, .13, .02], dark, .75);

function renderAngle(pixels, index) {
  const angle = index * TAU / VIEWS, elevation = .49;
  const right = [Math.cos(angle), -Math.sin(angle), 0];
  const camera = [Math.sin(angle) * Math.cos(elevation), Math.cos(angle) * Math.cos(elevation), Math.sin(elevation)];
  const up = cross(right, camera);
  const light = norm(camera.map((v, i) => v * .66 + up[i] * .82 - right[i] * .43));
  const resolution = SIZE / 4.05;
  const depth = new Float32Array(SIZE * SIZE).fill(-Infinity);
  const tileX = index % COLUMNS * SIZE, tileY = Math.floor(index / COLUMNS) * SIZE;
  for (const { center, axis, radii, color } of clay) {
    const cx = dot(center, right), cy = dot(center, up);
    const projectedRadius = vector => Math.hypot(...axis.map((a, i) => radii[i] * dot(a, vector)));
    const rx = projectedRadius(right), ry = projectedRadius(up);
    const minX = Math.max(0, Math.floor((cx - rx) * resolution + SIZE / 2));
    const maxX = Math.min(SIZE - 1, Math.ceil((cx + rx) * resolution + SIZE / 2));
    const minY = Math.max(0, Math.floor((.16 - cy - ry) * resolution + SIZE / 2));
    const maxY = Math.min(SIZE - 1, Math.ceil((.16 - cy + ry) * resolution + SIZE / 2));
    const project = (vector, power = 1) => axis.map((a, i) => dot(a, vector) / radii[i] ** power);
    const dir = project(camera), screenX = project(right), screenY = project(up);
    const origin = project(center.map(v => -v));
    const lightDirection = project(light);
    const a = dot(dir, dir);
    for (let y = minY; y <= maxY; y++) {
      const py = (SIZE / 2 - y - .5) / resolution + .16;
      for (let x = minX; x <= maxX; x++) {
        const px = (x + .5 - SIZE / 2) / resolution;
        const q = origin.map((v, i) => v + px * screenX[i] + py * screenY[i]);
        const b = dot(q, dir), c = dot(q, q) - 1;
        const discriminant = b * b - a * c;
        if (discriminant <= 0) continue;
        const t = (-b + Math.sqrt(discriminant)) / a;
        const pixel = y * SIZE + x;
        if (t <= depth[pixel]) continue;
        depth[pixel] = t;
        const normal = q.map((v, i) => (v + t * dir[i]) / radii[i]);
        const normalLength = Math.hypot(...normal);
        const diffuse = Math.max(0, dot(q.map((v, i) => v + t * dir[i]), lightDirection) / normalLength);
        const rim = Math.sqrt(discriminant) / normalLength;
        const grain = Math.sin((px + t * .37) * 111) * Math.sin((py - t * .41) * 83);
        const shading = (.43 + .68 * diffuse + grain * .075) * (.68 + .32 * Math.min(1, rim * 3));
        const offset = ((tileY + y) * SIZE * COLUMNS + tileX + x) * 4;
        for (let k = 0; k < 3; k++) pixels[offset + k] = Math.min(255, color[k] * shading + diffuse ** 7 * (k === 2 ? 15 : 31));
        pixels[offset + 3] = Math.min(255, rim * 1550);
      }
    }
  }
}

async function main() {
  const width = SIZE * COLUMNS, height = SIZE * (VIEWS / COLUMNS);
  const pixels = Buffer.alloc(width * height * 4);
  for (let frame = 0; frame < VIEWS; frame++) renderAngle(pixels, frame);
  await sharp(pixels, { raw: { width, height, channels: 4 } })
    .webp({ quality: 91, alphaQuality: 96 })
    .toFile('assets/ink/effects/fire-dragon-turntable.webp');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
