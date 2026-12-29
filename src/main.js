import { game, play, cards, foes, intent, endTurn, reward, rewards } from './battle.js';
const $ = (id) => document.getElementById(id),
  popup = $('popup');
let g = game(),
  locked = false,
  mute = false,
  audio,
  timer;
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
function createCard(id, onclick, disabled = false) {
  const data = cards[id],
    b = document.createElement('button');
  b.className = 'card';
  b.disabled = disabled;
  b.dataset.id = id;
  b.title = data.name + ' · ' + data.desc;
  const x = [0, 50, 100][id % 3],
    y = [0, 42, 96][Math.floor(id / 3)];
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
  const f = foes[g.stage],
    action = intent(g);
  document.body.dataset.stage = g.stage;
  $('location').textContent = '第 ' + (g.stage + 1) + ' 站　' + f.area;
  $('stages').innerHTML = foes
    .map((_, i) => '<i class="' + (g.stage === i ? 'here' : g.stage > i ? 'past' : '') + '"></i>')
    .join('<div></div>');
  $('foe').querySelector('b').textContent = f.name;
  $('intent').innerHTML =
    icon('sword') +
    '攻击 <b>' +
    action.damage +
    '</b>' +
    (action.shield ? ' ' + icon('shield') + action.shield : '');
  health('hero', g.hp, g.max, g.block, g.counter ? '反击 ' + g.counter : '');
  health(
    'foe',
    g.enemy,
    f.hp,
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
        cards[id].cost > g.energy || (!!cards[id].heal && g.hp === g.max) || g.phase !== 'turn',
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
    impact('hero', '+' + card.block, '#99eaff');
    fx(470, 890);
  } else if (card.heal) {
    impact('hero', '+' + (g.hp - hp), '#abff78');
    fx(600, 1050);
  } else {
    note('抽取两张牌', 750);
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
function settle() {
  locked = true;
  setTimeout(() => {
    locked = false;
    if (g.phase === 'reward') {
      fx(550, 1150, 0.55);
      dialog(
        '<h2>战利品 · 三选一</h2><p>击败了' +
          foes[g.stage].name +
          '，恢复 14 点生命。<br>选择一张牌加入牌组，下一场首回合必定抽到。</p><div class="choices"></div>',
        [],
        true,
      );
      for (const id of rewards[g.stage])
        popup.querySelector('.choices').append(
          createCard(id, () => {
            reward(g, id);
            popup.close();
            render();
            note(foes[g.stage].name + ' 出现了');
            fx(440, 750);
          }),
        );
    } else {
      const won = g.phase === 'won';
      fx(won ? 475 : 220, won ? 1420 : 55, 0.78);
      dialog(
        '<h2>' +
          (won ? '秘境重归安宁' : '探险止步') +
          '</h2><p>' +
          (won
            ? '古树王已被击败，微光又回到了林间。'
            : '你在' + foes[g.stage].area + '倒下了。留意对手头顶的攻击预告。') +
          '</p><p>击败 ' +
          (won ? 3 : g.stage) +
          ' / 3　回合 ' +
          (g.total + 1) +
          '　出牌 ' +
          g.played +
          ' 次</p>',
        [['再次探险', fresh, true]],
      );
    }
  }, 620);
}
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
  dialog('<h2>我的牌组</h2>' + list('抽牌堆', g.pile) + list('手牌', g.hand) + list('弃牌堆', g.discard), [
    ['返回战斗', null, true],
  ]);
}
$('manual').onclick = () => {
  if (locked) return;
  dialog(
    '<h2>游侠手册</h2><div class="list"><b>目标</b>　击败三个敌人。点击手牌立即出牌，左上角数字是行动消耗。每回合有 3 点行动力。<br><b>敌方意图</b>　敌人头顶预告本轮攻击和获得的护盾。护盾抵扣伤害，有效期一轮。<br><b>结算</b>　先按灼烧层数扣血再减一层，然后敌人攻击并获得护盾。荆棘在受到攻击时反击，虚弱仅降低当轮攻击。<br><b>抽牌</b>　回合结束弃掉手牌并抽 5 张，牌堆用完后洗回弃牌。生命全满时药剂不可用。<br><b>快捷键</b>　数字 1 到 7 出牌，空格结束回合。</div>',
    [['开始战斗', null, true]],
  );
};
$('restart').onclick = () => {
  if (!locked)
    dialog('<h2>重新探险？</h2><p>当前牌组与战斗进度会重置。</p>', [['继续战斗'], ['重新开始', fresh, true]]);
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
