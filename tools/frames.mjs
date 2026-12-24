// A minimal WebSocket server that takes raw frames from the page. Much faster than posting them: 8 MB arrive in one go.
// Each message is the frame number (4 bytes) and then the pixels. onFrame returns a promise; when it settles, the page gets one byte back.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
const accept = (key) => createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
function unmask(b, from, to, mask) {
  let i = from; if (from % 4 === 0) { const w = new Uint32Array(b.buffer, b.byteOffset, b.length >> 2), m = mask.readUInt32LE(0); for (const end = to - (to % 4); i < end; i += 4) w[i >> 2] ^= m; }
  for (; i < to; i++) b[i] ^= mask[(i - from) & 3];
}
export async function receiver(size, onFrame) {
  const server = createServer((q, a) => a.end()), socks = new Set(), pool = Array.from({ length: 4 }, () => Buffer.from(new ArrayBuffer(size + 4)));
  server.on('upgrade', (q, s) => {
    if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(q.headers.origin)) return s.destroy(); // only the page of the render itself, not some other web page
    socks.add(s); s.setNoDelay(true); s.on('error', () => {}); s.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept(q.headers['sec-websocket-key'])}\r\n\r\n`);
    let head = [], mask = null, left = 0, fin = false, code = 0, turn = 0, pos = 0, start = 0;
    s.on('data', (d) => { let i = 0; while (i < d.length) {
      if (!mask) { // 6 to 14 header bytes: kind, length, mask
        head.push(d[i++]); const l = head[1] & 127, need = head.length < 2 ? 2 : 6 + (l === 126 ? 2 : l === 127 ? 8 : 0); if (head.length < need) continue;
        const h = Buffer.from(head); head = []; fin = !!(h[0] & 128); code = h[0] & 15; left = l === 126 ? h.readUInt16BE(2) : l === 127 ? Number(h.readBigUInt64BE(2)) : l; mask = h.subarray(need - 4); start = pos;
      } else { const n = Math.min(left, d.length - i); if (code <= 2) { if (pos + n > size + 4) return s.destroy(); d.copy(pool[turn], pos, i, i + n); pos += n; } i += n; left -= n; }
      if (left) continue; const b = pool[turn]; if (code <= 2) unmask(b, start, pos, mask); mask = null;
      if (code <= 2 && fin) { const len = pos; pos = 0; turn = (turn + 1) % pool.length; onFrame(b.readUInt32LE(0), b.subarray(4, len)).then(() => s.write(Buffer.from([0x82, 1, 1]))); }
    } });
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return { port: server.address().port, close: () => { socks.forEach((s) => s.destroy()); server.close(); } };
}
