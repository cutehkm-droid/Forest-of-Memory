
import { useEffect, useState } from "react";
import "./SettingsMenu.css";

import { loadSettings as readSettings, saveSettings, DEFAULT_SETTINGS } from "./demoStorage";

const CONTROL_LABELS = {
  up: "위로 이동",
  down: "아래로 이동",
  left: "왼쪽 이동",
  right: "오른쪽 이동",
  run: "달리기",
  interact: "조사 / 상호작용",
  pause: "일시정지",
};

function formatKey(key) {
  const names = {
    escape: "ESC",
    shift: "SHIFT",
    arrowup: "↑",
    arrowdown: "↓",
    arrowleft: "←",
    arrowright: "→",
    " ": "SPACE",
  };

  return names[key] || key.toUpperCase();
}

export default function SettingsMenu({ onClose }) {
  const [settings, setSettings] = useState(readSettings);
  const [waitingForKey, setWaitingForKey] = useState(null);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  function updateSetting(name, value) {
    setSettings((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function updateControl(action, key) {
    setSettings((previous) => ({
      ...previous,
      controls: {
        ...previous.controls,
        [action]: key,
      },
    }));
  }

  useEffect(() => {
    if (!waitingForKey) return;

    function handleKeyDown(event) {
      event.preventDefault();
      event.stopPropagation();

      const key = event.key.toLowerCase();

      // ESC를 누르면 변경 취소
      if (key === "escape") {
        setWaitingForKey(null);
        return;
      }

      updateControl(waitingForKey, key);
      setWaitingForKey(null);
    }

    window.addEventListener(
      "keydown",
      handleKeyDown,
      true
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown,
        true
      );
    };
  }, [waitingForKey]);

  useEffect(() => {
    const closeOnEscape = event => {
      if (event.key === "Escape" && !event.repeat && !waitingForKey) {
        event.preventDefault();
        event.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", closeOnEscape, true);
    return () => window.removeEventListener("keydown", closeOnEscape, true);
  }, [onClose, waitingForKey]);

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }

      updateSetting(
        "fullscreen",
        Boolean(document.fullscreenElement)
      );
    } catch (error) {
      console.error("전체 화면 전환 실패:", error);
    }
  }

  function resetSettings() {
    setSettings({
      ...DEFAULT_SETTINGS,
      controls: { ...DEFAULT_SETTINGS.controls },
    });
  }

  return (
    <div data-active-modal="true" className="mf-settings-overlay">
      <section
        className="mf-settings-panel"
        role="dialog"
        aria-modal="true"
        aria-label="게임 설정"
      >
        <header className="mf-settings-header">
          <div>
            <p className="mf-settings-kicker">
              MEMORY FOREST / SYSTEM
            </p>
            <h2>설정</h2>
          </div>

          <button
            type="button"
            className="mf-settings-close"
            onClick={onClose}
            aria-label="설정 닫기"
          >
            ×
          </button>
        </header>

        <div className="mf-settings-body">
          <div className="mf-settings-section">
            <h3>사운드</h3>

            {[
              ["masterVolume", "전체 음량"],
              ["musicVolume", "배경음악"],
              ["effectVolume", "효과음"],
            ].map(([key, label]) => (
              <div className="mf-settings-field" key={key}>
                <div className="mf-settings-field-head">
                  <label htmlFor={key}>{label}</label>
                  <span>{settings[key]}%</span>
                </div>

                <input
                  id={key}
                  type="range"
                  min="0"
                  max="100"
                  value={settings[key]}
                  onChange={(event) =>
                    updateSetting(
                      key,
                      Number(event.target.value)
                    )
                  }
                />
              </div>
            ))}
          </div>

          <div className="mf-settings-section">
            <h3>게임</h3>

            <div className="mf-settings-option">
              <span>자동 저장</span>

              <button
                type="button"
                className={
                  settings.autoSave
                    ? "mf-settings-toggle active"
                    : "mf-settings-toggle"
                }
                onClick={() =>
                  updateSetting(
                    "autoSave",
                    !settings.autoSave
                  )
                }
              >
                {settings.autoSave ? "ON" : "OFF"}
              </button>
            </div>

            <div className="mf-settings-option">
              <span>전체 화면</span>

              <button
                type="button"
                className={
                  settings.fullscreen
                    ? "mf-settings-toggle active"
                    : "mf-settings-toggle"
                }
                onClick={toggleFullscreen}
              >
                {settings.fullscreen ? "ON" : "OFF"}
              </button>
            </div>
          </div>

          <div className="mf-settings-section">
            <h3>조작 설정</h3>

            <div className="mf-settings-controls">
              {Object.entries(CONTROL_LABELS).map(
                ([action, label]) => (
                  <div
                    className="mf-settings-control"
                    key={action}
                  >
                    <span>{label}</span>

                    <button
                      type="button"
                      className={
                        waitingForKey === action
                          ? "mf-settings-key listening"
                          : "mf-settings-key"
                      }
                      onClick={() =>
                        setWaitingForKey(action)
                      }
                    >
                      {waitingForKey === action
                        ? "입력 대기..."
                        : formatKey(
                            settings.controls[action]
                          )}
                    </button>
                  </div>
                )
              )}
            </div>

            <p className="mf-settings-help">
              변경할 키를 누르면 저장됩니다.
              ESC는 변경 취소입니다.
            </p>
          </div>
        </div>

        <footer className="mf-settings-footer">
          <button
            type="button"
            className="mf-settings-reset"
            onClick={resetSettings}
          >
            기본값 복원
          </button>

          <button
            type="button"
            className="mf-settings-done"
            onClick={onClose}
          >
            확인
          </button>
        </footer>
      </section>
    </div>
  );
}
