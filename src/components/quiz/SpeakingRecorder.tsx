import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Mic, Play, RotateCcw, Square, Volume2 } from 'lucide-react';

export interface SpeakingRecorderProps {
  readonly speakingTarget: string;
  readonly speakingPhonetic?: string;
  readonly audioUrl?: string;
  readonly value: string;
  readonly disabled?: boolean;
  readonly onChangeAnswer?: (answer: string) => void;
  readonly className?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/[^a-z0-9']/g, '');
}

export function evaluateSpeakingMatch(
  target: string,
  transcript: string
): {
  readonly pct: number;
  readonly passed: boolean;
  readonly wordHits: readonly { readonly word: string; readonly hit: boolean }[];
} {
  const targetTokens = target.trim().split(/\s+/).filter(Boolean);
  const spokenSet = new Set(
    transcript
      .trim()
      .split(/\s+/)
      .map(normalizeWord)
      .filter(Boolean)
  );

  const wordHits = targetTokens.map((word) => {
    const norm = normalizeWord(word);
    return {
      word,
      hit: !norm || spokenSet.has(norm),
    };
  });

  const meaningful = wordHits.filter((w) => normalizeWord(w.word).length > 0);
  const hitCount = meaningful.filter((w) => w.hit).length;
  const pct =
    meaningful.length > 0 ? Math.round((hitCount / meaningful.length) * 100) : 100;

  return {
    pct,
    passed: pct >= 70,
    wordHits,
  };
}

export function parseSpeakingAnswer(value: string): {
  readonly passed: boolean;
  readonly pct: number;
  readonly transcript: string;
} | null {
  if (!value.trim()) return null;
  if (value.startsWith('__SPEAK_PASS__|')) {
    const [, pctStr, ...rest] = value.split('|');
    return {
      passed: true,
      pct: Number(pctStr) || 100,
      transcript: rest.join('|') || '已通过',
    };
  }
  return {
    passed: false,
    pct: 0,
    transcript: value,
  };
}

export const SpeakingRecorder: React.FC<SpeakingRecorderProps> = ({
  speakingTarget,
  speakingPhonetic,
  audioUrl,
  value,
  disabled = false,
  onChangeAnswer,
  className = '',
}) => {
  const [recognizing, setRecognizing] = useState(false);
  const [fallbackMode, setFallbackMode] = useState<boolean>(
    () => !getSpeechRecognitionCtor()
  );
  const [recording, setRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string>('');
  const [transcript, setTranscript] = useState<string>(() => {
    const parsed = parseSpeakingAnswer(value);
    return parsed ? parsed.transcript : '';
  });

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    const parsed = parseSpeakingAnswer(value);
    setTranscript(parsed ? parsed.transcript : '');
  }, [value, speakingTarget]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      if (recordedUrl) {
        URL.revokeObjectURL(recordedUrl);
      }
    };
  }, [recordedUrl]);

  const evaluation = useMemo(() => {
    if (!transcript || transcript === '自评通过') return null;
    return evaluateSpeakingMatch(speakingTarget, transcript);
  }, [speakingTarget, transcript]);

  const parsedAnswer = useMemo(() => parseSpeakingAnswer(value), [value]);

  const handlePlayDemo = () => {
    if (audioUrl) {
      const audio = new Audio(audioUrl);
      void audio.play().catch(() => undefined);
      return;
    }
    if (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof window.SpeechSynthesisUtterance !== 'undefined'
    ) {
      window.speechSynthesis.cancel();
      const utter = new window.SpeechSynthesisUtterance(speakingTarget);
      utter.lang = 'en-US';
      utter.rate = 0.85;
      const voice = window.speechSynthesis
        .getVoices()
        .find((v) => v.lang.toLowerCase().startsWith('en'));
      if (voice) utter.voice = voice;
      window.speechSynthesis.speak(utter);
    }
  };

  const handleStartRecognition = () => {
    if (disabled) return;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setFallbackMode(true);
      setStatusNote('当前浏览器暂不支持实时语音识别，已切换为录音自评模式。');
      return;
    }

    if (recognizing) {
      recognitionRef.current?.stop();
      setRecognizing(false);
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const spoken = event.results?.[0]?.[0]?.transcript?.trim() ?? '';
        setTranscript(spoken);
        const res = evaluateSpeakingMatch(speakingTarget, spoken);
        if (res.passed) {
          onChangeAnswer?.(`__SPEAK_PASS__|${res.pct}|${spoken}`);
          setStatusNote(`太棒了！关键词匹配度 ${res.pct}%，跟读过关！`);
        } else {
          onChangeAnswer?.(spoken);
          setStatusNote(`识别到 "${spoken}"（匹配度 ${res.pct}%），再试一次更标准哦！`);
        }
      };
      rec.onerror = (ev) => {
        setRecognizing(false);
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setFallbackMode(true);
          setStatusNote('麦克风或语音识别权限未开启，已切换为录音/自评模式。');
        } else {
          setStatusNote('未听清刚才的读音，请靠近麦克风再试一次。');
        }
      };
      rec.onend = () => {
        setRecognizing(false);
      };
      recognitionRef.current = rec;
      setStatusNote('正在聆听，请大声朗读上面的英文句子...');
      setRecognizing(true);
      rec.start();
    } catch {
      setFallbackMode(true);
      setRecognizing(false);
      setStatusNote('语音识别初始化失败，已切换为录音自评模式。');
    }
  };

  const handleToggleMediaRecord = async () => {
    if (disabled) return;
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setStatusNote('当前设备不支持录音，可直接听示范读音后点击下方“读得很棒，标记过关”。');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        setRecordedUrl(URL.createObjectURL(blob));
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setStatusNote('正在录音，读完请点击停止...');
    } catch {
      setStatusNote('未获取到麦克风权限，可直接听示范读音后自评过关。');
    }
  };

  return (
    <div
      className={`rounded-md border border-primary/35 bg-primary-container/35 dark:bg-dark-primary-container/40 p-4 space-y-3 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-primary dark:text-highlighter">
            跟读目标句
          </p>
          <p className="font-serif text-lg md:text-xl font-bold text-on-surface dark:text-dark-on-surface">
            {speakingTarget}
          </p>
          {speakingPhonetic && (
            <p className="font-mono text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
              {speakingPhonetic}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handlePlayDemo}
          className="no-print stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
        >
          <Volume2 className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
          <span>听示范读音</span>
        </button>
      </div>

      {evaluation && (
        <div className="flex flex-wrap gap-1.5 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface p-2.5">
          {evaluation.wordHits.map((item, idx) => (
            <span
              key={`${item.word}-${idx}`}
              className={`rounded-sm px-1.5 py-0.5 text-sm font-semibold ${
                item.hit
                  ? 'bg-success-container dark:bg-dark-success-container text-success'
                  : 'bg-warning-container dark:bg-dark-warning-container text-warning'
              }`}
            >
              {item.word}
            </span>
          ))}
        </div>
      )}

      {!disabled && (
        <div className="flex flex-wrap items-center gap-2 no-print">
          {!fallbackMode ? (
            <button
              type="button"
              onClick={handleStartRecognition}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold ${
                recognizing ? 'stationery-btn-red' : 'stationery-btn-primary'
              }`}
            >
              {recognizing ? (
                <Square className="h-3.5 w-3.5" strokeWidth={1.5} />
              ) : (
                <Mic className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
              <span>
                {recognizing
                  ? '停止识别'
                  : parsedAnswer
                    ? '再读一次'
                    : '开始跟读测评'}
              </span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void handleToggleMediaRecord()}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold ${
                  recording ? 'stationery-btn-red' : 'stationery-btn-outline'
                }`}
              >
                {recording ? (
                  <Square className="h-3.5 w-3.5" strokeWidth={1.5} />
                ) : (
                  <Mic className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
                )}
                <span>{recording ? '停止录音' : '录音对比'}</span>
              </button>

              {recordedUrl && (
                <button
                  type="button"
                  onClick={() => {
                    const a = new Audio(recordedUrl);
                    void a.play().catch(() => undefined);
                  }}
                  className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                >
                  <Play className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
                  <span>回放我的录音</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setTranscript('自评通过');
                  onChangeAnswer?.('__SPEAK_PASS__|100|自评通过');
                  setStatusNote('已标记为跟读过关！');
                }}
                className="stationery-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold"
              >
                <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>读得很棒，标记过关</span>
              </button>

              {parsedAnswer && (
                <button
                  type="button"
                  onClick={() => {
                    setTranscript('');
                    onChangeAnswer?.('');
                    setStatusNote('');
                  }}
                  className="stationery-btn-outline inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>再练一次</span>
                </button>
              )}
            </>
          )}
        </div>
      )}

      {(statusNote || parsedAnswer) && (
        <p
          className={`text-xs font-semibold ${
            parsedAnswer?.passed
              ? 'text-success'
              : 'text-on-surface-variant dark:text-dark-on-surface-variant'
          }`}
        >
          {statusNote ||
            (parsedAnswer?.passed
              ? `跟读已过关（匹配度 ${parsedAnswer.pct}%）`
              : `上次识别：${parsedAnswer?.transcript ?? ''}`)}
        </p>
      )}

      <div className="hidden print:flex items-center justify-between border-t border-dashed border-surface-border pt-2 text-xs text-on-surface-variant">
        <span>跟读练习：请大声朗读上方句子 3 遍</span>
        <span>家长打分：□ 优秀  □ 过关  □ 需多练</span>
      </div>
    </div>
  );
};

export default SpeakingRecorder;
