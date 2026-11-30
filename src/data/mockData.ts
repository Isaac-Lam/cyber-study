import { BUILTIN_QUESTION_BANK } from './questionBank';
import type { UserAccount } from '../types/study';

export const APP_BRAND = {
  cnName: 'Cyber智学',
  enCode: 'GZ-STUDY',
  tagline: '小学 1–6 年级 · 初中 7–9 年级人教版全科同步刷题平台',
  eyeCareTip: '护眼建议：保持屏幕距离 50cm 以上，单次练习满 15 分钟记得远眺放松 20 秒哦',
} as const;

export const NAV_ITEMS = [
  { path: '/', label: '同步出题', shortLabel: '出题', id: 'generator' },
  { path: '/custom', label: '自定义刷题', shortLabel: '自选', id: 'custom' },
  { path: '/quiz', label: '沉浸刷题', shortLabel: '刷题', id: 'quiz' },
  { path: '/records', label: '成绩记录', shortLabel: '成绩', id: 'records' },
  { path: '/mistakes', label: '错题本', shortLabel: '错题本', id: 'mistakes' },
] as const;

export const ENCOURAGEMENT_TIERS = [
  {
    minScore: 95,
    stars: 3,
    badge: '木棉满星学霸',
    message: '太惊艳啦！几乎全部答对，为你点亮满分勋章！',
  },
  {
    minScore: 80,
    stars: 3,
    badge: '珠江进步之星',
    message: '表现非常棒！再看看错题三段解析就能冲刺满分啦！',
  },
  {
    minScore: 60,
    stars: 2,
    badge: 'Cyber勤学小达人',
    message: '基础已经掌握大半啦，把错题按知识点再巩固一遍吧！',
  },
  {
    minScore: 0,
    stars: 1,
    badge: '勇敢探索小芽',
    message: '没关系，发现薄弱知识点就是进步的开始，加油再战一次！',
  },
] as const;

export function getEncouragementTier(score: number) {
  return (
    ENCOURAGEMENT_TIERS.find((t) => score >= t.minScore) ??
    ENCOURAGEMENT_TIERS[ENCOURAGEMENT_TIERS.length - 1]
  );
}

export function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function pickQ(id: string) {
  return BUILTIN_QUESTION_BANK.find((q) => q.id === id) ?? BUILTIN_QUESTION_BANK[0];
}

export const INITIAL_DEMO_ACCOUNTS: readonly UserAccount[] = [
  {
    id: 'acc-xiaoman',
    name: '林小满',
    grade: 3,
    avatarEmoji: '林',
    role: 'student',
    streakDays: 7,
    todayAnsweredCount: 15,
    lastPracticeDate: getTodayKey(),
    parentSettings: {
      pinEnabled: false,
      pinSet: false,
      lockGrade: false,
      defaultGrade: 3,
      lockDifficulty: false,
      defaultDifficulty: 'standard',
      dailyGoalCount: 20,
    },
    weeklyTrend: [
      { dateLabel: 'Day 1', dayLabel: '周一', chinese: 88, math: 82, english: 90, overall: 86, count: 20 },
      { dateLabel: 'Day 2', dayLabel: '周二', chinese: 92, math: 88, english: 94, overall: 91, count: 25 },
      { dateLabel: 'Day 3', dayLabel: '周三', chinese: 85, math: 90, english: 88, overall: 88, count: 15 },
      { dateLabel: 'Day 4', dayLabel: '周四', chinese: 95, math: 94, english: 96, overall: 95, count: 30 },
      { dateLabel: 'Day 5', dayLabel: '周五', chinese: 90, math: 84, english: 92, overall: 88, count: 20 },
      { dateLabel: 'Day 6', dayLabel: '周六', chinese: 100, math: 100, english: 98, overall: 99, count: 35 },
      { dateLabel: 'Day 7', dayLabel: '周日', chinese: 94, math: 92, english: 95, overall: 94, count: 15 },
    ],
    records: [
      {
        id: 'rec-demo-1',
        createdAt: '2026-11-29T19:20:00+08:00',
        grade: 3,
        semester: 'upper',
        subject: 'math',
        editionName: '人教版',
        volumeLabel: '三年级上册',
        unitTitles: ['第1单元 时、分、秒', '第2单元 万以内的加法和减法（一）'],
        difficulty: 'standard',
        mode: 'sync',
        totalCount: 5,
        correctCount: 4,
        score: 80,
        durationSeconds: 265,
        items: [
          { question: pickQ('g3-upper-math-u1-q1'), userAnswer: pickQ('g3-upper-math-u1-q1').answer, isCorrect: true },
          { question: pickQ('g3-upper-math-u1-q2'), userAnswer: pickQ('g3-upper-math-u1-q2').answer, isCorrect: true },
          { question: pickQ('g3-upper-math-u2-q1'), userAnswer: pickQ('g3-upper-math-u2-q1').answer, isCorrect: true },
          { question: pickQ('g3-upper-math-u2-q2'), userAnswer: '退位少借了 1', isCorrect: false },
          { question: pickQ('g3-upper-math-u3-q1'), userAnswer: pickQ('g3-upper-math-u3-q1').answer, isCorrect: true },
        ],
      },
      {
        id: 'rec-demo-2',
        createdAt: '2026-11-28T16:40:00+08:00',
        grade: 3,
        semester: 'upper',
        subject: 'chinese',
        editionName: '统编/人教版',
        volumeLabel: '三年级上册',
        unitTitles: ['第二单元 古诗三首·铺满金色巴掌的水泥道·秋天的雨'],
        difficulty: 'standard',
        mode: 'sync',
        totalCount: 4,
        correctCount: 4,
        score: 100,
        durationSeconds: 210,
        items: [
          { question: pickQ('g3-upper-chinese-u2-q1'), userAnswer: pickQ('g3-upper-chinese-u2-q1').answer, isCorrect: true },
          { question: pickQ('g3-upper-chinese-u2-q2'), userAnswer: pickQ('g3-upper-chinese-u2-q2').answer, isCorrect: true },
          { question: pickQ('g3-upper-chinese-u2-q3'), userAnswer: pickQ('g3-upper-chinese-u2-q3').answer, isCorrect: true },
          { question: pickQ('g3-upper-chinese-u2-q4'), userAnswer: pickQ('g3-upper-chinese-u2-q4').answer, isCorrect: true },
        ],
      },
      {
        id: 'rec-demo-3',
        createdAt: '2026-11-27T18:10:00+08:00',
        grade: 3,
        semester: 'upper',
        subject: 'english',
        editionName: '人教版（PEP）',
        volumeLabel: '三年级上册',
        unitTitles: ['Module 1 Greetings (Unit 1-2 Hello & Good morning)', 'Module 2 Introductions (Unit 3-4 This is my friend)'],
        difficulty: 'basic',
        mode: 'sync',
        totalCount: 4,
        correctCount: 3,
        score: 75,
        durationSeconds: 185,
        items: [
          { question: pickQ('g3-upper-english-u1-q1'), userAnswer: pickQ('g3-upper-english-u1-q1').answer, isCorrect: true },
          { question: pickQ('g3-upper-english-u1-q2'), userAnswer: 'B. it', isCorrect: false },
          { question: pickQ('g3-upper-english-u1-q3'), userAnswer: pickQ('g3-upper-english-u1-q3').answer, isCorrect: true },
          { question: pickQ('g3-upper-english-u1-q4'), userAnswer: pickQ('g3-upper-english-u1-q4').answer, isCorrect: true },
        ],
      },
    ],
    mistakes: [
      {
        questionId: 'g3-upper-math-u2-q2',
        question: pickQ('g3-upper-math-u2-q2'),
        wrongCount: 2,
        lastWrongAnswer: '退位少借了 1',
        lastWrongAt: '2026-11-29T19:20:00+08:00',
        mastered: false,
      },
      {
        questionId: 'g3-upper-math-u6-q2',
        question: pickQ('g3-upper-math-u6-q2'),
        wrongCount: 2,
        lastWrongAnswer: '计算进位失误',
        lastWrongAt: '2026-11-26T20:05:00+08:00',
        mastered: false,
      },
      {
        questionId: 'g3-upper-english-u1-q2',
        question: pickQ('g3-upper-english-u1-q2'),
        wrongCount: 1,
        lastWrongAnswer: 'B. it',
        lastWrongAt: '2026-11-27T18:10:00+08:00',
        mastered: false,
      },
    ],
  },
  {
    id: 'acc-letong',
    name: '陈乐童',
    grade: 6,
    avatarEmoji: '陈',
    role: 'student',
    streakDays: 12,
    todayAnsweredCount: 20,
    lastPracticeDate: getTodayKey(),
    parentSettings: {
      pinEnabled: false,
      pinSet: false,
      lockGrade: true,
      defaultGrade: 6,
      lockDifficulty: false,
      defaultDifficulty: 'advanced',
      dailyGoalCount: 20,
    },
    weeklyTrend: [
      { dateLabel: 'Day 1', dayLabel: '周一', chinese: 90, math: 88, english: 92, overall: 90, count: 25 },
      { dateLabel: 'Day 2', dayLabel: '周二', chinese: 94, math: 92, english: 96, overall: 94, count: 30 },
      { dateLabel: 'Day 3', dayLabel: '周三', chinese: 88, math: 95, english: 90, overall: 91, count: 20 },
      { dateLabel: 'Day 4', dayLabel: '周四', chinese: 92, math: 96, english: 94, overall: 94, count: 25 },
      { dateLabel: 'Day 5', dayLabel: '周五', chinese: 96, math: 90, english: 95, overall: 94, count: 30 },
      { dateLabel: 'Day 6', dayLabel: '周六', chinese: 98, math: 94, english: 100, overall: 97, count: 30 },
      { dateLabel: 'Day 7', dayLabel: '周日', chinese: 95, math: 96, english: 97, overall: 96, count: 20 },
    ],
    records: [
      {
        id: 'rec-lt-1',
        createdAt: '2026-11-29T20:15:00+08:00',
        grade: 6,
        semester: 'upper',
        subject: 'math',
        editionName: '人教版',
        volumeLabel: '六年级上册',
        unitTitles: ['第1单元 分数乘法', '第5单元 圆（周长·面积·扇形）', '第6单元 百分数（一）'],
        difficulty: 'advanced',
        mode: 'sync',
        totalCount: 3,
        correctCount: 2,
        score: 67,
        durationSeconds: 240,
        items: [
          { question: pickQ('g6-upper-math-u1-q1'), userAnswer: pickQ('g6-upper-math-u1-q1').answer, isCorrect: true },
          { question: pickQ('g6-upper-math-u5-q2'), userAnswer: pickQ('g6-upper-math-u5-q2').answer, isCorrect: true },
          { question: pickQ('g6-upper-math-u6-q1'), userAnswer: '算成折后价', isCorrect: false },
        ],
      },
    ],
    mistakes: [
      {
        questionId: 'g6-upper-math-u6-q1',
        question: pickQ('g6-upper-math-u6-q1'),
        wrongCount: 1,
        lastWrongAnswer: '算成折后价',
        lastWrongAt: '2026-11-29T20:15:00+08:00',
        mastered: false,
      },
    ],
  },
];
