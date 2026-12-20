// NPCs, quests and dialogue of Матрёшкино
import * as THREE from 'three';
import { createDoll } from './dolls.js';

export const QUESTS = {
  dolls: {
    giver: 'grandma', title: 'Потерянные матрёшки', item: 'dolls', need: 5,
    reward: { coins: 30, pattern: 'zharts', patternName: 'Жар-цвет' },
    hint: 'Ищи у колодца, у пруда, в огороде и… в тайном погребе.',
  },
  mush: {
    giver: 'fedot', title: 'Грибы для Федота', item: 'mush', need: 5,
    reward: { coins: 50, pattern: 'kuznets', patternName: 'Кузнецкий' },
    hint: 'Мухоморы растут у леса, на севере и западе деревни.',
  },
  flow: {
    giver: 'rita', title: 'Венок для Риты', item: 'flow', need: 3,
    reward: { coins: 15, pattern: 'venok', patternName: 'Венок' },
    hint: 'Цветы — на южной лужайке за воротами.',
  },
  letter: {
    giver: 'postman', talkTo: 'grandma', title: 'Письмо Бабушке', item: 'letter', need: 1,
    reward: { coins: 20, pattern: 'pocht', patternName: 'Почтовый' },
    hint: 'Отнеси письмо Бабушке Матрёше (западная изба).',
  },
};

export const SHOP = [
  { id: 'dots', type: 'pattern', name: 'Горошек', price: 20 },
  { id: 'geo', type: 'pattern', name: 'Геометрия', price: 30 },
  { id: 'stripes', type: 'pattern', name: 'Полоса', price: 40 },
  { id: 'berry', type: 'pattern', name: 'Рябина', price: 50 },
  { id: 'night', type: 'color', dress: '#22262e', name: 'Платье «Ночь»', price: 25 },
  { id: 'sea', type: 'color', dress: '#0f9ba8', name: 'Платье «Бирюза»', price: 25 },
  { id: 'rose', type: 'color', dress: '#e0559a', name: 'Платье «Роза»', price: 35 },
];

export const NPC_DEFS = [
  {
    id: 'grandma', name: 'Бабушка Матрёша', role: 'Старшая в деревне',
    pos: [-11.8, -14], face: Math.PI / 2,
    doll: { dress: '#7b3fbf', scarf: '#ffd166', pattern: 'classic', scale: 1.0 },
    ambient: [
      'Пироги сегодня ржаные — заходи, не стесняйся!',
      'Какой красивый узор на твоём переднике…',
      'Солнышко греет, колокольчик звенит — жить хорошо.',
      'Помни: матрёшка без сестры — не матрёшка.',
    ],
    hello: 'Ах, матрёшка моя дорогая! Проходи, проходи.',
  },
  {
    id: 'fedot', name: 'Кузнец Федот', role: 'Кузнец',
    pos: [11.8, -12], face: -Math.PI / 2,
    doll: { dress: '#3a3f4a', scarf: '#e07f1a', pattern: 'geo', scale: 1.05, hair: '#2b2b2b' },
    ambient: [
      'Тук-тук-тук — кузница не спит!',
      'Металл любит тишину… а кузнец любит соседей.',
      'Стукни по наковальне — удача прилетит.',
      'Мухоморы мне для… э-э… лекарств! Да-да.',
    ],
    hello: 'Эй, крошка! Не бойся, я хоть и кузнец, а пироги люблю.',
  },
  {
    id: 'semyon', name: 'Торговец Семён', role: 'Лавка узоров',
    pos: [-12.6, 10], face: Math.PI / 2,
    doll: { dress: '#2f8f4e', scarf: '#fff3d6', pattern: 'dots', scale: 0.98 },
    ambient: [
      'Товарец свежий, глянь-ка!',
      'Монетки в копилку — узоры в рукав!',
      'Скидка улыбчивым матрёшкам!',
      'Кто не торгуется — тот не деревенский.',
    ],
    hello: 'Добро пожаловать в лавку! Узоры, узоры, узоры…',
  },
  {
    id: 'rita', name: 'Пастушка Рита', role: 'Цветы и венки',
    pos: [12.6, 12], face: -Math.PI / 2,
    doll: { dress: '#e85d9c', scarf: '#fff3d6', pattern: 'berry', scale: 0.95 },
    ambient: [
      'Овечки мои — как облачка по лугу!',
      'Сплету венок, кто первый в гости?',
      'Цветы сегодня пахнут медом и сеном.',
      'На южной лужайке розы по пояс!',
    ],
    hello: 'Привет-привет! Я венки плету, а ты поможешь?',
  },
  {
    id: 'postman', name: 'Почтальон Пёстрик', role: 'Почта деревни',
    pos: [6.2, 21.2], face: 2.3,
    doll: { dress: '#2a5db0', scarf: '#ffd166', pattern: 'stripes', scale: 1.0, hair: '#c98a3a' },
    ambient: [
      'Письма, посылки, печеньки!',
      'Дорога длинная, а кроссовки маленькие.',
      'Все новости деревни — через меня.',
      'Кому письмо? Кому посылка? Кому объятия?',
    ],
    hello: 'А-а, клиент! У меня как раз есть письмо для одного адресата…',
  },
];

export class NPC {
  constructor(def, scene) {
    this.def = def;
    this.id = def.id;
    this.name = def.name;
    this.role = def.role;
    this.pos = new THREE.Vector3(def.pos[0], 0, def.pos[1]);
    this.facing = def.face;
    this.group = createDoll(def.doll);
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.facing;
    scene.add(this.group);
    this._t = Math.random() * 10;
    this._sway = 0;
  }

  update(dt, playerPos) {
    this._t += dt;
    const dx = playerPos.x - this.pos.x;
    const dz = playerPos.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    let want = this.facing;
    if (d < 7) {
      want = Math.atan2(dx, dz);
      this._sway = 0;
    } else {
      this._sway += dt * 0.6;
      want = this.def.face + Math.sin(this._sway) * 0.35;
    }
    // smooth turn
    let diff = want - this.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y += diff * Math.min(1, 6 * dt);
    // gentle bob
    this.group.position.y = Math.abs(Math.sin(this._t * 1.8)) * 0.03;
  }

  labelY() { return 1.06 * (this.def.doll.scale || 1) + 0.42 + this.group.position.y; }
}

/* ============================================================
   Dialogue composition — depends on quest state
   st: { quests:{id:'none'|'active'|'done'}, items:{dolls,mush,flow,letter} }
   Returns array of steps: { text, buttons:[{label, act}] }
   ============================================================ */
export function getDialogue(id, st) {
  const q = st.quests;
  const items = st.items;
  const done = id === 'grandma' ? (q.dolls === 'done' && q.letter === 'done') : q[questIdOf(id)] === 'done';

  switch (id) {
    case 'grandma': {
      if (q.letter === 'active' && items.letter > 0) {
        return [{
          text: 'Ох, письмо от Пёстрика! Спасибо, родная. Держи монетки за старание — и узор «Почтовый» в подарок.',
          buttons: [{ label: '📜 Отдать письмо', act: 'turnin_letter' }, { label: 'Пока', act: 'close' }],
        }];
      }
      if (q.dolls === 'none') {
        return [{
          text: 'Ой, матрёшка моя… Пять наших малышек потерялись по всей деревне: кто у колодца, кто у пруда, а кто и в тайном погребе гостил. Найди их — я узором новым побалую.',
          buttons: [{ label: '🪆 Искать!', act: 'accept_dolls' }, { label: 'Не сейчас', act: 'close' }],
        }];
      }
      if (q.dolls === 'active') {
        const n = Math.min(items.dolls, 5);
        return n >= 5 ? [{
          text: 'Все пятеро у тебя? Вот это работа! Держи узор «Жар-цвет» и 30 монет — ты настоящая хранительница деревни.',
          buttons: [{ label: '🎁 Сдать', act: 'turnin_dolls' }, { label: 'Пока', act: 'close' }],
        }] : [{
          text: `Нашла ${n} из 5. ${QUESTS.dolls.hint} Потерянные — в цветных платьишках, покрупнее обычных.`,
          buttons: [{ label: 'Иду искать', act: 'close' }],
        }];
      }
      return [{
        text: done ? 'Спасибо, золотце. Деревня тобой гордится!' : 'Чем займёмся сегодня, матрёшка?',
        buttons: [{ label: 'До свидания', act: 'close' }],
      }];
    }

    case 'fedot': {
      if (q.mush === 'none') {
        return [{
          text: 'Слушай сюда: мне нужны мухоморы — красненькие, в белых точечкух. Пять штук. Не для еды! Для… лекарств. Да.',
          buttons: [{ label: '🍄 Соберу', act: 'accept_mush' }, { label: 'Не сейчас', act: 'close' }],
        }];
      }
      if (q.mush === 'active') {
        const n = Math.min(items.mush, 5);
        return n >= 5 ? [{
          text: 'Вот это урожай! Держи 50 монет и узор «Кузнецкий» — отныне ты почётный гость кузницы.',
          buttons: [{ label: '🎁 Сдать', act: 'turnin_mush' }, { label: 'Пока', act: 'close' }],
        }] : [{
          text: `Пока ${n} из 5. ${QUESTS.mush.hint} Загляни и под елки, и к пруду.`,
          buttons: [{ label: 'Иду искать', act: 'close' }],
        }];
      }
      return [{
        text: 'Кузнечное дело спит, а я — нет. Нужны грибы — говори.',
        buttons: [{ label: 'До свидания', act: 'close' }],
      }];
    }

    case 'rita': {
      if (q.flow === 'none') {
        return [{
          text: 'Сплетаю венок, а цветов не хватает! Нужно три полевых цветка с южной лужайки. Поможешь пастушке?',
          buttons: [{ label: '🌸 Соберу', act: 'accept_flow' }, { label: 'Не сейчас', act: 'close' }],
        }];
      }
      if (q.flow === 'active') {
        const n = Math.min(items.flow, 3);
        return n >= 3 ? [{
          text: 'Ох, какие красавицы! Венок будет лучшим в деревне. Держи 15 монет и узор «Венок».',
          buttons: [{ label: '🎁 Сдать', act: 'turnin_flow' }, { label: 'Пока', act: 'close' }],
        }] : [{
          text: `Пока ${n} из 3. ${QUESTS.flow.hint} Цветут они ярко — увидишь сразу.`,
          buttons: [{ label: 'Иду искать', act: 'close' }],
        }];
      }
      return [{
        text: 'Овечки спят, венки ждут. Чем ещё помочь?',
        buttons: [{ label: 'До свидания', act: 'close' }],
      }];
    }

    case 'postman': {
      if (q.letter === 'none') {
        return [{
          text: 'Тух-тух! Есть для тебя поручение: письмо для Бабушки Матрёши. Она на западной избе. Донесёшь — не забуду.',
          buttons: [{ label: '📜 Взять письмо', act: 'accept_letter' }, { label: 'Не сейчас', act: 'close' }],
        }];
      }
      if (q.letter === 'active') {
        return [{
          text: 'Письмо у тебя? Бабушка — на западной избе, сиреневая дверь. Бегом-бегом!',
          buttons: [{ label: 'Отправляюсь', act: 'close' }],
        }];
      }
      return [{
        text: 'Письма разнесены, совесть чиста. Заходи за свежими новостями!',
        buttons: [{ label: 'До свидания', act: 'close' }],
      }];
    }

    case 'semyon':
    default:
      return [{
        text: 'Лавка открыта! Узоры для передников, цвета для платьев — всё честно, всё по-соседски.',
        buttons: [{ label: '🛍 Открыть лавку', act: 'shop' }, { label: 'Пока', act: 'close' }],
      }];
  }
}

function questIdOf(npcId) {
  for (const [id, q] of Object.entries(QUESTS)) if (q.giver === npcId) return id;
  return null;
}

/** Which quest hook is relevant for an NPC right now (for labels). */
export function npcQuestHint(id, st) {
  if (id === 'grandma' && st.quests.letter === 'active' && st.items.letter > 0) return 'есть письмо!';
  const qid = questIdOf(id);
  if (!qid) return id === 'semyon' ? 'лавка узоров' : '';
  const state = st.quests[qid];
  const quest = QUESTS[qid];
  if (state === 'none') return 'дать задание';
  if (state === 'active') {
    const n = Math.min(st.items[quest.item] || 0, quest.need);
    return n >= quest.need ? 'задание готово!' : `ждёт: ${n}/${quest.need}`;
  }
  return '';
}
