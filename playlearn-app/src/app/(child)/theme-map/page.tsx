 'use client';
import Link from 'next/link';
import { DEMO_LEVELS, DEMO_THEMES } from '@/lib/demo-data';
import { usePlayLearnStore } from '@/components/shared/PlayLearnStore';
import { ChildScreen } from '@/components/shared/AppShell';
export default function ThemeMapPage() {
 const { currentProfile, getLevelStars } = usePlayLearnStore();
 const currentIndex = DEMO_LEVELS.findIndex(l => l.id === currentProfile.currentLevelId);
 return <ChildScreen><section className="card greeting-card page-section"><h1>你好，{currentProfile.nickname} 👋</h1><p>三年级上册英语 · 每次 5 题，慢慢积累！</p></section>
 <Link href="/battle" className="card battle-entry-card page-section card-hover"><span className="battle-entry-icon" aria-hidden="true">⚔️</span><span className="battle-entry-copy"><strong>双人真人对战</strong><small>邀请一位朋友，挑战同步 10 回合</small></span><span className="battle-entry-arrow" aria-hidden="true">→</span></Link>
 <section className="map-path page-section-lg" aria-label="教材单元">{DEMO_THEMES.map((theme, i) => <article className="theme-node" key={theme.id}><div className="card theme-card"><div className="theme-card-main"><div className="theme-icon">{theme.icon}</div><div className="theme-card-copy"><h2>{i < 6 ? `Unit ${i + 1} · ` : ''}{theme.name}</h2><p>{theme.nameEn}</p><p>{theme.levelIds.length} 个练习 · 每次 5 题 · 约 4 分钟</p></div></div><div className="practice-list">{theme.levelIds.map(id => {
 const level = DEMO_LEVELS.find(l => l.id === id)!;
 const available = DEMO_LEVELS.indexOf(level) <= currentIndex;
 return available ? <Link className="button button-block" key={id} href={`/level/${id}`}>练习 {level.order} · {level.description} {getLevelStars(id) ? `★ ${getLevelStars(id)}` : '→'}</Link> : <div className="button button-block" aria-disabled="true" key={id}>🔒 练习 {level.order} · {level.description}</div>;
 })}</div></div></article>)}</section></ChildScreen>;
}
