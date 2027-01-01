// Controls for phones and tablets: a stick for the left thumb, swipe to look, buttons for the right thumb.
// The buttons press the same keys as a keyboard (KeyR, KeyG ...), so tanks, helicopters, the jet and the host camera need no code of their own.
// On by itself on a phone; the M key, the menu and the pause screen switch it on and off (settings.touch: null = by itself).

const COARSE = (() => { try { return navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } })();
export const touch = { on: false, coarse: COARSE, phone: COARSE && Math.min(screen.width, screen.height) < 600, mode: '', sx: 0, sy: 0, run: false, looking: 0, jx: 0, jy: 0 };

// ---------- the words on the screen name keys: say the button instead ----------
const HOST = 'WASD 이동 · Shift 빠르게 · Space/C 위아래 · N 플레이어 따라가기';
const WORDS = [
  ['/ 키로 야간투시경을 써라', '야투경 버튼으로 야간투시경을 써라'],
  [HOST, '조이스틱 이동 · 오른쪽 버튼: 위 · 아래 · 다음 사람'], ['WASD 이동 · 마우스 시점 · Shift 빠르게 · Space/C 위아래 · N 플레이어 따라가기', '조이스틱 이동 · 화면을 밀어 보기 · 오른쪽 버튼: 위 · 아래 · 다음 사람'],
  ['W/S 전진·후진 · A/D 좌우 · Space 상승 · C 하강 · 클릭 기관총 · G 로켓 · V 시점 · 땅 가까이에서 Z 하차', '조이스틱 이동 · 화면을 밀어 방향 · 오른쪽 버튼: 상승 · 하강 · 사격 · 로켓'],
  ['W/S 스로틀 · 마우스 피치·롤 · A/D 러더 · 클릭 기관포 · Space 폭탄 · V 시점 · Z 하차(공중이면 비상탈출) · 조종기(LiteRadio) 연결 가능', '조이스틱 위로 속도 올리기 · 오른쪽 화면을 누른 채 밀면 기울어진다'],
  ['W/S 전진·후진 · A/D 핸들 · 마우스 기관총 조준 · 클릭(누르고 있기) 사격 · Z 하차', '조이스틱 운전 · 화면을 밀어 조준 · 사격 버튼을 누르고 있기'],
  ['W/S 전진·후진 · A/D 차체 회전 · 마우스 포탑 · 클릭 주포 · 우클릭 조준경 · Z 하차', '조이스틱 운전 · 화면을 밀어 포탑 돌리기 · 사격 버튼 주포'],
  ['<kbd>Space</kbd> 상승 · <kbd>C</kbd> 하강 · <kbd>G</kbd> 로켓 · <kbd>V</kbd> 시점', ''], ['<kbd>Space</kbd> 폭탄 · <kbd>Z</kbd> 비상탈출 · <kbd>V</kbd> 시점', ''],
  ['<kbd>W</kbd>/<kbd>S</kbd> 속도 · 마우스로 방향 · <kbd>A</kbd>/<kbd>D</kbd> 옆으로', '<kbd>조이스틱</kbd> 속도·옆으로 · 화면을 밀어 방향'],
  ['<kbd>W</kbd> 앞으로 달려 램프 밖으로 · 마우스로 둘러보기', '<kbd>조이스틱</kbd> 앞으로 밀어 램프 밖으로 · 화면을 밀어 둘러보기'], ['W로 달려', '조이스틱을 위로 밀어'],
  ['Space 상승 · W 전진 · 클릭 기관총', '상승 버튼 · 조이스틱 전진 · 사격 버튼'], ['Space 상승 · W 전진', '상승 버튼 · 조이스틱 전진'], ['내리기: C → Z', '내리기: 하강 → 내리기'], ['낙하산으로 뛰어내리기 (착륙하려면 C)', '낙하산으로 뛰어내리기 (착륙하려면 하강)'], ['한 번 더 Z', '한 번 더 내리기'], ['C로 땅 가까이 내려간 뒤 Z', '하강으로 땅 가까이 내려간 뒤 내리기'],
  ['<kbd>Z</kbd> 하차', '<kbd>내리기</kbd>'], ['<kbd>우클릭</kbd>', '<kbd>조준</kbd>'], ['<kbd>Space</kbd> 뛰어내리기', '<kbd>낙하!</kbd> 뛰어내리기'], ['<kbd>Space</kbd>', '<kbd>상승</kbd>'], ['<kbd>V</kbd> 시점', '<kbd>시점</kbd>'], ['<kbd>R</kbd> 재장전', '<kbd>장전</kbd> 버튼을 눌러라'], ['<kbd>Y</kbd>', '<kbd>공중</kbd>'], ['<kbd>Z</kbd>', '<kbd>행동</kbd>'], ['<kbd>/</kbd> 를 눌러 낙하산을 펴라', '<kbd>낙하산</kbd> 버튼을 눌러라'], ['<kbd>/</kbd> 낙하산 펼치기', '<kbd>낙하산</kbd> 버튼 누르기'], ['<kbd>/</kbd>', '<kbd>낙하산</kbd>'], ['<kbd>WASD</kbd>', '<kbd>조이스틱</kbd>'],
  ['/ 키로 낙하산을 펴라', '낙하산 버튼을 눌러라'], ['Open your chute at 250 meters! — / 키', 'Open your chute at 250 meters! — 낙하산 버튼'], ['(착지 후 / 키)', '(착지 후 야투경 버튼)'], ['V: 방패 · /: 야간투시경', '방패 버튼 · 야투경 버튼'], ['/ 키: 야간투시경', '야투경 버튼'], ['주무기 선택 — 숫자키', '주무기 선택 — 눌러서 고르기'],
  ['X 키로 무기를 버리세요', '가방에서 무기를 버리세요'], ['숫자 키로 무기 전환', '아래 칸을 눌러 무기 전환'], ['T 키: 집결 지점 표시', '표시 버튼: 집결 지점 표시'], ['Y 키로 조준한 곳에 폭격', '공중 버튼으로 조준한 곳에 폭격'], ['충전 완료 — Y 키', '충전 완료 — 공중 버튼'], ['즉시 충전 — Y', '즉시 충전 — 공중 버튼'],
  ['노란 상자에서 Z 크레모아', '노란 상자에서 행동 버튼'], ['노란 상자 Z', '노란 상자 행동 버튼'], ['충전 (V)', '충전'], ['방패 3개 (V) · 세라믹 인서트 (Q)', '방패 3개 · 세라믹 인서트'], ['V: 방패', '방패 버튼'], ['V 시점 전환', '시점 버튼'], ['옆에서 Z', '옆에서 행동 버튼'], ['C로 앉으면', '앉으면'], ['공중에서 Z', '공중에서 내리기'], ['(B: ', '(배율: '], ['(Z)', '(행동 버튼)'],
  ['<b>/</b> 키로 낙하산을 펴', '<b>낙하산</b> 버튼을 누르'], ['<b>/</b> 키로 야간투시경을 쓰', '<b>야투경</b> 버튼을 누르'], ['<b>Y</b>로 공중 지원', '<b>공중</b> 버튼으로 공중 지원'], ['<b>Z</b>로 탑승', '<b>행동</b> 버튼으로 탑승'], ['<b>V</b>로 방패를 세우고 <b>C</b>로 앉으세요', '<b>방패</b>와 <b>앉기</b> 버튼을 쓰세요'],
];
const memo = new Map();
const T = s => { if (!touch.on) return s; s = String(s); let r = memo.get(s); if (r === undefined) { r = s; for (const [a, b] of WORDS) if (r.includes(a)) r = r.split(a).join(b); if (memo.size > 300) memo.clear(); memo.set(s, r); } return r; };
// from now on whatever the game writes into this element goes through T(); reading gives back what the game wrote
const wrapped = [];
function wrap(el) {
  if (!el) return; const W = { el, prop: 'innerHTML', raw: el.innerHTML, set: {} };
  for (const [k, P] of [['innerHTML', Element.prototype], ['textContent', Node.prototype]]) { const d = Object.getOwnPropertyDescriptor(P, k); W.set[k] = v => d.set.call(el, v);
    Object.defineProperty(el, k, { configurable: true, get: () => W.prop === k ? W.raw : d.get.call(el), set: v => { W.prop = k; W.raw = v === null ? '' : String(v); W.set[k](T(W.raw)); } }); }
  wrapped.push(W); if (touch.on) W.set[W.prop](T(W.raw));
}

// ---------- the buttons: key, name, picture, x and y of the middle (from the right / bottom edge), size, where it is shown ----------
const I = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const PIC = {
  fire: I('<circle cx="12" cy="12" r="6.5"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>'), ads: I('<circle cx="12" cy="12" r="8.5"/><path d="M12 7v10M7 12h10"/>'), jump: I('<path d="M6 13l6-6 6 6M6 19l6-6 6 6"/>'), down: I('<path d="M6 5l6 6 6-6M6 12l6 6 6-6"/>'),
  crouch: I('<circle cx="14" cy="5.5" r="2.3"/><path d="M13 10l-5 3 5 3v5M8 13l-3 6M13 10l5 4"/>'), reload: I('<path d="M19 8a8 8 0 1 0 1 6"/><path d="M20 3v5h-5"/>'), nade: I('<circle cx="11" cy="14.5" r="6.5"/><path d="M9 8V4h5l4 3v3"/>'), shield: I('<path d="M12 3l7.5 3v6c0 4.500-3.200 7.500-7.500 9-4.300-1.500-7.500-4.500-7.500-9V6z"/>'),
  plate: I('<path d="M8 3h8l3 4v13H5V7z"/><path d="M8 9h8M12 12.500v5M9.500 15h5"/>'), air: I('<path d="M12 2.500l2 7 7.500 5v2l-7.500-2.200-.6 4.700 2.100 1.700v1.300L12 21l-3.500 1v-1.300l2.100-1.700-.6-4.700L2.500 16.500v-2l7.500-5z"/>'), hand: I('<path d="M8 12V6a1.500 1.500 0 0 1 3 0v5V4.500a1.500 1.500 0 0 1 3 0V11V6a1.500 1.500 0 0 1 3 0v8c0 4-2 7-6 7-3 0-4.500-1.500-7-6.500-.6-1.400 1.300-2.300 2.200-1z"/>'),
  nvg: I('<circle cx="7" cy="13" r="4"/><circle cx="17" cy="13" r="4"/><path d="M11 13h2M5 6h14"/>'), eye: I('<path d="M2 12s3.500-6 10-6 10 6 10 6-3.500 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.600"/>'), out: I('<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/>'), chute: I('<path d="M3 11a9 8 0 0 1 18 0zM3 11l9 10 9-10M12 11v10"/>'), pin: I('<path d="M12 21s-6.500-6-6.500-11a6.500 6.500 0 0 1 13 0c0 5-6.500 11-6.500 11z"/><circle cx="12" cy="10" r="2"/>'), next: I('<circle cx="9" cy="7" r="3"/><path d="M3 20c0-4 2.500-7 6-7s6 3 6 7M17 8l4 4-4 4"/>'), rocket: I('<path d="M12 2c3 3 4 6 4 10l-4 3-4-3c0-4 1-7 4-10zM8 13l-3 5 4-1M16 13l3 5-4-1M12 17v4"/>'),
};
const B = [
  ['fire', 'fire', '', 92, 98, 78, 'foot tank mg heli jet'], ['fire', 'fire', '', -168, 196, 54, 'foot'],
  ['KeyE', 'ads', '조준', 36, 176, 56, 'foot tank mg'], ['Space', 'jump', '점프', 30, 112, 48, 'foot'], ['KeyC', 'crouch', '앉기', 32, 50, 48, 'foot'],
  ['KeyR', 'reload', '장전', 158, 40, 48, 'foot'], ['KeyG', 'nade', '수류탄', 95, 30, 46, 'foot'], ['KeyZ', 'hand', '행동', 172, 102, 56, 'foot'], ['KeyV', 'shield', '방패', 96, 172, 46, 'foot'],
  ['KeyY', 'air', '공중', 150, 162, 46, 'foot'], ['KeyQ', 'plate', '인서트', 208, 150, 48, 'foot'], ['Slash', 'nvg', '야투경', 34, 236, 42, 'foot'], ['KeyB', 'eye', '배율', 86, 226, 42, 'foot'], ['KeyT', 'pin', '표시', 138, 214, 42, 'foot'],
  ['Space', 'chute', '낙하!', 92, 110, 92, 'drop'], ['Slash', 'chute', '낙하산', 92, 110, 92, 'fall'], ['KeyZ', 'out', '내리기', 36, 236, 48, 'tank mg heli jet'], ['KeyG', 'rocket', '로켓', 160, 48, 50, 'heli'], ['Space', 'jump', '상승', 34, 158, 56, 'heli host'], ['KeyC', 'down', '하강', 34, 92, 56, 'heli host'], ['KeyV', 'eye', '시점', 100, 176, 46, 'heli jet ride'], ['Space', 'nade', '폭탄', 34, 160, 56, 'jet'], ['KeyN', 'next', '다음 사람', 104, 124, 58, 'host'],
];
const css = `
#tc,#tc *{box-sizing:border-box;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
#tc{position:fixed;inset:0;z-index:12;pointer-events:none;display:none;font-family:"Noto Sans KR",system-ui,sans-serif;--u:1px;--sl:env(safe-area-inset-left,0px);--sr:env(safe-area-inset-right,0px);--sb:env(safe-area-inset-bottom,0px)}
body.touch #tc{display:block} body.touch{overscroll-behavior:none;touch-action:manipulation} body.touch.tcPlay,body.touch.tcPlay *{touch-action:none}
#tcLook{position:fixed;inset:0;z-index:8;display:none} body.touch.tcPlay #tcLook{display:block}
#tcZone{position:absolute;left:0;bottom:0;width:40%;height:74%;pointer-events:auto;display:none} body.tcPlay #tcZone{display:block}
#tcStick{position:absolute;width:calc(112*var(--u));height:calc(112*var(--u));margin:calc(-56*var(--u));border-radius:50%;border:2px solid rgba(255,255,255,.4);background:rgba(12,16,20,.25);opacity:.6;left:calc(var(--sl) + 88*var(--u));bottom:calc(var(--sb) + 86*var(--u));pointer-events:none;display:none} body.tcPlay #tcStick{display:block}
#tcStick.on{opacity:1} #tcStick i{position:absolute;left:50%;top:50%;width:46%;height:46%;margin:-23%;border-radius:50%;background:rgba(255,255,255,.6);box-shadow:0 1px 6px rgba(0,0,0,.5)} #tcStick b{position:absolute;left:0;right:0;top:calc(-22*var(--u));text-align:center;font:800 calc(11*var(--u))/1 "Noto Sans KR",system-ui,sans-serif;color:#ffe08a;text-shadow:0 1px 3px #000;opacity:0} #tcStick.run b{opacity:1} #tcStick.run{border-color:#ffd36a}
.tcb{position:absolute;display:none;flex-direction:column;align-items:center;justify-content:center;gap:1px;border-radius:50%;border:1.500px solid rgba(255,255,255,.42);background:rgba(12,16,20,.4);color:#fff;pointer-events:auto;padding:0;font:800 calc(9.500*var(--u))/1 "Noto Sans KR",system-ui,sans-serif;text-shadow:0 1px 3px #000;transform:translateZ(0);white-space:nowrap}
.tcb svg{width:46%;height:46%;pointer-events:none;filter:drop-shadow(0 1px 1px rgba(0,0,0,.6))} .tcb.show{display:flex} .tcb.dim{opacity:.38} .tcb.hot{border-color:#ffd36a;color:#ffe08a;background:rgba(70,52,8,.62)} .tcb.fire{background:rgba(190,45,32,.5);border-color:rgba(255,190,180,.7)} .tcb.fire svg{width:52%;height:52%} .tcb.press{background:rgba(255,255,255,.4);color:#fff}
#tcTop{position:absolute;right:calc(var(--sr) + 8px);top:8px;display:none;gap:8px} body.tcPlay #tcTop{display:flex} #tcTop button,#tcMini{pointer-events:auto;height:36px;min-width:44px;padding:0 10px;border-radius:8px;border:1.500px solid rgba(255,255,255,.35);background:rgba(12,16,20,.55);color:#fff;font:800 13px/1 "Noto Sans KR",system-ui,sans-serif}
#tcMini{position:fixed;z-index:12;right:calc(env(safe-area-inset-right,0px) + 8px);top:8px;display:none} body.tcOffer #tcMini{display:block}
#tcSkip{position:absolute;right:calc(var(--sr) + 14px);bottom:calc(var(--sb) + 10px);display:none;pointer-events:auto;padding:12px 18px;border:0;border-radius:8px;background:rgba(0,0,0,.65);color:#fff;font:800 15px/1 "Noto Sans KR",system-ui,sans-serif} body.tcFilm #tcSkip{display:block} body.touch #film button,body.touch #cine .skip{display:none}
#tcTurn{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(8,10,13,.93);color:#fff;text-align:center;pointer-events:auto;font-size:15px;line-height:1.5;padding:20px} #tcTurn b{font-size:22px} #tcTurn svg{width:64px;height:64px;color:#ffd36a} body.touch.tcTurned #tcTurn{display:flex}
#tcBag{display:none;gap:8px;margin-top:12px;flex-wrap:wrap} body.touch #tcBag{display:flex} #tcBag button{padding:11px 16px;border:0;border-radius:6px;background:rgba(255,255,255,.14);color:#fff;font:800 14px/1 "Noto Sans KR",system-ui,sans-serif} #tcBag .x{background:#b23325}
body.touch #hotbar,body.touch #invPanel,body.touch #wpnPick{pointer-events:auto} body.touch #invPanel{z-index:14}
/* the screen of a phone is small: everything moves out of the way of the thumbs */
body.touch #pauseHint,body.touch #compass,body.touch #compassCaret,body.touch #compassNum,body.touch .hs.empty,body.touch .hs em,body.touch #slots,body.touch #fireMode,body.touch #status .name,body.touch #armorQ kbd{display:none} body.touch #armor{margin-bottom:4px;padding-right:32px;gap:2px} body.touch #armor .ap{height:7px} body.touch #armorQ{font-size:12px;right:0;gap:3px} body.touch #hpNum{display:none} body.touch #slow{top:auto;bottom:-15px;font-size:9.500px}
body.touch #topLeft{left:calc(env(safe-area-inset-left,0px) + 8px);top:8px;gap:4px;max-width:min(300px,36vw)} body.touch #objective{font-size:12px;line-height:1.35;padding:5px 9px} body.touch #objective small{font-size:9.500px} body.touch #enemyBox{font-size:11px;padding:3px 9px} body.touch #enemyLeft{font-size:14px} body.touch #squadHp{margin-top:0;width:122px;gap:2px} body.touch #squadHp div{font-size:9.500px;grid-template-columns:38px 1fr;padding:1px 5px}
body.touch #killfeed{right:calc(env(safe-area-inset-right,0px) + 8px);top:52px;gap:3px} body.touch .feedItem{font-size:10.500px;padding:3px 8px} body.touch .feedItem:nth-child(n+3){display:none} body.touch #fps{right:auto;left:50%;top:4px;transform:translateX(-50%)}
body.touch #hotbar{bottom:calc(env(safe-area-inset-bottom,0px) + 6px);gap:5px} body.touch .hs{width:52px;height:40px;padding-top:5px;line-height:1.25} body.touch .hs b{font-size:12px} body.touch .hs small{font-size:9px}
body.touch #marker{left:0} body.touch #status{left:50%;margin-left:-136px;width:126px;bottom:calc(env(safe-area-inset-bottom,0px) + 58px)} body.touch #hpNum{font-size:15px;top:-20px} body.touch #weapon{right:auto;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 50px);padding:2px 10px;text-align:left;background:linear-gradient(90deg,rgba(16,18,22,.6),transparent)} body.touch #ammo{justify-content:flex-start;gap:5px} body.touch #mag{font-size:26px} body.touch #reserve{font-size:13px;max-width:128px;line-height:1.15} body.touch #wpnName{font-size:10px;letter-spacing:.5px} body.touch #gren{position:absolute;left:104px;bottom:4px;font-size:12px;white-space:nowrap}
body.touch #prompt{bottom:122px;font-size:13px} body.touch #pickPrompt{top:auto;bottom:146px;font-size:13px;padding:5px 12px;white-space:nowrap} body.touch #strike{left:auto;right:calc(env(safe-area-inset-right,0px) + 8px);bottom:auto;top:104px;font-size:10.500px;padding:2px 7px} body.touch #strike i{width:40px}
body.touch #banner{top:52px;width:52vw;padding:4px 10px 6px} body.touch #banner b{font-size:21px} body.touch #banner span{font-size:12.500px} body.touch #toast{top:20px;font-size:12.500px;padding:5px 12px;white-space:nowrap} body.touch #boss{top:22px;width:240px;margin-left:-120px;font-size:11px} body.touch #capture{top:33%;width:220px;margin-left:-110px;font-size:12.500px} body.touch #coverWarn{font-size:20px;top:30%} body.touch #coverWarn small{font-size:10px} body.touch #tankWarn{font-size:13px;white-space:nowrap} body.touch #combo{font-size:20px;top:63%}
body.touch #cole{bottom:auto;top:27%;width:min(430px,50vw);padding:5px 10px;gap:9px} body.touch #cole .en{font-size:12.500px} body.touch #cole .ko{font-size:11px} body.touch #cole .tag b{font-size:14px} body.touch #crew{bottom:52px;font-size:11.500px}
body.touch #dropHint{bottom:26%;font-size:14px;white-space:nowrap} body.touch #altMeter{right:auto;left:calc(env(safe-area-inset-left,0px) + 12px);top:10px;transform:none;font-size:18px} body.touch #wpnPick{left:auto;right:calc(env(safe-area-inset-right,0px) + 10px);top:50px;transform:none;padding:5px 7px;font-size:12px;min-width:150px} body.touch #wpnPick kbd{display:none} body.touch #wpnPick .t{margin-bottom:3px;font-size:11.500px} body.touch #wpnPick .w{padding:5px 8px;margin-top:3px;background:rgba(255,255,255,.08)} body.touch.tcFalling #topLeft,body.touch.tcFalling #strike,body.touch.tcFalling #status,body.touch.tcFalling #weapon,body.touch.tcFalling #hotbar,body.touch.tcFalling #cross,body.touch.tcMachine #gren,body.touch.tcMachine #hotbar{display:none}
body.touch.spectator #strike{display:none}
@media (max-height:520px){body.touch .card{padding:14px 18px} body.touch .screen{padding:10px 0} body.touch .card h1{font-size:26px} body.touch .sub{font-size:12.500px;margin:6px 0 10px} body.touch .btn{padding:11px 24px;font-size:15px;margin-top:10px} body.touch #endTitle{font-size:32px} body.touch #endStats div{padding:7px} body.touch #endStats b{font-size:19px} body.touch #lbWrap{margin:1.500vh 2vw 0 0} body.touch #lobby .lc{max-height:97vh;padding:12px 16px} body.touch #lobby .code{font-size:38px} body.touch #lbStory{top:4vh} body.touch #invPanel{padding:10px 12px} body.touch #invPanel h3{margin-bottom:6px;font-size:14px} body.touch .ic{min-height:58px;padding:6px 8px} body.touch .ic b{font-size:13px;margin-bottom:1px} body.touch .ic span{font-size:9.500px} body.touch .ic i{margin-top:2px;font-size:11px} body.touch .ic.empty span{margin-top:8px}}
body.touch #invPanel h3 small{display:none}
body.tcBagOn .tcb,body.tcBagOn #tcZone,body.tcBagOn #tcStick{display:none!important}
.keysM{display:none!important} body.touch .keysM{display:grid!important} body.touch .keysK{display:none!important}
.tcToggle{width:100%;margin:0 0 12px;padding:11px 14px;border:1px solid var(--line);border-left:4px solid #777;background:rgba(255,255,255,.07);color:#fff;font:800 14px/1.2 "Noto Sans KR",system-ui,sans-serif;text-align:left;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px} .tcToggle em{font-style:normal;padding:3px 10px;border-radius:20px;background:#555} body.touch .tcToggle{border-left-color:#5fbf6a} body.touch .tcToggle em{background:#2f8f3f} .tcRows{display:none} body.touch .tcRows{display:block}
`;

export function setupTouch(game, input, settings, save, audioWake) {
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const look = document.createElement('div'); look.id = 'tcLook'; document.body.appendChild(look);
  const el = document.createElement('div'); el.id = 'tc'; el.innerHTML = `<div id="tcZone"></div><div id="tcStick"><b>달리기</b><i></i></div><div id="tcTop"><button type="button" data-a="bag">가방</button><button type="button" data-a="pause" aria-label="일시정지">❚❚</button></div><button type="button" id="tcSkip">건너뛰기 ▶</button><div id="tcTurn">${I('<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M3 9a10 10 0 0 0 1 9M2.500 16l1.500 2 2-1"/>')}<b>휴대폰을 가로로 돌려 주세요</b><span>안 돌아가면 휴대폰의 <b style="font-size:inherit">화면 회전 잠금</b>을 꺼 주세요.</span></div>`;
  const q = s => el.querySelector(s), zone = q('#tcZone'), stick = q('#tcStick'), knob = q('#tcStick i'), cl = document.body.classList;
  const btns = B.map(([key, pic, name, x, y, d, where]) => { const b = document.createElement('div'); b.className = 'tcb' + (key === 'fire' ? ' fire' : ''); b.innerHTML = PIC[pic] + (name ? `<span>${name}</span>` : ''); const u = n => `calc(${n}*var(--u))`;
    b.style.width = b.style.height = u(d); b.style[x < 0 ? 'left' : 'right'] = `calc(var(${x < 0 ? '--sl' : '--sr'}) + ${Math.abs(x) - d / 2}*var(--u))`; b.style.bottom = `calc(var(--sb) + ${y - d / 2}*var(--u))`; el.appendChild(b); return { b, key, where: where.split(' '), vis: false, cls: '' }; });
  el.appendChild(q('#tcTurn')); document.body.appendChild(el);
  const mini = document.createElement('button'); mini.id = 'tcMini'; mini.type = 'button'; mini.textContent = '모바일 조작 켜기'; document.body.appendChild(mini); mini.onclick = () => set(true);
  const bag = document.createElement('div'); bag.id = 'tcBag'; bag.innerHTML = '<button type="button" data-k="KeyX">든 무기 버리기</button><button type="button" class="x" data-a="bag">닫기</button>'; document.getElementById('invPanel').appendChild(bag);
  for (const id of ['banner', 'toast', 'objText', 'dropHint', 'wpnPick', 'pickPrompt', 'prompt', 'strike', 'crew']) wrap(document.getElementById(id));
  for (const e of document.querySelectorAll('#menu .sub')) wrap(e);
  let wrapN = 0; const lateWrap = () => { if (wrapN++ > 3) return; for (const id of ['strike', 'crew']) { const e = document.getElementById(id); if (e && !wrapped.some(w => w.el === e)) wrap(e); } };

  // ---------- keys. A quick tap can be shorter than one picture: the key stays down until the game has seen it ----------
  let frame = 0, late = []; const downAt = {}, held = {};
  const send = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
  const down = code => { if (held[code]) return; held[code] = true; downAt[code] = frame; late = late.filter(l => l[0] !== code || (l[1](), false)); if (code === 'fire') input.mouseL = true; else send('keydown', code); };
  const up = code => { if (!held[code]) return; held[code] = false; const f = () => { if (code === 'fire') input.mouseL = false; else send('keyup', code); }; if (frame > downAt[code]) f(); else late.push([code, f, downAt[code] + 2]); };
  const tap = code => { down(code); up(code); };
  const freeAll = () => { for (const k of Object.keys(held)) if (held[k]) { held[k] = false; if (k === 'fire') input.mouseL = false; else send('keyup', k); } for (const l of late) l[1](); late = []; for (const o of btns) o.b.classList.remove('press'); looks.clear(); fires.clear(); touch.looking = 0; touch.jx = touch.jy = 0; };

  // ---------- look: every finger on the free screen (or on the fire button) turns the head ----------
  const looks = new Map(), fires = new Set(); let U = 1;
  const lookDown = e => { looks.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); touch.looking = looks.size; };
  const lookMove = e => { const l = looks.get(e.pointerId); if (!l) return; const dx = e.clientX - l.x, dy = e.clientY - l.y; l.x = e.clientX; l.y = e.clientY;
    if (touch.mode === 'jet') { const c = v => Math.max(-1, Math.min(1, v / (64 * U))); touch.jx = c(l.x - l.x0); touch.jy = c(l.y - l.y0); return; }
    const p = game.player, aim = p && p.ads ? (p.wdef && p.wdef.scope ? 0.4 : 0.62) : 1, k = 2.3 * settings.touchSens * aim; input.mdx += dx * k; input.mdy += dy * k * 0.85; };
  const lookUp = e => { looks.delete(e.pointerId); touch.looking = looks.size; if (!looks.size) touch.jx = touch.jy = 0; };
  const grab = (n, f) => n.addEventListener('pointerdown', e => { if (!touch.on) return; e.preventDefault(); e.stopPropagation(); try { n.setPointerCapture(e.pointerId); } catch (x) { /* a finger that is already gone */ } f(e); });
  const drop = (n, f) => { for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) n.addEventListener(t, f); };
  grab(look, lookDown); look.addEventListener('pointermove', lookMove); drop(look, lookUp);
  for (const o of btns) { const fire = o.key === 'fire';
    grab(o.b, e => { o.b.classList.add('press'); if (fire) { fires.add(e.pointerId); lookDown(e); } down(o.key); }); if (fire) o.b.addEventListener('pointermove', lookMove);
    drop(o.b, e => { o.b.classList.remove('press'); if (fire) { fires.delete(e.pointerId); lookUp(e); if (fires.size) return; } up(o.key); }); }

  // ---------- the stick appears under the thumb; pushed far forward = run ----------
  let sid = null, ox = 0, oy = 0;
  const stickEnd = () => { sid = null; touch.sx = touch.sy = 0; touch.run = false; stick.classList.remove('on', 'run'); stick.style.left = stick.style.bottom = ''; knob.style.transform = ''; };
  const stickMove = e => { if (e.pointerId !== sid) return; const R = 50 * U; let x = (e.clientX - ox) / R, y = (e.clientY - oy) / R; const d = Math.hypot(x, y), run = d > (touch.run ? 1.05 : 1.3) && -y > Math.abs(x) * 0.9;
    if (d > 1) { x /= d; y /= d; } if (run !== touch.run) { touch.run = run; stick.classList.toggle('run', run); if (run && touch.mode === 'foot') input.crouchToggle = false; }
    const z = v => Math.abs(v) < 0.24 ? 0 : v; touch.sx = z(x); touch.sy = -z(y); knob.style.transform = `translate(${x * R}px,${y * R}px)`; };
  grab(zone, e => { if (sid !== null) return; sid = e.pointerId; const m = 58 * U; ox = Math.max(m, e.clientX); oy = Math.min(innerHeight - m, e.clientY); stick.style.left = ox + 'px'; stick.style.bottom = (innerHeight - oy) + 'px'; stick.classList.add('on'); stickMove(e); });
  zone.addEventListener('pointermove', stickMove); drop(zone, e => { if (e.pointerId === sid) stickEnd(); });

  // ---------- the rest: pause, bag, weapon slots, skip ----------
  const act = a => { if (a === 'bag') game.hud && game.hud.toggleInv(); if (a === 'pause') { stickEnd(); freeAll(); game.pause(); } };
  for (const b of [...el.querySelectorAll('[data-a]'), ...bag.children]) grab(b, () => { if (b.dataset.k) tap(b.dataset.k); else act(b.dataset.a); });
  let skip = false; q('#tcSkip').onclick = () => { skip = true; };   // remembered until the film can take it (its sound may still be loading)
  const pick = (box, sel) => grab(box, e => { const n = e.target.closest && e.target.closest(sel); if (!n) return; const i = [...n.parentNode.querySelectorAll(sel)].indexOf(n); if (i >= 0 && i < 8) tap('Digit' + (i + 1)); });
  pick(document.getElementById('hotbar'), '.hs'); pick(document.getElementById('invGrid'), '.ic'); pick(document.getElementById('wpnPick'), '.w');
  // fingers must not zoom, scroll or act as a mouse while playing
  const stop = e => { if (touch.on && cl.contains('tcPlay') && e.cancelable) e.preventDefault(); }; for (const n of [look, el]) for (const t of ['touchstart', 'touchmove']) n.addEventListener(t, stop, { passive: false });
  document.addEventListener('gesturestart', e => { if (touch.on) e.preventDefault(); });
  // phones only allow the full screen and the sound after a finger was lifted
  let full = false; addEventListener('pointerup', () => { if (!touch.on || game.state !== 'play') return; if (audioWake) audioWake(); if (full || !touch.coarse) return; full = true; goFull(); });
  const goFull = () => { const d = document.documentElement; if (document.fullscreenElement || !d.requestFullscreen || /[?&]test/.test(location.search)) return; try { const p = d.requestFullscreen({ navigationUI: 'hide' }); if (p) p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {}); } catch (e) { /* iPhone: only from the home screen */ } };
  addEventListener('orientationchange', () => setTimeout(() => { game.renderer && game.resize(); size(); }, 250)); addEventListener('resize', () => size()); addEventListener('blur', () => { if (touch.on) { stickEnd(); freeAll(); } });
  const size = () => { U = Math.max(0.78, Math.min(1.35, Math.min(innerHeight / 375, innerWidth / 667))) * settings.touchSize; el.style.setProperty('--u', U + 'px'); };

  // ---------- on / off ----------
  const show = () => { cl.toggle('touch', touch.on); for (const b of document.querySelectorAll('.tcToggle em')) b.textContent = touch.on ? 'ON' : 'OFF'; for (const w of wrapped) if (w.raw !== undefined) w.set[w.prop](T(w.raw)); size(); };
  function set(on, quiet) {
    if (!on) { stickEnd(); freeAll(); input.adsToggle = false; } touch.on = !!on; touch.mode = ''; sig = ''; if (!quiet) { settings.touch = touch.on; save(); }
    if (on) { input.keys = {}; input.mouseL = input.mouseR = false; input.unlock(); } show(); if (!quiet && game.hud && game.state === 'play') game.hud.toast(on ? '모바일 조작 ON' : '모바일 조작 OFF' + (touch.coarse ? '' : ' — 화면을 클릭하면 마우스로 돌아가요'));
  }
  addEventListener('keydown', e => { if (e.code !== 'KeyM' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return; set(!touch.on); });
  for (const b of document.querySelectorAll('.tcToggle')) b.onclick = () => set(!touch.on);
  for (const [c, k] of [['.tcSens', 'touchSens'], ['.tcSize', 'touchSize']]) { const all = document.querySelectorAll(c); for (const r of all) { r.value = settings[k]; r.oninput = () => { settings[k] = +r.value; for (const o of all) o.value = r.value; save(); size(); }; } }

  // ---------- which buttons are there now (looks only at a few values; the page is touched when something changed) ----------
  let sig = '';
  const modeNow = () => {
    const g = game, p = g.player, I2 = g.intro; if (g.state !== 'play' || g.menuOpen || !p) return ''; if ((g.film && g.film.on) || (I2 && I2.active && I2.cine && I2.cine.on)) return 'film'; if (g.mp && g.mp.isHost) return 'host';
    if (I2 && I2.active) return I2.stage === 'plane' ? 'plane' : I2.stage === 'heli' ? 'drop' : I2.stage === 'fall' ? 'fall' : 'chute'; if (!p.alive) return 'dead'; if (p.inJet) return p.inJet.isHeli ? 'heli' : 'jet'; if (p.inVehicle) return p.inVehicle.gun === 'mg' ? 'mg' : 'tank'; return p.aboard && p.aboard.kind === 'heli' ? 'ride' : 'foot';
  };
  const near = p => !!(p.nearUse || p.nearDrop || p.nearTank || p.nearJet || p.nearZip || p.nearRide || p.nearMortar || (game.map === 5 && game.mission.phase === 2));
  const state = o => { const p = game.player, foot = touch.mode === 'foot'; switch (o.key) {
    case 'KeyE': return input.adsToggle ? 'hot' : ''; case 'KeyZ': return foot ? near(p) ? 'hot' : 'dim' : ''; case 'KeyC': return foot && input.crouchToggle ? 'hot' : ''; case 'KeyG': return foot && !p.grenades ? 'dim' : ''; case 'KeyV': return foot && !p.shields ? 'dim' : ''; case 'KeyQ': return !p.spare || p.armor >= 150 ? 'dim' : p.armor <= 100 ? 'hot' : '';
    case 'KeyY': return game.map === 7 ? 'gone' : game.strike && game.strike.n >= 14 ? 'hot' : 'dim'; case 'Slash': return foot ? game.map === 7 ? 'gone' : game.nvg ? 'hot' : '' : 'hot'; case 'KeyB': return p.weapon === 'ak' ? p.akScope ? 'hot' : '' : 'gone'; case 'KeyT': return game.mp && game.mp.cole ? '' : 'gone'; case 'KeyR': return p.wdef && p.weapon !== 'rpg' && p.mag <= p.wdef.mag * 0.25 && p.reserve > 0 ? 'hot' : ''; } return ''; };
  touch.update = () => {
    lateWrap(); const m = touch.on ? modeNow() : '', turned = touch.on && !!m && innerHeight > innerWidth, bagOn = !!m && m !== 'film' && game.hud.invOpen, s = m + touch.on + turned + bagOn + (game.state === 'play' && !game.menuOpen);
    if (s !== sig) { sig = s; if (m !== touch.mode) { if (!m || m === 'film') stickEnd(); freeAll(); touch.mode = m; if (touch.on) input.adsToggle = input.crouchToggle = false; }
      cl.toggle('tcPlay', !!m && m !== 'film'); cl.toggle('tcFilm', m === 'film'); cl.toggle('tcTurned', turned); if (bagOn) { stickEnd(); freeAll(); } cl.toggle('tcBagOn', bagOn); cl.toggle('tcFalling', m === 'fall' || m === 'chute' || m === 'plane' || m === 'drop'); cl.toggle('tcMachine', m === 'tank' || m === 'mg' || m === 'jet' || m === 'heli'); cl.toggle('tcOffer', !touch.on && touch.coarse && game.state === 'play' && !game.menuOpen); touch.turned = turned; }
    if (!m) return; for (const o of btns) { const c = o.where.includes(m) ? state(o) : 'gone', v = c !== 'gone'; if (v !== o.vis) { o.vis = v; o.b.classList.toggle('show', v); } if (v && c !== o.cls) { o.b.classList.remove('hot', 'dim'); if (c) o.b.classList.add(c); o.cls = c; } }
  };
  // start of a frame: let go of the short taps the game has seen; end: the stick joins the keyboard
  touch.tick = () => { frame++; if (late.length) late = late.filter(l => l[2] > frame || (l[1](), false)); };
  touch.fill = o => { const m = touch.mode; if (skip) { const f = m !== 'film' ? null : game.film && game.film.on ? game.film : game.intro && game.intro.cine; if (!f) skip = false; else if (f.t > 0.6) { o.skip = true; skip = false; } } if (!o.mx) o.mx = touch.sx; if (!o.mz) o.mz = touch.sy; if (touch.run && !o.fire) o.sprint = true; if (touch.looking) { o.turning = true; o.keyboardLook = true; } if (m === 'jet') { o.dx = touch.jx / 9; o.dy = touch.jy / 9; } return o; };
  game.touchUpdate = touch.update; touch.set = set; touch.goFull = goFull; touch.on = settings.touch === null || settings.touch === undefined ? touch.coarse : !!settings.touch; show();
}
