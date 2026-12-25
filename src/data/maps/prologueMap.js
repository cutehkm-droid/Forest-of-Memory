export const PROLOGUE_MAP = {
  id: "prologue_forest",
  name: "검은 숲",

  width: 1280,
  height: 720,

  background: null,

  playerStart: {
    x: 80,
    y: 520,
    direction: "right",
  },

  collisions: [
    {
      id: "forest_top",
      x: 0,
      y: 0,
      width: 1280,
      height: 70,
    },

    {
      id: "forest_bottom",
      x: 0,
      y: 650,
      width: 1280,
      height: 70,
    },

    {
      id: "tree_01",
      x: 320,
      y: 160,
      width: 120,
      height: 180,
    },

    {
      id: "tree_02",
      x: 650,
      y: 350,
      width: 140,
      height: 170,
    },

    {
      id: "tree_03",
      x: 930,
      y: 100,
      width: 130,
      height: 190,
    },
  ],

  exits: [
    {
      id: "forest_to_house",
      x: 1210,
      y: 280,
      width: 60,
      height: 180,

      targetMap: "house",
    },
  ],

  debugObjects: [
    {
      id: "tree_visual_01",
      x: 320,
      y: 160,
      width: 120,
      height: 180,
    },

    {
      id: "tree_visual_02",
      x: 650,
      y: 350,
      width: 140,
      height: 170,
    },

    {
      id: "tree_visual_03",
      x: 930,
      y: 100,
      width: 130,
      height: 190,
    },
  ],
};