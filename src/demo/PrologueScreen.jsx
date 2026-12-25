import { useEffect, useRef, useState } from "react";
import { loadSettings } from "./demoStorage";
import "./PrologueScreen.css";

// ==========================================
// 기억의 숲 — 자동 재생 프롤로그
// ==========================================

const PROLOGUE_LINES = [
  "기억은 언제나 진실을 말하지 않는다.",
  "잊었다고 생각했던 그날의 밤.",
  "나는 분명 동생의 목소리를 들었다.",
  "하지만 그 목소리는...",
  "내가 기억하는 동생의 목소리가 아니었다.",
];

// 문장별 재생 시간

const DURATIONS = [
  4200,
  4000,
  4200,
  3500,
  5000,
];

const FADE_DURATION = 900;
const END_DURATION = 2200;

// ==========================================
// 영사기 효과음 생성
// ==========================================

function createProjectorAudio() {
  const AudioContextClass =
    window.AudioContext ||
    window.webkitAudioContext;

  if (!AudioContextClass) {
    return null;
  }

  const settings = loadSettings() ?? {};

  const master =
    Number(settings.masterVolume ?? 100) / 100;

  const effect =
    Number(settings.effectVolume ?? 100) / 100;

  const volume =
    Math.max(
      0,
      Math.min(1, master * effect)
    ) * 0.45;

  const context = new AudioContextClass();

  try {
    const buffer = context.createBuffer(
      1,
      context.sampleRate * 4,
      context.sampleRate
    );

    const data = buffer.getChannelData(0);

    for (let i = 0; i < data.length; i++) {
      const t = i / context.sampleRate;

      const noise = Math.random() * 2 - 1;

      // 영사기 모터 소리

      const motor =
        Math.sin(
          2 * Math.PI * 58 * t
        ) * 0.14;

      // 필름 회전 소리

      const pulse = Math.pow(
        Math.max(
          0,
          Math.sin(
            2 * Math.PI * 18 * t
          )
        ),
        12
      );

      // 기계 진동 소리

      const vibration =
        Math.sin(
          2 * Math.PI * 116 * t
        ) * 0.035;

      data[i] =
        motor +
        noise * (0.06 + 0.38 * pulse) +
        vibration;
    }

    const source =
      context.createBufferSource();

    const filter =
      context.createBiquadFilter();

    const gain =
      context.createGain();

    source.buffer = buffer;
    source.loop = true;

    filter.type = "lowpass";
    filter.frequency.value = 2600;

    gain.gain.setValueAtTime(
      0,
      context.currentTime
    );

    gain.gain.linearRampToValueAtTime(
      volume,
      context.currentTime + 0.8
    );

    source.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);

    source.start();

    context.resume().catch(() => {});

    return {
      context,
      source,
      filter,
      gain,
    };

  } catch (error) {
    context.close().catch(() => {});

    throw error;
  }
}

// ==========================================
// 프롤로그 컴포넌트
// ==========================================

export default function PrologueScreen({
  onComplete,
}) {

  const [lineIndex, setLineIndex] =
    useState(0);

  const [visible, setVisible] =
    useState(false);

  const [ending, setEnding] =
    useState(false);

  const audioRef = useRef(null);

  const completeRef = useRef(onComplete);

  const finishedRef = useRef(false);

  // ========================================
  // 최신 화면 전환 함수 유지
  // ========================================

  useEffect(() => {
    completeRef.current = onComplete;
  }, [onComplete]);

  // ========================================
  // 영사기 효과음 자동 재생
  // ========================================

  useEffect(() => {

    try {
      audioRef.current =
        createProjectorAudio();

    } catch (error) {
      console.warn(
        "영사기 효과음 재생 실패:",
        error
      );
    }

    // 브라우저 오디오 자동 재생 제한 대응

    function resumeAudio() {
      const audio = audioRef.current;

      if (
        audio &&
        audio.context.state === "suspended"
      ) {
        audio.context
          .resume()
          .catch(() => {});
      }
    }

    window.addEventListener(
      "pointerdown",
      resumeAudio
    );

    window.addEventListener(
      "keydown",
      resumeAudio
    );

    return () => {

      window.removeEventListener(
        "pointerdown",
        resumeAudio
      );

      window.removeEventListener(
        "keydown",
        resumeAudio
      );

      const audio = audioRef.current;

      audioRef.current = null;

      if (!audio) return;

      try {
        audio.source.stop();
      } catch {}

      try {
        audio.source.disconnect();
        audio.filter.disconnect();
        audio.gain.disconnect();
      } catch {}

      if (audio.context.state !== "closed") {
        audio.context
          .close()
          .catch(() => {});
      }
    };

  }, []);

  // ========================================
  // 프롤로그 완전 자동 재생
  // ========================================

  useEffect(() => {

    let elapsed = 0;

    let cancelled = false;

    const timers = [];

    finishedRef.current = false;

    setLineIndex(0);
    setVisible(false);
    setEnding(false);

    // 모든 자동 재생 시간 예약

    function schedule(callback, delay) {

      const timer = window.setTimeout(() => {

        if (!cancelled) {
          callback();
        }

      }, delay);

      timers.push(timer);
    }

    // ======================================
    // 다섯 문장 자동 재생
    // ======================================

    PROLOGUE_LINES.forEach((_, index) => {

      // 문장 자동 등장

      schedule(() => {

        setLineIndex(index);
        setVisible(true);

      }, elapsed + 100);

      elapsed += DURATIONS[index] + 100;

      // 문장 자동 사라짐

      schedule(() => {

        setVisible(false);

      }, elapsed);

      // 페이드아웃 시간

      elapsed += FADE_DURATION;
    });

    // ======================================
    // 마지막 문장 이후 암전
    // ======================================

    schedule(() => {

      setVisible(false);
      setEnding(true);

      // 영사기 효과음 서서히 종료

      try {
        const audio = audioRef.current;

        if (
          audio &&
          audio.context.state !== "closed"
        ) {

          const now =
            audio.context.currentTime;

          audio.gain.gain
            .cancelScheduledValues(now);

          audio.gain.gain
            .setTargetAtTime(
              0,
              now,
              0.35
            );
        }

      } catch (error) {

        console.warn(
          "영사기 종료 오류:",
          error
        );
      }

    }, elapsed);

    // ======================================
    // 프롤로그 종료 후 자동 화면 이동
    // ======================================

    schedule(() => {

      if (finishedRef.current) {
        return;
      }

      finishedRef.current = true;

      if (
        typeof completeRef.current === "function"
      ) {
        completeRef.current();
      } else {
        console.error(
          "프롤로그 onComplete 함수가 없습니다."
        );
      }

    }, elapsed + END_DURATION);

    // ======================================
    // 화면 종료 시 모든 타이머 정리
    // ======================================

    return () => {

      cancelled = true;

      timers.forEach((timer) => {
        window.clearTimeout(timer);
      });
    };

  }, []);

  // ========================================
  // 기존 프롤로그 화면 디자인
  // ========================================

  return (

    <main
      className={`mf-prologue-screen ${
        ending
          ? "mf-prologue-ending"
          : ""
      }`}
    >

      {/* 영사기 조명 */}

      <div
        className="mf-projector-light"
        aria-hidden="true"
      />

      {/* 오래된 필름 노이즈 */}

      <div
        className="mf-film-grain"
        aria-hidden="true"
      />

      {/* 필름 긁힘 효과 */}

      <div
        className="mf-film-scratches"
        aria-hidden="true"
      />

      {/* 왼쪽 필름 회전 */}

      <div
        className="mf-film-strip left"
        aria-hidden="true"
      />

      {/* 오른쪽 필름 회전 */}

      <div
        className="mf-film-strip right"
        aria-hidden="true"
      />

      {/* 화면 가장자리 어두운 효과 */}

      <div
        className="mf-film-vignette"
        aria-hidden="true"
      />

      {/* 프롤로그 본문 */}

      <div
        className="mf-prologue-content"
        aria-live="polite"
      >

        {/* 프롤로그 제목 */}

        <p className="mf-prologue-label">
          PROLOGUE
        </p>

        {/* 기존 프롤로그 대사 */}

        <p
          className={`mf-prologue-line ${
            visible
              ? "visible"
              : ""
          } ${
            lineIndex ===
            PROLOGUE_LINES.length - 1
              ? "last"
              : ""
          }`}
        >

          {PROLOGUE_LINES[lineIndex]}

        </p>

        {/* 자동 재생 진행 표시 */}

        <div
          className="mf-prologue-progress"
          aria-hidden="true"
        >

          {PROLOGUE_LINES.map((_, index) => (

            <span
              key={index}
              className={
                index <= lineIndex
                  ? "active"
                  : ""
              }
            />

          ))}

        </div>

        {/* 하단 문구 */}

        <p className="mf-prologue-hint">
          MEMORY FILM
        </p>

      </div>

      {/* 마지막 전체 화면 암전 */}

      <div
        className={`mf-prologue-fade ${
          ending ? "active" : ""
        }`}
        aria-hidden="true"
      />

    </main>
  );
}