import React from 'react';
import { getUnitsForSelection } from '../data/curriculumData';
import { useStudy } from '../context/StudyContext';
import { QuizStartPanel } from '../components/quiz/QuizStartPanel';
import { QuizStudio } from '../components/quiz/QuizStudio';
import type { PracticeMode, SubjectId } from '../types/study';

export interface QuizPageProps {
  readonly className?: string;
}

export const QuizPage: React.FC<QuizPageProps> = ({ className = '' }) => {
  const { currentAccount, activeQuiz, startSyncQuiz } = useStudy();

  const handleStart = async (
    subject: SubjectId,
    practiceMode: PracticeMode,
    count: 5 | 10 | 20
  ) => {
    const grade = currentAccount.parentSettings.lockGrade
      ? currentAccount.parentSettings.defaultGrade
      : currentAccount.grade;
    const units = getUnitsForSelection(grade, 'upper', subject);
    await startSyncQuiz({
      grade,
      semester: 'upper',
      subject,
      unitIds: units.slice(0, 2).map((u) => u.id),
      difficulty: currentAccount.parentSettings.defaultDifficulty,
      count,
      mode: 'sync',
      practiceMode,
    });
  };

  const activeGrade = currentAccount.parentSettings.lockGrade
    ? currentAccount.parentSettings.defaultGrade
    : currentAccount.grade;

  if (!activeQuiz) {
    return <QuizStartPanel grade={activeGrade} className={className} onStart={handleStart} />;
  }

  return <QuizStudio key={activeQuiz.id} quiz={activeQuiz} className={className} />;
};

export default QuizPage;
