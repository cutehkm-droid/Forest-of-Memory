export function hasItem(
  inventory,
  itemId
) {
  return inventory.some(
    (item) => item.id === itemId
  );
}

export function canOpenDoor(
  door,
  inventory
) {
  if (!door.requiredKey) {
    return true;
  }

  return hasItem(
    inventory,
    door.requiredKey
  );
}

export function createDoorCollision(
  door,
  doorStates
) {
  const opened =
    doorStates[door.id]?.opened === true;

  if (opened) {
    return null;
  }

  return {
    id: `collision_${door.id}`,

    x: door.x,
    y: door.y,

    width: door.width,
    height: door.height,
  };
}