import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Mic, RotateCcw, Square, X } from 'lucide-react';
import { getLanguageMeta } from '../i18n/languages';
import { api } from '../services/api';

const MAX_SECONDS = 29;
const WAVE_BAR_DELAYS = [0, 120, 240, 80, 320, 160, 40, 280, 140, 200, 60, 260];

export function VoiceRecorder({ language, t, onExtracted, onFallbackManual }) {
  const [status, setStatus] = useState('idle'); // idle | recording | transcribing | extracting | transcribed | error
  const [elapsed, setElapsed] = useState(0);
  const [autoDetect, setAutoDetect] = useState(false);
  const [transcriptInfo, setTranscriptInfo] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const cancelledRef = useRef(false);

  const langMeta = getLanguageMeta(language);

  useEffect(() => {
    return () => {
      cleanupRecording();
    };
  }, []);

  function cleanupRecording() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }

  async function processRecordedAudio(blob) {
    if (!blob || blob.size === 0) {
      setStatus('error');
      setErrorMsg('No audio was captured. Please hold and speak clearly.');
      return;
    }

    try {
      setStatus('transcribing');
      setErrorMsg('');
      const sttLang = autoDetect ? 'indic-auto' : language;
      const sttRes = await api.transcribeAudio(blob, sttLang);

      setTranscriptInfo({
        transcript: sttRes.transcript,
        detectedLanguage: sttRes.detected_language_code || sttRes.requested_language,
        model: sttRes.model,
      });

      setStatus('extracting');
      const extracted = await api.extractTransaction(sttRes.transcript, language);
      setStatus('transcribed');
      onExtracted(extracted);
    } catch (err) {
      console.error('[VoiceRecorder] Transcription/extraction failed:', err);
      setStatus('error');
      setErrorMsg(err?.message || t.voice.errorTitle);
    }
  }

  async function startRecording() {
    if (status === 'recording' || status === 'transcribing' || status === 'extracting') return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      setStatus('error');
      setErrorMsg(t.voice.micUnsupported);
      return;
    }

    cancelledRef.current = false;
    setErrorMsg('');
    setTranscriptInfo(null);
    setElapsed(0);
    chunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
      const mimeType = preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) || '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        cleanupRecording();
        if (cancelledRef.current) return;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        processRecordedAudio(blob);
      };

      recorder.start(250);
      setStatus('recording');

      const startedAt = Date.now();
      timerRef.current = setInterval(() => {
        const secs = Math.floor((Date.now() - startedAt) / 1000);
        setElapsed(secs);
        if (secs >= MAX_SECONDS) {
          stopRecording();
        }
      }, 250);
    } catch (err) {
      cleanupRecording();
      setStatus('error');
      if (err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        setErrorMsg(t.voice.micDenied);
      } else {
        setErrorMsg(err?.message || t.voice.micUnsupported);
      }
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      cleanupRecording();
    }
  }

  function cancelRecording() {
    cancelledRef.current = true;
    stopRecording();
    setStatus('idle');
    setElapsed(0);
    setErrorMsg('');
    setTranscriptInfo(null);
  }

  const isBusy = status === 'transcribing' || status === 'extracting';

  return (
    <section className="vk-card overflow-hidden rounded-2xl">
      <div className="flex flex-col gap-3 border-b border-[#EEF3F0] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base font-bold text-[#172033]">{t.voice.title}</h2>
          <p className="mt-0.5 text-xs text-[#64748B]">{t.voice.subtitle}</p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#172033]">
          <input
            type="checkbox"
            checked={autoDetect}
            onChange={(e) => setAutoDetect(e.target.checked)}
            disabled={status === 'recording' || isBusy}
            className="h-4 w-4 rounded border-[#CBD5E1] text-[#087F5B] focus:ring-[#087F5B]"
          />
          <span>{t.voice.autoDetectToggle}</span>
        </label>
      </div>

      {/* Signature Glowing Circular Voice Orb Stage */}
      <div className="bg-gradient-to-b from-[#F7F9F7] via-[#F2F8F4] to-white px-6 py-8">
        <div className="mx-auto flex max-w-xl flex-col items-center text-center">
          {status === 'recording' ? (
            <>
              <div className="relative flex items-center justify-center">
                <span
                  aria-hidden="true"
                  className="absolute h-32 w-32 rounded-full bg-[#D1FAE5] opacity-70 blur-md"
                />
                <button
                  type="button"
                  onClick={stopRecording}
                  aria-label={t.voice.stopRecording}
                  className="relative flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#E05252] to-[#B91C1C] text-white shadow-[0_12px_32px_-8px_rgba(224,82,82,0.55)] ring-4 ring-[#FEE2E2] transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E05252]"
                >
                  <Square className="h-8 w-8 fill-current" aria-hidden="true" />
                </button>
              </div>

              <p className="mt-5 font-display text-base font-bold text-[#172033]">
                {t.voice.recordingActive}
              </p>

              {/* Animated Waveform Bars */}
              <div
                aria-hidden="true"
                className="mt-3 flex h-7 items-center justify-center gap-1"
              >
                {WAVE_BAR_DELAYS.map((delay, idx) => (
                  <span
                    key={idx}
                    className="vk-wave-bar h-6 w-1 rounded-full bg-[#087F5B]"
                    style={{ animationDelay: `${delay}ms` }}
                  />
                ))}
              </div>

              <p className="mt-2 font-mono text-sm font-semibold text-[#64748B] tabular-nums">
                00:{String(elapsed).padStart(2, '0')} / 00:{MAX_SECONDS}
              </p>

              <div className="mt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={stopRecording}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#087F5B] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#064E3B]"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>{t.voice.stopRecording}</span>
                </button>
                <button
                  type="button"
                  onClick={cancelRecording}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5ECE8] bg-white px-4 py-2 text-xs font-semibold text-[#64748B] transition-colors hover:bg-[#F7F9F7] hover:text-[#172033]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.voice.cancelRecording}</span>
                </button>
              </div>
            </>
          ) : isBusy ? (
            <>
              <div className="relative flex items-center justify-center">
                <span
                  aria-hidden="true"
                  className="absolute h-28 w-28 rounded-full bg-[#D1FAE5] opacity-80 blur-md"
                />
                <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#087F5B] to-[#064E3B] text-white shadow-[0_14px_34px_-10px_rgba(8,127,91,0.5)]">
                  <Loader2 className="h-9 w-9 animate-spin" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-5 font-display text-base font-bold text-[#172033]">
                {t.voice.processing}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                {status === 'transcribing' ? t.voice.transcribing : t.voice.extracting}
              </p>
            </>
          ) : (
            <>
              <div className="relative flex items-center justify-center">
                <span
                  aria-hidden="true"
                  className="absolute h-28 w-28 rounded-full bg-[#D1FAE5] opacity-80 blur-md"
                />
                <button
                  type="button"
                  onClick={startRecording}
                  aria-label={t.voice.startRecording}
                  className="relative flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#087F5B] to-[#064E3B] text-white shadow-[0_14px_36px_-10px_rgba(8,127,91,0.55)] ring-4 ring-[#D1FAE5]/70 transition-all duration-150 hover:scale-105 hover:shadow-[0_18px_40px_-10px_rgba(8,127,91,0.65)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#087F5B]"
                >
                  <Mic className="h-9 w-9" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-5 font-display text-lg font-bold text-[#172033]">
                {t.voice.startRecording}
              </p>
              <p className="mt-1 text-xs font-medium text-[#64748B]">
                {autoDetect ? 'indic-auto' : `${langMeta.nativeName} · ${langMeta.name}`}
              </p>
            </>
          )}
        </div>

        {/* Recognized Transcript Display Panel */}
        {transcriptInfo ? (
          <div className="mx-auto mt-6 max-w-2xl rounded-2xl border border-[#D1FAE5] bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#087F5B]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.voice.transcribedTitle}</span>
              </span>
              <span className="font-mono text-[11px] text-[#64748B]">
                {transcriptInfo.model} · {transcriptInfo.detectedLanguage}
              </span>
            </div>
            <p className="mt-2 text-sm font-semibold text-[#172033]">
              “{transcriptInfo.transcript}”
            </p>
          </div>
        ) : null}

        {/* Error Display Panel */}
        {status === 'error' && errorMsg ? (
          <div
            role="alert"
            className="mx-auto mt-6 max-w-2xl rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#7F1D1D]"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#E05252]" aria-hidden="true" />
              <div className="flex-1">
                <p className="font-semibold text-[#991B1B]">{t.voice.errorTitle}</p>
                <p className="mt-1 text-xs text-[#7F1D1D]">{errorMsg}</p>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={cancelRecording}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#FCA5A5] bg-white px-3 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.voice.retryRecording}</span>
                  </button>
                  {onFallbackManual ? (
                    <button
                      type="button"
                      onClick={onFallbackManual}
                      className="inline-flex items-center rounded-lg bg-[#172033] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0F172A]"
                    >
                      {t.voice.useManualFallback}
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Language-Adapted Sample Voice Prompts */}
      <div className="border-t border-[#EEF3F0] bg-white px-6 py-4">
        <p className="text-xs font-semibold text-[#64748B]">{t.voice.samplePromptsTitle}</p>
        <ul className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
          {langMeta.prompts.map((promptText, idx) => (
            <li
              key={idx}
              className="rounded-xl border border-[#EEF3F0] bg-[#F7F9F7] px-3.5 py-2.5 text-xs font-medium text-[#172033]"
            >
              “{promptText}”
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default VoiceRecorder;
