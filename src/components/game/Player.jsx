export default function Player({
  position,
  direction,
  isMoving,
}) {
  return (
    <div
      className={[
        "player",

        `player--${direction}`,

        isMoving
          ? "player--moving"
          : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        left: position.x,
        top: position.y,
      }}
    >
      <div className="player-body">
        수진
      </div>
    </div>
  );
}