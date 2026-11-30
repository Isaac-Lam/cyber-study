import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  FileSpreadsheet,
  FileUp,
  ListChecks,
  PlusCircle,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DIFFICULTIES,
  getUnitsForSelection,
  GRADES,
  SEMESTERS,
  SUBJECT_EDITIONS,
} from '../data/curriculumData';
import { createCustomQuestionItem } from '../data/questionBank';
import {
  getKnowledgeTagLabel,
  getKnowledgeTagsBySubject,
} from '../data/taxonomy';
import {
  parseCustomQuestionsText,
  SAMPLE_CSV_TEMPLATE,
  SAMPLE_JSON_TEMPLATE,
  triggerFileDownload,
} from '../utils/questionImportParser';
import type {
  DifficultyLevel,
  GradeNumber,
  QuestionItem,
  QuestionType,
  Semester,
  SubjectId,
} from '../types/study';

export interface QuestionImportModalProps {
  readonly isOpen: boolean;
  readonly defaultGrade: GradeNumber;
  readonly customQuestions: readonly QuestionItem[];
  readonly onImportQuestions: (items: readonly QuestionItem[]) => void;
  readonly onDeleteCustomQuestion: (questionId: string) => void;
  readonly onClearCustomQuestions: () => void;
  readonly onClose: () => void;
}

export const QuestionImportModal: React.FC<QuestionImportModalProps> = ({
  isOpen,
  defaultGrade,
  customQuestions,
  onImportQuestions,
  onDeleteCustomQuestion,
  onClearCustomQuestions,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'batch' | 'manual' | 'manage'>('batch');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [rawText, setRawText] = useState('');
  const [batchGrade, setBatchGrade] = useState<GradeNumber>(defaultGrade);
  const [batchSemester, setBatchSemester] = useState<Semester>('upper');
  const [batchSubject, setBatchSubject] = useState<SubjectId>('math');

  const [mGrade, setMGrade] = useState<GradeNumber>(defaultGrade);
  const [mSemester, setMSemester] = useState<Semester>('upper');
  const [mSubject, setMSubject] = useState<SubjectId>('math');
  const manualUnits = useMemo(
    () => getUnitsForSelection(mGrade, mSemester, mSubject),
    [mGrade, mSemester, mSubject]
  );
  const subjectTags = useMemo(
    () => getKnowledgeTagsBySubject(mSubject),
    [mSubject]
  );

  const [mUnitId, setMUnitId] = useState<string>(manualUnits[0]?.id ?? '');
  const [mKnowledgeTag, setMKnowledgeTag] = useState<string>(
    subjectTags[0]?.code ?? ''
  );
  const [mDifficulty, setMDifficulty] = useState<DifficultyLevel>('standard');
  const [mType, setMType] = useState<QuestionType>('single');
  const [mStem, setMStem] = useState('');
  const [mOptA, setMOptA] = useState('A. ');
  const [mOptB, setMOptB] = useState('B. ');
  const [mOptC, setMOptC] = useState('C. ');
  const [mOptD, setMOptD] = useState('D. ');
  const [mAnswer, setMAnswer] = useState('');
  const [mKeyPointHint, setMKeyPointHint] = useState('');
  const [mStepByStep, setMStepByStep] = useState('');
  const [mDailyExample, setMDailyExample] = useState('');
  const [manualError, setManualError] = useState('');

  const parsedPreview = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseCustomQuestionsText(rawText, {
      grade: batchGrade,
      semester: batchSemester,
      subject: batchSubject,
    });
  }, [rawText, batchGrade, batchSemester, batchSubject]);

  if (!isOpen) return null;

  const resolvedManualUnitId = manualUnits.some((u) => u.id === mUnitId)
    ? mUnitId
    : (manualUnits[0]?.id ?? '');
  const resolvedKnowledgeTag = subjectTags.some((t) => t.code === mKnowledgeTag)
    ? mKnowledgeTag
    : (subjectTags[0]?.code ?? '');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setRawText(String(reader.result ?? ''));
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleConfirmBatchImport = () => {
    if (!parsedPreview || parsedPreview.items.length === 0) return;
    onImportQuestions(parsedPreview.items);
    setRawText('');
    setActiveTab('manage');
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setManualError('');
    const options =
      mType === 'single'
        ? [mOptA, mOptB, mOptC, mOptD]
            .map((s) => s.trim())
            .filter((s) => s.length > 2)
        : undefined;

    const item = createCustomQuestionItem({
      unitId: resolvedManualUnitId,
      difficulty: mDifficulty,
      type: mType,
      stem: mStem,
      options,
      answer: mAnswer,
      knowledgeTag: resolvedKnowledgeTag,
      explanation: {
        keyPointHint: mKeyPointHint,
        stepByStep: mStepByStep,
        dailyExample: mDailyExample,
      },
    });

    if (!item) {
      setManualError('请填写完整题干、正确答案（单选题至少填写 2 个有效选项）');
      return;
    }

    onImportQuestions([item]);
    setMStem('');
    setMAnswer('');
    setMKeyPointHint('');
    setMStepByStep('');
    setMDailyExample('');
    setMOptA('A. ');
    setMOptB('B. ');
    setMOptC('C. ');
    setMOptD('D. ');
    setActiveTab('manage');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="自定义题库导入与管理"
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 dark:bg-dark-background/80 p-3 md:p-6"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border-[1.5px] border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface shadow-keycap dark:shadow-keycap-dark animate-ink-fade">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-rule-divider dark:border-dark-rule-divider px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Upload className="h-5 w-5 text-primary" strokeWidth={1.5} />
            <div>
              <h2 className="font-serif text-lg font-bold text-on-surface dark:text-dark-on-surface">
                自定义题库导入与活页管理
              </h2>
              <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                支持挂载模块化 JSON 题库包 / CSV 批量导入与三段式解析单题录入
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭题库导入弹窗"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-surface-border dark:border-dark-surface-border text-on-surface-variant dark:text-dark-on-surface-variant hover:border-primary"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Binder Tabs */}
        <div className="flex border-b border-rule-divider dark:border-dark-rule-divider bg-surface-muted/40 dark:bg-dark-surface-muted/50 px-6 pt-2.5 gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('batch')}
            className={`flex shrink-0 items-center gap-1.5 rounded-t-md px-4 py-2 text-xs font-semibold ${
              activeTab === 'batch'
                ? '-mb-px border-x border-t border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-primary'
                : 'text-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <FileUp className="h-3.5 w-3.5" strokeWidth={1.5} />
            批量文件 / JSON包导入
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manual')}
            className={`flex shrink-0 items-center gap-1.5 rounded-t-md px-4 py-2 text-xs font-semibold ${
              activeTab === 'manual'
                ? '-mb-px border-x border-t border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-primary'
                : 'text-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <PlusCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
            单题可视化录入
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manage')}
            className={`flex shrink-0 items-center gap-1.5 rounded-t-md px-4 py-2 text-xs font-semibold ${
              activeTab === 'manage'
                ? '-mb-px border-x border-t border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-primary'
                : 'text-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" strokeWidth={1.5} />
            已导入 ({customQuestions.length})
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {activeTab === 'batch' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/70 dark:bg-dark-surface-muted/50 p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,.csv,.txt"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="stationery-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold"
                  >
                    <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                    选择 .JSON / .CSV 文件
                  </button>
                  <button
                    type="button"
                    onClick={() => setRawText(SAMPLE_JSON_TEMPLATE)}
                    className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                  >
                    填入示例 JSON 试一试
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      triggerFileDownload(
                        'Cyber智学_三段解析题库模板.csv',
                        `\uFEFF${SAMPLE_CSV_TEMPLATE}`,
                        'text/csv;charset=utf-8'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-success/40 bg-success-container dark:bg-dark-success-container px-2.5 py-1.5 text-xs font-semibold text-success"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.5} />
                    CSV 模板
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      triggerFileDownload(
                        'Cyber智学_模块化题库模板.json',
                        SAMPLE_JSON_TEMPLATE,
                        'application/json;charset=utf-8'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary-container dark:bg-dark-primary-container px-2.5 py-1.5 text-xs font-semibold text-primary dark:text-on-primary"
                  >
                    <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                    JSON 模板
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
                    默认归属年级
                  </span>
                  <select
                    value={batchGrade}
                    onChange={(e) => setBatchGrade(Number(e.target.value) as GradeNumber)}
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-2 font-semibold text-on-surface dark:text-dark-on-surface"
                  >
                    {GRADES.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
                    默认归属学期
                  </span>
                  <select
                    value={batchSemester}
                    onChange={(e) => setBatchSemester(e.target.value as Semester)}
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-2 font-semibold text-on-surface dark:text-dark-on-surface"
                  >
                    {SEMESTERS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
                    默认归属学科
                  </span>
                  <select
                    value={batchSubject}
                    onChange={(e) => setBatchSubject(e.target.value as SubjectId)}
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-2 font-semibold text-on-surface dark:text-dark-on-surface"
                  >
                    {(['chinese', 'math', 'english'] as const).map((sub) => (
                      <option key={sub} value={sub}>
                        {SUBJECT_EDITIONS[sub].name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                  粘贴模块化 JSON 题库包、题目数组或 CSV 表格内容：
                </label>
                <textarea
                  rows={7}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="支持直接粘贴 src/data/packs/*.json 同款模块化题库包、标准 JSON 数组或 CSV 表格..."
                  className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted p-3 font-mono text-xs text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              {parsedPreview && (
                <div className="rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/70 dark:bg-dark-surface-muted/50 p-3.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-bold text-success">
                      <Check className="h-4 w-4" strokeWidth={2} />
                      解析成功：{parsedPreview.items.length} 道有效题目
                    </span>
                    {parsedPreview.errors.length > 0 && (
                      <span className="font-semibold text-warning">
                        {parsedPreview.errors.length} 处格式提示
                      </span>
                    )}
                  </div>
                  {parsedPreview.errors.length > 0 && (
                    <ul className="list-disc pl-5 text-warning space-y-0.5">
                      {parsedPreview.errors.slice(0, 4).map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={!parsedPreview || parsedPreview.items.length === 0}
                onClick={handleConfirmBatchImport}
                className={`w-full py-3 text-sm font-bold ${
                  parsedPreview && parsedPreview.items.length > 0
                    ? 'stationery-btn-primary'
                    : 'rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted dark:bg-dark-surface-muted text-on-surface-variant dark:text-dark-on-surface-variant cursor-not-allowed'
                }`}
              >
                确认导入 {parsedPreview?.items.length ?? 0} 道题目到同步题库
              </button>
            </div>
          )}

          {activeTab === 'manual' && (
            <form onSubmit={handleManualSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold text-on-surface dark:text-dark-on-surface">
                    年级
                  </span>
                  <select
                    value={mGrade}
                    onChange={(e) => setMGrade(Number(e.target.value) as GradeNumber)}
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-2 font-semibold text-on-surface dark:text-dark-on-surface"
                  >
                    {GRADES.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-on-surface dark:text-dark-on-surface">
                    学期
                  </span>
                  <select
                    value={mSemester}
                    onChange={(e) => setMSemester(e.target.value as Semester)}
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-2 font-semibold text-on-surface dark:text-dark-on-surface"
                  >
                    {SEMESTERS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-on-surface dark:text-dark-on-surface">
                    学科
                  </span>
                  <select
                    value={mSubject}
                    onChange={(e) => setMSubject(e.target.value as SubjectId)}
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-2 font-semibold text-on-surface dark:text-dark-on-surface"
                  >
                    {(['chinese', 'math', 'english'] as const).map((sub) => (
                      <option key={sub} value={sub}>
                        {SUBJECT_EDITIONS[sub].name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold text-on-surface dark:text-dark-on-surface">
                    对应教材单元
                  </span>
                  <select
                    value={resolvedManualUnitId}
                    onChange={(e) => setMUnitId(e.target.value)}
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-2 font-semibold text-on-surface dark:text-dark-on-surface"
                  >
                    {manualUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.title}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-on-surface dark:text-dark-on-surface">
                    K12 知识点标签 (knowledgeTag)
                  </span>
                  <select
                    value={resolvedKnowledgeTag}
                    onChange={(e) => setMKnowledgeTag(e.target.value)}
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-2 font-semibold text-on-surface dark:text-dark-on-surface"
                  >
                    {subjectTags.map((t) => (
                      <option key={t.code} value={t.code}>
                        {t.label} ({t.domain})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold text-on-surface dark:text-dark-on-surface">
                    难度
                  </span>
                  <select
                    value={mDifficulty}
                    onChange={(e) => setMDifficulty(e.target.value as DifficultyLevel)}
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-2 font-semibold text-on-surface dark:text-dark-on-surface"
                  >
                    {DIFFICULTIES.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-on-surface dark:text-dark-on-surface">
                    题型
                  </span>
                  <select
                    value={mType}
                    onChange={(e) => {
                      const nextType = e.target.value as QuestionType;
                      setMType(nextType);
                      if (nextType === 'boolean') setMAnswer('正确');
                    }}
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-2 font-semibold text-on-surface dark:text-dark-on-surface"
                  >
                    <option value="single">单选题</option>
                    <option value="boolean">判断题</option>
                    <option value="fill">填空题</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-on-surface dark:text-dark-on-surface">
                  题干内容
                </span>
                <textarea
                  rows={2}
                  required
                  value={mStem}
                  onChange={(e) => setMStem(e.target.value)}
                  placeholder="请输入清晰完整的题目题干..."
                  className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted p-2.5 text-sm font-medium text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                />
              </label>

              {mType === 'single' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={mOptA}
                    onChange={(e) => setMOptA(e.target.value)}
                    placeholder="A. 选项一"
                    className="rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-sm text-on-surface dark:text-dark-on-surface"
                  />
                  <input
                    type="text"
                    value={mOptB}
                    onChange={(e) => setMOptB(e.target.value)}
                    placeholder="B. 选项二"
                    className="rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-sm text-on-surface dark:text-dark-on-surface"
                  />
                  <input
                    type="text"
                    value={mOptC}
                    onChange={(e) => setMOptC(e.target.value)}
                    placeholder="C. 选项三（可选）"
                    className="rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-sm text-on-surface dark:text-dark-on-surface"
                  />
                  <input
                    type="text"
                    value={mOptD}
                    onChange={(e) => setMOptD(e.target.value)}
                    placeholder="D. 选项四（可选）"
                    className="rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-sm text-on-surface dark:text-dark-on-surface"
                  />
                </div>
              )}

              <label className="block space-y-1">
                <span className="font-semibold text-on-surface dark:text-dark-on-surface">
                  正确答案（单选请与选项文字完全一致）
                </span>
                {mType === 'boolean' ? (
                  <select
                    value={mAnswer || '正确'}
                    onChange={(e) => setMAnswer(e.target.value)}
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-2 font-semibold text-on-surface dark:text-dark-on-surface"
                  >
                    <option value="正确">正确</option>
                    <option value="错误">错误</option>
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={mAnswer}
                    onChange={(e) => setMAnswer(e.target.value)}
                    placeholder={
                      mType === 'single' ? '例如：A. 两条后腿' : '例如：603'
                    }
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-sm font-semibold text-on-surface dark:text-dark-on-surface"
                  />
                )}
              </label>

              <div className="space-y-2 rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/70 dark:bg-dark-surface-muted/50 p-3.5">
                <span className="block font-serif font-bold text-primary">
                  三段式通俗解析（留空将自动补全默认引导）
                </span>
                <input
                  type="text"
                  value={mKeyPointHint}
                  onChange={(e) => setMKeyPointHint(e.target.value)}
                  placeholder="① 考点提示：这道题主要考什么知识点？"
                  className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-3 py-2 text-xs text-on-surface dark:text-dark-on-surface"
                />
                <textarea
                  rows={2}
                  value={mStepByStep}
                  onChange={(e) => setMStepByStep(e.target.value)}
                  placeholder="② 一步步讲明白：用小学生听得懂的话一步步推导..."
                  className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface p-2.5 text-xs text-on-surface dark:text-dark-on-surface"
                />
                <input
                  type="text"
                  value={mDailyExample}
                  onChange={(e) => setMDailyExample(e.target.value)}
                  placeholder="③ 生活小例子：举一个生活中的趣味小例子帮助记忆..."
                  className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-3 py-2 text-xs text-on-surface dark:text-dark-on-surface"
                />
              </div>

              {manualError && (
                <p className="font-semibold text-warning">{manualError}</p>
              )}

              <button
                type="submit"
                className="stationery-btn-primary w-full py-3 text-sm font-bold"
              >
                保存到同步题库
              </button>
            </form>
          )}

          {activeTab === 'manage' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  共 {customQuestions.length} 道自定义导入题目（本地持久化保存）
                </span>
                {customQuestions.length > 0 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        triggerFileDownload(
                          'Cyber智学_我的自定义题库.json',
                          JSON.stringify(customQuestions, null, 2),
                          'application/json;charset=utf-8'
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary-container dark:bg-dark-primary-container px-2.5 py-1.5 text-xs font-semibold text-primary dark:text-on-primary"
                    >
                      <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                      导出备份
                    </button>
                    <button
                      type="button"
                      onClick={onClearCustomQuestions}
                      className="inline-flex items-center gap-1 rounded-md border border-warning/40 bg-warning-container dark:bg-dark-warning-container px-2.5 py-1.5 text-xs font-semibold text-warning"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      清空全部
                    </button>
                  </div>
                )}
              </div>

              {customQuestions.length === 0 ? (
                <div className="rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/60 dark:bg-dark-surface-muted/40 p-8 text-center text-xs text-on-surface-variant dark:text-dark-on-surface-variant space-y-1.5">
                  <p className="font-serif text-sm font-bold text-on-surface dark:text-dark-on-surface">
                    尚未导入自定义题目
                  </p>
                  <p>
                    可切换到「批量文件 / JSON包导入」挂载外部题库包或 CSV，或用「单题可视化录入」随时补充。
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-rule-divider dark:divide-dark-rule-divider border-y border-rule-divider dark:border-dark-rule-divider">
                  {customQuestions.map((q) => (
                    <div
                      key={q.id}
                      className="flex items-start justify-between gap-3 py-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="rounded-sm border border-primary/35 bg-primary-container dark:bg-dark-primary-container px-1.5 py-0.5 font-medium text-primary dark:text-on-primary">
                            {SUBJECT_EDITIONS[q.subject].name} · {q.volumeLabel}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-sm border border-surface-border dark:border-dark-surface-border px-1.5 py-0.5 text-on-surface-variant dark:text-dark-on-surface-variant">
                            <Tag className="h-3 w-3 text-primary" strokeWidth={1.5} />
                            {getKnowledgeTagLabel(q.knowledgeTag)}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-on-surface dark:text-dark-on-surface">
                          {q.stem}
                        </p>
                        <p className="text-xs font-semibold text-success">
                          答案：{q.answer}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteCustomQuestion(q.id)}
                        aria-label="删除自定义题目"
                        className="shrink-0 rounded-md p-1.5 text-on-surface-variant dark:text-dark-on-surface-variant hover:text-warning dark:hover:text-dark-warning transition-colors"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default QuestionImportModal;
