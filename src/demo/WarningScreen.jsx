
import { useEffect, useRef, useState } from "react";
import "./WarningScreen.css";

export default function WarningScreen({
  onConfirm,
  onBack,
}) {
  const [isLeaving, setIsLeaving] = useState(false);
  const timerRef = useRef(null);

  function startGame() {
    if (isLeaving) return;

    setIsLeaving(true);

    timerRef.current = window.setTimeout(() => {
      onConfirm();
    }, 1800);
  }

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape" && !isLeaving) {
        onBack();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isLeaving, onBack]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  return (
    <main className="mf-warning-screen">
      <section
        className={`mf-warning-content ${
          isLeaving ? "mf-warning-leaving" : ""
        }`}
        aria-labelledby="mf-warning-heading"
      >
        <div className="mf-warning-symbol" aria-hidden="true">
          ⚠
        </div>

        <p className="mf-warning-en">WARNING</p>

        <h1
          id="mf-warning-heading"
          className="mf-warning-title"
        >
          심약자 주의
        </h1>

        <div className="mf-warning-line" />

        <p className="mf-warning-description">
          본 게임에는 갑작스러운 놀람 연출,
          <br />
          추격 장면, 강한 소리,
          <br />
          깜빡이는 화면 및 심리적 불안을
          <br />
          유발할 수 있는 표현이 포함되어 있습니다.
        </p>

        <p className="mf-warning-message">
          어둠 속에서 마주하는 모든 기억을
          <br />
          끝까지 감당할 수 있습니까?
        </p>

        <div className="mf-warning-actions">
          <button
            type="button"
            className="mf-warning-start"
            onClick={startGame}
            disabled={isLeaving}
          >
            {isLeaving ? "기억 속으로..." : "계속 진행"}
          </button>

          <button
            type="button"
            className="mf-warning-back"
            onClick={onBack}
            disabled={isLeaving}
          >
            타이틀로 돌아가기
          </button>
        </div>

        <p className="mf-warning-footer">
          MEMORY FOREST — DEMO
        </p>
      </section>

      <div
        className={`mf-warning-fade ${
          isLeaving ? "mf-warning-fade-active" : ""
        }`}
        aria-hidden="true"
      />
    </main>
  );
}
