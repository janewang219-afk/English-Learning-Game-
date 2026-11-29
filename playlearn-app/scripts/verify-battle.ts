import assert from 'node:assert/strict';
import { createGuestPlayer } from '../src/server/battle/guest';
import { verifyAccessToken } from '../src/lib/auth';
import { createBattle, joinBattle, setBattleReady, submitBattleAnswer, getBattleState } from '../src/server/battle/service';
import { prisma } from '../src/lib/db';
async function main() {
 const a=verifyAccessToken((await createGuestPlayer()).token).sub;
 const b=verifyAccessToken((await createGuestPlayer()).token).sub;
 let battle=await createBattle(a,'battle-vocabulary');
 await joinBattle(b,battle.id);
 await setBattleReady(a,battle.id,true);
 battle=await setBattleReady(b,battle.id,true);
 assert.equal(battle.status,'active');
 for(let round=1;round<=10;round++) {
  const q=battle.currentQuestion!; assert.ok(q);assert.equal(q.roundNo,round);
  await submitBattleAnswer(a,battle.id,{roundNo:round,optionId:q.options[0].id});
  battle=await submitBattleAnswer(b,battle.id,{roundNo:round,optionId:q.options[1].id});
 }
 assert.equal(battle.status,'completed');assert.equal(battle.result?.rounds.length,10);
 const recovered=await getBattleState(battle.id,a); assert.deepEqual(recovered.result,battle.result);
 console.log('PASS: two guests create, join, ready, answer all 10 rounds, complete and recover results from PostgreSQL.');
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>prisma.$disconnect());
