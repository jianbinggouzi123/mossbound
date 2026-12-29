import { test } from 'node:test';
import assert from 'node:assert/strict';
import { game, cards, play, intent, endTurn, reward } from '../src/battle.js';

function setup() {
  let seed = 812;
  return game(() => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  });
}
test('开局有五张手牌，风之羽抽二，每轮补足行动力', () => {
  const g = setup();
  assert.equal(g.hand.length, 5);
  play(g, 3);
  assert.equal(g.hand.length, 6);
  assert.equal(g.energy, 3);
  play(g, 2);
  play(g, 1);
  assert.equal(g.energy, 0);
  assert.equal(play(g, 0), false);
  endTurn(g);
  assert.equal(g.energy, 3);
  assert.equal(g.hand.length, 5);
  assert.equal(g.hp, 49);
  assert.equal(g.block, 0);
  assert.equal(g.burn, 2);
  assert.equal(g.enemy, 23);
});
test('洗牌时不会把正在结算的抽牌卡再次抽回', () => {
  const g = setup();
  g.hand = [7];
  g.pile = [];
  g.discard = [1, 0];
  play(g, 0);
  assert.deepEqual(g.discard, [7]);
  assert.equal(g.hand.length, 2);
});
test('预测意图与护盾、减伤和荆棘反击一致', () => {
  const g = setup();
  g.hand = [5, 6];
  play(g, 0);
  play(g, 0);
  assert.equal(intent(g).damage, 4);
  endTurn(g);
  assert.equal(g.hp, 50);
  assert.equal(g.enemy, 23);
  assert.equal(g.counter, 0);
  assert.equal(intent(g).damage, 6);
  endTurn(g);
  assert.equal(g.guard, 4);
  g.hand = [4];
  play(g, 0);
  assert.equal(g.guard, 0);
  assert.equal(g.enemy, 19);
});
test('药剂不会浪费，恢复不超过上限', () => {
  const g = setup();
  g.hand = [3];
  assert.equal(play(g, 0), false);
  g.hp = 48;
  play(g, 0);
  assert.equal(g.hp, 50);
});
test('致命灼烧先于反击，奖励仅能选一次且加入首手', () => {
  const g = setup();
  g.hp = 1;
  g.enemy = 2;
  g.burn = 2;
  endTurn(g);
  assert.equal(g.phase, 'reward');
  assert.ok(!reward(g, 3));
  assert.ok(reward(g, 6));
  assert.ok(!reward(g, 8));
  assert.equal(g.hp, 15);
  assert.equal(g.stage, 1);
  assert.equal(g.hand[0], 6);
});
test('空过回合会战败，战败后不再接受出牌或回合操作', () => {
  const g = setup();
  while (g.phase === 'turn') endTurn(g);
  assert.equal(g.phase, 'lost');
  assert.ok(!play(g, 0) && !endTurn(g));
});
test('组合出牌，三战通关，卡牌数量始终守恒', () => {
  const g = setup();
  for (let i = 0; i < 30 && g.phase === 'turn'; i++) {
    for (const id of [7, 6, 8, 5, 2, 1, 0, 4, 3]) while (play(g, g.hand.indexOf(id))) {}
    endTurn(g);
    if (g.phase === 'reward') reward(g, [6, 8][g.stage]);
    assert.deepEqual([...g.hand, ...g.pile, ...g.discard].sort(), g.deck.slice().sort());
  }
  assert.equal(g.phase, 'won');
});
