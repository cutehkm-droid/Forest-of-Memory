export const HOUSE_MAP = {
  id: "house",

  name: "집",

  width: 1280,
  height: 720,

  playerStart: {
    x: 120,
    y: 500,
    direction: "right",
  },

  collisions: [
    {
      id: "house_top",

      x: 0,
      y: 0,

      width: 1280,
      height: 60,
    },

    {
      id: "house_bottom",

      x: 0,
      y: 660,

      width: 1280,
      height: 60,
    },

    {
      id: "house_left",

      x: 0,
      y: 0,

      width: 60,
      height: 720,
    },

    {
      id: "house_right",

      x: 1220,
      y: 0,

      width: 60,
      height: 720,
    },

    {
      id: "table_collision",

      x: 450,
      y: 300,

      width: 220,
      height: 100,
    },
  ],

  items: [
    {
      id: "pickup_house_storage_key",

      itemId:
        "key_house_storage",

      x: 300,
      y: 430,

      width: 32,
      height: 32,
    },
  ],

  doors: [
    {
      id: "door_house_storage",

      x: 900,
      y: 180,

      width: 70,
      height: 150,

      requiredKey:
        "key_house_storage",
    },
  ],

  exits: [],

  debugObjects: [
    {
      id: "table_visual",

      x: 450,
      y: 300,

      width: 220,
      height: 100,
    },
  ],
};