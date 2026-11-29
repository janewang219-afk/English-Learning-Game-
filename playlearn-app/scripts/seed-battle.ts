import { PrismaClient } from '@prisma/client';
import { DEMO_ITEMS } from '../src/lib/demo-data';
const db = new PrismaClient();
async function main() {
  await db.theme.upsert({ where: { id: 'battle-vocabulary' }, update: {}, create: { id: 'battle-vocabulary', name: '对战词汇', nameEn: 'Battle vocabulary', icon: '⚔️', order: 100, status: 'active' } });
  for (const item of DEMO_ITEMS) {
    const data = { type: item.type, word: item.word, phonetic: item.phonetic, audioUrl: '', imageUrl: '', phonicsBreakdown: item.phonicsBreakdown, distractorIds: item.distractors, themeId: 'battle-vocabulary' };
    await db.learningItem.upsert({ where: { id: item.id }, update: {}, create: { id: item.id, ...data } });
  }
  await db.level.upsert({ where: { id: 'battle-vocabulary' }, update: {}, create: { id: 'battle-vocabulary', themeId: 'battle-vocabulary', order: 1, title: '词汇双人挑战', gameType: 'listen_pick' } });
  for (const [position, item] of DEMO_ITEMS.entries()) {
    await db.levelLearningItem.upsert({ where: { levelId_learningItemId: { levelId: 'battle-vocabulary', learningItemId: item.id } }, update: { position }, create: { levelId: 'battle-vocabulary', learningItemId: item.id, position } });
  }
  console.log('Battle vocabulary content initialized; no demo login accounts created.');
}
main().finally(() => db.$disconnect());
