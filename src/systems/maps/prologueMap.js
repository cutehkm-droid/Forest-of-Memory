export const PROLOGUE_MAP = {
  id: "prologue_forest",

  name: "검은 숲",

  width: 1280,
  height: 720,

  playerStart: {
    x: 100,
    y: 500,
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
      id: "forest_tree_01",

      x: 340,
      y: 170,

      width: 130,
      height: 190,
    },

    {
      id: "forest_tree_02",

      x: 650,
      y: 350,

      width: 150,
      height: 170,
    },

    {
      id: "forest_tree_03",

      x: 930,
      y: 120,

      width: 130,
      height: 200,
    },
  ],

  items: [],

  doors: [],

  exits: [
    {
      id: "forest_to_house",

      x: 1180,
      y: 250,

      width: 80,
      height: 250,

      targetMap:
        "house",
    },
  ],

  debugObjects: [
    {
      id: "tree_visual_01",

      x: 340,
      y: 170,

      width: 130,
      height: 190,
    },

    {
      id: "tree_visual_02",

      x: 650,
      y: 350,

      width: 150,
      height: 170,
    },

    {
      id: "tree_visual_03",

      x: 930,
      y: 120,

      width: 130,
      height: 200,
    },
  ],
};