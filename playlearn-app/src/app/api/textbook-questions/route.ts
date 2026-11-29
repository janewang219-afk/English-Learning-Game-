import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import textbookQuestions from '../../../../content/pep_grade3_first_term_question_bank.json';

export const dynamic = 'force-dynamic';
const bundledQuestions = [...textbookQuestions].sort((a, b) =>
  (a.unit_no || 99) - (b.unit_no || 99) || a.position - b.position);

export async function GET() {
  // The local game also works without a running PostgreSQL instance. This
  // snapshot is generated from the same source as the database import script.
  if (process.env.DATABASE_URL) {
    try {
      const questions = await prisma.$queryRaw<Array<Record<string, unknown>>>`
        SELECT id, unit_no, unit_title, section, position, question_type, prompt,
               options, answer, answer_text, audio_script
        FROM questions WHERE bank_id = 'pep-grade3-first-term-2024'
        ORDER BY CASE WHEN unit_no = 0 THEN 99 ELSE unit_no END, position`;
      if (questions.length) return NextResponse.json(questions);
    } catch (error) {
      console.warn('Textbook database unavailable; using bundled textbook questions.');
    }
  }
  return NextResponse.json(bundledQuestions);
}
