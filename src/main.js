import { enemyId, styles, road, camp, loot, saveRun, restoreRun, directDamage } from './expedition.js';
import { game, play, cards, foes, intent, endTurn, reward, rewards } from './battle.js';
const $ = (id) => document.getElementById(id),
  popup = $('popup');
let g = game(),
  locked = false,
  mute = false,
  audio,
  timer;
const recordKey = 'mossbound.expedition.1';
function load() {
  try {
    return restoreRun(localStorage.getItem(recordKey));
  } catch {
    return null;
  }
}
function save() {
  if (!g.journey) return;
  try {
    if (g.phase === 'lost' || g.phase === 'won') localStorage.removeItem(recordKey);
    else localStorage.setItem(recordKey, saveRun(g));
  } catch {
    note('浏览器未能保存进度');
  }
}
function stats() {
  return g.journey ? (g.hard ? '蚀月 · ' : '') + styles[g.style].name + ' · 锻造 +' + g.force : '经典探险';
}

function fx(freq, to, len = 0.21) {
  if (mute || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume();
  const osc = audio.createOscillator(),
    a = audio.createGain(),
    now = audio.currentTime;
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(to, now + len);
  a.gain.setValueAtTime(0.16, now);
  a.gain.exponentialRampToValueAtTime(0.0001, now + len);
  osc.connect(a);
  a.connect(audio.destination);
  osc.start();
  osc.stop(now + len);
}
const icon = (id) => '<svg><use href="#' + id + '"/></svg>';
function note(msg, ms = 1300) {
  clearTimeout(timer);
  $('notice').textContent = msg;
  timer = setTimeout(() => ($('notice').textContent = ''), ms);
}
for (let i = 0; i < 48; i++) {
  const dot = document.createElement('i');
  dot.style.cssText =
    'top:' +
    Math.random() * 72 +
    '%;left:' +
    Math.random() * 99 +
    '%;animation-delay:-' +
    (Math.random() * 6).toFixed(2) +
    's;animation-duration:' +
    (2 + Math.random() * 3) +
    's';
  $('motes').append(dot);
}
function createCard(id, onclick, disabled = false, preview = false) {
  const data = cards[id],
    b = document.createElement('button');
  b.className = id >= 9 ? 'card special' : 'card';
  b.disabled = disabled;
  b.dataset.id = id;
  b.title = data.name + ' · ' + data.desc;
  const x = [0, 50, 100][id % 3],
    y = (id >= 9 ? [0, 50, 100] : [0, 42, 96])[Math.floor((id % 9) / 3)];
  b.style.cssText =
    '--x:' +
    x +
    '%;--y:' +
    y +
    '%;--tag:' +
    { 攻击: '#923d2b', 防御: '#235b6b', 恢复: '#316245', 法术: '#6e3a79', 辅助: '#275e5b' }[data.type];
  b.innerHTML =
    '<div class="art"></div><span class="cost">' +
    data.cost +
    '</span><span class="kind">' +
    data.type +
    '</span><strong>' +
    data.name +
    '</strong><span class="desc">' +
    data.desc +
    '</span>';
  if (preview && g.journey) {
    const hit = directDamage(g, data);
    let txt = data.desc;
    if (data.hit) {
      if (data.detonate) txt = '伤害 ' + hit + '，耗尽灼烧';
      else if (data.bash) txt = '盾击伤害 ' + hit + '（含护盾）';
      else if (data.combo) txt = '连招伤害 ' + hit + '（已出 ' + g.used + ' 张）';
      else txt = txt.replace(data.hit + ' 点伤害', hit + ' 点伤害');
    }
    if (data.burn && g.style === 0) txt = txt.replace(data.burn + ' 层灼烧', data.burn + 2 + ' 层灼烧');
    if (data.block && g.style === 1) txt = txt.replace(data.block + ' 点护盾', data.block + 3 + ' 点护盾');
    b.querySelector('.desc').textContent = txt;
    if (txt !== data.desc) b.classList.add('enhanced');
  }
  b.onclick = onclick;
  return b;
}
function health(id, hp, max, shield, buff) {
  const unit = $(id).querySelector('.unit');
  const bar = unit.querySelector('.hp');
  bar.style.setProperty('--health', (100 * hp) / max + '%');
  if (!bar.firstChild) bar.innerHTML = '<i></i><span></span>';
  bar.lastChild.innerHTML = icon('heart') + hp + ' / ' + max;
  unit.querySelector('.def').innerHTML = shield ? icon('shield') + shield : '';
  unit.querySelector('.buff').textContent = buff;
}
function render() {
  const f = foes[enemyId(g)],
    action = intent(g);
  save();
  document.body.dataset.stage = enemyId(g);
  document.body.classList.toggle('expedition', !!g.journey);
  $('trip').textContent = g.journey ? styles[g.style].name + ' · 远征' : load() ? '继续远征' : '月影远征';
  $('trait').textContent = f.trait || '';
  $('trait').hidden = !f.trait;
  $('orb').querySelector('small').textContent = '/ ' + g.capacity;
  $('location').textContent = '第 ' + (g.stage + 1) + ' 站　' + f.area;
  $('stages').innerHTML = (g.journey ? road : foes.slice(0, 3))
    .map((_, i) => '<i class="' + (g.stage === i ? 'here' : g.stage > i ? 'past' : '') + '"></i>')
    .join('<div></div>');
  $('foe').querySelector('.unit .line b').textContent = f.name;
  $('intent').innerHTML =
    icon('sword') +
    '攻击 <b>' +
    action.damage +
    '</b>' +
    (action.shield ? ' ' + icon('shield') + action.shield : '');
  health(
    'hero',
    g.hp,
    g.max,
    g.block,
    [g.counter ? '反击 ' + g.counter : '', g.retain ? '留盾' : '', g.bonus ? '蓄能 +' + g.bonus : '']
      .filter(Boolean)
      .join(' · '),
  );
  health(
    'foe',
    g.enemy,
    Math.round(f.hp * (g.hard ? 1.18 : 1)),
    g.guard,
    [g.burn ? '灼烧 ' + g.burn : '', g.weaken ? '虚弱 ' + g.weaken : ''].filter(Boolean).join(' · '),
  );
  $('turn').textContent = '回合 ' + g.turn;
  $('mana').textContent = g.energy;
  $('pile').querySelector('span').textContent = '抽牌 ' + g.pile.length + ' · 弃牌 ' + g.discard.length;
  const hand = $('hand');
  hand.replaceChildren();
  hand.classList.toggle('many', g.hand.length > 6);
  g.hand.forEach((id, i) =>
    hand.append(
      createCard(
        id,
        () => use(i),
        cards[id].cost > g.energy ||
          (!!cards[id].heal && !cards[id].draw && g.hp === g.max) ||
          g.phase !== 'turn',
        true,
      ),
    ),
  );
  $('end').classList.toggle('pulse', !hand.querySelector('button:enabled'));
  $('end').disabled = g.phase !== 'turn' || locked;
}
function impact(who, text, color) {
  const node = document.createElement('b');
  node.className = 'hit';
  node.textContent = text;
  if (color) node.style.color = color;
  $(who).append(node);
  setTimeout(() => node.remove(), 860);
  $(who)
    .querySelector('.sprite')
    .animate(
      [
        { translate: '0' },
        { translate: '-7px', filter: 'brightness(2)' },
        { translate: '7px' },
        { translate: '0' },
      ],
      { duration: 250 },
    );
}
function lunge(who) {
  $(who)
    .querySelector('.sprite')
    .animate([{ translate: '0' }, { translate: who === 'hero' ? '19%' : '-19%' }, { translate: '0' }], {
      duration: 280,
    });
}
function use(i) {
  if (locked || popup.open) return;
  const card = cards[g.hand[i]],
    old = g.enemy,
    hp = g.hp;
  if (!play(g, i)) return;
  if (card.hit) {
    lunge('hero');
    impact('foe', old > g.enemy ? '−' + (old - g.enemy) : '格挡');
    fx(310, 57);
  } else if (card.block) {
    impact('hero', '+' + (card.block + (g.style === 1 ? 3 : 0)), '#99eaff');
    fx(470, 890);
  } else if (card.heal) {
    impact('hero', '+' + (g.hp - hp), '#abff78');
    fx(600, 1050);
  } else {
    note(card.bonus ? '下回合行动力 +1' : '抽取两张牌', 750);
    fx(420, 950);
  }
  render();
  if (g.phase !== 'turn') settle();
}
function enemyAction() {
  if (locked || popup.open || g.phase !== 'turn') return;
  const hp = g.hp,
    enemy = g.enemy;
  endTurn(g);
  locked = true;
  if (g.enemy > 0 || g.hp < hp) {
    lunge('foe');
    impact('hero', hp === g.hp ? '格挡' : '−' + (hp - g.hp));
    fx(196, 48, 0.38);
  }
  if (g.enemy < enemy) impact('foe', '−' + (enemy - g.enemy));
  render();
  if (g.phase !== 'turn') {
    settle();
    return;
  }
  note('第 ' + g.turn + ' 回合', 670);
  setTimeout(() => {
    locked = false;
    $('end').disabled = false;
  }, 360);
}
function dialog(html, actions = [], wide = false) {
  popup.className = wide ? 'wide' : '';
  popup.innerHTML = html;
  if (actions.length) {
    const row = document.createElement('div');
    row.className = 'actions';
    popup.append(row);
    for (const [name, fn, main] of actions) {
      const b = document.createElement('button');
      b.textContent = name;
      b.onclick = () => {
        popup.close();
        fn?.();
      };
      if (main) b.className = 'gold';
      row.append(b);
    }
  }
  if (!popup.open) popup.showModal();
}
function fresh() {
  g = game();
  note('');
  render();
}
function enter(saveState) {
  g = saveState;
  render();
  note('');
  if (g.phase !== 'turn') outcome();
}
function launchTrip(id, hard) {
  const begin = () => enter(game(Math.random, id, hard));
  if (load())
    dialog('<h2>替换上次远征？</h2><p>新远征会覆盖旧存档。</p>', [
      ['返回', tripMenu],
      ['确认出发', begin, true],
    ]);
  else begin();
}
function tripMenu() {
  if (locked) return;
  const saved = load();
  const actions = [];
  if (saved) actions.push(['继续第 ' + (saved.stage + 1) + ' 站', () => enter(saved), true]);
  if (g.journey) actions.push(['返回短局', fresh]);
  actions.push(['关闭']);
  dialog(
    '<h2>月影远征</h2><p>七场战斗 · 每次行动后自动存档</p>' +
      (g.journey ? '<p>' + stats() + '　' + g.hp + ' / ' + g.max + ' 生命</p>' : '') +
      '<div class="mapline">' +
      road
        .map(
          (id, i) =>
            '<span class="' +
            (saved && saved.stage === i ? 'current' : '') +
            '">' +
            foes[id].name +
            '</span>',
        )
        .join('') +
      '</div>' +
      '<label class="difficult"><input type="checkbox" id="hard">蚀月挑战　敌人生命 +18% · 攻击 +2</label>' +
      '<div class="stylebox">' +
      styles
        .map(
          (m, i) =>
            '<button data-style="' + i + '"><b>' + m.name + '</b><span>' + m.text + '</span></button>',
        )
        .join('') +
      '</div>',
    actions,
    true,
  );
  for (const b of popup.querySelectorAll('[data-style]'))
    b.onclick = () => {
      const hard = $('hard').checked;
      popup.close();
      launchTrip(+b.dataset.style, hard);
    };
}
function stopAtCamp() {
  function choose(action, id) {
    if (camp(g, action, id)) {
      save();
      outcome();
    }
  }
  dialog(
    '<h2>营地 · ' +
      foes[enemyId(g)].name +
      ' 已击败</h2><p>当前生命 ' +
      g.hp +
      ' / ' +
      g.max +
      '　' +
      stats() +
      '<br>下一战　' +
      foes[road[g.stage + 1]].name +
      '</p><div class="stylebox">' +
      '<button id="rest"><b>休整</b><span>回复 19 点生命，上限 50。</span></button>' +
      '<button id="forge"><b>锻造</b><span>本次远征，每段直接伤害永久 +1。</span></button>' +
      '<button id="thin"><b>精简</b><span>移除一张牌并回复 6 点生命。</span></button></div>',
  );
  $('rest').disabled = g.hp === g.max;
  $('rest').onclick = () => choose('rest');
  $('forge').onclick = () => choose('forge');
  $('thin').onclick = () => {
    const ids = [...new Set(g.deck)];
    dialog(
      '<h2>选择要移除的卡牌</h2><div class="remove">' +
        ids
          .map(
            (id) =>
              '<button data-remove="' +
              id +
              '">' +
              cards[id].name +
              ' ×' +
              g.deck.filter((x) => x === id).length +
              '</button>',
          )
          .join('') +
        '</div>',
      [['返回营地', stopAtCamp]],
    );
    for (const b of popup.querySelectorAll('[data-remove]'))
      b.onclick = () => choose('thin', +b.dataset.remove);
  };
}
function settle() {
  locked = true;
  setTimeout(() => {
    locked = false;
    outcome();
  }, 620);
}
function outcome() {
  if (g.phase === 'camp') {
    fx(550, 1150, 0.55);
    stopAtCamp();
    return;
  }
  if (g.phase === 'reward') {
    const text = g.journey
      ? '选择新卡，下一战首回合必定抽到。'
      : '击败了' + foes[enemyId(g)].name + '，恢复 14 点生命。<br>选择一张牌加入牌组，下一场首回合必定抽到。';
    dialog('<h2>战利品 · 三选一</h2><p>' + text + '</p><div class="choices"></div>', [], true);
    for (const id of (g.journey ? loot : rewards)[g.stage])
      popup.querySelector('.choices').append(
        createCard(id, () => {
          if (!reward(g, id)) return;
          popup.close();
          render();
          note(foes[enemyId(g)].name + ' 出现了');
          fx(440, 750);
        }),
      );
    return;
  }
  const won = g.phase === 'won',
    n = g.journey ? road.length : 3;
  fx(won ? 475 : 220, won ? 1420 : 55, 0.78);
  dialog(
    '<h2>' +
      (won ? '秘境重归安宁' : '探险止步') +
      '</h2><p>' +
      stats() +
      '</p><p>' +
      (won
        ? foes[enemyId(g)].name + '已被击败，微光又回到了林间。'
        : '你在' + foes[enemyId(g)].area + '倒下了。') +
      '</p><p>击败 ' +
      (won ? n : g.stage) +
      ' / ' +
      n +
      '　回合 ' +
      (g.total + 1) +
      '　出牌 ' +
      g.played +
      ' 次</p>',
    [
      ['再次探险', () => enter(game(Math.random, g.style, g.hard)), true],
      [
        '切换玩法',
        () => {
          fresh();
          tripMenu();
        },
      ],
    ],
  );
}
$('trip').onclick = tripMenu;
function inspect() {
  if (locked || g.phase !== 'turn') return;
  function list(title, array) {
    const set = [...new Set(array)];
    return (
      '<div class="list"><b>' +
      title +
      ' ' +
      array.length +
      ' 张</b><br>' +
      (set.map((id) => cards[id].name + ' ×' + array.filter((v) => v === id).length).join('　') ||
        '暂无卡牌') +
      '</div>'
    );
  }
  dialog(
    '<h2>我的牌组</h2><p>' +
      stats() +
      '</p>' +
      list('抽牌堆', g.pile) +
      list('手牌', g.hand) +
      list('弃牌堆', g.discard),
    [['返回战斗', null, true]],
  );
}
$('manual').onclick = () => {
  if (locked) return;
  dialog(
    '<h2>游侠手册</h2><div class="list"><b>目标</b>　短局共三战，远征共七战。点击手牌立即出牌，左上角数字是行动消耗。每回合基础行动力为 3。远征里牌面数值会随出牌顺序、灼烧或护盾变化。<br><b>敌方意图</b>　敌人头顶预告本轮攻击和获得的护盾。护盾抵扣伤害，有效期一轮。<br><b>结算</b>　先按灼烧层数扣血再减一层，然后敌人攻击并获得护盾。荆棘在受到攻击时反击，虚弱仅降低当轮攻击。<br><b>抽牌</b>　回合结束弃掉手牌并抽 5 张，牌堆用完后洗回弃牌。生命全满时药剂不可用。<br><b>快捷键</b>　数字 1 到 7 出牌，空格结束回合。</div>',
    [['开始战斗', null, true]],
  );
};
$('restart').onclick = () => {
  if (!locked)
    dialog('<h2>重新探险？</h2><p>当前牌组与战斗进度会重置。</p>', [
      ['继续战斗'],
      ['重新开始', () => enter(game(Math.random, g.style, g.hard)), true],
    ]);
};
$('volume').onclick = () => {
  mute = !mute;
  $('volume').innerHTML = icon(mute ? 'mute' : 'sound');
  fx(410, 720);
};
$('end').onclick = enemyAction;
$('pile').onclick = inspect;
popup.oncancel = (e) => {
  if (g.phase !== 'turn') e.preventDefault();
};
addEventListener('keydown', (e) => {
  if (e.repeat || locked || popup.open || g.phase !== 'turn') return;
  if (e.code === 'Space') {
    e.preventDefault();
    enemyAction();
  }
  if (/^[1-7]$/.test(e.key) && g.hand[e.key - 1] !== undefined) use(e.key - 1);
});
render();
if (new URLSearchParams(location.search).get('mode') === 'journey') tripMenu();
