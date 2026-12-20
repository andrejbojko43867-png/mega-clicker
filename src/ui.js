// DOM UI: menu, HUD, chat, dialogue, modals, toasts
export const DRESS_COLORS = [
  { v: '#d8352a', n: 'Красное' }, { v: '#2a5db0', n: 'Синее' }, { v: '#2f8f4e', n: 'Зелёное' },
  { v: '#7b3fbf', n: 'Сиреневое' }, { v: '#e07f1a', n: 'Оранжевое' }, { v: '#22262e', n: 'Тёмное' },
];
export const SCARF_COLORS = [
  { v: '#ffd166', n: 'Золотой' }, { v: '#fff3d6', n: 'Молочный' }, { v: '#e85d9c', n: 'Розовый' },
  { v: '#40c9c9', n: 'Бирюзовый' }, { v: '#ff6b5e', n: 'Красный' }, { v: '#95d5b2', n: 'Мятный' },
];
export const PATTERNS = [
  { v: 'classic', n: 'Классика', free: true },
  { v: 'dots', n: 'Горошек', price: 20 },
  { v: 'geo', n: 'Геометрия', price: 30 },
  { v: 'stripes', n: 'Полоса', price: 40 },
  { v: 'berry', n: 'Рябина', price: 50 },
  { v: 'zharts', n: 'Жар-цвет', quest: 'Потерянные матрёшки' },
  { v: 'kuznets', n: 'Кузнецкий', quest: 'Грибы для Федота' },
  { v: 'venok', n: 'Венок', quest: 'Венок для Риты' },
  { v: 'pocht', n: 'Почтовый', quest: 'Письмо Бабушке' },
  { v: 'secret', n: 'Секрет', quest: 'Тайный погреб' },
];
export const ROLES = [
  { v: 'trader', n: 'Торговец', ic: '💰', d: '+30 монет на старт' },
  { v: 'collector', n: 'Сборщик', ic: '🪆', d: '+1 матрёшка в задании' },
  { v: 'scout', n: 'Разведчик', ic: '💨', d: '+15% к скорости' },
];

const $ = (id) => document.getElementById(id);

const UI = {
  h: {},            // handlers assigned by main
  sel: { dress: 0, scarf: 0, pattern: 'classic', role: 'collector' },
  chatOpen: false,
  dialogueOpen: false,
  invOpen: false,
  helpOpen: false,
  pauseOpen: false,
  _toasts: [],

  /* ---------------- init ---------------- */
  init() {
    // menu swatches
    const dressRow = $('dress-row');
    DRESS_COLORS.forEach((c, i) => {
      const b = document.createElement('button');
      b.className = 'sw' + (i === this.sel.dress ? ' sel' : '');
      b.style.background = c.v;
      b.title = c.n;
      b.onclick = () => {
        this.sel.dress = i;
        [...dressRow.children].forEach((el, j) => el.classList.toggle('sel', j === i));
        this.h.menuPreview && this.h.menuPreview();
      };
      dressRow.appendChild(b);
    });
    const scarfRow = $('scarf-row');
    SCARF_COLORS.forEach((c, i) => {
      const b = document.createElement('button');
      b.className = 'sw' + (i === this.sel.scarf ? ' sel' : '');
      b.style.background = c.v;
      b.title = c.n;
      b.onclick = () => {
        this.sel.scarf = i;
        [...scarfRow.children].forEach((el, j) => el.classList.toggle('sel', j === i));
        this.h.menuPreview && this.h.menuPreview();
      };
      scarfRow.appendChild(b);
    });
    // menu patterns
    const patRow = $('pat-row');
    PATTERNS.forEach(p => {
      const b = document.createElement('button');
      const locked = !p.free;
      b.className = 'pc' + (this.sel.pattern === p.v ? ' sel' : '');
      b.innerHTML = (locked ? '🔒 ' : '') + p.n;
      if (locked) b.style.opacity = '0.55';
      b.onclick = () => {
        if (locked) {
          this.hintPat('Этот узор откроется в лавке Семёна или за заданиями ✨');
          return;
        }
        this.sel.pattern = p.v;
        [...patRow.children].forEach(el => el.classList.remove('sel'));
        b.classList.add('sel');
        this.h.menuPreview && this.h.menuPreview();
      };
      patRow.appendChild(b);
    });
    // roles
    const roleRow = $('role-row');
    ROLES.forEach(r => {
      const b = document.createElement('button');
      b.className = 'role' + (this.sel.role === r.v ? ' sel' : '');
      b.innerHTML = `<div class="ic">${r.ic}</div><div class="rn">${r.n}</div><div class="rd">${r.d}</div>`;
      b.onclick = () => {
        this.sel.role = r.v;
        [...roleRow.children].forEach(el => el.classList.remove('sel'));
        b.classList.add('sel');
      };
      roleRow.appendChild(b);
    });

    $('btn-play').onclick = () => { this.h.play && this.h.play(); };
    $('btn-continue').onclick = () => { this.h.continueSave && this.h.continueSave(); };
    $('btn-resume').onclick = () => { this.h.resume && this.h.resume(); };
    $('btn-pause-help').onclick = () => { this.showHelp(); };
    $('btn-tomenu').onclick = () => { this.h.toMenu && this.h.toMenu(); };
    $('help-close').onclick = () => { this.hideHelp(); this.h.helpClosed && this.h.helpClosed(); };
    $('inv-close').onclick = () => { this.hideInv(); this.h.invClosed && this.h.invClosed(); };

    // chat
    $('chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('chat-input');
      const text = inp.value.trim();
      inp.value = '';
      if (text) this.h.chatSend && this.h.chatSend(text);
      this.closeChat(false);
    });
    $('chat-input').addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        this.closeChat(true);
      } else if (e.key === 'Tab') {
        e.preventDefault(); // не уводить фокус из поля чата
      }
    });
  },

  hintPat(text) {
    let el = $('pat-hint');
    if (!el) {
      el = document.createElement('div');
      el.id = 'pat-hint';
      el.style.cssText = 'font-size:11px;color:#a06a2a;font-weight:700;margin-top:4px;min-height:14px';
      $('pat-row').appendChild(el);
    }
    el.textContent = text;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.textContent = ''; }, 3200);
  },

  /* ---------------- screens ---------------- */
  showMenu(hasSave) {
    $('menu').classList.remove('hidden');
    $('hud').classList.add('hidden');
    $('btn-continue').classList.toggle('hidden', !hasSave);
    this.pauseOpen = false;
    $('pause').classList.add('hidden');
  },
  hideMenu() { $('menu').classList.add('hidden'); $('hud').classList.remove('hidden'); },

  setNick(nick, roleName, sizeName) {
    $('p-nick').textContent = nick;
    $('p-role').textContent = roleName;
    $('p-size').textContent = '🪆 ' + sizeName;
  },
  setSize(sizeName) { $('p-size').textContent = '🪆 ' + sizeName; },
  setMood(v) { $('mood-fill').style.width = Math.max(0, Math.min(100, v)) + '%'; },

  setRes(r) {
    $('r-coins').textContent = r.coins;
    $('r-dolls').textContent = r.dolls;
    $('r-mush').textContent = r.mush;
    $('r-flow').textContent = r.flow;
    $('r-letter').classList.toggle('hidden', !r.letter);
  },

  setQuests(list) {
    const el = $('quest-list');
    if (!list.length) {
      el.innerHTML = '<div class="quest q-give">Поговори с жителями деревни — ищи подсказки (E)</div>';
      return;
    }
    el.innerHTML = list.map(q => {
      if (q.done) return `<div class="quest"><span class="q-name">✅ ${q.title}</span> <span class="q-done">выполнено</span></div>`;
      if (q.ready) return `<div class="quest"><span class="q-name">${q.title}</span> <span class="q-done">— можно сдать!</span></div>`;
      if (q.count != null) return `<div class="quest"><span class="q-name">${q.title}</span> <span class="q-prog">${q.count}/${q.need}</span><div class="q-give">${q.hint}</div></div>`;
      return `<div class="quest"><span class="q-name">${q.title}</span><div class="q-give">${q.hint}</div></div>`;
    }).join('');
  },

  setHints(list) {
    const el = $('hints');
    if (!list.length) { el.innerHTML = ''; return; }
    el.innerHTML = list.slice(0, 3).map(h =>
      `<div class="hint">${h.key ? `<kbd>${h.key}</kbd>` : ''}${h.text}</div>`
    ).join('');
  },

  crosshair(on) { $('crosshair').style.display = on ? 'block' : 'none'; },

  /* ---------------- toasts ---------------- */
  toast(text, ms = 3200) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = text;
    $('toasts').appendChild(t);
    this._toasts.push(t);
    setTimeout(() => { t.classList.add('out'); }, ms - 400);
    setTimeout(() => { t.remove(); this._toasts = this._toasts.filter(x => x !== t); }, ms);
  },

  /* ---------------- chat ---------------- */
  chat(name, text, cls = '') {
    const log = $('chat-log');
    const line = document.createElement('div');
    line.className = 'chat-line ' + cls;
    if (cls === 'me') line.textContent = `* ${name} ${text}`;
    else if (cls === 'sys') line.textContent = text;
    else line.innerHTML = `<b>${escapeHtml(name)}</b>: ${escapeHtml(text)}`;
    log.appendChild(line);
    while (log.children.length > 8) log.removeChild(log.firstChild);
  },
  openChat() {
    this.chatOpen = true;
    $('chat-form').classList.add('on');
    // фокус после выхода из pointer lock
    setTimeout(() => { try { $('chat-input').focus(); } catch (e) { /* ignore */ } }, 60);
  },
  closeChat(cancelled) {
    this.chatOpen = false;
    $('chat-form').classList.remove('on');
    $('chat-input').blur();
    if (this.h.chatClosed) this.h.chatClosed(cancelled);
  },

  /* ---------------- dialogue ---------------- */
  openDialogue(name, role, text, buttons, face = '🪆') {
    this.dialogueOpen = true;
    $('dialogue').classList.remove('hidden');
    document.querySelector('.dlg-face').textContent = face;
    $('dlg-name').textContent = name;
    $('dlg-role').textContent = role;
    $('dlg-text').textContent = text;
    const box = $('dlg-btns');
    box.innerHTML = '';
    for (const b of buttons) {
      const btn = document.createElement('button');
      btn.className = 'btn' + (b.cls ? ' ' + b.cls : '');
      btn.textContent = b.label;
      btn.disabled = !!b.disabled;
      btn.onclick = () => this.h.dialogueAct && this.h.dialogueAct(b.act);
      box.appendChild(btn);
    }
  },
  setDialogueText(text) { $('dlg-text').textContent = text; },
  closeDialogue() {
    this.dialogueOpen = false;
    $('dialogue').classList.add('hidden');
    if (this.h.dialogueClosed) this.h.dialogueClosed();
  },

  /* ---------------- inventory ---------------- */
  openInv(data) {
    this.invOpen = true;
    $('inv').classList.remove('hidden');
    this.renderInv(data);
  },
  renderInv(data) {
    const grid = $('inv-grid');
    const items = [
      { ic: '🪙', n: 'Монеты', c: data.coins },
      { ic: '🪆', n: 'Матрёшки', c: data.items.dolls },
      { ic: '🍄', n: 'Мухоморы', c: data.items.mush },
      { ic: '🌸', n: 'Цветы', c: data.items.flow },
      { ic: '📜', n: 'Письмо', c: data.items.letter ? 1 : 0 },
    ];
    grid.innerHTML = items.map(i =>
      `<div class="inv-item"><span>${i.ic}</span>${i.n}<br>${i.c}</div>`).join('');

    const pat = $('pat-grid');
    pat.innerHTML = '';
    for (const p of data.patterns) {
      const b = document.createElement('button');
      b.className = 'pat' + (p.worn ? ' sel' : '');
      b.textContent = (p.locked ? '🔒 ' : '') + p.n;
      b.disabled = p.locked;
      if (p.locked && p.price) b.textContent = `🔒 ${p.n} · ${p.price}🪙`;
      b.onclick = () => this.h.wearPattern && this.h.wearPattern(p.v);
      pat.appendChild(b);
    }
    // colors
    const title = document.createElement('div');
    title.style.cssText = 'width:100%;font-size:11px;color:#ffd98a;font-weight:800;margin-top:8px';
    title.textContent = 'ЦВЕТА ПЛАТЬЯ';
    pat.appendChild(title);
    for (const c of data.colors) {
      const b = document.createElement('button');
      b.className = 'pat' + (c.worn ? ' sel' : '');
      b.style.borderLeft = `8px solid ${c.v}`;
      b.textContent = (c.locked ? '🔒 ' : '') + c.n;
      b.disabled = c.locked;
      if (c.locked && c.price) b.textContent = `🔒 ${c.n} · ${c.price}🪙`;
      b.onclick = () => this.h.wearColor && this.h.wearColor(c.v);
      pat.appendChild(b);
    }
  },
  hideInv() { this.invOpen = false; $('inv').classList.add('hidden'); },

  /* ---------------- help / pause ---------------- */
  showHelp() { this.helpOpen = true; $('help').classList.remove('hidden'); },
  hideHelp() { this.helpOpen = false; $('help').classList.add('hidden'); },
  showPause() { this.pauseOpen = true; $('pause').classList.remove('hidden'); },
  hidePause() { this.pauseOpen = false; $('pause').classList.add('hidden'); },

  showErr(msg) {
    const e = $('err');
    e.style.display = 'flex';
    e.textContent = msg;
  },

  anyModalOpen() {
    return this.dialogueOpen || this.invOpen || this.helpOpen || this.pauseOpen || this.chatOpen;
  },
};

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

export default UI;
