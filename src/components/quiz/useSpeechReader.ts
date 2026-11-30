import { useCallback, useEffect, useRef, useState } from 'react';

export interface SpeechReaderState {
  readonly supported: boolean;
  readonly speaking: boolean;
  readonly speak: (text: string, lang: string) => void;
  readonly stop: () => void;
}

function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

/** Web Speech API read-aloud with clean fallback when unsupported. */
export function useSpeechReader(): SpeechReaderState {
  const [supported] = useState<boolean>(() => isSpeechSupported());
  const [speaking, setSpeaking] = useState(false);
  const activeRef = useRef<SpeechSynthesisUtterance | null>(null);

  const stop = useCallback(() => {
    if (!isSpeechSupported()) return;
    activeRef.current = null;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  const speak = useCallback((text: string, lang: string) => {
    if (!isSpeechSupported()) return;
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.9;
    const voice = window.speechSynthesis
      .getVoices()
      .find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase()));
    if (voice) utterance.voice = voice;
    utterance.onend = () => {
      if (activeRef.current === utterance) {
        activeRef.current = null;
        setSpeaking(false);
      }
    };
    utterance.onerror = utterance.onend;
    activeRef.current = utterance;
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }, []);

  useEffect(() => {
    return () => {
      if (isSpeechSupported()) {
        activeRef.current = null;
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return { supported, speaking, speak, stop };
}
