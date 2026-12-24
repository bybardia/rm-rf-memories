// Real distance between bird outlines on screen, in 1080p pixels. Uses the same wing shape as the shader.
const FOV = Math.tan((35 * Math.PI) / 360);
const UV = []; for (let i = -10; i <= 10; i++) { const s = i / 10; for (const v of [-0.5, 0, 0.5]) UV.push([s, v, 0]); } for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) UV.push([s, -0.5 + i / 8, 1]);
const st = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
function local(s, v, body, a1, a2, fo) {
  if (body) { const tl = 1 - st(-0.5, -0.2, v), hd = st(0.12, 0.34, v), w = 0.078 * Math.sqrt(Math.max(0.02, 1 - 3.4 * (v - 0.02) ** 2)) * (1 - 0.3 * hd) * (1 - tl) + tl * 0.13; return [v * 1.02 + 0.06 - tl * Math.abs(s) * 0.24 + tl * 0.06, 0.03 * (1 - s * s), s * w]; }
  const u = Math.abs(s), inn = Math.min(u, 0.4) * 1.28, out = Math.max(u - 0.4, 0) * 1.28 * (1 - 0.45 * fo), lead = 0.17 + 0.56 * u - 1.16 * u * u - fo * (0.25 * u + 0.75 * u * u), ch = 0.37 * Math.max(0, 1 - u) ** 0.55 * (1 - 0.35 * u);
  return [lead - ch * (v + 0.5), inn * Math.sin(a1) + out * Math.sin(a2), Math.sign(s) * (inn * Math.cos(a1) + out * Math.cos(a2))];
}
export function outlines(A, THREE, t) {
  const c = A.default.cam(t), cam = new THREE.PerspectiveCamera(35, 16 / 9, 0.05, 200); cam.position.set(...c.pos); cam.lookAt(...c.target); cam.updateMatrixWorld(); const M = new THREE.Matrix4(), p = new THREE.Vector3();
  return Array.from({ length: A.BIRDS }, (_, i) => { const f = A.flight(i, t); if (f.on < 0.4 || f.gone) return null; A.birdMatrix(M, f); return UV.map(([s, v, b]) => { p.set(...local(s, v, b, f.a1, f.a2, f.fold)).applyMatrix4(M).project(cam); return [(p.x + 1) * 960, (1 - p.y) * 540]; }); });
}
export const gap = (a, b) => { let m = 1e9; for (const p of a) for (const q of b) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
