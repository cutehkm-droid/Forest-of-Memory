import { useCallback, useEffect, useRef, useState } from "react";
import DemoGame from "./demo/DemoGame";
import SettingsMenu from "./demo/SettingsMenu";
import SaveMenu from "./demo/SaveMenu";
import ContinueMenu from "./demo/ContinueMenu";
import WarningScreen from "./demo/WarningScreen";
import PrologueScreen from "./demo/PrologueScreen";
import GameIntro from "./demo/GameIntro";
import FirstRoom from "./demo/FirstRoom";
import { useSceneAudio, playEffect } from "./demo/gameAudio";
import { getSaveSlots } from "./demo/demoStorage";
import "./App.css";

function hasSavedGame() {
  try {
    const slots = getSaveSlots() ?? {};
    return [1, 2, 3, "auto"].some((id) => Boolean(slots[id]));
  } catch (error) {
    console.error("저장 기록 확인 오류:", error);
    return false;
  }
}

// 별도 키를 사용하므로 게임 슬롯을 삭제해도 크레딧은 유지됩니다.
const ENDING_CREDITS_KEY = "memory-forest:demo-completed:v1";
function readEndingUnlock() {
  try { return window.localStorage.getItem(ENDING_CREDITS_KEY) === "1"; }
  catch { return false; }
}

function EndingCredits({ onClose }) {
  const backRef = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    backRef.current?.focus();
    function onKey(event) {
      if (event.key === "Escape") { event.preventDefault(); onClose(); }
      if (event.key === "Tab") { event.preventDefault(); backRef.current?.focus(); }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (previous?.isConnected) previous.focus();
    };
  }, [onClose]);
  return (
    <div className="mf-ending-credits-overlay" role="dialog" aria-modal="true" aria-labelledby="mf-ending-credits-title">
      <section className="mf-ending-credits-panel">
        <header className="mf-ending-credits-header">
          <p>MEMORY FOREST / ENDING CREDITS</p>
          <h2 id="mf-ending-credits-title">기억의 숲</h2>
          <span>30분 체험판 · 엔딩 크레딧</span>
        </header>
        <div className="mf-creator-card">
          <div className="mf-creator-identity">
            <span className="mf-creator-kicker">CREATOR / SOLO PROJECT</span>
            <strong className="mf-creator-name">haim lee</strong>
            <span className="mf-creator-job">SOLO INDIE GAME DEVELOPER</span>
            <p>《기억의 숲》 개인 개발 프로젝트</p>
          </div>
          <div className="mf-creator-work">
            <span className="mf-creator-kicker">CREATIVE &amp; DEVELOPMENT</span>
            <p>기획 · 세계관 · 스토리</p>
            <p>게임 개발 · 프로그래밍</p>
            <p>그래픽 · UI · 연출</p>
            <p>사운드 · 효과음 구성</p>
          </div>
          <div className="mf-creator-future">
            <span>INDEPENDENT GAME STUDIO</span>
            <p>향후 1인 게임 스튜디오 설립 예정</p>
          </div>
        </div>
        <div className="mf-ending-credits-message">
          <p>잊혀진 기억의 끝까지 함께해 주셔서 감사합니다.</p>
          <p>진실은 아직 숲속에 잠들어 있습니다.</p>
          <strong>STEAM · 정식판 출시 예정</strong>
          <small>COMING SOON</small>
        </div>
        <button ref={backRef} type="button" onClick={onClose}>타이틀로 돌아가기</button>
      </section>
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState("title");
  useSceneAudio(screen === "demo" ? null : "title", false, screen === "demo");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [saveMenuOpen, setSaveMenuOpen] = useState(false);
  const [continueMenuOpen, setContinueMenuOpen] = useState(false);
  const [creditsUnlocked, setCreditsUnlocked] = useState(readEndingUnlock);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const unlockCredits = useCallback(() => {
    setCreditsUnlocked(true);
    try { window.localStorage.setItem(ENDING_CREDITS_KEY, "1"); }
    catch (error) { console.warn("엔딩 해금 상태 저장 실패:", error); }
  }, []);
  const closeCredits = useCallback(() => setCreditsOpen(false), []);
  useEffect(() => {
    const syncUnlock = (event) => {
      if (event.key === ENDING_CREDITS_KEY && event.newValue === "1") setCreditsUnlocked(true);
    };
    window.addEventListener("storage", syncUnlock);
    return () => window.removeEventListener("storage", syncUnlock);
  }, []);
  const [loadedSave, setLoadedSave] = useState(null);
  const [hasSave, setHasSave] = useState(hasSavedGame);
  const [gameId, setGameId] = useState(0);
  const [firstRoomData, setFirstRoomData] = useState(null);

  function refreshSaveRecords() { setHasSave(hasSavedGame()); }

  useEffect(() => {
    refreshSaveRecords();
    window.addEventListener("memory-forest-saves-changed", refreshSaveRecords);
    window.addEventListener("storage", refreshSaveRecords);
    return () => {
      window.removeEventListener("memory-forest-saves-changed", refreshSaveRecords);
      window.removeEventListener("storage", refreshSaveRecords);
    };
  }, [screen, saveMenuOpen, continueMenuOpen]);

  function closeAllMenus() {
    setSettingsOpen(false);
    setSaveMenuOpen(false);
    setContinueMenuOpen(false);
    setCreditsOpen(false);
  }

  function startNewGame() {
    playEffect("ui/ui-click.wav");
    setLoadedSave(null);
    setFirstRoomData(null);
    closeAllMenus();
    setScreen("warning");
  }
  function confirmWarning() { setScreen("prologue"); }
  function cancelWarning() { setScreen("title"); }
  function completePrologue() { setScreen("intro"); }
  function completeGameIntro() { setScreen("demo"); }
  function completeFirstRoom(roomData) {
    setFirstRoomData(roomData ?? null);
    setLoadedSave(null);
    setGameId((n) => n + 1);
    setScreen("demo");
  }
  function continueGame() {
    refreshSaveRecords();
    if (!hasSavedGame()) return;
    closeAllMenus();
    setContinueMenuOpen(true);
  }
  function loadSavedGame(save) {
    if (!save) return;
    playEffect("ui/ui-load.wav");
    setLoadedSave(save);
    setFirstRoomData(null);
    closeAllMenus();
    setGameId((n) => n + 1);
    setScreen("demo");
  }
  function returnToTitle() {
    setLoadedSave(null);
    setFirstRoomData(null);
    closeAllMenus();
    setScreen("title");
    refreshSaveRecords();
  }
  function openSaveMenu() {
    closeAllMenus();
    refreshSaveRecords();
    setSaveMenuOpen(true);
  }
  function closeSaveMenu() {
    setSaveMenuOpen(false);
    refreshSaveRecords();
  }
  function openSettings() {
    closeAllMenus();
    setSettingsOpen(true);
  }

  function openCredits() {
    if (!creditsUnlocked) return;
    closeAllMenus();
    playEffect("ui/ui-click.wav");
    setCreditsOpen(true);
  }

  if (screen === "warning") return <WarningScreen onConfirm={confirmWarning} onBack={cancelWarning} />;
  if (screen === "prologue") return <PrologueScreen onComplete={completePrologue} />;
  if (screen === "intro") return <GameIntro onComplete={completeGameIntro} />;
  if (screen === "firstRoom") return <FirstRoom onComplete={completeFirstRoom} />;
  if (screen === "demo") return (
    <DemoGame key={gameId} initialSave={loadedSave} firstRoomData={firstRoomData} onReturnToTitle={returnToTitle} onDemoComplete={unlockCredits} />
  );

  return (
    <main className={`mf-title${continueMenuOpen ? " mf-resume-scope" : ""}${creditsUnlocked ? " mf-credits-unlocked" : ""}`}>
      <svg className="mf-filter-defs" width="0" height="0" aria-hidden="true" focusable="false">
        <defs>
          <filter id="mf-memory-distortion" x="-12%" y="-25%" width="124%" height="150%">
            <feTurbulence type="fractalNoise" baseFrequency="0.009 0.026" numOctaves="2" seed="7" result="noise">
              <animate attributeName="baseFrequency" values="0.009 0.026;0.013 0.039;0.008 0.022;0.009 0.026" dur="8s" repeatCount="indefinite" />
            </feTurbulence>
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="5" xChannelSelector="R" yChannelSelector="G">
              <animate attributeName="scale" values="4;10;6;13;4" dur="9s" repeatCount="indefinite" />
            </feDisplacementMap>
          </filter>
        </defs>
      </svg>
      <div className="mf-forest-back" aria-hidden="true" />
      <div className="mf-forest-front" aria-hidden="true" />
      <div className="mf-fog mf-fog-one" aria-hidden="true" />
      <div className="mf-fog mf-fog-two" aria-hidden="true" />
      <div className="mf-red-glow" aria-hidden="true" />
      <div className="mf-title-vignette" aria-hidden="true" />
      <div className="mf-title-noise" aria-hidden="true" />
      <div className="mf-screen-glitch" aria-hidden="true" />
      <section className="mf-title-content">
        <p className="mf-title-sub">잊힌 기억이 흐르는 숲, 그 끝에서 당신을 기다립니다.</p>
        <div className="mf-title-heading-wrap">
          <h1 className="mf-haunted-title" aria-label="기억의 숲">
            <span className="mf-title-ghost" aria-hidden="true">기억의 숲</span>
          </h1>
        </div>
        <p className="mf-title-en">MEMORY FOREST</p>
        <div className="mf-title-divider" aria-hidden="true" />
        <nav className="mf-title-menu">
          <button type="button" onClick={startNewGame}>처음부터</button>
          <button type="button" onClick={continueGame} disabled={!hasSave} title={hasSave ? "가장 최근 저장에서 이어하기" : "저장된 게임 기록이 없습니다."}>이어하기</button>
          <button type="button" onClick={openSaveMenu}>저장 기록</button>
          <button type="button" onClick={openSettings}>설정</button>
          {creditsUnlocked && <button type="button" className="mf-ending-credits-menu-button" onClick={openCredits}>엔딩 크레딧</button>}
        </nav>
        <p className="mf-title-footer">
          30분 체험판 — <br />
          무료 체험판은 1탄의 내용의 프롤로그와 연관되어 있으며,<br />
          1탄의 본편을 구매하면 이어서 플레이할 수 있습니다.
        </p>
      </section>
      {creditsOpen && creditsUnlocked && <EndingCredits onClose={closeCredits} />}
      {settingsOpen && <SettingsMenu onClose={() => setSettingsOpen(false)} />}
      {saveMenuOpen && <SaveMenu onClose={closeSaveMenu} onLoad={loadSavedGame} />}
      {continueMenuOpen && (
        <ContinueMenu
          onClose={() => setContinueMenuOpen(false)}
          onLoad={loadSavedGame}
          onOpenRecords={openSaveMenu}
        />
      )}
    </main>
  );
}
