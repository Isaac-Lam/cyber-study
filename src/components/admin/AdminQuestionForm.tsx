import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  Headphones,
  Image as ImageIcon,
  Mic,
  PencilLine,
  PlusCircle,
  Save,
  Upload,
  X,
} from 'lucide-react';
import { getStoredAuthToken } from '../../api/client';
import { SVG_PRESET_CATALOG } from '../../data/aiPromptTemplates';
import {
  buildFreePepReaderUrl,
  DIFFICULTIES,
  getGradeLabel,
  getSemesterLabel,
  getSubjectEditionForGrade,
  getSubjectsForGrade,
  getUnitById,
  getUnitsForSelection,
  getVolumeLabel,
  GRADES,
  SEMESTERS,
  SUBJECT_EDITIONS,
} from '../../data/curriculumData';
import { normalizeExplanation } from '../../data/questionBank';
import {
  getDefaultKnowledgeTagForSubject,
  getKnowledgeTagLabel,
  getKnowledgeTagsBySubject,
} from '../../data/taxonomy';
import { uploadOrFallbackMedia } from '../../utils/smartQuestionParser';
import { QuestionIllustration } from '../QuestionIllustration';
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
  readonly authToken?: string | null;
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
  authToken,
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

  // Multimedia fields
  const [imageUrl, setImageUrl] = useState('');
  const [imageCaption, setImageCaption] = useState('');
  const [svgPreset, setSvgPreset] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [listeningText, setListeningText] = useState('');
  const [speakingTarget, setSpeakingTarget] = useState('');
  const [speakingPhonetic, setSpeakingPhonetic] = useState('');
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [mediaNotice, setMediaNotice] = useState('');

  const [formError, setFormError] = useState('');

  useEffect(() => {
    setFormError('');
    setMediaNotice('');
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
      setImageUrl(editingQuestion.imageUrl ?? '');
      setImageCaption(editingQuestion.imageCaption ?? '');
      setSvgPreset(editingQuestion.svgPreset ?? '');
      setAudioUrl(editingQuestion.audioUrl ?? '');
      setListeningText(editingQuestion.listeningText ?? '');
      setSpeakingTarget(editingQuestion.speakingTarget ?? '');
      setSpeakingPhonetic(editingQuestion.speakingPhonetic ?? '');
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
    setImageUrl('');
    setImageCaption('');
    setSvgPreset('');
    setAudioUrl('');
    setListeningText('');
    setSpeakingTarget('');
    setSpeakingPhonetic('');
  }, [editingQuestion, defaultGrade]);

  const subjectsForGrade = useMemo(() => getSubjectsForGrade(grade), [grade]);
  const resolvedSubject: SubjectId = subjectsForGrade.includes(subject)
    ? subject
    : (subjectsForGrade[0] ?? 'chinese');

  const availableUnits = useMemo(
    () => getUnitsForSelection(grade, semester, resolvedSubject),
    [grade, semester, resolvedSubject]
  );
  const subjectTags = useMemo(
    () => getKnowledgeTagsBySubject(resolvedSubject),
    [resolvedSubject]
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
        editingQuestion.subject === resolvedSubject &&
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
    setImageUrl('');
    setImageCaption('');
    setSvgPreset('');
    setAudioUrl('');
    setListeningText('');
    setSpeakingTarget('');
    setSpeakingPhonetic('');
    setMediaNotice('');
    setFormError('');
  };

  const handleMediaUpload = async (kind: 'image' | 'audio', file: File) => {
    setIsUploadingMedia(true);
    setFormError('');
    setMediaNotice('');
    const token = authToken ?? getStoredAuthToken();
    const outcome = await uploadOrFallbackMedia(file, {
      kind,
      token,
      canUploadToServer: backendOnline && isAuthenticated && Boolean(token),
    });
    setIsUploadingMedia(false);

    if (!outcome.ok || !outcome.url) {
      setFormError(outcome.error ?? '媒体上传失败');
      return;
    }

    if (kind === 'image') {
      setImageUrl(outcome.url);
      setSvgPreset('');
      if (!imageCaption.trim()) {
        setImageCaption(file.name.replace(/\.[^.]+$/, ''));
      }
      setMediaNotice(
        outcome.isLocalFallback
          ? '已附加本地图片（离线模式）'
          : '图片已上传至服务器并关联到本题'
      );
    } else {
      setAudioUrl(outcome.url);
      setMediaNotice('音频已上传至服务器并关联到本题');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanedStem =
      stem.trim() ||
      (type === 'speaking' ? '请大声跟读下面的英语句子：' : '');
    const cleanedSpeaking = speakingTarget.trim();
    const cleanedAnswer =
      type === 'boolean'
        ? answer.trim() || '正确'
        : type === 'speaking'
          ? cleanedSpeaking || answer.trim()
          : answer.trim();

    if (!cleanedStem) {
      setFormError('请填写完整的题目题干');
      return;
    }
    if (type === 'listening' && !listeningText.trim() && !audioUrl.trim()) {
      setFormError('听力题请至少填写「听力原文」或上传 MP3/WAV 音频');
      return;
    }
    if (type === 'speaking' && !cleanedAnswer) {
      setFormError('跟读题请填写标准英文跟读句子');
      return;
    }
    if (!cleanedAnswer) {
      setFormError('请填写或点选该题目的正确答案');
      return;
    }

    const rawFilledOptions = [optA, optB, optC, optD]
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !EMPTY_OPTION_PLACEHOLDER_RE.test(s));

    const cleanedOptions =
      type === 'single'
        ? rawFilledOptions
        : type === 'boolean'
          ? ['正确', '错误']
          : type === 'listening' && rawFilledOptions.length >= 2
            ? rawFilledOptions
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

    if (type === 'listening' && cleanedOptions && cleanedOptions.length >= 2) {
      const normalizedAns = cleanedAnswer.toLowerCase();
      const matchesAnyOption = cleanedOptions.some(
        (opt) => opt.trim().toLowerCase() === normalizedAns
      );
      if (!matchesAnyOption) {
        setFormError(
          '听力选择题的正确答案需与选项文字一致，请点击选项旁的「设为答案」'
        );
        return;
      }
    }

    const parsedAccepted =
      (type === 'fill' || (type === 'listening' && !cleanedOptions)) &&
      acceptedAnswersText.trim()
        ? acceptedAnswersText
            .split(/[|｜;；]/)
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;

    const matchedUnit = getUnitById(resolvedUnitId);
    if (!editingQuestion && !matchedUnit) {
      setFormError('请选择有效的同步教材单元');
      return;
    }

    const finalTag =
      resolvedKnowledgeTag ||
      getDefaultKnowledgeTagForSubject(matchedUnit?.subject ?? resolvedSubject);
    const fallbackPdfPath =
      matchedUnit?.textbookPdfPath ??
      editingQuestion?.textbookPdfPath ??
      `${SUBJECT_EDITIONS[resolvedSubject].freePepDir}/义务教育教科书·${SUBJECT_EDITIONS[resolvedSubject].name}${getGradeLabel(grade)}${getSemesterLabel(semester)}.pdf`;

    const mediaPayload = {
      imageUrl: imageUrl.trim() || undefined,
      imageCaption: imageCaption.trim() || undefined,
      svgPreset: svgPreset.trim() || undefined,
      audioUrl: audioUrl.trim() || undefined,
      listeningText: listeningText.trim() || undefined,
      speakingTarget:
        type === 'speaking' ? cleanedSpeaking || cleanedAnswer : undefined,
      speakingPhonetic:
        type === 'speaking' ? speakingPhonetic.trim() || undefined : undefined,
    };

    const builtItem: QuestionItem = {
      ...(editingQuestion ?? {}),
      id:
        editingQuestion?.id ??
        `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      grade: matchedUnit?.grade ?? grade,
      semester: matchedUnit?.semester ?? semester,
      subject: matchedUnit?.subject ?? resolvedSubject,
      unitId: matchedUnit?.id ?? resolvedUnitId,
      unitTitle: matchedUnit?.title ?? editingQuestion?.unitTitle ?? '自定义单元',
      editionName:
        matchedUnit?.editionName ??
        getSubjectEditionForGrade(resolvedSubject, grade),
      volumeLabel: matchedUnit?.volumeLabel ?? getVolumeLabel(grade, semester),
      pageRange: matchedUnit?.pageRange ?? editingQuestion?.pageRange ?? '自定义',
      textbookPdfPath: fallbackPdfPath,
      freePepBookId: matchedUnit?.freePepBookId ?? editingQuestion?.freePepBookId,
      freePepBookTitle:
        matchedUnit?.freePepBookTitle ?? editingQuestion?.freePepBookTitle,
      freePepReaderUrl:
        matchedUnit?.freePepReaderUrl ??
        editingQuestion?.freePepReaderUrl ??
        buildFreePepReaderUrl(
          matchedUnit?.freePepBookId ?? editingQuestion?.freePepBookId
        ),
      freePepPdfUrl: matchedUnit?.freePepPdfUrl ?? editingQuestion?.freePepPdfUrl,
      difficulty,
      type,
      stem: cleanedStem,
      options: cleanedOptions,
      answer: cleanedAnswer,
      acceptedAnswers:
        parsedAccepted && parsedAccepted.length > 0 ? parsedAccepted : undefined,
      knowledgeTag: finalTag,
      explanation: normalizeExplanation(
        {
          keyPointHint,
          stepByStep,
          dailyExample,
        },
        finalTag
      ),
      isCustom: true,
      isPublic,
      ...mediaPayload,
    };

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
              {editingQuestion ? '编辑云端自定义题目' : '单题可视化录入（支持看图 / 听力 / 跟读）'}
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
            value={resolvedSubject}
            onChange={(e) => setSubject(e.target.value as SubjectId)}
            className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
          >
            {subjectsForGrade.map((sub) => (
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
              if (nextType === 'listening' || nextType === 'speaking') {
                setSubject('english');
              }
            }}
            className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
          >
            <option value="single">单选题</option>
            <option value="boolean">判断题</option>
            <option value="fill">填空题</option>
            <option value="listening">英语听力题</option>
            <option value="speaking">英语跟读题</option>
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
          required={type !== 'speaking'}
          value={stem}
          onChange={(e) => {
            setStem(e.target.value);
            setFormError('');
          }}
          placeholder={
            type === 'speaking'
              ? '例如：请大声跟读下面的英语礼貌用语（留空自动填默认引导）...'
              : '请输入清晰完整的题目题干（如填空题可用 ____ 表示作答横线）...'
          }
          className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted p-3 text-sm font-medium leading-relaxed text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
        />
      </label>

      {/* Listening Specific Fields */}
      {type === 'listening' && (
        <div className="space-y-3 rounded-md border border-primary/40 bg-primary-container/20 dark:bg-dark-primary-container/25 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-serif text-sm font-bold text-primary dark:text-dark-success">
              <Headphones className="h-4 w-4" strokeWidth={1.5} />
              英语听力音频与原文配置
            </span>
            <label className="cursor-pointer stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold">
              <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{isUploadingMedia ? '上传中...' : '上传 MP3 / WAV 音频 (≤10MB)'}</span>
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleMediaUpload('audio', f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="font-semibold text-on-surface dark:text-dark-on-surface">
              听力原文 (listeningText，未上传音频时自动用英语语音朗读)
            </span>
            <textarea
              rows={2}
              value={listeningText}
              onChange={(e) => {
                setListeningText(e.target.value);
                setFormError('');
              }}
              placeholder="例如：Hi, I am Amy. This Sunday is sunny. I am going to visit the zoo with my parents."
              className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface p-2.5 text-xs text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold text-on-surface dark:text-dark-on-surface">
              音频 URL（上传后自动填入 /api/media/... 或填写外部 MP3 链接，可选）
            </span>
            <input
              type="text"
              value={audioUrl}
              onChange={(e) => setAudioUrl(e.target.value)}
              placeholder="/api/media/example.mp3"
              className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-3 py-2 text-xs text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
            />
          </label>
        </div>
      )}

      {/* Speaking Specific Fields */}
      {type === 'speaking' && (
        <div className="space-y-3 rounded-md border border-primary/40 bg-primary-container/20 dark:bg-dark-primary-container/25 p-4">
          <span className="inline-flex items-center gap-1.5 font-serif text-sm font-bold text-primary dark:text-dark-success">
            <Mic className="h-4 w-4" strokeWidth={1.5} />
            英语跟读标准句配置
          </span>
          <label className="block space-y-1">
            <span className="font-semibold text-on-surface dark:text-dark-on-surface">
              跟读标准英文句 (speakingTarget)
            </span>
            <input
              type="text"
              required
              value={speakingTarget}
              onChange={(e) => {
                setSpeakingTarget(e.target.value);
                setAnswer(e.target.value);
                setFormError('');
              }}
              placeholder="例如：Good morning! How are you today?"
              className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-3 py-2 text-sm font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold text-on-surface dark:text-dark-on-surface">
              音标或连读提示 (speakingPhonetic，可选)
            </span>
            <input
              type="text"
              value={speakingPhonetic}
              onChange={(e) => setSpeakingPhonetic(e.target.value)}
              placeholder="例如：/ɡʊd ˈmɔːnɪŋ/ /haʊ ɑː juː təˈdeɪ/"
              className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-3 py-2 text-xs text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
            />
          </label>
        </div>
      )}

      {/* Illustration / Image Panel (All Types) */}
      <div className="space-y-3 rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/70 dark:bg-dark-surface-muted/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-serif text-sm font-bold text-on-surface dark:text-dark-on-surface">
            <ImageIcon className="h-4 w-4 text-primary dark:text-dark-success" strokeWidth={1.5} />
            题目配图 / 内置学科示意图（可选）
          </span>
          <label className="cursor-pointer stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold">
            <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>{isUploadingMedia ? '上传中...' : '上传本地图片 (≤5MB)'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleMediaUpload('image', f);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <label className="space-y-1">
            <span className="font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
              内置 SVG 示意图 (21 款)
            </span>
            <select
              value={svgPreset}
              onChange={(e) => {
                setSvgPreset(e.target.value);
                if (e.target.value) setImageUrl('');
              }}
              className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-2 text-xs font-semibold text-on-surface dark:text-dark-on-surface"
            >
              <option value="">不使用内置图</option>
              {SVG_PRESET_CATALOG.map((p) => (
                <option key={p.id} value={p.id}>
                  [{SUBJECT_EDITIONS[p.subject].name}] {p.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
              图片链接 (上传自动填入)
            </span>
            <input
              type="text"
              value={imageUrl}
              onChange={(e) => {
                setImageUrl(e.target.value);
                if (e.target.value.trim()) setSvgPreset('');
              }}
              placeholder="/api/media/... 或 https://..."
              className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-2 text-xs text-on-surface dark:text-dark-on-surface"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
              配图说明文字 (imageCaption)
            </span>
            <input
              type="text"
              value={imageCaption}
              onChange={(e) => setImageCaption(e.target.value)}
              placeholder="例如：长 8 cm、宽 5 cm 的长方形"
              className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-2 text-xs text-on-surface dark:text-dark-on-surface"
            />
          </label>
        </div>

        {mediaNotice && (
          <p className="text-[11px] font-semibold text-success dark:text-dark-success">
            {mediaNotice}
          </p>
        )}

        {(imageUrl.trim() || svgPreset.trim()) && (
          <div className="flex items-start gap-3 pt-1">
            <div className="max-w-xs">
              <QuestionIllustration
                imageUrl={imageUrl.trim() || undefined}
                svgPreset={svgPreset.trim() || undefined}
                imageCaption={imageCaption.trim() || undefined}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setImageUrl('');
                setSvgPreset('');
                setImageCaption('');
                setMediaNotice('');
              }}
              className="rounded-md border border-warning/40 px-2.5 py-1 text-[11px] font-semibold text-warning hover:bg-warning-container"
            >
              移除配图
            </button>
          </div>
        )}
      </div>

      {/* Single Choice / Listening Choice Options */}
      {(type === 'single' || type === 'listening') && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-on-surface dark:text-dark-on-surface">
              {type === 'listening'
                ? '选项 A–D（可选：填写 ≥2 项按听力单选作答，留空按听力填空作答）'
                : '选项 A–D（至少填写 2 个有效选项，可点击「设为答案」自动填入正确答案）'}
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
      {type !== 'speaking' && (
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
                  type === 'single' || type === 'listening'
                    ? '例如：A. Visit the zoo（或直接点击上方「设为答案」）'
                    : '例如：3050'
                }
                className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-sm font-semibold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
              />
            )}
          </div>

          {(type === 'fill' || type === 'listening') && (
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
      )}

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
            placeholder="3. 生活小例子：结合日常生活场景举一个趣味小例子..."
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
          disabled={isSubmitting || isUploadingMedia}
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
