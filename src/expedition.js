export const styles = [
  { name: '烬羽', text: '施加灼烧时多加 2 层。引爆灼烧，制造爆发伤害。', first: 9 },
  { name: '磐石', text: '每次获得护盾额外加 3 点。叠盾后用盾击反攻。', first: 12 },
  { name: '疾影', text: '每回合从第 2 张牌起，每段直接伤害加 2。', first: 15 },
];
export const extra = [
  { name: '赤羽', cost: 1, type: '法术', desc: '造成 4 点伤害，附加 5 层灼烧', hit: 4, burn: 5 },
  { name: '引燃', cost: 1, type: '法术', desc: '打 6 点并消耗灼烧，每层再打 3 点', hit: 6, detonate: true },
  { name: '烈火盾', cost: 1, type: '防御', desc: '获得 7 点护盾，施加 3 层灼烧', block: 7, burn: 3 },
  { name: '盾击', cost: 1, type: '攻击', desc: '造成护盾值加 5 的伤害', hit: 5, bash: true },
  { name: '复苏', cost: 1, type: '恢复', desc: '恢复 6 点生命，抽 1 张牌', heal: 6, draw: 1 },
  { name: '寒晶甲', cost: 2, type: '防御', desc: '获得 16 点护盾，保留余盾一轮', block: 16, retain: true },
  { name: '三连矢', cost: 1, type: '攻击', desc: '造成 3 次 3 点伤害', hit: 3, times: 3 },
  { name: '回溯', cost: 0, type: '辅助', desc: '下回合行动力 +1，抽 1 张牌', draw: 1, bonus: 1 },
  { name: '追猎', cost: 1, type: '攻击', desc: '打 6 点，每张已出牌加 5 点', hit: 6, combo: true },
];
export const enemies = [
  {
    name: '晶露王',
    hp: 48,
    area: '月光泉',
    pattern: [
      [7, 5],
      [9, 0],
      [14, 3],
    ],
    trait: '凝胶 · 每轮获得额外 3 点护盾',
  },
  {
    name: '毒丝蛛',
    hp: 69,
    area: '缚影林',
    pattern: [
      [8, 0],
      [10, 5],
      [13, 0],
    ],
    trait: '毒丝 · 攻击每回合提高 2 点',
  },
  {
    name: '岩盔卫',
    hp: 95,
    area: '失落石门',
    pattern: [
      [10, 6],
      [14, 0],
      [19, 8],
    ],
    trait: '重甲 · 开局获得 18 点护盾',
  },
  {
    name: '焚月龙',
    hp: 128,
    area: '焚月峰',
    pattern: [
      [14, 4],
      [10, 6],
      [19, 0],
      [12, 4],
    ],
    trait: '狂怒 · 生命不高于一半时攻击 +5',
  },
];
export const road = [0, 3, 1, 4, 2, 5, 6];
export const loot = [
  [10, 14, 16],
  [11, 12, 15],
  [9, 13, 17],
  [6, 8, 5],
  [10, 14, 16],
  [11, 12, 17],
];
export function enemyId(g) {
  return g.journey ? road[g.stage] : g.stage;
}
export function directDamage(g, card) {
  return (
    (card.hit || 0) +
    (card.bash ? g.block : 0) +
    (card.detonate ? g.burn * 3 : 0) +
    (card.combo ? g.used * 5 : 0) +
    (g.style === 2 && g.used ? 2 : 0) +
    g.force
  );
}
// 营地与选牌是两个独立状态。篝火不能重复使用。
export function camp(g, choice, id) {
  if (g.phase !== 'camp') return false;
  if (choice === 'rest') g.hp = Math.min(g.max, g.hp + 19);
  else if (choice === 'forge') g.force++;
  else if (choice === 'thin') {
    const i = g.deck.indexOf(id);
    if (i < 0 || g.deck.length <= 6) return false;
    g.deck.splice(i, 1);
    g.hp = Math.min(g.max, g.hp + 6);
  } else return false;
  g.phase = 'reward';
  g.hand = [];
  g.discard = [];
  g.pile = [...g.deck];
  return true;
}
export function saveRun(g) {
  return JSON.stringify(g);
}
export function restoreRun(str, rng = Math.random) {
  if (!str) return null;
  try {
    const s = JSON.parse(str);
    if (
      s.journey !== true ||
      typeof s.hard !== 'boolean' ||
      typeof s.retain !== 'boolean' ||
      !Number.isInteger(s.style) ||
      !styles[s.style] ||
      !Number.isInteger(s.stage) ||
      s.stage < 0 ||
      s.stage >= road.length
    )
      return null;
    if (!['turn', 'reward', 'camp'].includes(s.phase) || (s.stage === road.length - 1 && s.phase !== 'turn'))
      return null;
    for (const k of [
      'hp',
      'max',
      'total',
      'turn',
      'played',
      'used',
      'energy',
      'capacity',
      'enemy',
      'force',
      'guard',
      'block',
      'counter',
      'burn',
      'weaken',
      'bonus',
    ]) {
      if (!Number.isInteger(s[k]) || s[k] < 0 || s[k] > 100000) return null;
    }
    for (const q of [s.deck, s.hand, s.discard, s.pile]) {
      if (!Array.isArray(q) || q.length > 18 || !q.every((i) => Number.isInteger(i) && i >= 0 && i < 18))
        return null;
    }
    if (
      s.capacity < 3 ||
      s.energy > s.capacity ||
      s.turn < 1 ||
      s.force > s.stage + 1 ||
      (s.phase === 'turn') !== s.enemy > 0
    )
      return null;
    if (
      s.deck.length < 6 ||
      s.hand.length > 7 ||
      !s.hp ||
      s.hp > s.max ||
      s.max !== 50 ||
      s.deck.slice().sort().join() !== [...s.hand, ...s.discard, ...s.pile].sort().join()
    )
      return null;
    return { ...s, rng };
  } catch {
    return null;
  }
}
