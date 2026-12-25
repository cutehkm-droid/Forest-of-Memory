export function hasItem(inventory, itemId) {
  return inventory.some((item) => item.id === itemId);
}

export function addItem(inventory, item) {
  if (hasItem(inventory, item.id)) {
    return inventory;
  }

  return [...inventory, item];
}

export function removeItem(inventory, itemId) {
  return inventory.filter((item) => item.id !== itemId);
}