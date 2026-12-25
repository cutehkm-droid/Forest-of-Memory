export function getMovementVector(
  keys,
  speed = 180
) {
  let x = 0;
  let y = 0;

  if (keys["w"] || keys["arrowup"]) {
    y -= 1;
  }

  if (keys["s"] || keys["arrowdown"]) {
    y += 1;
  }

  if (keys["a"] || keys["arrowleft"]) {
    x -= 1;
  }

  if (keys["d"] || keys["arrowright"]) {
    x += 1;
  }

  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }

  return {
    dx: x * speed,
    dy: y * speed,
  };
}