import type { VoiceSettings } from '../types/navigation';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/** Play crisp acoustic navigation tones reminiscent of Huawei Watch / G Navigation cues. */
export function playNavigationChime(
  kind: 'right' | 'left' | 'arrive' | 'start',
  volume = 0.7,
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const gainLevel = Math.min(0.25, Math.max(0.03, volume * 0.22));

  const playTone = (freq: number, startOffset: number, duration: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + startOffset);
    gain.gain.setValueAtTime(0.0001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(gainLevel, now + startOffset + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.02);
  };

  if (kind === 'right') {
    playTone(740, 0, 0.14);
    playTone(987.77, 0.12, 0.18);
  } else if (kind === 'left') {
    playTone(987.77, 0, 0.14);
    playTone(740, 0.12, 0.18);
  } else if (kind === 'arrive') {
    playTone(587.33, 0, 0.16);
    playTone(880, 0.14, 0.16);
    playTone(1174.66, 0.28, 0.3);
  } else {
    playTone(659.25, 0, 0.14);
    playTone(880, 0.11, 0.2);
  }
}

/** Trigger watch-style haptic pattern (real Vibration API on mobile/watch + visual callback). */
export function triggerWatchHaptic(
  pattern: 'right' | 'left' | 'arrive' | 'start',
  enabled: boolean,
): void {
  if (!enabled || typeof navigator === 'undefined' || !('vibrate' in navigator)) {
    return;
  }
  try {
    if (pattern === 'right') {
      // Huawei GT Watch convention: 1 crisp pulse for right turn
      navigator.vibrate([120]);
    } else if (pattern === 'left') {
      // 2 short pulses for left turn
      navigator.vibrate([85, 70, 85]);
    } else if (pattern === 'arrive') {
      // 3 celebratory pulses on arrival
      navigator.vibrate([100, 70, 100, 70, 180]);
    } else {
      navigator.vibrate([60]);
    }
  } catch {
    // Ignore unsupported vibration environments
  }
}

/** Speak a turn-by-turn navigation instruction using Web Speech API (prioritizing Vietnamese voices). */
export function speakNavigation(
  text: string,
  settings: VoiceSettings,
  chimeKind?: 'right' | 'left' | 'arrive' | 'start',
): void {
  if (!settings.enabled) return;

  if (settings.chimesEnabled && chimeKind) {
    playNavigationChime(chimeKind, settings.volume);
  }

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = settings.language;
    utterance.rate = settings.rate;
    utterance.volume = settings.volume;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const langPrefix = settings.language.split('-')[0].toLowerCase();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase().replace('_', '-') === settings.language.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));

    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    const delay = settings.chimesEnabled && chimeKind ? 240 : 0;
    window.setTimeout(() => {
      window.speechSynthesis.speak(utterance);
    }, delay);
  } catch {
    // Fallback silently if browser restricts TTS before user gesture
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'SpeechRecognition' in window || 'webkitSpeechRecognition' in window
  );
}

/** Capture spoken Vietnamese/English destination name using Web Speech Recognition. */
export function startVoiceSearch(
  language: 'vi-VN' | 'en-US',
  onResult: (transcript: string) => void,
  onError: (message: string) => void,
  onEnd: () => void,
): () => void {
  const win = window as unknown as {
    SpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: ((event: { error: string }) => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
    };
    webkitSpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: ((event: { error: string }) => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
    };
  };

  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!Ctor) {
    onError('Trình duyệt hiện tại chưa hỗ trợ nhận diện giọng nói. Hãy nhập địa điểm bằng bàn phím.');
    onEnd();
    return () => {};
  }

  const recognition = new Ctor();
  recognition.lang = language;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript?.trim();
    if (transcript) {
      onResult(transcript);
    }
  };

  recognition.onerror = (event) => {
    if (event.error === 'not-allowed') {
      onError('Vui lòng cấp quyền micro để tìm kiếm bằng giọng nói.');
    } else if (event.error === 'no-speech') {
      onError('Chưa nghe thấy giọng nói. Vui lòng thử lại.');
    } else {
      onError('Không thể nhận diện giọng nói lúc này.');
    }
  };

  recognition.onend = () => {
    onEnd();
  };

  try {
    recognition.start();
  } catch {
    onError('Không thể khởi động micro.');
    onEnd();
  }

  return () => {
    try {
      recognition.stop();
    } catch {
      // Ignore stop errors
    }
  };
}
