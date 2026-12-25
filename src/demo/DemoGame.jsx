import { useSceneAudio, playEffect } from "./gameAudio";
import { useEffect, useRef, useState } from "react";
import TouchControls, { useTouchDevice } from "./TouchControls";

import {

  loadSettings,

  saveGame,

  getSaveSlots,

  deleteSave,

  formatSaveDate,

} from "./demoStorage";

import SettingsMenu from "./SettingsMenu";

import "./DemoGame.css";
import "./SaveMenu.css";

// ==========================================

// 기억의 숲 — 30분 데모 / 26단계 진행 UI 정리

// 22단계: 지하 보존 구역 — 동생의 마지막 기억

// ==========================================

const GAME_WIDTH = 1280;

const GAME_HEIGHT = 1080;

const ROOM_WIDTH = 800;

const ROOM_HEIGHT = 500;

const PLAYER_SIZE = 34; // 논리 충돌 좌표 유지, 렌더링만 확대
const INVENTORY_PAGE_SIZE = 12;
// 인벤토리 전용 효과음: 음원 파일 없이 Web Audio API로 생성합니다.
let inventorySoundContext = null;
function playInventorySound(kind = "select") {
  if (typeof window === "undefined") return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    const config = loadSettings();
    const master = Math.max(0, Math.min(100, Number(config.masterVolume ?? 100))) / 100;
    const effects = Math.max(0, Math.min(100, Number(config.effectVolume ?? 100))) / 100;
    const volume = master * effects * 0.24;
    if (!volume) return;

    if (!inventorySoundContext || inventorySoundContext.state === "closed") {
      inventorySoundContext = new AudioContextClass();
    }
    const context = inventorySoundContext;
    if (context.state === "suspended") context.resume().catch(() => {});
    const now = context.currentTime;
    const duration = kind === "pickupMemory" ? 0.56 : kind === "pickup" ? 0.3 :
      kind === "open" ? 0.29 : kind === "close" ? 0.23 : 0.085;
    const count = Math.ceil(context.sampleRate * duration);
    const buffer = context.createBuffer(1, count, context.sampleRate);
    const data = buffer.getChannelData(0);
    const isPaper = kind === "open" || kind === "close";
    for (let i = 0; i < count; i++) {
      const t = i / context.sampleRate;
      const progress = t / duration;
      const noise = Math.random() * 2 - 1;
      if (isPaper) {
        // 낡은 종이와 가방을 여닫는 듯한 바스락거림
        const scrape = Math.sin(2 * Math.PI * (kind === "open" ? 95 : 70) * t);
        data[i] = (noise * 0.82 + scrape * 0.18) *
          Math.pow(1 - progress, kind === "open" ? 1.3 : 2) *
          (0.55 + 0.45 * Math.sin(2 * Math.PI * 13 * t) ** 2);
      } else if (kind === "pickupMemory") {
        // 기억 조각 획득: 신비로운 두 음의 잔향
        data[i] = (Math.sin(2 * Math.PI * 523.25 * t) * 0.55 +
          Math.sin(2 * Math.PI * 783.99 * t) * 0.35) * Math.exp(-t * 5);
      } else if (kind === "pickup") {
        data[i] = (Math.sin(2 * Math.PI * 440 * t) * 0.65 +
          Math.sin(2 * Math.PI * 660 * t) * 0.25) * Math.exp(-t * 12);
      } else {
        // 선택/탭/페이지 이동: 짧은 클릭음
        data[i] = (noise * 0.38 + Math.sin(2 * Math.PI * 660 * t) * 0.62) * Math.exp(-t * 60);
      }
    }
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    filter.type = "lowpass";
    filter.frequency.value = isPaper ? 1800 : kind === "select" ? 2200 : 3300;
    gain.gain.value = volume * (kind === "select" ? 0.55 : 1);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
    source.start(now);
  } catch (error) {
    console.warn("인벤토리 효과음 재생 실패:", error);
  }
}


// 플레이어 전용 걷기 순서: 기본 자세 → 왼발 → 기본 자세 → 오른발
const PLAYER_WALK_FRAMES = [1, 2, 1, 3];

function playerFramePath(direction, frame) {
  // 업로드 원본의 down 02·03 이미지가 dawn으로 잘못 저장되어 있음.
  const assetDirection = direction === "down" && frame > 1 ? "dawn" : direction;
  return `/assets/characters/player_${assetDirection}_${String(frame).padStart(2, "0")}.png`;
}

const WALK_SPEED = 160;

const RUN_SPEED = 260;

const GHOST_SPEED = 95;

const GUARD_SPEED = 110;

const INTERACT_DISTANCE = 75;

const POSITIONS = {

  dream_start: { x: 385, y: 260 },

  hallway: { x: 380, y: 400 },

  classroom: { x: 380, y: 400 },

  closedExhibit: { x: 380, y: 405 },

  archiveRoom: { x: 385, y: 395 },

  oldStairwell: { x: 380, y: 405 },
  undergroundStorage: { x: 380, y: 380 },
  hiddenPassage: { x: 380, y: 405 },
  forgottenRoom: { x: 380, y: 400 },
  sealedMemoryRoom: { x: 380, y: 405 },

};

const ITEMS = {
  oldFilm: { id: "oldFilm", name: "낡은 필름", description: "꿈속의 방에서 발견한 필름. 폐쇄된 전시실의 장치에 맞을 것 같다." },
  finalMemoryNote: { id: "finalMemoryNote", name: "거울 속 마지막 단서", description: "경비복의 인물과 얼굴 없는 여자가 같은 날 그곳에 있었다. 정체는 아직 알 수 없다." },
  memoryFragment06: {
    id: "memoryFragment06", name: "기억 조각 06 — 바뀐 기억",
    description: "동생은 언니가 자신을 버리지 않았다고 말했다. 누군가 그날의 기억을 바꾸었다.",
  },
  guardIdentityClue: {
    id: "guardIdentityClue", name: "경비 근무 교대 기록",
    description: "10시 13분 경비 기록에 두 가지 필체가 겹쳐 있다. 경비복을 입은 자가 누구였는지는 불명확하다.",
  },

  memoryFragment05: {
    id: "memoryFragment05",
    name: "기억 조각 05 — 진짜 목소리",
    description: "가짜 목소리 속에서 떠올린 진짜 약속. '언니, 나를 잊지 마.'",
  },
  passageNote: {
    id: "passageNote",
    name: "통로 끝의 찢어진 쪽지",
    description: "'거울에 비친 얼굴을 믿지 마. 목소리가 같아도 그 애가 아니야.'",
  },
  memoryFragment04: {
    id: "memoryFragment04",
    name: "기억 조각 04 — 마지막 약속",
    description: "동생의 마지막 녹음이 담긴 기억 조각. '언니, 나를 잊지 마.'",
  },
  sealedStorageRecord: {
    id: "sealedStorageRecord",
    name: "봉인된 보존 구역 기록",
    description: "녹음 일자와 담당자 이름이 검게 지워져 있다. '보존 구역 출입 통제'라고 적혀 있다.",
  },

  classroomKey: {

    id: "classroomKey",

    name: "낡은 교실 열쇠",

    description: "손잡이에 '1-3'이라고 적힌 녹슨 열쇠.",

  },

  memoryFragment01: {

    id: "memoryFragment01",

    name: "기억 조각 01 — 동생의 약속",

    description:

      "동생의 목소리가 담긴 기억 조각. '언니, 나 혼자 두고 가지 마.'",

  },

  memoryFragment02: {

    id: "memoryFragment02",

    name: "기억 조각 02 — 사라진 아이",

    description: "영사기에 남은 기억. 봉인된 거울과 지워진 얼굴, 사라진 동생의 흔적이 남아 있다.",

  },



  memoryFragment03: {

    id: "memoryFragment03",

    name: "기억 조각 03 — 지워진 이름",

    description: "명부와 사진, 실종 기록을 맞춰 찾은 기억. 이름은 누군가 의도적으로 지웠다.",

  },

  stairwellKey: {

    id: "stairwellKey",

    name: "지하 계단 열쇠",

    description: "기록보관실 봉인 봉투에서 발견한 열쇠. 손잡이에 B1이 새겨져 있다.",

  },

  lastTrace: {

    id: "lastTrace",

    name: "동생의 마지막 행적 기록",

    description: "10시 13분, 동생은 폐쇄 전시실을 지나 지하 계단으로 향했다. 동행자의 이름은 지워져 있다.",

  },

  archiveKey: {

    id: "archiveKey",

    name: "기록보관실 열쇠",

    description: "조각상이 감춰둔 열쇠. 손잡이에 기록실이라는 글자가 있다.",

  },

  missingRecord: {

    id: "missingRecord",

    name: "동생의 실종 기록",

    description: "실종 일자: 19██년 10월 ██일. 마지막 목격 장소: 폐쇄된 전시실.",

  },

  exhibitDiary: {

    id: "exhibitDiary",

    name: "오래된 전시실 일기",

    description:

      "오래전 누군가가 쓴 일기. '그 아이는 전시실에 들어간 뒤 돌아오지 않았다.'",

  },

};

const FILM_SCENES = [
  {
    "title": "거울 속의 아이",
    "dialogue": "언니… 거울 속에 있는 건 정말 나일까?",
    "description": "어느 날부터 거울 속의 동생은 실제 모습과 다르게 움직이기 시작했다.",
    "image": "/assets/memories/film-scene-01.png"
  },
  {
    "title": "봉인된 거울",
    "dialogue": "언니, 나 여기 있어… 제발 나를 잊지 마.",
    "description": "봉인된 거울 너머에서 사라진 동생의 목소리가 들려왔다.",
    "image": "/assets/memories/film-scene-02.png"
  },
  {
    "title": "지워진 얼굴",
    "dialogue": "누군가 우리의 기억을 지우고 있어.",
    "description": "오래된 초상화에는 누군가 의도적으로 얼굴을 지운 흔적이 남아 있었다.",
    "image": "/assets/memories/film-scene-03.png"
  },
  {
    "title": "동생의 그림",
    "dialogue": "우리 영원히 함께하기로 약속했잖아.",
    "description": "어린 시절 동생이 그린 그림. 두 자매의 뒤에는 정체불명의 인물이 서 있었다.",
    "image": "/assets/memories/film-scene-04.png"
  },
  {
    "title": "마지막 자매 사진",
    "dialogue": "언니는 나를 버리지 않았어… 기억해 줘.",
    "description": "깨진 사진 속에 남아 있는 행복했던 순간. 잊혀진 기억의 진실이 조금씩 드러나기 시작한다.",
    "image": "/assets/memories/film-scene-05.png"
  }
];



// ==========================================

// 맵 데이터

// ==========================================

// 27단계 — 배경·오브젝트 이미지 경로 (이미지가 없어도 기존 CSS 배경 유지)
const ROOM_BACKGROUNDS = {
  dream_start: "/assets/rooms/dream-room.png",
  hallway: "/assets/rooms/hallway.png",
  classroom: "/assets/rooms/classroom.png",
  closedExhibit: "/assets/rooms/closed-exhibit.png",
  archiveRoom: "/assets/rooms/archive-room.png",
  oldStairwell: "/assets/rooms/old-stairwell.png",
  undergroundStorage: "/assets/rooms/underground-storage.png",
  hiddenPassage: "/assets/rooms/hidden-passage.png",
  forgottenRoom: "/assets/rooms/forgotten-room.png",
  sealedMemoryRoom: "/assets/rooms/sealed-memory-room.png",
};
const OBJECT_IMAGES = {
  oldLocker: "/assets/objects/old-locker.png",

  classroomDrawer: "/assets/objects/classroom-drawer.png",

  archiveCabinet: "/assets/objects/archive-cabinet.png",
  storageRecorder: "/assets/objects/storage-recorder.png",
  sealedMirror: "/assets/objects/memory-mirror.png",
};


const INSPECTION_IMAGES = {
  ...OBJECT_IMAGES,
  hallwayPhoto: "/assets/objects/hwaseon-erased-photo.png",
  exhibitPainting: "/assets/objects/torn-portrait.png",
  exhibitDiary: "/assets/objects/exhibit-diary.png",
  exhibitFilmProjector: "/assets/objects/film-projector.png",
  exhibitKeyBox: "/assets/objects/key-box.png",
  archiveMissingFile: "/assets/objects/missing-record.png",
  archivePhoto: "/assets/objects/torn-group-photo.png",
  archiveClock: "/assets/objects/hwaseon-portrait.png",
  archiveSecretDrawer: "/assets/objects/sealed-drawer.png",
  archiveTransferLog: "/assets/objects/transfer-log.png",
  archiveSealedEnvelope: "/assets/objects/sealed-envelope.png",
  storageDrawer: "/assets/objects/storage-drawer.png",
  passageMirror: "/assets/objects/cracked-mirror.png",
  forgottenDrawing: "/assets/objects/sister-drawing.png",
  forgottenRecorder: "/assets/objects/storage-recorder.png",
  forgottenGuardLog: "/assets/objects/guard-log.png",
  forgottenMemory: "/assets/objects/torn-memory-photo.png",
  sealedSistersPhoto: "/assets/objects/sisters-photo.png",
  sealedVoice: "/assets/objects/gramophone.png",
};

// 기존 public/assets 오브젝트/인벤토리 UI 리소스를 게임에 연결.
function SealedDrawerEvidence({ src, label = "봉인된 기록 서랍", fileName = "sealed-drawer.png" }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <span style={{ display: "grid", placeContent: "center", textAlign: "center", color: "#bba3c4", fontSize: 14, lineHeight: 1.5, overflowWrap: "anywhere" }}>
      이미지 파일 확인<br />{fileName}
    </span>
  ) : (
    <img src={src} alt={label} draggable={false} onError={() => setFailed(true)} />
  );
}

const ARCHIVE_DRAWER_IMAGES = {
  roster: "student-register.png",
  files: "old-documents.png",
  envelope: "sealed-envelope.png",
};

function ArchiveDrawerArt({ drawer, thumbnail = false }) {
  const [failed, setFailed] = useState(false);
  const file = ARCHIVE_DRAWER_IMAGES[drawer];
  const label = drawer === "roster" ? "학생 명부" : drawer === "files" ? "낡은 서류" : "봉인된 봉투";
  const icon = drawer === "roster" ? "▤" : drawer === "files" ? "▥" : "✉";
  return (
    <span className={thumbnail ? "mf-archive-v2-thumb" : "mf-archive-v2-art"}>
      {file && !failed ? (
        <img src={`/assets/objects/${file}`} alt={thumbnail ? "" : label} draggable={false} onError={() => setFailed(true)} />
      ) : (
        <><span aria-hidden="true" className="mf-archive-v2-fallback">{icon}</span>
        {!thumbnail && file && <small>이미지 파일 확인: {file}</small>}</>
      )}
    </span>
  );
}

const ITEM_IMAGES = {
  oldFilm: "old-film.png",
  classroomKey: "classroom-key.png",
  archiveKey: "archive-key.png",
  stairwellKey: "b1-stairwell-key.png",
  memoryFragment01: "memory-fragment-01.png",
  memoryFragment02: "memory-fragment-02.png",
  memoryFragment03: "memory-fragment-03.png",
  memoryFragment04: "memory-fragment-04.png",
  memoryFragment05: "memory-fragment-05.png",
  memoryFragment06: "memory-fragment-06.png",
  passageNote: "transfer-log.png",
  guardIdentityClue: "guard-log.png",
  sealedStorageRecord: "sealed-envelope.png",
  finalMemoryNote: "sisters-photo.png",
  lastTrace: "last-trace-record.png",
  missingRecord: "missing-record.png",
  exhibitDiary: "exhibit-diary.png",
};
function getItemCategory(item) {
  if (/^memoryFragment/.test(item.id)) return "memories";
  if (/Key$/.test(item.id)) return "keys";
  if (/film/i.test(item.id)) return "materials";
  return "documents";
}
function InventoryGlyph({ kind }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" };
  const paths = {
    all: <><rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/></>,
    keys: <><circle cx="8" cy="9" r="4"/><path d="M11 12l9 9m-4-4 2-2m-5-1 2-2"/></>,
    documents: <><path d="M6 3h9l4 4v14H6z"/><path d="M15 3v5h4M9 12h7M9 16h7"/></>,
    memories: <><path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/><circle cx="12" cy="12" r="2"/></>,
    materials: <><path d="M7 3h10l2 5-7 13L5 8zM5 8h14M9 3l3 5 3-5"/></>,
    empty: <><path d="M4 8h16v12H4zM7 8V5h10v3M8 13h8M10 16h4"/></>,
  };
  return <svg className="mf-inventory-glyph" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" {...common}>{paths[kind] || paths.documents}</svg>;
}

function InventoryItemArt({ item }) {
  const [failed, setFailed] = useState(false);
  const memory = getItemCategory(item) === "memories";
  const file = ITEM_IMAGES[item.id];
  return <span className={`mf-item-art ${memory ? "mf-item-art-gem" : ""}`}>
    {file && !failed ? <img src={`/assets/objects/${file}`} alt={item.name} draggable="false" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", objectPosition: "center" }} onError={() => setFailed(true)} /> : memory ? (
      <svg viewBox="0 0 80 80" aria-hidden="true" className="mf-gem-fallback">
        <path d="M40 4 65 25 59 51 40 76 21 51 15 25Z" fill="#a779ed" stroke="#f0d7ff" strokeWidth="1.5"/>
        <path d="M40 4 40 34 15 25Z" fill="#f6dcff"/><path d="M40 4 65 25 40 34Z" fill="#a1caff"/>
        <path d="M15 25 40 34 21 51Z" fill="#d49bff"/><path d="M65 25 40 34 59 51Z" fill="#7b8dff"/>
        <path d="M21 51 40 34 40 76Z" fill="#8d59db"/><path d="M59 51 40 34 40 76Z" fill="#dcaaff"/>
        <path d="M40 4 40 34 40 76 M15 25 40 34 65 25" stroke="#fff" strokeOpacity=".75" fill="none"/>
      </svg>
    ) : <InventoryGlyph kind={getItemCategory(item)} />}
    {memory && <><i className="mf-gem-star mf-gem-star-a" aria-hidden="true">✦</i><i className="mf-gem-star mf-gem-star-b" aria-hidden="true">✦</i></>}
  </span>;
}

// 대화창 전용: 투명 여백을 제외한 캐릭터의 상반신을 표시합니다.
function fitDialoguePortrait(event) {
  const img = event.currentTarget;
  const frame = img.parentElement;
  if (!frame || !img.naturalWidth || !img.naturalHeight) return;
  try {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const ratio = Math.min(1, 256 / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * ratio));
    canvas.height = Math.max(1, Math.round(h * ratio));
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let left = canvas.width, right = -1, top = canvas.height, bottom = -1;
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        if (data[(y * canvas.width + x) * 4 + 3] < 32) continue;
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
    }
    if (right < left || bottom < top) return;
    const x0 = Math.max(0, left - 1) * w / canvas.width;
    const x1 = Math.min(canvas.width, right + 2) * w / canvas.width;
    const y0 = Math.max(0, top - 1) * h / canvas.height;
    const y1 = Math.min(canvas.height, bottom + 2) * h / canvas.height;
    const cropH = (y1 - y0) * 0.50;
    const fw = frame.clientWidth;
    const fh = frame.clientHeight;
    if (!fw || !fh || !cropH) return;
    const scale = Math.min(fw * 0.96 / (x1 - x0), (fh - 6) / cropH);
    img.style.setProperty("--mf-portrait-w", `${w * scale}px`);
    img.style.setProperty("--mf-portrait-h", `${h * scale}px`);
    img.style.setProperty("--mf-portrait-x", `${(fw - (x0 + x1) * scale) / 2}px`);
    img.style.setProperty("--mf-portrait-y", `${fh - (y0 + cropH) * scale}px`);
    img.style.setProperty("--mf-portrait-clip", `${100 * (1 - (y0 + cropH) / h)}%`);
  } catch {
    // 이미지 픽셀을 읽을 수 없는 경우에도 CSS 기본 상반신 표시를 유지합니다.
  }
}

function formatDialogueLines(text) {
  if (typeof text !== "string") return text;
  // 문장 종결 뒤에서만 줄을 나누고 원본 메시지/진행 조건은 변경하지 않습니다.
  return text.replace(/([가-힣][.!?。！？]+[’”'"]?)[ \t]+(?=\S)/g, "$1\n");
}

const INVENTORY_TABS = [
  ["all", "전체"],
  ["keys", "열쇠"],
  ["documents", "기록"],
  ["memories", "기억"],
  ["materials", "재료"],
];

const MAPS = {

  dream_start: [

    {

      id: "bed",

      name: "침대",

      x: 90,

      y: 85,

      width: 150,

      height: 95,

      solid: true,

      message: "익숙한 침대다. 하지만 오늘은 이상하게 낯설다.",

    },

    {

      id: "desk",

      name: "책상",

      x: 550,

      y: 90,

      width: 130,

      height: 75,

      solid: true,

      message: "책상 위에 어린 시절의 나와 동생이 함께 찍은 사진이 놓여 있다.\n두 자매의 손이 꼭 맞잡혀 있다.",

    },

    {

      id: "mirror",

      name: "창문",

      x: 355,

      y: 65,

      width: 85,

      height: 45,

      solid: true,

      message: "창문 속의 내가 조금 이상하게 비추는 것 같다.",

    },

    {

      id: "door",

      name: "문",

      x: 350,

      y: 420,

      width: 100,

      height: 45,

      solid: false,

      message: "문 너머에서 누군가 나를 부른다.",

    },

  ],

  hallway: [

    {

      id: "hallwayPhoto",

      name: "오래된 누군가의 사진",

      x: 110,

      y: 100,

      width: 85,

      height: 55,

      solid: true,

      message:

        "오래된 사진 속에 낯선 여성 한 명이 있다.\n누군가 얼굴만 검게 지워 놓았다.\n대체 누구의 사진일까?",

    },

    {

      id: "hallwayLight",

      name: "깜빡이는 전등",

      x: 355,

      y: 85,

      width: 90,

      height: 35,

      solid: false,

      message: "지직…… 전등이 불규칙하게 깜빡인다.",

    },

    {

      id: "oldLocker",

      name: "낡은 사물함",

      x: 115,

      y: 164,

      width: 80,

      height: 55,

      solid: true,

      message: "오래된 사물함이다.",

    },

    {

      id: "lockedClassroom",

      name: "1-3 교실",

      x: 590,

      y: 115,

      width: 110,

      height: 80,

      solid: true,

      message: "교실 문이 잠겨 있다.",

    },

    {

      id: "hallwayShadow",

      name: "복도 끝",

      x: 335,

      y: 215,

      width: 130,

      height: 45,

      solid: false,

      message: "복도 끝에서 누군가 나를 바라보고 있다.",

    },

    {

      id: "stairwellDoor",

      name: "지하로 내려가는 문",

      x: 695, y: 166, width: 70, height: 65, solid: true,

      requiresLastTrace: true,

      message: "B1이라고 적힌 낡은 철문이다.",

    },

    {

      id: "archiveDoor",

      name: "기록보관실 문",

      x: 40, y: 166, width: 70, height: 65, solid: true,

      requiresGuardEscape: true,

      message: "기록보관실 문은 잠겨 있다.",

    },

    {

      id: "exhibitNotice",

      name: "낡은 안내문",

      x: 250,

      y: 105,

      width: 65,

      height: 65,

      solid: true,

      requiresChase: true,

      message: "안내문에는 '폐쇄된 전시실'이라고 적혀 있다.",

    },

    {

      id: "closedExhibitDoor",

      name: "폐쇄된 전시실",

      x: 495,

      y: 142,

      width: 90,

      height: 45,

      solid: true,

      requiresChase: true,

      message: "오랫동안 열리지 않은 전시실 문이다.",

    },

  ],

  classroom: [

    {

      id: "classroomBlackboard",

      name: "칠판",

      x: 260,

      y: 65,

      width: 280,

      height: 65,

      solid: true,

      message: "칠판에 붉은 숫자 '1'이 적혀 있다.",

    },

    {

      id: "classroomDesk1",

      name: "첫 번째 책상",

      x: 135,

      y: 205,

      width: 110,

      height: 65,

      solid: true,

      message: "책상에 숫자 '3'이 새겨져 있다.",

    },

    {

      id: "classroomDesk2",

      name: "두 번째 책상",

      x: 535,

      y: 205,

      width: 110,

      height: 65,

      solid: true,

      message: "책상 아래에서 숫자 '7'을 발견했다.",

    },

    {

      id: "classroomDrawer",

      name: "잠긴 서랍",

      x: 105,

      y: 120,

      width: 110,

      height: 55,

      solid: true,

      message: "숫자 세 자리를 입력하는 자물쇠가 있다.",

    },

    {

      id: "classroomWindow",

      name: "교실 창문",

      x: 665,

      y: 75,

      width: 75,

      height: 115,

      solid: true,

      message: "창밖에는 아무것도 보이지 않는다.",

    },

    {

      id: "classroomExit",

      name: "복도로 나가는 문",

      x: 350,

      y: 425,

      width: 100,

      height: 40,

      solid: false,

      message: "복도로 돌아갈 수 있다.",

    },

  ],

  closedExhibit: [

    {

      id: "exhibitPainting",

      name: "찢어진 초상화",

      x: 95,

      y: 95,

      width: 130,

      height: 110,

      solid: true,

      message:

        "그림 속 두 아이 중 한 명의 얼굴이 찢겨 있다. 찢어진 자국이 이상하게 낯익다.",

    },

    {

      id: "exhibitDisplay",

      name: "유리 진열장",

      x: 310,

      y: 130,

      width: 180,

      height: 95,

      solid: true,

      message:

        "진열장 안에는 오래된 교복과 이름표가 있다. 이름표의 글씨는 지워져 있다.",

    },

    {

      id: "exhibitDiary",

      name: "오래된 일기",

      x: 565,

      y: 270,

      width: 110,

      height: 70,

      solid: true,

      message: "먼지 쌓인 일기장이 놓여 있다.",

    },

    {

      id: "exhibitFilmProjector",

      name: "낡은 영사기",

      x: 315,

      y: 65,

      width: 155,

      height: 55,

      solid: true,

      message: "필름을 넣을 수 있는 오래된 영사기다.",

    },

    {

      id: "exhibitKeyBox",

      name: "경비의 열쇠 보관함",

      x: 100, y: 295, width: 95, height: 65, solid: true,

      requiresGuardEscape: true,

      message: "벽에 달린 오래된 열쇠 보관함이다.",

    },

    {

      id: "exhibitExit",

      name: "복도로 나가는 문",

      x: 350,

      y: 425,

      width: 100,

      height: 40,

      solid: false,

      message: "복도로 돌아갈 수 있다.",

    },

  ],

  archiveRoom: [

    {

      id: "archiveCabinet", name: "학생 명부 보관함",

      x: 100, y: 90, width: 150, height: 105, solid: true,

      message: "오래된 학생 명부에 동생의 이름이 검게 칠해져 있다.",

    },

    {

      id: "archiveMissingFile", name: "실종 사건 기록",

      x: 520, y: 115, width: 145, height: 90, solid: true,

      message: "실종 사건 파일이 놓여 있다.",

    },

    {

      id: "archiveClock", name: "정체불명의 초상화",

      x: 335, y: 65, width: 100, height: 60, solid: true,

      message: "본 적 없는 인물의 초상화다. 뒷면에 희미한 글씨가 남아 있다.",

    },

    {

      id: "archivePhoto", name: "찢어진 단체 사진",

      x: 160, y: 290, width: 105, height: 75, solid: true,

      message: "사진 뒷면에는 '우리는 그날 둘이 아니었다'라고 쓰여 있다.",

    },

    {

      id: "archiveSecretDrawer", name: "봉인된 기록 서랍",

      x: 560, y: 315, width: 120, height: 70, solid: true,

      message: "숫자 세 자리를 입력하는 오래된 잠금장치다.",

    },

    {

      id: "archiveTransferLog", name: "이관 대장",

      x: 295, y: 230, width: 110, height: 65, solid: true,

      requiresSecretDrawer: true,

      message: "10시 13분에 지하 구역으로 이동한 기록이 있다.",

    },

    {

      id: "archiveSealedEnvelope", name: "봉인된 봉투",

      x: 475, y: 240, width: 85, height: 55, solid: true,

      requiresSecretDrawer: true,

      message: "봉투 겉면에 B1이라고 적혀 있다.",

    },

    {

      id: "archiveExit", name: "복도로 나가는 문",

      x: 350, y: 425, width: 100, height: 40, solid: false,

      message: "복도로 돌아갈 수 있다.",

    },

  ],

  sealedMemoryRoom: [
    { id: "sealedExit", name: "기억의 방 출구", x: 350, y: 425, width: 100, height: 40, solid: false, message: "기억의 방을 나간다." },
    { id: "sealedSistersPhoto", name: "자매의 사진", x: 110, y: 105, width: 145, height: 105, solid: true, message: "두 자매의 손이 꼭 맞잡혀 있다." },
    { id: "sealedVoice", name: "낡은 축음기", x: 560, y: 115, width: 130, height: 90, solid: true, message: "알 수 없는 목소리가 들린다." },
    { id: "sealedMirror", name: "기억의 거울", x: 315, y: 95, width: 165, height: 120, solid: true, message: "거울 너머에서 동생의 목소리가 들린다." },
  ],
  forgottenRoom: [
    { id: "forgottenExit", name: "숨겨진 통로로 돌아가기", x: 350, y: 425, width: 100, height: 40, solid: false, message: "숨겨진 통로로 돌아간다." },
    { id: "forgottenDrawing", name: "동생의 낡은 그림", x: 100, y: 110, width: 145, height: 95, solid: true, message: "그림에는 손을 꼭 잡은 자매가 있다. 뒤에는 얼굴이 지워진 사람이 서 있다." },
    { id: "forgottenRecorder", name: "남겨진 녹음 기록", x: 330, y: 100, width: 145, height: 75, solid: true, message: "낡은 녹음기에는 그날의 목소리가 남아 있다." },
    { id: "forgottenGuardLog", name: "경비 교대 기록", x: 555, y: 235, width: 125, height: 75, solid: true, message: "10시 13분 경비 근무 기록에 이상한 수정 흔적이 있다." },
    { id: "forgottenMemory", name: "찢어진 기억의 사진", x: 310, y: 275, width: 150, height: 85, solid: true, message: "사진에 손을 대자 잊었던 기억이 떠오른다." },
    { id: "forgottenFinalDoor", name: "봉인된 마지막 문", x: 570, y: 85, width: 130, height: 100, solid: true, message: "문 너머에서 물소리와 발소리가 들린다." },
  ],
  hiddenPassage: [
    { id: "passageEntrance", name: "보존 구역으로 돌아가기", x: 350, y: 425, width: 100, height: 40, solid: false, message: "보존 구역으로 돌아갈 수 있다." },
    { id: "passageWallNote", name: "벽의 낙서", x: 95, y: 120, width: 130, height: 75, solid: true, message: "'언니, 목소리를 믿지 마.' 익숙한 필체다." },
    { id: "passageMirror", name: "금이 간 거울", x: 325, y: 85, width: 130, height: 75, solid: true, message: "거울 속에 얼굴 없는 여자가 서 있다." },
    { id: "passageVoice", name: "어둠 속 목소리", x: 545, y: 235, width: 145, height: 80, solid: false, message: "'언니, 나 여기 있어. 어서 와.'" },
    { id: "passageEndDoor", name: "통로 끝의 잠긴 문", x: 570, y: 85, width: 120, height: 95, solid: true, message: "문 너머에서 물방울 떨어지는 소리가 난다." },
  ],
  oldStairwell: [

    {

      id: "stairwellPlaque", name: "지하 안내판",

      x: 100, y: 95, width: 150, height: 90, solid: true,

      message: "B1 — 보존 구역. 오래전에 출입이 통제된 장소다.",

    },

    {

      id: "stairwellFootprints", name: "작은 발자국",

      x: 335, y: 210, width: 130, height: 65, solid: false,

      message: "먼지 위에 어린아이의 발자국이 남아 있다. 발자국은 아래층으로 이어진다.",

    },

    {

      id: "stairwellGate", name: "지하 철문",

      x: 570, y: 100, width: 130, height: 105, solid: true,

      message: "철문 너머에서 익숙한 목소리가 들린다. '언니…… 여기까지 왔구나.'",

    },

    {

      id: "stairwellExit", name: "복도로 돌아가기",

      x: 350, y: 425, width: 100, height: 40, solid: false,

      message: "다시 복도로 올라갈 수 있다.",

    },

  ],


  undergroundStorage: [
    { id: "storageEntrance", name: "지하 계단으로 돌아가는 문", x: 350, y: 425, width: 100, height: 40, solid: false, message: "지하 계단으로 돌아간다." },
    { id: "storageFootprints", name: "작은 발자국", x: 120, y: 270, width: 100, height: 45, solid: false, message: "작은 발자국이 녹음기 앞에서 멈춰 있다." },
    { id: "storageRecorder", name: "오래된 녹음기", x: 300, y: 110, width: 150, height: 75, solid: true, message: "먼지 쌓인 녹음기 안에 테이프가 있다." },
    { id: "storageDrawer", name: "봉인된 서랍", x: 550, y: 260, width: 130, height: 70, solid: true, message: "봉인된 서랍이 있다." },
    { id: "storageHiddenPassage", name: "숨겨진 통로", x: 590, y: 95, width: 110, height: 85, solid: true, message: "벽 틈새에서 차가운 바람이 나온다." },
  ],
};

// ==========================================

// 공통 함수

// ==========================================

function normalizeKey(key) {

  const value = String(key || "").toLowerCase();

  if (value === " ") return "space";

  if (value === "esc") return "escape";

  if (value === "control") return "ctrl";

  return value;

}

function getChapterName(scene) {

  switch (scene) {

    case "hallway":

      return "CHAPTER 01 — 낯선 복도";

    case "classroom":

      return "CHAPTER 01 — 오래된 교실";

    case "closedExhibit":

      return "CHAPTER 02 — 폐쇄된 전시실";

    case "archiveRoom":

      return "CHAPTER 03 — 지워진 실종 기록";

    case "sealedMemoryRoom":
      return "30분 체험판 — 봉인된 문 너머";
    case "forgottenRoom":
      return "CHAPTER 06 — 사라진 기억의 진실";
    case "hiddenPassage":
      return "CHAPTER 05 — 얼굴 없는 여자";
    case "undergroundStorage":
      return "CHAPTER 04 — 마지막 약속";
    case "oldStairwell":

      return "CHAPTER 04 — 동생의 마지막 행적";

    default:

      return "프롤로그 — 꿈속의 방";

  }

}

function getInitialScene(initialSave, firstRoomData) {

  if (initialSave?.scene && MAPS[initialSave.scene]) {

    return initialSave.scene;

  }

  if (firstRoomData?.location === "hallway") {

    return "hallway";

  }

  return "dream_start";

}

function nearestWalkablePosition(scene, desired) {
  if (canWalkAt(desired.x, desired.y, scene)) return desired;
  // 이전 저장 좌표가 벽/가구 안이라면 주변의 가장 가까운 빈 바닥으로 이동.
  for (let radius = 5; radius <= 250; radius += 5) {
    for (let angle = 0; angle < 16; angle += 1) {
      const rad = (angle * Math.PI) / 8;
      const candidate = {
        x: Math.max(0, Math.min(ROOM_WIDTH - PLAYER_SIZE, desired.x + Math.cos(rad) * radius)),
        y: Math.max(0, Math.min(ROOM_HEIGHT - PLAYER_SIZE, desired.y + Math.sin(rad) * radius)),
      };
      if (canWalkAt(candidate.x, candidate.y, scene)) return candidate;
    }
  }
  return { ...POSITIONS[scene] };
}

function getStartPosition(initialSave, scene) {

  const fallback = POSITIONS[scene] || POSITIONS.dream_start;

  const saved = initialSave?.player;

  if (

    !saved ||

    !Number.isFinite(saved.x) ||

    !Number.isFinite(saved.y)

  ) {

    return nearestWalkablePosition(scene, { ...fallback });

  }

  return nearestWalkablePosition(scene, {
    x: Math.max(0, Math.min(ROOM_WIDTH - PLAYER_SIZE, saved.x)),
    y: Math.max(0, Math.min(ROOM_HEIGHT - PLAYER_SIZE, saved.y)),
  });

}

function mergeInventory(savedItems, roomItems) {

  const result = [];

  const ids = new Set();

  for (const item of [

    ...(Array.isArray(savedItems) ? savedItems : []),

    ...(Array.isArray(roomItems) ? roomItems : []),

  ]) {

    if (!item || typeof item !== "object") continue;

    if (item.id && ids.has(item.id)) continue;

    if (item.id) ids.add(item.id);

    result.push({ ...item });

  }

  return result;

}

function getInitialFlags(initialSave, firstRoomData) {

  const flags = { ...(initialSave?.flags || {}) };

  if (initialSave || !firstRoomData) return flags;

  if (firstRoomData.drawerOpened) {

    flags.firstRoomDrawerOpened = true;

  }

  if (firstRoomData.foundPhoto) {

    flags.firstRoomPhotoFound = true;

  }

  if (firstRoomData.heardVoice) {

    flags.firstRoomVoiceHeard = true;

  }

  if (

    firstRoomData.inventory?.some((item) => item.id === "oldFilm")

  ) {

    flags.oldFilmFound = true;

  }

  return flags;

}

// 실제 배경 이미지의 바닥 윤곽을 5px 격자로 분석한 충돌 지도.
// 배경의 검은 여백/외벽은 통과하지 않고, 교실 책상·전시실 진열장 등은 별도 충돌합니다.
// 조사 오브젝트의 큰 영역을 물리 장애물로 사용하지 않습니다 (E 조사 기능은 그대로 유지).
const FLOOR_GRID_SIZE = 5;
const FLOOR_GRID_COLUMNS = 160;
const FLOOR_GRID_ROWS = 100;
const FLOOR_MAP_ENCODED = {
  dream_start: "AAAAAAAAAP//////fwAAAAAAAAAAAAAAAAAA////////AAAAAAAAAAAAAAAAAID///////8AAAAAAAAAAAAAAAAAgP///////wAAAAAAAAAAAAAAAACA////////AAAAAAAAAAAAAAAAAID///////8AAAAAAAAAAAAAAAAAgP///////wAAAAAAAAAAAAAAAACA////////AQAAAAAAAAAAAAAAAMD///////8BAAAAAAAAAAAAAAAA8P///////w8AAAAAAAAAAMD//////////////////wcAAAAAwP//////////////////BwAAAADA//////////////////8HAAAAAMD//////////////////wcAAAAAwP//////////////////BwAAAADA//////////////////8HAAAAAOD//////////////////wcAAAAA8P//////////////////DwAAAP7/////////////////////fwAA/v////////////////////9/AAD+/////////////////////38AAP7/////////////////////fwAA/v////////////////////9/AAD+/////////////////////38AAP7/////////////////////fwAA/v////////////////////9/AAD+/////////////////////38AAP7/////////////////////fwAA/v////////////////////9/AAD+/////////////////////38AAP7/////////////////////fwAA/v////////////////////9/AAD+/////////////////////38AAP7/////////////////////fwAA/v////////////////////9/AAD+/////////////////////38AAP7/////////////////////fwAA/v////////////////////9/AAD+/////////////////////38AAP7/////////////////////fwAA/v////////////////////9/AID///////////////////////8B8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////DwAA+P//////////////////HwAAAADw//////////////////8PAAAAAPD//////////////////w8AAAAA8P//////////////////DwAAAADw//////////////////8PAAAAAPD//////////////////w8AAAAA8P//////////////////DwAAAADw//////////////////8PAAAAAPD//////////////////w8AAAAA8P//////////////////DwAAAADw//////////////////8PAAAAAOD//////////////////w8AAAAA4P//A8D///////8D+P//DwAAAADw//8BgP///////wHw//8PAAAAAPD//wEA////////AOD//w8AAAAAAAAAAAD///////8AAAAAAAAAAAAAAAAAAP///////wAAAAAAAAAAAAAAAAAA////////AAAAAAAAAAAAAAAAAAD///////8AAAAAAAAAAAAAAAAAAP///////wAAAAAAAAAAAAAAAAAAAPj///8AAAAAAAAAAAAAAAAAAAAA8P//fwAAAAAAAAAAAAAAAAAAAADw//8/AAAAAAAAAAAAAAAAAAAAAPD//z8AAAAAAAAAAAAAAAAAAAAA8P//PwAAAAAAAAAAAAAAAAAAAADw//8/AAAAAAAAAAAAAAAAAAAAAPD//z8AAAAAAAAAAAAAAAAAAAAA8P//PwAAAAAAAAAAAAAAAAAAAADw//8/AAAAAAAAAAAAAAAAAAAAAPD//z8AAAAAAAAAAAAAAAAAAAAA8P//PwAAAAAAAAAAAAAAAAAAAADw//8/AAAAAAAAAAAAAAAAAAAAAPD//z8AAAAAAAAAAAAAAAAAAAAA8P//PwAAAAAAAAAAAAAAAAAAAAAA//8HAAAAAAAAAAAAAAAAAAAAAAD+/wMAAAAAAAAAAAAAAAAAAAAAAP7/AwAAAAAAAAAAAAAAAAAAAAAA/v8DAAAAAAAAAAA=",
  hallway: "AAAAAAAAAAD8/38AAAAAAAAAAAAAAAAAAAAAAPz/fwAAAAAAAAAAAAAAAAAAAAAA/P9/AAAAAAAAAAAAAAAAAAAAAAD8/38AAAAAAAAAAAAAAAAAAAAAAPz/fwAAAAAAAAAAAAAAAAAAAAAA/P9/AAAAAAAAAAAAAAAAAAAAAAD8/38AAAAAAAAAAAAAAAAAAAAAAPz/fwAAAAAAAAAAAAAAAAAAAAAA/P9/AAAAAAAAAAAAAAAAAAAAAAD8/38AAAAAAAAAAAAAAAAAAAAAAPz/fwAAAAAAAAAAAAAAAAAAAAAA/P9/AAAAAAAAAAAAAAAAAAAAAAD8/38AAAAAAAAAAAAAAAAAAAAAAPz/fwAAAAAAAAAAAAAAAAAAAAAA/P9/AAAAAAAAAAAAAAAAAAAAAAD8/38AAAAAAAAAAAAAAAAAAAAAAPz/fwAAAAAAAAAAAAAAAAAAAAAA/v9/AAAAAAAAAAAAAAAAAAAAAID//38AAAAAAAAAAAD/////////////fwAAAAAAAAAAAP//////////////AAAAAAAAAAAA//////////////////8AAAAAAAD//////////////////wEAAAAAAP//////////////////AwAAAAAA//////////////////////8BAPD///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAAAAAAD+/////////////////wAAAAAAAPz/////////////////AAAAAAAA+P////////////////8AAAAAAAD4//////8/AMD///8AAAAAAAAAAPj//////x8AgP//fwAAAAAAAAAA+P//////HwAA//8/AAAAAAAAAAD4//////8fAAD//z8AAAAAAAAAAPj//////x8AAP//PwAAAAAAAAAA+P//////HwAA//8/AAAAAAAAAAD4//////8fAAD//z8AAAAAAAAAAAAA/v//BwAAAP//PwAAAAAAAAAAAAD8//8HAAAA//8/AAAAAAAAAAAAAPz//wMAAAD//z8AAAAAAAAAAAAA/P//AwAAAP//PwAAAAAAAAAAAAD8//8DAAAA//8/AAAAAAAAAAAAAPz//wMAAAAAAAAAAAAAAAAAAAAA/P//AwAAAAAAAAAAAAAAAAAAAAD8//8DAAAAAAAAAAAAAAAAAAAAAPz//wMAAAAAAAAAAAAAAAAAAAAA/P//AwAAAAAAAAAAAAAAAAAAAAD8//8DAAAAAAAAAAAAAAAAAAAAAPz//wMAAAAAAAAAAAAAAAAAAAAA/P//AwAAAAAAAAAAAAAAAAAAAAD8//8DAAAAAAAAAAAAAAAAAAAAAPz//wMAAAAAAAAAAAAAAAAAAAAA/P//AwAAAAAAAAAAAAAAAAAAAAD8//8DAAAAAAAAAAAAAAAAAAAAAPz//wMAAAAAAAAAAAAAAAAAAAAA8P//AAAAAAAAAAAAAAAAAAAAAADg/38AAAAAAAAAAAAAAAAAAAAAAOD/PwAAAAAAAAAAAAAAAAAAAAAA4P8/AAAAAAAAAAAAAAAAAAAAAADg/z8AAAAAAAAAAAAAAAAAAAAAAOD/PwAAAAAAAAAAAAAAAAAAAAAA4P8/AAAAAAAAAAAAAAAAAAAAAADg/z8AAAAAAAAAAAAAAAAAAAAAAOD/PwAAAAAAAAAAAAAAAAAAAAAA4P8/AAAAAAAAAAAAAAAAAAAAAADg/z8AAAAAAAAAAAAAAAAAAAAAAOD/PwAAAAAAAAAAAAAAAAAAAAAA4P8/AAAAAAAAAAAAAAAAAAAAAADg/z8AAAAAAAAAAAAAAAAAAAAAAOD/PwAAAAAAAAAAAAAAAAAAAAAA4P8/AAAAAAAAAAAAAAAAAAAAAADg/z8AAAAAAAAAAAAAAAAAAAAAAOD/PwAAAAAAAAAAAAAAAAAAAAAAwP8/AAAAAAAAAAAAAAAAAAAAAADA/x8AAAAAAAAAAAA=",
  classroom: "AAAAwP///////////////wMAAAAAAADA////////////////AwAAAAAAAOD///////////////8HAAAAAAAA4P///////////////wcAAAAAAADg////////////////BwAAAAAAAOD///////////////8HAAAAAAAA4P///////////////wcAAAAAAADg////////////////BwAAAAAAAOD///////////////8HAAAAAAAA8P///////////////w8AAAAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAAAAA+P////////////8fAAAAAAAAAADw/////////////w8AAAAAAAAAAOD/////////////BwAAAAAAAAAA4P////////////8HAAAAAAAAAADg/////////////wcAAAAAAAAAAOD/////////////BwAAAAAAAAAA4P////////////8HAAAAAAAAAADg/////////////wcAAAAAAAAAAOD/////////////DwAAAAAAAAAAAAAAAPz//x8AAAAAAAAAAAAAAAAAAAAA8P//DwAAAAAAAAAAAAAAAAAAAADg//8HAAAAAAAAAAAAAAAAAAAAAOD//wcAAAAAAAAAAAAAAAAAAAAA4P//BwAAAAAAAAAAAAAAAAAAAADg//8HAAAAAAAAAAAAAAAAAAAAAOD//wcAAAAAAAAAAAAAAAAAAAAA4P//BwAAAAAAAAAAAAAAAAAAAADg//8HAAAAAAAAAAAAAAAAAAAAAOD//wcAAAAAAAAAAAAAAAAAAAAA4P//BwAAAAAAAAAAAAAAAAAAAADA//8HAAAAAAAAAAA=",
  closedExhibit: "AAAA/P//////////////HwAAAAAAAAD8//////////////8/AAAAAAAAAPz//////////////z8AAAAAAAAA/P//////////////fwAAAAAAAAD8//////////////9/AAAAAAAAAPz///////////////8BAAAAAAAA//////////////////8BAAAAAPz//////////////////wMAAAAA/P//////////////////DwAAAAD+//////////////////8fAAAAAP////////////////////8DAAD4/////////////////////wMAAPj/////////////////////BwAA+P////////////////////8PAAD4/////////////////////w8AAPj/////////////////////DwAA+P////////////////////8PAAD4/////////////////////w8AAPz/////////////////////DwAA/v////////////////////8PAAD+/////////////////////x8AAP//////////////////////fwAA////////////////////////P+D/////////////////////////4P/////////////////////////g/////////////////////////+D/////////////////////////4P/////////////////////////g/////////////////////////+D/////////////////////////4P/////////////////////////g/////////////////////////+D/////////////////////////4P/////////////////////////g/////////////////////////+D/////////////////////////4P/////////////////////////g/////////////////////////+D/////////////////////////4P/////////////////////////g/////////////////////////+D/////////////////////////4P/////////////////////////g/////////////////////////+D/////////////////////////4P/////////////////////////g/////////////////////////+D/////////////////////////AP////////////////////////8A/v///////////////////////wD8////////////////////////APz///////////////////////8A/P///////////////////////wD8////////////////////////APz///////////////////////8A/v///////////////////////wD/////////////////////////4P/////////////////////////g/////////////////////////+D/////////////////////////4P/////////////////////////g/////////////////////////+D/////////////////////////4P/////////////////////////g/////////////////////////+D/////////////////////////4P/////////////////////////g/////////////////////////+D/////////////////////////4P///////////////////////x/g//////////////////////8/AOD//////////////////////x8A4P//////////////////////HwDg//////////////////////8fAOD//////////////////////x8AAAAAAP7/////////////////HwAAAAAA/P////////////////8DAAAAAAD4/////////////////wEAAAAAAPj/////////////PwAAAAAAAAAA+P////////////8fAAAAAAAAAAD4/////////////x8AAAAAAAAAAPj/////////////HwAAAAAAAAAA+P////////////8fAAAAAAAAAAD4////5///4f///x8AAAAAAAAAAAAAAACA//9AAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAAAAAAAAAAAID//wAAAAAAAAAAAAAAAAAAAAAAwP//AQAAAAAAAAAAAAAAAAAAAAD8//8fAAAAAAAAAAAAAAAAAAAAAPz//x8AAAAAAAAAAAAAAAAAAAAA/P//HwAAAAAAAAAAAAAAAAAAAAD8//8fAAAAAAAAAAAAAAAAAAAAAPz//z8AAAAAAAAAAAAAAAAAAAAA/v//fwAAAAAAAAAAAAAAAAAAAMD/////AQAAAAAAAAAAAAAAAAAAwP////8BAAAAAAAAAAAAAAAAAADA/////wEAAAAAAAAAAAAAAAAAAMD/////AQAAAAAAAAA=",
  archiveRoom: "AAAAAPD/////////////fwAAAAAAAAAA8P////////////9/AAAAAAAAAADw/////////////38AAAAAAAAAAPD/////////////fwAAAAAAAAAA8P////////////9/AAAAAAAAAADw/////////////38AAAAAAAAAAPD/////////////fwAAAAAAAAAA+P//////////////AAAAAAAA/////////////////////wAAAAD/////////////////////AAAAAP////////////////////8AAAAA/////////////////////wAAAAD/////////////////////AAAAAP////////////////////8AAACA/////////////////////wEAwP///////////////////////wPA////////////////////////A8D///////////////////////8DwP///////////////////////wPA////////////////////////A8D///////////////////////8DwP///////////////////////wPA////////////////////////A8D///////////////////////8DwP///////////////////////wPA////////////////////////A8D///////////////////////8DwP///////////////////////wPA////////////////////////A8D///////////////////////8DwP///////////////////////wPA////////////////////////A8D///////////////////////8DwP///////////////////////wPA////////////////////////A8D///////////////////////8DwP///////////////////////wPA////////////////////////A8D///////////////////////8DwP///////////////////////wPA////////////////////////A8D///////////////////////8DwP///////////////////////wPA////////////////////////A8D///////////////////////8DwP///////////////////////wPA////////////////////////A8D///////////////////////8DwP///////////////////////wPA////////////////////////A8D///////////////////////8DwP///////////////////////wPA////////////////////////A8D///////////////////////8DwP///////////////////////wPA////////////////////////A8D///////////////////////8DwP///////////////////////wPA////////////////////////A8D///////////////////////8DwP///////////////////////wPA////////////////////////A8D///////////////////////8DwP///////////////////////wPA////////////////////////A8D///////////////////////8DAOD/////////////////////BwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAAAA+P///////////////x8AAAAAAAD4////////////////DwAAAAAAAPD///////////////8PAAAAAAAA8P///////////////w8AAAAAAADw////////////////DwAAAAAAAPD///////////////8PAAAAAAAA8P///////////////w8AAAAAAADw////////////////DwAAAAAAAPD///////////////8PAAAAAAAA8P///////////////w8AAAAAAAAA8P////////////8HAAAAAAAAAADg/////////////wMAAAAAAAAAAMD/////////////AwAAAAAAAAAAwP////////////8DAAAAAAAAAADA/////////////wMAAAAAAAAAAAAAAMD/////AwAAAAAAAAAAAAAAAAAAAP7//38AAAAAAAAAAAAAAAAAAAAA/v//fwAAAAAAAAAAAAAAAAAAAAD+//8/AAAAAAAAAAAAAAAAAAAAAP7//z8AAAAAAAAAAAAAAAAAAAAA/v//PwAAAAAAAAAAAAAAAAAAAAD+//8/AAAAAAAAAAAAAAAAAAAAAP7//z8AAAAAAAAAAAAAAAAAAAAA/v//PwAAAAAAAAAAAAAAAAAAAAD+//8/AAAAAAAAAAA=",
  oldStairwell: "AAAAAAD4//+A//8B/v8fAAAAAAAAAAAAAPj//4D//wH+/x8AAAAAAAAAAAAA+P//gP//Af7/HwAAAAAAAAAAAAD4///A//8D//8fAAAAAAAAAAAAAPj//+H//4f//x8AAAAAAAAAAAAA+P//////////HwAAAAAAAAAAAAD4//////////8fAAAAAAAAAAAAAPj//////////x8AAAAAAAAAAAAA+P//////////HwAAAAAAAAAAAAD4//////////8fAAAAAAAAAAAAAPj//////////x8AAAAAAAAAAAAA/P//////////PwAAAAAAAAAAAAD/////////////AAAAAAAAAAAA/P////////////9/AAAAAAAAAAD8/////////////38AAAAAAAAAAPz/////////////fwAAAAAAAAAA/P////////////9/AAAAAAAAAAD8/////////////38AAAAAAAAAAP7/////////////fwAAAAAAAAAA////////////////AAAAAAD///////////////////////8AAP///////////////////////wAA////////////////////////AAD///////////////////////8AAP///////////////////////wAA////////////////////////AAD///////////////////////8AAP///////////////////////wAA////////////////////////AAD///////////////////////8AAP///////////////////////wAA////////////////////////AAD///////////////////////8AgP///////////////////////wHA////////////////////////A/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8PAOD/////////////////////BwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAAAAA4P////////////8HAAAAAAAAAADA/////////////wMAAAAAAAAAAMD/////////////AwAAAAAAAAAAAAAAAOD//wcAAAAAAAAAAAAAAAAAAAAAwP//AwAAAAAAAAAAAAAAAAAAAADA//8DAAAAAAAAAAAAAAAAAAAAAMD//wMAAAAAAAAAAAAAAAAAAAAAwP//AwAAAAAAAAAAAAAAAAAAAADA//8DAAAAAAAAAAAAAAAAAAAAAMD//wMAAAAAAAAAAAAAAAAAAAAAwP//AwAAAAAAAAAAAAAAAAAAAADA//8DAAAAAAAAAAAAAAAAAAAAAMD//wMAAAAAAAAAAAAAAAAAAAAA4P//BwAAAAAAAAAAAAAAAAAAAAD8//8/AAAAAAAAAAAAAAAAAAAAAPz//z8AAAAAAAAAAAAAAAAAAAAA/P//PwAAAAAAAAAAAAAAAAAAAAD8//8/AAAAAAAAAAAAAAAAAAAAAPz//z8AAAAAAAAAAAAAAAAAAAAA/P//PwAAAAAAAAAAAAAAAAAAAAD8//8/AAAAAAAAAAA=",
  undergroundStorage: "AAAAAAAAAAD8//8HAAAAAAAAAAAAAAAAAAAAAPz//wcAAAAAAAAAAAAAAAAAAAAA/P//BwAAAAAAAAAAAAAAAAAAAAD8//8HAAAAAAAAAAAAAAAAAAAAAPz//x8AAAAAAAAAAAAAAP7//x8A/P///////z8AAAAAAAAA/v//PwD8////////PwAAAAAAAAD+//9/AP7///////8/AAAAAAAAAP7//////////////z8AAAAAAAAA/v//////////////PwAAAAAAAAD+//////////////8/AAAAAAAAAP7//////////////z8AAAAAAAAA////////////////PwAAAAAAAID///////////////8/AAAAAAAA8P////////////////8BAAAAAADw/////////////////////w8AAPD/////////////////////DwAA+P////////////////////8PAAD8/////////////////////w/4////////////////////////D/j///////////////////////8P+P///////////////////////w/4////////////////////////D/j///////////////////////8P+P///////////////////////w/4////////////////////////D/j///////////////////////8P+P///////////////////////w/4////////////////////////D/j///////////////////////8P+P///////////////////////w/4////////////////////////D/j///////////////////////8P+P///////////////////////w/4////////////////////////D/j///////////////////////8P+P///////////////////////w/4////////////////////////D/j///////////////////////8P+P///////////////////////w/4////////////////////////D/j///////////////////////8P+P///////////////////////w/4////////////////////////D/j///////////////////////8P+P///////////////////////w/4////////////////////////D/j///////////////////////8P+P///////////////////////w/4////////////////////////D/j///////////////////////8P+P///////////////////////w/4////////////////////////D/j///////////////////////8P+P///////////////////////w/4////////////////////////D/j///////////////////////8P+P///////////////////////w/4////////////////////////D/j///////////////////////8P+P///////////////////////w8AwP//////////////////////DwCA//////////////////////8PAID///////////////////8/AAAAgP///////////////////x8AAACA////////////////////HwAAAID///////////////////8fAAAAgP///////////////////x8AAACA////////////////////HwAAAID///////////////////8fAAAAgP///////////////////x8AAACA////////////////////HwAAAID///////////////////8fAAAAgP///////////////////x8AAACA////////////////////HwAAAID///////////////////8fAAAAgP///////////////////x8AAACA////////////////////HwAAAID///////////////////8fAAAAgP///////////////////x8AAAAAAAAA/v////////////8HAAAAAAAAAAD4/////////////wEAAAAAAAAAAOD/////////////AQAAAAAAAAAA4P////////////8BAAAAAAAAAADg/////////////wEAAAAAAAAAAOD/////////////AQAAAAAAAAAAAADw/////wMAAAAAAAAAAAAAAAAAAOD/////AQAAAAAAAAAAAAAAAAAA4P////8BAAAAAAAAAAAAAAAAAADg/////wEAAAAAAAAAAAAAAAAAAOD/////AQAAAAAAAAAAAAAAAAAA4P////8BAAAAAAAAAAAAAAAAAAAA8P//BwAAAAAAAAAAAAAAAAAAAADg//8DAAAAAAAAAAAAAAAAAAAAAOD//wMAAAAAAAAAAAAAAAAAAAAA4P//AwAAAAAAAAAAAAAAAAAAAADg//8DAAAAAAAAAAAAAAAAAAAAAOD//wMAAAAAAAAAAAAAAAAAAAAA4P//AwAAAAAAAAAAAAAAAAAAAADg//8DAAAAAAAAAAA=",
  hiddenPassage: "AAAAAAAAAAAAAAAAAP//DwAAAAAAAAAAAAAAAAAAAAAA//8PAAAAAAAAAAAAAAAAAAAAAAD//w8AAAAAAAAAAAAAAAAAAAAAAP//DwAAAAAAAAAAAAAAAAAAAAAA//8PAAAAAAAAAAAAAAAAAAAAAAD//w8AAAAAAAAAAAAAAAAAAAAAAP//DwAAAAAAAAAAAAAAAAAAAAAA//8PAAAAAAAAAAAAAAAAAAAAAAD//w8AAAAAAAAAAAAAAAAAAAAAAP//DwAAAAAAAAAAAAAAAAAAAAAA//8PAAAAAAAAAAAAAAAAAAAAAAD//w8AAAAAAAAAAAAAAAAAAAAAAP//DwAAAAAAAAAAAAAAAAAAAAAA//8PAAAAAAAAAAAAAAAAAAAAAAD//w8AAAAAAAAAAAAAAAAAAAAAAP//DwAAAAAAAAAAAAAAAAAAAAAA//8PAAAAAAAAAAAAAAAAAAAAAAD//w8AAAAAAAAAAAAAAAAAAAAAAP//DwAAAADw/x8AAAAAAPj//w8A//8PAAAAAPD/HwAAAAAA+P//DwD//w8AAAAA8P8fAAAAAAD4//8PAP//DwAAAADw/x8AAAAAAPj//w8A//8PAAAAAPD/PwAAAAAA+P//DwD//w8AAAAA8P9/AAAAAAD4//8PAP//AQAAAADw//9/AAAAAPj//w8A//8AAAAAAPD//38AAAAA+P//DwD//wAAAAAA8P//fwAAAAD4//8PAP//AAAAAADw//9/AAAAAPj//w8A//8AAAAAAPD//38AAAAA+P//DwD//wAAAAAA8P//fwAAAAD4//8PAP//AAAAAADw//9/AAAAAPj//w8A//8AAAAAAPD//38AAAAA+P//DwD//wAAAAAA8P//fwAAAAD4//8PAP//AAAAAADw//9/AAAAAPj//w8A//8AAAAAAPD//38AAAAA+P//DwD//wAAAAAA8P///wAAAAD8//8PAP//AAAAAADw/////////////w8A//8AAAAAAPD/////////////DwD//wAAAAAA8P////////////8PAP//AAAAAADw/////////////w8A//8AAAAAAPD/////////////DwD//wAAAAAA8P////////////8PAP//AAAAAADw/////////////w8A//8AAAAAAPD/////////////DwD//wAAAAAA8P////////////8PAP//AAAAAADw/////////////w8A//8AAAAAAPD/////////////DwD//wAAAAAA8P////////////8PAP//AAAAAADw/////////////wcA//8AAAAAAPD/////////////BwD//wAAAAAA8P////////////8PAP//AAAAAADw/////////////x+A//8BAAAAAPD/////////////////////HwAA8P////////////////////8fAADw////AADg/////////////x8AAPD//z8AAID/////////////HwAA8P//HwAAAP////////////8fAADw//8fAAAA/////////////x8AAPD//x8AAAD/////////////HwAA8P//HwAAAP////////////8fAAAAAAAAAAAA/////////////x8AAAAAAAAAAAD/////////////HwAAAAAAAAAAAP////////////8fAAAAAAAAAAAA/////////////x8AAAAAAAAAAAD/////////////HwAAAAAAAAAAAP////////////8fAAAAAAAAAAAA/////////////x8AAAAAAAAAAID/////////////HwAAAAAAAAAAwP////////////9/AAAAAAAAAAD/////////////////DwAAAAAAAP////////////////8PAAAAAAAA/////////////////w8AAAAAAAD/////////////////DwAAAAAAAP////////////////8PAAAAAAAA/////////////////w8AAAAAAAD/////////////////DwAAAAAAAP////////////////8PAAAAAAAA/////////////////w8AAAAAAAD/////////////////DwAAAAAAAP////////////////8PAAAAAAAA/////////////////w8AAAAAAAD/////////////////DwAAAAAAAP////////////////8PAAAAAAAA/////////////////w8AAAAAAAD/////////////////DwAAAAAAAP////////////////8PAAAAAAAA/////////////////w8AAAAAAAD/////////////////DwAAAAAAAP////////////////8PAAAAAAAA/////////////////w8AAAAAAAAAAAAAAAAAAADw/z8AAAAAAAAAAAAAAAAAAAAAAOD/HwAAAAAAAAAAAAAAAAAAAAAA4P8fAAAAAAAAAAAAAAAAAAAAAADg/x8AAAAAAAAAAAAAAAAAAAAAAOD/HwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
  forgottenRoom: "AAAAAAAA4P////////8AAAAAAAAAAAAAAADg/////////wAAAAAAAAAAAAAAAOD/////////AAAAAAAAAAAAAAAA4P////////8AAAAAAAAAAAAAAADg/////////wAAAAAAAAAAAAAAAOD/////////AAAAAAAAAAAAAAAA4P////////8AAAAAAAAAAAAAAADw/////////wAAAAAAAAAAAAAAAPj/////////AAAAAAAAAAAAAPj///////////8HAAAAAAAAAAAA+P///////////////wEAAAAAAAD4////////////////AQAAAAAAAPj///////////////8BAAAAAAAA+P///////////////wEAAAAAAAD4////////////////AQAAAAAAAPj///////////////8BAAAAAAAA+P///////////////wEAAAAAAAD8////////////////AQAAAAAA+P////////////////8BAAAAAAD4/////////////////wEAAAAAAPj/////////////////AQAAAAAA+P////////////////8BAAAAAAD4/////////////////wEAAAAAAPj/////////////////AQAAAAAA+P////////////////8BAAAAAAD4/////////////////wEAAAAAAPj/////////////////AQAAAAAA+P////////////////8BAAAAAAD4/////////////////wEAAAAAAPj/////////////////AQAAAAAA+P////////////////8BAAAAAAD4/////////////////wEAAAAAAPj/////////////////AQAAAAAA+P////////////////8BAAAAAAD4/////////////////wEAAAAAAPj/////////////////AQAAAAAA/P////////////////8BAAAAAMD//////////////////wEAAAAAwP//////////////////AQAAAACA//////////////////8BAAAAAID//////////////////wEAAAAAwP//////////////////AQAAAADA//////////////////8BAAAAAMD//////////////////wEAAAAAwP//////////////////AQAAAADA//////////////////8BAAAAAMD//////////////////wEAAAAAwP//////////////////AQAAAACA//////////////////8DAAAAAID//////////////////wcAAAAAwP///////////////////wAAAADA////////////////////AAAAAMD///////////////////8AAAAAwP///////////////////wAAAACA////////////////////AAAAAID///////////////////8AAAAAwP///////////////////wAAAADA////////////////////AAAAAMD///////////////////8AAAAAwP///////////////////wAAAACA////////////////////AAAAAID///////////////////8AAAAAgP///////////////////wAAAACA////////////////////AAAAAID///////////////////8AAAAAwP///////////////////wAAAACA////////////////////AAAAAID///////////////////8AAAAAwP///////////////////wAAAAAAAAAAAPD/////////////AAAAAAAAAAAAgP////////////8AAAAAAAAAAACA/////////////wAAAAAAAAAAAID/////////////AAAAAAAAAAAAgP///38AAMD///8AAAAAAAAAAACA////PwAAgP///wAAAAAAAAAAAID///8/AACA////AAAAAAAAAAAAgP///z8AAID///8AAAAAAAAAAACA////PwAAgP///wAAAAAAAAAAAID///8/AACA////AAAAAAAAAAAAgP///z8AAID///8AAAAAAAAAAACA////PwAAgP///wAAAAAAAAAAAID///8/AACA////AAAAAAAAAAAAgP///z8AAID///8AAAAAAAAAAACA////PwAAgP///wAAAAAAAAAAAADg//8PAACA////AAAAAAAAAAAAAMD//wMAAID///8AAAAAAAAAAAAAgP//AwAAgP///wAAAAAAAAAAAACA//8DAAAAAAAAAAAAAAAAAAAAAMD//wMAAAAAAAAAAAAAAAAAAAAAwP//AwAAAAAAAAAAAAAAAAAAAADA//8DAAAAAAAAAAAAAAAAAAAAAMD//wMAAAAAAAAAAAAAAAAAAAAAwP//AwAAAAAAAAAAAAAAAAAAAADA//8DAAAAAAAAAAAAAAAAAAAAAMD//wMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
  sealedMemoryRoom: "AAAAAID/////////////AQAAAAAAAAAAgP////////////8BAAAAAAAAAACA/////////////wEAAAAAAAAAAID/////////////AAAAAAAAAAAAgP////////////8AAAAAAAAAAACA/////////////wAAAAAAAAAAAID/////////////AAAAAAAAAAAAgP////////////8BAAAAAAAAAACA/////////////wEAAAAAAAAAAMD/////////////AwAAAAAAwP////////////////////8HAADA/////////////////////wcAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADg/////////////////////wcAAOD/////////////////////BwDw////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w/w////////////////////////D/D///////////////////////8P8P///////////////////////w8A8P////////////////////8PAADg/////////////////////wcAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8DAADA/////////////////////wMAAMD/////////////////////AwAAwP////////////////////8HAAAAAAAAAAD4/////x8AAAAAAAAAAAAAAAAAAPD/////DwAAAAAAAAAAAAAAAAAA4P////8PAAAAAAAAAAAAAAAAAADg/////w8AAAAAAAAAAAAAAAAAAOD/////DwAAAAAAAAAAAAAAAAAA4P////8PAAAAAAAAAAAAAAAAAADg/////w8AAAAAAAAAAAAAAAAAAOD/////DwAAAAAAAAAAAAAAAAAA4P////8PAAAAAAAAAAAAAAAAAADg/////w8AAAAAAAAAAAAAAAAAAOD/////DwAAAAAAAAAAAAAAAAAA4P////8PAAAAAAAAAAAAAAAAAADg/////w8AAAAAAAAAAAAAAAAAAOD/////DwAAAAAAAAAAAAAAAAAA4P////8PAAAAAAAAAAAAAAAAAADg/////w8AAAAAAAAAAAAAAAAAAAD4//8fAAAAAAAAAAAAAAAAAAAAAPD//w8AAAAAAAAAAAAAAAAAAAAA4P//BwAAAAAAAAAAAAAAAAAAAADg//8HAAAAAAAAAAAAAAAAAAAAAOD//wcAAAAAAAAAAAAAAAAAAAAA4P//BwAAAAAAAAAAAAAAAAAAAADA//8DAAAAAAAAAAAAAAAAAAAAAID//wEAAAAAAAAAAAAAAAAAAAAAAP//AQAAAAAAAAAAAAAAAAAAAAAA//8BAAAAAAAAAAA=",
};
const FLOOR_MAP = Object.fromEntries(
  Object.entries(FLOOR_MAP_ENCODED).map(([scene, encoded]) => {
    const decoded = atob(encoded);
    return [scene, Uint8Array.from(decoded, (character) => character.charCodeAt(0))];
  })
);

// 실제 배경 가구의 위치. [x, y, width, height] — 800×500 게임 좌표.
const SCENE_OBSTACLES = {
  dream_start: [
    // 스크린샷의 실제 가구 앞쪽 끝을 800×500 논리 좌표로 환산.
    // 창문 아래 책장까지 포함한 벽 영역은 바닥으로 취급하지 않는다.
    [0, 0, 100, 250],       // 왼쪽 벽과 옷장
    [100, 0, 170, 145],     // 침대 뒤쪽 벽
    [270, 0, 215, 188],     // 중앙 벽, 창문, 좌우 책장 및 화분
    [485, 0, 195, 205],     // 오른쪽 책상과 책장
    [680, 0, 120, 250],     // 오른쪽 외벽과 화장대 상단
    [95, 148, 39, 102],     // 침대 옆 협탁
    [130, 145, 142, 165],   // 침대 (하단은 원본 이미지에 맞춰 추가 조정 가능)
    [680, 193, 100, 110],   // 화장대
    [450, 245, 70, 50],     // 기존 바닥 장애물 유지
  ],
  hallway: [[50, 135, 295, 45], [440, 135, 325, 45], [240, 252, 105, 53], [445, 252, 58, 51], [495, 253, 98, 30]],
  classroom: [[157, 60, 111, 95], [288, 54, 239, 72], [540, 60, 96, 96], [650, 105, 35, 73], [372, 135, 58, 52], [95, 162, 63, 103], [216, 186, 36, 48], [216, 245, 36, 48], [216, 301, 36, 48], [280, 186, 36, 48], [280, 245, 36, 48], [280, 301, 36, 48], [344, 186, 36, 48], [344, 245, 36, 48], [344, 301, 36, 48], [411, 186, 36, 48], [411, 245, 36, 48], [411, 301, 36, 48], [475, 186, 36, 48], [475, 245, 36, 48], [475, 301, 36, 48], [542, 186, 36, 48], [542, 245, 36, 48], [542, 301, 36, 48], [199, 380, 155, 60], [450, 380, 158, 60], [105, 120, 110, 55]],
  closedExhibit: [[53, 136, 35, 99], [110, 149, 40, 120], [174, 222, 99, 71], [259, 279, 38, 78], [260, 341, 82, 65], [504, 281, 31, 78], [452, 340, 87, 65], [509, 139, 134, 94], [670, 171, 37, 139], [537, 280, 82, 76], [342, 195, 113, 109], [351, 106, 78, 33], [356, 343, 67, 31], [571, 197, 50, 76], [164, 42, 53, 68], [237, 100, 60, 75]],
  archiveRoom: [[146, 149, 89, 170], [297, 170, 63, 126], [440, 171, 63, 127], [574, 150, 66, 170], [250, 343, 101, 89], [452, 342, 102, 89], [114, 50, 205, 54], [481, 48, 154, 60]],
  oldStairwell: [[330, 150, 140, 137], [119, 140, 105, 80], [568, 139, 105, 84]],
  undergroundStorage: [[115, 150, 70, 150], [213, 151, 44, 159], [295, 151, 45, 158], [376, 151, 44, 157], [455, 151, 50, 157], [546, 151, 34, 158]],
  hiddenPassage: [],
  forgottenRoom: [[200, 170, 130, 80], [520, 152, 110, 97], [290, 290, 95, 55]],
  sealedMemoryRoom: [[314, 150, 168, 156], [138, 185, 50, 118], [575, 185, 50, 118]],
};
const FLOOR_MIN_Y = {classroom: 135, closedExhibit: 82, archiveRoom: 107, dream_start: 70, undergroundStorage: 105, forgottenRoom: 82, sealedMemoryRoom: 100};

function isFloorPoint(x, y, scene) {
  if (x < 0 || y < 0 || x >= ROOM_WIDTH || y >= ROOM_HEIGHT) return false;
  if (scene === "hallway") {
    // 복도 양쪽의 벽/창문을 밟지 않고 가로 복도와 세로 통로만 연결.
    const mainHall = y >= 187 && y <= 256;
    const verticalHall = x >= 349 && x <= 438 && y >= 42 && y <= 493;
    if (!mainHall && !verticalHall) return false;
  }
  if (y < (FLOOR_MIN_Y[scene] || 0)) return false;
  const data = FLOOR_MAP[scene];
  if (!data) return true;
  const col = Math.floor(x / FLOOR_GRID_SIZE);
  const row = Math.floor(y / FLOOR_GRID_SIZE);
  const index = row * FLOOR_GRID_COLUMNS + col;
  return Boolean(data[index >> 3] & (1 << (index & 7)));
}

// RPG 충돌은 머리/그림자 전체가 아닌 발 주변만 사용합니다.
// 시각적 캐릭터(34px)와 별도로 발 20×12px이 바닥/가구에 닿는지 검사.
function getFeetBox(x, y, size = PLAYER_SIZE) {
  return { x: x + size / 2 - 10, y: y + size - 13, width: 20, height: 12 };
}

function boxOverlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x &&
    a.y < b.y + b.height && a.y + a.height > b.y;
}

function canEnemyWalkAt(x, y, scene, size = PLAYER_SIZE) {
  const feet = getFeetBox(x, y, size);
  if (feet.x < 0 || feet.y < 0 || feet.x + feet.width > ROOM_WIDTH ||
      feet.y + feet.height > ROOM_HEIGHT) return false;
  const inset = 2;
  // 발판 9개 지점을 확인해 좁은 벽 틈/대각선 경계 통과를 방지한다.
  const sampleX = [feet.x + inset, feet.x + feet.width / 2, feet.x + feet.width - inset];
  const sampleY = [feet.y + inset, feet.y + feet.height / 2, feet.y + feet.height - inset];
  if (sampleX.some((px) => sampleY.some((py) => !isFloorPoint(px, py, scene)))) return false;
  const obstacles = SCENE_OBSTACLES[scene] || [];
  return !obstacles.some(([ox, oy, ow, oh]) =>
    feet.x < ox + ow && feet.x + feet.width > ox &&
    feet.y < oy + oh && feet.y + feet.height > oy);
}

// 플레이어: 발판이 덮는 바닥 격자 전체 및 실제 가구의 충돌 영역을 검사.
// 캐릭터 그림 전체를 충돌 범위로 잡으면 좁은 통로와 조사 위치가 막히므로
// 기존 발판 크기를 유지하고 벽 쪽에만 작은 여유 폭을 둔다.
function canWalkAt(x, y, scene, size = PLAYER_SIZE) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  const feet = getFeetBox(x, y, size);
  const margin = 2;
  const box = {
    x: feet.x - margin,
    y: feet.y - margin,
    width: feet.width + margin * 2,
    height: feet.height + margin * 2,
  };
  const right = box.x + box.width - 0.001;
  const bottom = box.y + box.height - 0.001;
  if (box.x < 0 || box.y < 0 || right >= ROOM_WIDTH || bottom >= ROOM_HEIGHT) return false;

  // 5px 바닥 지도에서 발판이 조금이라도 덮는 모든 셀을 검사.
  // 셀 양 끝도 검사하여 복도의 추가 경계 조건을 함께 적용한다.
  const firstCol = Math.floor(box.x / FLOOR_GRID_SIZE);
  const lastCol = Math.floor(right / FLOOR_GRID_SIZE);
  const firstRow = Math.floor(box.y / FLOOR_GRID_SIZE);
  const lastRow = Math.floor(bottom / FLOOR_GRID_SIZE);
  for (let row = firstRow; row <= lastRow; row += 1) {
    const y1 = Math.max(box.y, row * FLOOR_GRID_SIZE);
    const y2 = Math.min(bottom, (row + 1) * FLOOR_GRID_SIZE - 0.001);
    for (let col = firstCol; col <= lastCol; col += 1) {
      const x1 = Math.max(box.x, col * FLOOR_GRID_SIZE);
      const x2 = Math.min(right, (col + 1) * FLOOR_GRID_SIZE - 0.001);
      if (!isFloorPoint(x1, y1, scene) || !isFloorPoint(x2, y1, scene) ||
          !isFloorPoint(x1, y2, scene) || !isFloorPoint(x2, y2, scene)) return false;
    }
  }
  const obstacles = SCENE_OBSTACLES[scene] || [];
  if (obstacles.some(([ox, oy, ow, oh]) =>
    boxOverlaps(box, { x: ox, y: oy, width: ow, height: oh }))) return false;

  // 배경에 별도로 표시하는 가구 이미지의 몸체도 통과하지 못하게 한다.
  // 조사 전용 영역, 문, 발자국은 기존 이동/상호작용을 위해 제외한다.
  return !(MAPS[scene] || []).some((object) =>
    object.solid && OBJECT_IMAGES[object.id] && boxOverlaps(box, object));
}

function canMove(x, y, objects, scene) {
  return canWalkAt(x, y, scene);
}

// 조이스틱과 키보드는 방향만 입력하고 좌표를 직접 바꾸지 않는다.
const TOUCH_MOVE_KEYS = new Set(["arrowup", "arrowdown", "arrowleft", "arrowright"]);
function getMovementKeys(keyboard, touch, touchRun) {
  const keys = new Set(keyboard);
  if (Array.isArray(touch)) {
    for (const key of touch) if (TOUCH_MOVE_KEYS.has(key)) keys.add(key);
  }
  if (touchRun === true) keys.add("shift");
  return keys;
}

// 모든 플레이어 입력의 유일한 이동 경로: 1px 이하의 연속 충돌 검사.
function movePlayerSafely(current, dx, dy, speed, delta, objects, scene) {
  const length = Math.hypot(dx, dy);
  if (!Number.isFinite(length) || !length || !Number.isFinite(delta) ||
      delta <= 0 || !Number.isFinite(speed) || speed <= 0) return current;
  const distance = speed * Math.min(delta, 0.05);
  const steps = Math.max(1, Math.ceil(distance));
  const stepX = dx / length * distance / steps;
  const stepY = dy / length * distance / steps;
  let x = current.x;
  let y = current.y;
  for (let i = 0; i < steps; i += 1) {
    const nx = x + stepX;
    const ny = y + stepY;
    if ((stepX && !canMove(nx, y, objects, scene)) ||
        (stepY && !canMove(x, ny, objects, scene)) ||
        !canMove(nx, ny, objects, scene)) break;
    x = nx;
    y = ny;
  }
  return x === current.x && y === current.y ? current : { x, y };
}

function enemyCanMove(x, y, objects, scene, size = 42) {
  return canEnemyWalkAt(x, y, scene, size);
}

function findEnemyPath(start, target, objects, scene, size = 42) {
  const grid = 20;
  const columns = Math.ceil(ROOM_WIDTH / grid);
  const rows = Math.ceil(ROOM_HEIGHT / grid);
  const cell = (x, y) => [Math.round(x / grid), Math.round(y / grid)];
  const [sx, sy] = cell(start.x, start.y);
  const [tx, ty] = cell(target.x, target.y);
  const key = (x, y) => y * columns + x;
  const queue = [[sx, sy]];
  const previous = new Map([[key(sx, sy), null]]);
  let closest = [sx, sy];
  let closestDistance = Math.hypot(sx - tx, sy - ty);
  let found = null;
  for (let head = 0; head < queue.length && head < columns * rows; head += 1) {
    const [x, y] = queue[head];
    const distance = Math.hypot(x - tx, y - ty);
    if (distance < closestDistance) {
      closestDistance = distance;
      closest = [x, y];
    }
    if (distance < 1.5) { found = [x, y]; break; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const id = key(nx, ny);
      if (nx < 0 || ny < 0 || nx >= columns || ny >= rows || previous.has(id)) continue;
      if (!enemyCanMove(nx * grid, ny * grid, objects, scene, size)) continue;
      previous.set(id, [x, y]);
      queue.push([nx, ny]);
    }
  }
  let cursor = found || closest;
  const path = [];
  while (cursor && path.length < columns * rows) {
    path.push({ x: cursor[0] * grid, y: cursor[1] * grid });
    cursor = previous.get(key(cursor[0], cursor[1]));
  }
  path.reverse();
  return path.slice(1);
}

// 배경 가구의 충돌 영역은 유지하고, 막혀 있는 조사 지점만 통로 쪽으로 분리.
// 좌표는 800×500 논리 맵의 조사 가능한 캐릭터 중심 좌표이다.
const INTERACTION_ACCESS_POINTS = {
  exhibitKeyBox: { x: 309, y: 321, radius: 24 },
  hallwayPhoto: { x: 213, y: 185, radius: 14 },
};

function getNearbyObject(player, objects) {

  const centerX = player.x + PLAYER_SIZE / 2;

  const centerY = player.y + PLAYER_SIZE / 2;

  let nearest = null;

  let nearestDistance = INTERACT_DISTANCE;

  // 접근 지점은 실제로 화면에 표시되는 오브젝트에만 적용한다.
  // 기존 해금 조건 및 E/터치 조사 로직을 그대로 공유한다.
  for (const object of objects) {
    const access = INTERACTION_ACCESS_POINTS[object.id];
    if (!access) continue;
    const distance = Math.hypot(centerX - access.x, centerY - access.y);
    if (distance <= access.radius) return object;
  }

  for (const object of objects) {
    if (INTERACTION_ACCESS_POINTS[object.id]) continue;

    const closestX = Math.max(

      object.x,

      Math.min(centerX, object.x + object.width)

    );

    const closestY = Math.max(

      object.y,

      Math.min(centerY, object.id === "mirror" ? Math.max(object.y + object.height, 188) : object.y + object.height)

    );

    const distance = Math.hypot(

      centerX - closestX,

      centerY - closestY

    );

    if (distance < nearestDistance) {

      nearest = object;

      nearestDistance = distance;

    }

  }

  return nearest;

}

// ==========================================

// 메인 게임

// ==========================================

// 26단계 — 진행 목표는 저장된 플래그와 수집 아이템에서 계산합니다.
const MEMORY_FRAGMENT_TOTAL = 6;
function getDemoObjective(scene, flags, inventory) {
  const owns = (id) => inventory.some((item) => item.id === id);
  if (scene === "dream_start") return "방을 조사하고 복도로 나가기";
  if (!owns("classroomKey")) return "복도 사물함에서 교실 열쇠 찾기";
  if (!flags.classroomPuzzleSolved) return "1-3 교실에서 숫자 퍼즐 풀기";
  if (!flags.classroomChaseCompleted) return "교실의 환영을 피해 탈출하기";
  if (!flags.filmMemorySeen) return "폐쇄된 전시실에서 필름 확인하기";
  if (!flags.guardChaseCompleted) return "조각상을 피해 전시실 탈출하기";
  if (!owns("archiveKey")) return "전시실 열쇠 보관함 조사하기";
  if (!flags.archiveSecretDrawerOpened) return "기록보관실에서 지워진 이름 찾기";
  if (!flags.lastTraceFound) return "이관 대장과 봉인된 봉투 조사하기";
  if (!flags.storageRecorderPlayed) return "지하 보존 구역의 녹음기 조사하기";
  if (!owns("memoryFragment04")) return "보존실 서랍에서 마지막 약속 찾기";
  if (!flags.passageVoiceSolved) return "숨겨진 통로에서 진짜 동생 목소리 구별하기";
  if (!owns("memoryFragment06")) return "잊힌 방의 단서를 모아 기억 복원하기";
  if (!flags.forgottenFinalDoorFound && scene !== "sealedMemoryRoom") return "봉인된 기억의 방으로 이동하기";
  return "기억의 거울을 조사해 데모 마지막 장면 보기";
}

// UI 개선 — 실제 저장된 아이템과 진행 플래그를 이용한 퀘스트 기록.
// 장면 이동이나 퍼즐 완료 시 기존 상태 변경에 맞춰 다시 계산됩니다.
function getQuestSteps(scene, flags, inventory, finaleOpen) {
  const owns = new Set(inventory.map((item) => item.id));
  return [
    { id: "dream", title: "잊힌 꿈", detail: "꿈속의 방을 조사하고 복도로 나가기", done: scene !== "dream_start" },
    { id: "classroom-key", title: "낡은 사물함", detail: "복도 사물함에서 교실 열쇠 찾기", done: owns.has("classroomKey") },
    { id: "classroom-lock", title: "1-3 교실", detail: "잠긴 서랍의 숫자 퍼즐 풀기", done: Boolean(flags.classroomPuzzleSolved) },
    { id: "saeri", title: "진새리의 그림자", detail: "교실의 환영을 피해 탈출하기", done: Boolean(flags.classroomChaseCompleted) },
    { id: "film", title: "폐쇄 전시관", detail: "영사기에서 오래된 필름 확인하기", done: Boolean(flags.filmMemorySeen) },
    { id: "statue", title: "움직이는 조각상", detail: "조각상의 추격을 피해 탈출하기", done: Boolean(flags.guardChaseCompleted) },
    { id: "archive-key", title: "열쇠 보관함", detail: "기록보관실 열쇠 획득하기", done: owns.has("archiveKey") },
    { id: "archive", title: "지워진 이름", detail: "기록보관실의 비밀 서랍 조사하기", done: Boolean(flags.archiveSecretDrawerOpened) },
    { id: "trace", title: "이관 대장", detail: "봉인된 봉투와 기록 조사하기", done: Boolean(flags.lastTraceFound) },
    { id: "recorder", title: "지하 보존 구역", detail: "녹음기 조사하기", done: Boolean(flags.storageRecorderPlayed) },
    { id: "memory-four", title: "마지막 약속", detail: "기억 조각 04 찾기", done: owns.has("memoryFragment04") },
    { id: "voice", title: "동생의 목소리", detail: "숨겨진 통로의 목소리 퍼즐 해결하기", done: Boolean(flags.passageVoiceSolved) },
    { id: "memory-six", title: "잊힌 방", detail: "기억 조각 06 찾기", done: owns.has("memoryFragment06") },
    { id: "final-door", title: "봉인된 기억", detail: "마지막 기억의 방에 들어가기", done: Boolean(flags.forgottenFinalDoorFound) || scene === "sealedMemoryRoom" },
    { id: "mirror", title: "기억의 거울", detail: "거울을 조사해 체험판의 티저 확인하기", done: Boolean(finaleOpen) },
  ];
}

export default function DemoGame({

  initialSave = null,

  firstRoomData = null,

  onReturnToTitle = () => {},
  onDemoComplete,

}) {

  const initialScene = getInitialScene(

    initialSave,

    firstRoomData

  );

  const initialFlags = getInitialFlags(

    initialSave,

    firstRoomData

  );

  const initialChase = Boolean(

    initialSave?.chaseActive &&

      initialScene === "classroom" &&

      !initialFlags.classroomChaseCompleted

  );

  const touchDevice = useTouchDevice();
  const touchDirectionsRef = useRef([]);
  const touchRunningRef = useRef(false);
  const [settings, setSettings] = useState(loadSettings);
  const [scene, setScene] = useState(initialScene);
  const [finaleOpen, setFinaleOpen] = useState(false);
  const [finaleStep, setFinaleStep] = useState(0);
  const [finaleTransition, setFinaleTransition] = useState("idle");
  // 티저 종료 화면까지 도달했을 때만 타이틀 크레딧 해금.
  useEffect(() => {
    if (finaleOpen && finaleStep === 5) onDemoComplete?.();
  }, [finaleOpen, finaleStep, onDemoComplete]);
  // 마지막 대사를 충분히 읽은 뒤 자동으로 암전하고, 여운을 남긴다.
  const finaleReturnRef = useRef(onReturnToTitle);
  useEffect(() => { finaleReturnRef.current = onReturnToTitle; }, [onReturnToTitle]);
  useEffect(() => {
    if (!finaleOpen) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let timer;
    if (finaleTransition === "idle" && finaleStep === 4) {
      timer = window.setTimeout(() => setFinaleTransition("ending"), 5200);
    } else if (finaleTransition === "ending") {
      timer = window.setTimeout(() => setFinaleTransition("black"), reduced ? 0 : 1800);
    } else if (finaleTransition === "black") {
      timer = window.setTimeout(() => {
        setFinaleStep(5);
        setFinaleTransition("idle");
      }, reduced ? 0 : 950);
    } else if (finaleTransition === "returning") {
      timer = window.setTimeout(() => {
        keysRef.current.clear();
        finaleReturnRef.current();
      }, reduced ? 0 : 1400);
    }
    return () => window.clearTimeout(timer);
  }, [finaleOpen, finaleStep, finaleTransition]);

  const [player, setPlayer] = useState(() =>

    getStartPosition(initialSave, initialScene)

  );

  const [screenScale, setScreenScale] = useState(() =>
    typeof window === "undefined" ? 1 : Math.min(window.innerWidth / GAME_WIDTH, window.innerHeight / GAME_HEIGHT)
  );

  const [message, setMessage] = useState(null);

  const [paused, setPaused] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);

  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [cabinetInspectOpen, setCabinetInspectOpen] = useState(false);
  const cabinetInspectRef = useRef(false);
  const [cabinetDrawer, setCabinetDrawer] = useState(null);
  const [questOpen, setQuestOpen] = useState(false);
  const questOpenRef = useRef(false);
  function setQuestJournalOpen(next) {
    questOpenRef.current = next;
    setQuestOpen(next);
    if (next) keysRef.current?.clear();
  }

  const [inventoryPage, setInventoryPage] = useState(0);
  const [inventoryCategory, setInventoryCategory] = useState("all");
  const [inspectionName, setInspectionName] = useState("");
  const [inspectionImage, setInspectionImage] = useState(null);
  const [pickupItem, setPickupItem] = useState(null);
  const pickupTimerRef = useRef(null);

  const [running, setRunning] = useState(false);

  // 28단계: 캐릭터 방향 및 선택적 4프레임 스프라이트
  const [facing, setFacing] = useState("down");
  const [walking, setWalking] = useState(false);
  // 적 애니메이션과 분리된 플레이어 전용 프레임
  const [playerFrame, setPlayerFrame] = useState(0);
  const facingRef = useRef("down");
  const [spriteReady, setSpriteReady] = useState(false);

  // 31단계: 적 이미지 24장은 방향별 3개 독립 PNG 프레임입니다.
  const [enemyFrame, setEnemyFrame] = useState(0);


  // 29단계: 적 스프라이트는 개별 로드. 누락된 이미지에는 기존 CSS 적 캐릭터가 남는다.
  const [enemySprites, setEnemySprites] = useState({ "jin-saeri": false, statue: false });
  const [enemyFacing, setEnemyFacing] = useState({ ghost: "down", guard: "down" });
  const enemyFacingRef = useRef({ ghost: "down", guard: "down" });

  // 이미지/사운드 effect보다 먼저 관련 상태를 선언합니다.
  const [jumpScare, setJumpScare] = useState(false);
  const [scareType, setScareType] = useState("jin-saeri");
  const [scareImageReady, setScareImageReady] = useState(false);
  const [guardActive, setGuardActive] = useState(Boolean(initialSave?.guardActive && initialScene === "closedExhibit" && !initialFlags.guardChaseCompleted));
  const [chaseActive, setChaseActive] = useState(

    initialChase

  );

  // 적이 화면에 없거나 일시정지 중이면 애니메이션 타이머를 만들지 않습니다.
  useEffect(() => {
    if ((!chaseActive && !guardActive) || paused || settingsOpen || jumpScare) return;
    const timer = window.setInterval(() => setEnemyFrame((frame) => (frame + 1) % 3), 200);
    return () => window.clearInterval(timer);
  }, [chaseActive, guardActive, paused, settingsOpen, jumpScare]);

  // 플레이어는 적이 없어도 독립적으로 걷기 애니메이션을 재생한다.
  // 걷는 중에만 타이머를 사용하고, 멈추면 즉시 기본 프레임으로 돌아간다.
  useEffect(() => {
    const blocked = paused || settingsOpen || inventoryOpen || questOpen ||
      jumpScare || Boolean(message);
    if (!walking || blocked) {
      setPlayerFrame(0);
      return;
    }
    const timer = window.setInterval(() => {
      setPlayerFrame((frame) => (frame + 1) % PLAYER_WALK_FRAMES.length);
    }, running ? 105 : 145);
    return () => window.clearInterval(timer);
  }, [walking, running, paused, settingsOpen, inventoryOpen, questOpen, jumpScare, message]);

  // 30단계: 점프스케어 이미지는 없을 때 기존 CSS 얼굴을 표시한다.
  useEffect(() => {
    let active = true;
    setScareImageReady(false);
    const img = new Image();
    img.onload = () => { if (active) setScareImageReady(true); };
    img.onerror = () => { if (active) setScareImageReady(false); };
    img.src = `/assets/jumpscares/${scareType}.png`;
    return () => { active = false; };
  }, [scareType]);

  // 소리가 없거나 자동재생이 차단되어도 게임 진행은 유지한다.
  useEffect(() => {
    if (!jumpScare) return;
    const sound = new Audio(`/assets/audio/horror/horror-jumpscare-${scareType === "statue" ? "statue" : "saeri"}.wav`);
    sound.volume = 0.65 * settings.masterVolume * settings.effectVolume / 10000;
    sound.play().catch(() => {});
    return () => { sound.pause(); sound.currentTime = 0; };
  }, [jumpScare, scareType, settings]);

  useEffect(() => {
    if ((!chaseActive && !guardActive) || paused || settingsOpen || jumpScare || inventoryOpen || message) return;
    const kind = guardActive ? "statue" : "jin-saeri";
    const sound = new Audio(kind === "statue" ? "/assets/audio/chase/chase-statue-step.wav" : "/assets/audio/footsteps/footstep-saeri.wav");
    sound.loop = true;
    sound.volume = 0.32 * settings.masterVolume * settings.effectVolume / 10000;
    sound.play().catch(() => {});
    return () => { sound.pause(); sound.currentTime = 0; };
  }, [chaseActive, guardActive, paused, settingsOpen, jumpScare, settings, inventoryOpen, message]);

  useEffect(() => {
    let cancelled = false;
    const kinds = ["jin-saeri", "statue"];
    kinds.forEach((kind) => {
      const directions = ["down", "up", "left", "right"];
      const frames = directions.flatMap((direction) => [1, 2, 3].map((frame) => ({ direction, frame })));
      Promise.all(frames.map(({ direction, frame }) => new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(true);
        img.onerror = () => resolve(false);
        img.src = `/assets/enemies/${kind === "jin-saeri" ? "char_saeri" : "enemy_giant_statue"}_${direction}_${String(frame).padStart(2, "0")}.png`;
      }))).then((loaded) => {
        if (!cancelled) setEnemySprites((prev) => ({ ...prev, [kind]: loaded.every(Boolean) }));
      });
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const directions = ["down", "up", "left", "right"];
    const framePaths = directions.flatMap((direction) =>
      [1, 2, 3].map((frame) => playerFramePath(direction, frame))
    );
    // 모든 프레임을 로드한 뒤 한 번에 표시해 방향 전환 시 깜빡임 방지.
    Promise.all(framePaths.map((src) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = src;
    }))).then((results) => {
      if (!cancelled) setSpriteReady(results.every(Boolean));
    });
    return () => { cancelled = true; };
  }, []);


  const [notice, setNotice] = useState("");

  const [slots, setSlots] = useState(getSaveSlots);



  const [inventory, setInventory] = useState(() =>

    mergeInventory(

      initialSave?.inventory,

      initialSave ? [] : firstRoomData?.inventory

    )

  );

  const [lightOn, setLightOn] = useState(true);



  const [filmOpen, setFilmOpen] = useState(false);

  const [filmIndex, setFilmIndex] = useState(0);



  const [guardPosition, setGuardPosition] = useState(initialSave?.guardPosition || { x: 475, y: 240 });



  const [passagePuzzleOpen, setPassagePuzzleOpen] = useState(false);
  const [passageChoice, setPassageChoice] = useState("");
  const [puzzleOpen, setPuzzleOpen] = useState(false);

  const [puzzleInput, setPuzzleInput] = useState("");

  const [puzzleError, setPuzzleError] = useState("");

  const [archivePuzzleOpen, setArchivePuzzleOpen] = useState(false);

  const [archiveCode, setArchiveCode] = useState("");

  const [archiveError, setArchiveError] = useState("");



  const [classroomLightOn, setClassroomLightOn] = useState(

    !initialChase

  );

  const [ghostPosition, setGhostPosition] = useState(() => {

    const saved = initialSave?.ghostPosition;

    if (

      initialChase &&

      Number.isFinite(saved?.x) &&

      Number.isFinite(saved?.y)

    ) {

      return { x: saved.x, y: saved.y };

    }

    return { x: 380, y: 110 };

  });

  // ======================================

  // Ref

  // ======================================

  const finaleOpenRef = useRef(false);
  const keysRef = useRef(new Set());

  const playerRef = useRef(player);

  const sceneRef = useRef(scene);

  const messageRef = useRef(null);

  const pausedRef = useRef(false);

  const settingsOpenRef = useRef(false);

  const inventoryOpenRef = useRef(false);

  const passagePuzzleOpenRef = useRef(false);
  const puzzleOpenRef = useRef(false);

  const archivePuzzleOpenRef = useRef(false);

  const filmOpenRef = useRef(false);

  const guardActiveRef = useRef(Boolean(initialSave?.guardActive && initialScene === "closedExhibit" && !initialFlags.guardChaseCompleted));

  const guardPositionRef = useRef(initialSave?.guardPosition || { x: 475, y: 240 });
  const statueAiRef = useRef({ path: [], lastPlan: -Infinity, patrolIndex: 0, pursuing: false });

  const settingsRef = useRef(settings);

  const inventoryRef = useRef(inventory);

  const flagsRef = useRef(initialFlags);

  const playTimeRef = useRef(

    Number(initialSave?.playTime) || 0

  );

  const jumpScareRef = useRef(false);

  const jumpTimerRef = useRef(null);

  const chaseActiveRef = useRef(initialChase);

  const ghostPositionRef = useRef(ghostPosition);

  const audioBlocked = cabinetInspectOpen || questOpen || paused || settingsOpen || inventoryOpen || puzzleOpen || archivePuzzleOpen || passagePuzzleOpen || filmOpen || finaleOpen || Boolean(message) || jumpScare;
  // 대사/조사/인벤토리 중에는 배경 음악이 끊기지 않도록 별도 처리.
  const musicBlocked = paused || settingsOpen || filmOpen || jumpScare || (finaleOpen && (finaleTransition === "black" || finaleStep === 5));
  useSceneAudio(scene, guardActive ? "statue" : chaseActive ? "ghost" : false, musicBlocked, settings);
  // 발걸음 효과음: 실제 이동 중에만 Web Audio API로 생성 (외부 WAV 불필요).
  // 벽 충돌, 키 해제, 메뉴/대화창 진입 시 타이머와 재생 중인 소리를 정리한다.
  useEffect(() => {
    if (!walking || audioBlocked) return;

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    let context;
    try {
      context = new AudioContextClass();
    } catch (error) {
      console.warn("발걸음 오디오 생성 실패:", error);
      return;
    }
    let active = true;
    let timer = null;
    let stepNumber = 0;
    const activeGains = new Set();

    const playStep = () => {
      if (!active || context.state !== "running") return;
      const currentSettings = loadSettings();
      const master = Math.max(0, Math.min(100, Number(currentSettings.masterVolume ?? 100))) / 100;
      const effects = Math.max(0, Math.min(100, Number(currentSettings.effectVolume ?? 100))) / 100;
      const loudness = master * effects * (running ? 0.42 : 0.36);
      if (loudness <= 0) return;

      const duration = running ? 0.11 : 0.15;
      const sampleRate = context.sampleRate;
      const buffer = context.createBuffer(1, Math.ceil(sampleRate * duration), sampleRate);
      const data = buffer.getChannelData(0);
      const wooden = ["dream_start", "classroom", "archiveRoom"].includes(scene);
      const frequency = wooden ? 92 : 125;
      for (let i = 0; i < data.length; i++) {
        const t = i / sampleRate;
        const envelope = Math.exp(-t * (wooden ? 29 : 37));
        const noise = Math.random() * 2 - 1;
        const thump = Math.sin(2 * Math.PI * frequency * t) * Math.exp(-t * 43);
        data[i] = (noise * 0.56 + thump * 0.44) * envelope;
      }

      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = buffer;
      filter.type = "lowpass";
      filter.frequency.value = wooden ? 950 : 1450;
      gain.gain.value = loudness * (stepNumber++ % 2 === 0 ? 1 : 0.86);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(context.destination);
      activeGains.add(gain);
      source.onended = () => {
        activeGains.delete(gain);
        source.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
      source.start();
    };

    // 자동 재생 제한에 걸렸을 때 다음 키 입력/클릭에서 다시 활성화한다.
    const startSteps = () => {
      if (!active || context.state === "closed") return;
      context.resume().then(() => {
        if (!active || timer !== null || context.state !== "running") return;
        playStep();
        timer = window.setInterval(playStep, running ? 255 : 390);
      }).catch((error) => {
        if (active) console.warn("발걸음 오디오 시작 실패:", error);
      });
    };
    window.addEventListener("keydown", startSteps);
    window.addEventListener("pointerdown", startSteps);
    startSteps();

    return () => {
      active = false;
      window.removeEventListener("keydown", startSteps);
      window.removeEventListener("pointerdown", startSteps);
      if (timer !== null) window.clearInterval(timer);
      // 멈춘 순간 잔향도 끊어지도록 음량을 즉시 0으로 내린다.
      for (const gain of activeGains) {
        gain.gain.setValueAtTime(0, context.currentTime);
      }
      context.close().catch(() => {});
    };
  }, [walking, running, scene, audioBlocked]);

  // 최신 이벤트 함수를 키보드 리스너에서 참조

  const actionsRef = useRef({});

  const visibleObjects = (MAPS[scene] || []).filter(

    (object) =>

      (!object.requiresChase || flagsRef.current.classroomChaseCompleted) &&

      (!object.requiresGuardEscape || flagsRef.current.guardChaseCompleted) &&

      (!object.requiresSecretDrawer || flagsRef.current.archiveSecretDrawerOpened) &&

      (!object.requiresLastTrace || flagsRef.current.lastTraceFound)

  );

  const nearbyObject = getNearbyObject(

    player,

    visibleObjects

  );

  // ======================================

  // 화면 크기

  // ======================================

  useEffect(() => {

    function updateScale() {
      const viewport = window.visualViewport;
      setScreenScale(Math.min(
        (viewport?.width || window.innerWidth) / GAME_WIDTH,
        (viewport?.height || window.innerHeight) / GAME_HEIGHT
      ));
    }
    updateScale();
    window.addEventListener("resize", updateScale);
    window.addEventListener("orientationchange", updateScale);
    window.visualViewport?.addEventListener("resize", updateScale);
    return () => {
      window.removeEventListener("resize", updateScale);
      window.removeEventListener("orientationchange", updateScale);
      window.visualViewport?.removeEventListener("resize", updateScale);
    };

  }, []);

  // ======================================

  // 기본 UI

  // ======================================

  function showMessage(text) {

    messageRef.current = text;

    setMessage(text);

  }

  function closeMessage() {
    messageRef.current = null;
    setMessage(null);
    setInspectionName("");
    setInspectionImage(null);
  }

  function openInventory() {

    if (

      pausedRef.current ||

      settingsOpenRef.current ||

      messageRef.current ||

      puzzleOpenRef.current ||

      archivePuzzleOpenRef.current ||
    passagePuzzleOpenRef.current ||
    finaleOpenRef.current ||

      jumpScareRef.current

    ) {

      return;

    }

    playInventorySound("open");
    keysRef.current.clear();

    inventoryOpenRef.current = true;

    setInventoryPage(0);
    setInventoryCategory("all");
    setInventoryOpen(true);

  }

  function closeInventory() {
    playInventorySound("close");

    keysRef.current.clear();

    inventoryOpenRef.current = false;

    setInventoryOpen(false);

  }

  function addItem(item) {

    if (

      inventoryRef.current.some(

        (existing) => existing.id === item.id

      )

    ) {

      return false;

    }

    const next = [

      ...inventoryRef.current,

      { ...item },

    ];

    inventoryRef.current = next;

    setInventory(next);
    setPickupItem(item);
    window.clearTimeout(pickupTimerRef.current);
    pickupTimerRef.current = window.setTimeout(() => setPickupItem(null), 2300);
    playInventorySound(item.id.startsWith("memoryFragment") ? "pickupMemory" : "pickup");

    return true;

  }

  function hasItem(id) {

    return inventoryRef.current.some(

      (item) => item.id === id

    );

  }

  function openPause() {

    keysRef.current.clear();

    pausedRef.current = true;

    setPaused(true);

    setSlots(getSaveSlots());

  }

  function closePause() {

    keysRef.current.clear();

    pausedRef.current = false;

    setPaused(false);

    setNotice("");

  }

  function openSettings() {

    keysRef.current.clear();

    settingsOpenRef.current = true;

    setSettingsOpen(true);

  }

  function closeSettings() {

    keysRef.current.clear();

    const next = loadSettings();

    settingsRef.current = next;

    setSettings(next);

    settingsOpenRef.current = false;

    setSettingsOpen(false);

  }

  function closePassagePuzzle() {
    passagePuzzleOpenRef.current = false;
    setPassagePuzzleOpen(false);
    setPassageChoice("");
    keysRef.current.clear();
  }

  function submitPassageChoice() {
    if (!passageChoice) return;
    closePassagePuzzle();
    if (passageChoice !== "promise") {
      flagsRef.current.passageWrongAnswer = true;
      showMessage("'틀렸어.' 얼굴 없는 여자가 웃는다. 진짜 동생이 남긴 마지막 약속을 다시 떠올려야 한다.");
      return;
    }
    flagsRef.current.passageVoiceSolved = true;
    flagsRef.current.memoryFragment05Found = true;
    addItem(ITEMS.memoryFragment05);
    showMessage("'언니, 나를 잊지 마.' 진짜 약속을 말하자 가짜 목소리가 끊겼다. 거울의 그림자가 사라진다. [기억 조각 05 획득]");
  }

  function openPuzzle() {

    keysRef.current.clear();

    puzzleOpenRef.current = true;

    setPuzzleOpen(true);

    setPuzzleInput("");

    setPuzzleError("");

  }

  function closePuzzle() {

    keysRef.current.clear();

    puzzleOpenRef.current = false;

    setPuzzleOpen(false);

    setPuzzleInput("");

    setPuzzleError("");

  }

  // ======================================

  // 장면 이동

  // ======================================

  function changeScene(nextScene, position) {

    keysRef.current.clear();
    touchDirectionsRef.current = [];
    touchRunningRef.current = false;

    playEffect("doors/door-open-wood.wav", 0.35);
    sceneRef.current = nextScene;

    setScene(nextScene);

    const nextPosition = nearestWalkablePosition(nextScene, {
      ...(position || POSITIONS[nextScene]),
    });

    playerRef.current = nextPosition;

    setPlayer(nextPosition);

    closeMessage();

    setRunning(false);

  }

  // ======================================

  // 저장

  // ======================================

  function makeSaveData() {

    return {

      chapter: getChapterName(sceneRef.current),

      scene: sceneRef.current,

      player: { ...playerRef.current },

      inventory: inventoryRef.current.map(

        (item) => ({ ...item })

      ),

      flags: { ...flagsRef.current },

      playTime: Math.floor(playTimeRef.current),

      chaseActive: chaseActiveRef.current,

      ghostPosition: { ...ghostPositionRef.current },

      guardActive: guardActiveRef.current,

      guardPosition: { ...guardPositionRef.current },

    };

  }

  // Dedicated automatic slot never overwrites the three manual records.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!settingsRef.current.autoSave || jumpScareRef.current || filmOpenRef.current || finaleOpenRef.current) return;
      saveGame("auto", makeSaveData());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  function handleSave(slot) {

    const success = saveGame(

      slot,

      makeSaveData()

    );

    if (success) {
      playEffect("ui/ui-save.wav");

      setSlots(getSaveSlots());

      setNotice(`${slot}번 슬롯에 저장했습니다.`);

    } else {

      setNotice("저장에 실패했습니다.");

    }

  }

  function handleReturnToTitle() {

    keysRef.current.clear();

    onReturnToTitle();

  }

  // ======================================

  // 복도 전등

  // ======================================

  useEffect(() => {

    if (scene !== "hallway") return;

    let timer;

    function flicker() {

      setLightOn((previous) => !previous);

      timer = window.setTimeout(

        flicker,

        180 + Math.random() * 1400

      );

    }

    timer = window.setTimeout(flicker, 700);

    return () => window.clearTimeout(timer);

  }, [scene]);

  // ======================================

  // 점프스케어

  // ======================================

  // 잡혔을 때는 기존 재시작 로직을 유지하며 점프스케어만 표시한다.
  function playCatchScare(type) {
    if (jumpScareRef.current) return;
    jumpScareRef.current = true;
    setScareType(type);
    setJumpScare(true);
    window.clearTimeout(jumpTimerRef.current);
    jumpTimerRef.current = window.setTimeout(() => {
      jumpScareRef.current = false;
      setJumpScare(false);
    }, 1400);
  }

  function triggerJumpScare(type = "jin-saeri") {

    if (

      jumpScareRef.current ||

      flagsRef.current.hallwayJumpScareSeen

    ) {

      return;

    }

    jumpScareRef.current = true;
    setScareType(type);
    flagsRef.current.hallwayJumpScareSeen = true;

    keysRef.current.clear();

    setJumpScare(true);

    jumpTimerRef.current = window.setTimeout(() => {

      jumpScareRef.current = false;

      setJumpScare(false);

      showMessage(

        "……언니? 진새리의 얼굴이 눈앞을 스쳐 지나갔다. 방금…… 뭐였지?"

      );

    }, 1400);

  }

  useEffect(() => {

    return () => {

      window.clearTimeout(jumpTimerRef.current);
      window.clearTimeout(pickupTimerRef.current);

    };

  }, []);

  // ======================================

  // 추격 이벤트

  // ======================================

  function startChase() {

    const ghost = { x: 380, y: 110 };

    ghostPositionRef.current = ghost;

    setGhostPosition(ghost);

    chaseActiveRef.current = true;

    setChaseActive(true);

    setClassroomLightOn(false);

    flagsRef.current.classroomChaseStarted = true;

  }

  function stopChase(escaped) {

    chaseActiveRef.current = false;

    setChaseActive(false);

    setClassroomLightOn(true);

    if (escaped) {

      flagsRef.current.classroomChaseEscaped = true;

      flagsRef.current.classroomChaseCompleted = true;

    }

  }

  function caughtByGhost() {
    playCatchScare("jin-saeri");

    stopChase(false);

    flagsRef.current.classroomChaseCaught = true;

    changeScene("classroom", POSITIONS.classroom);

    showMessage(

      "차가운 손이 어깨를 붙잡았다. 눈을 뜨니 다시 교실 입구다. 서랍을 조사하면 다시 도망칠 수 있을 것 같다."

    );

  }

  // ======================================

  // 비밀번호 퍼즐

  // ======================================

  function submitPuzzle() {

    if (puzzleInput.trim() !== "137") {

      setPuzzleError(

        "철컥…… 비밀번호가 틀렸다. 칠판과 책상을 다시 확인하자."

      );

      return;

    }

    flagsRef.current.classroomPuzzleSolved = true;

    flagsRef.current.memoryFragment01Found = true;

    addItem(ITEMS.memoryFragment01);

    closePuzzle();

    playCatchScare("jin-saeri");
    startChase();

    showMessage(

      "서랍이 열렸다. 기억 조각이 빛나며 동생의 목소리가 들린다. '언니…… 나 혼자 두고 가지 마.' 그 순간 교실의 불이 꺼졌다! [기억 조각 01 획득]"

    );

  }

  // 18단계 — 영사기 및 조각상

  function startGuardChase() {

    const next = { x: 475, y: 240 };

    statueAiRef.current = { path: [], lastPlan: -Infinity, patrolIndex: 0, pursuing: false };
    guardPositionRef.current = next;

    setGuardPosition(next);

    guardActiveRef.current = true;

    setGuardActive(true);

    flagsRef.current.guardChaseStarted = true;
    playCatchScare("statue");

  }



  function stopGuardChase(escaped = false) {

    guardActiveRef.current = false;

    setGuardActive(false);

    if (escaped) {

      flagsRef.current.guardChaseCompleted = true;

      flagsRef.current.guardChaseEscaped = true;

    }

  }



  function caughtByGuard() {
    playCatchScare("statue");

    stopGuardChase();

    flagsRef.current.guardChaseCaught = true;

    changeScene("closedExhibit", POSITIONS.closedExhibit);

    showMessage("조각상에게 붙잡혔다. 정신을 차리니 전시실 입구다. 영사기를 조사하면 다시 탈출할 수 있다.");

  }



  function openFilm() {

    keysRef.current.clear();

    filmOpenRef.current = true;

    setFilmOpen(true);

    setFilmIndex(0);

  }



  function advanceFilm() {

    if (filmIndex < FILM_SCENES.length - 1) {

      setFilmIndex((value) => value + 1);

      return;

    }

    filmOpenRef.current = false;

    setFilmOpen(false);

    flagsRef.current.exhibitProjectorActivated = true;

    flagsRef.current.filmMemorySeen = true;

    flagsRef.current.memoryFragment02Found = true;

    addItem(ITEMS.memoryFragment02);

    // 기억 영상 종료 후에도 영사기 조사 이미지 유지
    setInspectionName("낡은 영사기");
    setInspectionImage(INSPECTION_IMAGES.exhibitFilmProjector);

    if (!flagsRef.current.guardChaseCompleted) {

      startGuardChase();

      showMessage("영상이 멈췄다. 등 뒤에서 발소리가 들린다. ‘……움직이지 마.’ 조각상이다! 출구로 도망쳐! [기억 조각 02 획득]");

    } else {

      showMessage("영사기 재생이 끝났다. 거울 너머의 진실은 아직 밝혀지지 않았다.");

    }

  }



  // 20단계 — 기록보관실 숨겨진 서랍

  function openArchivePuzzle() {

    keysRef.current.clear();

    archivePuzzleOpenRef.current = true;

    setArchivePuzzleOpen(true);

    setArchiveCode("");

    setArchiveError("");

  }

  function closeArchivePuzzle() {

    keysRef.current.clear();

    archivePuzzleOpenRef.current = false;

    setArchivePuzzleOpen(false);

    setArchiveCode("");

    setArchiveError("");

  }

  function submitArchivePuzzle() {

    if (archiveCode.trim() !== "113") {

      setArchiveError("잠금장치가 움직이지 않는다. 학생 명부에 적힌 반 번호를 다시 보자.");

      return;

    }

    flagsRef.current.archiveSecretDrawerOpened = true;

    flagsRef.current.memoryFragment03Found = true;

    addItem(ITEMS.memoryFragment03);

    closeArchivePuzzle();

    // 봉인된 기록 서랍의 조사 이미지를 퍼즐 성공 대사에도 연결합니다.
    setInspectionName("봉인된 기록 서랍");
    setInspectionImage(INSPECTION_IMAGES.archiveSecretDrawer);

    showMessage("철컥. 봉인된 서랍이 열렸다. 안에는 동생의 이름이 검게 지워진 기록이 있다. '이름을 지운 것은……' 문장이 여기서 끊긴다. [기억 조각 03 획득]");

  }

  // ======================================

  // 오브젝트 조사

  // ======================================

  function openFinale() {
    keysRef.current.clear();
    finaleOpenRef.current = true;
    setFinaleStep(0);
    setFinaleTransition("idle");
    setFinaleOpen(true);
    flagsRef.current.demoFinaleSeen = true;
    addItem(ITEMS.finalMemoryNote);
  }

  function advanceFinale() {
    if (finaleTransition !== "idle") return;
    if (finaleStep < 4) setFinaleStep((step) => Math.min(step + 1, 4));
  }

  function interactWithObject(object) {
    if (cabinetInspectRef.current) return;
    setInspectionName(object.id === "mirror" ? "창문" : object.name);
    setInspectionImage(INSPECTION_IMAGES[object.id] || null);
    const finalId = object.id;
    if (finalId === "sealedExit") {
      changeScene("forgottenRoom", { x: 510, y: 205 });
      showMessage("다시 기억이 흩어진 방으로 돌아왔다.");
      return;
    }
    if (finalId === "sealedSistersPhoto") {
      setInspectionName("자매의 사진");
      setInspectionImage(INSPECTION_IMAGES.sealedSistersPhoto);
      flagsRef.current.sealedSistersPhotoFound = true;
      showMessage("사진 뒷면에 적혀 있다. ‘우리는 마지막까지 함께였어.’ [자매의 사진 조사 완료]");
      return;
    }
    if (finalId === "sealedVoice") {
      setInspectionName("낡은 축음기");
      setInspectionImage(INSPECTION_IMAGES.sealedVoice);
      flagsRef.current.sealedVoiceHeard = true;
      showMessage("얼굴 없는 여자: ‘네 기억이 돌아온다고 모든 진실을 알게 되는 건 아니야.’ [목소리 조사 완료]");
      return;
    }
    if (finalId === "sealedMirror") {
      if (!flagsRef.current.sealedSistersPhotoFound || !flagsRef.current.sealedVoiceHeard) {
        showMessage("거울 표면에 두 개의 빈 자국이 있다. 자매의 사진과 방 안의 목소리를 먼저 조사하자.");
        return;
      }
      openFinale();
      return;
    }

    const id = object.id;

    flagsRef.current[`inspected\_${id}`] = true;

    // 꿈속의 방 창문: 기존 mirror ID는 충돌 판정과 조사 기록을 위해 유지.
    if (id === "mirror") {
      setInspectionName("창문");
      showMessage(object.message);
      return;
    }

    if (id === "desk" && !hasItem("oldFilm")) {
      setInspectionImage(`/assets/objects/${ITEM_IMAGES.oldFilm}`);
      addItem(ITEMS.oldFilm);
      flagsRef.current.oldFilmFound = true;
      showMessage("사진 아래에서 낡은 필름을 발견했다. 라벨에는 '폐쇄 전시실'이라고 적혀 있다. [낡은 필름 획득]");
      return;
    }
    if (id === "exhibitExit") {
      if (guardActiveRef.current) stopGuardChase(true);
      changeScene("hallway", { x: 535, y: 195 });
      showMessage("전시실 문을 닫았다. 복도의 차가운 공기가 느껴진다.");
      return;
    }
    // 꿈속의 방

    if (id === "door") {
      if (!hasItem("oldFilm")) {
        showMessage("책상 위 사진 아래에 무언가 끼워져 있다. 떠나기 전에 조사해 보자.");
        return;
      }

      changeScene("hallway", POSITIONS.hallway);

      showMessage(

        "문을 열자 낯선 복도가 나타났다. 여기는…… 어디지?"

      );

      return;

    }

    // 복도 사진

    if (id === "hallwayPhoto") {

      flagsRef.current.hallwayPhotoFound = true;
      setInspectionName("오래된 누군가의 사진");
      setInspectionImage(INSPECTION_IMAGES.hallwayPhoto);
      showMessage("오래된 사진 속에 낯선 여성 한 명이 있다.\n누군가 얼굴만 검게 지워 놓았다.\n대체 누구의 사진일까?");

      return;

    }

    // 복도 그림자

    if (id === "hallwayShadow") {

      if (!flagsRef.current.hallwayJumpScareSeen) {

        triggerJumpScare();

      } else {

        showMessage(

          "그림자는 사라졌다. 하지만 누군가 아직 지켜보고 있는 것 같다."

        );

      }

      return;

    }

    // 교실 열쇠

    if (id === "oldLocker") {
      // Recovery path for saves created before the dream-room film was connected.
      if (!hasItem("oldFilm")) {
        addItem(ITEMS.oldFilm);
        flagsRef.current.oldFilmFound = true;
        showMessage("사물함 틈에서 '폐쇄 전시실'이라고 적힌 필름을 찾았다. [낡은 필름 획득]");
        return;
      }

      if (

        hasItem("classroomKey") ||

        flagsRef.current.classroomKeyFound

      ) {

        showMessage("사물함은 비어 있다.");

        return;

      }

      flagsRef.current.classroomKeyFound = true;

      addItem(ITEMS.classroomKey);

      showMessage(

        "사물함 안에서 '1-3'이라고 적힌 열쇠를 발견했다. [낡은 교실 열쇠 획득]"

      );

      return;

    }

    // 교실 입장

    if (id === "lockedClassroom") {

      if (!hasItem("classroomKey")) {

        showMessage(

          "철컥…… 문이 잠겨 있다. 열쇠가 필요하다."

        );

        return;

      }

      flagsRef.current.classroomDoorUnlocked = true;

      changeScene("classroom", POSITIONS.classroom);

      showMessage(

        "찰칵. 교실 문이 열렸다. 먼지 냄새가 코끝을 찌른다."

      );

      return;

    }

    // 교실 단서

    if (id === "classroomBlackboard") {

      flagsRef.current.classroomBlackboardFound = true;

      showMessage(

        "칠판에 붉은 숫자 '1'이 적혀 있다. '우리의 첫 번째 약속'이라는 글씨가 남아 있다."

      );

      return;

    }

    if (id === "classroomDesk1") {

      flagsRef.current.classroomDesk1Found = true;

      showMessage(object.message);

      return;

    }

    if (id === "classroomDesk2") {

      flagsRef.current.classroomDesk2Found = true;

      showMessage(object.message);

      return;

    }

    // 서랍 퍼즐

    if (id === "classroomDrawer") {

      if (!flagsRef.current.classroomPuzzleSolved) {

        openPuzzle();

        return;

      }

      if (

        flagsRef.current.classroomChaseStarted &&

        !flagsRef.current.classroomChaseCompleted &&

        !chaseActiveRef.current

      ) {

        startChase();

        showMessage(

          "다시 발소리가 들린다. 교실의 불이 꺼졌다. 이번에는 반드시 문까지 도망쳐야 해!"

        );

        return;

      }

      showMessage(

        "서랍은 이미 열려 있다. 기억 조각은 가져왔다."

      );

      return;

    }

    // 교실 탈출

    if (id === "classroomExit") {

      if (chaseActiveRef.current) {

        stopChase(true);

        changeScene("hallway", {

          x: 530,

          y: 195,

        });

        showMessage(

          "쾅! 교실 문이 닫혔다. 문 너머에서 동생의 목소리가 들린다. '언니…… 왜 또 도망가?'"

        );

        return;

      }

      changeScene("hallway", {

        x: 530,

        y: 240,

      });

      showMessage(

        "교실을 나와 어두운 복도로 돌아왔다."

      );

      return;

    }

    // ====================================

    // 17단계 — 폐쇄된 전시실

    // ====================================

    if (id === "exhibitNotice") {

      flagsRef.current.exhibitNoticeFound = true;

      showMessage(

        "낡은 안내문이다. '폐쇄된 전시실 — 관계자 외 출입 금지'. 아래에는 누군가 붉은 글씨로 적었다. '그날의 기억은 아직 이곳에 있다.'"

      );

      return;

    }

    if (id === "closedExhibitDoor") {

      if (!flagsRef.current.classroomChaseCompleted) {

        showMessage(

          "아직 이곳에 들어갈 수 없다."

        );

        return;

      }

      if (!hasItem("oldFilm")) {

        showMessage(

          "문 옆에는 필름 모양의 홈이 있다. 여기에 맞는 물건이 필요하다."

        );

        return;

      }

      flagsRef.current.closedExhibitUnlocked = true;

      changeScene(

        "closedExhibit",

        POSITIONS.closedExhibit

      );

      showMessage(

        "낡은 필름을 문 옆 장치에 가까이 대자 철컥 소리가 났다. 폐쇄된 전시실의 문이 천천히 열린다."

      );

      return;

    }

    // 전시실 초상화

    if (id === "exhibitPainting") {

      flagsRef.current.exhibitPaintingFound = true;

      showMessage(

        "찢어진 초상화 속에는 두 아이가 있다. 한 아이의 얼굴은 사라져 있다. 사진 속 동생과 같은 모습이다."

      );

      return;

    }

    // 전시실 진열장

    if (id === "exhibitDisplay") {

      flagsRef.current.exhibitDisplayFound = true;

      showMessage(

        "유리 진열장 안에는 오래된 교복이 있다. 이름표는 지워져 있지만 뒷면에 작은 글씨가 보인다. '돌아오지 못한 아이'."

      );

      return;

    }

    // 전시실 일기

    if (id === "exhibitDiary") {

      if (hasItem("exhibitDiary")) {

        showMessage(

          "일기는 이미 가져왔다. '그 아이는 전시실에 들어간 뒤 돌아오지 않았다.'"

        );

        return;

      }

      flagsRef.current.exhibitDiaryFound = true;

      addItem(ITEMS.exhibitDiary);

      showMessage(

        "먼지 쌓인 일기를 펼쳤다. '그 아이는 전시실에 들어간 뒤 돌아오지 않았다. 하지만 밤마다 복도에서 아이의 목소리가 들린다.' [오래된 전시실 일기 획득]"

      );

      return;

    }

    // 낡은 영사기

    if (id === "exhibitFilmProjector") {

      if (!hasItem("oldFilm")) {

        showMessage("필름이 없는 영사기다. 무언가를 재생할 수 있을 것 같다.");

        return;

      }

      if (guardActiveRef.current) {

        showMessage("조각상이 다가온다! 지금은 도망쳐야 한다!");

        return;

      }

      if (flagsRef.current.filmMemorySeen && !flagsRef.current.guardChaseCompleted) {

        startGuardChase();

        showMessage("영사기가 다시 켜지자 조각상이 나타났다. 출구로 도망쳐!");

        return;

      }

      openFilm();

      return;

    }



    // 19단계 — 경비 추격 완료 후 열쇠 보관함

    if (id === "exhibitKeyBox") {
      setInspectionName("경비의 열쇠 보관함");
      setInspectionImage(INSPECTION_IMAGES.exhibitKeyBox);

      if (!flagsRef.current.guardChaseCompleted) {

        showMessage("아직 보관함을 조사할 수 없다.");

      } else if (hasItem("archiveKey")) {

        showMessage("보관함은 비어 있다. 기록보관실 열쇠는 이미 가져왔다.");

      } else {

        flagsRef.current.archiveKeyFound = true;

        addItem(ITEMS.archiveKey);

        showMessage("경비의 보관함에서 기록보관실 열쇠를 발견했다! [기록보관실 열쇠 획득]");

      }

      return;

    }

    if (id === "archiveDoor") {

      if (!hasItem("archiveKey")) {

        showMessage("기록보관실 문이 잠겨 있다. 전시실의 경비 열쇠 보관함을 살펴보자.");

        return;

      }

      flagsRef.current.archiveDoorUnlocked = true;

      changeScene("archiveRoom", POSITIONS.archiveRoom);

      showMessage("철컥. 오래된 기록보관실이 열렸다. 실종 기록이 어딘가에 남아 있을 것이다.");

      return;

    }

    if (id === "archiveCabinet") {
      cabinetInspectRef.current = true;
      setCabinetDrawer(null);
      setCabinetInspectOpen(true);
      keysRef.current?.clear();
      return;
    }

    if (id === "archiveClock") {
      setInspectionName("정체불명의 초상화");
      setInspectionImage(INSPECTION_IMAGES.archiveClock);

      flagsRef.current.archiveClockFound = true;

      showMessage("낯선 인물의 초상화다. 누구인지 알 수 없다.\n액자 뒷면에는 붉은 글씨가 남아 있다.\n‘10시 13분. 시간은 거짓말하지 않아.’");

      return;

    }

    if (id === "archivePhoto") {

      flagsRef.current.archivePhotoFound = true;

      showMessage("찢어진 단체 사진 뒷면: '우리는 그날 둘이 아니었다.' 누가 함께 있었던 걸까?");

      return;

    }

    if (id === "archiveMissingFile") {

      if (!hasItem("missingRecord")) {

        addItem(ITEMS.missingRecord);

        flagsRef.current.missingRecordFound = true;

        showMessage("[동생의 실종 기록 획득] 실종 일자: 19██년 10월 ██일. 마지막 목격 장소: 폐쇄된 전시실. 뒤에서 속삭임이 들린다. '언니…… 내 이름도 잊은 거야?' ");

      } else {

        showMessage("실종 기록의 날짜 일부는 의도적으로 지워져 있다. 누가 기록을 훼손한 걸까?");

      }

      return;

    }

    if (id === "archiveSecretDrawer") {

      if (flagsRef.current.archiveSecretDrawerOpened) {

        showMessage("이미 열린 서랍이다. 누군가 동생의 이름을 일부러 지웠다는 단서가 남아 있다.");

      } else if (!flagsRef.current.archiveRosterFound || !flagsRef.current.archivePhotoFound || !flagsRef.current.missingRecordFound) {

        showMessage("봉인된 서랍이다. 학생 명부와 찢어진 사진, 실종 사건 기록을 먼저 조사해야 할 것 같다.");

      } else {

        openArchivePuzzle();

      }

      return;

    }

    // 21단계 — 이관 대장과 봉인된 봉투

    if (id === "archiveTransferLog") {

      flagsRef.current.archiveTransferLogRead = true;

      showMessage("이관 대장: 10시 13분 / 대상: 자매 중 동생 / 이동 경로: 폐쇄 전시실 → B1 보존 구역. 인솔자 이름은 검게 지워져 있다.");

      return;

    }

    if (id === "archiveSealedEnvelope") {

      if (!flagsRef.current.archiveTransferLogRead) {

        showMessage("봉투가 봉인되어 있다. 먼저 옆의 이관 대장을 확인하자.");

        return;

      }

      if (!hasItem("stairwellKey")) addItem(ITEMS.stairwellKey);

      if (!hasItem("lastTrace")) addItem(ITEMS.lastTrace);

      flagsRef.current.lastTraceFound = true;

      setInspectionImage(`/assets/objects/${ITEM_IMAGES.stairwellKey}`);
      showMessage("봉투 속에 B1 열쇠와 동생의 마지막 이동 기록이 있다. 동생은 10시 13분 지하 계단으로 향했다. [지하 계단 열쇠 / 마지막 행적 기록 획득]");

      return;

    }

    if (id === "stairwellDoor") {

      if (!hasItem("stairwellKey")) {

        showMessage("지하 철문이 잠겨 있다. 기록보관실의 봉인된 봉투를 찾아보자.");

        return;

      }

      flagsRef.current.stairwellUnlocked = true;

      changeScene("oldStairwell", POSITIONS.oldStairwell);

      showMessage("철컥. B1 열쇠로 문을 열었다. 차가운 공기와 함께 계단 아래에서 아이의 발소리가 들린다.");

      return;

    }

    if (id === "stairwellFootprints") {

      flagsRef.current.stairwellFootprintsFound = true;

      showMessage("작은 발자국이 지하 철문까지 이어져 있다. 발자국 옆에 더 큰 신발 자국도 남아 있다.");

      return;

    }

    if (id === "stairwellGate") {
    flagsRef.current.stairwellGateFound = true;
    flagsRef.current.undergroundStorageUnlocked = true;
    changeScene("undergroundStorage", POSITIONS.undergroundStorage);
    showMessage("무거운 철문이 열렸다. 지하 보존 구역이다. 녹음기 쪽에서 희미한 목소리가 들린다.");
    return;
  }

  // 22단계 — 지하 보존 구역
  if (id === "storageEntrance") {
    changeScene("oldStairwell", { x: 380, y: 360 });
    showMessage("지하 계단으로 돌아왔다.");
    return;
  }

  if (id === "storageFootprints") {
    flagsRef.current.storageFootprintsFound = true;
    showMessage("먼지 위 작은 발자국이 녹음기 앞에서 멈춰 있다. 옆에는 어른의 신발 자국이 겹쳐 있다.");
    return;
  }

  if (id === "storageRecorder") {
    if (!flagsRef.current.storageRecorderPlayed) {
      flagsRef.current.storageRecorderPlayed = true;
      flagsRef.current.storageShadowSeen = true;
      showMessage("치직…… '언니, 나 여기 있어. 그런데 왜 나를 기억하지 못해? 나를 잊지 마.' 녹음이 끝나자 전등이 꺼지고 얼굴 없는 여자의 그림자가 벽을 스친다.");
    } else {
      showMessage("테이프는 끝까지 돌아가 있다. 마지막에는 낯선 여자의 숨소리만 남아 있다.");
    }
    return;
  }

  if (id === "storageDrawer") {
    setInspectionName("봉인된 서랍");
    setInspectionImage(INSPECTION_IMAGES.storageDrawer);
    if (!flagsRef.current.storageRecorderPlayed) {
      showMessage("서랍에 봉인이 걸려 있다. 옆에 '음성 기록 확인 후 개봉'이라고 적혀 있다.");
      return;
    }
    if (!hasItem("memoryFragment04")) {
      flagsRef.current.storageDrawerOpened = true;
      flagsRef.current.memoryFragment04Found = true;
      addItem(ITEMS.memoryFragment04);
      addItem(ITEMS.sealedStorageRecord);
      showMessage("봉인이 풀렸다. 서랍에서 마지막 약속의 기억 조각과 보존 구역 기록을 발견했다. [기억 조각 04 획득] [봉인된 기록 획득]");
      return;
    }
    showMessage("서랍은 이미 열려 있다. 남은 것은 먼지뿐이다.");
    return;
  }

  if (id === "passageEntrance") {
    changeScene("undergroundStorage", { x: 480, y: 245 });
    showMessage("다시 지하 보존 구역으로 돌아왔다.");
    return;
  }
  if (id === "passageWallNote") {
    flagsRef.current.passageWallNoteFound = true;
    showMessage("벽에 동생의 필체가 남아 있다. '언니, 목소리를 믿지 마. 우리의 약속을 기억해.'");
    return;
  }
  if (id === "passageMirror") {
    setInspectionName("금이 간 거울");
    setInspectionImage(INSPECTION_IMAGES.passageMirror);
    flagsRef.current.passageMirrorSeen = true;
    showMessage("금 간 거울에 얼굴 없는 여자가 비친다. 돌아보자 아무도 없다. '네가 찾는 아이의 목소리는 내가 더 잘 알아.'");
    return;
  }
  if (id === "passageVoice") {
    if (flagsRef.current.passageVoiceSolved) {
      showMessage("가짜 목소리는 사라졌다. 동생의 진짜 약속만이 희미하게 남아 있다.");
      return;
    }
    if (!flagsRef.current.passageWallNoteFound) {
      showMessage("'언니, 나 여기 있어.' 목소리가 이상하다. 먼저 주변의 흔적을 조사하자.");
      return;
    }
    keysRef.current.clear();
    passagePuzzleOpenRef.current = true;
    setPassagePuzzleOpen(true);
    setPassageChoice("");
    return;
  }
  if (id === "passageEndDoor") {
    if (!flagsRef.current.passageVoiceSolved || !hasItem("memoryFragment05")) {
      showMessage("문이 잠겨 있다. 통로의 가짜 목소리를 먼저 밝혀야 한다.");
      return;
    }
    if (!hasItem("passageNote")) addItem(ITEMS.passageNote);
    flagsRef.current.passageEndDoorFound = true;
    flagsRef.current.forgottenRoomUnlocked = true;
    changeScene("forgottenRoom", POSITIONS.forgottenRoom);
    showMessage("기억 조각 05가 빛나자 문이 열린다. 그 너머에는 동생의 물건이 놓인 작은 방이 있다.");
    return;
  }
  if (id === "forgottenExit") {
    changeScene("hiddenPassage", { x: 530, y: 195 });
    showMessage("다시 어두운 통로로 나왔다.");
    return;
  }
  if (id === "forgottenDrawing") {
    setInspectionName("동생의 낡은 그림");
    setInspectionImage(INSPECTION_IMAGES.forgottenDrawing);
    flagsRef.current.forgottenDrawingFound = true;
    showMessage("동생의 그림에는 두 자매가 손을 잡고 있다. 뒷면에는 '언니는 날 두고 가지 않았어'라고 적혀 있다.");
    return;
  }
  if (id === "forgottenRecorder") {
    flagsRef.current.forgottenRecorderPlayed = true;
    showMessage("치직…… 동생: '언니는 나를 버리지 않았어.' 여자: '하지만 네 기억은 그렇게 말하지 않지.' 녹음이 끊겼다.");
    return;
  }
  if (id === "forgottenGuardLog") {
    flagsRef.current.forgottenGuardLogFound = true;
    if (!hasItem("guardIdentityClue")) addItem(ITEMS.guardIdentityClue);
    showMessage("10시 13분. 경비 교대 기록이 누군가에 의해 고쳐져 있다. 경비복을 입은 사람의 정체는 여전히 불명확하다. [경비 근무 교대 기록 획득]");
    return;
  }
  if (id === "forgottenMemory") {
    setInspectionName("찢어진 기억의 사진");
    setInspectionImage(INSPECTION_IMAGES.forgottenMemory);
    if (!flagsRef.current.forgottenDrawingFound || !flagsRef.current.forgottenRecorderPlayed || !flagsRef.current.forgottenGuardLogFound) {
      showMessage("찢어진 사진이 흐릿하게 흔들린다. 그림과 녹음 기록, 경비 기록을 먼저 조사해야 한다.");
      return;
    }
    if (!hasItem("memoryFragment06")) {
      addItem(ITEMS.memoryFragment06);
      flagsRef.current.memoryFragment06Found = true;
      showMessage("사진 속 기억이 이어진다. 나는 동생의 손을 놓지 않았다. 누군가 우리의 기억을 뒤바꿨다. [기억 조각 06 획득]");
      return;
    }
    showMessage("복원된 기억이 속삭인다. '언니는 나를 버리지 않았어.'");
    return;
  }
  if (id === "forgottenFinalDoor") {
    if (!hasItem("memoryFragment06")) {
      showMessage("봉인된 문이다. 이 방에 흩어진 기억을 먼저 복원해야 한다.");
      return;
    }
    flagsRef.current.forgottenFinalDoorFound = true;
    changeScene("sealedMemoryRoom", POSITIONS.sealedMemoryRoom);
    showMessage("기억 조각 06이 빛나자 봉인된 문이 열린다. 거울과 오래된 사진이 놓인 방이다.");
    return;
  }
  if (id === "storageHiddenPassage") {
    if (!hasItem("memoryFragment04")) {
      showMessage("벽에 기억 조각 모양의 홈이 있다. 아직 열리지 않는다.");
      return;
    }
    if (!flagsRef.current.storageHiddenPassageOpened) {
      flagsRef.current.storageHiddenPassageOpened = true;
      showMessage("기억 조각이 빛나자 벽이 움직인다. 통로 너머에서 여자가 속삭인다. '그 아이를 찾으면 네가 잊은 진실도 알게 될 거야.' [숨겨진 통로 발견]");
      return;
    }
    changeScene("hiddenPassage", POSITIONS.hiddenPassage);
    showMessage("숨겨진 통로에 들어섰다. 어둠 속에서 동생과 똑같은 목소리가 들려온다. '언니, 나 여기 있어.'");
    return;
  }

  if (id === "stairwellExit") {
    changeScene("hallway", { x: 645, y: 195 });
    showMessage("지하 계단에서 복도로 돌아왔다.");
    return;
  }

  if (id === "archiveExit") {
    changeScene("hallway", { x: 230, y: 195 });
    showMessage("기록보관실 문을 닫았다. 복도는 아까보다 더 조용해졌다.");
    return;
  }

  showMessage(object.message);
}

  // 키보드에서 최신 이벤트 함수 사용

  actionsRef.current = {

    closeMessage,

    openInventory,

    closeInventory,

    openPause,

    closePause,

    closePuzzle,

    closeArchivePuzzle,

    closePassagePuzzle,

    interactWithObject,

  };

  // ======================================

  // 키보드

  // ======================================

  useEffect(() => {

    function onKeyDown(event) {

      const key = normalizeKey(event.key);

      const controls = settingsRef.current.controls || {};

      const actions = actionsRef.current;

      if (cabinetInspectRef.current) {
        if (key === "escape" || key === "e") {
          event.preventDefault();
          cabinetInspectRef.current = false;
          setCabinetInspectOpen(false);
        }
        return;
      }
      if (filmOpenRef.current || finaleOpenRef.current) return;
      if (passagePuzzleOpenRef.current) {
        if (key === "escape") {
          event.preventDefault();
          actions.closePassagePuzzle();
        }
        return;
      }



    if (archivePuzzleOpenRef.current) {

      if (key === "escape") {

        event.preventDefault();

        actionsRef.current.closeArchivePuzzle();

      }

      return;

    }

    if (puzzleOpenRef.current) {

        if (key === "escape") {

          event.preventDefault();

          actions.closePuzzle();

        }

        return;

      }

      const handledKeys = [

        "w",

        "a",

        "s",

        "d",

        "arrowup",

        "arrowdown",

        "arrowleft",

        "arrowright",

        "shift",

        "e",

        "i",

        "escape",

        "q",

        ...Object.values(controls).map(normalizeKey),

      ];

      if (handledKeys.includes(key)) {

        event.preventDefault();

      }

      if (

        settingsOpenRef.current ||

        jumpScareRef.current

      ) {

        return;

      }

      if (event.repeat) return;

      if (inventoryOpenRef.current) {

        if (key === "i" || key === "escape") {

          actions.closeInventory();

        }

        return;

      }

      if (key === "i") {
        if (questOpenRef.current) setQuestJournalOpen(false);
        actions.openInventory();
        return;
      }

      if (key === "q" && !pausedRef.current && !messageRef.current) {
        setQuestJournalOpen(!questOpenRef.current);
        return;
      }

      if (questOpenRef.current && key === "escape") {
        setQuestJournalOpen(false);
        return;
      }
      if (questOpenRef.current) return;

      const pauseKey = normalizeKey(

        controls.pause || "escape"

      );

      if (key === pauseKey || key === "escape") {

        if (messageRef.current) {

          actions.closeMessage();

        } else if (pausedRef.current) {

          actions.closePause();

        } else {

          actions.openPause();

        }

        return;

      }

      if (pausedRef.current) return;

      const interactKey = normalizeKey(

        controls.interact || "e"

      );

      if (key === interactKey) {

        if (messageRef.current) {

          actions.closeMessage();

          return;

        }

        const currentObjects = (

          MAPS[sceneRef.current] || []

        ).filter(

          (object) =>

            (!object.requiresChase || flagsRef.current.classroomChaseCompleted) &&

            (!object.requiresGuardEscape || flagsRef.current.guardChaseCompleted) &&

      (!object.requiresSecretDrawer || flagsRef.current.archiveSecretDrawerOpened) &&

      (!object.requiresLastTrace || flagsRef.current.lastTraceFound)

        );

        const object = getNearbyObject(

          playerRef.current,

          currentObjects

        );

        if (object) {

          actions.interactWithObject(object);

        }

        return;

      }

      keysRef.current.add(key);

    }

    function onKeyUp(event) {

      keysRef.current.delete(normalizeKey(event.key));

    }

    function onBlur() {

      keysRef.current.clear();
      touchDirectionsRef.current = [];
      touchRunningRef.current = false;

      setRunning(false);
      if (!finaleOpenRef.current && !jumpScareRef.current) actionsRef.current.openPause();

    }

    window.addEventListener("keydown", onKeyDown);

    window.addEventListener("keyup", onKeyUp);

    window.addEventListener("blur", onBlur);

    return () => {

      window.removeEventListener("keydown", onKeyDown);

      window.removeEventListener("keyup", onKeyUp);

      window.removeEventListener("blur", onBlur);

    };

  }, []);

  // ======================================

  // 이동 + 추격

  // ======================================

  useEffect(() => {

    let frameId;

    let lastTime = null;
    let lastVisualUpdate = 0;
    let lastEnemyVisualUpdate = 0;
    let lastWalkingState = false;
    let lastRunningState = false;

    function update(timestamp) {

      if (lastTime === null) lastTime = timestamp;

      const delta = Math.min(

        (timestamp - lastTime) / 1000,

        0.05

      );

      lastTime = timestamp;

      const blocked =

        cabinetInspectRef.current || questOpenRef.current ||
        pausedRef.current ||

        settingsOpenRef.current ||

        inventoryOpenRef.current ||

        puzzleOpenRef.current ||

        archivePuzzleOpenRef.current ||
        passagePuzzleOpenRef.current ||
        finaleOpenRef.current ||



        filmOpenRef.current ||



        messageRef.current ||

        jumpScareRef.current;

      if (!blocked) {

        playTimeRef.current += delta;

        const keys = getMovementKeys(keysRef.current, touchDirectionsRef.current, touchRunningRef.current);

        const controls = settingsRef.current.controls || {};

        function pressed(action, fallback) {

          return keys.has(

            normalizeKey(controls[action] || fallback)

          );

        }

        let dx = 0;

        let dy = 0;

        if (pressed("up", "w") || keys.has("arrowup")) {

          dy -= 1;

        }

        if (pressed("down", "s") || keys.has("arrowdown")) {

          dy += 1;

        }

        if (pressed("left", "a") || keys.has("arrowleft")) {

          dx -= 1;

        }

        if (pressed("right", "d") || keys.has("arrowright")) {

          dx += 1;

        }

        // 마지막 이동 방향을 기억해 정지 중에도 바라보는 방향을 유지한다.
        if (dx !== 0 || dy !== 0) {
          const nextFacing = Math.abs(dx) > Math.abs(dy)
            ? (dx > 0 ? "right" : "left")
            : (dy > 0 ? "down" : "up");
          if (facingRef.current !== nextFacing) {
            facingRef.current = nextFacing;
            setFacing(nextFacing);
          }
        }

        const wantsToMove = dx !== 0 || dy !== 0;
        const isRunning = wantsToMove && (keys.has("shift") || pressed("run", "shift"));
        let actuallyMoved = false;

        if (wantsToMove) {
          const speed = isRunning ? RUN_SPEED : WALK_SPEED;
          const current = playerRef.current;
          const currentObjects = (MAPS[sceneRef.current] || []).filter(
            (object) =>
              (!object.requiresChase || flagsRef.current.classroomChaseCompleted) &&
              (!object.requiresGuardEscape || flagsRef.current.guardChaseCompleted) &&
              (!object.requiresSecretDrawer || flagsRef.current.archiveSecretDrawerOpened) &&
              (!object.requiresLastTrace || flagsRef.current.lastTraceFound)
          );

          const next = movePlayerSafely(current, dx, dy, speed, delta, currentObjects, sceneRef.current);
          actuallyMoved = next !== current;
          if (actuallyMoved) {
            playerRef.current = next;
            // 좌표/충돌은 매 프레임, 무거운 React 전체 화면 갱신은 초당 최대 30회.
            if (timestamp - lastVisualUpdate >= 33) {
              setPlayer(next);
              lastVisualUpdate = timestamp;
            }
          }
        }

        if (lastWalkingState !== actuallyMoved) {
          if (!actuallyMoved) setPlayer(playerRef.current);
          lastWalkingState = actuallyMoved;
          setWalking(actuallyMoved);
        }
        const nowRunning = actuallyMoved && isRunning;
        if (lastRunningState !== nowRunning) {
          lastRunningState = nowRunning;
          setRunning(nowRunning);
        }

        // 환영 추격

        if (

          chaseActiveRef.current &&

          sceneRef.current === "classroom"

        ) {

          const target = playerRef.current;

          const ghost = ghostPositionRef.current;

          const dxGhost = target.x - ghost.x;

          const dyGhost = target.y - ghost.y;

          if (dxGhost !== 0 || dyGhost !== 0) {
            const direction = Math.abs(dxGhost) > Math.abs(dyGhost)
              ? (dxGhost > 0 ? "right" : "left")
              : (dyGhost > 0 ? "down" : "up");
            if (enemyFacingRef.current.ghost !== direction) {
              enemyFacingRef.current.ghost = direction;
              setEnemyFacing((prev) => ({ ...prev, ghost: direction }));
            }
          }

          const distance = Math.hypot(

            dxGhost,

            dyGhost

          );

          if (distance > 0) {

            const movement = Math.min(

              distance,

              GHOST_SPEED * delta

            );

            const nextGhost = {

              x:

                ghost.x +

                (dxGhost / distance) * movement,

              y:

                ghost.y +

                (dyGhost / distance) * movement,

            };

            ghostPositionRef.current = nextGhost;
            if (timestamp - lastEnemyVisualUpdate >= 33) setGhostPosition(nextGhost);

          }

          if (distance < 35) {

            actionsRef.current.caughtByGhost?.();

          }

        }

        // 석상 AI: 순찰 → 시야 범위 진입 시 추격 → 장애물 우회.
        if (guardActiveRef.current && sceneRef.current === "closedExhibit") {
          const target = playerRef.current;
          const guard = guardPositionRef.current;
          const ai = statueAiRef.current;
          const distanceToPlayer = Math.hypot(target.x - guard.x, target.y - guard.y);
          if (distanceToPlayer < 260) ai.pursuing = true;
          const patrolPoints = [
            { x: 475, y: 240 },
            { x: 470, y: 293 },
            { x: 320, y: 299 },
            { x: 300, y: 170 },
          ];
          const patrolTarget = patrolPoints[ai.patrolIndex % patrolPoints.length];
          if (!ai.pursuing && Math.hypot(patrolTarget.x - guard.x, patrolTarget.y - guard.y) < 24) {
            ai.patrolIndex += 1;
          }
          const destination = ai.pursuing
            ? target
            : patrolPoints[ai.patrolIndex % patrolPoints.length];
          const obstacles = SCENE_OBSTACLES.closedExhibit;

          if (timestamp - ai.lastPlan > 700) {
            ai.path = findEnemyPath(guard, destination, obstacles, "closedExhibit", 42);
            ai.lastPlan = timestamp;
          }
          while (ai.path.length > 0 &&
            Math.hypot(ai.path[0].x - guard.x, ai.path[0].y - guard.y) < 6) {
            ai.path.shift();
          }
          const waypoint = ai.path[0];
          if (waypoint) {
            const dxGuard = waypoint.x - guard.x;
            const dyGuard = waypoint.y - guard.y;
            const distance = Math.hypot(dxGuard, dyGuard);
            if (distance > 0.1) {
              const movement = Math.min(distance, GUARD_SPEED * delta);
              const stepX = (dxGuard / distance) * movement;
              const stepY = (dyGuard / distance) * movement;
              const next = { ...guard };
              if (enemyCanMove(next.x + stepX, next.y, obstacles, "closedExhibit", 42)) next.x += stepX;
              if (enemyCanMove(next.x, next.y + stepY, obstacles, "closedExhibit", 42)) next.y += stepY;
              const direction = Math.abs(stepX) > Math.abs(stepY)
                ? (stepX > 0 ? "right" : "left")
                : (stepY > 0 ? "down" : "up");
              if (enemyFacingRef.current.guard !== direction) {
                enemyFacingRef.current.guard = direction;
                setEnemyFacing((prev) => ({ ...prev, guard: direction }));
              }
              if (next.x !== guard.x || next.y !== guard.y) {
                guardPositionRef.current = next;
                if (timestamp - lastEnemyVisualUpdate >= 33) setGuardPosition(next);
              }
            }
          }
          if (distanceToPlayer < 43) actionsRef.current.caughtByGuard?.();
        }
        if (timestamp - lastEnemyVisualUpdate >= 33) lastEnemyVisualUpdate = timestamp;

      } else {



        touchDirectionsRef.current = [];
        touchRunningRef.current = false;
        if (lastRunningState) { lastRunningState = false; setRunning(false); }
        if (lastWalkingState) { lastWalkingState = false; setPlayer(playerRef.current); setWalking(false); }

      }



      frameId = requestAnimationFrame(update);

    }

    frameId = requestAnimationFrame(update);

    return () => cancelAnimationFrame(frameId);

  }, []);

  // 추격 중 잡혔을 때 최신 함수 참조

  actionsRef.current.caughtByGhost = caughtByGhost;

  actionsRef.current.caughtByGuard = caughtByGuard;

  // ======================================

  // 화면

  // ======================================

  const [inventoryDetailId, setInventoryDetailId] = useState(null);
  const filteredInventory = inventoryCategory === "all"
    ? inventory
    : inventory.filter((item) => getItemCategory(item) === inventoryCategory);
  const inventoryPageCount = Math.max(1, Math.ceil(filteredInventory.length / INVENTORY_PAGE_SIZE));
  const visibleInventoryPage = Math.min(inventoryPage, inventoryPageCount - 1);

  const collectedFragments = inventory.filter((item) => /^memoryFragment0[1-6]$/.test(item.id)).length;
  const questSteps = getQuestSteps(scene, flagsRef.current, inventory, finaleOpen);
  const currentQuestIndex = questSteps.findIndex((step) => !step.done);
  const visibleQuestSteps = questSteps
    .filter((step, index) => step.done || index === currentQuestIndex)
    .slice(-7);
  const completedQuestCount = questSteps.filter((step) => step.done).length;
  // 신규 목표는 기존 기록창을 안전한 시점에 자동으로 열어 안내한다.
  const activeQuestId = questSteps[currentQuestIndex]?.id ?? null;
  const previousQuestId = useRef(activeQuestId);
  const [pendingQuestId, setPendingQuestId] = useState(null);
  useEffect(() => {
    if (previousQuestId.current !== activeQuestId) {
      previousQuestId.current = activeQuestId;
      setPendingQuestId(activeQuestId);
    }
  }, [activeQuestId]);
  const questNoticeBlocked = paused || settingsOpen || inventoryOpen ||
    cabinetInspectOpen || puzzleOpen || archivePuzzleOpen || passagePuzzleOpen ||
    filmOpen || finaleOpen || Boolean(message) || jumpScare || chaseActive || guardActive;
  useEffect(() => {
    if (!pendingQuestId || questNoticeBlocked || questOpen) return;
    const timer = window.setTimeout(() => {
      setQuestJournalOpen(true);
      setPendingQuestId(null);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [pendingQuestId, questNoticeBlocked, questOpen]);
  useEffect(() => {
    if (questOpen && !questNoticeBlocked) setPendingQuestId(null);
  }, [questOpen, questNoticeBlocked]);


  return (

    <main className={`demo-game ${touchDevice ? "mf-touch-device" : ""}`}>

      <section

        className="demo-game-container mf-cinematic-ui"

        style={{

          transform: `scale(${screenScale})`,
          position: "relative",
          width: GAME_WIDTH,
          height: GAME_HEIGHT,
          minWidth: GAME_WIDTH,
          minHeight: GAME_HEIGHT,
          flex: `0 0 ${GAME_WIDTH}px`,

        }}

      >

        {/* 몰입형 HUD: 큰 네모 패널 없이 목표만 간결하게 표시 */}
        <header className="demo-hud">
          <span>기억의 숲 <em>— 잊힌 꿈</em></span>
          <span>{getChapterName(scene)}</span>
        </header>

        <aside className="demo-progress-panel" aria-label="현재 진행 목표">
          <div className="demo-progress-heading">
            <strong>현재 목표</strong>
            <span>기억 조각 {collectedFragments} / {MEMORY_FRAGMENT_TOTAL}</span>
          </div>
          <p>{getDemoObjective(scene, flagsRef.current, inventory)}</p>
          <div className="demo-progress-fragments" aria-label="기억 조각 수집 현황">
            {Array.from({ length: MEMORY_FRAGMENT_TOTAL }, (_, index) => {
              const id = `memoryFragment0${index + 1}`;
              const collected = inventory.some((item) => item.id === id);
              return <span key={id} className={collected ? "is-collected" : ""} title={`기억 조각 ${index + 1}: ${collected ? "수집" : "미수집"}`}>{collected ? "◆" : "◇"}</span>;
            })}
          </div>
        </aside>

        <button
          type="button"
          className={`demo-quest-toggle ${pendingQuestId ? "mf-quest-new" : ""}`}
          aria-expanded={questOpen}
          aria-controls="demo-quest-journal"
          onClick={() => setQuestJournalOpen(!questOpenRef.current)}
        >
          {questOpen ? "기록 닫기" : pendingQuestId ? "✦ 신규 퀘스트 · Q" : "Q · 퀘스트 기록"}
        </button>

        {questOpen && (
          <aside id="demo-quest-journal" className="demo-quest-journal" aria-label="퀘스트 기록">
            <div className="demo-quest-journal-header">
              <div>
                <small>MEMORY / JOURNAL</small>
                <h3>잊힌 기억의 기록</h3>
              </div>
              <button type="button" onClick={() => setQuestJournalOpen(false)} aria-label="퀘스트 기록 닫기">×</button>
            </div>
            <p className="demo-quest-journal-intro">완료한 조사와 지금 따라가야 할 단서가 기록된다.</p>
            <div className="demo-quest-journal-count">진행 기록 {completedQuestCount} / {questSteps.length}</div>
            <ul>
              {visibleQuestSteps.map((quest) => (
                <li key={quest.id} className={quest.done ? "is-done" : "is-current"}>
                  <strong><span aria-hidden="true">{quest.done ? "☑" : "☐"}</span> {quest.title}</strong>
                  <small>{quest.detail}</small>
                </li>
              ))}
            </ul>
            <p className="demo-quest-journal-help">Q 또는 ESC로 닫기 · I 인벤토리</p>
          </aside>
        )}

        <div className="demo-room-viewport">

          <div

            className={`demo-room ${

              scene === "hallway"

                ? "demo-hallway"

                : scene === "classroom"

                ? "demo-classroom"

                : scene === "closedExhibit"

                ? "demo-closed-exhibit"

                : scene === "archiveRoom"

                ? "demo-archive-room"

                : scene === "oldStairwell"

                ? "demo-old-stairwell"

                : scene === "undergroundStorage"

                ? "demo-underground-storage"

                : scene === "hiddenPassage"

                ? "demo-hidden-passage"

                : scene === "sealedMemoryRoom"
                ? "demo-sealed-memory-room"
                : scene === "forgottenRoom"

                ? "demo-forgotten-room"

                : ""

            }`}

          >
            {ROOM_BACKGROUNDS[scene] && (
              <img
                key={scene}
                className="demo-room-art"
                src={ROOM_BACKGROUNDS[scene]}
                alt=""
                draggable="false"
                onError={(event) => { event.currentTarget.style.display = "none"; }}
              />
            )}

            {/* 복도 조명 */}

            {scene === "hallway" && (

              <>

                <div

                  className={`demo-hallway-light ${

                    lightOn ? "is-on" : "is-off"

                  }`}

                />

                <div className="demo-hallway-darkness" />

              </>

            )}

            {/* 맵 오브젝트 */}

            {visibleObjects.map((object) => (

              <div

                key={object.id}

                className={`demo-object demo-${object.id}`}

                style={{

                  left: object.x,

                  top: object.y,

                  width: object.width,

                  height: object.height,

                }}

              >
                {OBJECT_IMAGES[object.id] && (
                  <img
                    className="demo-object-art"
                    src={OBJECT_IMAGES[object.id]}
                    alt=""
                    draggable="false"
                    onError={(event) => { event.currentTarget.style.display = "none"; }}
                  />
                )}
                {/* 이름표는 표시하지 않고 E키 조사 판정만 유지합니다. */}
              </div>

            ))}

            {/* 교실 정전 */}

            {scene === "classroom" &&

              !classroomLightOn && (

                <div

                  style={{

                    position: "absolute",

                    inset: 0,

                    zIndex: 5,

                    background: "rgba(0,0,0,0.55)",

                    pointerEvents: "none",

                  }}

                />

              )}

            {/* 동생의 환영 */}

            {scene === "classroom" &&

              chaseActive && (

                <div

                  className={`demo-chase-ghost ${enemySprites["jin-saeri"] ? "has-enemy-sprite" : ""}`}

                  style={{

                    position: "absolute",

                    left: ghostPosition.x,

                    top: ghostPosition.y,

                    width: 40,

                    height: 52,

                    zIndex: 12,

                    background: "#050409",

                    borderRadius:

                      "45% 45% 15% 15%",

                    boxShadow:

                      "0 0 20px #850022, 0 0 35px #000",

                    pointerEvents: "none",

                  }}

                >

                  {enemySprites["jin-saeri"] ? (
                    <span
                      className="demo-enemy-sprite demo-enemy-ghost-sprite"
                      style={{ backgroundImage: `url(/assets/enemies/char_saeri_${enemyFacing.ghost}_${String(enemyFrame + 1).padStart(2, "0")}.png)` }}
                      aria-hidden="true"
                    />
                  ) : <div

                    style={{

                      position: "absolute",

                      top: 12,

                      left: 6,

                      width: 5,

                      height: 5,

                      borderRadius: "50%",

                      background: "#e93d56",

                      boxShadow:

                        "13px 0 #e93d56, 0 0 12px #e93d56",

                    }}

                  />}

                </div>

              )}

            {/* 18단계: 조각상 */}

            {scene === "closedExhibit" && guardActive && (

              <div className={`demo-guard ${enemySprites.statue ? "has-enemy-sprite" : ""}`} style={{ left: guardPosition.x, top: guardPosition.y }}>

                {enemySprites.statue ? (
                  <span
                    className="demo-enemy-sprite demo-enemy-guard-sprite"
                    style={{ backgroundImage: `url(/assets/enemies/enemy_giant_statue_${enemyFacing.guard}_${String(enemyFrame + 1).padStart(2, "0")}.png)` }}
                    aria-hidden="true"
                  />
                ) : <span className="demo-guard-eyes" />}

              </div>

            )}



            {/* 플레이어 */}

            <div

              className={`demo-player ${
                running ? "is-running" : ""
              } ${spriteReady ? "has-character-sprite" : ""}`}

              style={{

                left: player.x,

                top: player.y,

                zIndex: 15,
              }}
            >
              {spriteReady && (
                <span
                  className={`demo-character-sprite ${walking ? "is-walking" : ""} ${running ? "is-running" : ""}`}
                  data-facing={facing}
                  style={{
                    backgroundImage: `url("${playerFramePath(facing, walking ? PLAYER_WALK_FRAMES[playerFrame] : 1)}")`,
                  }}
                  aria-hidden="true"
                />
              )}
            </div>

            {/* 조사 표시 */}

            {nearbyObject &&

              !message &&

              !paused &&

              !settingsOpen &&

              !inventoryOpen &&

              !puzzleOpen &&

              !archivePuzzleOpen &&

              !jumpScare && (

                <div

                  className="demo-interaction-hint"

                  style={{

                    left:

                      INTERACTION_ACCESS_POINTS[nearbyObject.id]?.x ??
                      (nearbyObject.x + nearbyObject.width / 2),

                    top: (INTERACTION_ACCESS_POINTS[nearbyObject.id]?.y ?? nearbyObject.y) - 20,

                  }}

                >

                  {nearbyObject.id === "exhibitKeyBox"
                    ? "E · 열쇠 보관함 조사"
                    : nearbyObject.id === "hallwayPhoto"
                      ? "E · 사진 조사"
                      : "E 조사"}

                </div>

              )}

          </div>

        </div>

        <footer className="demo-controls">

          WASD / 방향키 이동 · Shift 달리기 ·

          E 조사 · I 인벤토리 · ESC 메뉴

        </footer>

        {chaseActive && !paused && !message && (

          <div className="demo-chase-warning">

            도망쳐! 교실 문으로 향해야 해!

          </div>

        )}

        {/* 대사 — 조사 이미지와 본문을 독립된 열에 배치 */}
        {message && (
          <div className={`demo-dialogue mf-dialogue-refined ${inspectionName ? "is-inspection" : ""} ${inspectionImage ? "has-evidence" : ""}`}
               role="status" aria-live="polite">
            <style>{`
#root .demo-game-container .demo-dialogue.mf-dialogue-refined {
  box-sizing: border-box !important;
  position: absolute !important; left: 52px !important; right: 52px !important;
  bottom: 70px !important; top: auto !important; width: auto !important;
  height: auto !important; min-height: 0 !important; max-height: none !important;
  margin: 0 !important; padding: 20px 26px !important;
  display: block !important; transform: none !important;
  border: 1px solid #4d3c4b !important;
  border-image: none !important;
  border-radius: 5px !important;
  background: linear-gradient(110deg, #1b111c 0%, #14121c 60%, #10141e 100%) !important;
  box-shadow: 0 12px 38px #000b !important;
  color: #e9dce3 !important; animation: none !important; overflow: visible !important;
}
#root .demo-game-container .mf-dialogue-refined::before,
#root .demo-game-container .mf-dialogue-refined::after { content: none !important; display: none !important; }
#root .demo-game-container .mf-dialogue-refined .demo-dialogue-layout {
  display: grid !important; grid-template-columns: 180px minmax(0,1fr) !important;
  align-items: stretch !important; gap: 25px !important; width: 100% !important;
  height: auto !important; min-height: 0 !important; max-height: none !important;
  overflow: visible !important;
}
#root .demo-game-container .mf-dialogue-refined.has-evidence .demo-dialogue-layout {
  grid-template-columns: 180px minmax(0,1fr) 216px !important;
}
#root .demo-game-container .mf-dialogue-refined .demo-dialogue-portrait {
  box-sizing: border-box !important; position: relative !important;
  width: 180px !important; height: 174px !important; margin: 0 !important; padding: 0 !important;
  align-self: center !important; display: grid !important; place-items: center !important;
  border: 1px solid #5f495b !important; border-radius: 3px !important;
  background: radial-gradient(ellipse at bottom, #493040, #15121c 75%) !important;
  box-shadow: none !important; overflow: hidden !important;
}
#root .demo-game-container .mf-dialogue-refined .demo-dialogue-portrait img {
  position: absolute !important; display: block !important;
  width: var(--mf-portrait-w, 230%) !important;
  height: var(--mf-portrait-h, 230%) !important;
  left: var(--mf-portrait-x, -65%) !important;
  top: var(--mf-portrait-y, 3%) !important;
  object-fit: contain !important; object-position: center top !important;
  max-width: none !important; max-height: none !important; margin: 0 !important;
  transform: none !important;
  clip-path: inset(0 0 var(--mf-portrait-clip, 0%) 0) !important;
  image-rendering: auto !important;
}
#root .demo-game-container .mf-dialogue-refined .demo-dialogue-content {
  display: flex !important; flex-direction: column !important; justify-content: space-between !important;
  align-items: stretch !important; gap: 10px !important; min-width: 0 !important; min-height: 0 !important;
  height: auto !important; max-height: none !important; padding: 0 !important; margin: 0 !important;
  border: 0 !important; background: transparent !important; overflow: visible !important;
}
#root .demo-game-container .mf-dialogue-refined .demo-dialogue-content > .demo-inspection-name {
  position: static !important; display: block !important; width: auto !important;
  padding: 0 0 10px !important; margin: 0 !important; font-size: 22px !important;
  line-height: 1.3 !important; letter-spacing: 1.5px !important; color: #e3a7b7 !important;
  background: transparent !important; border: 0 !important; border-bottom: 1px solid #513746 !important;
  border-radius: 0 !important; box-shadow: none !important; text-shadow: none !important;
  animation: none !important; white-space: normal !important;
}
#root .demo-game-container .mf-dialogue-refined .demo-inspection-name::before,
#root .demo-game-container .mf-dialogue-refined .demo-inspection-name::after { content: none !important; display: none !important; }
#root .demo-game-container .mf-dialogue-refined .demo-dialogue-content p {
  display: block !important; position: static !important; flex: 1 0 auto !important;
  margin: 0 !important; padding: 0 !important; height: auto !important; max-height: none !important;
  font-family: "Noto Serif KR", "Batang", Georgia, serif !important;
  font-size: 22px !important; font-weight: 400 !important; line-height: 1.75 !important;
  letter-spacing: .15px !important; color: #eee6df !important;
  text-align: left !important; white-space: pre-line !important;
  word-break: keep-all !important; overflow-wrap: break-word !important;
  line-break: strict !important; text-wrap: pretty !important;
  overflow: visible !important; text-shadow: none !important;
}
#root .demo-game-container .mf-dialogue-refined .mf-dialogue-evidence {
  box-sizing: border-box; display: grid; grid-template-rows: auto 148px; align-content: center;
  gap: 8px; margin: 0; padding: 12px; border: 1px solid #5a414e; border-radius: 3px;
  background: #0e0c13; min-width: 0; align-self: center;
}
#root .demo-game-container .mf-dialogue-refined .mf-dialogue-evidence figcaption {
  font-size: 13px; letter-spacing: 2px; color: #b08c9d; line-height: 1.2; text-align: center;
}
#root .demo-game-container .mf-dialogue-refined .mf-dialogue-evidence img {
  display: block; width: 100% !important; height: 100% !important; max-width: 100% !important;
  max-height: 148px !important; min-height: 0 !important; margin: 0 !important;
  object-fit: contain !important; object-position: center !important;
}
#root .demo-game-container .mf-dialogue-refined .demo-dialogue-content > .mf-dialogue-close-hint {
  display: block !important; position: static !important; margin: 0 !important;
  font-size: 15px !important; color: #b9a5b3 !important; text-align: right !important; text-shadow: none !important;
}
#root .demo-game-container .mf-dialogue-refined .mf-touch-dialogue-close {
  position: static !important; align-self: flex-end !important; min-height: 44px !important;
  margin: 0 !important; padding: 8px 18px !important; font-size: 17px !important;
  border: 1px solid #956279 !important; border-radius: 3px !important;
  background: #392332 !important; color: #f2e0e8 !important; box-shadow: none !important;
  cursor: pointer; touch-action: manipulation;
}
`}</style>
            <div className="demo-dialogue-layout">
              <div className="demo-dialogue-portrait" aria-label="캐릭터 상반신 초상화">
                <img src={playerFramePath("down", 1)} alt="주인공 상반신" draggable="false"
                  onLoad={fitDialoguePortrait}
                  onError={(event) => { event.currentTarget.style.display = "none"; }} />
              </div>
              <div className="demo-dialogue-content">
                {inspectionName && <strong className="demo-inspection-name">{inspectionName}</strong>}
                <p>{formatDialogueLines(message)}</p>
                {touchDevice ? (
                  <button type="button" className="mf-touch-dialogue-close" onClick={closeMessage}>다음 / 닫기 ▶</button>
                ) : <span className="mf-dialogue-close-hint">E 또는 ESC로 닫기</span>}
              </div>
              {inspectionImage && (
                <figure className="mf-dialogue-evidence" key={inspectionImage}>
                  <figcaption>기억의 단서 / EVIDENCE</figcaption>
                  {inspectionImage === `/assets/objects/${ITEM_IMAGES.oldFilm}` ? (
                    <SealedDrawerEvidence key={inspectionImage} src={inspectionImage} label="낡은 필름" fileName={ITEM_IMAGES.oldFilm} />
                  ) : inspectionImage === INSPECTION_IMAGES.archiveSecretDrawer ? (
                    <SealedDrawerEvidence key={inspectionImage} src={inspectionImage} />
                  ) : inspectionImage === INSPECTION_IMAGES.exhibitFilmProjector ? (
                    <SealedDrawerEvidence key={inspectionImage} src={inspectionImage} label="낡은 영사기" fileName="film-projector.png" />
                  ) : inspectionImage === INSPECTION_IMAGES.exhibitKeyBox ? (
                    <SealedDrawerEvidence key={inspectionImage} src={inspectionImage} label="경비의 열쇠 보관함" fileName="key-box.png" />
                  ) : inspectionImage === INSPECTION_IMAGES.storageDrawer ? (
                    <SealedDrawerEvidence key={inspectionImage} src={inspectionImage} label="봉인된 서랍" fileName="storage-drawer.png" />
                  ) : inspectionImage === INSPECTION_IMAGES.passageMirror ? (
                    <SealedDrawerEvidence key={inspectionImage} src={inspectionImage} label="금이 간 거울" fileName="cracked-mirror.png" />
                  ) : inspectionImage === INSPECTION_IMAGES.sealedSistersPhoto ? (
                    <SealedDrawerEvidence key={inspectionImage} src={inspectionImage} label="자매의 사진" fileName="sisters-photo.png" />
                  ) : inspectionImage === INSPECTION_IMAGES.sealedVoice ? (
                    <SealedDrawerEvidence key={inspectionImage} src={inspectionImage} label="낡은 축음기" fileName="gramophone.png" />
                  ) : inspectionImage === INSPECTION_IMAGES.forgottenDrawing ? (
                    <SealedDrawerEvidence key={inspectionImage} src={inspectionImage} label="동생의 낡은 그림" fileName="sister-drawing.png" />
                  ) : inspectionImage === INSPECTION_IMAGES.forgottenMemory ? (
                    <SealedDrawerEvidence key={inspectionImage} src={inspectionImage} label="찢어진 기억의 사진" fileName="torn-memory-photo.png" />
                  ) : inspectionImage === INSPECTION_IMAGES.archiveClock ? (
                    <SealedDrawerEvidence key={inspectionImage} src={inspectionImage} label="정체불명의 초상화" fileName="hwaseon-portrait.png" />
                  ) : (
                    <img src={inspectionImage} alt={inspectionName || "조사 단서"} draggable="false"
                      onError={(event) => {
                        if (inspectionImage === INSPECTION_IMAGES.hallwayPhoto) {
                          event.currentTarget.alt = "hwaseon-erased-photo.png 파일 확인";
                        } else {
                          event.currentTarget.style.display = "none";
                        }
                      }} />
                  )}
                </figure>
              )}
            </div>
          </div>
        )}

        {/* 아이템 획득 알림: 기존 UI 이미지 사용 */}
        {pickupItem && !inventoryOpen && !paused && (
          <div className="demo-item-pickup-toast" role="status">
            <InventoryItemArt key={pickupItem.id} item={pickupItem} />
            <span><small>ITEM ACQUIRED</small><strong>{pickupItem.name} 획득</strong></span>
          </div>
        )}

        {/* 인벤토리: I키로 열기 / 이미지가 없어도 벡터 아이콘으로 대체 */}
        {inventoryOpen && (
          <div className="demo-inventory-overlay">
            <section className="demo-inventory-panel mf-inventory-redesign" role="dialog" aria-modal="true" aria-label="인벤토리">
              <header className="mf-inventory-heading">
                <div className="mf-inventory-heading-text"><span className="mf-inventory-eyebrow">MEMORY FOREST / INVENTORY</span><h2>인벤토리</h2><p className="demo-inventory-subtitle">잊혀진 기억의 흔적을 보관하는 곳</p></div>
                <button type="button" className="mf-inventory-x" onClick={closeInventory} aria-label="인벤토리 닫기">×</button>
              </header>
              <nav className="demo-inventory-tabs" aria-label="아이템 분류">
                {INVENTORY_TABS.map(([category, label]) => (
                  <button key={category} type="button" className={`demo-inventory-tab ${inventoryCategory === category ? "is-selected" : ""}`}
                    aria-pressed={inventoryCategory === category} onClick={() => { playInventorySound("select"); setInventoryCategory(category); setInventoryPage(0); }}>
                    <InventoryGlyph kind={category} /><span>{category === "memories" ? "기억 조각" : category === "materials" ? "기타" : label}</span>
                  </button>
                ))}
              </nav>
              <div className="mf-inventory-workspace">
                <div className="mf-inventory-left">
                  <div className="mf-inventory-list-title"><span>소지품 목록</span><span>{filteredInventory.length} ITEMS</span></div>
                  <div className="demo-inventory-items mf-inventory-grid">
                    {Array.from({ length: 12 }, (_, index) => {
                      const item = filteredInventory[visibleInventoryPage * INVENTORY_PAGE_SIZE + index];
                      return item ? (
                        <button type="button" key={item.id || index} className={`demo-inventory-item mf-inventory-tile ${inventoryDetailId === item.id ? "is-active" : ""}`}
                          onClick={() => { playInventorySound("select"); setInventoryDetailId(item.id); }} aria-label={`${item.name} 상세보기`} title={item.name}>
                          <span className="mf-inventory-icon-box">
                            <InventoryItemArt key={item.id} item={item} />
                          </span>
                          <span className="mf-inventory-tile-name">{item.name}</span>
                        </button>
                      ) : <div key={`empty-${index}`} className="mf-inventory-tile mf-inventory-tile-empty" aria-hidden="true" />;
                    })}
                  </div>
                  <div className="demo-inventory-pagination" aria-label="인벤토리 페이지">
                    <button type="button" disabled={visibleInventoryPage === 0} onClick={() => { playInventorySound("select"); setInventoryPage((page) => Math.max(0, page - 1)); }}>◀ 이전</button>
                    <span>{visibleInventoryPage + 1} / {Math.max(1, inventoryPageCount)}</span>
                    <button type="button" disabled={visibleInventoryPage >= inventoryPageCount - 1} onClick={() => { playInventorySound("select"); setInventoryPage((page) => Math.min(inventoryPageCount - 1, page + 1)); }}>다음 ▶</button>
                  </div>
                </div>
                <aside className="mf-inventory-detail">
                  {(() => {
                    const item = filteredInventory.find((entry) => entry.id === inventoryDetailId) || filteredInventory[0];
                    return item ? <>
                      <div className="mf-inventory-detail-image">
                        <InventoryItemArt key={item.id} item={item} />
                      </div>
                      <div className="mf-inventory-detail-copy"><h3>{item.name}</h3><span>{getItemCategory(item) === "memories" ? "기억 조각" : getItemCategory(item) === "keys" ? "열쇠" : getItemCategory(item) === "documents" ? "기록" : "기타"}</span><p>{item.description}</p></div>
                    </> : <div className="mf-inventory-detail-empty"><InventoryGlyph kind="empty" /><p>아직 발견한 흔적이 없습니다.</p><small>숲을 탐색해 아이템을 수집하세요.</small></div>;
                  })()}
                </aside>
              </div>
              <footer className="mf-inventory-footer"><span>기억은 사라져도 흔적은 남는다.</span><button className="mf-inventory-close" type="button" onClick={closeInventory}>닫기 <kbd>I</kbd></button></footer>
            </section>
          </div>
        )}

        {/* 비밀번호 퍼즐 */}

        {puzzleOpen && (

          <div className="demo-puzzle-overlay">

            <section className="demo-puzzle-panel">

              <h2>잠긴 서랍</h2>

              <p>

                자물쇠에는 세 자리 숫자를

                입력하는 장치가 달려 있다.

              </p>

              <p className="demo-puzzle-hint">

                칠판과 두 책상에 적힌 숫자를

                순서대로 조합하자.

              </p>

              <form

                onSubmit={(event) => {

                  event.preventDefault();

                  submitPuzzle();

                }}

              >

                <input

                  autoFocus

                  type="text"

                  inputMode="numeric"

                  maxLength={3}

                  value={puzzleInput}

                  onChange={(event) => {

                    setPuzzleInput(

                      event.target.value

                        .replace(/\D/g, "")

                        .slice(0, 3)

                    );

                    setPuzzleError("");

                  }}

                  placeholder="000"

                  aria-label="서랍 비밀번호"

                />

                {puzzleError && (

                  <p className="demo-puzzle-error">

                    {puzzleError}

                  </p>

                )}

                <div className="demo-puzzle-buttons">

                  <button type="submit">

                    확인

                  </button>

                  <button

                    type="button"

                    onClick={closePuzzle}

                  >

                    취소

                  </button>

                </div>

              </form>

            </section>

          </div>

        )}

        {/* 20단계 — 기록보관실 비밀 서랍 */}

        {archivePuzzleOpen && (

          <div className="demo-puzzle-overlay" style={{ zIndex: 920 }}>

            <section className="demo-puzzle-panel">

              <h2>봉인된 기록 서랍</h2>

              <p>학생 명부에 적힌 반 번호를 세 자리로 입력하자.</p>

              <p className="demo-puzzle-hint">명부에 적힌 잠금 번호를 떠올려 보자.</p>

              <form onSubmit={(event) => { event.preventDefault(); submitArchivePuzzle(); }}>

                <input autoFocus type="text" inputMode="numeric" maxLength={3}

                  value={archiveCode}

                  onChange={(event) => { setArchiveCode(event.target.value.replace(/\D/g, "").slice(0, 3)); setArchiveError(""); }}

                  placeholder="000" aria-label="기록 서랍 비밀번호" />

                {archiveError && <p className="demo-puzzle-error">{archiveError}</p>}

                <div className="demo-puzzle-buttons">

                  <button type="submit">열기</button>

                  <button type="button" onClick={closeArchivePuzzle}>취소</button>

                </div>

              </form>

            </section>

          </div>

        )}

        {/* 일시정지: 타이틀 불러오기 메뉴와 동일한 시각 언어 */}
        {paused && (
          <div className="demo-pause-overlay mf-save-overlay">
            <section className="demo-pause-panel mf-save-panel mf-game-pause"
              role="dialog" aria-modal="true" aria-labelledby="mf-game-pause-title">
              <header className="mf-save-header">
                <p className="mf-save-subtitle">MEMORY FOREST / RECORDS</p>
                <h2 id="mf-game-pause-title">일시정지</h2>
                <p className="mf-save-description">잊혀진 기억의 흔적</p>
              </header>
              <div className="mf-save-divider" />
              <button type="button" className="mf-game-resume" onClick={closePause}>
                ▶ 계속하기
              </button>
              <h3 className="mf-game-pause-label">저장 기록</h3>
              <div className="mf-save-list mf-game-save-list">
                {[1, 2, 3].map((slot) => {
                  const save = slots[slot];
                  return (
                    <div className="mf-save-slot mf-game-save-slot" key={slot}>
                      <span className="mf-save-slot-number">SLOT {String(slot).padStart(2, "0")}</span>
                      <span className="mf-save-slot-content">
                        <strong>{save ? "저장된 기억" : "비어 있는 슬롯"}</strong>
                        <small>{save ? formatSaveDate(save.savedAt) : "아직 기록이 없습니다."}</small>
                      </span>
                      <button type="button" className="mf-game-slot-save" onClick={() => handleSave(slot)}>
                        저장
                      </button>
                      <button
                        type="button"
                        className="mf-save-trash mf-game-slot-trash"
                        disabled={!save}
                        title={`슬롯 ${slot} 삭제`}
                        aria-label={`저장 슬롯 ${slot} 삭제`}
                        onClick={() => {
                          if (!window.confirm(`저장 슬롯 ${slot}의 기록을 삭제할까요?\\n삭제 후 복구할 수 없습니다.`)) return;
                          if (deleteSave(slot)) {
                            setSlots(getSaveSlots());
                            setNotice(`슬롯 ${slot}의 저장 기록을 삭제했습니다.`);
                          } else {
                            setNotice("저장 기록을 삭제하지 못했습니다.");
                          }
                        }}
                      >
                        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M3 6h18M8 6V4h8v2M5 6l1 14h12l1-14M10 10v7M14 10v7" />
                        </svg>
                      </button>
                    </div>
                  );
                })}
              </div>
              {notice && <p className="demo-save-notice mf-game-save-notice" role="status">{notice}</p>}
              <p className="mf-save-hint">ESC — 게임으로 돌아가기</p>
              <div className="mf-save-footer mf-game-pause-footer">
                <button type="button" className="mf-save-back" onClick={openSettings}>설정</button>
                <button type="button" className="mf-save-back" onClick={handleReturnToTitle}>타이틀로 돌아가기</button>
              </div>
            </section>
          </div>
        )}

        {passagePuzzleOpen && (
          <div className="demo-passage-overlay">
            <style>{`
/* 목소리 퍼즐 전용 — 다른 팝업에 적용하지 않음 */
#root .demo-game-container .demo-passage-overlay .mf-voice-crystal {
  position: relative;
  isolation: isolate;
  box-sizing: border-box;
  width: min(900px, 86%);
  max-width: 100%;
  max-height: 86%;
  min-height: 0;
  padding: 34px 40px;
  display: flex;
  flex-direction: column;
  gap: 15px;
  border: 1px solid transparent;
  border-radius: 19px;
  background: radial-gradient(ellipse at 5% 0%, #362036, transparent 63%), radial-gradient(ellipse at 100% 100%, #1b2946, transparent 70%), linear-gradient(145deg, #211829, #111523);
  background-clip: padding-box;
  box-shadow: 0 0 0 1px #9477b44d, 0 0 34px #8a72d02b, 0 20px 70px #0009;
  color: #eee6f7;
  font-family: "Noto Serif KR", "Batang", Georgia, serif;
  font-size: 21px;
  line-height: 1.55;
  word-break: keep-all;
  overflow-wrap: break-word;
  overflow: hidden;
}
#root .demo-game-container .mf-voice-crystal::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1px;
  background: linear-gradient(115deg, #e67a9b, #b59bf6, #79a8ef, #c58cf5, #e67a9b);
  background-size: 300% 300%;
  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  mask-composite: exclude;
  pointer-events: none;
  animation: mfVoiceCrystalFlow 7s ease-in-out infinite;
}
#root .demo-game-container .mf-voice-crystal::after {
  content: "✧";
  position: absolute;
  right: 30px;
  top: 24px;
  color: #ddd1ff;
  font-size: 32px;
  text-shadow: 0 0 15px #ae9bfa;
  pointer-events: none;
  animation: mfVoiceCrystalTwinkle 4s ease-in-out infinite;
}
#root .demo-game-container .mf-voice-crystal h2 {
  margin: 0;
  padding: 0 42px 16px 0;
  border-bottom: 1px solid #c4a4f13b;
  color: #f2e6fc;
  font-size: 34px;
  line-height: 1.3;
  font-weight: 600;
  letter-spacing: 1px;
  text-shadow: 0 0 17px #c196ef42;
}
#root .demo-game-container .mf-voice-crystal p { margin: 0; line-height: 1.55; color: #d6c8df; }
#root .demo-game-container .mf-voice-crystal p strong { color: #f0c7ec; font-weight: 600; }
#root .demo-game-container .mf-voice-crystal label {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 15px;
  min-width: 0;
  min-height: 58px;
  padding: 11px 18px;
  margin: 0;
  border: 1px solid #a591cf50;
  border-radius: 10px;
  background: linear-gradient(110deg,#39223988,#20283f99);
  color: #eee4f6;
  font-size: 21px;
  cursor: pointer;
  transition: background .25s, border-color .25s, box-shadow .25s;
}
#root .demo-game-container .mf-voice-crystal label:hover,
#root .demo-game-container .mf-voice-crystal label:has(input:checked) {
  background: linear-gradient(110deg,#743b5b99,#58408099,#304b7699);
  border-color: #cbb1f4a0;
  box-shadow: inset 0 0 18px #bca1ff13, 0 0 12px #a493ee23;
}
#root .demo-game-container .mf-voice-crystal input[type="radio"] {
  appearance: none;
  -webkit-appearance: none;
  box-sizing: border-box;
  flex: 0 0 32px;
  width: 32px;
  height: 32px;
  min-width: 32px;
  min-height: 32px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2036%2036%22%3E%3Cpath%20d%3D%22M18%202%2029%2010%2032%2021%2018%2034%204%2021%207%2010Z%22%20fill%3D%22%2365537f%22%20stroke%3D%22%23ad9bbd%22%20stroke-width%3D%221.1%22%20stroke-linejoin%3D%22round%22%2F%3E%3Cpath%20d%3D%22M18%202%207%2010%2018%2015Z%22%20fill%3D%22%2398768f%22%2F%3E%3Cpath%20d%3D%22M18%202%2029%2010%2018%2015Z%22%20fill%3D%22%2353718b%22%2F%3E%3Cpath%20d%3D%22M7%2010%204%2021%2018%2015Z%22%20fill%3D%22%233b2a52%22%2F%3E%3Cpath%20d%3D%22M29%2010%2032%2021%2018%2015Z%22%20fill%3D%22%2382739f%22%2F%3E%3Cpath%20d%3D%22M4%2021%2018%2034%2018%2015Z%22%20fill%3D%22%2382739f%22%2F%3E%3Cpath%20d%3D%22M32%2021%2018%2034%2018%2015Z%22%20fill%3D%22%23424d76%22%2F%3E%3Cpath%20d%3D%22M18%202V15L4%2021M18%2015L32%2021M18%2015V34%22%20fill%3D%22none%22%20stroke%3D%22%23ad9bbd%22%20stroke-opacity%3D%22.6%22%20stroke-width%3D%22.65%22%2F%3E%3C%2Fsvg%3E") center / contain no-repeat;
  filter: drop-shadow(0 0 3px #bda2ef55);
  cursor: pointer;
  transition: filter .22s ease, transform .22s ease;
}
#root .demo-game-container .mf-voice-crystal label:hover input[type="radio"]:not(:checked) {
  filter: brightness(1.35) drop-shadow(0 0 5px #bf9bf18c);
}
#root .demo-game-container .mf-voice-crystal input[type="radio"]:checked {
  background: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2036%2036%22%3E%3Cpath%20d%3D%22M18%202%2029%2010%2032%2021%2018%2034%204%2021%207%2010Z%22%20fill%3D%22%23b69bfa%22%20stroke%3D%22%23fff5ff%22%20stroke-width%3D%221.1%22%20stroke-linejoin%3D%22round%22%2F%3E%3Cpath%20d%3D%22M18%202%207%2010%2018%2015Z%22%20fill%3D%22%23fcd0ef%22%2F%3E%3Cpath%20d%3D%22M18%202%2029%2010%2018%2015Z%22%20fill%3D%22%2382d8ff%22%2F%3E%3Cpath%20d%3D%22M7%2010%204%2021%2018%2015Z%22%20fill%3D%22%237043bc%22%2F%3E%3Cpath%20d%3D%22M29%2010%2032%2021%2018%2015Z%22%20fill%3D%22%23e8afff%22%2F%3E%3Cpath%20d%3D%22M4%2021%2018%2034%2018%2015Z%22%20fill%3D%22%23e8afff%22%2F%3E%3Cpath%20d%3D%22M32%2021%2018%2034%2018%2015Z%22%20fill%3D%22%236576e8%22%2F%3E%3Cpath%20d%3D%22M18%202V15L4%2021M18%2015L32%2021M18%2015V34%22%20fill%3D%22none%22%20stroke%3D%22%23fff5ff%22%20stroke-opacity%3D%22.6%22%20stroke-width%3D%22.65%22%2F%3E%3Cpath%20d%3D%22M12%206%2013.6%2010.4%2018%2012%2013.6%2013.6%2012%2018%2010.4%2013.6%206%2012%2010.4%2010.4Z%22%20fill%3D%22%23fff%22%2F%3E%3Cpath%20d%3D%22M25%2019%2026%2022%2029%2023%2026%2024%2025%2027%2024%2024%2021%2023%2024%2022Z%22%20fill%3D%22%23ecfaff%22%20opacity%3D%22.9%22%2F%3E%3C%2Fsvg%3E") center / contain no-repeat;
  box-shadow: none;
  filter: drop-shadow(0 0 5px #cba7ffb0);
  animation: mfVoiceGemShimmer 2.8s ease-in-out infinite;
}
@keyframes mfVoiceGemShimmer {
  0%, 100% { filter: brightness(1) drop-shadow(0 0 4px #ee85be9c) drop-shadow(0 0 7px #9d7bf080); transform: scale(1); }
  50% { filter: brightness(1.22) drop-shadow(0 0 6px #d4b3ffce) drop-shadow(0 0 10px #79b8ff9c); transform: scale(1.055); }
}
@media (prefers-reduced-motion: reduce) {
  #root .demo-game-container .mf-voice-crystal input[type="radio"] { animation: none; transition: none; }
}
#root .demo-game-container .mf-voice-crystal .demo-passage-buttons {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 14px;
  margin: 7px 0 0;
}
#root .demo-game-container .mf-voice-crystal .demo-passage-buttons button {
  appearance: none;
  box-sizing: border-box;
  min-width: 0;
  min-height: 56px;
  margin: 0;
  padding: 10px 18px;
  border: 1px solid #a891c98c;
  border-radius: 11px;
  background: linear-gradient(115deg, #59334f, #3c315b, #283d60);
  color: #f4eafa;
  font-family: inherit;
  font-size: 20px;
  cursor: pointer;
  transition: box-shadow .25s, filter .25s;
}
#root .demo-game-container .mf-voice-crystal .demo-passage-buttons button:last-child { background: #242032; }
#root .demo-game-container .mf-voice-crystal .demo-passage-buttons button:hover:not(:disabled) { filter: brightness(1.22); box-shadow: 0 0 15px #b79af45c; }
#root .demo-game-container .mf-voice-crystal .demo-passage-buttons button:disabled { opacity: .42; cursor: not-allowed; }
#root .demo-game-container .mf-voice-crystal :is(button,input):focus-visible { outline: 2px solid #d9c6ff; outline-offset: 3px; }
@keyframes mfVoiceCrystalFlow { 0%,100% { background-position: 0% 45%; } 50% { background-position: 100% 55%; } }
@keyframes mfVoiceCrystalTwinkle { 0%,100% { opacity: .5; transform: scale(.9); } 50% { opacity: 1; transform: scale(1.1); } }
@media (prefers-reduced-motion: reduce) {
  #root .demo-game-container .mf-voice-crystal::before,
  #root .demo-game-container .mf-voice-crystal::after { animation: none; }
  #root .demo-game-container .mf-voice-crystal label,
  #root .demo-game-container .mf-voice-crystal button { transition: none; }
}
`}</style>
            <section className="demo-passage-panel mf-voice-crystal" role="dialog" aria-modal="true" aria-label="목소리의 진실">
              <h2>누가 진짜 동생일까?</h2>
              <p>어둠 속 여자가 속삭인다. "언니, 나 여기 있어."</p>
              <p>동생이 마지막으로 남긴 <strong>진짜 약속</strong>을 골라야 한다.</p>
              <label><input type="radio" name="passageVoice" checked={passageChoice === "follow"} onChange={() => setPassageChoice("follow")} /> "언니, 이쪽으로 따라와."</label>
              <label><input type="radio" name="passageVoice" checked={passageChoice === "promise"} onChange={() => setPassageChoice("promise")} /> "언니, 나를 잊지 마."</label>
              <label><input type="radio" name="passageVoice" checked={passageChoice === "leave"} onChange={() => setPassageChoice("leave")} /> "언니, 날 두고 가도 괜찮아."</label>
              <div className="demo-passage-buttons">
                <button type="button" disabled={!passageChoice} onClick={submitPassageChoice}>대답하기</button>
                <button type="button" onClick={closePassagePuzzle}>돌아가기</button>
              </div>
            </section>
          </div>
        )}

        {finaleOpen && (
          <div className={`demo-finale-overlay mf-finale-stage-${finaleStep} ${finaleStep === 5 ? "demo-finale-finished" : ""} ${finaleTransition !== "idle" ? "demo-finale-fading" : ""}`} role="dialog" aria-modal="true" aria-label="기억의 숲 체험판 티저">
            <style>{`
/* 마지막 기억 전용: 다른 메뉴와 게임 로직에는 영향 없음 */
#root .demo-game-container .demo-finale-overlay {
  isolation:isolate; box-sizing:border-box; padding:24px !important;
  background:radial-gradient(ellipse at 50% 43%,#26102765, #08040cbb 60%,#030205ed) !important;
  backdrop-filter:blur(2px) !important;
}
#root .demo-game-container .demo-finale-overlay.demo-finale-finished {background:#040205 !important;}
#root .demo-game-container .demo-finale-overlay::before {
  content:""; position:absolute; inset:-12%; z-index:0; pointer-events:none;
  background:radial-gradient(ellipse at 22% 76%,#721b3540,transparent 45%),radial-gradient(ellipse at 82% 24%,#583b793d,transparent 40%);
  animation:mfFinaleMistV2 12s ease-in-out infinite alternate !important;
}
#root .demo-game-container .demo-finale-overlay::after {
  content:"";position:absolute;inset:0;z-index:100;background:#030204;opacity:0;pointer-events:none;transition:opacity 1.4s ease-in-out;
}
#root .demo-game-container .demo-finale-overlay.demo-finale-fading::after {opacity:1;}
#root .demo-game-container .demo-finale-overlay.demo-finale-fading:not(.demo-finale-finished)::after {transition-duration:1.8s;}
#root .demo-game-container .demo-finale-overlay .demo-finale-panel {
  position:relative; z-index:1; isolation:isolate; box-sizing:border-box;
  display:flex !important; flex-direction:column; align-items:center; justify-content:center;
  gap:22px; width:min(86%,1000px) !important; height:min(76%,710px) !important;
  min-width:0; min-height:0 !important; max-height:92% !important;
  margin:0 !important; padding:38px 56px !important; overflow:hidden !important;
  border:1px solid transparent !important; border-radius:8px !important;
  background:radial-gradient(ellipse at 50% 10%,#33182f 0%,transparent 55%),linear-gradient(125deg,#18090f,#100a1a 55%,#090710) padding-box,linear-gradient(115deg,#743145,#9e719e,#62457f,#6b2439) border-box !important;
  /* Multiple background layers are clipped explicitly to keep a thin, uniform edge. */
  background-clip:padding-box,padding-box,border-box !important;
  box-shadow:0 0 28px #6b23443b,0 0 55px #3220444d,0 22px 70px #000b !important;
  font-family:"Noto Serif KR","Batang",Georgia,serif !important;
  text-align:center; color:#eee1ec; animation:none !important;
}
#root .demo-game-container .demo-finale-overlay .demo-finale-panel::before {
  content:"" !important; position:absolute; inset:0; z-index:-1; pointer-events:none;
  background:radial-gradient(ellipse at 18% 90%,#8d24452b,transparent 45%),radial-gradient(ellipse at 85% 18%,#8261ba25,transparent 40%); opacity:.75;
  animation:mfFinaleMistV2 10s ease-in-out infinite alternate !important;
}
#root .demo-game-container .demo-finale-overlay .demo-finale-panel::after {
  content:"" !important; position:absolute; inset:13px; z-index:-1; pointer-events:none;
  border:1px solid #a982b41f; border-radius:3px; background:none !important; animation:none !important;
}
#root .demo-game-container .demo-finale-overlay .demo-finale-eyebrow {
  flex:0 0 auto; margin:0 !important; padding:0 !important; font-weight:400;
  font-size:15px !important; line-height:1.5 !important; letter-spacing:.22em !important; color:#bc93ab !important;
}
#root .demo-game-container .demo-finale-overlay .demo-finale-panel h2 {
  flex:0 0 auto; margin:0 !important; padding:0 0 22px !important; width:100%;
  border-bottom:1px solid #9c759340; font-family:inherit !important;
  font-size:48px !important; line-height:1.25 !important; font-weight:500 !important; letter-spacing:.17em !important;
  color:#f0d8ed !important; text-shadow:0 0 18px #a65f9966,0 3px 5px #000 !important;
  animation:mfFinaleTitleV2 6s ease-in-out infinite !important;
}
#root .demo-game-container .demo-finale-overlay .demo-finale-panel h2::before,
#root .demo-game-container .demo-finale-overlay .demo-finale-panel h2::after {content:none !important;}
#root .demo-game-container .demo-finale-overlay .demo-finale-dialogue {
  flex:1 1 auto; display:grid; align-content:center; width:100%; min-height:0 !important;
  max-width:760px; margin:0 !important; padding:8px 0 !important; font-family:inherit !important;
  font-size:27px !important; font-weight:400 !important; line-height:1.8 !important;
  letter-spacing:.015em !important; color:#e8dce8 !important; text-shadow:0 2px 5px #000 !important;
  white-space:pre-line; word-break:keep-all; overflow-wrap:break-word; text-wrap:pretty;
  animation:mfFinaleTextV2 1.2s ease both !important;
}
/* 엔딩 화자/대사 분리: 기존 장면 순서, 대사, 진행 시간은 유지 */
#root .demo-game-container .demo-finale-overlay .mf-finale-dialogue-layout {
  display:flex !important; flex-direction:column; align-items:center; justify-content:center;
  gap:16px; text-align:center; box-sizing:border-box;
  padding:12px 0 !important; white-space:normal; min-width:0;
}
#root .demo-game-container .demo-finale-overlay .mf-finale-dialogue-layout > span {
  display:block; max-width:100%; margin:0 !important; padding:0;
  text-align:center; word-break:keep-all; overflow-wrap:break-word;
  white-space:normal; font-family:inherit; text-wrap:balance;
}
#root .demo-game-container .demo-finale-overlay .mf-finale-speaker {
  font-size:21px; font-weight:500; line-height:1.45; letter-spacing:.12em;
  color:#c8a5db; text-shadow:0 0 10px #a66aba40;
}
#root .demo-game-container .demo-finale-overlay .mf-finale-speaker-player {color:#d7d1dd;}
#root .demo-game-container .demo-finale-overlay .mf-finale-speaker-woman,
#root .demo-game-container .demo-finale-overlay .mf-finale-speaker-unknown {color:#d18a9e; text-shadow:0 0 12px #9b32494d;}
#root .demo-game-container .demo-finale-overlay .mf-finale-spoken {
  font-size:27px; font-weight:400; line-height:1.8; letter-spacing:.015em; color:#eee2ed;
}
#root .demo-game-container .demo-finale-overlay .mf-finale-narration {
  font-size:23px; font-weight:400; line-height:1.8; color:#bcaaba;
}
#root .demo-game-container .demo-finale-overlay .mf-finale-narration-after {
  font-size:18px; margin-top:8px !important; color:#a993a8;
}
#root .demo-game-container .demo-finale-overlay .demo-finale-panel button {
  flex:0 0 auto; position:relative; appearance:none; min-width:210px; max-width:100%; min-height:54px;
  margin:0 !important; padding:12px 34px !important; border:1px solid #9c658a !important; border-radius:8px !important;
  background:linear-gradient(120deg,#492035,#33203e,#23152f) !important; color:#f4e3f2 !important;
  font-family:inherit !important; font-size:20px !important; line-height:1.4 !important; letter-spacing:.07em;
  box-shadow:0 0 14px #8b34543b !important; cursor:pointer; transition:background .3s,box-shadow .3s,filter .3s;
}
#root .demo-game-container .demo-finale-overlay .demo-finale-panel button:hover:not(:disabled),
#root .demo-game-container .demo-finale-overlay .demo-finale-panel button:focus-visible {
  background:linear-gradient(120deg,#713047,#4e3166,#322448) !important; box-shadow:0 0 22px #b67ca65e !important;
}
#root .demo-game-container .demo-finale-overlay .demo-finale-panel button:focus-visible {outline:2px solid #d6b5e7;outline-offset:4px;}
#root .demo-game-container .demo-finale-overlay .demo-finale-panel button:disabled {opacity:.5;cursor:default;}
#root .demo-game-container .demo-finale-overlay .demo-finale-last-pause {flex:0 0 54px;min-height:54px;}
#root .demo-game-container .demo-finale-overlay .demo-finale-end-label {flex:0 0 auto;margin:0 !important;font-size:15px;color:#be99b7;letter-spacing:.3em;}
#root .demo-game-container .demo-finale-overlay .demo-finale-actions {flex:0 0 auto;display:flex;justify-content:center;}
#root .demo-game-container .demo-finale-overlay:is(.mf-finale-stage-3,.mf-finale-stage-4) .demo-finale-panel {
  background:radial-gradient(ellipse at 50% 15%,#431827,transparent 60%) padding-box,linear-gradient(135deg,#20090e,#140a1c,#08050e) padding-box,linear-gradient(125deg,#a0445a,#9365a5,#6b2b42) border-box !important;
}
#root .demo-game-container .demo-finale-overlay .demo-finale-complete {animation:mfFinaleTextV2 2.4s ease both !important;}
/* 체험판 종료 티저 전용 — 다른 엔딩 단계와 게임 UI는 유지 */
#root .demo-game-container .demo-finale-overlay.demo-finale-finished .demo-finale-panel {
  height:auto !important; max-height:92% !important; min-height:0 !important;
  gap:14px !important; padding:30px 48px !important;
}
#root .demo-game-container .demo-finale-overlay.demo-finale-finished .demo-finale-panel h2 {
  padding:0 !important; border-bottom:0 !important; font-size:48px !important;
}
#root .demo-game-container .demo-finale-overlay.demo-finale-finished .demo-finale-end-label {
  font-size:14px !important; line-height:1.4 !important;
}
#root .demo-game-container .demo-finale-overlay .mf-demo-teaser-copy {
  box-sizing:border-box; flex:0 0 auto; width:100%; max-width:780px;
  display:flex; flex-direction:column; align-items:center; gap:18px;
  border-block:1px solid #92648355; padding:24px 0; margin:0;
  color:#e8dce8; font-family:"Noto Serif KR","Batang",Georgia,serif;
  text-align:center; word-break:keep-all; overflow-wrap:break-word;
  animation:mfFinaleTextV2 2s ease both;
}
#root .demo-game-container .demo-finale-overlay .mf-demo-teaser-copy p {
  flex:0 0 auto; margin:0 !important; padding:0 !important;
  font:400 24px/1.6 "Noto Serif KR","Batang",Georgia,serif !important;
  color:#e8dce8 !important; text-align:center;
}
#root .demo-game-container .demo-finale-overlay .mf-demo-teaser-copy strong {
  font-size:26px; line-height:1.5; font-weight:500; color:#dfa0bd;
  text-shadow:0 0 14px #a8467755;
}
#root .demo-game-container .demo-finale-overlay .mf-demo-teaser-release {
  flex:0 0 auto; display:flex; flex-direction:column; align-items:center;
  gap:6px; margin:0; padding:0; color:#d6b2e2;
  font-size:21px; line-height:1.5; letter-spacing:.07em;
}
#root .demo-game-container .demo-finale-overlay .mf-demo-teaser-release small {
  font-size:13px; line-height:1.3; letter-spacing:.27em; color:#a98da8;
}
@media(prefers-reduced-motion:reduce) {
  #root .demo-game-container .demo-finale-overlay .mf-demo-teaser-copy {animation:none !important;}
}
@keyframes mfFinaleMistV2 {from{opacity:.44;transform:translate(-2%,1%)}to{opacity:.9;transform:translate(2%,-1%)}}
@keyframes mfFinaleTitleV2 {0%,100%{text-shadow:0 0 10px #a65f9950,0 3px 5px #000}50%{text-shadow:0 0 24px #b95d9b88,0 3px 5px #000}}
@keyframes mfFinaleTextV2 {from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
@media(prefers-reduced-motion:reduce) {
 #root .demo-game-container .demo-finale-overlay, #root .demo-game-container .demo-finale-overlay::before,
 #root .demo-game-container .demo-finale-overlay .demo-finale-panel, #root .demo-game-container .demo-finale-overlay .demo-finale-panel::before,
 #root .demo-game-container .demo-finale-overlay .demo-finale-panel h2, #root .demo-game-container .demo-finale-overlay .demo-finale-dialogue,
 #root .demo-game-container .demo-finale-overlay .demo-finale-end-label, #root .demo-game-container .demo-finale-overlay .demo-finale-actions {animation:none !important;}
 #root .demo-game-container .demo-finale-overlay::after {transition:none !important;}
}
`}</style>
            <section className={`demo-finale-panel ${finaleStep === 5 ? "demo-finale-complete" : ""} ${finaleStep === 4 ? "demo-finale-last-line" : ""}`}>
              <p className="demo-finale-eyebrow">{finaleStep === 5 ? "D E M O  C O M P L E T E" : "30분 체험판 · 정식판에서 계속"}</p>
              <h2>{finaleStep < 5 ? "마지막 기억" : "기억의 숲"}</h2>
              {finaleStep === 5 && <p className="demo-finale-end-label">MEMORY FOREST</p>}
              {finaleStep === 5 ? (
                <div className="mf-demo-teaser-copy">
                  <p>당신이 되찾은 것은 기억의 일부일 뿐.</p>
                  <p>그날, 누가 동생을 데려갔는가.<br />그리고 누가 당신의 기억을 지웠는가.</p>
                  <strong>진실은 아직 숲속에 잠들어 있습니다.</strong>
                </div>
              ) : (
              <div key={finaleStep} className="demo-finale-dialogue mf-finale-dialogue-layout">
                {[
                  <>
                    <span className="mf-finale-speaker mf-finale-speaker-sister">동생</span>
                    <span className="mf-finale-spoken">언니…… 이제 기억났어?</span>
                  </>,
                  <>
                    <span className="mf-finale-speaker mf-finale-speaker-player">주인공</span>
                    <span className="mf-finale-spoken">내가 널 버린 게 아니었어.</span>
                  </>,
                  <>
                    <span className="mf-finale-speaker mf-finale-speaker-woman">얼굴 없는 여자</span>
                    <span className="mf-finale-spoken">그래. 하지만 그날 널 데려간 사람이<br />누구였는지는 아직 모르잖아?</span>
                  </>,
                  <span className="mf-finale-narration">거울 속에 조각상이 나타난다.<br />얼굴은 여전히 보이지 않는다.</span>,
                  <>
                    <span className="mf-finale-speaker mf-finale-speaker-unknown">알 수 없는 목소리</span>
                    <span className="mf-finale-spoken">드디어 돌아왔구나.</span>
                    <span className="mf-finale-narration mf-finale-narration-after">화면이 천천히 어두워진다.</span>
                  </>,
                ][finaleStep]}
              </div>
              )}
              {finaleStep === 5 && (
                <div className="mf-demo-teaser-release">
                  <span>STEAM · 정식판 출시 예정</span>
                  <small>COMING SOON</small>
                </div>
              )}
              {finaleStep < 4 ? (
                <button type="button" onClick={advanceFinale} disabled={finaleTransition !== "idle"}>다음 ▶</button>
              ) : finaleStep === 4 ? (
                <div className="demo-finale-last-pause" aria-hidden="true" />
              ) : (
                <div className="demo-finale-actions">
                  <button type="button" disabled={finaleTransition !== "idle"} onClick={() => setFinaleTransition("returning")}>타이틀로 돌아가기</button>
                </div>
              )}
            </section>
          </div>
        )}

        {/* 18단계: 영사기 기억 영상 — 기존 영상 CSS와 분리 */}
        {filmOpen && (
          <div role="dialog" aria-modal="true" aria-label="과거 기억 영상"
            style={{ position: "absolute", inset: 0, zIndex: 900, display: "grid", placeItems: "center", background: "rgba(3,5,10,.88)", backdropFilter: "blur(5px)", boxSizing: "border-box", overflow: "hidden" }}>
            <div style={{ width: "min(88%, 920px)", height: "min(78%, 720px)", maxWidth: "100%", maxHeight: "100%", minWidth: 0, minHeight: 0, boxSizing: "border-box", display: "grid", gridTemplateRows: "auto minmax(0, 1fr) auto auto", gridTemplateColumns: "minmax(0, 1fr)", gap: 10, padding: "18px 24px", background: "#191717", border: "3px solid #665b55", boxShadow: "0 0 45px #000", color: "#e6dcd0", textAlign: "center", overflow: "hidden" }}>
              <div style={{ display: "grid", gap: 7, minHeight: 0 }}>
                <div style={{ color: "#d85d60", fontSize: 16, letterSpacing: 4, lineHeight: 1.2 }}>REC ● ARCHIVE 199X</div>
                <div style={{ fontSize: 27, fontWeight: 700, lineHeight: 1.2 }}>기억 영상 {String(filmIndex + 1).padStart(2, "0")}</div>
              </div>
              <div style={{ position: "relative", minWidth: 0, minHeight: 0, width: "100%", height: "100%", boxSizing: "border-box", border: "1px solid #70645d", background: "#080605", overflow: "hidden" }}>
                <img key={filmIndex} src={FILM_SCENES[filmIndex].image} alt={FILM_SCENES[filmIndex].title} draggable={false}
                  style={{ position: "absolute", inset: 0, width: "100%", height: "100%", maxWidth: "100%", maxHeight: "100%", objectFit: "contain", objectPosition: "center", display: "block", filter: "grayscale(100%) contrast(1.2) brightness(0.9)" }}
                  onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} />
              </div>
              <div style={{ display: "grid", gap: 5, minWidth: 0, wordBreak: "keep-all", overflowWrap: "anywhere" }}>
                <div style={{ color: "#b89b81", fontSize: 15, lineHeight: 1.25 }}>{FILM_SCENES[filmIndex].title}</div>
                <div style={{ color: "#f4e3d2", fontSize: 21, lineHeight: 1.35 }}>“{FILM_SCENES[filmIndex].dialogue}”</div>
                <div style={{ color: "#c4b5ab", fontSize: 17, lineHeight: 1.4 }}>{FILM_SCENES[filmIndex].description}</div>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <span style={{ color: "#a99a90", fontSize: 14 }}>{filmIndex + 1} / {FILM_SCENES.length}</span>
                <button type="button" onClick={advanceFilm} style={{ appearance: "none", minHeight: 44, padding: "8px 25px", border: "1px solid #a27370", background: "#512a30", color: "#fff0e7", fontSize: 18, cursor: "pointer" }}>
                  {filmIndex === FILM_SCENES.length - 1 ? "영상 종료" : "다음 장면 ▶"}
                </button>
              </div>
            </div>
          </div>
        )}

        {guardActive && scene === "closedExhibit" && !message && !filmOpen && (

          <div className="demo-guard-warning">조각상이 쫓아온다! 전시실 출구로 도망쳐!</div>

        )}



        {cabinetInspectOpen && (
          <div className="mf-archive-v2-overlay" onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}>
            <style>{`
#root .demo-game-container .mf-archive-v2-overlay {
  position:absolute; inset:0; z-index:10000; display:grid; place-items:center;
  background:rgba(4,3,10,.87); pointer-events:auto; isolation:isolate;
}
#root .demo-game-container .mf-archive-v2-panel {
  position:relative; display:grid; grid-template-rows:auto minmax(0,1fr) auto;
  width:min(92%,1040px); height:min(82%,700px); min-width:0; min-height:0;
  box-sizing:border-box; padding:30px 34px; gap:18px; overflow:hidden;
  border:1px solid transparent; border-radius:12px;
  background:linear-gradient(125deg,#211323,#171526 55%,#131b32) padding-box,
    linear-gradient(125deg,#ce6584,#a982df 51%,#6799eb) border-box;
  box-shadow:0 12px 50px #0009,0 0 18px #a478d42b;
  font-family:"Noto Serif KR","Batang",serif; color:#eaddef; text-align:left;
  animation:mfArchiveV2Glow 5s ease-in-out infinite alternate;
}
@keyframes mfArchiveV2Glow {
  0% { box-shadow:0 12px 50px #0009,0 0 13px #db648a25; }
  50% { box-shadow:0 12px 50px #0009,0 0 22px #a982df32; }
  100% { box-shadow:0 12px 50px #0009,0 0 18px #6799eb2e; }
}
#root .demo-game-container .mf-archive-v2-head {
  display:flex; justify-content:space-between; align-items:flex-start; gap:16px;
  padding:0 0 14px; border-bottom:1px solid #a48bcb42; min-width:0;
}
#root .demo-game-container .mf-archive-v2-head small { font-size:12px; color:#c8a1d3; letter-spacing:2.5px; }
#root .demo-game-container .mf-archive-v2-head h2 { font-size:32px; font-weight:500; line-height:1.25; letter-spacing:3px; margin:6px 0; color:#f2dfef; }
#root .demo-game-container .mf-archive-v2-head p { font-size:16px; color:#bfb2cc; line-height:1.4; margin:0; }
#root .demo-game-container .mf-archive-v2-body { display:grid; grid-template-columns:minmax(0, .9fr) minmax(0,1.15fr); gap:20px; min-height:0; min-width:0; }
#root .demo-game-container .mf-archive-v2-drawers { display:grid; grid-template-rows:repeat(3,minmax(0,1fr)); gap:12px; min-height:0; min-width:0; }
#root .demo-game-container .mf-archive-v2-panel button {
  appearance:none; box-sizing:border-box; position:relative; margin:0; min-width:0; min-height:0;
  border:1px solid #8d79ab88 !important; border-radius:8px; background:#211a31; color:#eee2f4;
  box-shadow:none; text-shadow:none; font-family:inherit; cursor:pointer; pointer-events:auto;
  touch-action:manipulation; transition:background .2s,border-color .2s,box-shadow .2s;
}
#root .demo-game-container .mf-archive-v2-panel button::before,
#root .demo-game-container .mf-archive-v2-panel button::after { content:none !important; display:none !important; pointer-events:none !important; }
#root .demo-game-container .mf-archive-v2-panel button:hover,
#root .demo-game-container .mf-archive-v2-panel button:focus-visible {
  border-color:#c4a4e4 !important; background:#332541; box-shadow:0 0 12px #a982df38; outline:none;
}
#root .demo-game-container .mf-archive-v2-panel .mf-archive-v2-drawer {
  display:grid; grid-template-columns:70px minmax(0,1fr) auto; align-items:center; gap:12px;
  width:100%; height:100%; padding:12px; text-align:left; overflow:hidden;
  background:linear-gradient(110deg,#2b192e,#1b2138); font-size:16px;
}
#root .demo-game-container .mf-archive-v2-panel .mf-archive-v2-drawer[aria-pressed="true"] {
  background:linear-gradient(110deg,#49263f,#303053,#233b58); border-color:#c3a0e3 !important;
  box-shadow:0 0 14px #a982df25;
}
#root .demo-game-container .mf-archive-v2-drawer > span { min-width:0; pointer-events:none; }
#root .demo-game-container .mf-archive-v2-drawer small { display:block; font-size:11px; letter-spacing:1.5px; color:#b5a2cb; margin-bottom:5px; }
#root .demo-game-container .mf-archive-v2-drawer strong { display:block; color:#f0e2f2; font-size:20px; line-height:1.35; font-weight:500; word-break:keep-all; }
#root .demo-game-container .mf-archive-v2-arrow { color:#c8b5de; font-size:20px; }
#root .demo-game-container .mf-archive-v2-thumb { display:grid; place-items:center; width:70px; height:70px; border-radius:5px; border:1px solid #9382b64a; background:#110f1d; overflow:hidden; }
#root .demo-game-container .mf-archive-v2-thumb img,
#root .demo-game-container .mf-archive-v2-art img { display:block; width:100%; height:100%; min-height:0; max-width:100%; max-height:100%; object-fit:contain; object-position:center; pointer-events:none; }
#root .demo-game-container .mf-archive-v2-evidence { display:grid; grid-template-rows:minmax(0,1fr) auto auto auto; gap:10px; align-items:center; justify-items:center; min-width:0; min-height:0; padding:16px; border:1px solid #9280ad70; border-radius:8px; background:linear-gradient(145deg,#21182b,#151c31); text-align:center; overflow:hidden; }
#root .demo-game-container .mf-archive-v2-art { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px; width:100%; height:100%; min-height:0; overflow:hidden; }
#root .demo-game-container .mf-archive-v2-fallback { font-size:34px; color:#c5a1d8; }
#root .demo-game-container .mf-archive-v2-art small { font-size:12px; color:#e6b4c4; overflow-wrap:anywhere; }
#root .demo-game-container .mf-archive-v2-evidence h3 { margin:0; font-size:23px; color:#e8d5f0; font-weight:500; line-height:1.3; word-break:keep-all; }
#root .demo-game-container .mf-archive-v2-evidence p { margin:0; font-size:17px; line-height:1.65; color:#d9cde2; word-break:keep-all; overflow-wrap:break-word; white-space:pre-line; }
#root .demo-game-container .mf-archive-v2-empty { display:grid; place-items:center; font-size:56px; color:#bda2e1; }
#root .demo-game-container .mf-archive-v2-found { color:#b2d5f4; font-size:13px; line-height:1.3; }
#root .demo-game-container .mf-archive-v2-foot { display:flex; align-items:center; justify-content:space-between; gap:12px; color:#b9a9cc; font-size:14px; }
#root .demo-game-container .mf-archive-v2-panel .mf-archive-v2-close { width:42px; height:42px; flex:0 0 42px; padding:0; font-size:22px; line-height:1; }
#root .demo-game-container .mf-archive-v2-panel .mf-archive-v2-back { min-width:140px; padding:11px 24px; font-size:17px; background:linear-gradient(110deg,#542941,#333058,#253753); }
@media (prefers-reduced-motion:reduce) { #root .demo-game-container .mf-archive-v2-panel { animation:none; } }
`}</style>
            <section className="mf-archive-v2-panel" role="dialog" aria-modal="true" aria-label="학생 명부 보관함 조사">
              <header className="mf-archive-v2-head">
                <div><small>ARCHIVE ROOM / INVESTIGATION</small><h2>학생 명부 보관함</h2><p>먼지가 쌓인 서랍을 하나씩 조사해 보자.</p></div>
                <button className="mf-archive-v2-close" type="button" aria-label="조사창 닫기" onClick={() => { cabinetInspectRef.current = false; setCabinetInspectOpen(false); }}>✕</button>
              </header>
              <div className="mf-archive-v2-body">
                <div className="mf-archive-v2-drawers">
                  {[{id:"roster",label:"학생 명부",mark:"01"},{id:"files",label:"낡은 서류",mark:"02"},{id:"envelope",label:"봉인된 봉투",mark:"03"}].map((drawer) => (
                    <button type="button" key={drawer.id} className="mf-archive-v2-drawer" aria-pressed={cabinetDrawer === drawer.id} onClick={(event) => { event.stopPropagation(); setCabinetDrawer(drawer.id); if (drawer.id === "roster") flagsRef.current.archiveRosterFound = true; }}>
                      <ArchiveDrawerArt drawer={drawer.id} thumbnail />
                      <span><small>DRAWER {drawer.mark}</small><strong>{drawer.label}</strong></span>
                      <span className="mf-archive-v2-arrow" aria-hidden="true">›</span>
                    </button>
                  ))}
                </div>
                <div className="mf-archive-v2-evidence" aria-live="polite">
                  {cabinetDrawer ? <ArchiveDrawerArt key={cabinetDrawer} drawer={cabinetDrawer} /> : <span className="mf-archive-v2-empty" aria-hidden="true">⌕</span>}
                  <h3>{cabinetDrawer === "roster" ? "지워진 학생 명부" : cabinetDrawer === "files" ? "오래된 서류철" : cabinetDrawer === "envelope" ? "봉인된 봉투" : "조사할 서랍을 선택하세요"}</h3>
                  <p>{cabinetDrawer === "roster" ? "학생 명부의 한 줄이 지워져 있다.\n옆에는 '1학년 13반 / 잠금 번호 113 / 자매 / 보호 기록 이관'이라고 적혀 있다." : cabinetDrawer === "files" ? "오래된 서류가 겹겹이 쌓여 있다.\n누군가 중요한 기록을 급히 정리한 흔적이 보인다." : cabinetDrawer === "envelope" ? "봉투의 봉인은 낡았지만 아직 단단하다.\n다른 단서를 더 찾아야 할 것 같다." : "왼쪽 서랍을 클릭하면 안쪽에 남은 기록을 자세히 살펴볼 수 있다."}</p>
                  {cabinetDrawer === "roster" && <span className="mf-archive-v2-found">✓ 학생 명부 단서 확인</span>}
                </div>
              </div>
              <footer className="mf-archive-v2-foot"><span>E / ESC · 조사 종료</span><button className="mf-archive-v2-back" type="button" onClick={() => { cabinetInspectRef.current = false; setCabinetInspectOpen(false); }}>돌아가기</button></footer>
            </section>
          </div>
        )}

        {/* 설정 */}

        {settingsOpen && (

          <SettingsMenu

            onClose={closeSettings}

          />

        )}

        {/* 점프스케어 */}

        {jumpScare && (

          <div className={`demo-jumpscare mf-horror-scare mf-horror-${scareType}`} role="alert">

            {scareImageReady ? (
              <img className="demo-jumpscare-image" src={`/assets/jumpscares/${scareType}.png`} alt={scareType === "statue" ? "움직이는 조각상" : "진새리"} />
            ) : (
              <div className="demo-jumpscare-face">
                <span className="demo-jumpscare-eye left" />
                <span className="demo-jumpscare-eye right" />
                <span className="demo-jumpscare-mouth" />
              </div>
            )}
            <p>{scareType === "statue" ? "……조각상이 움직였다!" : "……언니?"}</p>

          </div>

        )}

        {/* 아이패드 터치 조작: 기존 충돌/추격/조사 로직 공유 */}
        {touchDevice && !audioBlocked && (
          <TouchControls
            onMove={(directions) => {
              touchDirectionsRef.current = Array.isArray(directions)
                ? [...new Set(directions.filter((key) => TOUCH_MOVE_KEYS.has(key)))]
                : [];
            }}
            onRun={(active) => { touchRunningRef.current = active === true; }}
            onInteract={() => {
              const key = settingsRef.current.controls?.interact || "e";
              window.dispatchEvent(new KeyboardEvent("keydown", { key, cancelable: true }));
              window.dispatchEvent(new KeyboardEvent("keyup", { key, cancelable: true }));
            }}
            onInventory={openInventory}
            onPause={openPause}
          />
        )}
      </section>

    </main>

  );

}