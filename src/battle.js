export const cards = [
  { name: '疾风斩', cost: 1, type: '攻击', desc: '造成 7 点伤害', hit: 7 },
  { name: '坚木盾', cost: 1, type: '防御', desc: '获得 7 点护盾', block: 7 },
  { name: '炽焰术', cost: 2, type: '法术', desc: '造成 12 点伤害，附加 3 层灼烧', hit: 12, burn: 3 },
  { name: '森灵药剂', cost: 1, type: '恢复', desc: '回复 8 点生命', heal: 8 },
  { name: '双刃连击', cost: 1, type: '攻击', desc: '造成 2 次 4 点伤害', hit: 4, times: 2 },
  { name: '荆棘壁垒', cost: 1, type: '防御', desc: '获得 6 点护盾，反击 5 点伤害', block: 6, counter: 5 },
  { name: '雷霆一击', cost: 1, type: '法术', desc: '造成 10 点伤害，削弱敌人 4 点攻击', hit: 10, weaken: 4 },
  { name: '风之羽', cost: 0, type: '辅助', desc: '抽 2 张牌', draw: 2 },
  { name: '破阵重斧', cost: 2, type: '攻击', desc: '造成 24 点伤害', hit: 24 },
];
export const foes = [
  {
    name: '赤帽菇',
    hp: 38,
    area: '微光林地',
    pattern: [
      [8, 0],
      [6, 4],
      [13, 0],
    ],
  },
  {
    name: '夜翼魔',
    hp: 60,
    area: '幽影深林',
    pattern: [
      [12, 0],
      [7, 6],
      [17, 0],
      [8, 0],
    ],
  },
  {
    name: '古树王',
    hp: 85,
    area: '古树圣坛',
    pattern: [
      [10, 6],
      [15, 0],
      [6, 10],
      [22, 0],
    ],
  },
];
export const rewards = [
  [6, 8, 5],
  [8, 6, 3],
];
export function shuffle(list, rng = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
export function game(rng = Math.random) {
  const g = { stage: 0, hp: 50, max: 50, deck: [0, 1, 2, 7, 4, 1, 0, 3, 1, 5], rng, total: 0, played: 0 };
  encounter(g);
  return g;
}
function encounter(g) {
  const f = foes[g.stage];
  Object.assign(g, {
    phase: 'turn',
    turn: 1,
    energy: 3,
    enemy: f.hp,
    guard: 0,
    block: 0,
    burn: 0,
    weaken: 0,
    counter: 0,
    hand: [],
    discard: [],
    pile: shuffle(g.deck, g.rng),
  });
  if (g.stage === 0) g.pile = [0, 1, 2, 7, 4, ...shuffle(g.deck.slice(5), g.rng)];
  else {
    const i = g.pile.indexOf(g.deck.at(-1));
    g.pile.unshift(...g.pile.splice(i, 1));
  }
  draw(g, 5);
}
function draw(g, n) {
  for (let i = 0; i < n && g.hand.length < 7; i++) {
    if (!g.pile.length) {
      g.pile = shuffle(g.discard, g.rng);
      g.discard = [];
    }
    if (!g.pile.length) break;
    g.hand.push(g.pile.shift());
  }
}
export function intent(g) {
  const pattern = foes[g.stage].pattern;
  const [damage, shield] = pattern[(g.turn - 1) % pattern.length];
  return { damage: Math.max(0, damage - g.weaken), shield };
}
function victory(g) {
  if (g.enemy > 0) return false;
  g.phase = g.stage === foes.length - 1 ? 'won' : 'reward';
  return true;
}
function attack(g, n) {
  const blocked = Math.min(n, g.guard);
  g.guard -= blocked;
  g.enemy = Math.max(0, g.enemy - (n - blocked));
}
export function play(g, index) {
  const id = g.hand[index],
    c = cards[id];
  if (!c || c.cost > g.energy || g.phase !== 'turn' || (c.heal && g.hp === g.max)) return false;
  g.hand.splice(index, 1);
  g.energy -= c.cost;
  g.played++;
  if (c.hit) for (let i = 0; i < (c.times || 1); i++) attack(g, c.hit);
  if (c.heal) g.hp = Math.min(g.max, g.hp + c.heal);
  g.burn += c.burn || 0;
  g.block += c.block || 0;
  g.weaken += c.weaken || 0;
  g.counter += c.counter || 0;
  if (c.draw) draw(g, c.draw);
  g.discard.push(id);
  victory(g);
  return true;
}
export function endTurn(g) {
  if (g.phase !== 'turn') return false;
  const action = intent(g);
  g.enemy = Math.max(0, g.enemy - g.burn);
  g.burn = Math.max(0, g.burn - 1);
  if (victory(g)) return true;
  g.hp = Math.max(0, g.hp - Math.max(0, action.damage - g.block));
  if (!g.hp) {
    g.phase = 'lost';
    return true;
  }
  g.guard = action.shield;
  if (action.damage) attack(g, g.counter);
  if (victory(g)) return true;
  g.discard.push(...g.hand);
  g.hand = [];
  g.turn++;
  g.total++;
  g.energy = 3;
  g.block = g.counter = g.weaken = 0;
  draw(g, 5);
  return true;
}
export function reward(g, id) {
  if (g.phase !== 'reward' || !rewards[g.stage].includes(id)) return false;
  g.deck.push(id);
  g.hp = Math.min(g.max, g.hp + 14);
  g.stage++;
  g.total++;
  encounter(g);
  return true;
}
