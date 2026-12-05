import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Mic, Square } from 'lucide-react';
import type { Language, ListingDraft } from '../domain/types';
import { isLiveMode, services } from '../services';
import { ApiClientError } from '../services/live/liveServices';
import { PrimaryButton, SecondaryButton } from './Buttons';

type VoiceState = 'idle' | 'recording' | 'processing' | 'review' | 'error';

interface VoiceRecorderProps {
  language: Language;
  businessDate: string;
  onApplyDraft: (draft: ListingDraft) => void;
  autoOpenRecording?: boolean;
}

const MAX_RECORDING_MS = 60_000;

export function VoiceRecorder({
  language,
  businessDate,
  onApplyDraft,
}: VoiceRecorderProps) {
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [scenario, setScenario] = useState<'success_onion' | 'partial_tomato' | 'error_unclear'>('success_onion');
  const [draft, setDraft] = useState<ListingDraft | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const stopStream = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    mediaRecorderRef.current = null;
  };

  useEffect(() => () => stopStream(), []);

  const handleVoiceError = (err: unknown) => {
    if (err instanceof ApiClientError) {
      if (err.status === 429) {
        setErrorMsg(
          language === 'hi'
            ? 'अभी बहुत अधिक अनुरोध हैं (429)। कृपया नीचे फॉर्म में जानकारी खुद भरें।'
            : 'Too many voice requests (429). Please fill the form manually below.'
        );
      } else if (err.status === 504 || err.code === 'TIMEOUT' || err.code === 'AI_TIMEOUT') {
        setErrorMsg(
          language === 'hi'
            ? 'आवाज़ समझने में समय सीमा समाप्त हो गई। कृपया नीचे जानकारी खुद भरें।'
            : 'Voice processing timed out. Please fill the form manually below.'
        );
      } else {
        setErrorMsg(err.message);
      }
    } else if (err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
      setErrorMsg(
        language === 'hi'
          ? 'माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया नीचे फॉर्म में जानकारी खुद भरें।'
          : 'Microphone permission denied. Please fill the form manually below.'
      );
    } else {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : language === 'hi'
            ? 'आपकी आवाज़ ठीक से समझ नहीं आई। दोबारा बोलें या जानकारी खुद भरें।'
            : 'Could not understand audio clearly. Try again or fill manually.'
      );
    }
    setVoiceState('error');
  };

  const startRecording = async () => {
    setErrorMsg('');
    setDraft(null);

    if (isLiveMode && services.ai.transcribeAndExtractListing) {
      if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setErrorMsg(
          language === 'hi'
            ? 'इस ब्राउज़र में वॉइस रिकॉर्डिंग समर्थित नहीं है। कृपया नीचे जानकारी खुद भरें।'
            : 'Voice recording is not supported in this browser. Please fill the form manually below.'
        );
        setVoiceState('error');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        chunksRef.current = [];
        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };
        recorder.start();
        setVoiceState('recording');
        timerRef.current = window.setTimeout(() => {
          void stopAndProcess();
        }, MAX_RECORDING_MS);
      } catch (err) {
        stopStream();
        handleVoiceError(err);
      }
      return;
    }

    setVoiceState('recording');
  };

  const cancelRecording = () => {
    stopStream();
    chunksRef.current = [];
    setVoiceState('idle');
  };

  const stopAndProcess = async () => {
    setVoiceState('processing');
    try {
      if (isLiveMode && services.ai.transcribeAndExtractListing && mediaRecorderRef.current) {
        const recorder = mediaRecorderRef.current;
        const blob = await new Promise<Blob>((resolve) => {
          recorder.onstop = () => {
            resolve(new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' }));
          };
          recorder.stop();
        });
        stopStream();
        const result = await services.ai.transcribeAndExtractListing(blob, businessDate);
        setDraft(result);
        setVoiceState('review');
        onApplyDraft(result);
        return;
      }

      const result = await services.ai.extractListingFromVoice(scenario, businessDate);
      setDraft(result);
      setVoiceState('review');
      onApplyDraft(result);
    } catch (err) {
      stopStream();
      handleVoiceError(err);
    }
  };

  return (
    <section
      aria-label={isLiveMode ? 'Hindi voice listing' : 'Simulated Hindi voice listing'}
      className="rounded-[12px] border border-[#14532D] bg-[#EAF5E9] p-4 sm:p-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#14532D]">
            {isLiveMode
              ? language === 'hi'
                ? 'बोलकर जानकारी भरें (हिंदी वॉइस)'
                : 'Fill by Voice (Hindi)'
              : language === 'hi'
                ? 'बोलकर जानकारी भरें (AI डेमो)'
                : 'Fill by Voice (Simulated AI Demo)'}
          </h2>
          <p className="text-sm text-[#18221B] mt-0.5">
            {language === 'hi'
              ? 'जैसे बोलें: "मेरे पास 500 किलो प्याज है। 23 रुपये किलो में बेचना है। कल से उपलब्ध है।"'
              : 'Example Hindi prompt: "मेरे पास 500 किलो प्याज है। 23 रुपये किलो में बेचना है। कल से उपलब्ध है।"'}
          </p>
        </div>

        {voiceState === 'idle' || voiceState === 'review' || voiceState === 'error' ? (
          <PrimaryButton type="button" onClick={startRecording} className="shrink-0">
            <Mic className="h-5 w-5" aria-hidden="true" />
            <span>
              {isLiveMode
                ? language === 'hi'
                  ? 'बोलना शुरू करें'
                  : 'Start Recording'
                : language === 'hi'
                  ? 'बोलना शुरू करें'
                  : 'Start Voice Demo'}
            </span>
          </PrimaryButton>
        ) : voiceState === 'recording' ? (
          <button
            type="button"
            onClick={stopAndProcess}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-[8px] bg-[#B91C1C] text-white font-semibold hover:bg-[#991B1B] shrink-0 cursor-pointer"
          >
            <Square className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>{language === 'hi' ? 'रोकें और समझें' : 'Stop & Extract'}</span>
          </button>
        ) : null}
      </div>

      {!isLiveMode && (
        <div className="mt-3 pt-3 border-t border-[#14532D]/15 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-[#14532D]">
            {language === 'hi' ? 'डेमो आवाज़ नमूना:' : 'Simulated voice sample:'}
          </span>
          {[
            { id: 'success_onion' as const, labelHi: '500 किलो प्याज ₹23', labelEn: '500 kg Onion ₹23' },
            { id: 'partial_tomato' as const, labelHi: 'अधूरा (टमाटर 150 किलो)', labelEn: 'Partial (150 kg Tomato)' },
            { id: 'error_unclear' as const, labelHi: 'अस्पष्ट आवाज़ (Error)', labelEn: 'Unclear audio (Error)' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setScenario(item.id)}
              className={`px-2.5 py-1 rounded-full border font-semibold cursor-pointer ${
                scenario === item.id
                  ? 'bg-[#14532D] border-[#14532D] text-white'
                  : 'bg-white border-[#DFE7DD] text-[#18221B]'
              }`}
            >
              {language === 'hi' ? item.labelHi : item.labelEn}
            </button>
          ))}
        </div>
      )}

      {voiceState === 'recording' && (
        <div className="mt-3 rounded-[8px] bg-white border border-[#14532D]/30 p-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="h-3 w-3 rounded-full bg-[#B91C1C] animate-pulse" />
            <span className="text-sm font-semibold text-[#18221B]">
              {language === 'hi'
                ? 'सुन रहे हैं... बोलने के बाद "रोकें और समझें" दबाएँ।'
                : 'Listening... Press "Stop & Extract" when ready.'}
            </span>
          </div>
          <SecondaryButton type="button" onClick={cancelRecording} className="min-h-[40px] py-1.5 px-3 text-sm">
            {language === 'hi' ? 'रद्द करें' : 'Cancel'}
          </SecondaryButton>
        </div>
      )}

      {voiceState === 'processing' && (
        <div className="mt-3 rounded-[8px] bg-white border border-[#DFE7DD] p-3 text-sm font-semibold text-[#14532D]">
          {language === 'hi'
            ? 'आपकी जानकारी समझ रहे हैं...'
            : 'Processing Hindi speech into draft fields...'}
        </div>
      )}

      {voiceState === 'review' && draft && (
        <div className="mt-3 rounded-[8px] bg-white border border-[#15803D] p-3 space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#15803D]">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {language === 'hi'
                ? 'AI से भरा गया — कृपया नीचे भरी गई जानकारी जांचें और सही होने पर आगे बढ़ें'
                : 'Filled from AI draft — please review all fields below before submitting'}
            </span>
          </div>
          {draft.transcript && (
            <p className="text-xs text-[#66736A]">
              {language === 'hi' ? 'सुना गया:' : 'Transcript:'} "{draft.transcript}"
            </p>
          )}
          {draft.warnings.length > 0 && (
            <p className="text-xs font-semibold text-[#B45309]">{draft.warnings[0]}</p>
          )}
        </div>
      )}

      {voiceState === 'error' && (
        <div className="mt-3 rounded-[8px] bg-[#FEF2F2] border border-[#B91C1C] p-3 flex items-start gap-2 text-sm text-[#B91C1C]">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}
    </section>
  );
}
