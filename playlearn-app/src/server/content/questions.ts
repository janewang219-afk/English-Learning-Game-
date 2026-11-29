import bundled from '../../../content/pep_grade3_first_term_question_bank.json';
import { prisma } from '@/lib/db';
export async function loadTextbookQuestions(): Promise<typeof bundled> {
  if (process.env.DATABASE_URL) {
    try {
      const rows = await prisma.$queryRaw<typeof bundled>`SELECT * FROM questions WHERE bank_id = 'pep-grade3-first-term-2024' ORDER BY unit_no, position`;
      if (rows.length) return rows;
    } catch { /* Same bundled bank keeps practice and battles available offline. */ }
  }
  return bundled;
}
