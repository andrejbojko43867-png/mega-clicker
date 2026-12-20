// 🪆 Матрёшка РП — main game module
import * as THREE from 'three';
import UI, { ROLES, PATTERNS, DRESS_COLORS, SCARF_COLORS } from './ui.js';
import { buildWorld } from './world.js';
import { Player, SIZE_SCALE, SIZE_NAME } from './player.js';
import { NPC, NPC_DEFS, QUESTS, SHOP, getDialogue, npcQuestHint } from './npc.js';
import { createDoll } from './dolls.js';
import { sfx, unlockAudio } from './audio.js';

const SAVE_KEY = 'matryoshka_rp_save_v1';

/* ================= renderer / scene ================= */
const canvas = document.getElementById('scene');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  UI.init();
  UI.showErr('Не удалось запустить WebGL. Открой игру в современном браузере с включённым ускорением графики.');
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 6, 34);
camera.lookAt(0, 3, -6);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

/* ================= world & actors ================= */
const world = buildWorld(scene);
const player = new Player(scene, { doll: {} });

const npcs = NPC_DEFS.map(def => {
  const n = new NPC(def, scene);
  world.circles.push({ x: n.pos.x, z: n.pos.z, r: 0.45, top: 1.4 });
  world.interactables.push({ kind: 'npc', npc: n, x: n.pos.x, z: n.pos.z, radius: 2.7 });
  return n;
});

/* ================= game state ================= */
const state = {
  started: false,
  nick: 'Матрёша',
  role: 'collector',
  dress: DRESS_COLORS[0].v,
  scarf: SCARF_COLORS[0].v,
  pattern: 'classic',
  coins: 0,
  items: { dolls: 0, mush: 0, flow: 0, letter: 0 },
  quests: { dolls: 'none', mush: 'none', flow: 'none', letter: 'none' },
  unlockedPat: ['classic'],
  unlockedColors: DRESS_COLORS.map(c => c.v),
  mood: 100,
  chestOpened: false,
  holeHinted: false,
  taken: [], // indices of collected pickups
};

const shells = []; // {size, x, z, mesh}
const keys = {};
let dialogueCtx = null; // {steps, idx, npc}
let wasInWater = false;
let hudTimer = 0;
let hintCache = '';
let saveTimer = 0;
let nextAmbient = 14;
let clockT = 0;

/* ================= labels / bubbles ================= */
const labelsEl = document.getElementById('labels');
const labelPool = new Map();
const bubbles = new Map();

function ensureLabel(key, cls = 'lbl') {
  let el = labelPool.get(key);
  if (!el) {
    el = document.createElement('div');
    el.className = cls;
    labelsEl.appendChild(el);
    labelPool.set(key, el);
  }
  el.style.display = 'block';
  return el;
}
function hideLabel(key) {
  const el = labelPool.get(key);
  if (el) el.style.display = 'none';
}
const _v = new THREE.Vector3();
function project(x, y, z) {
  _v.set(x, y, z).project(camera);
  if (_v.z > 1 || _v.z < -1) return null;
  return {
    x: (_v.x * 0.5 + 0.5) * window.innerWidth,
    y: (-_v.y * 0.5 + 0.5) * window.innerHeight,
  };
}
function setBubble(key, getPos, text, ttl = 4600) {
  let b = bubbles.get(key);
  if (!b) {
    const el = document.createElement('div');
    el.className = 'bubble';
    labelsEl.appendChild(el);
    b = { el, until: 0, pos: null };
    bubbles.set(key, b);
  }
  b.el.textContent = text;
  b.el.style.display = 'block';
  b.until = performance.now() + ttl;
  b.pos = getPos;
}
function updateBubbles() {
  const now = performance.now();
  for (const [key, b] of bubbles) {
    if (now > b.until) {
      b.el.style.display = 'none';
      b.pos = null;
      continue;
    }
    if (!b.pos) continue;
    const p = b.pos();
    const s = project(p.x, p.y, p.z);
    if (!s) { b.el.style.display = 'none'; continue; }
    b.el.style.display = 'block';
    b.el.style.left = s.x + 'px';
    b.el.style.top = s.y + 'px';
  }
}

/* ================= save / load ================= */
function save() {
  if (!state.started) return;
  const data = {
    v: 1,
    nick: state.nick, role: state.role,
    dress: state.dress, scarf: state.scarf, pattern: state.pattern,
    coins: state.coins, items: state.items, quests: state.quests,
    unlockedPat: state.unlockedPat, unlockedColors: state.unlockedColors,
    mood: state.mood, chestOpened: state.chestOpened, holeHinted: state.holeHinted,
    player: player.serialize(),
    shells: shells.map(s => ({ size: s.size, x: +s.x.toFixed(2), z: +s.z.toFixed(2) })),
    taken: world.pickups.map((p, i) => (p.taken && p.type !== 'berry' ? i : -1)).filter(i => i >= 0),
    sel: { dress: UI.sel.dress, scarf: UI.sel.scarf, role: UI.sel.role },
  };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
}
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    return d && d.v === 1 ? d : null;
  } catch (e) { return null; }
}
function hasSave() { return !!loadSave(); }

/* ================= HUD ================= */
function roleName() { return (ROLES.find(r => r.v === state.role) || ROLES[0]).n; }
function updateRes() {
  UI.setRes({
    coins: state.coins, dolls: state.items.dolls, mush: state.items.mush,
    flow: state.items.flow, letter: state.items.letter > 0,
  });
}
function updateQuestUI() {
  const list = [];
  for (const [id, q] of Object.entries(QUESTS)) {
    const st = state.quests[id];
    if (st === 'none') continue;
    if (st === 'done') { list.push({ title: q.title, done: true }); continue; }
    const n = Math.min(state.items[q.item] || 0, q.need);
    list.push({ title: q.title, count: n, need: q.need, ready: n >= q.need, hint: q.hint });
  }
  UI.setQuests(list);
}
function updateSizeUI() { UI.setSize(SIZE_NAME[player.size]); }
function updateAllHUD() { updateRes(); updateQuestUI(); updateSizeUI(); UI.setMood(state.mood); }

/* ================= dialogue ================= */
function openNpcDialogue(npc) {
  const steps = getDialogue(npc.id, { quests: state.quests, items: state.items });
  dialogueCtx = { steps, idx: 0, npc };
  renderDialogueStep();
  state.mood = Math.min(100, state.mood + 4);
  sfx('click');
}
function renderDialogueStep() {
  const { steps, idx, npc } = dialogueCtx;
  const step = steps[idx];
  UI.openDialogue(
    npc.name, npc.role, step.text,
    step.buttons.map(b => ({ label: b.label, act: b.act, cls: b.act === 'close' ? 'ghost' : '' })),
    '🪆'
  );
}
function openSignDialogue(it) {
  dialogueCtx = null;
  UI.openDialogue(it.title, 'Табличка деревни', it.text,
    [{ label: 'Понятно', act: 'close', cls: 'ghost' }], '🪧');
}
function openShop(npc) {
  dialogueCtx = { shop: true, npc: npc || null };
  const items = SHOP.map(s => {
    const owned = s.type === 'pattern'
      ? state.unlockedPat.includes(s.id)
      : state.unlockedColors.includes(s.dress);
    return {
      label: owned ? `✅ ${s.name}` : `${s.name} — ${s.price} 🪙`,
      act: owned ? 'noop' : `buy:${s.id}`,
      disabled: owned || state.coins < s.price,
      owned,
    };
  });
  UI.openDialogue(
    'Лавка Семёна', 'Торговец',
    `Узоры и цвета для платья. В копилке: ${state.coins} 🪙. Надеть купленное можно в рюкзаке (Tab).`,
    [...items, { label: '← Назад', act: 'back', cls: 'ghost' }],
    '🪆'
  );
}
function dialogueAct(act) {
  if (act === 'noop') return;
  if (act === 'close') { UI.closeDialogue(); return; }
  if (act === 'back') {
    if (dialogueCtx && dialogueCtx.npc) { openNpcDialogueRefresh(); }
    else UI.closeDialogue();
    return;
  }
  if (act === 'shop') { openShop(dialogueCtx && dialogueCtx.npc); return; }
  if (act.startsWith('buy:')) {
    const id = act.slice(4);
    const item = SHOP.find(s => s.id === id);
    if (!item) return;
    const owned = item.type === 'pattern'
      ? state.unlockedPat.includes(item.id)
      : state.unlockedColors.includes(item.dress);
    if (owned) return;
    if (state.coins < item.price) { sfx('denied'); UI.toast('Не хватает монет 🪙'); return; }
    state.coins -= item.price;
    if (item.type === 'pattern') state.unlockedPat.push(item.id);
    else state.unlockedColors.push(item.dress);
    sfx('reward');
    UI.toast(`Куплено: ${item.name}! Надень в рюкзаке (Tab)`);
    updateRes();
    save();
    openShop(dialogueCtx && dialogueCtx.npc);
    return;
  }
  if (act.startsWith('accept_')) {
    const qid = act.slice(7);
    state.quests[qid] = 'active';
    sfx('click');
    UI.toast(`Новое задание: ${QUESTS[qid].title} 📜`);
    updateQuestUI();
    save();
    UI.closeDialogue();
    return;
  }
  if (act.startsWith('turnin_')) {
    const qid = act.slice(7);
    turnInQuest(qid);
    UI.closeDialogue();
    return;
  }
  UI.closeDialogue();
}
function openNpcDialogueRefresh() {
  const npc = dialogueCtx.npc;
  const steps = getDialogue(npc.id, { quests: state.quests, items: state.items });
  dialogueCtx = { steps, idx: 0, npc };
  renderDialogueStep();
}
function turnInQuest(qid) {
  const q = QUESTS[qid];
  state.items[q.item] = Math.max(0, (state.items[q.item] || 0) - q.need);
  state.coins += q.reward.coins;
  if (q.reward.pattern && !state.unlockedPat.includes(q.reward.pattern)) {
    state.unlockedPat.push(q.reward.pattern);
  }
  state.quests[qid] = 'done';
  state.mood = Math.min(100, state.mood + 15);
  sfx('quest');
  UI.toast(`✅ ${q.title}: +${q.reward.coins} 🪙 и узор «${q.reward.patternName}»`, 4800);
  updateAllHUD();
  save();
}

/* ================= split / merge (матрёшка-механика) ================= */
function playerDollOpts() {
  return { dress: state.dress, scarf: state.scarf, pattern: state.pattern };
}
function splitDoll() {
  if (player.size <= 0) {
    sfx('denied');
    UI.toast('Ты и так самая крошечная! 🐭');
    return;
  }
  const old = player.size;
  const mesh = createDoll({ ...playerDollOpts(), scale: SIZE_SCALE[old] });
  mesh.position.set(player.pos.x, player.pos.y, player.pos.z);
  mesh.rotation.y = player.facing;
  scene.add(mesh);
  shells.push({ size: old, x: player.pos.x, z: player.pos.z, mesh });
  player.setSize(old - 1);
  sfx('split');
  updateSizeUI();
  UI.toast(`🪆 Разделись! Теперь — ${SIZE_NAME[old - 1].toLowerCase()}`);
  if (player.size === 0 && !state.holeHinted) {
    state.holeHinted = true;
    setTimeout(() => UI.toast('Можно пролезть в мышиную нору у горы! 🕳️', 4200), 1400);
  }
  save();
}
function nearestMergeShell() {
  let best = null, bestD = Infinity, bestI = -1;
  shells.forEach((s, i) => {
    if (s.size !== player.size + 1) return;
    const d = Math.hypot(player.pos.x - s.x, player.pos.z - s.z);
    if (d < bestD) { bestD = d; best = s; bestI = i; }
  });
  return best && bestD < 2.2 ? { shell: best, i: bestI, d: bestD } : null;
}
function anyShellNear() { return shells.some(s => Math.hypot(player.pos.x - s.x, player.pos.z - s.z) < 9); }
function mergeShell() {
  const m = nearestMergeShell();
  if (!m) {
    sfx('denied');
    UI.toast(anyShellNear() ? 'Подойди ближе к панно (F)' : 'Панно поблизости нет');
    return;
  }
  const { shell, i } = m;
  scene.remove(shell.mesh);
  shell.mesh.userData.dollMesh.material.dispose();
  shells.splice(i, 1);
  player.setSize(shell.size);
  sfx('merge');
  updateSizeUI();
  UI.toast(`🪆 Надела панно — ${SIZE_NAME[shell.size].toLowerCase()}!`);
  save();
}

/* ================= interactions ================= */
function findInteractable() {
  let best = null, bestD = Infinity;
  for (const it of world.interactables) {
    if (it.kind === 'chest' && it.state.opened) continue;
    const d = Math.hypot(player.pos.x - it.x, player.pos.z - it.z);
    if (d <= it.radius && d < bestD) { best = it; bestD = d; }
  }
  return best;
}
function interactLabel(it) {
  switch (it.kind) {
    case 'npc': return `Поговорить: ${it.npc.name}`;
    case 'door': return `${it.door.open ? 'Закрыть' : 'Открыть'} дверь — ${it.name}`;
    case 'sign': return 'Прочитать';
    case 'chest': return 'Открыть сундук';
    default: return 'Взаимодействовать';
  }
}
function tryInteract() {
  if (!state.started || UI.anyModalOpen()) return;
  const it = findInteractable();
  if (!it) return;
  if (it.kind === 'npc') { openNpcDialogue(it.npc); lock(false); return; }
  if (it.kind === 'sign') { openSignDialogue(it); lock(false); return; }
  if (it.kind === 'door') {
    it.door.open = !it.door.open;
    it.door.target = it.door.open ? -2.1 : 0;
    sfx('door');
    return;
  }
  if (it.kind === 'chest' && !it.state.opened) {
    it.state.opened = true;
    it.state.target = -1.45;
    state.chestOpened = true;
    state.coins += 100;
    if (!state.unlockedPat.includes('secret')) state.unlockedPat.push('secret');
    sfx('chest');
    UI.toast('🧰 В сундуке: +100 🪙 и узор «Секрет»!', 5000);
    updateRes();
    save();
    return;
  }
}

/* ================= pickups ================= */
function pickupCenterY(p) {
  if (p.type === 'doll') return p.y + 0.35;
  if (p.type === 'berry') return p.y + 0.45;
  if (p.type === 'mushroom') return p.y + 0.28;
  if (p.type === 'flower') return p.y + 0.4;
  return p.y;
}
function collect(p) {
  p.taken = true;
  p.mesh.visible = false;
  switch (p.type) {
    case 'coin':
      state.coins += 5;
      sfx('coin');
      break;
    case 'doll':
      state.items.dolls += 1;
      sfx('collect');
      UI.toast(`🪆 Матрёшка найдена! ${Math.min(state.items.dolls, 5)}/5`);
      break;
    case 'mushroom':
      state.items.mush += 1;
      sfx('collect');
      UI.toast(`🍄 Мухомор собран! ${Math.min(state.items.mush, 5)}/5`);
      break;
    case 'flower':
      state.items.flow += 1;
      sfx('collect');
      UI.toast(`🌸 Цветок собран! ${Math.min(state.items.flow, 3)}/3`);
      break;
    case 'berry':
      state.mood = Math.min(100, state.mood + 12);
      p.respawnAt = clockT + 90;
      sfx('berry');
      break;
  }
  updateAllHUD();
}

/* ================= chat ================= */
function sendChat(text) {
  const t = text.trim();
  if (!t) return;
  if (t.startsWith('/me ')) {
    UI.chat(state.nick, t.slice(4), 'me');
    setBubble('player', () => ({ x: player.pos.x, y: player.pos.y + 1.15 * player.scale + 0.55, z: player.pos.z }),
      `* ${state.nick} ${t.slice(4)}`, 4200);
  } else if (t === '/help') {
    UI.chat('', 'WASD — движение, E — говорить, F — надеть, G — разделиться, Tab — рюкзак', 'sys');
  } else {
    UI.chat(state.nick, t);
    setBubble('player', () => ({ x: player.pos.x, y: player.pos.y + 1.15 * player.scale + 0.55, z: player.pos.z }), t);
  }
  sfx('chat');
  // NPC ответ
  if (Math.random() < 0.55) {
    const npc = npcs[Math.floor(Math.random() * npcs.length)];
    const lower = t.toLowerCase();
    const line = /привет|здрав|хай|добр/.test(lower)
      ? npc.def.hello
      : npc.def.ambient[Math.floor(Math.random() * npc.def.ambient.length)];
    setTimeout(() => {
      if (!state.started) return;
      UI.chat(npc.name, line);
      setBubble('npc:' + npc.id, () => ({ x: npc.pos.x, y: npc.labelY() + 0.5, z: npc.pos.z }), line);
      sfx('chat');
    }, 900 + Math.random() * 1200);
  }
}

/* ================= pointer lock ================= */
function lock(request = true) {
  if (!request) {
    if (document.pointerLockElement) document.exitPointerLock();
    return;
  }
  if (document.pointerLockElement) return;
  try {
    const p = canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  } catch (e) { /* ignore */ }
}
canvas.addEventListener('click', () => {
  unlockAudio();
  if (state.started && !UI.anyModalOpen()) lock(true);
});
document.addEventListener('pointerlockchange', () => {
  const locked = !!document.pointerLockElement;
  UI.crosshair(locked && state.started);
  if (!locked && state.started && !UI.anyModalOpen()) UI.showPause();
  if (locked) UI.hidePause();
});
document.addEventListener('pointerlockerror', () => { /* user can click again */ });

/* ================= keyboard ================= */
window.addEventListener('keydown', (e) => {
  if (UI.chatOpen) return; // input handles keys
  if (e.code === 'Tab') {
    e.preventDefault();
    if (!state.started) return;
    if (UI.invOpen) { UI.hideInv(); lock(true); }
    else if (!UI.anyModalOpen()) { UI.openInv(invData()); lock(false); }
    return;
  }
  if (e.code === 'Enter') {
    e.preventDefault();
    if (state.started && !UI.anyModalOpen()) { UI.openChat(); lock(false); }
    return;
  }
  if (e.code === 'Escape') {
    if (UI.invOpen) { UI.hideInv(); lock(true); }
    else if (UI.helpOpen) { UI.hideHelp(); if (!UI.pauseOpen) lock(true); }
    else if (UI.dialogueOpen) { UI.closeDialogue(); lock(true); }
    return;
  }
  if (e.code === 'KeyH') {
    if (!state.started) return;
    if (UI.helpOpen) { UI.hideHelp(); if (!UI.pauseOpen && !UI.invOpen && !UI.dialogueOpen) lock(true); }
    else if (!UI.anyModalOpen()) { UI.showHelp(); lock(false); }
    return;
  }
  if (!state.started || UI.anyModalOpen()) return;
  if (e.code === 'KeyE' && !e.repeat) { tryInteract(); return; }
  if (e.code === 'KeyF' && !e.repeat) { mergeShell(); return; }
  if (e.code === 'KeyG' && !e.repeat) { splitDoll(); return; }
  if (e.code === 'Space') e.preventDefault();
  keys[e.code] = true;
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

/* ================= inventory data & wear ================= */
function invData() {
  return {
    coins: state.coins,
    items: state.items,
    patterns: PATTERNS.map(p => ({
      v: p.v, n: p.n,
      locked: !state.unlockedPat.includes(p.v),
      price: p.price,
      worn: state.pattern === p.v,
    })),
    colors: [
      ...DRESS_COLORS.map(c => ({ v: c.v, n: c.n, locked: !state.unlockedColors.includes(c.v), price: null, worn: state.dress === c.v })),
      { v: '#0f9ba8', n: 'Бирюза', locked: !state.unlockedColors.includes('#0f9ba8'), price: 25, worn: state.dress === '#0f9ba8' },
      { v: '#e0559a', n: 'Роза', locked: !state.unlockedColors.includes('#e0559a'), price: 35, worn: state.dress === '#e0559a' },
      { v: '#22262e', n: 'Ночь', locked: !state.unlockedColors.includes('#22262e'), price: 25, worn: state.dress === '#22262e' },
    ].filter((c, i, arr) => arr.findIndex(x => x.v === c.v) === i),
  };
}
function wearPattern(id) {
  if (!state.unlockedPat.includes(id)) return;
  state.pattern = id;
  player.restyle(playerDollOpts());
  sfx('click');
  UI.renderInv(invData());
  save();
}
function wearColor(v) {
  if (!state.unlockedColors.includes(v)) return;
  state.dress = v;
  player.restyle(playerDollOpts());
  sfx('click');
  UI.renderInv(invData());
  save();
}

/* ================= flow: menu / start / pause ================= */
function applyRole() {
  if (state.role === 'scout') player.speedBonus = 1.15;
  else player.speedBonus = 1;
}
function startNewGame() {
  state.nick = (document.getElementById('nick').value || 'Матрёша').trim().slice(0, 16);
  state.role = UI.sel.role;
  state.dress = DRESS_COLORS[UI.sel.dress].v;
  state.scarf = SCARF_COLORS[UI.sel.scarf].v;
  state.pattern = UI.sel.pattern;
  state.coins = state.role === 'trader' ? 30 : 0;
  state.items = { dolls: state.role === 'collector' ? 1 : 0, mush: 0, flow: 0, letter: 0 };
  state.quests = { dolls: 'none', mush: 'none', flow: 'none', letter: 'none' };
  state.unlockedPat = ['classic'];
  state.unlockedColors = DRESS_COLORS.map(c => c.v);
  state.mood = 100;
  state.chestOpened = false;
  state.holeHinted = false;
  state.taken = [];
  // reset world pickups
  world.pickups.forEach((p, i) => { p.taken = false; p.mesh.visible = true; p.respawnAt = 0; });
  // clear shells
  for (const s of shells) { scene.remove(s.mesh); s.mesh.userData.dollMesh.material.dispose(); }
  shells.length = 0;
  // reset chest
  const chest = world.interactables.find(i => i.kind === 'chest');
  if (chest) { chest.state.opened = false; chest.state.target = 0; chest.state.lid.rotation.x = 0; }
  // reset doors open
  world.doors.forEach(d => { if (!d.chestAnim) { d.open = true; d.target = -2.1; d.angle = -2.1; } });

  player.restore({ size: 2, pos: [0, 0, 30], yaw: 0, facing: Math.PI });
  player.restyle(playerDollOpts());
  applyRole();
  enterGame();
  UI.toast(`Добро пожаловать в Матрёшкино, ${state.nick}! 🪆`, 4500);
  setTimeout(() => UI.toast('Поговори с жителями (E) и найди 5 потерянных матрёшек', 5000), 4800);
}
function continueGame() {
  const d = loadSave();
  if (!d) { startNewGame(); return; }
  state.nick = d.nick; state.role = d.role;
  state.dress = d.dress; state.scarf = d.scarf; state.pattern = d.pattern;
  state.coins = d.coins; state.items = d.items; state.quests = d.quests;
  state.unlockedPat = d.unlockedPat; state.unlockedColors = d.unlockedColors;
  state.mood = d.mood ?? 100;
  state.chestOpened = !!d.chestOpened;
  state.holeHinted = !!d.holeHinted;
  if (d.sel) { UI.sel.dress = d.sel.dress ?? 0; UI.sel.scarf = d.sel.scarf ?? 0; }

  world.pickups.forEach((p, i) => {
    const taken = (d.taken || []).includes(i);
    p.taken = taken;
    p.mesh.visible = !taken;
    p.respawnAt = 0;
  });
  for (const s of shells) { scene.remove(s.mesh); s.mesh.userData.dollMesh.material.dispose(); }
  shells.length = 0;
  for (const sd of d.shells || []) {
    const mesh = createDoll({ ...playerDollOpts(), scale: SIZE_SCALE[sd.size] });
    mesh.position.set(sd.x, 0, sd.z);
    scene.add(mesh);
    shells.push({ size: sd.size, x: sd.x, z: sd.z, mesh });
  }
  const chest = world.interactables.find(i => i.kind === 'chest');
  if (chest) {
    chest.state.opened = state.chestOpened;
    chest.state.target = state.chestOpened ? -1.45 : 0;
    chest.state.lid.rotation.x = state.chestOpened ? -1.45 : 0;
  }
  player.restore(d.player);
  player.restyle(playerDollOpts());
  applyRole();
  enterGame();
  UI.toast(`С возвращением, ${state.nick}! 🪆`, 4000);
}
function enterGame() {
  state.started = true;
  UI.hideMenu();
  UI.hidePause();
  UI.setNick(state.nick, roleName(), SIZE_NAME[player.size]);
  updateAllHUD();
  lock(true);
  save();
  setTimeout(() => {
    if (state.started && !document.pointerLockElement && !UI.anyModalOpen()) {
      UI.toast('Кликни по экрану — чтобы осмотреться 🖱️', 3500);
    }
  }, 1300);
}
function toMenu() {
  save();
  state.started = false;
  lock(false);
  UI.hidePause();
  UI.hideInv();
  UI.hideHelp();
  UI.closeDialogue();
  UI.showMenu(hasSave());
}

/* ================= UI wiring ================= */
UI.h = {
  play: () => { unlockAudio(); startNewGame(); },
  continueSave: () => { unlockAudio(); continueGame(); },
  resume: () => { UI.hidePause(); lock(true); },
  toMenu,
  helpClosed: () => { if (state.started && !UI.pauseOpen) lock(true); },
  invClosed: () => { if (state.started) lock(true); },
  dialogueAct,
  dialogueClosed: () => { if (state.started && !UI.pauseOpen && !UI.invOpen && !UI.helpOpen) lock(true); },
  chatSend: sendChat,
  chatClosed: () => { if (state.started && !UI.anyModalOpen()) lock(true); },
  wearPattern,
  wearColor,
};
UI.init();

/* ================= hints ================= */
function computeHints() {
  const hints = [];
  const it = findInteractable();
  if (it) hints.push({ key: 'E', text: interactLabel(it) });
  const m = nearestMergeShell();
  if (m) hints.push({ key: 'F', text: `Надеть панно (${SIZE_NAME[m.shell.size]})` });
  else if (anyShellNear()) hints.push({ key: 'F', text: 'Подойди к своему панно' });
  if (player.size > 0) hints.push({ key: 'G', text: 'Разделиться — стать меньше' });
  else hints.push({ key: '🕳️', text: 'Крошечная — пролезешь в нору у горы' });
  return hints;
}

/* ================= labels per frame ================= */
function updateLabels() {
  // player
  {
    const el = ensureLabel('player');
    el.innerHTML = `<span class="nm you">${escapeHtml(state.nick)}</span>`;
    const s = project(player.pos.x, player.pos.y + 1.06 * player.scale + 0.5, player.pos.z);
    if (s && state.started) { el.style.display = 'block'; el.style.left = s.x + 'px'; el.style.top = s.y + 'px'; }
    else el.style.display = 'none';
  }
  // npcs
  const st = { quests: state.quests, items: state.items };
  for (const n of npcs) {
    const key = 'npc:' + n.id;
    const dist = Math.hypot(player.pos.x - n.pos.x, player.pos.z - n.pos.z);
    if (dist > 45) { hideLabel(key); continue; }
    const el = ensureLabel(key);
    const hint = state.started ? npcQuestHint(n.id, st) : '';
    el.innerHTML = `<span class="nm">${escapeHtml(n.name)}</span>` +
      (hint ? `<span class="sub">${hint}</span>` : '');
    const s = project(n.pos.x, n.labelY(), n.pos.z);
    if (s) { el.style.display = 'block'; el.style.left = s.x + 'px'; el.style.top = s.y + 'px'; }
    else el.style.display = 'none';
  }
  // shells
  shells.forEach((sh, i) => {
    const key = 'shell:' + i;
    const dist = Math.hypot(player.pos.x - sh.x, player.pos.z - sh.z);
    if (dist > 9 || !state.started) { hideLabel(key); return; }
    const el = ensureLabel(key);
    const h = 1.06 * SIZE_SCALE[sh.size];
    const mergeable = sh.size === player.size + 1;
    el.innerHTML = `<span class="nm">${mergeable ? 'F — надеть' : 'Ваше панно'} · ${SIZE_NAME[sh.size]}</span>`;
    const s = project(sh.x, h + 0.4, sh.z);
    if (s) { el.style.display = 'block'; el.style.left = s.x + 'px'; el.style.top = s.y + 'px'; }
    else el.style.display = 'none';
  });
  // hide stale shell labels
  for (const key of [...labelPool.keys()]) {
    if (key.startsWith('shell:')) {
      const i = +key.slice(6);
      if (i >= shells.length) hideLabel(key);
    }
  }
  updateBubbles();
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

/* ================= input state for player ================= */
function inputState() {
  return {
    f: !!keys.KeyW || !!keys.ArrowUp,
    b: !!keys.KeyS || !!keys.ArrowDown,
    l: !!keys.KeyA || !!keys.ArrowLeft,
    r: !!keys.KeyD || !!keys.ArrowRight,
    run: !!keys.ShiftLeft || !!keys.ShiftRight,
    jump: !!keys.Space,
  };
}
window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas && state.started && !UI.anyModalOpen()) {
    player.look(e.movementX, e.movementY);
  }
});

/* ================= ambient chatter ================= */
function ambientChatter() {
  const npc = npcs[Math.floor(Math.random() * npcs.length)];
  const line = npc.def.ambient[Math.floor(Math.random() * npc.def.ambient.length)];
  UI.chat(npc.name, line);
  setBubble('npc:' + npc.id, () => ({ x: npc.pos.x, y: npc.labelY() + 0.5, z: npc.pos.z }), line);
}

/* ================= main loop ================= */
const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  clockT += dt;
  const frozen = !state.started || UI.anyModalOpen();

  // player physics
  if (!frozen) {
    player.update(dt, inputState(), world);
    // water
    const inWater = world.isWater(player.pos.x, player.pos.z);
    if (inWater && !wasInWater) sfx('splash');
    wasInWater = inWater;
    // pickups
    const cx = player.pos.x, cy = player.pos.y + 0.5 * player.scale, cz = player.pos.z;
    const rr = player.radius + 0.5;
    for (const p of world.pickups) {
      if (p.taken) continue;
      const dx = cx - p.x, dy = cy - pickupCenterY(p), dz = cz - p.z;
      if (dx * dx + dy * dy + dz * dz < rr * rr) collect(p);
    }
  }
  player.placeCamera(camera);

  // world & actors
  world.playerSize = player.size;
  world.update(dt, clockT, player.pos);
  for (const n of npcs) n.update(dt, player.pos);

  // mood decay
  if (state.started && !frozen) {
    state.mood = Math.max(0, state.mood - dt * 0.03);
  }

  // ambient chat
  if (state.started && !UI.chatOpen && clockT > nextAmbient) {
    nextAmbient = clockT + 14 + Math.random() * 16;
    ambientChatter();
  }

  // HUD / hints (throttled)
  hudTimer += dt;
  if (hudTimer > 0.25) {
    hudTimer = 0;
    if (state.started) {
      UI.setMood(state.mood);
      const hints = computeHints();
      const key = JSON.stringify(hints);
      if (key !== hintCache) { hintCache = key; UI.setHints(hints); }
    }
  }
  saveTimer += dt;
  if (saveTimer > 12) { saveTimer = 0; save(); }

  updateLabels();
  renderer.render(scene, camera);
}

window.addEventListener('beforeunload', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

/* ================= boot ================= */
UI.showMenu(hasSave());
updateAllHUD();
loop();
