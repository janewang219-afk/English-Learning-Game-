'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { BattlePlayerView } from '@/types';
import { useBattleRoom } from '@/hooks/use-battle';
import { ChildScreen } from '@/components/shared/AppShell';

function PlayerCard({ player, current }: { player: BattlePlayerView; current: boolean }) {
  return (
    <div className={`battle-player${current ? ' is-current' : ''}`}>
      <span className="battle-avatar" aria-hidden="true">{player.avatar || '🙂'}</span>
      <span className="battle-player-copy">
        <strong>{player.nickname}{current ? '（你）' : ''}</strong>
        <small>{player.left ? '已退出' : player.ready ? '已准备' : '等待准备'}</small>
      </span>
      <span className="battle-score">{player.score}</span>
    </div>
  );
}

function ResultView({ battle, rematch }: { battle: NonNullable<ReturnType<typeof useBattleRoom>['battle']>; rematch: () => Promise<void> }) {
  const result = battle.result;
  if (!result) return null;
  const winner = result.winnerParticipantId ? result.scores.find((score) => score.participantId === result.winnerParticipantId) : null;
  return (
    <section className="battle-result card card-padding text-center">
      <span className="battle-result-icon" aria-hidden="true">{winner ? '🏆' : '🤝'}</span>
      <p className="eyebrow">10 回合完成</p>
      <h1>{winner ? `${winner.nickname} 获胜！` : '平局！'}</h1>
      <div className="battle-final-scores">
        {result.scores.map((score) => <div key={score.participantId}><span>{score.avatar} {score.nickname}</span><strong>{score.score} 分</strong></div>)}
      </div>
      <button type="button" onClick={() => void rematch()} className="button button-block">再来一局</button>
      <Link href="/theme-map" className="button button-ghost button-block">回到主页</Link>
    </section>
  );
}

export default function BattleRoom({ battleId }: { battleId: string }) {
  const { battle, currentPlayerId, secondsLeft, loading, error, setReady, answer, leave, begin, rematch } = useBattleRoom(battleId);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    setSelectedOptionId(null);
  }, [battle?.currentRound]);

  useEffect(() => { if (error) setSelectedOptionId(null); }, [error]);

  const me = useMemo(() => battle?.players.find((player) => player.participantId === currentPlayerId) ?? null, [battle?.players, currentPlayerId]);
  const opponent = useMemo(() => battle?.players.find((player) => player.participantId !== currentPlayerId) ?? null, [battle?.players, currentPlayerId]);

  if (loading && !battle) return <ChildScreen navigation={false}><p className="battle-loading">正在连接对战房间…</p></ChildScreen>;
  if (!battle) return <ChildScreen navigation={false}><section className="card card-padding battle-error"><h1>无法进入对局</h1><p>{error || '请检查房间码后重试。'}</p><Link href="/battle" className="button button-block">返回对战大厅</Link></section></ChildScreen>;

  if (battle.status === 'completed') return <ChildScreen navigation={false}>{error ? <p role="alert">{error}</p> : null}<ResultView battle={battle} rematch={rematch} /></ChildScreen>;

  const handleLeave = async () => {
    setLeaving(true);
    await leave();
    setLeaving(false);
  };

  return (
    <ChildScreen navigation={false} className="battle-screen">
      <section className="battle-topbar">
        <Link href="/battle" className="button button-ghost button-small">← 大厅</Link>
        <span className="battle-room-id">房间 {battle.roomCode}</span>
        <button type="button" className="button button-ghost button-small" disabled={leaving} onClick={() => void handleLeave()}>退出</button>
      </section>

      <section className="battle-scoreboard card">
        <PlayerCard player={me ?? battle.players[0]} current={Boolean(me)} />
        <div className="battle-vs" aria-hidden="true">VS</div>
        {opponent ? <PlayerCard player={opponent} current={false} /> : <div className="battle-wait-opponent">等待对手加入…</div>}
      </section>

      {error ? <p className="feedback-banner error" role="alert">{error}</p> : null}

      {battle.status === 'waiting' ? (
        <section className="battle-ready-panel card card-padding text-center">
          <span className="battle-ready-icon" aria-hidden="true">🌟</span>
          <p className="eyebrow">房间已创建</p>
          <h1>{opponent ? '两位玩家都准备好了吗？' : '等待第二位玩家加入'}</h1>
          <p>{opponent ? '双方准备后，任意一方点击开始对战。' : '把下面的四位房间码分享给朋友。'}</p>
          <code className="battle-share-code">{battle.roomCode}</code>
          {me ? <button type="button" className={`button button-block${me.ready ? ' button-secondary' : ''}`} onClick={() => void setReady(!me.ready)}>{me.ready ? '取消准备' : '准备'}</button> : null}
          <button type="button" className="button button-block" disabled={battle.players.length !== 2 || !battle.players.every(p => p.ready && !p.left)} onClick={() => void begin()}>开始对战</button>
        </section>
      ) : (
        <section className="battle-question-panel">
          <div className="battle-round-line">
            <span>第 {battle.currentRound} / {battle.totalRounds} 回合</span>
            <strong className={secondsLeft !== null && secondsLeft <= 5 ? 'is-urgent' : ''}>{secondsLeft ?? 0}s</strong>
          </div>
          {battle.currentQuestion ? (
            <>
              <div className="card battle-prompt"><p>{battle.currentQuestion.prompt}</p><small>两位玩家看到的题目和选项顺序一致</small></div>
              <div className="battle-options" aria-label="对战选项">
                {battle.currentQuestion.options.map((option) => {
                  const disabled = Boolean(me?.hasSubmitted) || selectedOptionId !== null;
                  return <button key={option.id} type="button" className={`battle-option${selectedOptionId === option.id ? ' is-selected' : ''}`} disabled={disabled} onClick={() => { setSelectedOptionId(option.id); void answer(battle.currentRound, option.id); }}>
                    {option.imageUrl ? <img src={option.imageUrl} alt="" /> : <span className="battle-option-letter">{option.label.slice(0, 1).toUpperCase()}</span>}
                    <strong>{option.label}</strong>
                  </button>;
                })}
              </div>
              {me?.hasSubmitted ? <p className="battle-waiting-answer">你已提交，等待对手或回合超时…</p> : null}
            </>
          ) : <p className="battle-loading">正在同步下一回合…</p>}
          {battle.lastRoundResult ? <p className="battle-last-round">第 {battle.lastRoundResult.roundNo} 回合已结束，答案已揭晓。</p> : null}
        </section>
      )}
    </ChildScreen>
  );
}
