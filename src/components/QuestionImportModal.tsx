import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileSpreadsheet,
  FileUp,
  Headphones,
  Image as ImageIcon,
  ListChecks,
  Mic,
  PlusCircle,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import {
  AI_TOOL_BADGES,
  buildAiPromptTemplate,
  PROMPT_KIND_META,
  SVG_PRESET_CATALOG,
  type PromptOutputFormat,
  type PromptQuestionKind,
} from '../data/aiPromptTemplates';
import {
  buildFreePepReaderUrl,
  DIFFICULTIES,
  getSubjectsForGrade,
  getUnitById,
  getUnitsForSelection,
  GRADES,
  SEMESTERS,
  SUBJECT_EDITIONS,
} from '../data/curriculumData';
import { normalizeExplanation } from '../data/questionBank';
import {
  getDefaultKnowledgeTagForSubject,
  getKnowledgeTagLabel,
  getKnowledgeTagsBySubject,
} from '../data/taxonomy';
import {
  SAMPLE_CSV_TEMPLATE,
  SAMPLE_JSON_TEMPLATE,
  triggerFileDownload,
} from '../utils/questionImportParser';
import {
  parseSmartQuestions,
  SAMPLE_SMART_MARKDOWN,
  uploadOrFallbackMedia,
  type DetectedImportFormat,
} from '../utils/smartQuestionParser';
import { QuestionIllustration } from './QuestionIllustration';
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

const TYPE_LABELS: Readonly<Record<QuestionType, string>> = {
  single: '单选',
  boolean: '判断',
  fill: '填空',
  listening: '听力题',
  speaking: '跟读题',
};

const FORMAT_LABELS: Readonly<Record<DetectedImportFormat, string>> = {
  empty: '待输入',
  markdown: '自然文本 / Markdown 题单',
  json: '容错 JSON 题目列表',
  'json-pack': '模块化 JSON 题库包',
  csv: 'CSV 表格',
};

const EMPTY_OPTION_RE = /^[A-D][.、]?\s*$/;

export const QuestionImportModal: React.FC<QuestionImportModalProps> = ({
  isOpen,
  defaultGrade,
  customQuestions,
  onImportQuestions,
  onDeleteCustomQuestion,
  onClearCustomQuestions,
  onClose,
}) => {
  const { authToken, backendOnline, currentAccount, showToast } = useStudy();
  const canUploadToServer =
    backendOnline &&
    Boolean(authToken) &&
    Boolean(currentAccount.isAuthenticated) &&
    (currentAccount.role === 'parent' || currentAccount.role === 'admin');

  const [activeTab, setActiveTab] = useState<'batch' | 'manual' | 'manage'>('batch');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // --- AI Prompt Template State ---
  const [promptGrade, setPromptGrade] = useState<GradeNumber>(defaultGrade);
  const promptSubjectsForGrade = useMemo(
    () => getSubjectsForGrade(promptGrade),
    [promptGrade]
  );
  const [promptSubject, setPromptSubject] = useState<SubjectId>(
    getSubjectsForGrade(defaultGrade).includes('english') ? 'english' : 'math'
  );
  const resolvedPromptSubject: SubjectId = promptSubjectsForGrade.includes(
    promptSubject
  )
    ? promptSubject
    : (promptSubjectsForGrade[0] ?? 'chinese');
  const [promptCount, setPromptCount] = useState<number>(5);
  const [promptFormat, setPromptFormat] = useState<PromptOutputFormat>('markdown');
  const [promptTypes, setPromptTypes] = useState<readonly PromptQuestionKind[]>([
    'single',
    'listening',
    'speaking',
    'image',
  ]);
  const [promptTopicHint, setPromptTopicHint] = useState('');
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // --- Smart Paste & Preview State ---
  const [rawText, setRawText] = useState('');
  const [batchGrade, setBatchGrade] = useState<GradeNumber>(defaultGrade);
  const batchSubjectsForGrade = useMemo(
    () => getSubjectsForGrade(batchGrade),
    [batchGrade]
  );
  const [batchSemester, setBatchSemester] = useState<Semester>('upper');
  const [batchSubject, setBatchSubject] = useState<SubjectId>('math');
  const resolvedBatchSubject: SubjectId = batchSubjectsForGrade.includes(
    batchSubject
  )
    ? batchSubject
    : (batchSubjectsForGrade[0] ?? 'chinese');
  const [draftItems, setDraftItems] = useState<QuestionItem[]>([]);
  const [uploadingItemId, setUploadingItemId] = useState<string | null>(null);
  const [mediaNotice, setMediaNotice] = useState<string>('');

  // --- Manual Entry State ---
  const [mGrade, setMGrade] = useState<GradeNumber>(defaultGrade);
  const manualSubjectsForGrade = useMemo(
    () => getSubjectsForGrade(mGrade),
    [mGrade]
  );
  const [mSemester, setMSemester] = useState<Semester>('upper');
  const [mSubject, setMSubject] = useState<SubjectId>('math');
  const resolvedMSubject: SubjectId = manualSubjectsForGrade.includes(mSubject)
    ? mSubject
    : (manualSubjectsForGrade[0] ?? 'chinese');
  const manualUnits = useMemo(
    () => getUnitsForSelection(mGrade, mSemester, resolvedMSubject),
    [mGrade, mSemester, resolvedMSubject]
  );
  const subjectTags = useMemo(
    () => getKnowledgeTagsBySubject(resolvedMSubject),
    [resolvedMSubject]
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
  const [mSvgPreset, setMSvgPreset] = useState('');
  const [mImageUrl, setMImageUrl] = useState('');
  const [mImageCaption, setMImageCaption] = useState('');
  const [mAudioUrl, setMAudioUrl] = useState('');
  const [mListeningText, setMListeningText] = useState('');
  const [mSpeakingTarget, setMSpeakingTarget] = useState('');
  const [mSpeakingPhonetic, setMSpeakingPhonetic] = useState('');
  const [mUploadingMedia, setMUploadingMedia] = useState(false);
  const [manualError, setManualError] = useState('');

  const generatedPrompt = useMemo(
    () =>
      buildAiPromptTemplate({
        subject: resolvedPromptSubject,
        grade: promptGrade,
        semester: batchSemester,
        types: promptTypes,
        count: promptCount,
        outputFormat: promptFormat,
        topicHint: promptTopicHint,
      }),
    [
      resolvedPromptSubject,
      promptGrade,
      batchSemester,
      promptTypes,
      promptCount,
      promptFormat,
      promptTopicHint,
    ]
  );

  const parsedResult = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseSmartQuestions(rawText, {
      grade: batchGrade,
      semester: batchSemester,
      subject: resolvedBatchSubject,
    });
  }, [rawText, batchGrade, batchSemester, resolvedBatchSubject]);

  useEffect(() => {
    if (!parsedResult) {
      setDraftItems([]);
      return;
    }
    setDraftItems([...parsedResult.items]);
  }, [parsedResult]);

  if (!isOpen) return null;

  const resolvedManualUnitId = manualUnits.some((u) => u.id === mUnitId)
    ? mUnitId
    : (manualUnits[0]?.id ?? '');
  const resolvedKnowledgeTag = subjectTags.some((t) => t.code === mKnowledgeTag)
    ? mKnowledgeTag
    : (subjectTags[0]?.code ?? '');

  const handleTogglePromptType = (kind: PromptQuestionKind) => {
    setPromptTypes((prev) =>
      prev.includes(kind)
        ? prev.length > 1
          ? prev.filter((k) => k !== kind)
          : prev
        : [...prev, kind]
    );
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setCopiedPrompt(true);
      showToast('已复制 AI 出题提示词！可直接粘贴给豆包 / DeepSeek / ChatGPT');
      window.setTimeout(() => setCopiedPrompt(false), 2200);
    } catch {
      setShowPromptPreview(true);
      showToast('浏览器未授予剪贴板权限，已展开模板供手动全选复制');
    }
  };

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

  const handleAttachDraftMedia = async (
    itemId: string,
    kind: 'image' | 'audio',
    file: File
  ) => {
    setUploadingItemId(itemId);
    setMediaNotice('');
    const outcome = await uploadOrFallbackMedia(file, {
      kind,
      token: authToken,
      canUploadToServer,
    });
    setUploadingItemId(null);

    if (!outcome.ok || !outcome.url) {
      setMediaNotice(outcome.error ?? '媒体上传失败');
      return;
    }

    setDraftItems((prev) =>
      prev.map((q) => {
        if (q.id !== itemId) return q;
        if (kind === 'image') {
          return {
            ...q,
            imageUrl: outcome.url,
            svgPreset: undefined,
            imageCaption: q.imageCaption || file.name.replace(/\.[^.]+$/, ''),
          };
        }
        return {
          ...q,
          audioUrl: outcome.url,
        };
      })
    );
    showToast(
      outcome.isLocalFallback
        ? '已作为本地图片附加到该题'
        : kind === 'image'
          ? '图片已上传至服务器并关联到该题'
          : '音频已上传至服务器并关联到该题'
    );
  };

  const handleSetDraftSvgPreset = (itemId: string, presetId: string) => {
    setDraftItems((prev) =>
      prev.map((q) =>
        q.id === itemId
          ? {
              ...q,
              svgPreset: presetId || undefined,
              imageUrl: presetId ? undefined : q.imageUrl,
            }
          : q
      )
    );
  };

  const handleRemoveDraftItem = (itemId: string) => {
    setDraftItems((prev) => prev.filter((q) => q.id !== itemId));
  };

  const handleConfirmBatchImport = () => {
    if (draftItems.length === 0) return;
    onImportQuestions(draftItems);
    setRawText('');
    setDraftItems([]);
    setMediaNotice('');
    setActiveTab('manage');
  };

  const handleManualMediaUpload = async (
    kind: 'image' | 'audio',
    file: File
  ) => {
    setMUploadingMedia(true);
    setManualError('');
    const outcome = await uploadOrFallbackMedia(file, {
      kind,
      token: authToken,
      canUploadToServer,
    });
    setMUploadingMedia(false);
    if (!outcome.ok || !outcome.url) {
      setManualError(outcome.error ?? '媒体上传失败');
      return;
    }
    if (kind === 'image') {
      setMImageUrl(outcome.url);
      setMSvgPreset('');
      if (!mImageCaption.trim()) {
        setMImageCaption(file.name.replace(/\.[^.]+$/, ''));
      }
    } else {
      setMAudioUrl(outcome.url);
    }
    showToast(
      outcome.isLocalFallback
        ? '已附加本地图片'
        : kind === 'image'
          ? '图片已上传至服务器'
          : '音频已上传至服务器'
    );
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setManualError('');

    const unit = getUnitById(resolvedManualUnitId);
    if (!unit) {
      setManualError('请选择有效的教材单元');
      return;
    }

    const cleanedStem =
      mStem.trim() ||
      (mType === 'speaking' ? '请大声跟读下面的英语句子：' : '');
    const cleanedSpeaking = mSpeakingTarget.trim();
    const cleanedAnswer =
      mType === 'boolean'
        ? mAnswer.trim() || '正确'
        : mType === 'speaking'
          ? cleanedSpeaking || mAnswer.trim()
          : mAnswer.trim();

    if (!cleanedStem) {
      setManualError('请填写完整题干内容');
      return;
    }

    if (mType === 'listening' && !mListeningText.trim() && !mAudioUrl.trim()) {
      setManualError('听力题请至少填写「听力原文」或上传音频文件');
      return;
    }
    if (mType === 'speaking' && !cleanedAnswer) {
      setManualError('跟读题请填写「跟读标准句」');
      return;
    }
    if (!cleanedAnswer) {
      setManualError('请填写正确答案');
      return;
    }

    const rawOpts = [mOptA, mOptB, mOptC, mOptD]
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !EMPTY_OPTION_RE.test(s));

    const options =
      mType === 'boolean'
        ? ['正确', '错误']
        : mType === 'single'
          ? rawOpts
          : mType === 'listening' && rawOpts.length >= 2
            ? rawOpts
            : undefined;

    if (mType === 'single' && (!options || options.length < 2)) {
      setManualError('单选题至少需要填写 2 个有效选项');
      return;
    }

    const knowledgeTag =
      resolvedKnowledgeTag || getDefaultKnowledgeTagForSubject(unit.subject);
    const pdfPath = unit.textbookPdfPath;

    const item: QuestionItem = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      grade: unit.grade,
      semester: unit.semester,
      subject: unit.subject,
      unitId: unit.id,
      unitTitle: unit.title,
      editionName: unit.editionName,
      volumeLabel: unit.volumeLabel,
      pageRange: unit.pageRange,
      textbookPdfPath: pdfPath,
      freePepBookId: unit.freePepBookId,
      freePepBookTitle: unit.freePepBookTitle,
      freePepReaderUrl:
        unit.freePepReaderUrl ?? buildFreePepReaderUrl(unit.freePepBookId),
      freePepPdfUrl: unit.freePepPdfUrl,
      difficulty: mDifficulty,
      type: mType,
      stem: cleanedStem,
      ...(options ? { options } : {}),
      answer: cleanedAnswer,
      knowledgeTag,
      explanation: normalizeExplanation(
        {
          keyPointHint: mKeyPointHint,
          stepByStep: mStepByStep,
          dailyExample: mDailyExample,
        },
        knowledgeTag
      ),
      isCustom: true,
      ...(mImageUrl.trim() ? { imageUrl: mImageUrl.trim() } : {}),
      ...(mSvgPreset.trim() ? { svgPreset: mSvgPreset.trim() } : {}),
      ...(mImageCaption.trim() ? { imageCaption: mImageCaption.trim() } : {}),
      ...(mAudioUrl.trim() ? { audioUrl: mAudioUrl.trim() } : {}),
      ...(mListeningText.trim() ? { listeningText: mListeningText.trim() } : {}),
      ...(mType === 'speaking'
        ? { speakingTarget: cleanedSpeaking || cleanedAnswer }
        : {}),
      ...(mType === 'speaking' && mSpeakingPhonetic.trim()
        ? { speakingPhonetic: mSpeakingPhonetic.trim() }
        : {}),
    };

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
    setMSvgPreset('');
    setMImageUrl('');
    setMImageCaption('');
    setMAudioUrl('');
    setMListeningText('');
    setMSpeakingTarget('');
    setMSpeakingPhonetic('');
    setActiveTab('manage');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="智能题库导入与 AI 出题模板"
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 dark:bg-dark-background/80 p-3 md:p-6"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border-[1.5px] border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface shadow-keycap dark:shadow-keycap-dark animate-ink-fade">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-rule-divider dark:border-dark-rule-divider px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-primary dark:text-dark-success" strokeWidth={1.5} />
            <div>
              <h2 className="font-serif text-lg font-bold text-on-surface dark:text-dark-on-surface">
                智能题库导入与 AI 出题工作台
              </h2>
              <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                一键复制 AI 出题模板 → 粘贴 Markdown / 容错 JSON / CSV 自动识别 → 预览补传配图/音频后一键入库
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
                ? '-mb-px border-x border-t border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-primary dark:text-dark-success'
                : 'text-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <FileUp className="h-3.5 w-3.5" strokeWidth={1.5} />
            AI 模板与智能粘贴解析
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manual')}
            className={`flex shrink-0 items-center gap-1.5 rounded-t-md px-4 py-2 text-xs font-semibold ${
              activeTab === 'manual'
                ? '-mb-px border-x border-t border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-primary dark:text-dark-success'
                : 'text-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <PlusCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
            单题可视化录入（含看图/听力/跟读）
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manage')}
            className={`flex shrink-0 items-center gap-1.5 rounded-t-md px-4 py-2 text-xs font-semibold ${
              activeTab === 'manage'
                ? '-mb-px border-x border-t border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-primary dark:text-dark-success'
                : 'text-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" strokeWidth={1.5} />
            已导入 ({customQuestions.length})
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 md:p-6 space-y-5">
          {activeTab === 'batch' && (
            <div className="space-y-5">
              {/* 1. Prominent One-Click AI Prompt Template Panel */}
              <section className="rounded-md border-[1.5px] border-primary/35 bg-primary-container/25 dark:bg-dark-primary-container/30 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 font-serif text-sm font-bold text-primary dark:text-dark-success">
                        <Sparkles className="h-4 w-4" strokeWidth={1.5} />
                        一键复制 AI 出题模板
                      </span>
                      <div className="flex flex-wrap items-center gap-1">
                        {AI_TOOL_BADGES.map((tool) => (
                          <span
                            key={tool}
                            className="rounded-sm border border-primary/25 bg-surface/80 dark:bg-dark-surface/80 px-1.5 py-0.5 text-[10px] font-medium text-on-surface-variant dark:text-dark-on-surface-variant"
                          >
                            {tool}
                          </span>
                        ))}
                      </div>
                    </div>
                    <p className="text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
                      选好学科年级与题型 → 复制提示词发给任意 AI → 把 AI 回复整段粘贴到下方即可自动解析！
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPromptPreview((v) => !v)}
                      className="stationery-btn-outline inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold"
                    >
                      {showPromptPreview ? (
                        <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
                      )}
                      <span>{showPromptPreview ? '收起预览' : '预览模板'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyPrompt()}
                      className="stationery-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold"
                    >
                      {copiedPrompt ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={2} />
                      ) : (
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                      )}
                      <span>{copiedPrompt ? '已复制提示词！' : '一键复制提示词'}</span>
                    </button>
                  </div>
                </div>

                {/* Template Config Controls */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <label className="space-y-1">
                    <span className="font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
                      出题学科
                    </span>
                    <select
                      value={resolvedPromptSubject}
                      onChange={(e) => {
                        const sub = e.target.value as SubjectId;
                        setPromptSubject(sub);
                        setBatchSubject(sub);
                      }}
                      className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1.5 font-semibold text-on-surface dark:text-dark-on-surface"
                    >
                      {promptSubjectsForGrade.map((sub) => (
                        <option key={sub} value={sub}>
                          {SUBJECT_EDITIONS[sub].name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
                      适用年级
                    </span>
                    <select
                      value={promptGrade}
                      onChange={(e) => {
                        const g = Number(e.target.value) as GradeNumber;
                        setPromptGrade(g);
                        setBatchGrade(g);
                      }}
                      className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1.5 font-semibold text-on-surface dark:text-dark-on-surface"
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
                      生成题量
                    </span>
                    <select
                      value={promptCount}
                      onChange={(e) => setPromptCount(Number(e.target.value))}
                      className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1.5 font-semibold text-on-surface dark:text-dark-on-surface"
                    >
                      {[5, 10, 15, 20].map((n) => (
                        <option key={n} value={n}>
                          {n} 道题
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="font-semibold text-on-surface-variant dark:text-dark-on-surface-variant">
                      AI 输出格式
                    </span>
                    <select
                      value={promptFormat}
                      onChange={(e) =>
                        setPromptFormat(e.target.value as PromptOutputFormat)
                      }
                      className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1.5 font-semibold text-on-surface dark:text-dark-on-surface"
                    >
                      <option value="markdown">自然文本（推荐家长阅览）</option>
                      <option value="json">结构化 JSON</option>
                    </select>
                  </label>
                </div>

                {/* Question Kind Multi-Select Chips & Topic Hint */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {PROMPT_KIND_META.filter(
                      (k) => !k.englishOnly || resolvedPromptSubject === 'english'
                    ).map((kind) => {
                      const active = promptTypes.includes(kind.id);
                      return (
                        <button
                          key={kind.id}
                          type="button"
                          onClick={() => handleTogglePromptType(kind.id)}
                          className={`rounded-sm border px-2 py-1 text-[11px] font-semibold transition-colors ${
                            active
                              ? 'border-primary bg-primary text-on-primary'
                              : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface-variant dark:text-dark-on-surface-variant hover:border-primary'
                          }`}
                        >
                          {kind.label}
                        </button>
                      );
                    })}
                  </div>

                  <input
                    type="text"
                    value={promptTopicHint}
                    onChange={(e) => setPromptTopicHint(e.target.value)}
                    placeholder="可选：指定单元/考点，如「长方形周长」"
                    className="sm:w-64 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1 text-xs text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                  />
                </div>

                {showPromptPreview && (
                  <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface p-3 font-mono text-[11px] leading-relaxed text-on-surface dark:text-dark-on-surface">
                    {generatedPrompt}
                  </pre>
                )}
              </section>

              {/* 2. Smart Paste & File Upload Area */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/70 dark:bg-dark-surface-muted/50 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,.csv,.txt,.md"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                    >
                      <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                      导入本地文件 (.md / .json / .csv)
                    </button>
                    <button
                      type="button"
                      onClick={() => setRawText(SAMPLE_SMART_MARKDOWN)}
                      className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-primary dark:text-dark-success"
                    >
                      <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
                      填入看图+听力+跟读示例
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
                      className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-1.5 font-semibold text-on-surface dark:text-dark-on-surface"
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
                      className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-1.5 font-semibold text-on-surface dark:text-dark-on-surface"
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
                      value={resolvedBatchSubject}
                      onChange={(e) => setBatchSubject(e.target.value as SubjectId)}
                      className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-1.5 font-semibold text-on-surface dark:text-dark-on-surface"
                    >
                      {batchSubjectsForGrade.map((sub) => (
                        <option key={sub} value={sub}>
                          {SUBJECT_EDITIONS[sub].name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                      智能粘贴区（支持 AI 整段回复、Markdown 题单、容错 JSON 或 CSV）：
                    </label>
                    {rawText.trim().length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setRawText('');
                          setDraftItems([]);
                        }}
                        className="text-[11px] font-semibold text-on-surface-variant hover:text-warning"
                      >
                        清空文本
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={6}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    placeholder="直接粘贴豆包 / DeepSeek / ChatGPT 输出的题目（带寒暄语、```json 代码块、1. ... A. ... 答案：... 均自动宽容识别）..."
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted p-3 font-mono text-xs text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              {/* 3. Structured Preview & Quick-Edit List */}
              {parsedResult && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/70 dark:bg-dark-surface-muted/50 px-3.5 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-success dark:text-dark-success">
                        <Check className="h-4 w-4" strokeWidth={2} />
                        识别出 {draftItems.length} 道待导入题目
                      </span>
                      <span className="rounded-sm border border-primary/35 bg-primary-container/60 dark:bg-dark-primary-container px-2 py-0.5 text-[11px] font-semibold text-primary dark:text-on-primary">
                        格式：{FORMAT_LABELS[parsedResult.detectedFormat]}
                      </span>
                    </div>
                    {parsedResult.warnings.length > 0 && (
                      <span className="font-semibold text-warning dark:text-dark-warning">
                        {parsedResult.warnings.length} 条提示
                      </span>
                    )}
                  </div>

                  {parsedResult.warnings.length > 0 && (
                    <ul className="rounded-md border border-warning/35 bg-warning-container/40 dark:bg-dark-warning-container/30 px-4 py-2 text-xs text-warning dark:text-dark-warning list-disc pl-7 space-y-0.5">
                      {parsedResult.warnings.slice(0, 5).map((warn, i) => (
                        <li key={i}>{warn}</li>
                      ))}
                    </ul>
                  )}

                  {mediaNotice && (
                    <div className="rounded-md border border-warning/40 bg-warning-container/50 dark:bg-dark-warning-container/40 px-3 py-2 text-xs font-semibold text-warning dark:text-dark-warning">
                      {mediaNotice}
                    </div>
                  )}

                  {draftItems.length > 0 && (
                    <div className="max-h-80 overflow-y-auto divide-y divide-rule-divider dark:divide-dark-rule-divider rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface">
                      {draftItems.map((item, idx) => (
                        <div key={item.id} className="p-3.5 space-y-2 text-xs">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="font-mono font-bold text-on-surface-variant dark:text-dark-on-surface-variant">
                                #{String(idx + 1).padStart(2, '0')}
                              </span>
                              <span className="rounded-sm border border-primary/40 bg-primary-container/70 dark:bg-dark-primary-container px-1.5 py-0.5 font-semibold text-primary dark:text-on-primary">
                                {TYPE_LABELS[item.type]}
                              </span>
                              <span className="rounded-sm border border-surface-border dark:border-dark-surface-border px-1.5 py-0.5 text-on-surface-variant dark:text-dark-on-surface-variant">
                                {SUBJECT_EDITIONS[item.subject].name} · {item.volumeLabel}
                              </span>
                              {(item.imageUrl || item.svgPreset) && (
                                <span className="inline-flex items-center gap-0.5 rounded-sm border border-success/40 bg-success-container/60 dark:bg-dark-success-container/50 px-1.5 py-0.5 font-semibold text-success">
                                  <ImageIcon className="h-3 w-3" strokeWidth={1.5} />
                                  {item.imageUrl ? '已配图片' : '内置示意图'}
                                </span>
                              )}
                              {item.audioUrl && (
                                <span className="inline-flex items-center gap-0.5 rounded-sm border border-primary/40 bg-primary-container/50 px-1.5 py-0.5 font-semibold text-primary">
                                  <Volume2 className="h-3 w-3" strokeWidth={1.5} />
                                  已传音频
                                </span>
                              )}
                              {item.type === 'listening' && !item.audioUrl && item.listeningText && (
                                <span className="inline-flex items-center gap-0.5 rounded-sm border border-surface-border dark:border-dark-surface-border px-1.5 py-0.5 text-on-surface-variant dark:text-dark-on-surface-variant">
                                  <Headphones className="h-3 w-3" strokeWidth={1.5} />
                                  语音朗读
                                </span>
                              )}
                            </div>

                            {/* Per-item quick actions */}
                            <div className="flex flex-wrap items-center gap-1.5">
                              <label className="cursor-pointer inline-flex items-center gap-1 rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2 py-1 text-[11px] font-semibold text-on-surface dark:text-dark-on-surface hover:border-primary">
                                <ImageIcon className="h-3 w-3 text-primary" strokeWidth={1.5} />
                                <span>
                                  {uploadingItemId === item.id ? '上传中...' : '补传图片'}
                                </span>
                                <input
                                  type="file"
                                  accept="image/png,image/jpeg,image/webp,image/gif"
                                  className="hidden"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) void handleAttachDraftMedia(item.id, 'image', f);
                                    e.target.value = '';
                                  }}
                                />
                              </label>

                              <select
                                aria-label="选择内置配图"
                                value={item.svgPreset ?? ''}
                                onChange={(e) =>
                                  handleSetDraftSvgPreset(item.id, e.target.value)
                                }
                                className="rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-1.5 py-1 text-[11px] text-on-surface dark:text-dark-on-surface"
                              >
                                <option value="">无内置图</option>
                                {SVG_PRESET_CATALOG.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.label}
                                  </option>
                                ))}
                              </select>

                              {item.type === 'listening' && (
                                <label className="cursor-pointer inline-flex items-center gap-1 rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2 py-1 text-[11px] font-semibold text-on-surface dark:text-dark-on-surface hover:border-primary">
                                  <Headphones className="h-3 w-3 text-primary" strokeWidth={1.5} />
                                  <span>补传 MP3</span>
                                  <input
                                    type="file"
                                    accept="audio/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) void handleAttachDraftMedia(item.id, 'audio', f);
                                      e.target.value = '';
                                    }}
                                  />
                                </label>
                              )}

                              <button
                                type="button"
                                onClick={() => handleRemoveDraftItem(item.id)}
                                aria-label="移除该预览题目"
                                className="rounded-md p-1 text-on-surface-variant hover:text-warning"
                              >
                                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                              </button>
                            </div>
                          </div>

                          <p className="text-sm font-semibold text-on-surface dark:text-dark-on-surface whitespace-pre-line">
                            {item.stem}
                          </p>

                          {(item.imageUrl || item.svgPreset) && (
                            <div className="max-w-xs">
                              <QuestionIllustration
                                imageUrl={item.imageUrl}
                                svgPreset={item.svgPreset}
                                imageCaption={item.imageCaption}
                              />
                            </div>
                          )}

                          {item.listeningText && (
                            <p className="rounded-sm bg-background/80 dark:bg-dark-surface-muted px-2.5 py-1.5 text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
                              <span className="font-semibold text-primary">听力原文：</span>
                              {item.listeningText}
                            </p>
                          )}

                          {item.speakingTarget && (
                            <p className="rounded-sm bg-background/80 dark:bg-dark-surface-muted px-2.5 py-1.5 text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
                              <span className="font-semibold text-primary">跟读目标：</span>
                              {item.speakingTarget}
                              {item.speakingPhonetic ? `  ${item.speakingPhonetic}` : ''}
                            </p>
                          )}

                          {item.options && item.options.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {item.options.map((opt) => (
                                <span
                                  key={opt}
                                  className={`rounded-sm border px-2 py-0.5 text-[11px] ${
                                    opt === item.answer
                                      ? 'border-success bg-success-container/60 dark:bg-dark-success-container/40 font-semibold text-success'
                                      : 'border-surface-border dark:border-dark-surface-border text-on-surface-variant dark:text-dark-on-surface-variant'
                                  }`}
                                >
                                  {opt}
                                </span>
                              ))}
                            </div>
                          )}

                          <p className="font-semibold text-success dark:text-dark-success">
                            答案：{item.answer}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={draftItems.length === 0}
                onClick={handleConfirmBatchImport}
                className={`w-full py-3 text-sm font-bold ${
                  draftItems.length > 0
                    ? 'stationery-btn-primary'
                    : 'rounded-md border border-surface-border dark:border-dark-surface-border bg-surface-muted dark:bg-dark-surface-muted text-on-surface-variant dark:text-dark-on-surface-variant cursor-not-allowed'
                }`}
              >
                确认一键导入 {draftItems.length} 道题目到同步题库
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
                    value={resolvedMSubject}
                    onChange={(e) => setMSubject(e.target.value as SubjectId)}
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-2 font-semibold text-on-surface dark:text-dark-on-surface"
                  >
                    {manualSubjectsForGrade.map((sub) => (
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
                      if (nextType === 'listening' || nextType === 'speaking') {
                        setMSubject('english');
                      }
                    }}
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-2.5 py-2 font-semibold text-on-surface dark:text-dark-on-surface"
                  >
                    <option value="single">单选题</option>
                    <option value="boolean">判断题</option>
                    <option value="fill">填空题</option>
                    <option value="listening">英语听力题</option>
                    <option value="speaking">英语跟读题</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-on-surface dark:text-dark-on-surface">
                  题干内容
                </span>
                <textarea
                  rows={2}
                  required={mType !== 'speaking'}
                  value={mStem}
                  onChange={(e) => setMStem(e.target.value)}
                  placeholder={
                    mType === 'speaking'
                      ? '例如：请大声跟读下面的英语句子（留空自动填充默认引导）'
                      : '请输入清晰完整的题目题干...'
                  }
                  className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted p-2.5 text-sm font-medium text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                />
              </label>

              {/* Listening specific fields */}
              {mType === 'listening' && (
                <div className="space-y-2.5 rounded-md border border-primary/35 bg-primary-container/20 dark:bg-dark-primary-container/25 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-serif font-bold text-primary dark:text-dark-success">
                      <Headphones className="h-4 w-4" strokeWidth={1.5} />
                      听力音频与原文设置
                    </span>
                    <label className="cursor-pointer stationery-btn-outline inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold">
                      <Upload className="h-3 w-3" strokeWidth={1.5} />
                      <span>{mUploadingMedia ? '上传中...' : '上传 MP3 / WAV 音频'}</span>
                      <input
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleManualMediaUpload('audio', f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                  <textarea
                    rows={2}
                    value={mListeningText}
                    onChange={(e) => setMListeningText(e.target.value)}
                    placeholder="填写听力原文（英文，未上传音频时将自动调用浏览器语音朗读）..."
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface p-2 text-xs text-on-surface dark:text-dark-on-surface"
                  />
                  <input
                    type="text"
                    value={mAudioUrl}
                    onChange={(e) => setMAudioUrl(e.target.value)}
                    placeholder="音频链接（上传后自动填入 /api/media/... 或粘贴外部 MP3 链接，可选）"
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1.5 text-xs text-on-surface dark:text-dark-on-surface"
                  />
                </div>
              )}

              {/* Speaking specific fields */}
              {mType === 'speaking' && (
                <div className="space-y-2.5 rounded-md border border-primary/35 bg-primary-container/20 dark:bg-dark-primary-container/25 p-3.5">
                  <span className="inline-flex items-center gap-1.5 font-serif font-bold text-primary dark:text-dark-success">
                    <Mic className="h-4 w-4" strokeWidth={1.5} />
                    英语跟读目标句
                  </span>
                  <input
                    type="text"
                    required
                    value={mSpeakingTarget}
                    onChange={(e) => {
                      setMSpeakingTarget(e.target.value);
                      setMAnswer(e.target.value);
                    }}
                    placeholder="标准跟读英文句，例如：Good morning! How are you today?"
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-3 py-2 text-sm font-semibold text-on-surface dark:text-dark-on-surface"
                  />
                  <input
                    type="text"
                    value={mSpeakingPhonetic}
                    onChange={(e) => setMSpeakingPhonetic(e.target.value)}
                    placeholder="可选音标/发音提示，例如：/ɡʊd ˈmɔːnɪŋ/ /haʊ ɑː juː təˈdeɪ/"
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-3 py-1.5 text-xs text-on-surface dark:text-dark-on-surface"
                  />
                </div>
              )}

              {/* Illustration / Image Picker (available for all types) */}
              <div className="space-y-2 rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/70 dark:bg-dark-surface-muted/50 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-serif font-bold text-on-surface dark:text-dark-on-surface">
                    <ImageIcon className="h-4 w-4 text-primary" strokeWidth={1.5} />
                    题目配图（可选，看图题 / 几何题）
                  </span>
                  <label className="cursor-pointer stationery-btn-outline inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold">
                    <Upload className="h-3 w-3" strokeWidth={1.5} />
                    <span>{mUploadingMedia ? '上传中...' : '上传本地图片'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleManualMediaUpload('image', f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={mSvgPreset}
                    onChange={(e) => {
                      setMSvgPreset(e.target.value);
                      if (e.target.value) setMImageUrl('');
                    }}
                    className="rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1.5 text-xs text-on-surface dark:text-dark-on-surface"
                  >
                    <option value="">不使用内置示意图</option>
                    {SVG_PRESET_CATALOG.map((p) => (
                      <option key={p.id} value={p.id}>
                        [{SUBJECT_EDITIONS[p.subject].name}] {p.label} — {p.id}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={mImageCaption}
                    onChange={(e) => setMImageCaption(e.target.value)}
                    placeholder="配图说明文字（可选）"
                    className="rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1.5 text-xs text-on-surface dark:text-dark-on-surface"
                  />
                </div>

                {(mImageUrl || mSvgPreset) && (
                  <div className="flex items-start gap-3 pt-1">
                    <div className="max-w-[220px]">
                      <QuestionIllustration
                        imageUrl={mImageUrl || undefined}
                        svgPreset={mSvgPreset || undefined}
                        imageCaption={mImageCaption || undefined}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMImageUrl('');
                        setMSvgPreset('');
                        setMImageCaption('');
                      }}
                      className="text-[11px] font-semibold text-warning hover:underline"
                    >
                      清除配图
                    </button>
                  </div>
                )}
              </div>

              {(mType === 'single' || mType === 'listening') && (
                <div className="space-y-1.5">
                  <span className="font-semibold text-on-surface dark:text-dark-on-surface">
                    {mType === 'listening'
                      ? '选项 A–D（留空则按填空题作答，填写 2 个以上则按单选题作答）'
                      : '选项 A–D（至少填写 2 个有效选项）'}
                  </span>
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
                </div>
              )}

              {mType !== 'speaking' && (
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
              )}

              <div className="space-y-2 rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background/70 dark:bg-dark-surface-muted/50 p-3.5">
                <span className="block font-serif font-bold text-primary dark:text-dark-success">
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
                  共 {customQuestions.length} 道自定义导入题目（持久化保存）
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
                    可切换到「AI 模板与智能粘贴解析」一键复制提示词并粘贴导入，或用「单题可视化录入」随时补充。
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
                          <span className="rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface-muted/60 dark:bg-dark-surface-muted px-1.5 py-0.5 font-semibold text-on-surface dark:text-dark-on-surface">
                            {TYPE_LABELS[q.type]}
                          </span>
                          {(q.imageUrl || q.svgPreset) && (
                            <span className="inline-flex items-center gap-0.5 rounded-sm border border-success/40 bg-success-container/60 px-1.5 py-0.5 font-medium text-success">
                              <ImageIcon className="h-3 w-3" strokeWidth={1.5} />
                              配图
                            </span>
                          )}
                          {q.audioUrl && (
                            <span className="inline-flex items-center gap-0.5 rounded-sm border border-primary/40 px-1.5 py-0.5 font-medium text-primary">
                              <Volume2 className="h-3 w-3" strokeWidth={1.5} />
                              音频
                            </span>
                          )}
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
