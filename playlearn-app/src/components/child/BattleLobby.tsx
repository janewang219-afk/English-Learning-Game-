'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBattle, joinBattle } from '@/hooks/use-battle';
import { ChildScreen } from '@/components/shared/AppShell';

export default function BattleLobby() {
  const router = useRouter();
  const [battleId, setBattleId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const start = async () => {
    setBusy(true);
    setError('');
    try {
      const battle = await createBattle('battle-vocabulary');
      router.push(`/battle/${battle.id}`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : '暂时无法创建对局');
    } finally {
      setBusy(false);
    }
  };

  const join = async () => {
    if (!battleId.trim()) return;
    setBusy(true);
    setError('');
    try {
      const battle = await joinBattle(battleId.trim());
      router.push(`/battle/${battle.id}`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : '暂时无法加入对局');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ChildScreen>
      <section className="battle-hero card page-section">
        <span className="battle-hero-icon" aria-hidden="true">⚔️</span>
        <p className="eyebrow">REAL PLAYER BATTLE</p>
        <h1>双人真人对战</h1>
        <p>无需登录，直接创建或加入房间。双方准备后，任意一方点击开始，挑战 10 道练习题。</p>
      </section>

      <section className="battle-lobby-grid page-section-lg">
        <article className="card card-padding battle-lobby-card">
          <span className="battle-step">01</span>
          <h2>创建新对局</h2>
          <p>创建后把四位房间码发给另一位玩家。</p>
          <button type="button" className="button button-block" disabled={busy} onClick={() => void start()}>
            {busy ? '创建中…' : '创建对局'}
          </button>
        </article>
        <article className="card card-padding battle-lobby-card">
          <span className="battle-step">02</span>
          <h2>加入朋友的对局</h2>
          <p>输入对方分享的四位房间码。</p>
          <input
            className="battle-code-input"
            inputMode="numeric"
            maxLength={4}
            pattern="[0-9]{4}"
            value={battleId}
            onChange={(event) => setBattleId(event.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="粘贴四位房间码"
            aria-label="四位房间码"
          />
          <button type="button" className="button button-secondary button-block" disabled={busy || battleId.length !== 4} onClick={() => void join()}>
            加入对局
          </button>
        </article>
      </section>

      {error ? <p className="feedback-banner error" role="alert">{error}</p> : null}
      <p className="battle-rule-note">每回合 20 秒；双方都答完或超时后才会进入下一回合。正确答案由系统在回合结束后揭晓。</p>
    </ChildScreen>
  );
}
