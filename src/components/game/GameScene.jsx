import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import Player from "./Player.jsx";

import useKeyboard from "../../hooks/useKeyboard.js";

import {
  getMovementVector,
} from "../../systems/movement/movementSystem.js";

import {
  moveWithCollisions,
} from "../../systems/collision/collisionSystem.js";

import {
  findTouchedExit,
} from "../../systems/maps/mapTransitionSystem.js";

import {
  findNearestInteraction,
} from "../../systems/interactions/interactionSystem.js";

import {
  canOpenDoor,
  createDoorCollision,
} from "../../systems/doors/doorSystem.js";

import {
  KEY_ITEMS,
} from "../../data/items/keyItems.js";

const PLAYER = {
  width: 64,
  height: 96,

  collisionOffset: {
    x: 18,
    y: 68,
  },

  collisionSize: {
    width: 28,
    height: 22,
  },

  speed: 180,
};

export default function GameScene({
  map,

  inventory,
  collectedItems,
  doorStates,

  onCollectItem,
  onOpenDoor,
  onMapChange,
}) {
  const keysRef = useKeyboard();

  const [position, setPosition] =
    useState({
      x: map.playerStart.x,
      y: map.playerStart.y,
    });

  const positionRef =
    useRef(position);

  const [direction, setDirection] =
    useState(
      map.playerStart.direction ||
        "down"
    );

  const [isMoving, setIsMoving] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const animationFrameRef =
    useRef(null);

  const lastTimeRef =
    useRef(null);

  const transitionLockRef =
    useRef(false);

  const ePressedRef =
    useRef(false);

  useEffect(() => {
    positionRef.current =
      position;
  }, [position]);

  const dynamicCollisions =
    useMemo(() => {
      const result = [
        ...(map.collisions || []),
      ];

      for (const door of map.doors || []) {
        const doorCollision =
          createDoorCollision(
            door,
            doorStates
          );

        if (doorCollision) {
          result.push(
            doorCollision
          );
        }
      }

      return result;
    }, [
      map.collisions,
      map.doors,
      doorStates,
    ]);

  const interactions =
    useMemo(() => {
      const result = [];

      for (const pickup of map.items || []) {
        if (
          collectedItems[pickup.id]
        ) {
          continue;
        }

        result.push({
          ...pickup,
          interactionType:
            "item",
        });
      }

      for (const door of map.doors || []) {
        result.push({
          ...door,
          interactionType:
            "door",
        });
      }

      return result;
    }, [
      map.items,
      map.doors,
      collectedItems,
    ]);

  const activateInteraction =
    useCallback(() => {
      const target =
        findNearestInteraction({
          playerPosition:
            positionRef.current,

          playerWidth:
            PLAYER.width,

          playerHeight:
            PLAYER.height,

          interactions,

          maxDistance: 95,
        });

      if (!target) {
        setMessage("");
        return;
      }

      if (
        target.interactionType ===
        "item"
      ) {
        const item =
          KEY_ITEMS[
            target.itemId
          ];

        if (!item) {
          console.error(
            `존재하지 않는 아이템 ID: ${target.itemId}`
          );

          setMessage(
            "아이템 데이터를 찾을 수 없습니다."
          );

          return;
        }

        onCollectItem(
          target.id,
          item
        );

        setMessage(
          `${item.name}을(를) 얻었다.`
        );

        return;
      }

      if (
        target.interactionType ===
        "door"
      ) {
        const isOpened =
          doorStates[
            target.id
          ]?.opened === true;

        if (isOpened) {
          setMessage(
            "이미 열린 문이다."
          );

          return;
        }

        const canOpen =
          canOpenDoor(
            target,
            inventory
          );

        if (!canOpen) {
          setMessage(
            "문이 잠겨 있다."
          );

          return;
        }

        onOpenDoor(
          target.id
        );

        setMessage(
          "열쇠를 사용해 문을 열었다."
        );
      }
    }, [
      interactions,
      doorStates,
      inventory,
      onCollectItem,
      onOpenDoor,
    ]);

  useEffect(() => {
    function handleKeyDown(
      event
    ) {
      if (
        event.key.toLowerCase() !==
        "e"
      ) {
        return;
      }

      if (ePressedRef.current) {
        return;
      }

      ePressedRef.current = true;

      activateInteraction();
    }

    function handleKeyUp(
      event
    ) {
      if (
        event.key.toLowerCase() ===
        "e"
      ) {
        ePressedRef.current =
          false;
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    window.addEventListener(
      "keyup",
      handleKeyUp
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );

      window.removeEventListener(
        "keyup",
        handleKeyUp
      );
    };
  }, [activateInteraction]);

  useEffect(() => {
    function gameLoop(time) {
      if (
        lastTimeRef.current ===
        null
      ) {
        lastTimeRef.current =
          time;
      }

      const deltaTime =
        Math.min(
          (
            time -
            lastTimeRef.current
          ) / 1000,
          0.05
        );

      lastTimeRef.current =
        time;

      const keys =
        keysRef.current;

      const movement =
        getMovementVector(
          keys,
          PLAYER.speed
        );

      const moving =
        movement.dx !== 0 ||
        movement.dy !== 0;

      setIsMoving(moving);

      if (moving) {
        if (
          Math.abs(
            movement.dx
          ) >
          Math.abs(
            movement.dy
          )
        ) {
          setDirection(
            movement.dx > 0
              ? "right"
              : "left"
          );
        } else {
          setDirection(
            movement.dy > 0
              ? "down"
              : "up"
          );
        }

        const nextPosition =
          moveWithCollisions({
            position:
              positionRef.current,

            movement,

            deltaTime,

            collisionOffset:
              PLAYER.collisionOffset,

            collisionSize:
              PLAYER.collisionSize,

            collisions:
              dynamicCollisions,

            mapWidth:
              map.width,

            mapHeight:
              map.height,
          });

        positionRef.current =
          nextPosition;

        setPosition(
          nextPosition
        );

        if (
          !transitionLockRef.current
        ) {
          const exit =
            findTouchedExit({
              position:
                nextPosition,

              collisionOffset:
                PLAYER.collisionOffset,

              collisionSize:
                PLAYER.collisionSize,

              exits:
                map.exits || [],
            });

          if (exit) {
            transitionLockRef.current =
              true;

            onMapChange(
              exit.targetMap
            );

            return;
          }
        }
      }

      animationFrameRef.current =
        requestAnimationFrame(
          gameLoop
        );
    }

    animationFrameRef.current =
      requestAnimationFrame(
        gameLoop
      );

    return () => {
      if (
        animationFrameRef.current
      ) {
        cancelAnimationFrame(
          animationFrameRef.current
        );
      }

      lastTimeRef.current =
        null;
    };
  }, [
    keysRef,
    map,
    dynamicCollisions,
    onMapChange,
  ]);

  return (
    <main className="game-root">
      <section
        className="game-scene"
        style={{
          width: map.width,
          height: map.height,
        }}
      >
        <div className="map-title">
          {map.name}
        </div>

        {(map.debugObjects || []).map(
          (object) => (
            <div
              key={object.id}
              className="debug-object"
              style={{
                left: object.x,
                top: object.y,

                width:
                  object.width,

                height:
                  object.height,
              }}
            />
          )
        )}

        {(map.items || []).map(
          (pickup) => {
            if (
              collectedItems[
                pickup.id
              ]
            ) {
              return null;
            }

            return (
              <div
                key={pickup.id}
                className="pickup-debug"
                style={{
                  left:
                    pickup.x,

                  top:
                    pickup.y,

                  width:
                    pickup.width,

                  height:
                    pickup.height,
                }}
              />
            );
          }
        )}

        {(map.doors || []).map(
          (door) => {
            const opened =
              doorStates[
                door.id
              ]?.opened === true;

            return (
              <div
                key={door.id}
                className={
                  opened
                    ? "door-debug door-debug-open"
                    : "door-debug door-debug-closed"
                }
                style={{
                  left:
                    door.x,

                  top:
                    door.y,

                  width:
                    door.width,

                  height:
                    door.height,
                }}
              />
            );
          }
        )}

        <Player
          position={position}
          direction={direction}
          isMoving={isMoving}
        />

        {message && (
          <div className="game-message">
            {message}
          </div>
        )}

        <div className="inventory-debug">
          <div className="inventory-title">
            인벤토리
          </div>

          {inventory.length === 0 ? (
            <div>
              비어 있음
            </div>
          ) : (
            inventory.map(
              (item) => (
                <div
                  key={
                    item.id
                  }
                >
                  {item.name}
                </div>
              )
            )
          )}
        </div>

        <div className="control-help">
          WASD / 방향키 이동 · E 조사
        </div>
      </section>
    </main>
  );
}