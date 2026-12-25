import { useCallback, useEffect, useRef, useState } from "react";
import "./FirstRoom.css";

const WIDTH = 960;
const HEIGHT = 540;
const PLAYER_SIZE = 28;
const SPEED = 3;

const ROOM_BOUNDS = {
  left: 35,
  right: 925,
  top: 175,
  bottom: 510,
};

const OBJECTS = [
  {
    id: "desk",
    name: "책상",
    x: 150,
    y: 160,
    w: 160,
    h: 65,
    message: "먼지가 쌓인 책상이다. 누군가 급하게 떠난 흔적이 있다.",
    solid: true,
  },
  {
    id: "drawer",
    name: "서랍",
    x: 165,
    y: 225,
    w: 100,
    h: 35,
    message: "서랍 안에 낡은 필름이 들어 있다.",
    solid: true,
  },
  {
    id: "photo",
    name: "오래된 사진",
    x: 460,
    y: 155,
    w: 48,
    h: 38,
    message:
      "사진 속에는 어린 시절의 나와 동생이 있다. 그런데 동생의 얼굴만 지워져 있다.",
    solid: true,
  },
  {
    id: "door",
    name: "방문",
    x: 780,
    y: 175,
    w: 95,
    h: 35,
    message: "문 너머에서 누군가 나를 부르고 있다.",
    solid: false,
  },
];

function isColliding(x, y) {
  const half = PLAYER_SIZE / 2;

  return OBJECTS.some((object) => {
    if (!object.solid) return false;

    return (
      x + half > object.x &&
      x - half < object.x + object.w &&
      y + half > object.y &&
      y - half < object.y + object.h
    );
  });
}

function getDistance(player, object) {
  const cx = object.x + object.w / 2;
  const cy = object.y + object.h / 2;

  return Math.hypot(player.x - cx, player.y - cy);
}

export default function FirstRoom({ onComplete }) {
  const [player, setPlayer] = useState({
    x: 480,
    y: 390,
  });

  const [dialogue, setDialogue] = useState("……여긴 어디지?");

  const [foundPhoto, setFoundPhoto] = useState(false);
  const [heardVoice, setHeardVoice] = useState(false);
  const [drawerOpened, setDrawerOpened] = useState(false);

  const [inventory, setInventory] = useState([]);
  const [inventoryOpen, setInventoryOpen] = useState(false);

  const keysRef = useRef(new Set());
  const playerRef = useRef(player);
  const interactRef = useRef(() => {});
  const inventoryOpenRef = useRef(false);
  const completedRef = useRef(false);

  const nearbyObject = OBJECTS
    .filter((object) => getDistance(player, object) < 110)
    .sort(
      (a, b) =>
        getDistance(player, a) - getDistance(player, b)
    )[0];

  const hasFilm = inventory.some((item) => item.id === "oldFilm");

  useEffect(() => {
    inventoryOpenRef.current = inventoryOpen;

    if (inventoryOpen) {
      keysRef.current.clear();
    }
  }, [inventoryOpen]);

  const interact = useCallback(() => {
    if (!nearbyObject || inventoryOpen || completedRef.current) return;

    if (nearbyObject.id === "desk") {
      setDialogue(nearbyObject.message);
      return;
    }

    if (nearbyObject.id === "drawer") {
      if (!drawerOpened) {
        setDrawerOpened(true);

        setInventory((previous) => {
          if (previous.some((item) => item.id === "oldFilm")) {
            return previous;
          }

          return [
            ...previous,
            {
              id: "oldFilm",
              name: "낡은 필름",
              description:
                "오래된 필름이다. 희미하게 누군가의 모습이 남아 있다.",
            },
          ];
        });

        setDialogue(
          "끼이익…… 서랍이 열렸다. 안쪽에서 낡은 필름을 발견했다."
        );
      } else {
        setDialogue(
          "서랍은 이미 열려 있다. 더 이상 남아 있는 것은 없다."
        );
      }

      return;
    }

    if (nearbyObject.id === "photo") {
      setFoundPhoto(true);
      setDialogue(nearbyObject.message);
      return;
    }

if (nearbyObject.id === "door") {
  if (!hasFilm) {
    setDialogue("아직 서랍 안에 확인하지 못한 물건이 있는 것 같다.");
    return;
  }

  if (!foundPhoto) {
    setDialogue("아직 이 방에서 확인해야 할 기억이 남아 있다.");
    return;
  }

  if (!heardVoice) {
    setHeardVoice(true);
    setDialogue("……언니? 나 여기 있어.");
    return;
  }

  onComplete?.({
  location: "hallway",
  inventory,
  drawerOpened,
  foundPhoto,
  heardVoice,
});
}
  }, [
    nearbyObject,
    inventoryOpen,
    drawerOpened,
    hasFilm,
    foundPhoto,
    heardVoice,
    inventory,
    onComplete,
  ]);

  useEffect(() => {
    interactRef.current = interact;
  }, [interact]);

  useEffect(() => {
    function onKeyDown(event) {
      const key = event.key.toLowerCase();

      if (
        ["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(
          key
        )
      ) {
        event.preventDefault();
      }

      if (key === "i" && !event.repeat) {
        setInventoryOpen((previous) => !previous);
        return;
      }

      if (key === "escape" && !event.repeat) {
        setInventoryOpen(false);
        return;
      }

      if (inventoryOpenRef.current) return;

      keysRef.current.add(key);

      if (key === "e" && !event.repeat) {
        interactRef.current();
      }
    }

    function onKeyUp(event) {
      keysRef.current.delete(event.key.toLowerCase());
    }

    function onBlur() {
      keysRef.current.clear();
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);

    let frameId;
    let lastTime = 0;

    function tick(time) {
      const delta = lastTime
        ? Math.min((time - lastTime) / 16.67, 2)
        : 1;

      lastTime = time;

      if (!inventoryOpenRef.current) {
        const keys = keysRef.current;

        let dx = 0;
        let dy = 0;

        if (keys.has("w") || keys.has("arrowup")) dy -= 1;
        if (keys.has("s") || keys.has("arrowdown")) dy += 1;
        if (keys.has("a") || keys.has("arrowleft")) dx -= 1;
        if (keys.has("d") || keys.has("arrowright")) dx += 1;

        if (dx !== 0 || dy !== 0) {
          const length = Math.hypot(dx, dy);

          dx = (dx / length) * SPEED * delta;
          dy = (dy / length) * SPEED * delta;

          const current = playerRef.current;
          const half = PLAYER_SIZE / 2;

          let nextX = Math.max(
            ROOM_BOUNDS.left + half,
            Math.min(
              ROOM_BOUNDS.right - half,
              current.x + dx
            )
          );

          let nextY = Math.max(
            ROOM_BOUNDS.top + half,
            Math.min(
              ROOM_BOUNDS.bottom - half,
              current.y + dy
            )
          );

          if (isColliding(nextX, current.y)) {
            nextX = current.x;
          }

          if (isColliding(nextX, nextY)) {
            nextY = current.y;
          }

          if (nextX !== current.x || nextY !== current.y) {
            const next = {
              x: nextX,
              y: nextY,
            };

            playerRef.current = next;
            setPlayer(next);
          }
        }
      }

      frameId = requestAnimationFrame(tick);
    }

    frameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  return (
    <main className="mf-room-screen">
      <div className="mf-room-header">
        <span>기억의 숲</span>
        <span>CHAPTER 00 — 깨어남</span>
      </div>

      <div className="mf-room-viewport">
        <div className="mf-room-stage">
          <div className="mf-room-floor" />

          {OBJECTS.map((object) => (
            <div
              key={object.id}
              className={`mf-room-object mf-object-${object.id}`}
              style={{
                left: object.x,
                top: object.y,
                width: object.w,
                height: object.h,
              }}
            >
              {object.name}
            </div>
          ))}

          <div
            className="mf-room-player"
            style={{
              left: player.x - PLAYER_SIZE / 2,
              top: player.y - PLAYER_SIZE / 2,
            }}
          >
            <div className="mf-room-player-light" />
            <div className="mf-room-player-body" />
          </div>

          {nearbyObject && !inventoryOpen && (
            <div
              className="mf-room-interaction"
              style={{
                left: Math.min(nearbyObject.x, WIDTH - 170),
                top: nearbyObject.y - 35,
              }}
            >
              E — {nearbyObject.name} 조사
            </div>
          )}
        </div>
      </div>

      <div className="mf-room-bottom">
        <div className="mf-room-dialogue">{dialogue}</div>

        <div className="mf-room-status">
          <span>서랍: {drawerOpened ? "확인" : "미확인"}</span>
          <span>사진: {foundPhoto ? "발견" : "미발견"}</span>
          <span>필름: {hasFilm ? "획득" : "미획득"}</span>
          <span>목소리: {heardVoice ? "들음" : "미확인"}</span>
        </div>

        <p className="mf-room-controls">
          이동: WASD / 방향키 · 조사: E · 인벤토리: I
        </p>
      </div>

      {inventoryOpen && (
        <div className="mf-inventory-overlay">
          <section className="mf-inventory-panel">
            <h2>인벤토리</h2>

            <p className="mf-inventory-subtitle">
              잊혀진 기억의 흔적
            </p>

            <div className="mf-inventory-items">
              {inventory.length === 0 ? (
                <p className="mf-inventory-empty">
                  소지한 아이템이 없습니다.
                </p>
              ) : (
                inventory.map((item) => (
                  <div
                    className="mf-inventory-item"
                    key={item.id}
                  >
                    <strong>{item.name}</strong>
                    <p>{item.description}</p>
                  </div>
                ))
              )}
            </div>

            <button
              type="button"
              className="mf-inventory-close"
              onClick={() => setInventoryOpen(false)}
            >
              닫기
            </button>
          </section>
        </div>
      )}
    </main>
  );
}