import fs from 'node:fs/promises';
import path from 'node:path';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { sceneStore, publicScenes } from './scene-store.mjs';
import { SEED_KNOWLEDGE } from '../src/spatial-data.js';

const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const local = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
const text = (value, max, required = false) => {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw fail('文本为空或超出长度限制');
  return value.trim();
};
const coordinate = v => { if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > 1000) throw fail('模型坐标无效'); return v; };
const publicUrl = value => { if (!value) return ''; try { const u = new URL(value); if (!['http:', 'https:'].includes(u.protocol)) throw Error(); return u.href; } catch { throw fail('来源仅支持有效的 http/https 网址'); } };
export async function createSpatialApi({ root, storeFile = path.join(root, 'data', 'spatial-user.json') }) {
  const scenes = sceneStore(storeFile + '.scenes.json');
  let store = { cards: [], zones: [] }, queue = Promise.resolve();
  try { store = JSON.parse(await fs.readFile(storeFile, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const sessions = new Map(), notes = new Map(), adminToken = randomBytes(24).toString('hex');
  const reply = (res, data, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(JSON.stringify(data)); };
  async function body(req) {
    let length = 0, chunks = [];
    for await (const chunk of req) { length += chunk.length; if (length > 65536) throw fail('请求过大', 413); chunks.push(chunk); }
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw fail('JSON 格式无效'); }
  }
  function save() {
    const snapshot = JSON.stringify(store, null, 2);
    const operation = queue.then(async () => { await fs.mkdir(path.dirname(storeFile), { recursive: true }); const temp = storeFile + '.tmp'; await fs.writeFile(temp, snapshot); await fs.rename(temp, storeFile); });
    queue = operation.catch(() => {}); return operation;
  }
  const allCards = () => [...SEED_KNOWLEDGE.filter(c => !store.cards.some(s => s.id === c.id)), ...store.cards];
  const allZones = () => store.zones;
  const administrator = req => {
    const supplied = req.headers['x-campus-admin'];
    if (!local(req) || typeof supplied !== 'string' || Buffer.byteLength(supplied) !== Buffer.byteLength(adminToken) || !timingSafeEqual(Buffer.from(supplied), Buffer.from(adminToken))) throw fail('资料后台仅允许服务器本机操作', 403);
  };
  function cleanup() {
    for (const [id, s] of sessions) if (Date.now() - s.last > 60000) { sessions.delete(id); for (const [key, n] of notes) if (n.owner === id) notes.delete(key); }
    for (const [id, n] of notes) if (Date.now() - n.created > 7200000) notes.delete(id);
  }
  // Sweep independently of incoming requests so abandoned positions are erased
  // even when everyone in a room goes offline at the same time.
  const expiryTimer = setInterval(cleanup, 5000); expiryTimer.unref();
  function session(id, token) { cleanup(); const s = sessions.get(id); if (!s || typeof token !== 'string' || s.token !== token) throw fail('共享已失效，请重新开启', 401); return s; }
  function card(input) {
    const c = { id: input.id ? text(input.id, 100, true) : 'card-' + randomBytes(8).toString('hex'), placeId: text(input.placeId, 80, true), type: text(input.type, 20, true), title: text(input.title, 80, true), summary: text(input.summary, 180, true), body: text(input.body, 5000, true), time: text(input.time || '', 60), sourceLabel: text(input.sourceLabel || '用户录入资料', 140), sourceUrl: publicUrl(input.sourceUrl), verification: input.verification === 'referenced' ? 'referenced' : 'pending', status: input.status === 'published' ? 'published' : 'draft', radius: Math.max(10, Math.min(100, Number(input.radius) || 38)), updatedAt: new Date().toISOString() };
    if (c.verification === 'referenced' && (!c.sourceUrl || !c.sourceLabel)) throw fail('已附来源的资料须填写来源名称及网址');
    if (!['建筑', '历史', '人物', '导览', '服务', '风景', '安全'].includes(c.type)) throw fail('资料分类无效');
    return c;
  }
  async function manifest() {
    const files = ['/index.html', '/panorama.html', '/styles.css', '/panorama-guide.css', '/spatial-guide.css'];
    async function walk(dir) { for (const entry of await fs.readdir(path.join(root, dir), { withFileTypes: true })) { const name = dir + '/' + entry.name; if (entry.isDirectory()) await walk(name); else if (/\.(js|css|json|svg)$/.test(entry.name)) files.push('/' + name); } }
    await walk('src'); await walk('assets/vendor');
    for (const name of ['assets/campus-map-reference.jpg', 'assets/campus-layout-20261208.png', 'assets/campus-buildings-reference.svg']) try { await fs.access(path.join(root, name)); files.push('/' + name); } catch {}
    return [...new Set(files)];
  }
  return async function handle(req, res, url) {
    if (!url.pathname.startsWith('/api/')) return false;
    try {
      if (req.headers.origin && req.headers.origin !== `http://${req.headers.host}` && req.headers.origin !== `https://${req.headers.host}`) throw fail('不允许跨站请求', 403);
      const route = url.pathname, method = req.method;
      if (route === '/api/scenes' && method === 'GET') { reply(res, publicScenes(await scenes.read())); return true; }
      if (route === '/api/knowledge' && method === 'GET') { reply(res, { cards: allCards().filter(c => c.status === 'published'), zones: allZones().filter(z => z.enabled), updatedAt: new Date().toISOString() }); return true; }
      if (route === '/api/offline-manifest' && method === 'GET') { reply(res, { files: await manifest() }); return true; }
      if (route === '/api/admin-session' && method === 'GET') { if (!local(req)) throw fail('后台仅允许服务器本机操作', 403); reply(res, { token: adminToken }); return true; }
      if (route.startsWith('/api/admin/')) {
        administrator(req);
        if (route === '/api/admin/scenes' && ['GET','POST'].includes(method)) {
          reply(res, method === 'GET' ? await scenes.read() : await scenes.write(await body(req)));
          return true;
        }
        if (method === 'GET' && route === '/api/admin/data') reply(res, { cards: allCards(), zones: allZones() });
        else if (method === 'POST' && route === '/api/admin/cards') { const c = card(await body(req)); if (allCards().length >= 1000 && !allCards().some(x => x.id === c.id)) throw fail('资料已达到上限'); store.cards = [...store.cards.filter(s => s.id !== c.id), c]; await save(); reply(res, c); }
        else if (method === 'POST' && route === '/api/admin/zones') {
          const b = await body(req), z = { id: b.id ? text(b.id, 100, true) : 'zone-' + randomBytes(8).toString('hex'), name: text(b.name, 80, true), kind: b.kind === 'restricted' ? 'restricted' : 'caution', x: coordinate(b.x), z: coordinate(b.z), radius: Math.max(3, Math.min(150, Number(b.radius) || 15)), reason: text(b.reason, 500, true), enabled: b.enabled !== false, confirmed: b.confirmed === true, origin: 'user' };
          if (allZones().length >= 200 && !allZones().some(x => x.id === z.id)) throw fail('区域已达到上限');
          store.zones = [...store.zones.filter(s => s.id !== z.id), z]; await save(); reply(res, z);
        } else if (method === 'POST' && route === '/api/admin/remove') {
          const b = await body(req), id = text(b.id, 100, true);
          if (b.kind === 'zone') { const z = allZones().find(x => x.id === id); if (!z) throw fail('区域不存在', 404); store.zones = [...store.zones.filter(x => x.id !== id), { ...z, enabled: false }]; }
          else { const c = allCards().find(x => x.id === id); if (!c) throw fail('资料不存在', 404); store.cards = [...store.cards.filter(x => x.id !== id), { ...c, status: 'draft' }]; }
          await save(); reply(res, { ok: true });
        } else throw fail('接口不存在', 404);
        return true;
      }
      cleanup();
      if (method === 'POST' && route === '/api/room/join') {
        const b = await body(req), room = text(b.room, 32, true);
        if (!/^[a-zA-Z0-9-]{4,32}$/.test(room)) throw fail('房间码须为4—32位字母、数字或短横线');
        if (sessions.size >= 1000 || [...sessions.values()].filter(s => s.room === room).length >= 12) throw fail('房间已满，请更换房间', 429);
        const s = { id: randomBytes(10).toString('hex'), token: randomBytes(24).toString('hex'), room, name: '同行者' + Math.floor(100 + Math.random() * 900), last: Date.now(), point: null, trail: [], source: 'simulation' }; sessions.set(s.id, s); reply(res, { id: s.id, token: s.token, name: s.name }); return true;
      }
      if (method === 'GET' && route === '/api/room') {
        const own = session(url.searchParams.get('id'), req.headers['x-campus-session']);
        reply(res, { peers: [...sessions.values()].filter(s => s.room === own.room && s.id !== own.id && s.point).map(s => ({ id: s.id, name: s.name, point: s.point, trail: s.trail, source: s.source })), notes: [...notes.values()].filter(n => n.room === own.room).map(({ room, owner, ...n }) => ({ ...n, mine: owner === own.id })) }); return true;
      }
      if (method === 'POST' && ['/api/room/position', '/api/room/note', '/api/room/leave', '/api/room/remove-note'].includes(route)) {
        const b = await body(req), own = session(b.id, b.token); own.last = Date.now();
        if (route.endsWith('/leave')) { sessions.delete(own.id); for (const [id, n] of notes) if (n.owner === own.id) notes.delete(id); }
        if (route.endsWith('/position')) { const p = [Math.round(coordinate(b.x) / 5) * 5, Math.round(coordinate(b.z) / 5) * 5]; own.point = p; own.source = b.source === 'gps' ? 'gps' : 'simulation'; if (!own.trail.length || own.trail.at(-1).some((v, i) => v !== p[i])) own.trail.push(p); own.trail = own.trail.slice(-40); }
        if (route.endsWith('/note')) { if ([...notes.values()].filter(n => n.owner === own.id).length >= 3) throw fail('每人最多投放3条需求'); const n = { id: randomBytes(8).toString('hex'), owner: own.id, room: own.room, text: text(b.text, 160, true), point: [Math.round(coordinate(b.x) / 5) * 5, Math.round(coordinate(b.z) / 5) * 5], name: own.name, created: Date.now() }; notes.set(n.id, n); }
        if (route.endsWith('/remove-note')) { const n = notes.get(b.noteId); if (!n || n.owner !== own.id) throw fail('仅可撤回自己的需求', 403); notes.delete(b.noteId); }
        reply(res, { ok: true }); return true;
      }
      throw fail('接口不存在', 404);
    } catch (e) { reply(res, { error: e.status ? e.message : '后台处理失败，请重试' }, e.status || 500); return true; }
  };
}
