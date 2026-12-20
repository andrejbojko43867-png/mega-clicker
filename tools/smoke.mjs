// Headless smoke test: builds the world + actors under Node with a stubbed
// canvas/DOM, simulates frames and exercises game logic. Run: npm run smoke
let failures = 0;
function ok(cond, msg) {
  if (cond) console.log('  ✓ ' + msg);
  else { failures++; console.error('  ✗ FAIL: ' + msg); }
}

/* ---------- browser stubs ---------- */
const makeCtx = (canvas) => new Proxy({ __c: canvas }, {
  get(t, p) {
    if (p === 'canvas') return t.__c;
    if (p in t) return t[p];
    return () => ({ addColorStop() {} });
  },
  set(t, p, v) { t[p] = v; return true; },
});
function makeEl(id) {
  const el = {
    id, style: {}, children: [], className: '', textContent: '', innerHTML: '',
    value: '', disabled: false, title: '', _h: {},
    classList: {
      _s: new Set(),
      add(c) { this._s.add(c); },
      remove(c) { this._s.delete(c); },
      toggle(c, on) { on === undefined ? (this._s.has(c) ? this._s.delete(c) : this._s.add(c)) : (on ? this._s.add(c) : this._s.delete(c)); },
      contains(c) { return this._s.has(c); },
    },
    appendChild(c) { this.children.push(c); return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); },
    remove() {},
    addEventListener(type, fn) { (this._h[type] = this._h[type] || []).push(fn); },
    removeEventListener() {},
    emit(type, ev) { (this._h[type] || []).forEach(fn => fn(ev || { preventDefault() {} })); },
    focus() {}, blur() {},
    querySelector() { return makeEl(id + '>q'); },
    get firstChild() { return this.children[0]; },
  };
  return el;
}
const elRegistry = new Map();
// как в браузере: известные id есть в index.html, остальных нет (null)
import fs from 'node:fs';
const htmlIds = new Set(
  [...fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8').matchAll(/id="([^"]+)"/g)].map(m => m[1])
);
const elById = (id) => {
  if (elRegistry.has(id)) return elRegistry.get(id);
  if (!htmlIds.has(id)) return null; // нет такого элемента
  const el = makeEl(id);
  elRegistry.set(id, el);
  return el;
};

globalThis.window = globalThis;
globalThis.document = {
  createElement(tag) {
    if (tag === 'canvas') {
      const c = { width: 0, height: 0, style: {} };
      c.getContext = () => makeCtx(c);
      return c;
    }
    return makeEl('dyn:' + tag);
  },
  getElementById: elById,
  querySelector: (sel) => makeEl('sel:' + sel),
  addEventListener() {},
  removeEventListener() {},
  hidden: false,
};

const THREE = await import('three');
const { buildWorld } = await import('../src/world.js');
const { Player, SIZE_SCALE, SIZE_NAME } = await import('../src/player.js');
const { NPC, NPC_DEFS, QUESTS, SHOP, getDialogue, npcQuestHint } = await import('../src/npc.js');
const { createDoll, restyleDoll } = await import('../src/dolls.js');

console.log('\n== 1. World construction ==');
const scene = new THREE.Scene();
let world;
try {
  world = buildWorld(scene);
  ok(true, 'buildWorld() без ошибок');
} catch (e) {
  console.error(e);
  ok(false, 'buildWorld() бросил: ' + e.message);
  process.exit(1);
}
ok(world.colliders.length > 60, `коллайдеров: ${world.colliders.length}`);
ok(world.circles.length > 25, `круговых коллайдеров: ${world.circles.length}`);
const byType = {};
for (const p of world.pickups) byType[p.type] = (byType[p.type] || 0) + 1;
ok(byType.doll === 5, `матрёшки-подборы: ${byType.doll} (нужно 5)`);
ok(byType.mushroom >= 5, `мухоморы: ${byType.mushroom}`);
ok(byType.flower >= 3, `цветы: ${byType.flower}`);
ok(byType.coin >= 10, `монеты: ${byType.coin}`);
ok(byType.berry >= 5, `ягоды: ${byType.berry}`);
ok(NPC_DEFS.length === 5, `NPC определено: ${NPC_DEFS.length}`);
ok(world.interactables.filter(i => i.kind === 'door').length === 5, 'двери: 5');
ok(world.interactables.filter(i => i.kind === 'chest').length === 1, 'сундук: 1');
ok(world.interactables.filter(i => i.kind === 'sign').length >= 3,
  'таблички: ' + world.interactables.filter(i => i.kind === 'sign').length);

console.log('\n== 2. Player physics: walk, collide, jump ==');
const player = new Player(scene, { doll: { dress: '#d8352a' } });
player.restore({ size: 2, pos: [0, 0, 30], yaw: 0, facing: Math.PI });
const fwd = { f: true, b: false, l: false, r: false, run: false, jump: false };
const dt = 1 / 60;
let minZ = 30;
for (let i = 0; i < 500; i++) {
  player.update(dt, fwd, world);
  world.update(dt, i * dt, player.pos);
  world.playerSize = player.size;
  if (player.pos.z < minZ) minZ = player.pos.z;
}
ok(Number.isFinite(player.pos.x) && Number.isFinite(player.pos.z) && Number.isFinite(player.pos.y),
  `позиция конечна: (${player.pos.x.toFixed(2)}, ${player.pos.y.toFixed(2)}, ${player.pos.z.toFixed(2)})`);
ok(player.pos.y >= -0.01, 'не провалился под землю');
ok(minZ < -5, `дошёл до Матушки-гиганта: minZ=${minZ.toFixed(2)}`);
ok(player.pos.z > -8, `остановлен пьедесталом: z=${player.pos.z.toFixed(2)}`);
ok(Math.abs(player.pos.x) < 0.6, `нет дрейфа вбок: x=${player.pos.x.toFixed(2)}`);

// jump
player.pos.set(0, 0, 30);
let peak = 0;
for (let i = 0; i < 90; i++) {
  player.update(dt, { f: false, b: false, l: false, r: false, run: false, jump: true }, world);
  peak = Math.max(peak, player.pos.y);
}
ok(peak > 0.9 && peak < 1.4, `высота прыжка: ${peak.toFixed(2)}`);

console.log('\n== 3. Механика размеров / нора / ящики ==');
// size1 (r=0.252) must be blocked by the 0.42-wide hole; size0 (r=0.176) passes
function crawlThroughHole(size) {
  world.playerSize = size;
  const p = { pos: new THREE.Vector3(22.6, 0, -24), radius: SIZE_SCALE[size] * 0.42 };
  for (let i = 0; i < 300; i++) world.resolveMove(p, p.pos.x + 0.02, -24);
  return p.pos.x;
}
ok(crawlThroughHole(1) < 23.6, `нора блокирует «маленькую»: x=${crawlThroughHole(1).toFixed(3)}`);
ok(crawlThroughHole(0) > 24.5, `нора пропускает «крошечную»: x=${crawlThroughHole(0).toFixed(3)}`);

ok(Math.abs(world.groundHeightAt(14, -9, 0.3, 1) - 0.7) < 1e-6, 'ящик: встать сверху (0.7)');
ok(world.groundHeightAt(-16, -14, 0.3, 1) === 0, 'внутри избы: пол (0)');
ok(world.groundHeightAt(0, -10, 0.3, 1) > 0.4, 'постамент Матушки: >0.4');

// wall blocks even at jump height (feet y=1.0 < wall top 2.6)
// тест идёт в глухую часть восточной стены избы Бабушки (z=-12)
const fakePJ = { pos: new THREE.Vector3(-13.0, 1.0, -12), radius: 0.36 };
world.resolveMove(fakePJ, -13.7, -12);
const xw = fakePJ.pos.x;
ok(xw <= -13.8 || xw >= -13.5, `стена блокирует на высоте прыжка: x=${xw.toFixed(2)}`);

console.log('\n== 4. NPC / диалоги / квесты ==');
const npcs = NPC_DEFS.map(d => {
  const n = new NPC(d, scene);
  // как в main.js
  world.circles.push({ x: n.pos.x, z: n.pos.z, r: 0.45, top: 1.4 });
  world.interactables.push({ kind: 'npc', npc: n, x: n.pos.x, z: n.pos.z, radius: 2.7 });
  return n;
});
ok(npcs.length === 5, `NPC создано: ${npcs.length}`);
ok(world.interactables.filter(i => i.kind === 'npc').length === 5, 'NPC-интерактивы: 5');
for (let i = 0; i < 30; i++) npcs.forEach(n => n.update(dt, player.pos));
ok(true, 'NPC update() без ошибок');

const states = [
  { quests: { dolls: 'none', mush: 'none', flow: 'none', letter: 'none' }, items: { dolls: 0, mush: 0, flow: 0, letter: 0 } },
  { quests: { dolls: 'active', mush: 'active', flow: 'active', letter: 'active' }, items: { dolls: 2, mush: 1, flow: 0, letter: 1 } },
  { quests: { dolls: 'active', mush: 'active', flow: 'active', letter: 'done' }, items: { dolls: 5, mush: 5, flow: 3, letter: 0 } },
  { quests: { dolls: 'done', mush: 'done', flow: 'done', letter: 'done' }, items: { dolls: 0, mush: 0, flow: 0, letter: 0 } },
];
let dcount = 0;
for (const def of NPC_DEFS) {
  for (const st of states) {
    const steps = getDialogue(def.id, st);
    if (Array.isArray(steps) && steps.length && steps[0].buttons && steps[0].buttons.length) dcount++;
    else ok(false, `диалог ${def.id} вернул пустой шаг для ${JSON.stringify(st.quests)}`);
    npcQuestHint(def.id, st);
  }
}
ok(dcount === NPC_DEFS.length * states.length, `диалогов проверено: ${dcount}`);

for (const [id, q] of Object.entries(QUESTS)) {
  ok(q.reward && q.reward.coins > 0 && q.reward.pattern, `награда ${id}: +${q.reward.coins} 🪙, узор «${q.reward.patternName}»`);
}
ok(SHOP.length >= 6, `товаров в лавке: ${SHOP.length}`);

console.log('\n== 5. Куклы и узоры ==');
const patterns = ['classic', 'dots', 'geo', 'stripes', 'berry', 'zharts', 'kuznets', 'venok', 'pocht', 'secret'];
for (const p of patterns) {
  try {
    const d = createDoll({ pattern: p });
    restyleDoll(d, { pattern: p, dress: '#2a5db0' });
    ok(true, `узор «${p}» рисуется`);
  } catch (e) {
    ok(false, `узор «${p}»: ${e.message}`);
  }
}
const giant = createDoll({ dress: '#d8352a' });
giant.scale.setScalar(6.5);
ok(giant.children.length >= 2, 'гигантская матрёшка создаётся');

console.log('\n== 6. Двери: закрытая блокирует, открытая пропускает ==');
const doorIt = world.interactables.find(i => i.kind === 'door');
ok(!!doorIt, `дверь-интерактив найдена (${doorIt && doorIt.name})`);
function walkThrough(door, open) {
  door.door.open = open;
  door.door.target = open ? -2.1 : 0;
  const p = { pos: new THREE.Vector3(door.x + 1.2, 0, door.z), radius: 0.36 };
  for (let i = 0; i < 300; i++) world.resolveMove(p, p.pos.x - 0.02, door.z);
  return p.pos.x;
}
const xClosed = walkThrough(doorIt, false);
ok(xClosed > doorIt.x - 1.0, `закрытая дверь блокирует: x=${xClosed.toFixed(2)} (дверь на ${doorIt.x.toFixed(2)})`);
const xOpen = walkThrough(doorIt, true);
ok(xOpen < doorIt.x - 1.0, `открытая дверь пропускает внутрь: x=${xOpen.toFixed(2)}`);
doorIt.door.open = true;
doorIt.door.target = -2.1;

console.log('\n== 7. Долгая симуляция (стабильность) ==');
player.restore({ size: 0, pos: [0, 0, 0], yaw: 0, facing: 0 });
let bad = 0;
const acts = [
  { f: true, b: false, l: false, r: false, run: true, jump: false },
  { f: false, b: true, l: false, r: false, run: false, jump: true },
  { f: false, b: false, l: true, r: false, run: true, jump: false },
  { f: false, b: false, l: false, r: true, run: false, jump: true },
];
for (let i = 0; i < 1200; i++) {
  player.update(dt, acts[i % 4], world);
  world.update(dt, i * dt, player.pos);
  world.playerSize = player.size;
  if (!Number.isFinite(player.pos.x) || !Number.isFinite(player.pos.z) || !Number.isFinite(player.pos.y)
    || player.pos.y < -0.01 || Math.abs(player.pos.x) > 46 || Math.abs(player.pos.z) > 46) bad++;
}
ok(bad === 0, `1200 кадров без выхода за пределы/NaN (bad=${bad})`);

console.log('\n== 8. Геометрия сцены: нет NaN, есть меши ==');
let meshCount = 0, nanMesh = 0, triCount = 0;
scene.traverse(o => {
  if (o.isMesh || o.isInstancedMesh) {
    meshCount++;
    const pos = o.geometry && o.geometry.attributes && o.geometry.attributes.position;
    if (pos) {
      for (let i = 0; i < pos.array.length; i++) {
        if (!Number.isFinite(pos.array[i])) { nanMesh++; break; }
      }
      triCount += (o.geometry.index ? o.geometry.index.count : pos.count) / 3;
    }
  }
});
ok(meshCount > 150, `мешей в сцене: ${meshCount}`);
ok(nanMesh === 0, `геометрий с NaN: ${nanMesh}`);
ok(triCount > 50000, `треугольников: ~${Math.round(triCount)}`);
let badMat = 0;
scene.traverse(o => {
  if ((o.isMesh || o.isInstancedMesh) && o.material) {
    const list = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of list) if (!m || m.opacity === undefined) badMat++;
  }
});
ok(badMat === 0, `материалов битых: ${badMat}`);

console.log('\n== 9. Размеры ==');
ok(SIZE_SCALE.length === 4 && SIZE_NAME.length === 4, '4 размера');
ok(SIZE_SCALE[0] < SIZE_SCALE[3], 'крошечная < большая');
player.size = 3;
ok(player.radius > 0.45, `радиус большой: ${player.radius.toFixed(3)}`);
player.size = 0;
ok(player.radius < 0.2, `радиус крошечной: ${player.radius.toFixed(3)}`);

console.log('\n== 10. UI (DOM-stub): меню, HUD, диалоги, рюкзак ==');
const { default: UI } = await import('../src/ui.js');
try {
  UI.init();
  ok(true, 'UI.init() без ошибок');
} catch (e) {
  ok(false, 'UI.init(): ' + e.message);
}
try {
  UI.showMenu(true);
  UI.hideMenu();
  UI.setNick('Тест', 'Сборщик', 'Средняя');
  UI.setSize('Большая');
  UI.setMood(55);
  UI.setRes({ coins: 10, dolls: 2, mush: 1, flow: 0, letter: true });
  UI.setQuests([{ title: 'Тест', count: 1, need: 5, hint: 'х' }]);
  UI.setQuests([]);
  UI.setHints([{ key: 'E', text: 'Тест' }]);
  UI.crosshair(true);
  UI.toast('тестовый тост');
  UI.chat('А', 'привет');
  UI.chat('А', 'дела', 'me');
  UI.chat('', 'системное', 'sys');
  ok(true, 'HUD-вызовы не бросают');
} catch (e) {
  ok(false, 'HUD: ' + e.message);
}
try {
  UI.openChat();
  elById('chat-input').value = '/help';
  elById('chat-form').emit('submit', { preventDefault() {} });
  ok(UI.chatOpen === false, 'чат: отправка формы закрывает ввод');
} catch (e) {
  ok(false, 'чат: ' + e.message);
}
let actSeen = null;
UI.h.dialogueAct = (a) => { actSeen = a; };
try {
  UI.openDialogue('Бабушка', 'Старшая', 'Тестовый текст', [
    { label: 'Принять', act: 'accept_dolls' }, { label: 'Пока', act: 'close' },
  ], '🪆');
  const btns = elById('dlg-btns').children;
  ok(btns.length === 2 && UI.dialogueOpen, 'диалог открыт, 2 кнопки');
  btns[0].onclick && btns[0].onclick();
  ok(actSeen === 'accept_dolls', `кнопка диалога вызывает act (${actSeen})`);
  UI.closeDialogue();
  ok(!UI.dialogueOpen, 'диалог закрыт');
} catch (e) {
  ok(false, 'диалог: ' + e.message);
}
try {
  UI.openInv({
    coins: 3, items: { dolls: 1, mush: 2, flow: 0, letter: 0 },
    patterns: [{ v: 'classic', n: 'Классика', worn: true }, { v: 'dots', n: 'Горошек', locked: true, price: 20 }],
    colors: [{ v: '#d8352a', n: 'Красное', worn: true }, { v: '#0f9ba8', n: 'Бирюза', locked: true, price: 25 }],
  });
  const invHasItems = String(elById('inv-grid').innerHTML).includes('Монеты');
  const invHasPats = elById('pat-grid').children.length >= 3;
  ok(UI.invOpen && invHasItems && invHasPats, 'рюкзак открыт, вещи и узоры есть');
  UI.hideInv();
  ok(!UI.invOpen, 'рюкзак закрыт');
} catch (e) {
  ok(false, 'рюкзак: ' + e.message);
}
try {
  UI.showHelp(); UI.hideHelp();
  UI.showPause(); UI.hidePause();
  UI.showErr('тест'); // оставляем скрытым
  elById('err').style.display = '';
  ok(!UI.anyModalOpen(), 'модалок нет');
} catch (e) {
  ok(false, 'pause/help: ' + e.message);
}
try {
  const patRow = elById('pat-row');
  ok(patRow.children.length >= 5, `паттернов в меню: ${patRow.children.length}`);
  ok(elById('dress-row').children.length === 6, 'цветов платья: 6');
  ok(elById('role-row').children.length === 3, 'ролей: 3');
  const before = patRow.children.length;
  patRow.children[1].onclick(); // клик по закрытому узору -> подсказка
  ok(patRow.children.length > before, 'клик по 🔒 показывает подсказку');
  patRow.children[0].onclick(); // выбор свободного узора
  ok(UI.sel.pattern === 'classic', 'выбор узора в меню работает');
} catch (e) {
  ok(false, 'меню: ' + e.message);
}

console.log(failures === 0
  ? '\n🪆 Все проверки пройдены!\n'
  : `\n❌ Провалено проверок: ${failures}\n`);
process.exit(failures === 0 ? 0 : 1);
