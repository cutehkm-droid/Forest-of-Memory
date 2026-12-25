export function findNearestInteraction({
  playerPosition,
  playerWidth,
  playerHeight,
  interactions = [],
  maxDistance = 90,
}) {
  const playerCenter = {
    x:
      playerPosition.x +
      playerWidth / 2,

    y:
      playerPosition.y +
      playerHeight / 2,
  };

  let nearest = null;
  let nearestDistance = Infinity;

  for (const interaction of interactions) {
    const targetCenter = {
      x:
        interaction.x +
        interaction.width / 2,

      y:
        interaction.y +
        interaction.height / 2,
    };

    const dx =
      targetCenter.x -
      playerCenter.x;

    const dy =
      targetCenter.y -
      playerCenter.y;

    const distance = Math.sqrt(
      dx * dx + dy * dy
    );

    if (
      distance <= maxDistance &&
      distance < nearestDistance
    ) {
      nearest = interaction;
      nearestDistance = distance;
    }
  }

  return nearest;
}