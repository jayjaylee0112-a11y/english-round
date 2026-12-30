// Network transport for multiplayer rooms. One small API, two backends:
//   FirebaseNet: Firebase Realtime Database (the real thing, project "english-ground")
//   LocalNet:    BroadcastChannel between tabs of one browser (offline testing: add ?net=local)
// Room tree:  rooms/{code}/ host {id,n} · state 'lobby'|'play'|'end' · players/{id} {n,team} · s/{id} "player state"
//             snap/{cell} soldiers per 160 m cell (a player reads only the 9 cells around them) · snap/pl, snap/pi all players, packed by the host · veh · fx (explosions) · sh/{push} shields · meta {...} · eh/{push} events to host · ep/{id}/{push} events to a player
import { initializeApp } from 'firebase/app';
import { getDatabase, ref, set, update, remove, push, get, onValue, onChildAdded, onDisconnect, off, serverTimestamp } from 'firebase/database';

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAsYXOOZbVZZ4pXwiKrbjcCNMgRdCjYYUs',
  authDomain: 'english-ground.firebaseapp.com',
  databaseURL: 'https://english-ground-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'english-ground',
  storageBucket: 'english-ground.firebasestorage.app',
  messagingSenderId: '954154574662',
  appId: '1:954154574662:web:1bcf253ef1b93808c17b47',
};

class FirebaseNet {
  constructor() { this.app = initializeApp(FIREBASE_CONFIG); this.db = getDatabase(this.app); this.subs = []; this.kind = 'firebase'; }
  r(p) { return ref(this.db, p); }
  set(p, v) { return set(this.r(p), v); }
  update(p, v) { return update(this.r(p), v); }
  remove(p) { return remove(this.r(p)); }
  push(p, v) { return push(this.r(p), v); }
  async get(p) { const s = await get(this.r(p)); return s.exists() ? s.val() : null; }
  on(p, cb) { const r = this.r(p); const fn = s => cb(s.val()); onValue(r, fn); const un = () => off(r, 'value', fn); this.subs.push(un); return un; }
  onConn(cb) { onValue(this.r('.info/connected'), s => cb(!!s.val())); }
  onAdd(p, cb) { const r = this.r(p); const fn = s => cb(s.key, s.val()); onChildAdded(r, fn); this.subs.push(() => off(r, 'child_added', fn)); }
  removeOnDisconnect(p) { return onDisconnect(this.r(p)).remove(); }
  now() { return serverTimestamp(); }
  close() { this.subs.forEach(f => f()); this.subs = []; }
}

// ---- local test backend: every tab keeps a full copy of the tree and broadcasts its writes ----
class LocalNet {
  constructor() {
    this.kind = 'local'; this.tree = {}; this.vl = []; this.al = []; this.bc = new BroadcastChannel('mw-local-net'); this.seen = new Set(); this.onDisc = [];
    this.bc.onmessage = e => { const m = e.data; if (m.op === 'sync?') { this.bc.postMessage({ op: 'sync!', tree: this.tree }); return; } if (m.op === 'sync!') { if (!this.synced) { this.synced = true; this.tree = m.tree; this.fire(''); } return; } this.apply(m, false); };
    this.bc.postMessage({ op: 'sync?' }); addEventListener('beforeunload', () => this.onDisc.forEach(p => this.remove(p)));
  }
  parts(p) { return p.split('/').filter(Boolean); }
  getAt(p) { let o = this.tree; for (const k of this.parts(p)) { if (o == null || typeof o !== 'object') return null; o = o[k]; } return o === undefined ? null : o; }
  setAt(p, v) { const ks = this.parts(p); let o = this.tree; for (let i = 0; i < ks.length - 1; i++) { if (typeof o[ks[i]] !== 'object' || o[ks[i]] === null) o[ks[i]] = {}; o = o[ks[i]]; } const last = ks[ks.length - 1]; if (v === null || v === undefined) delete o[last]; else o[last] = JSON.parse(JSON.stringify(v)); }
  apply(m, local) {
    if (m.op === 'set') this.setAt(m.p, m.v); else if (m.op === 'update') for (const [k, v] of Object.entries(m.v)) this.setAt(m.p + '/' + k, v); else if (m.op === 'remove') this.setAt(m.p, null); else if (m.op === 'push') this.setAt(m.p + '/' + m.k, m.v);
    if (local) this.bc.postMessage(m);
    this.fire(m.op === 'push' ? m.p + '/' + m.k : m.p, m);
  }
  fire(path) { // value listeners on any ancestor/descendant of the changed path; child-added for new children
    for (const l of [...this.vl]) if (path === '' || path.startsWith(l.p + '/') || path === l.p || l.p.startsWith(path + '/')) l.cb(this.getAt(l.p));
    for (const l of this.al) { const v = this.getAt(l.p) || {}; for (const k of Object.keys(v)) if (!l.seen.has(k)) { l.seen.add(k); l.cb(k, v[k]); } }
  }
  set(p, v) { this.apply({ op: 'set', p, v }, true); return Promise.resolve(); }
  update(p, v) { this.apply({ op: 'update', p, v }, true); return Promise.resolve(); }
  remove(p) { this.apply({ op: 'remove', p }, true); return Promise.resolve(); }
  push(p, v) { const k = Date.now().toString(36) + Math.random().toString(36).slice(2, 7); this.apply({ op: 'push', p, k, v }, true); return Promise.resolve({ key: k }); }
  async get(p) { if (!this.synced) await new Promise(r => setTimeout(r, 300)); return this.getAt(p); }
  on(p, cb) { const l = { p: this.parts(p).join('/'), cb }; this.vl.push(l); setTimeout(() => cb(this.getAt(l.p)), 0); return () => { const i = this.vl.indexOf(l); if (i >= 0) this.vl.splice(i, 1); }; }
  onConn(cb) { setTimeout(() => cb(true), 0); }
  onAdd(p, cb) { const l = { p: this.parts(p).join('/'), cb, seen: new Set() }; this.al.push(l); setTimeout(() => this.fire(l.p), 0); }
  removeOnDisconnect(p) { this.onDisc.push(p); return Promise.resolve(); }
  now() { return Date.now(); }
  close() { this.vl = []; this.al = []; }
}

export function makeNet() { return new URLSearchParams(location.search).get('net') === 'local' ? new LocalNet() : new FirebaseNet(); }

// compact binary <-> base64 for snapshots
export function packI16(arr) { const b = new Uint8Array(new Int16Array(arr).buffer); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
export function unpackI16(str) { if (!str) return new Int16Array(0); const s = atob(str); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return new Int16Array(b.buffer); }

// ---- room helpers ----
export const cleanName = s => String(s || '').replace(/[<>&"'`]/g, '').trim().slice(0, 12) || '대원';
const rid = () => Math.random().toString(36).slice(2, 10);
export async function createRoom(net, name, map = 4) {
  for (let tries = 0; tries < 20; tries++) {
    const code = String(1000 + Math.floor(Math.random() * 9000)); if (await net.get(`rooms/${code}/state`)) continue;
    const id = 'h' + rid(); await net.set(`rooms/${code}`, { host: { id, n: cleanName(name) }, state: 'lobby', map, t: net.now() }); net.removeOnDisconnect(`rooms/${code}`);
    return { code, id };
  }
  throw new Error('방을 만들 수 없어요');
}
export const MAX_PLAYERS = 26;
export async function joinRoom(net, code, name, map = 4) {
  const st = await net.get(`rooms/${code}/state`); if (!st) throw new Error('그 번호의 방이 없어요'); if (st !== 'lobby' && st !== 'play') throw new Error('이미 끝난 방이에요');   // joining (or coming back) in the middle of a battle is fine
  const rm = await net.get(`rooms/${code}/map`); if (rm === 7 && map === 7 && st === 'play') throw new Error('이미 시작한 생존 게임이에요 — 다음 판을 기다려요'); if (rm && rm !== map) { const e = new Error('다른 맵의 방이에요'); e.map = rm; throw e; }
  const players = (await net.get(`rooms/${code}/players`)) || {}; if (Object.keys(players).length >= MAX_PLAYERS) throw new Error('방이 꽉 찼어요 (최대 ' + MAX_PLAYERS + '명)');
  const id = 'p' + rid(); const n1 = Object.values(players).filter(p => p.team === 1).length, n2 = Object.values(players).length - n1;
  await net.set(`rooms/${code}/players/${id}`, { n: cleanName(name), team: n1 <= n2 ? 1 : 2 }); net.removeOnDisconnect(`rooms/${code}/players/${id}`); net.removeOnDisconnect(`rooms/${code}/s/${id}`);
  return { code, id };
}
