export function rectanglesOverlap(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export function createPlayerCollisionBox({
  position,
  collisionOffset,
  collisionSize,
}) {
  return {
    x: position.x + collisionOffset.x,
    y: position.y + collisionOffset.y,

    width: collisionSize.width,
    height: collisionSize.height,
  };
}

export function moveWithCollisions({
  position,
  movement,
  deltaTime,
  collisionOffset,
  collisionSize,
  collisions = [],
  mapWidth,
  mapHeight,
}) {
  let nextX = position.x;
  let nextY = position.y;

  const moveX =
    movement.dx * deltaTime;

  const moveY =
    movement.dy * deltaTime;

  function collidesAt(x, y) {
    const playerBox =
      createPlayerCollisionBox({
        position: {
          x,
          y,
        },

        collisionOffset,
        collisionSize,
      });

    return collisions.some((collision) =>
      rectanglesOverlap(
        playerBox,
        collision
      )
    );
  }

  const proposedX =
    position.x + moveX;

  if (!collidesAt(proposedX, position.y)) {
    nextX = proposedX;
  }

  const proposedY =
    position.y + moveY;

  if (!collidesAt(nextX, proposedY)) {
    nextY = proposedY;
  }

  const minX =
    -collisionOffset.x;

  const maxX =
    mapWidth -
    collisionOffset.x -
    collisionSize.width;

  const minY =
    -collisionOffset.y;

  const maxY =
    mapHeight -
    collisionOffset.y -
    collisionSize.height;

  nextX = Math.max(
    minX,
    Math.min(nextX, maxX)
  );

  nextY = Math.max(
    minY,
    Math.min(nextY, maxY)
  );

  return {
    x: nextX,
    y: nextY,
  };
}