import { NextResponse } from 'next/server';
import { loadTextbookQuestions } from '@/server/content/questions';
export const dynamic = 'force-dynamic';
export async function GET() {
 const questions = await loadTextbookQuestions();
 return NextResponse.json([...questions].sort((a,b)=>(a.unit_no || 99)-(b.unit_no || 99)||a.position-b.position));
}
