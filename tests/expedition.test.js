import { test } from 'node:test';
import assert from 'node:assert/strict';
import { game, play, intent, endTurn, reward } from '../src/battle.js';
import { camp, saveRun, restoreRun, enemyId } from '../src/expedition.js';

function run(style = 0, hard = false) {
  let seed = 1;
  return game(() => (seed = (seed * 16807) % 2147483647) / 2147483647, style, hard);
}
function use(g, id) {
  assert.equal(play(g, g.hand.indexOf(id)), true);
}

test('烬羽叠加灼烧后引燃，磐石将护盾加入盾击伤害，疾影逐段加伤', () => {
  const fire = run();
  fire.hand.push(10);
  use(fire, 9);
  assert.equal(fire.burn, 7);
  use(fire, 10);
  assert.equal(fire.burn, 0);
  assert.equal(fire.enemy, 7);
  const rock = run(1);
  use(rock, 1);
  assert.equal(rock.block, 10);
  use(rock, 12);
  assert.equal(rock.enemy, 23);
  const wind = run(2);
  use(wind, 1);
  use(wind, 15);
  assert.equal(wind.enemy, 23);
});
test('寒晶甲只保留一回合余盾，回溯只在下一回合增加行动力', () => {
  const g = run(1);
  g.hand = [14, 16];
  use(g, 14);
  use(g, 16);
  endTurn(g);
  assert.equal(g.energy, 4);
  assert.equal(g.block, 11);
  endTurn(g);
  assert.equal(g.energy, 3);
  assert.equal(g.block, 0);
});
test('蚀月挑战提高敌人生命和攻击，毒丝蛛逐轮加伤，焚月龙半血狂怒', () => {
  const g = run(0, true);
  assert.equal(g.enemy, 45);
  assert.equal(intent(g).damage, 10);
  g.stage = 3;
  g.turn = 3;
  assert.equal(intent(g).damage, 19);
  g.stage = 6;
  g.turn = 1;
  g.enemy = 77;
  assert.equal(intent(g).damage, 16);
  g.enemy = 75;
  assert.equal(intent(g).damage, 21);
});
test('营地只生效一次，删牌后存档可恢复到选牌，新牌首回合可用', () => {
  const g = run();
  g.hp = 32;
  g.enemy = 1;
  use(g, 0);
  const stop = restoreRun(saveRun(g));
  assert.equal(stop.phase, 'camp');
  assert.ok(!camp(stop, 'thin', 17));
  assert.ok(camp(stop, 'thin', 7));
  assert.equal(stop.hp, 38);
  assert.equal(stop.deck.length, 9);
  assert.ok(!camp(stop, 'forge'));
  const back = restoreRun(saveRun(stop));
  assert.ok(!reward(back, 17));
  assert.ok(reward(back, 10));
  assert.ok(!reward(back, 10));
  assert.equal(back.hand[0], 10);
  assert.equal(back.deck.length, 10);
  assert.equal(enemyId(back), 3);
});
test('战斗存档保留已出牌与连击，损坏、越界、牌堆不一致时拒绝加载', () => {
  const g = run(2);
  use(g, 7);
  const str = saveRun(g);
  assert.equal(saveRun(restoreRun(str)), str);
  assert.equal(restoreRun('['), null);
  for (const patch of [
    { stage: 7 },
    { stage: -1 },
    { style: 3 },
    { hard: '0' },
    { hp: 0 },
    { energy: 9 },
    { hand: [1] },
    { phase: 'won' },
    { phase: 'camp' },
  ]) {
    assert.equal(restoreRun(saveRun({ ...g, ...patch })), null);
  }
});
for (const [style, picks] of [
  [10, 11, 9, 6, 10, 11],
  [14, 12, 13, 5, 14, 12],
  [16, 15, 17, 6, 16, 17],
].entries()) {
  test(['烬羽', '磐石', '疾影'][style] + '可连续打通七站，终局不能续存', () => {
    const g = run(style);
    const seen = new Set();
    for (let j = 0; j < 100 && g.phase === 'turn'; j++) {
      seen.add(enemyId(g));
      for (const id of [16, 7, 6, 9, 11, 5, 15, 4, 12, 17, 10, 8, 13, 2, 1, 0, 3, 14]) {
        while (play(g, g.hand.indexOf(id))) {}
      }
      endTurn(g);
      if (g.phase === 'camp') {
        assert.ok(camp(g, g.hp < 35 ? 'rest' : 'forge'));
        assert.ok(reward(g, picks[g.stage]));
      }
    }
    assert.equal(seen.size, 7);
    assert.equal(g.phase, 'won');
    assert.equal(restoreRun(saveRun(g)), null);
  });
}
