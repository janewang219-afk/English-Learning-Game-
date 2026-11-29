import textbookQuestions from '../../content/pep_grade3_first_term_question_bank.json';
import type { GameType } from '@/types';

export interface DemoLearningItem {
  id: string;
  type: 'vocabulary' | 'phonics';
  word: string;
  phonetic: string;
  emoji: string;
  audioUrl: string;
  imageUrl: string;
  phonicsBreakdown: string[];
  distractors: string[];
  themeId: string;
}

export interface DemoLevel {
  id: string;
  themeId: string;
  order: number;
  title: string;
  emoji: string;
  description: string;
  durationMin: number;
  gameType: GameType;
  gameTypes: GameType[];
  learningItemIds: string[];
  passingThreshold: number;
  difficultyTier: number;
}

export interface DemoTheme {
  id: string;
  name: string;
  nameEn: string;
  icon: string;
  status: 'active' | 'locked';
  unlockHint: string;
  levelIds: string[];
}

export interface DemoProfile {
  id: string;
  nickname: string;
  age: number;
  avatar: string;
  totalPoints: number;
  streakDays: number;
  completedLevels: number;
  masteryRate: number;
  weeklyMinutes: number;
  badgeCount: number;
  currentLevelId: string;
}

export interface DemoBadge {
  id: string;
  name: string;
  description: string;
  icon: string;
  earnedAt?: string;
}

export interface DemoLeaderboardEntry {
  childProfileId: string;
  nickname: string;
  avatar: string;
  weeklyPoints: number;
  rank: number;
}

export interface DemoReport {
  childProfileId: string;
  completedLevels: number;
  totalLevels: number;
  weeklyMinutes: number;
  masteryRate: number;
  streakDays: number;
  themes: Array<{ id: string; name: string; mastery: number }>;
  weakPoint: { theme: string; mastery: number; recommendation: string };
}

export interface DemoSession {
  id: string;
  childProfileId: string;
  levelId: string;
  startedAt: string;
  status: 'active' | 'completed' | 'time_locked';
  questionIndex: number;
  itemsAnswered: number;
  itemsCorrect: number;
  wrongCount: number;
  pointsEarned: number;
  lives: number;
  consecutiveFails: number;
}

export const DEMO_ITEMS: DemoLearningItem[] = [
  { id: 'dog', type: 'vocabulary', word: 'dog', phonetic: '/dɒɡ/', emoji: '🐶', audioUrl: '', imageUrl: '', phonicsBreakdown: ['d', 'o', 'g'], distractors: ['cat', 'bird'], themeId: 'animals' },
  { id: 'cat', type: 'vocabulary', word: 'cat', phonetic: '/kæt/', emoji: '🐱', audioUrl: '', imageUrl: '', phonicsBreakdown: ['c', 'a', 't'], distractors: ['dog', 'fish'], themeId: 'animals' },
  { id: 'rabbit', type: 'vocabulary', word: 'rabbit', phonetic: '/ˈræbɪt/', emoji: '🐰', audioUrl: '', imageUrl: '', phonicsBreakdown: ['r', 'a', 'b', 'b', 'i', 't'], distractors: ['mouse', 'dog'], themeId: 'animals' },
  { id: 'bird', type: 'vocabulary', word: 'bird', phonetic: '/bɜːrd/', emoji: '🐦', audioUrl: '', imageUrl: '', phonicsBreakdown: ['b', 'i', 'r', 'd'], distractors: ['fish', 'cat'], themeId: 'animals' },
  { id: 'fish', type: 'vocabulary', word: 'fish', phonetic: '/fɪʃ/', emoji: '🐟', audioUrl: '', imageUrl: '', phonicsBreakdown: ['f', 'i', 's', 'h'], distractors: ['bird', 'mouse'], themeId: 'animals' },
  { id: 'mouse', type: 'vocabulary', word: 'mouse', phonetic: '/maʊs/', emoji: '🐭', audioUrl: '', imageUrl: '', phonicsBreakdown: ['m', 'o', 'u', 's', 'e'], distractors: ['rabbit', 'cat'], themeId: 'animals' },
  { id: 'window', type: 'vocabulary', word: 'window', phonetic: '/ˈwɪndoʊ/', emoji: '🪟', audioUrl: '', imageUrl: '', phonicsBreakdown: ['w', 'i', 'n', 'd', 'o', 'w'], distractors: ['lamp', 'sofa'], themeId: 'animals' },
  { id: 'lamp', type: 'vocabulary', word: 'lamp', phonetic: '/læmp/', emoji: '🪔', audioUrl: '', imageUrl: '', phonicsBreakdown: ['l', 'a', 'm', 'p'], distractors: ['window', 'sofa'], themeId: 'animals' },
  { id: 'sofa', type: 'vocabulary', word: 'sofa', phonetic: '/ˈsoʊfə/', emoji: '🛋️', audioUrl: '', imageUrl: '', phonicsBreakdown: ['s', 'o', 'f', 'a'], distractors: ['lamp', 'window'], themeId: 'animals' },
];

const unitNames = ['期末复习 · 做个好客人', '交朋友', '不同的家庭', '奇妙的动物', '身边的植物', '多彩的世界', '实用的数字'];
const unitIcons = ['🎉', '👋', '🏠', '🐱', '🌱', '🎨', '🔢'];
export const DEMO_LEVELS: DemoLevel[] = [1, 2, 3, 4, 5, 6, 0].flatMap((unit) => {
  const questions = textbookQuestions.filter(q => q.unit_no === unit);
  return Array.from({ length: Math.ceil(questions.length / 5) }, (_, index) => ({
    id: `unit-${unit}-practice-${index + 1}`, themeId: `unit-${unit}`, order: index + 1,
    title: `${unitNames[unit]} · 练习 ${index + 1}`, emoji: unitIcons[unit],
    description: unit === 0 ? '复习学过的英语，一次只练 5 题。' : ['字母和单词小热身', '认识单词，试试短句', '读一读，理解小故事', '听一听，说一说'][index],
    durationMin: 4, gameType: 'listen_pick' as GameType, gameTypes: ['listen_pick' as GameType],
    learningItemIds: questions.slice(index * 5, index * 5 + 5).map(q => q.id),
    passingThreshold: 0.6, difficultyTier: index < 2 ? 1 : 2,
  }));
});
export const DEMO_THEMES: DemoTheme[] = [1, 2, 3, 4, 5, 6, 0].map(unit => ({
  id: `unit-${unit}`, name: unitNames[unit], nameEn: textbookQuestions.find(q => q.unit_no === unit)!.unit_title,
  icon: unitIcons[unit], status: 'active', unlockHint: '每次 5 题 · 约 4 分钟',
  levelIds: DEMO_LEVELS.filter(level => level.themeId === `unit-${unit}`).map(level => level.id),
}));

export const DEMO_PROFILES: DemoProfile[] = [
  { id: 'star', nickname: '小星星', age: 8, avatar: '⭐', totalPoints: 1250, streakDays: 5, completedLevels: 26, masteryRate: 82, weeklyMinutes: 110, badgeCount: 12, currentLevelId: 'unit-1-practice-1' },
  { id: 'ming', nickname: '小明', age: 8, avatar: '👦', totalPoints: 980, streakDays: 3, completedLevels: 18, masteryRate: 71, weeklyMinutes: 76, badgeCount: 8, currentLevelId: 'unit-1-practice-1' },
];

export const DEMO_BADGES: DemoBadge[] = [
  { id: 'first-star', name: '第一颗星', description: '完成第一个学习关卡', icon: '🌟', earnedAt: '2024.03.10' },
  { id: 'streak', name: '坚持不懈', description: '连续学习 3 天', icon: '🔥', earnedAt: '2024.03.12' },
  { id: 'target', name: '目标达人', description: '完成一组学习目标', icon: '🎯', earnedAt: '2024.03.14' },
  { id: 'reader', name: '阅读小能手', description: '学会 20 个单词', icon: '📚', earnedAt: '2024.03.15' },
  { id: 'winner', name: '闯关高手', description: '获得三星评价', icon: '🏆', earnedAt: '2024.03.16' },
  { id: 'star-power', name: '星光闪耀', description: '获得 1000 积分', icon: '⭐', earnedAt: '2024.03.17' },
  { id: 'party', name: '学习派对', description: '完成一周学习计划', icon: '🎉', earnedAt: '2024.03.18' },
  { id: 'sound', name: '声音魔法师', description: '完成一次跟读挑战', icon: '🎵' },
  { id: 'map', name: '地图探险家', description: '解锁一个新主题', icon: '🗺️' },
  { id: 'kind', name: '友爱小伙伴', description: '给同伴加油', icon: '💛' },
  { id: 'focus', name: '专注之星', description: '完成一整次学习会话', icon: '💡' },
  { id: 'master', name: '掌握大师', description: '掌握一个主题', icon: '👑' },
];

export const DEMO_LEADERBOARD: DemoLeaderboardEntry[] = [
  { childProfileId: 'le-le', nickname: '乐乐', avatar: '🦁', weeklyPoints: 1920, rank: 1 },
  { childProfileId: 'ming', nickname: '小明', avatar: '🐶', weeklyPoints: 1580, rank: 2 },
  { childProfileId: 'duo-duo', nickname: '朵朵', avatar: '🐰', weeklyPoints: 1430, rank: 3 },
  { childProfileId: 'tian-tian', nickname: '天天', avatar: '🐼', weeklyPoints: 1380, rank: 4 },
  { childProfileId: 'guo-guo', nickname: '果果', avatar: '🦊', weeklyPoints: 1310, rank: 5 },
  { childProfileId: 'niu-niu', nickname: '牛牛', avatar: '🐻', weeklyPoints: 1260, rank: 6 },
  { childProfileId: 'ya-ya', nickname: '丫丫', avatar: '🐨', weeklyPoints: 1190, rank: 7 },
  { childProfileId: 'pi-pi', nickname: '皮皮', avatar: '🐯', weeklyPoints: 1120, rank: 8 },
];

export const DEMO_REPORTS: Record<string, DemoReport> = {
  star: {
    childProfileId: 'star', completedLevels: 26, totalLevels: 26, weeklyMinutes: 110, masteryRate: 82, streakDays: 5,
    themes: [
      { id: 'animals', name: '动物王国', mastery: 92 },
      { id: 'colors', name: '缤纷颜色', mastery: 78 },
      { id: 'food', name: '美味食物', mastery: 65 },
      { id: 'body', name: '身体部位', mastery: 48 },
    ],
    weakPoint: { theme: '身体部位', mastery: 48, recommendation: '建议复习身体部位主题关卡。' },
  },
  ming: {
    childProfileId: 'ming', completedLevels: 18, totalLevels: 26, weeklyMinutes: 76, masteryRate: 71, streakDays: 3,
    themes: [
      { id: 'animals', name: '动物王国', mastery: 84 },
      { id: 'colors', name: '缤纷颜色', mastery: 68 },
      { id: 'food', name: '美味食物', mastery: 53 },
      { id: 'body', name: '身体部位', mastery: 44 },
    ],
    weakPoint: { theme: '身体部位', mastery: 44, recommendation: '建议先复习低分词汇，再挑战新关卡。' },
  },
};

export const DEFAULT_PARENT_SETTINGS = {
  sessionTimeLimitMin: 15,
  leaderboardOptIn: true,
  shareRequiresAuth: true,
};

export function getItem(itemId: string) {
  return DEMO_ITEMS.find((item) => item.id === itemId) ?? DEMO_ITEMS[0];
}

export function getLevel(levelId?: string) {
  return DEMO_LEVELS.find((level) => level.id === levelId) ?? DEMO_LEVELS[2];
}

export function getTheme(themeId: string) {
  return DEMO_THEMES.find((theme) => theme.id === themeId) ?? DEMO_THEMES[0];
}

export function getLevelItems(level: DemoLevel) {
  return level.learningItemIds.map(getItem);
}

export function formatPoints(points: number) {
  return points.toLocaleString('en-US');
}

