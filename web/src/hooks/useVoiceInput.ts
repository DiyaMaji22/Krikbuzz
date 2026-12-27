import { useCallback, useEffect, useRef, useState } from "react";

interface SpeechRecognitionResultLike {
  readonly transcript: string;
}

interface SpeechRecognitionResultListItemLike {
  readonly isFinal?: boolean;
  readonly [index: number]: SpeechRecognitionResultLike | undefined;
}

interface SpeechRecognitionEventLike {
  readonly resultIndex?: number;
  readonly results: ArrayLike<SpeechRecognitionResultListItemLike | undefined>;
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort?(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function formatSpeechError(code: string): string | null {
  if (code === "aborted") return null;
  if (code === "no-speech") return "No speech heard — try again.";
  if (code === "not-allowed" || code === "service-not-allowed") {
    return "Microphone permission denied.";
  }
  if (code === "audio-capture") return "No microphone detected.";
  return `Voice input failed: ${code}`;
}

export interface UseVoiceInputOptions {
  lang?: string;
  interimResults?: boolean;
  onResult: (transcript: string, isFinal: boolean) => void;
  onError?: (message: string) => void;
  onStart?: () => void;
}

export function useVoiceInput({
  lang = "en-IN",
  interimResults = false,
  onResult,
  onError,
  onStart,
}: UseVoiceInputOptions) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onResultRef = useRef(onResult);
  const onErrorRef = useRef(onError);
  const onStartRef = useRef(onStart);

  onResultRef.current = onResult;
  onErrorRef.current = onError;
  onStartRef.current = onStart;

  const stop = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    recognition.stop();
    setListening(false);
  }, []);

  useEffect(() => {
    setSupported(getSpeechRecognitionCtor() !== null);
    return () => {
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      if (!recognition) return;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      if (typeof recognition.abort === "function") {
        recognition.abort();
      } else {
        recognition.stop();
      }
    };
  }, []);

  const toggle = useCallback(() => {
    if (listening && recognitionRef.current) {
      stop();
      return;
    }

    const Engine = getSpeechRecognitionCtor();
    if (!Engine) {
      onErrorRef.current?.("Voice input is not supported in this browser.");
      return;
    }

    const recognition = new Engine();
    recognition.lang = lang;
    recognition.interimResults = interimResults;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let combined = "";
      let allFinal = true;
      for (let i = 0; i < event.results.length; i += 1) {
        const item = event.results[i];
        const part = item?.[0]?.transcript;
        if (!part) continue;
        combined += (combined ? " " : "") + part.trim();
        if (item.isFinal === false) allFinal = false;
      }
      const transcript = combined.trim();
      if (!transcript) return;
      onResultRef.current(transcript, allFinal);
    };

    recognition.onerror = (event) => {
      setListening(false);
      recognitionRef.current = null;
      const msg = formatSpeechError(event.error);
      if (msg) onErrorRef.current?.(msg);
    };

    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    onStartRef.current?.();
    setListening(true);
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setListening(false);
      onErrorRef.current?.("Could not start microphone.");
    }
  }, [interimResults, lang, listening, stop]);

  return { supported, listening, toggle, stop };
}
