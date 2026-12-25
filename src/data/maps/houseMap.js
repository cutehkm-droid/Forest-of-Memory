export const HOUSE_MAP = {
  id: "house",
  name: "집",

  width: 1280,
  height: 720,

  background: null,

  playerStart: {
    x: 110,
    y: 510,
    direction: "right",
  },

  collisions: [
    {
      id: "house_top",
      x: 0,
      y: 0,
      width: 1280,
      height: 70,
    },

    {
      id: "house_bottom",
      x: 0,
      y: 650,
      width: 1280,
      height: 70,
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
      id: "table",
      x: 480,
      y: 300,
      width: 220,
      height: 100,
    },
  ],

  exits: [],

  debugObjects: [
    {
      id: "table_visual",
      x: 480,
      y: 300,
      width: 220,
      height: 100,
    },
  ],
};