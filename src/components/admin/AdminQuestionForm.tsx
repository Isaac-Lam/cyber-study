import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  PencilLine,
  PlusCircle,
  Save,
  X,
} from 'lucide-react';
import {
  buildChinaTextbookUrl,
  DIFFICULTIES,
  getGradeLabel,
  getSemesterLabel,
  getSubjectEditionForGrade,
  getUnitById,
  getUnitsForSelection,
  getVolumeLabel,
  GRADES,
  SEMESTERS,
  SUBJECT_EDITIONS,
} from '../../data/curriculumData';
import {
  createCustomQuestionItem,
  normalizeExplanation,
} from '../../data/questionBank';
import {
  getKnowledgeTagLabel,
  getKnowledgeTagsBySubject,
} from '../../data/taxonomy';
import type {
  DifficultyLevel,
  GradeNumber,
  QuestionItem,
  QuestionType,
  Semester,
  SubjectId,
} from '../../types/study';

export interface AdminQuestionFormProps {
  readonly editingQuestion: QuestionItem | null;
  readonly defaultGrade: GradeNumber;
  readonly backendOnline: boolean;
  readonly isAuthenticated: boolean;
  readonly isSubmitting: boolean;
  readonly onSubmitQuestion: (
    item: QuestionItem,
    isPublic: boolean,
    isEditing: boolean
  ) => Promise<boolean>;
  readonly onCancelEdit: () => void;
  readonly className?: string;
}

const DEFAULT_OPT_PREFIXES = ['A. ', 'B. ', 'C. ', 'D. '] as const;
const EMPTY_OPTION_PLACEHOLDER_RE = /^[A-D][.、]?\s*$/;

export const AdminQuestionForm: React.FC<AdminQuestionFormProps> = ({
  editingQuestion,
  defaultGrade,
  backendOnline,
  isAuthenticated,
  isSubmitting,
  onSubmitQuestion,
  onCancelEdit,
  className = '',
}) => {
  const [grade, setGrade] = useState<GradeNumber>(defaultGrade);
  const [semester, setSemester] = useState<Semester>('upper');
  const [subject, setSubject] = useState<SubjectId>('math');
  const [unitId, setUnitId] = useState<string>('');
  const [knowledgeTag, setKnowledgeTag] = useState<string>('');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('standard');
  const [type, setType] = useState<QuestionType>('single');
  const [stem, setStem] = useState('');
  const [optA, setOptA] = useState<string>(DEFAULT_OPT_PREFIXES[0]);
  const [optB, setOptB] = useState<string>(DEFAULT_OPT_PREFIXES[1]);
  const [optC, setOptC] = useState<string>(DEFAULT_OPT_PREFIXES[2]);
  const [optD, setOptD] = useState<string>(DEFAULT_OPT_PREFIXES[3]);
  const [answer, setAnswer] = useState('');
  const [acceptedAnswersText, setAcceptedAnswersText] = useState('');
  const [isPublic, setIsPublic] = useState<boolean>(true);
  const [keyPointHint, setKeyPointHint] = useState('');
  const [stepByStep, setStepByStep] = useState('');
  const [dailyExample, setDailyExample] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setFormError('');
    if (editingQuestion) {
      setGrade(editingQuestion.grade);
      setSemester(editingQuestion.semester);
      setSubject(editingQuestion.subject);
      setUnitId(editingQuestion.unitId);
      setKnowledgeTag(editingQuestion.knowledgeTag);
      setDifficulty(editingQuestion.difficulty);
      setType(editingQuestion.type);
      setStem(editingQuestion.stem);
      const opts = editingQuestion.options ?? [];
      setOptA(opts[0] ?? DEFAULT_OPT_PREFIXES[0]);
      setOptB(opts[1] ?? DEFAULT_OPT_PREFIXES[1]);
      setOptC(opts[2] ?? DEFAULT_OPT_PREFIXES[2]);
      setOptD(opts[3] ?? DEFAULT_OPT_PREFIXES[3]);
      setAnswer(editingQuestion.answer);
      setAcceptedAnswersText(
        editingQuestion.acceptedAnswers?.join(' | ') ?? ''
      );
      setIsPublic(editingQuestion.isPublic ?? true);
      setKeyPointHint(editingQuestion.explanation.keyPointHint);
      setStepByStep(editingQuestion.explanation.stepByStep);
      setDailyExample(editingQuestion.explanation.dailyExample);
      return;
    }

    setGrade(defaultGrade);
    setSemester('upper');
    setSubject('math');
    setUnitId('');
    setKnowledgeTag('');
    setDifficulty('standard');
    setType('single');
    setStem('');
    setOptA(DEFAULT_OPT_PREFIXES[0]);
    setOptB(DEFAULT_OPT_PREFIXES[1]);
    setOptC(DEFAULT_OPT_PREFIXES[2]);
    setOptD(DEFAULT_OPT_PREFIXES[3]);
    setAnswer('');
    setAcceptedAnswersText('');
    setIsPublic(true);
    setKeyPointHint('');
    setStepByStep('');
    setDailyExample('');
  }, [editingQuestion, defaultGrade]);

  const availableUnits = useMemo(
    () => getUnitsForSelection(grade, semester, subject),
    [grade, semester, subject]
  );
  const subjectTags = useMemo(
    () => getKnowledgeTagsBySubject(subject),
    [subject]
  );

  const resolvedUnitId = availableUnits.some((u) => u.id === unitId)
    ? unitId
    : (availableUnits[0]?.id ?? '');

  const hasMatchingSubjectTag = subjectTags.some(
    (t) => t.code === knowledgeTag
  );
  const resolvedKnowledgeTag = hasMatchingSubjectTag
    ? knowledgeTag
    : editingQuestion &&
        editingQuestion.subject === subject &&
        knowledgeTag.trim().length > 0
      ? knowledgeTag
      : (subjectTags[0]?.code ?? '');

  const resetForNextCreate = () => {
    setStem('');
    setOptA(DEFAULT_OPT_PREFIXES[0]);
    setOptB(DEFAULT_OPT_PREFIXES[1]);
    setOptC(DEFAULT_OPT_PREFIXES[2]);
    setOptD(DEFAULT_OPT_PREFIXES[3]);
    setAnswer(type === 'boolean' ? '正确' : '');
    setAcceptedAnswersText('');
    setKeyPointHint('');
    setStepByStep('');
    setDailyExample('');
    setFormError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanedStem = stem.trim();
    const cleanedAnswer =
      type === 'boolean' ? answer.trim() || '正确' : answer.trim();

    if (!cleanedStem) {
      setFormError('请填写完整的题目题干');
      return;
    }
    if (!cleanedAnswer) {
      setFormError('请填写或点选该题目的正确答案');
      return;
    }

    const cleanedOptions =
      type === 'single'
        ? [optA, optB, optC, optD]
            .map((s) => s.trim())
            .filter((s) => s.length > 0 && !EMPTY_OPTION_PLACEHOLDER_RE.test(s))
        : type === 'boolean'
          ? ['正确', '错误']
          : undefined;

    if (type === 'single') {
      if (!cleanedOptions || cleanedOptions.length < 2) {
        setFormError('单选题至少需要填写 2 个有效选项');
        return;
      }
      const normalizedAns = cleanedAnswer.toLowerCase();
      const matchesAnyOption = cleanedOptions.some(
        (opt) => opt.trim().toLowerCase() === normalizedAns
      );
      if (!matchesAnyOption) {
        setFormError(
          '单选题的正确答案需与上方选项文字完全一致，可直接点击选项旁的「设为答案」'
        );
        return;
      }
    }

    const parsedAccepted =
      type === 'fill' && acceptedAnswersText.trim()
        ? acceptedAnswersText
            .split(/[|｜;；]/)
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;

    let builtItem: QuestionItem | null = null;

    if (editingQuestion) {
      const matchedUnit = getUnitById(resolvedUnitId);
      const fallbackPdfPath =
        matchedUnit?.textbookPdfPath ??
        editingQuestion.textbookPdfPath ??
        `${SUBJECT_EDITIONS[subject].chinaTextbookDir}/义务教育教科书·${SUBJECT_EDITIONS[subject].name}${getGradeLabel(grade)}${getSemesterLabel(semester)}.pdf`;

      builtItem = {
        ...editingQuestion,
        grade: matchedUnit?.grade ?? grade,
        semester: matchedUnit?.semester ?? semester,
        subject: matchedUnit?.subject ?? subject,
        unitId: matchedUnit?.id ?? resolvedUnitId,
        unitTitle: matchedUnit?.title ?? editingQuestion.unitTitle,
        editionName:
          matchedUnit?.editionName ??
          getSubjectEditionForGrade(subject, grade),
        volumeLabel:
          matchedUnit?.volumeLabel ?? getVolumeLabel(grade, semester),
        pageRange: matchedUnit?.pageRange ?? editingQuestion.pageRange,
        textbookPdfPath: fallbackPdfPath,
        chinaTextbookPath: matchedUnit?.chinaTextbookPath ?? fallbackPdfPath,
        chinaTextbookUrl:
          matchedUnit?.chinaTextbookUrl ?? buildChinaTextbookUrl(fallbackPdfPath),
        difficulty,
        type,
        stem: cleanedStem,
        options: cleanedOptions,
        answer: cleanedAnswer,
        ...(parsedAccepted && parsedAccepted.length > 0
          ? { acceptedAnswers: parsedAccepted }
          : { acceptedAnswers: undefined }),
        knowledgeTag: resolvedKnowledgeTag,
        explanation: normalizeExplanation(
          {
            keyPointHint,
            stepByStep,
            dailyExample,
          },
          resolvedKnowledgeTag
        ),
        isCustom: true,
        isPublic,
      };
    } else {
      const created = createCustomQuestionItem({
        unitId: resolvedUnitId,
        difficulty,
        type,
        stem: cleanedStem,
        options: cleanedOptions,
        answer: cleanedAnswer,
        knowledgeTag: resolvedKnowledgeTag,
        explanation: {
          keyPointHint,
          stepByStep,
          dailyExample,
        },
      });
      if (created) {
        builtItem = {
          ...created,
          ...(parsedAccepted && parsedAccepted.length > 0
            ? { acceptedAnswers: parsedAccepted }
            : {}),
          isPublic,
        };
      }
    }

    if (!builtItem) {
      setFormError('题目参数校验未通过，请确认单元与选项完整');
      return;
    }

    const ok = await onSubmitQuestion(
      builtItem,
      isPublic,
      Boolean(editingQuestion)
    );
    if (ok && !editingQuestion) {
      resetForNextCreate();
    }
  };

  const singleOptionSlots = [
    { label: 'A', value: optA, setter: setOptA, placeholder: 'A. 选项一' },
    { label: 'B', value: optB, setter: setOptB, placeholder: 'B. 选项二' },
    {
      label: 'C',
      value: optC,
      setter: setOptC,
      placeholder: 'C. 选项三（可选）',
    },
    {
      label: 'D',
      value: optD,
      setter: setOptD,
      placeholder: 'D. 选项四（可选）',
    },
  ] as const;

  return (
    <form
      onSubmit={handleSubmit}
      className={`stationery-sheet p-5 md:p-6 space-y-5 text-xs ${className}`}
    >
      {/* Form Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule-divider dark:border-dark-rule-divider pb-3.5">
        <div className="flex items-center gap-2.5">
          {editingQuestion ? (
            <PencilLine
              className="h-4 w-4 text-warning dark:text-dark-warning"
              strokeWidth={1.5}
            />
          ) : (
            <PlusCircle
              className="h-4 w-4 text-primary dark:text-dark-success"
              strokeWidth={1.5}
            />
          )}
          <div>
            <h2 className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
              {editingQuestion ? '编辑云端自定义题目' : '单题可视化录入'}
            </h2>
            <p className="text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
              {editingQuestion
                ? `正在修改 ID: ${editingQuestion.id}`
                : backendOnline && isAuthenticated
                  ? '提交后将实时保存至 SQLite 数据库，学生可在「自定义刷题」中练习'
                  : '当前处于离线模式，录入题目将保存在本地浏览器自定义题库中'}
            </p>
          </div>
        </div>

        {editingQuestion && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="stationery-btn-outline inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>取消编辑</span>
          </button>
        )}
      </div>

      {/* Grade / Semester / Subject */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="space-y-1.5">
          <span className="block font-semibold text-on-surface dark:text-dark-on-surface">
            年级
          </span>
          <select
            value={grade}
            onChange={(e) => setGrade(Number(e.target.value) as GradeNumber)}
            className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
          >
            {GRADES.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="block font-semibold text-on-surface dark:text-dark-on-surface">
            学期
          </span>
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value as Semester)}
            className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
          >
            {SEMESTERS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}（{s.seasonHint}）
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="block font-semibold text-on-surface dark:text-dark-on-surface">
            学科
          </span>
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value as SubjectId)}
            className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
          >
            {(['chinese', 'math', 'english'] as const).map((sub) => (
              <option key={sub} value={sub}>
                {SUBJECT_EDITIONS[sub].name}（{SUBJECT_EDITIONS[sub].editionBadge}）
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Textbook Unit & K12 Knowledge Tag */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <label className="space-y-1.5">
          <span className="block font-semibold text-on-surface dark:text-dark-on-surface">
            同步教材单元
          </span>
          <select
            value={resolvedUnitId}
            onChange={(e) => setUnitId(e.target.value)}
            className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
          >
            {availableUnits.map((u) => (
              <option key={u.id} value={u.id}>
                {u.title}（{u.pageRange}）
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="block font-semibold text-on-surface dark:text-dark-on-surface">
            K12 知识点标签 (knowledgeTag)
          </span>
          <select
            value={resolvedKnowledgeTag}
            onChange={(e) => setKnowledgeTag(e.target.value)}
            className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
          >
            {!hasMatchingSubjectTag && resolvedKnowledgeTag && (
              <option value={resolvedKnowledgeTag}>
                {getKnowledgeTagLabel(resolvedKnowledgeTag)}
              </option>
            )}
            {subjectTags.map((t) => (
              <option key={t.code} value={t.code}>
                {t.label}（{t.domain}）
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Difficulty / Question Type / Visibility */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <label className="space-y-1.5">
          <span className="block font-semibold text-on-surface dark:text-dark-on-surface">
            难度层级
          </span>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
            className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
          >
            {DIFFICULTIES.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}（{d.badge}）
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="block font-semibold text-on-surface dark:text-dark-on-surface">
            题型
          </span>
          <select
            value={type}
            onChange={(e) => {
              const nextType = e.target.value as QuestionType;
              setType(nextType);
              if (nextType === 'boolean') {
                setAnswer('正确');
              } else if (answer === '正确' || answer === '错误') {
                setAnswer('');
              }
            }}
            className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
          >
            <option value="single">单选题</option>
            <option value="boolean">判断题</option>
            <option value="fill">填空题</option>
          </select>
        </label>

        <div className="space-y-1.5">
          <span className="block font-semibold text-on-surface dark:text-dark-on-surface">
            题库可见范围
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setIsPublic(true)}
              className={`inline-flex items-center justify-center gap-1 rounded-md border py-2 px-2 text-xs font-semibold transition-colors ${
                isPublic
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>全站学生可见</span>
            </button>
            <button
              type="button"
              onClick={() => setIsPublic(false)}
              className={`inline-flex items-center justify-center gap-1 rounded-md border py-2 px-2 text-xs font-semibold transition-colors ${
                !isPublic
                  ? 'border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft text-primary dark:text-highlighter'
                  : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>仅自己可见</span>
            </button>
          </div>
        </div>
      </div>

      {/* Question Stem */}
      <label className="block space-y-1.5">
        <span className="block font-semibold text-on-surface dark:text-dark-on-surface">
          题干内容
        </span>
        <textarea
          rows={3}
          required
          value={stem}
          onChange={(e) => {
            setStem(e.target.value);
            setFormError('');
          }}
          placeholder="请输入清晰完整的题目题干（如填空题可用 ____ 表示作答横线）..."
          className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted p-3 text-sm font-medium leading-relaxed text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
        />
      </label>

      {/* Single Choice Options */}
      {type === 'single' && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-on-surface dark:text-dark-on-surface">
              选项 A–D（至少填写 2 个有效选项，可点击「设为答案」自动填入正确答案）
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {singleOptionSlots.map((slot) => {
              const cleanedVal = slot.value.trim();
              const isValidOption =
                cleanedVal.length > 0 &&
                !EMPTY_OPTION_PLACEHOLDER_RE.test(cleanedVal);
              const isSelectedAnswer =
                isValidOption &&
                answer.trim().toLowerCase() === cleanedVal.toLowerCase();

              return (
                <div key={slot.label} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={slot.value}
                    onChange={(e) => {
                      const prevVal = slot.value.trim();
                      const nextVal = e.target.value;
                      slot.setter(nextVal);
                      if (
                        prevVal &&
                        answer.trim().toLowerCase() === prevVal.toLowerCase()
                      ) {
                        setAnswer(nextVal.trim());
                      }
                      setFormError('');
                    }}
                    placeholder={slot.placeholder}
                    className="flex-1 rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-sm text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!isValidOption}
                    onClick={() => {
                      setAnswer(cleanedVal);
                      setFormError('');
                    }}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-md border px-2.5 py-2 text-[11px] font-semibold transition-colors ${
                      isSelectedAnswer
                        ? 'border-success bg-success-container dark:bg-dark-success-container text-success dark:text-dark-success'
                        : isValidOption
                          ? 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface-variant dark:text-dark-on-surface-variant hover:border-primary'
                          : 'border-surface-border dark:border-dark-surface-border bg-surface-muted dark:bg-dark-surface-muted text-on-surface-variant/50 dark:text-dark-on-surface-variant/50 cursor-not-allowed'
                    }`}
                  >
                    {isSelectedAnswer && (
                      <Check className="h-3 w-3" strokeWidth={1.5} />
                    )}
                    <span>{isSelectedAnswer ? '已选答案' : '设为答案'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Correct Answer */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label
            htmlFor="admin-question-answer"
            className="block font-semibold text-on-surface dark:text-dark-on-surface"
          >
            {type === 'single'
              ? '正确答案（需与选项文字完全一致）'
              : type === 'boolean'
                ? '正确答案（判断结果）'
                : '标准参考答案'}
          </label>
          {type === 'boolean' ? (
            <div className="grid grid-cols-2 gap-2">
              {(['正确', '错误'] as const).map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAnswer(val)}
                  className={`rounded-md border py-2 text-sm font-bold transition-colors ${
                    (answer || '正确') === val
                      ? 'border-success bg-success-container dark:bg-dark-success-container text-success dark:text-dark-success'
                      : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
          ) : (
            <input
              id="admin-question-answer"
              type="text"
              required
              value={answer}
              onChange={(e) => {
                setAnswer(e.target.value);
                setFormError('');
              }}
              placeholder={
                type === 'single'
                  ? '例如：A. 8:42（或直接点击上方「设为答案」）'
                  : '例如：3050'
              }
              className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-sm font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
            />
          )}
        </div>

        {type === 'fill' && (
          <label className="space-y-1.5">
            <span className="block font-semibold text-on-surface dark:text-dark-on-surface">
              等价可接受答案（可选，多个请用 | 分隔）
            </span>
            <input
              type="text"
              value={acceptedAnswersText}
              onChange={(e) => setAcceptedAnswersText(e.target.value)}
              placeholder="例如：3050千克 | 3050 kg"
              className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-sm text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
            />
          </label>
        )}
      </div>

      {/* Three-Step Kid-Friendly Explanation */}
      <div className="space-y-2.5 rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/70 dark:bg-dark-surface-muted/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-serif text-sm font-bold text-primary dark:text-dark-success">
            三段式通俗解析（留空时自动按知识点生成默认引导）
          </span>
        </div>
        <div className="space-y-2">
          <input
            type="text"
            value={keyPointHint}
            onChange={(e) => setKeyPointHint(e.target.value)}
            placeholder="1. 考点提示：这道题主要考查什么知识点？需要注意什么易错陷阱？"
            className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-3 py-2 text-xs text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
          />
          <textarea
            rows={2}
            value={stepByStep}
            onChange={(e) => setStepByStep(e.target.value)}
            placeholder="2. 一步步讲明白：用小学生听得懂的语言逐步推导得出结论..."
            className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface p-2.5 text-xs text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
          />
          <input
            type="text"
            value={dailyExample}
            onChange={(e) => setDailyExample(e.target.value)}
            placeholder="3. 生活小例子：结合广州日常生活举一个趣味小例子..."
            className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-3 py-2 text-xs text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      {formError && (
        <div className="rounded-md border border-warning/45 bg-warning-container dark:bg-dark-warning-container px-3.5 py-2.5 text-xs font-semibold text-warning dark:text-dark-warning">
          {formError}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
        {editingQuestion && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="stationery-btn-outline px-4 py-2.5 text-xs font-semibold"
          >
            放弃修改
          </button>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="stationery-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold disabled:opacity-60"
        >
          <Save className="h-4 w-4" strokeWidth={1.5} />
          <span>
            {isSubmitting
              ? '正在保存...'
              : editingQuestion
                ? '保存题目修改'
                : backendOnline && isAuthenticated
                  ? '录入并同步到云端题库'
                  : '保存到本地题库'}
          </span>
        </button>
      </div>
    </form>
  );
};

export default AdminQuestionForm;
