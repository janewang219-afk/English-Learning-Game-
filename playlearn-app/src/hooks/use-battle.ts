'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BattleView } from '@/types';
import { DEMO_PROFILES } from '@/lib/demo-data';

const TOKEN_KEYS = ['playlearn-battle-guest-token'];

function accessToken(): string | null {
  if (typeof window === 'undefined') return null;
  for (const key of TOKEN_KEYS) {
    const token = window.localStorage.getItem(key);
    if (token) return token;
  }
  return null;
}

function tokenExpired(token: string): boolean {
  try {
    const payload = JSON.parse(window.atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { exp?: number };
    return !payload.exp || payload.exp * 1000 < Date.now() + 30000;
  } catch { return true; }
}

function tokenSubject(token: string | null): string | null {
  if (!token) return null;
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const value = JSON.parse(window.atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as { sub?: unknown };
    return typeof value.sub === 'string' ? value.sub : null;
  } catch {
    return null;
  }
}

async function battleRequest(path: string, init?: RequestInit): Promise<BattleView> {
  let token = accessToken();
  if (!token || !tokenSubject(token) || tokenExpired(token)) {
    const session = await fetch('/api/battles/guest', { method: 'POST' });
    const payload = await session.json();
    if (!session.ok) throw new Error(payload?.error?.message || '暂时无法进入游客对战');
    token = payload.data.token;
    window.localStorage.setItem(TOKEN_KEYS[0], token as string);
  }
  const headers = new Headers(init?.headers);
  headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(path, { ...init, headers, cache: 'no-store' });
  const payload = await response.json().catch(() => null) as { data?: BattleView; error?: { message?: string } } | null;
  if (!response.ok || !payload?.data) throw new Error(payload?.error?.message || '对战请求失败');
  return payload.data;
}

export interface UseBattleRoom {
  battle: BattleView | null;
  currentPlayerId: string | null;
  secondsLeft: number | null;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  setReady: (ready: boolean) => Promise<void>;
  answer: (roundNo: number, optionId: string) => Promise<void>;
  leave: () => Promise<void>;
  begin: () => Promise<void>;
  rematch: () => Promise<void>;
}

export function useBattleRoom(battleId: string): UseBattleRoom {
  const [battle, setBattle] = useState<BattleView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const requestInFlight = useRef(false);
  const subject = tokenSubject(accessToken());

  const refresh = useCallback(async () => {
    if (!battleId || requestInFlight.current) return;
    requestInFlight.current = true;
    try {
      const next = await battleRequest(`/api/battles/${encodeURIComponent(battleId)}`);
      setBattle(next);
      setError('');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : '无法同步对战状态');
    } finally {
      requestInFlight.current = false;
      setLoading(false);
    }
  }, [battleId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!battle || battle.status === 'cancelled') return undefined;
    const timer = window.setInterval(() => {
      setNow(Date.now());
      void refresh();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [battle, refresh]);

  const mutate = useCallback(async (request: () => Promise<BattleView>) => {
    setError('');
    try {
      setBattle(await request());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : '对战请求失败');
      await refresh();
    }
  }, [refresh]);

  const setReady = useCallback((ready: boolean) => mutate(() => battleRequest(`/api/battles/${encodeURIComponent(battleId)}/ready`, {
    method: 'POST',
    body: JSON.stringify({ ready }),
  })), [battleId, mutate]);

  const begin = useCallback(() => mutate(() => battleRequest(`/api/battles/${encodeURIComponent(battleId)}/begin`, { method: 'POST' })), [battleId, mutate]);
  const rematch = useCallback(() => mutate(() => battleRequest(`/api/battles/${encodeURIComponent(battleId)}/rematch`, { method: 'POST' })), [battleId, mutate]);

  const answer = useCallback((roundNo: number, optionId: string) => mutate(() => battleRequest(`/api/battles/${encodeURIComponent(battleId)}/answers`, {
    method: 'POST',
    body: JSON.stringify({ roundNo, optionId }),
  })), [battleId, mutate]);

  const leave = useCallback(() => mutate(() => battleRequest(`/api/battles/${encodeURIComponent(battleId)}/leave`, {
    method: 'POST',
    body: '{}',
  })), [battleId, mutate]);

  const currentPlayerId = useMemo(
    () => battle?.players.find((player) => player.childProfileId === subject)?.participantId ?? null,
    [battle?.players, subject],
  );
  const secondsLeft = battle?.status === 'active' && battle.currentRoundDeadlineAt
    ? Math.max(0, Math.ceil((new Date(battle.currentRoundDeadlineAt).getTime() - now) / 1000))
    : null;

  return { battle, currentPlayerId, secondsLeft, loading, error, refresh, setReady, answer, leave, begin, rematch };
}

async function syncProfile() {
  let id = 'star';
  try { id = JSON.parse(window.localStorage.getItem('playlearn-demo-state-v1') || '{}').currentChildId || id; } catch {}
  const profile = DEMO_PROFILES.find(p => p.id === id) ?? DEMO_PROFILES[0];
  await battleRequest('/api/battles/profile', { method: 'POST', body: JSON.stringify({ nickname: profile.nickname, avatar: profile.avatar }) });
}
export async function createBattle(levelId: string): Promise<BattleView> {
  await syncProfile();
  return battleRequest('/api/battles', { method: 'POST', body: JSON.stringify({ levelId }) });
}

export async function joinBattle(battleId: string): Promise<BattleView> {
  await syncProfile();
  return battleRequest(`/api/battles/${encodeURIComponent(battleId)}/join`, { method: 'POST', body: '{}' });
}
