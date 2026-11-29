'use client';
import Link from 'next/link';
import { getLevel } from '@/lib/demo-data';
import { useEffect, useState } from 'react';
import { usePlayLearnStore } from '@/components/shared/PlayLearnStore';
import { AudioButton, GameStatus } from './GameShared';
import type { GameDispatcherProps } from './index';

type Question = { id: string; unit_no: number; unit_title: string; section: string; prompt: string; options: string[] | null; answer: string | string[]; answer_text: string; audio_script: string | null; question_type: string; reading_context?: string };
const normalize = (value: string) => value.toLowerCase().replace(/[，,;；。.!！?？\s]/g, '');
export default function TextbookGame({ levelId, gameType, remainingSec }: GameDispatcherProps) {
  const { answerQuestion, activeSession } = usePlayLearnStore();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [error, setError] = useState('');
  const [index, setIndex] = useState(0);
  const [response, setResponse] = useState('');
  const [checked, setChecked] = useState(false);
  const [correct, setCorrect] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/textbook-questions', { signal: controller.signal }).then(async r => {
      if (!r.ok) throw new Error('暂时无法读取教材题库，请稍后重试。');
      const data: Question[] = await r.json();
      if (!data.length) throw new Error('教材题库还没有题目。');
      const ids = getLevel(levelId).learningItemIds;
      const selected = ids.map(id => data.find(q => q.id === id)).filter((q): q is Question => Boolean(q));
      if (selected.length !== ids.length) throw new Error('这个练习的题目暂时不完整，请返回地图重试。');
      setQuestions(selected.map(q => ({ ...q, reading_context: data.find(item => item.unit_no === q.unit_no && item.question_type === 'true_false' && item.section === 'reading')?.prompt.split(/\(1\)/)[0] })));
    }).catch(e => { if (e.name !== 'AbortError') setError(e.message); });
    return () => controller.abort();
  }, [levelId]);
  const q = questions[index];
  if (error) return <section role="alert"><p>{error}</p><Link href="/theme-map">返回学习地图</Link></section>;
  if (!q) return <p role="status">正在加载教材题目…</p>;
  const passage = q.reading_context;
  const openTask = q.question_type === 'speaking' || q.question_type === 'writing' || q.question_type === 'short_answer';
  function check() {
    const expected = Array.isArray(q.answer) ? q.answer.join(',') : q.answer;
    const pass = normalize(response) === normalize(expected);
    setCorrect(pass); setChecked(true);
    if (!openTask) answerQuestion(pass, q.id);
  }
  return <>
    <GameStatus levelId={levelId} gameType={gameType} progress={index / questions.length} lives={activeSession?.lives ?? 3} remainingSec={remainingSec} />
    <section className="card">
      <p>Unit {q.unit_no || 'Review'} · {q.unit_title} · {index + 1}/{questions.length}</p>
      <h1>{q.prompt.replace(/(?<![A-Za-z])A\.\s[\s\S]*$/, '').replace('根据情境选择表达：', '想一想，选一句：').replace('根据短文回答：', '读一读上面的小故事，再回答：').replace('听老师或家长朗读后选择：', '点播放，听一听，再选：')}</h1>
      {q.section === 'reading' && q.question_type !== 'true_false' && passage && <p className="reading-passage">{passage}</p>}
      {openTask && <p>可以先说一说，再写下来。请老师或家长帮你看看；不需要和参考答案一模一样。</p>}
      {q.audio_script && <AudioButton item={q.audio_script.replace(/^听力脚本[：:]\s*/, '')} label="播放听力" />}
      {q.options ? <div className="option-grid">{q.options.map((option, i) => <button type="button" className="button" disabled={checked} aria-pressed={response === String.fromCharCode(65 + i)} key={i} onClick={() => setResponse(String.fromCharCode(65 + i))}>{String.fromCharCode(65 + i)}. {option}</button>)}</div> : <label>你的答案（判断题：T 表示对，F 表示错；多项答案用逗号分隔）<textarea value={response} disabled={checked} onChange={e => setResponse(e.target.value)} /></label>}
      {!checked ? <button className="button" disabled={!response.trim()} onClick={check}>{openTask ? '查看参考答案' : '检查答案'}</button> : <div role="status">
        <p>{openTask ? '请和老师或家长一起核对答案。' : correct ? '答对了！🎉' : '再学习一下这道题吧。'}</p><p>参考答案：{q.answer_text}</p>
        {openTask && <button className="button" disabled={correct} onClick={() => { answerQuestion(true, q.id); setCorrect(true); }}>我和老师或家长核对好了</button>}
        {(!openTask || correct) && (index + 1 < questions.length ? <button className="button" onClick={() => { setIndex(index + 1); setResponse(''); setChecked(false); }}>下一题</button> : <Link className="button" href={`/settlement?levelId=${encodeURIComponent(levelId)}`}>完成练习</Link>)}
      </div>}
    </section>
  </>;
}
