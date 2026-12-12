import { useCallback, useEffect, useRef, useState } from 'react';
import { pickRecordingType } from './lib';

/** Long enough for a few transactions; keeps uploads small. */
export const MAX_RECORDING_SECONDS = 60;

export type RecorderStatus = 'idle' | 'recording' | 'denied' | 'unsupported';

export interface Recording {
  blob: Blob;
  mimeType: string;
}

const isRecordingSupported = () =>
  typeof window !== 'undefined' && 'MediaRecorder' in window && Boolean(navigator.mediaDevices?.getUserMedia);

/**
 * Records a voice note with the microphone. `start` asks for permission; `stop` hands the
 * recording to `onRecorded`; `cancel` throws it away. Stops by itself after a minute.
 */
export const useVoiceRecorder = (onRecorded: (recording: Recording) => void) => {
  const [status, setStatus] = useState<RecorderStatus>(() =>
    isRecordingSupported() ? 'idle' : 'unsupported',
  );
  const [seconds, setSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const keepRef = useRef(true);
  const onRecordedRef = useRef(onRecorded);
  useEffect(() => {
    onRecordedRef.current = onRecorded;
  });

  const finish = useCallback((keep: boolean) => {
    keepRef.current = keep;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }, []);

  const start = useCallback(async () => {
    if (!isRecordingSupported()) return setStatus('unsupported');
    const mimeType = pickRecordingType((type) => MediaRecorder.isTypeSupported(type));
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return setStatus('denied');
    }
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      recorderRef.current = null;
      setStatus('idle');
      const type = recorder.mimeType || mimeType || 'audio/webm';
      if (keepRef.current && chunks.length)
        onRecordedRef.current({ blob: new Blob(chunks, { type }), mimeType: type });
    };
    recorderRef.current = recorder;
    keepRef.current = true;
    setSeconds(0);
    recorder.start();
    setStatus('recording');
  }, []);

  // Tick the timer and stop at the limit.
  useEffect(() => {
    if (status !== 'recording') return;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = (Date.now() - startedAt) / 1000;
      setSeconds(elapsed);
      if (elapsed >= MAX_RECORDING_SECONDS) finish(true);
    }, 250);
    return () => window.clearInterval(timer);
  }, [status, finish]);

  // Never leave the microphone on after the dialog closes.
  useEffect(() => () => finish(false), [finish]);

  return { status, seconds, start, stop: () => finish(true), cancel: () => finish(false) };
};
