// Starts Vite and the headless shell, and refuses to continue unless WebGL is running on the NVIDIA GPU.
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1').replaceAll('%20', ' ');
function shell() { const base = join(process.env.LOCALAPPDATA, 'ms-playwright'); for (const d of readdirSync(base).filter((x) => x.startsWith('chromium_headless_shell-')).sort().reverse()) { const p = join(base, d, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe'); if (existsSync(p)) return p; } throw new Error('headless shell not found'); }
export async function open(w = 1920, h = 1080, { player = false } = {}) {
  const server = await createServer({ root, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null } }); await server.listen(); const port = server.httpServer.address().port;
  const browser = await chromium.launch({ executablePath: shell(), args: ['--force_high_performance_gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', ...(player ? ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] : [])] }); const page = await browser.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /shader|GL|THREE/i.test(m.text()))) errors.push(m.text().slice(0, 1500)); });
  const close = async () => { await browser.close(); await server.close(); };
  try { await page.goto(`http://127.0.0.1:${port}/?${player ? '' : 'bare&'}w=${w}&h=${h}&t=0`); await page.waitForFunction('window.ready===true', null, { timeout: 25000 }); } catch (e) { await close(); throw new Error('page did not start: ' + (errors.join('\n') || e)); }
  const gpu = await page.evaluate('film.gpu'); if (!/NVIDIA/i.test(gpu) || /SwiftShader/i.test(gpu)) { await close(); throw new Error('STOP: not rendering on the NVIDIA GPU: ' + gpu); }
  return { page, gpu, errors, close };
}
