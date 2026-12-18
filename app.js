// Inti numerik sistem Robertson: Euler, RK4 (eksplisit) dan Backward Euler + Newton (implisit). Tanpa library.
const f = y => [-0.04 * y[0] + 1e4 * y[1] * y[2],
                 0.04 * y[0] - 1e4 * y[1] * y[2] - 3e7 * y[1] * y[1],
                 3e7 * y[1] * y[1]];
const jac = y => [[-0.04, 1e4 * y[2], 1e4 * y[1]],
                  [0.04, -1e4 * y[2] - 6e7 * y[1], -1e4 * y[1]],
                  [0, 6e7 * y[1], 0]];
const LIMIT = 1e6;                       // |y| di atas ini dianggap meledak
const bad = y => !y.every(Number.isFinite) || Math.max(...y.map(Math.abs)) > LIMIT;

function solve3(A, b) {                  // eliminasi Gauss dengan pivoting parsial
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < 3; c++) {
    let p = c; for (let r = c + 1; r < 3; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < 3; r++) { const m = M[r][c] / M[c][c]; for (let k = c; k < 4; k++) M[r][k] -= m * M[c][k]; }
  }
  const x = [0, 0, 0];
  for (let r = 2; r >= 0; r--) { let s = M[r][3]; for (let k = r + 1; k < 3; k++) s -= M[r][k] * x[k]; x[r] = s / M[r][r]; }
  return x;
}

// step: fungsi (y,h) -> {y, nfev}. Berhenti jika meledak. Mengembalikan jejak (disampel) + statistik.
function run(step, h, T, maxPts = 1500) {
  const n = Math.round(T / h), every = Math.max(1, Math.floor(n / maxPts));
  let y = [1, 0, 0], nfev = 0, t0 = performance.now();
  const ts = [0], ys = [y.slice()];
  let blowT = null, steps = 0;
  for (let i = 1; i <= n; i++) {
    const r = step(y, h); y = r.y; nfev += r.nfev; steps = i;
    if (bad(y)) { blowT = i * h; ts.push(blowT); ys.push(y.slice()); break; }
    if (i % every === 0 || i === n) { ts.push(i * h); ys.push(y.slice()); }
  }
  return { ts, ys, steps, nfev, ms: performance.now() - t0, blowT, yEnd: blowT === null ? y : null };
}

const euler = (y, h) => { const k = f(y); return { y: y.map((v, i) => v + h * k[i]), nfev: 1 }; };
const rk4 = (y, h) => {
  const add = (a, b, s) => a.map((v, i) => v + s * b[i]);
  const k1 = f(y), k2 = f(add(y, k1, h / 2)), k3 = f(add(y, k2, h / 2)), k4 = f(add(y, k3, h));
  return { y: y.map((v, i) => v + h * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6), nfev: 4 };
};
const backwardEuler = (yn, h) => {       // selesaikan F(y) = y - yn - h f(y) = 0 dengan Newton: (I - hJ) d = -F
  let y = yn.slice(), nfev = 0;
  for (let it = 0; it < 30; it++) {
    const fy = f(y); nfev++;
    const F = y.map((v, i) => v - yn[i] - h * fy[i]), J = jac(y);
    const A = J.map((r, i) => r.map((v, j) => (i === j ? 1 : 0) - h * v));
    const d = solve3(A, F.map(v => -v)); y = y.map((v, i) => v + d[i]);
    if (Math.max(...d.map(Math.abs)) < 1e-12) break;
  }
  return { y, nfev };
};

// Nilai eigen Jacobian: det J = 0 (kekekalan massa), jadi dua sisanya akar λ² − tr·λ + M = 0.
function eig(y) {
  const J = jac(y), tr = J[0][0] + J[1][1] + J[2][2];
  const M = (J[0][0] * J[1][1] - J[0][1] * J[1][0]) + (J[0][0] * J[2][2] - J[0][2] * J[2][0]) + (J[1][1] * J[2][2] - J[1][2] * J[2][1]);
  const D = tr * tr - 4 * M, re = D >= 0 ? [(tr + Math.sqrt(D)) / 2, (tr - Math.sqrt(D)) / 2] : [tr / 2, tr / 2];
  const a = re.map(Math.abs).sort((p, q) => q - p);
  return { max: a[0], min: a[1], S: a[0] / a[1], hMax: 2 / a[0] };
}

function interp(ref, t, key) {
  const T = ref.t; let lo = 0, hi = T.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; T[m] <= t ? lo = m : hi = m; }
  const w = (t - T[lo]) / (T[hi] - T[lo]); return ref[key][lo] * (1 - w) + ref[key][hi] * w;
}

if (typeof module !== 'undefined') module.exports = { run, euler, rk4, backwardEuler, eig, interp, f, jac };
