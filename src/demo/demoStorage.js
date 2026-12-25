const SETTINGS_KEY = "memory_forest_demo_settings_v1";
const SAVE_KEY = "memory_forest_demo_saves_v1";

export const MANUAL_SAVE_SLOTS = [1, 2, 3, 4, 5, 6];

export const DEFAULT_SETTINGS = {
  masterVolume: 80,
  musicVolume: 70,
  effectVolume: 80,
  fullscreen: false,

  autoSave: true,
  autoSaveInterval: 60,
  confirmOverwrite: true,

  controls: {
    up: "w",
    down: "s",
    left: "a",
    right: "d",
    run: "shift",
    interact: "e",
    pause: "escape",
  },
};

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error("저장 실패:", error);
    return false;
  }
}

// 설정 불러오기
export function loadSettings() {
  const saved =
    readJSON(SETTINGS_KEY, null) ||
    readJSON("memory-forest-settings", {}) ||
    {};

  return {
    ...DEFAULT_SETTINGS,
    ...saved,

    effectVolume:
      saved.effectVolume ??
      saved.sfxVolume ??
      DEFAULT_SETTINGS.effectVolume,

    autoSaveInterval:
      [30, 60, 120, 300].includes(Number(saved.autoSaveInterval))
        ? Number(saved.autoSaveInterval)
        : DEFAULT_SETTINGS.autoSaveInterval,

    confirmOverwrite: saved.confirmOverwrite !== false,

    controls: {
      ...DEFAULT_SETTINGS.controls,
      ...(saved.controls || {}),
    },
  };
}

// 설정 저장
export function saveSettings(settings) {
  const success = writeJSON(SETTINGS_KEY, settings);

  if (success && typeof window !== "undefined") {
    window.dispatchEvent(
      new Event("memory-forest-settings-changed")
    );
  }

  return success;
}

// 설정 초기화
export function resetSettings() {
  const settings = structuredClone(DEFAULT_SETTINGS);
  saveSettings(settings);
  return settings;
}

// 전체 저장 슬롯 조회
export function getSaveSlots() {
  const saved = readJSON(SAVE_KEY, {}) || {};

  return {
    ...Object.fromEntries(
      MANUAL_SAVE_SLOTS.map((slot) => [
        slot,
        saved[slot] || null,
      ])
    ),

    auto: saved.auto || null,
  };
}

// 게임 저장
export function saveGame(slot, gameState) {
  if (
    slot !== "auto" &&
    !MANUAL_SAVE_SLOTS.includes(Number(slot))
  ) {
    return false;
  }

  const saves = getSaveSlots();

  saves[slot] = {
    version: 1,
    savedAt: new Date().toISOString(),

    chapter: gameState.chapter || "프롤로그",
    scene: gameState.scene || "dream_start",

    player: gameState.player || {
      x: 385,
      y: 260,
    },

    inventory: gameState.inventory || [],
    flags: gameState.flags || {},
    playTime: gameState.playTime || 0,

    chaseActive: Boolean(gameState.chaseActive),

    ghostPosition: gameState.ghostPosition || {
      x: 380,
      y: 110,
    },

    guardActive: Boolean(gameState.guardActive),

    guardPosition: gameState.guardPosition || {
      x: 380,
      y: 120,
    },
  };

  return writeJSON(SAVE_KEY, saves);
}

// 게임 불러오기
export function loadGame(slot) {
  const saves = getSaveSlots();
  return saves[slot] || null;
}

// 저장 기록 삭제
export function deleteSave(slot) {
  if (
    slot !== "auto" &&
    !MANUAL_SAVE_SLOTS.includes(Number(slot))
  ) {
    return false;
  }

  const saves = getSaveSlots();
  saves[slot] = null;

  return writeJSON(SAVE_KEY, saves);
}

// 저장 날짜 표시
export function formatSaveDate(isoDate) {
  if (!isoDate) return "기록 없음";

  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) {
    return "날짜 확인 불가";
  }

  return date.toLocaleString("ko-KR");
}