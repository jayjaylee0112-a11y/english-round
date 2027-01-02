// The notebooks of the fallen: ten short pages, five in Seoul and five in Incheon. Z opens one like an old sheet of paper; alone the game waits, in a room the page stays small at the side.
import * as THREE from 'three';
import { toonRamp } from './assets.js';
import { groundAt } from './world.js';
import { VSoup } from './station.js';
import { sfx, stopVoice } from './audio.js';
import { BLOCKS } from './tower4.js';
import { HALLS4, hallAt } from './route4.js';

export const PAGES = [
  ['인천 · 공항고속도로 톨게이트', 'They told the people, “Stay home. You are safe.” Then the enemy came. Only one in four got out. We followed the order. I wish we had not.', '사람들에게 “집에 계세요. 안전합니다”라고 했다. 그리고 적이 왔다. 네 명 중 한 명만 빠져나갔다. 우리는 명령을 따랐다. 따르지 말 걸 그랬다.'],
  ['인천 · 해안 마을', 'Day 3. Five bullets each. One bottle of water for six men. The radio says, “Help is coming.” It said that yesterday, too.', '3일째. 한 사람당 총알 다섯 발. 여섯 명이 물 한 병. 무전에서는 “지원이 가고 있다”고 한다. 어제도 그렇게 말했다.'],
  ['인천 · 레이더 기지', 'We saw their ships first. We called three times. They said, “Wait for orders.” We waited. The ships did not.', '우리가 적의 배를 먼저 봤다. 세 번이나 보고했다. “명령을 기다려라”라고 했다. 우리는 기다렸다. 배는 기다려 주지 않았다.'],
  ['서울 · 국립중앙박물관', 'I came here on a school trip once. Today I ran past it with a gun. I did not look back. I was afraid I would stop.', '예전에 여기로 소풍을 왔었다. 오늘은 총을 들고 이 앞을 뛰어서 지나갔다. 뒤돌아보지 않았다. 멈춰 버릴까 봐 무서웠다.'],
  ['서울 · 용산 거리', 'An old woman asked me, “Are you leaving us?” I said, “We will come back.” I don’t know if that was a promise or a lie.', '할머니가 물었다. “우리를 두고 가는 거니?” “꼭 돌아올게요”라고 했다. 그게 약속이었는지 거짓말이었는지 모르겠다.'],
  ['서울 · N서울타워', 'I can see all of Seoul from here. No lights. No cars. What do we do now? Nobody answers. So we just keep walking.', '여기서는 서울이 다 보인다. 불빛도 없고 차도 없다. 이제 어떡하지? 아무도 대답하지 않는다. 그래서 그냥 계속 걷는다.'],
  ['서울 · 시청역 안', 'He asked me what time it was. I said, “Almost morning.” It was only midnight. He smiled and closed his eyes.', '그가 몇 시냐고 물었다. “거의 아침이야”라고 했다. 사실은 겨우 자정이었다. 그는 웃으면서 눈을 감았다.'],
  ['서울 · 서울광장', 'We were going to eat tteokbokki after the war. I still have his spoon. I will order for two.', '전쟁이 끝나면 같이 떡볶이를 먹기로 했다. 나는 아직 그의 숟가락을 갖고 있다. 2인분을 시킬 거다.'],
  ['인천 · 마시안 해변', 'He could not swim. He still jumped in first. I held his hand until the waves were quiet.', '그는 수영을 못 했다. 그래도 제일 먼저 뛰어들었다. 나는 파도가 잠잠해질 때까지 그의 손을 잡고 있었다.'],
  ['인천 · 여객터미널', 'His ticket was for Jeju. He showed it to me every night. Now I keep it in my pocket. One day, I will go for him.', '그의 비행기표는 제주도행이었다. 매일 밤 나에게 보여 줬다. 이제는 내 주머니에 있다. 언젠가 내가 대신 갈 거다.']];
export const LAST = ['마지막 한 장', 'Twenty-seven of us went out. I am the only one who came back. So I will remember everyone. That is my last order.', '우리 27명이 나갔다. 돌아온 건 나 하나다. 그래서 내가 모두를 기억할 거다. 그게 나의 마지막 명령이다.'];
// where they lie: page, x, z, height (null = the ground), facing of the sandbags (none: a wall is there already)
const SPOTS = {
  4: [[3, -214, -344, null, 2.6], [4, -158, -515, null, null], [5, 'roof'], [6, -466.2, -2191.6, -10.2, null], [7, -393.8, -2325, null, null]],
  6: [[0, 433, 49.6, null, null], [1, -642, -54, null, null], [2, -592.5, -191, null, 1.6], [8, -738, -44, null, -1.57], [9, 16.6, -26, null, null]] };
const KEY = 'egNotes', TEST = /[?&]test/.test(location.search); let found = new Set(); try { found = new Set(JSON.parse(localStorage.getItem(KEY) || '[]').filter(n => n >= 0 && n < PAGES.length)); } catch (e) { /* private mode */ }
export const noteCount = () => found.size, allNotes = () => found.size === PAGES.length, hasNote = n => found.has(n);

const css = `#paper{position:fixed;inset:0;z-index:60;display:none;place-items:center;background:rgba(4,5,7,.72)} #paper.on{display:grid} #paper .pg{position:relative;box-sizing:border-box;width:min(720px,92vw);max-height:92vh;overflow:auto;padding:clamp(22px,4.4vw,52px) clamp(24px,5vw,62px) clamp(18px,3vw,34px);color:#33261a;background:radial-gradient(circle at 12% 88%,rgba(110,70,24,.34),transparent 26%),radial-gradient(circle at 91% 9%,rgba(110,70,24,.3),transparent 22%),radial-gradient(circle at 74% 72%,rgba(120,80,30,.16),transparent 18%),repeating-linear-gradient(0deg,transparent 0 33px,rgba(90,70,110,.13) 33px 34px),linear-gradient(160deg,#eadfbd,#d9c795 60%,#c8b27c);box-shadow:0 22px 70px rgba(0,0,0,.65),inset 0 0 70px rgba(92,58,18,.4);transform:rotate(-1.1deg);clip-path:polygon(0 1%,7% 0,18% .8%,31% 0,47% .7%,62% 0,79% .9%,92% 0,100% 1.2%,99.4% 17%,100% 36%,99.3% 55%,100% 74%,99.2% 90%,100% 99%,88% 100%,71% 99.2%,55% 100%,38% 99.3%,20% 100%,6% 99.2%,0 100%,.7% 82%,0 63%,.8% 44%,0 24%);animation:pgIn .32s ease both} @keyframes pgIn{from{opacity:0;transform:translateY(22px) rotate(-3deg)}} #paper .wh{font:800 12.5px/1.3 'Noto Sans KR',system-ui,sans-serif;letter-spacing:.08em;color:#7d5a2c;display:flex;justify-content:space-between;gap:12px} #paper .en{font:italic 500 clamp(21px,3.1vw,33px)/1.42 Georgia,'Times New Roman',serif;margin:18px 0 16px} #paper .ko{font:500 clamp(13.5px,1.5vw,16px)/1.75 'Noto Sans KR','Malgun Gothic',system-ui,sans-serif;color:#5d4a33} #paper .go{margin-top:18px;font:700 13px/1 'Noto Sans KR',system-ui,sans-serif;color:#7d5a2c;text-align:right}
#paper.side{inset:auto;right:max(14px,env(safe-area-inset-right));top:24vh;background:none;pointer-events:none} #paper.side .pg{width:min(300px,38vw);padding:16px 18px 12px;max-height:none} #paper.side .en{font-size:15.5px;margin:8px 0 6px} #paper.side .ko{font-size:11.5px;line-height:1.55} #paper.side .wh{font-size:10.5px} #paper.side .go{display:none}
body.touch #paper.side{right:auto;left:max(10px,env(safe-area-inset-left));top:auto;bottom:8px} body.touch #paper.side .pg{width:min(290px,36vw);padding:12px 14px 10px}
@media (max-height:430px){#paper .en{margin:10px 0 8px;font-size:19px} #paper .ko{font-size:13px;line-height:1.55} #paper .go{margin-top:8px} #paper.side{top:20vh} #paper.side .en{font-size:12.5px;margin:5px 0 4px} #paper.side .ko{font-size:10px}}
.nList{display:grid;gap:6px;margin-top:8px} .nList button{all:unset;cursor:pointer;display:flex;justify-content:space-between;gap:10px;padding:9px 12px;font-size:13px;background:rgba(217,199,149,.1);border-left:3px solid #c8b27c;color:#e9dfc4} .nList button:hover,.nList button:focus-visible{background:rgba(217,199,149,.2)} .nList span{padding:9px 12px;font-size:13px;color:#7e848c;border-left:3px solid rgba(255,255,255,.14)}`;
let el = null, after = null, shut = 0, opened = 0;
function paper(p, label, side, done) {
  if (!el) { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); el = document.createElement('div'); el.id = 'paper'; document.body.appendChild(el); el.addEventListener('click', e => { e.stopPropagation(); closePaper(); });
    addEventListener('keydown', e => { if (!el.classList.contains('on') || el.classList.contains('side')) return; if (['KeyZ', 'Space', 'Enter', 'Escape', 'KeyP'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat && performance.now() - opened > 350) closePaper(); } }, true); }
  clearTimeout(shut); el.innerHTML = `<div class="pg"><div class="wh"><span>${p[0]}</span><span>${label}</span></div><div class="en" lang="en">${p[1]}</div><div class="ko">${p[2]}</div><div class="go">${document.body.classList.contains('touch') ? '화면을 누르면 닫혀요' : 'Z 키로 닫기'}</div></div>`;
  el.className = 'on' + (side ? ' side' : ''); after = done || null; opened = performance.now(); if (side) shut = setTimeout(closePaper, 15000);
}
export function closePaper() { if (!el || !el.classList.contains('on')) return; el.className = ''; clearTimeout(shut); const f = after; after = null; if (f) f(); }
export function lastPage() { paper(LAST, `수첩 ${PAGES.length}/${PAGES.length}`); }
// the list in the records of the menu
export function notesHtml() { return `<div class="hh">전우의 수첩<em>${found.size} / ${PAGES.length}</em></div><div class="nList">${PAGES.map((p, n) => found.has(n) ? `<button type="button" data-note="${n}"><b>${p[0]}</b><i>읽기</i></button>` : `<span>${p[0].split(' · ')[0]} · 아직 못 찾았다</span>`).join('')}${allNotes() ? '<button type="button" data-note="last"><b>마지막 한 장</b><i>읽기</i></button>' : ''}</div>`; }
export function bindNotes(box) { if (!el) { paper(LAST, ''); closePaper(); } for (const b of box.querySelectorAll('[data-note]')) b.onclick = () => b.dataset.note === 'last' ? lastPage() : paper(PAGES[+b.dataset.note], `${+b.dataset.note + 1}/${PAGES.length}`); }

export class Notes {
  constructor(g) {
    this.g = g; this.list = []; this.boxes = []; const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp });
    for (let [n, x, z, fy, face] of SPOTS[g.map] || []) {
      if (x === 'roof') { const b = BLOCKS.find(q => q.id === 'roof'); [x, z] = hallAt(HALLS4.up, 2.6, 9.4); fy = b.F(b.n); face = null; }
      const y = fy === null ? groundAt(x, z, 1e4) : fy, S = new VSoup(); S.box(-0.42, 0.42, 0, 0.44, -0.3, 0.3, 0x5d4a33); S.box(-0.44, 0.44, 0.36, 0.44, -0.32, 0.32, 0x735c40); S.rbox(0.02, 0.465, 0, 0.36, 0.045, 0.46, 0, 0.35, 0, 0x4d2f22); S.rbox(0.03, 0.492, 0, 0.32, 0.014, 0.42, 0, 0.35, 0, 0xe8dcb4); S.rbox(-0.3, 0.5, 0.1, 0.05, 0.12, 0.05, 0, 0, 0, 0xe9e2cf);
      if (face !== null) { const c = Math.cos(face), s = Math.sin(face); for (let r = 0; r < 3; r++) for (let k = 0; k < 4 - (r % 2); k++) { const o = -0.96 + k * 0.64 + (r % 2) * 0.32; S.rbox(o * c + s * 0.95, 0.17 + r * 0.32, -o * s + c * 0.95, 0.62, 0.32, 0.42, 0, face, 0, [0xb5a077, 0xa89468, 0xbfa97f][(k + r) % 3]); } const ex = Math.abs(c) * 1.25 + Math.abs(s) * 0.22, ez = Math.abs(s) * 1.25 + Math.abs(c) * 0.22, bx = x + s * 0.95, bz = z + c * 0.95; this.boxes.push(new THREE.Box3(new THREE.Vector3(bx - ex, y - 0.5, bz - ez), new THREE.Vector3(bx + ex, y + 1, bz + ez))); }
      const m = S.mesh(mat), glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: g.fx.glowTex, color: 0xffdf9a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 })); glow.position.y = 0.62; glow.scale.setScalar(1.1); m.add(glow); m.position.set(x, y, z); g.scene.add(m); this.list.push({ n, x, y, z, m, glow });
    }
  }
  near(p) { for (const q of this.list) if (Math.abs(q.x - p.pos.x) < 1.9 && Math.abs(q.z - p.pos.z) < 1.9 && Math.abs(q.y - p.y) < 1.6) return { note: q.n, text: found.has(q.n) ? '전우의 수첩 다시 읽기' : '전우의 수첩 읽기', act: () => this.read(q.n) }; return null; }
  read(n) {
    const g = this.g, isNew = !found.has(n); found.add(n); if (!TEST || /[?&]notes/.test(location.search)) try { localStorage.setItem(KEY, JSON.stringify([...found])); } catch (e) { /* private mode */ }
    sfx.pickup(); const label = `수첩 ${found.size}/${PAGES.length}`, side = !!g.mp || TEST; if (!side) { g.state = 'note'; stopVoice(); }
    paper(PAGES[n], label, side, () => { if (g.state === 'note') { g.state = 'play'; if (g.relock) g.relock(); } if (isNew) g.hud.toast(allNotes() ? '수첩을 모두 찾았다 — 마지막 한 장은 승리한 뒤에' : label + ' 찾았다'); });
  }
  update() { const c = this.g.camera.position, t = this.g.elapsed; for (const q of this.list) { const d = Math.hypot(q.x - c.x, q.z - c.z); q.m.visible = d < 90 && Math.abs(q.y - c.y) < 30; if (q.m.visible) { q.glow.visible = !found.has(q.n); q.glow.material.opacity = 0.42 + Math.sin(t * 2.4) * 0.16; } } }
}
