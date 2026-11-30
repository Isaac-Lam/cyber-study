import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Headphones, Pause, Play, Volume2 } from 'lucide-react';

export interface ListeningPlayerProps {
  readonly audioUrl?: string;
  readonly listeningText?: string;
  readonly showResult?: boolean;
  readonly className?: string;
}

export const ListeningPlayer: React.FC<ListeningPlayerProps> = ({
  audioUrl,
  listeningText,
  showResult = false,
  className = '',
}) => {
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState<0.75 | 1>(1);
  const [playCount, setPlayCount] = useState(0);
  const [transcriptOpen, setTranscriptOpen] = useState(showResult);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (showResult) {
      setTranscriptOpen(true);
    }
  }, [showResult]);

  const stopPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      utteranceRef.current = null;
      window.speechSynthesis.cancel();
    }
    setPlaying(false);
  };

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        utteranceRef.current = null;
        window.speechSynthesis.cancel();
      }
    };
  }, [audioUrl, listeningText]);

  const handleTogglePlay = () => {
    if (playing) {
      stopPlayback();
      return;
    }

    if (audioUrl) {
      let audio = audioRef.current;
      if (!audio || audio.src !== new URL(audioUrl, window.location.href).href) {
        audio = new Audio(audioUrl);
        audioRef.current = audio;
      }
      audio.playbackRate = rate;
      audio.onended = () => setPlaying(false);
      audio.onerror = () => setPlaying(false);
      setPlayCount((c) => c + 1);
      setPlaying(true);
      void audio.play().catch(() => setPlaying(false));
      return;
    }

    if (
      listeningText &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof window.SpeechSynthesisUtterance !== 'undefined'
    ) {
      window.speechSynthesis.cancel();
      const utterance = new window.SpeechSynthesisUtterance(listeningText);
      utterance.lang = 'en-US';
      utterance.rate = rate;
      const voice = window.speechSynthesis
        .getVoices()
        .find((v) => v.lang.toLowerCase().startsWith('en'));
      if (voice) utterance.voice = voice;
      utterance.onend = () => {
        if (utteranceRef.current === utterance) {
          utteranceRef.current = null;
          setPlaying(false);
        }
      };
      utterance.onerror = utterance.onend;
      utteranceRef.current = utterance;
      setPlayCount((c) => c + 1);
      setPlaying(true);
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleToggleRate = () => {
    const nextRate: 0.75 | 1 = rate === 1 ? 0.75 : 1;
    setRate(nextRate);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  };

  const hasAudioSource = Boolean(audioUrl || listeningText);
  if (!hasAudioSource) return null;

  return (
    <div
      className={`rounded-md border border-primary/35 bg-primary-container/45 dark:bg-dark-primary-container/50 p-4 space-y-3 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleTogglePlay}
            className="stationery-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold"
          >
            {playing ? (
              <Pause className="h-3.5 w-3.5" strokeWidth={1.5} />
            ) : (
              <Play className="h-3.5 w-3.5" strokeWidth={1.5} />
            )}
            <span>{playing ? '暂停播放' : '播放听力音频'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleRate}
            className="inline-flex items-center gap-1 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1.5 font-mono text-xs font-semibold text-on-surface dark:text-dark-on-surface hover:border-primary"
          >
            <Volume2 className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
            <span>{rate === 0.75 ? '0.75x 慢速' : '1.0x 常速'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-sm border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2 py-0.5 font-mono text-[11px] font-medium text-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            <Headphones className="h-3 w-3 text-primary" strokeWidth={1.5} />
            已播放 {playCount} 次
          </span>

          {listeningText && (
            <button
              type="button"
              onClick={() => setTranscriptOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md border border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-2.5 py-1 text-xs font-semibold text-on-surface-variant dark:text-dark-on-surface-variant hover:border-primary hover:text-on-surface"
            >
              <span>{transcriptOpen ? '收起听力原文' : '查看听力原文'}</span>
              {transcriptOpen ? (
                <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
            </button>
          )}
        </div>
      </div>

      {listeningText && (transcriptOpen || showResult) && (
        <div className="rounded-md border border-dashed border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface px-3.5 py-2.5 text-xs leading-relaxed text-on-surface dark:text-dark-on-surface">
          <span className="font-bold text-primary dark:text-highlighter">听力原文：</span>
          <span className="whitespace-pre-line">{listeningText}</span>
        </div>
      )}

      {listeningText && !transcriptOpen && !showResult && (
        <div className="hidden print:block rounded-md border border-dashed border-surface-border px-3.5 py-2.5 text-xs leading-relaxed text-on-surface">
          <span className="font-bold">听力原文：</span>
          <span className="whitespace-pre-line">{listeningText}</span>
        </div>
      )}
    </div>
  );
};

export default ListeningPlayer;
