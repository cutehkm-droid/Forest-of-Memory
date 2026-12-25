import { useEffect, useRef, useState } from "react";
import "./GameIntro.css";

// ==========================================
// 기존 게임 시작 대사 유지
// ==========================================

const INTRO_LINES = [
  "……",
  "여긴…… 어디지?",
  "분명 집에 있었는데……",
  "……언니?",
  "누구야……?",
];

// 문장별 자동 재생 시간
const DURATIONS = [1800, 3000, 3500, 2800, 3500];

const FADE_DURATION = 500;
const END_DURATION = 1000;

// ==========================================
// 게임 시작 화면
// ==========================================

export default function GameIntro({ onComplete }) {
  const [index, setIndex] = useState(0);
  const [fading, setFading] = useState(false);
  const [ending, setEnding] = useState(false);

  const completeRef = useRef(onComplete);

  useEffect(() => {
    completeRef.current = onComplete;
  }, [onComplete]);

  // ==========================================
  // 완전 자동 재생
  // ==========================================

  useEffect(() => {
    const timers = [];

    let elapsed = 0;
    let cancelled = false;

    setIndex(0);
    setFading(false);
    setEnding(false);

    function schedule(callback, delay) {
      const timer = window.setTimeout(() => {
        if (!cancelled) {
          callback();
        }
      }, delay);

      timers.push(timer);
    }

    INTRO_LINES.forEach((_, lineIndex) => {

      // 현재 대사 표시
      schedule(() => {
        setIndex(lineIndex);
        setFading(false);
      }, elapsed);

      // 대사 유지
      elapsed += DURATIONS[lineIndex];

      // 대사 페이드아웃
      schedule(() => {
        setFading(true);
      }, elapsed);

      elapsed += FADE_DURATION;
    });

    // 마지막 대사 종료 및 암전
    schedule(() => {
      setEnding(true);
      setFading(true);
    }, elapsed);

    // 자동으로 본편 시작
    schedule(() => {
      if (typeof completeRef.current === "function") {
        completeRef.current();
      } else {
        console.error("GameIntro onComplete 연결 오류");
      }
    }, elapsed + END_DURATION);

    // 화면 종료 시 타이머 정리
    return () => {
      cancelled = true;

      timers.forEach((timer) => {
        window.clearTimeout(timer);
      });
    };

  }, []);

  // ==========================================
  // 기존 디자인 유지
  // ==========================================

  return (
    <main
      className={`mf-intro ${
        ending ? "mf-intro-ending" : ""
      }`}
    >
      <div className="mf-intro-center">

        <p className="mf-intro-label">
          기억의 숲
        </p>

        <p
          key={index}
          className={`mf-intro-dialogue ${
            fading ? "is-fading" : ""
          }`}
        >
          {INTRO_LINES[index]}
        </p>

        <p className="mf-intro-guide">
          {ending
            ? "기억의 숲으로..."
            : "MEMORY FOREST"}
        </p>

      </div>
    </main>
  );
}