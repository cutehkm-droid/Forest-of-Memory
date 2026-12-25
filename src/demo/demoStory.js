export const DEMO_STORY = [
  {
    id: "dream_start",
    title: "잠들기 전",
    duration: 4,
    next: "dream_corridor",
  },
  {
    id: "dream_corridor",
    title: "잊힌 복도",
    duration: 5,
    next: "sisters_room",
  },
  {
    id: "sisters_room",
    title: "동생의 방",
    duration: 6,
    next: "dream_exhibit",
  },
  {
    id: "dream_exhibit",
    title: "버려진 전시실",
    duration: 7,
    next: "dream_chase",
  },
  {
    id: "dream_chase",
    title: "도망쳐야 해",
    duration: 5,
    next: "black_forest",
  },
  {
    id: "black_forest",
    title: "검은 숲",
    duration: 3,
    next: null,
  },
];