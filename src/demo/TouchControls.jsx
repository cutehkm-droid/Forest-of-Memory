import { useEffect, useRef, useState } from "react";
import "./TouchControls.css";

export function useTouchDevice() {
  const detect = () => typeof window !== "undefined" &&
    (navigator.maxTouchPoints > 0 || window.matchMedia("(any-pointer: coarse)").matches);
  const [touch, setTouch] = useState(detect);
  useEffect(() => {
    const media = window.matchMedia("(any-pointer: coarse)");
    const update = () => setTouch(detect());
    media.addEventListener?.("change", update);
    window.addEventListener("resize", update);
    return () => {
      media.removeEventListener?.("change", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return touch;
}

const DIRECTIONS = ["arrowup", "arrowdown", "arrowleft", "arrowright"];

export default function TouchControls({ onMove, onRun, onInteract, onInventory, onPause }) {
  const joystick = useRef(null);
  const movePointer = useRef(null);
  const runPointer = useRef(null);
  const callbacks = useRef({ onMove, onRun });
  callbacks.current = { onMove, onRun };
  const [stick, setStick] = useState({ x: 0, y: 0 });
  const [running, setRunning] = useState(false);

  function clearMove() {
    movePointer.current = null;
    callbacks.current.onMove([]);
    setStick({ x: 0, y: 0 });
  }
  function clearRun() {
    runPointer.current = null;
    callbacks.current.onRun(false);
    setRunning(false);
  }
  useEffect(() => {
    const reset = () => { clearMove(); clearRun(); };
    const hidden = () => { if (document.hidden) reset(); };
    window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("blur", reset);
      document.removeEventListener("visibilitychange", hidden);
      callbacks.current.onMove([]);
      callbacks.current.onRun(false);
    };
  }, []);

  function move(event) {
    if (event.pointerId !== movePointer.current || !joystick.current) return;
    event.preventDefault();
    const rect = joystick.current.getBoundingClientRect();
    const radius = rect.width * 0.32;
    if (!radius) return;
    let x = (event.clientX - rect.left - rect.width / 2) / radius;
    let y = (event.clientY - rect.top - rect.height / 2) / radius;
    const length = Math.hypot(x, y);
    if (length > 1) { x /= length; y /= length; }
    setStick({ x: x * 76, y: y * 76 });
    const active = [y < -0.24, y > 0.24, x < -0.24, x > 0.24];
    onMove(DIRECTIONS.filter((_, i) => active[i]));
  }
  function startMove(event) {
    if (movePointer.current !== null) return;
    event.preventDefault();
    event.stopPropagation();
    movePointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    move(event);
  }
  function endMove(event) {
    if (event.pointerId === movePointer.current) clearMove();
  }
  function startRun(event) {
    if (runPointer.current !== null) return;
    event.preventDefault();
    event.stopPropagation();
    runPointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    onRun(true);
    setRunning(true);
  }
  function endRun(event) {
    if (event.pointerId === runPointer.current) clearRun();
  }
  function action(event, callback) {
    event.stopPropagation();
    clearMove();
    clearRun();
    callback();
  }
  return (
    <div className="mf-touch-controls">
      <div className="mf-touch-joystick" ref={joystick} role="group" aria-label="이동 조이스틱"
        onPointerDown={startMove} onPointerMove={move} onPointerUp={endMove}
        onPointerCancel={endMove} onLostPointerCapture={endMove}>
        <span className="mf-stick-up">▲</span><span className="mf-stick-down">▼</span>
        <span className="mf-stick-left">◀</span><span className="mf-stick-right">▶</span>
        <div className="mf-touch-knob" style={{ transform: `translate(calc(-50% + ${stick.x}%), calc(-50% + ${stick.y}%))` }} />
        <small>MOVE</small>
      </div>
      <div className="mf-touch-actions">
        <button type="button" className="mf-touch-button mf-touch-run" aria-pressed={running}
          onPointerDown={startRun} onPointerUp={endRun} onPointerCancel={endRun} onLostPointerCapture={endRun}>
          <strong>SHIFT</strong><span>달리기</span>
        </button>
        <button type="button" className="mf-touch-button mf-touch-inventory" onClick={e => action(e, onInventory)}>
          <strong>I</strong><span>가방</span>
        </button>
        <button type="button" className="mf-touch-button mf-touch-interact" onClick={e => action(e, onInteract)}>
          <strong>E</strong><span>조사</span>
        </button>
        <button type="button" className="mf-touch-button mf-touch-pause" onClick={e => action(e, onPause)}>
          <strong>☰</strong><span>메뉴</span>
        </button>
      </div>
    </div>
  );
}