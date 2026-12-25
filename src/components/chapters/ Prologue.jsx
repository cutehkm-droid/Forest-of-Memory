import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

/* ======================================================
   기본 설정
====================================================== */

const SAVE_KEY = "memory_forest_save_v2";
const SAVE_SLOT_PREFIX = "memory_forest_save_slot_v1_";
const SAVE_SLOT_BACKUP_PREFIX = "memory_forest_save_backup_v1_";
const SAVE_SLOT_COUNT = 3;
const SAVE_DATA_VERSION = 25;
const MAX_SAVE_GENERATION =
  2147483647;
const MAX_SAVE_FUTURE_SKEW_MS =
  24 * 60 * 60 * 1000;
const MAX_SAVE_RECORD_CHARS =
  2000000;
let saveCommitFallbackCounter = 0;

const IS_DEVELOPMENT_BUILD =
  import.meta.env.DEV === true;

const AUTOSAVE_INTERVAL_MS =
  20000;

const EVENT_AUTOSAVE_DELAY_MS =
  80;

const AUTOSAVE_RETRY_DELAY_MS =
  350;

const AUTOSAVE_MAX_RETRIES =
  2;

const LOAD_ROLLBACK_AUTOSAVE_DELAY_MS =
  250;

const AUTOSAVE_GAMEPLAY_STAGES =
  new Set([
    "house",
    "chapter",
  ]);
const SETTINGS_KEY = "memory_forest_settings_v1";

const TEXT_SPEED_OPTIONS = {
  slow: {
    id: "slow",
    label: "느리게",
    typingSpeedMs: 42,
  },

  normal: {
    id: "normal",
    label: "보통",
    typingSpeedMs: 28,
  },

  fast: {
    id: "fast",
    label: "빠르게",
    typingSpeedMs: 16,
  },

  instant: {
    id: "instant",
    label: "즉시",
    typingSpeedMs: 0,
  },
};

const DEFAULT_SETTINGS = {
  masterVolume: 1,
  bgmVolume: 0.7,
  sfxVolume: 0.8,
  fullscreen: false,
  textSpeed: "normal",
  dialogueAutoAdvance: false,
  screenShake: true,
  reduceFlashing: false,
};

function normalizeTextSpeed(
  value
) {
  return TEXT_SPEED_OPTIONS[
    value
  ]
    ? value
    : DEFAULT_SETTINGS
        .textSpeed;
}


function normalizeSettings(
  value
) {
  const source =
    value &&
    typeof value ===
      "object" &&
    !Array.isArray(value)
      ? value
      : {};

  return {
    masterVolume:
      clampVolume(
        source.masterVolume,
        DEFAULT_SETTINGS
          .masterVolume
      ),

    bgmVolume:
      clampVolume(
        source.bgmVolume,
        DEFAULT_SETTINGS
          .bgmVolume
      ),

    sfxVolume:
      clampVolume(
        source.sfxVolume,
        DEFAULT_SETTINGS
          .sfxVolume
      ),

    fullscreen:
      source.fullscreen ===
      true,

    textSpeed:
      normalizeTextSpeed(
        source.textSpeed
      ),

    dialogueAutoAdvance:
      source
        .dialogueAutoAdvance ===
      true,

    screenShake:
      source.screenShake !==
      false,

    reduceFlashing:
      source.reduceFlashing ===
      true,
  };
}

function getTypingSpeedMs(
  textSpeed
) {
  return (
    TEXT_SPEED_OPTIONS[
      normalizeTextSpeed(
        textSpeed
      )
    ]?.typingSpeedMs ??
    28
  );
}

const AUDIO_LIBRARY = {
  bgm: {
    // 실제 BGM 파일이 확정되면 id: "/assets/audio/bgm/파일명.ext"
  },

  sfx: {
    // 실제 효과음 파일이 확정되면 id: "/assets/audio/sfx/파일명.ext"
  },
};

const STAGE_BGM = {
  // 실제 음원과 연출이 확정된 stage만 연결한다.
};

const COLLECTIBLE_DEFINITIONS = {
  jeongin_diary_1: {
    id: "jeongin_diary_1",
    type: "diary",
    group: "jeongin_diary",
    name: "정인의 일기 1",
    hidden: false,
  },
  jeongin_diary_2: {
    id: "jeongin_diary_2",
    type: "diary",
    group: "jeongin_diary",
    name: "정인의 일기 2",
    hidden: false,
  },
  jeongin_diary_3: {
    id: "jeongin_diary_3",
    type: "diary",
    group: "jeongin_diary",
    name: "정인의 일기 3",
    hidden: false,
  },
  jeongin_diary_4: {
    id: "jeongin_diary_4",
    type: "diary",
    group: "jeongin_diary",
    name: "정인의 일기 4",
    hidden: false,
  },
  hwaseon_diary_1: {
    id: "hwaseon_diary_1",
    type: "diary",
    group: "hwaseon_diary",
    name: "화선의 일기 1",
    hidden: false,
  },
  hwaseon_diary_2: {
    id: "hwaseon_diary_2",
    type: "diary",
    group: "hwaseon_diary",
    name: "화선의 일기 2",
    hidden: false,
  },
  hwaseon_diary_3: {
    id: "hwaseon_diary_3",
    type: "diary",
    group: "hwaseon_diary",
    name: "화선의 일기 3",
    hidden: false,
  },
  hwaseon_diary_4: {
    id: "hwaseon_diary_4",
    type: "diary",
    group: "hwaseon_diary",
    name: "화선의 일기 4",
    hidden: false,
  },
  memory_general_1: {
    id: "memory_general_1",
    type: "memory",
    group: "general_memory",
    name: "기억 조각 1",
    hidden: false,
  },
  memory_general_2: {
    id: "memory_general_2",
    type: "memory",
    group: "general_memory",
    name: "기억 조각 2",
    hidden: false,
  },
  memory_general_3: {
    id: "memory_general_3",
    type: "memory",
    group: "general_memory",
    name: "기억 조각 3",
    hidden: false,
  },
  memory_general_4: {
    id: "memory_general_4",
    type: "memory",
    group: "general_memory",
    name: "기억 조각 4",
    hidden: false,
  },
  memory_general_5: {
    id: "memory_general_5",
    type: "memory",
    group: "general_memory",
    name: "기억 조각 5",
    hidden: false,
  },
  memory_hidden_1: {
    id: "memory_hidden_1",
    type: "memory",
    group: "hidden_memory",
    name: "숨겨진 기억 조각 1",
    hidden: true,
  },
  memory_hidden_2: {
    id: "memory_hidden_2",
    type: "memory",
    group: "hidden_memory",
    name: "숨겨진 기억 조각 2",
    hidden: true,
  },
};

const COLLECTIBLE_GROUPS = {
  jeongin_diary: {
    id: "jeongin_diary",
    label: "정인의 일기",
    total: 4,
    completionFlag:
      "collection_jeongin_diary_complete",
  },

  hwaseon_diary: {
    id: "hwaseon_diary",
    label: "화선의 일기",
    total: 4,
    completionFlag:
      "collection_hwaseon_diary_complete",
  },

  general_memory: {
    id: "general_memory",
    label: "기억 조각",
    total: 5,
    completionFlag:
      "collection_general_memory_complete",
  },

  hidden_memory: {
    id: "hidden_memory",
    label: "숨겨진 기억 조각",
    total: 2,
    completionFlag:
      "collection_hidden_memory_complete",
  },
};

function isCollectibleId(
  collectibleId
) {
  return (
    isValidMapIdentifier(
      collectibleId
    ) &&
    Object.prototype
      .hasOwnProperty.call(
        COLLECTIBLE_DEFINITIONS,
        collectibleId
      )
  );
}

function normalizeCollectibleState(
  value
) {
  if (
    !value ||
    typeof value !==
      "object" ||
    Array.isArray(
      value
    )
  ) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value)
      .filter(
        ([
          collectibleId,
          collected,
        ]) =>
          isCollectibleId(
            collectibleId
          ) &&
          collected === true
      )
  );
}

function hasCollectible(
  collectibleState,
  collectibleId
) {
  if (
    !isCollectibleId(
      collectibleId
    )
  ) {
    return false;
  }

  const safeState =
    normalizeCollectibleState(
      collectibleState
    );

  return (
    safeState[
      collectibleId
    ] === true
  );
}

function getCollectibleCount(
  collectibleState,
  {
    type = null,
    group = null,
    includeHidden = true,
  } = {}
) {
  return Object.values(
    COLLECTIBLE_DEFINITIONS
  ).filter(
    (definition) => {
      if (
        type &&
        definition.type !==
          type
      ) {
        return false;
      }

      if (
        group &&
        definition.group !==
          group
      ) {
        return false;
      }

      if (
        !includeHidden &&
        definition.hidden
      ) {
        return false;
      }

      return hasCollectible(
        collectibleState,
        definition.id
      );
    }
  ).length;
}

function getCollectibleProgress(
  collectibleState,
  groupId
) {
  if (
    !isValidMapIdentifier(
      groupId
    ) ||
    !Object.prototype
      .hasOwnProperty.call(
        COLLECTIBLE_GROUPS,
        groupId
      )
  ) {
    return {
      collected: 0,
      total: 0,
      complete: false,
    };
  }

  const group =
    COLLECTIBLE_GROUPS[
      groupId
    ];

  if (
    !group ||
    group.id !==
      groupId
  ) {
    return {
      collected: 0,
      total: 0,
      complete: false,
    };
  }

  const collected =
    getCollectibleCount(
      collectibleState,
      {
        group: groupId,
      }
    );

  return {
    collected,
    total:
      group.total,
    complete:
      collected >=
      group.total,
  };
}

function hasCompleteCollectibleGroup(
  collectibleState,
  groupId
) {
  return getCollectibleProgress(
    collectibleState,
    groupId
  ).complete;
}

function synchronizeCollectibleCompletionFlags(
  collectibleState,
  gameFlags
) {
  const safeCollectibles =
    normalizeCollectibleState(
      collectibleState
    );

  const nextFlags =
    normalizeGameFlagsRecord(
      gameFlags
    );

  for (
    const group
    of Object.values(
      COLLECTIBLE_GROUPS
    )
  ) {
    const completionFlag =
      group?.completionFlag;

    if (
      !isValidMapIdentifier(
        completionFlag
      )
    ) {
      continue;
    }

    const complete =
      getCollectibleProgress(
        safeCollectibles,
        group.id
      ).complete;

    if (complete) {
      nextFlags[
        completionFlag
      ] = true;
    } else {
      delete nextFlags[
        completionFlag
      ];
    }
  }

  return nextFlags;
}

const GAME_WIDTH = 1280;
const GAME_HEIGHT = 720;

const PLAYER = {
  width: 54,
  height: 82,

  speed: 230,

  hitboxOffsetX: 12,
  hitboxOffsetY: 57,

  hitboxWidth: 30,
  hitboxHeight: 22,
};

const ENEMY = {
  width: 62,
  height: 92,
  speed: 185,
};

/* ======================================================
   공통 함수
====================================================== */

function overlap(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function getPlayerHitbox(position) {
  return {
    x: position.x + PLAYER.hitboxOffsetX,
    y: position.y + PLAYER.hitboxOffsetY,

    width: PLAYER.hitboxWidth,
    height: PLAYER.hitboxHeight,
  };
}

function getDistance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;

  return Math.sqrt(
    dx * dx +
    dy * dy
  );
}

function normalizeWorldPosition(
  value,
  fallback = {
    x: 90,
    y: 530,
  }
) {
  const fallbackX =
    Number.isFinite(
      Number(
        fallback?.x
      )
    )
      ? Number(
          fallback.x
        )
      : 90;

  const fallbackY =
    Number.isFinite(
      Number(
        fallback?.y
      )
    )
      ? Number(
          fallback.y
        )
      : 530;

  const x =
    Number(
      value?.x
    );

  const y =
    Number(
      value?.y
    );

  return {
    x:
      Number.isFinite(x)
        ? x
        : fallbackX,

    y:
      Number.isFinite(y)
        ? y
        : fallbackY,
  };
}

function normalizeOptionalWorldPositionData(
  value
) {
  if (
    value === undefined ||
    value === null
  ) {
    return null;
  }

  if (
    typeof value !==
      "object" ||
    Array.isArray(value)
  ) {
    return null;
  }

  const x =
    Number(value.x);

  const y =
    Number(value.y);

  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
    return null;
  }

  return {
    x,
    y,
  };
}

function isValidOptionalWorldPositionData(
  value
) {
  return (
    value === undefined ||
    value === null ||
    normalizeOptionalWorldPositionData(
      value
    ) !== null
  );
}

function getInventoryEntryId(
  item
) {
  if (
    typeof item ===
      "string"
  ) {
    return isValidMapIdentifier(
      item
    )
      ? item
      : null;
  }

  if (
    !item ||
    typeof item !==
      "object" ||
    Array.isArray(
      item
    ) ||
    !isValidMapIdentifier(
      item.id
    )
  ) {
    return null;
  }

  return item.id;
}

function inventoryHasItem(
  inventory,
  itemId
) {
  if (
    !Array.isArray(
      inventory
    ) ||
    !isValidMapIdentifier(
      itemId
    )
  ) {
    return false;
  }

  return inventory.some(
    (item) =>
      getInventoryEntryId(
        item
      ) === itemId
  );
}

/* ======================================================
   아이템 데이터
====================================================== */

const ITEM_TARGET_TOTAL = 127;
const KEY_TYPE_TARGET_TOTAL = 16;
const DIARY_PAGE_TARGET_TOTAL = 8;
const MEMORY_FRAGMENT_TARGET_TOTAL = 7;

const ITEM_TYPE_DEFINITIONS = {
  key: {
    id: "key",
    label: "열쇠",
  },

  equipment: {
    id: "equipment",
    label: "장비",
  },

  consumable: {
    id: "consumable",
    label: "소모품",
  },

  puzzle: {
    id: "puzzle",
    label: "퍼즐",
  },

  story: {
    id: "story",
    label: "스토리",
  },

  diary: {
    id: "diary",
    label: "일기",
  },

  memory: {
    id: "memory",
    label: "기억 조각",
  },

  hidden: {
    id: "hidden",
    label: "히든",
  },
};

const PRODUCTION_ITEMS = {
  house_storage_key: {
    id: "house_storage_key",
    name: "창고 열쇠",
    type: "key",
    description:
      "낡은 창고 문에 맞을 것 같은 작은 열쇠다.",
    usable: false,
  },

  old_note: {
    id: "old_note",
    name: "낡은 쪽지",
    type: "story",
    description:
      "글씨가 일부 번져 있다. 오래전에 적힌 것 같다.",
    usable: false,
  },

  rooftop_key: {
    id: "rooftop_key",
    name: "옥상 열쇠",
    type: "key",
    description:
      "옥상문 잠금장치에 사용하는 열쇠다.",
    usable: false,
  },

  rooftop_door_handle: {
    id: "rooftop_door_handle",
    name: "옥상문 손잡이",
    type: "puzzle",
    description:
      "옥상문에 설치하는 손잡이다.",
    usable: false,
  },

  ladder_handle: {
    id: "ladder_handle",
    name: "사다리 손잡이",
    type: "puzzle",
    description:
      "사다리에 설치하는 손잡이다.",
    usable: false,
  },

  sculpting_hammer: {
    id: "sculpting_hammer",
    name: "조각용 망치",
    type: "puzzle",
    description:
      "조각상 복원에 사용하는 도구다.",
    usable: false,
  },

  sculpting_chisel: {
    id: "sculpting_chisel",
    name: "조각용 끌",
    type: "puzzle",
    description:
      "조각상 복원에 사용하는 도구다.",
    usable: false,
  },

  sculpting_file: {
    id: "sculpting_file",
    name: "조각용 줄칼",
    type: "puzzle",
    description:
      "조각상 복원에 사용하는 도구다.",
    usable: false,
  },

  statue_head_fragment: {
    id: "statue_head_fragment",
    name: "머리 파편",
    type: "puzzle",
    description:
      "조각상의 머리 부분 파편이다.",
    usable: false,
  },

  statue_eye_fragment: {
    id: "statue_eye_fragment",
    name: "눈 파편",
    type: "puzzle",
    description:
      "조각상의 눈 부분 파편이다.",
    usable: false,
  },

  statue_chest_fragment: {
    id: "statue_chest_fragment",
    name: "가슴 파편",
    type: "puzzle",
    description:
      "조각상의 가슴 부분 파편이다.",
    usable: false,
  },

  statue_abdomen_fragment: {
    id: "statue_abdomen_fragment",
    name: "배 파편",
    type: "puzzle",
    description:
      "조각상의 배 부분 파편이다.",
    usable: false,
  },

  statue_left_arm_fragment: {
    id: "statue_left_arm_fragment",
    name: "왼팔 파편",
    type: "puzzle",
    description:
      "조각상의 왼팔 부분 파편이다.",
    usable: false,
  },

  statue_right_arm_fragment: {
    id: "statue_right_arm_fragment",
    name: "오른팔 파편",
    type: "puzzle",
    description:
      "조각상의 오른팔 부분 파편이다.",
    usable: false,
  },

  statue_left_leg_fragment: {
    id: "statue_left_leg_fragment",
    name: "왼다리 파편",
    type: "puzzle",
    description:
      "조각상의 왼다리 부분 파편이다.",
    usable: false,
  },

  statue_right_leg_fragment: {
    id: "statue_right_leg_fragment",
    name: "오른다리 파편",
    type: "puzzle",
    description:
      "조각상의 오른다리 부분 파편이다.",
    usable: false,
  },

  jeongin_diary_page_1: {
    id: "jeongin_diary_page_1",
    name: "정인의 일기 1쪽",
    type: "diary",
    collectibleId:
      "jeongin_diary_1",
    collectionId:
      "jeongin_diary",
    pageNumber: 1,
    pageTotal: 4,
    description:
      "정인이 남긴 일기의 첫 번째 조각이다.",
    usable: false,
  },

  jeongin_diary_page_2: {
    id: "jeongin_diary_page_2",
    name: "정인의 일기 2쪽",
    type: "diary",
    collectibleId:
      "jeongin_diary_2",
    collectionId:
      "jeongin_diary",
    pageNumber: 2,
    pageTotal: 4,
    description:
      "정인이 남긴 일기의 두 번째 조각이다.",
    usable: false,
  },

  jeongin_diary_page_3: {
    id: "jeongin_diary_page_3",
    name: "정인의 일기 3쪽",
    type: "diary",
    collectibleId:
      "jeongin_diary_3",
    collectionId:
      "jeongin_diary",
    pageNumber: 3,
    pageTotal: 4,
    description:
      "정인이 남긴 일기의 세 번째 조각이다.",
    usable: false,
  },

  jeongin_diary_page_4: {
    id: "jeongin_diary_page_4",
    name: "정인의 일기 4쪽",
    type: "diary",
    collectibleId:
      "jeongin_diary_4",
    collectionId:
      "jeongin_diary",
    pageNumber: 4,
    pageTotal: 4,
    description:
      "정인이 남긴 일기의 네 번째 조각이다.",
    usable: false,
  },

  hwaseon_diary_page_1: {
    id: "hwaseon_diary_page_1",
    name: "화선의 일기 1쪽",
    type: "diary",
    collectibleId:
      "hwaseon_diary_1",
    collectionId:
      "hwaseon_diary",
    pageNumber: 1,
    pageTotal: 4,
    description:
      "화선이 남긴 일기의 첫 번째 조각이다.",
    usable: false,
  },

  hwaseon_diary_page_2: {
    id: "hwaseon_diary_page_2",
    name: "화선의 일기 2쪽",
    type: "diary",
    collectibleId:
      "hwaseon_diary_2",
    collectionId:
      "hwaseon_diary",
    pageNumber: 2,
    pageTotal: 4,
    description:
      "화선이 남긴 일기의 두 번째 조각이다.",
    usable: false,
  },

  hwaseon_diary_page_3: {
    id: "hwaseon_diary_page_3",
    name: "화선의 일기 3쪽",
    type: "diary",
    collectibleId:
      "hwaseon_diary_3",
    collectionId:
      "hwaseon_diary",
    pageNumber: 3,
    pageTotal: 4,
    description:
      "화선이 남긴 일기의 세 번째 조각이다.",
    usable: false,
  },

  hwaseon_diary_page_4: {
    id: "hwaseon_diary_page_4",
    name: "화선의 일기 4쪽",
    type: "diary",
    collectibleId:
      "hwaseon_diary_4",
    collectionId:
      "hwaseon_diary",
    pageNumber: 4,
    pageTotal: 4,
    description:
      "화선이 남긴 일기의 네 번째 조각이다.",
    usable: false,
  },

  memory_general_1_item: {
    id: "memory_general_1_item",
    name: "기억 조각 1",
    type: "memory",
    collectibleId:
      "memory_general_1",
    collectionId:
      "general_memory",
    pageNumber: 1,
    pageTotal: 5,
    description:
      "흩어진 기억의 일부가 남아 있는 조각이다.",
    usable: false,
  },

  memory_general_2_item: {
    id: "memory_general_2_item",
    name: "기억 조각 2",
    type: "memory",
    collectibleId:
      "memory_general_2",
    collectionId:
      "general_memory",
    pageNumber: 2,
    pageTotal: 5,
    description:
      "흩어진 기억의 일부가 남아 있는 조각이다.",
    usable: false,
  },

  memory_general_3_item: {
    id: "memory_general_3_item",
    name: "기억 조각 3",
    type: "memory",
    collectibleId:
      "memory_general_3",
    collectionId:
      "general_memory",
    pageNumber: 3,
    pageTotal: 5,
    description:
      "흩어진 기억의 일부가 남아 있는 조각이다.",
    usable: false,
  },

  memory_general_4_item: {
    id: "memory_general_4_item",
    name: "기억 조각 4",
    type: "memory",
    collectibleId:
      "memory_general_4",
    collectionId:
      "general_memory",
    pageNumber: 4,
    pageTotal: 5,
    description:
      "흩어진 기억의 일부가 남아 있는 조각이다.",
    usable: false,
  },

  memory_general_5_item: {
    id: "memory_general_5_item",
    name: "기억 조각 5",
    type: "memory",
    collectibleId:
      "memory_general_5",
    collectionId:
      "general_memory",
    pageNumber: 5,
    pageTotal: 5,
    description:
      "흩어진 기억의 일부가 남아 있는 조각이다.",
    usable: false,
  },

  memory_hidden_1_item: {
    id: "memory_hidden_1_item",
    name: "숨겨진 기억 조각 1",
    type: "memory",
    collectibleId:
      "memory_hidden_1",
    collectionId:
      "hidden_memory",
    pageNumber: 1,
    pageTotal: 2,
    description:
      "쉽게 드러나지 않는 기억의 조각이다.",
    usable: false,
  },

  memory_hidden_2_item: {
    id: "memory_hidden_2_item",
    name: "숨겨진 기억 조각 2",
    type: "memory",
    collectibleId:
      "memory_hidden_2",
    collectionId:
      "hidden_memory",
    pageNumber: 2,
    pageTotal: 2,
    description:
      "쉽게 드러나지 않는 기억의 조각이다.",
    usable: false,
  },

  burnt_hairpin: {
    id: "burnt_hairpin",
    name: "그을린 머리핀",
    type: "hidden",
    description:
      "불에 그을린 흔적이 남아 있는 머리핀이다.",
    usable: false,
  },
};

const DEV_ITEMS = {
  dev_flashlight_battery: {
    id: "dev_flashlight_battery",
    name: "개발용 손전등 배터리",
    type: "consumable",
    description:
      "손전등 배터리 시스템 확인용 개발 아이템이다.",
    usable: true,
    developmentOnly: true,
    effects: [
      {
        type: "battery",
        amount: 40,
      },
    ],
    consumeOnUse: true,
    useMessage:
      "손전등 배터리를 교체했다.",
  },

  dev_enemy_lure: {
    id: "dev_enemy_lure",
    name: "개발용 유인 아이템",
    type: "consumable",
    description:
      "적 유인 시스템 확인용 개발 아이템이다.",
    usable: true,
    developmentOnly: true,
  },

  dev_door_handle: {
    id: "dev_door_handle",
    name: "개발용 문 손잡이",
    type: "puzzle",
    description:
      "오브젝트 설치 시스템 확인용 개발 아이템이다.",
    usable: false,
    developmentOnly: true,
  },
};

const ENABLE_DEV_ITEMS = false;

const ITEMS = {
  ...PRODUCTION_ITEMS,
  ...(ENABLE_DEV_ITEMS
    ? DEV_ITEMS
    : {}),
};

function isValidItemDefinition(
  item,
  expectedId = null
) {
  if (
    !item ||
    typeof item !==
      "object" ||
    Array.isArray(
      item
    ) ||
    !isValidMapIdentifier(
      item.id
    ) ||
    (
      expectedId !==
        null &&
      (
        !isValidMapIdentifier(
          expectedId
        ) ||
        item.id !==
          expectedId
      )
    ) ||
    !isValidRequiredDisplayText(
      item.name
    ) ||
    !Object.prototype
      .hasOwnProperty.call(
        ITEM_TYPE_DEFINITIONS,
        item.type
      ) ||
    typeof item.description !==
      "string" ||
    typeof item.usable !==
      "boolean" ||
    (
      item.developmentOnly !==
        undefined &&
      typeof item.developmentOnly !==
        "boolean"
    ) ||
    (
      item.consumeOnUse !==
        undefined &&
      typeof item.consumeOnUse !==
        "boolean"
    ) ||
    (
      item.useMessage !==
        undefined &&
      typeof item.useMessage !==
        "string"
    ) ||
    (
      item.collectibleId !==
        undefined &&
      !isValidMapIdentifier(
        item.collectibleId
      )
    ) ||
    (
      item.collectionId !==
        undefined &&
      !isValidMapIdentifier(
        item.collectionId
      )
    ) ||
    (
      item.pageNumber !==
        undefined &&
      (
        !Number.isInteger(
          Number(
            item.pageNumber
          )
        ) ||
        Number(
          item.pageNumber
        ) < 1
      )
    ) ||
    (
      item.pageTotal !==
        undefined &&
      (
        !Number.isInteger(
          Number(
            item.pageTotal
          )
        ) ||
        Number(
          item.pageTotal
        ) < 1
      )
    ) ||
    (
      item.pageNumber !==
        undefined &&
      item.pageTotal !==
        undefined &&
      Number(
        item.pageNumber
      ) >
        Number(
          item.pageTotal
        )
    )
  ) {
    return false;
  }

  return true;
}

function getItemDefinition(
  itemId,
  {
    includeDevelopment = false,
  } = {}
) {
  if (
    !isValidMapIdentifier(
      itemId
    )
  ) {
    return null;
  }

  if (
    Object.prototype
      .hasOwnProperty.call(
        PRODUCTION_ITEMS,
        itemId
      )
  ) {
    const item =
      PRODUCTION_ITEMS[
        itemId
      ];

    return isValidItemDefinition(
      item,
      itemId
    )
      ? item
      : null;
  }

  if (
    includeDevelopment &&
    Object.prototype
      .hasOwnProperty.call(
        DEV_ITEMS,
        itemId
      )
  ) {
    const item =
      DEV_ITEMS[
        itemId
      ];

    return isValidItemDefinition(
      item,
      itemId
    )
      ? item
      : null;
  }

  return null;
}

function isKnownItemId(
  itemId,
  options
) {
  return Boolean(
    getItemDefinition(
      itemId,
      options
    )
  );
}

function normalizeRuntimeInventory(
  value,
  {
    includeDevelopment = false,
  } = {}
) {
  if (!Array.isArray(value)) {
    return [];
  }

  const seenIds =
    new Set();

  const normalized = [];

  for (const entry of value) {
    const itemId =
      getInventoryEntryId(
        entry
      );

    if (
      !itemId ||
      seenIds.has(
        itemId
      )
    ) {
      continue;
    }

    const item =
      getItemDefinition(
        itemId,
        {
          includeDevelopment,
        }
      );

    if (!item) {
      continue;
    }

    seenIds.add(
      itemId
    );

    normalized.push(
      item
    );
  }

  return normalized;
}

function getProductionItemCount() {
  return Object.entries(
    PRODUCTION_ITEMS
  ).filter(
    ([itemId, item]) =>
      isValidItemDefinition(
        item,
        itemId
      )
  ).length;
}

function getItemCollectibleId(
  item
) {
  const collectibleId =
    item?.collectibleId;

  if (
    !isValidMapIdentifier(
      collectibleId
    ) ||
    !isCollectibleId(
      collectibleId
    )
  ) {
    return null;
  }

  return collectibleId;
}

function getItemTypeLabel(
  item
) {
  const typeId =
    typeof item ===
      "string"
      ? item
      : item?.type;

  if (
    !typeId ||
    !Object.prototype
      .hasOwnProperty.call(
        ITEM_TYPE_DEFINITIONS,
        typeId
      )
  ) {
    return "";
  }

  return (
    ITEM_TYPE_DEFINITIONS[
      typeId
    ]?.label || ""
  );
}

function getDiaryCollectionProgress(
  inventory,
  collectionId,
  pageTotal = 4
) {
  if (
    !Array.isArray(
      inventory
    ) ||
    !isValidMapIdentifier(
      collectionId
    )
  ) {
    return {
      collected: 0,
      total:
        Math.max(
          1,
          Number(
            pageTotal
          ) || 4
        ),
      complete: false,
    };
  }

  const total =
    Math.max(
      1,
      Number(
        pageTotal
      ) || 4
    );

  const pages =
    new Set();

  for (
    const entry
    of inventory
  ) {
    const itemId =
      getInventoryEntryId(
        entry
      );

    if (!itemId) {
      continue;
    }

    const item =
      getItemDefinition(
        itemId,
        {
          includeDevelopment:
            ENABLE_DEV_ITEMS,
        }
      );

    if (
      !item ||
      item.type !==
        "diary" ||
      item.collectionId !==
        collectionId
    ) {
      continue;
    }

    const pageNumber =
      Number(
        item.pageNumber
      );

    if (
      Number.isInteger(
        pageNumber
      ) &&
      pageNumber >= 1 &&
      pageNumber <= total
    ) {
      pages.add(
        pageNumber
      );
    }
  }

  return {
    collected:
      pages.size,
    total,
    complete:
      pages.size === total,
  };
}

function getProductionMemoryFragmentCount() {
  return Object.values(
    PRODUCTION_ITEMS
  ).filter(
    (item) =>
      item?.type ===
      "memory"
  ).length;
}

function getProductionDiaryPageCount() {
  return Object.values(
    PRODUCTION_ITEMS
  ).filter(
    (item) =>
      item?.type ===
      "diary"
  ).length;
}

function getRemainingItemSlots() {
  return Math.max(
    0,
    ITEM_TARGET_TOTAL -
      getProductionItemCount()
  );
}

/* ======================================================
   아이템 조합 데이터

   실제 조합식이 확정되면 여기에만 추가한다.
   예:
   {
     items: ["item_a", "item_b"],
     result: "item_c",
   }
====================================================== */

const ITEM_EFFECT_TYPES = {
  HEALTH: "health",
  SANITY: "sanity",
  BATTERY: "battery",
};

function normalizeItemEffects(
  effects
) {
  if (
    !Array.isArray(effects)
  ) {
    return [];
  }

  return effects
    .map((effect) => {
      if (
        !effect ||
        typeof effect !==
          "object" ||
        Array.isArray(
          effect
        )
      ) {
        return null;
      }

      const type =
        effect.type;

      if (
        !Object.values(
          ITEM_EFFECT_TYPES
        ).includes(type)
      ) {
        return null;
      }

      const amount =
        Number(effect.amount);

      if (
        !Number.isFinite(
          amount
        ) ||
        amount === 0
      ) {
        return null;
      }

      return {
        type,
        amount,
      };
    })
    .filter(Boolean);
}

function getItemEffects(
  item
) {
  if (
    !item ||
    typeof item !==
      "object" ||
    Array.isArray(
      item
    )
  ) {
    return [];
  }

  return normalizeItemEffects(
    item.effects
  );
}

function itemHasValidEffectData(
  item
) {
  if (
    !item ||
    typeof item !==
      "object" ||
    Array.isArray(
      item
    )
  ) {
    return false;
  }

  if (
    item.effects ===
      undefined
  ) {
    return true;
  }

  if (
    !Array.isArray(
      item.effects
    )
  ) {
    return false;
  }

  return (
    normalizeItemEffects(
      item.effects
    ).length ===
    item.effects.length
  );
}

function itemHasUsableEffects(
  item
) {
  return (
    itemHasValidEffectData(
      item
    ) &&
    getItemEffects(item)
      .length > 0
  );
}

const ITEM_COMBINATIONS = [];

function normalizeCombinationIds(
  itemIds = []
) {
  if (!Array.isArray(itemIds)) {
    return [];
  }

  const seenIds =
    new Set();

  return itemIds
    .filter(
      (itemId) => {
        if (
          !isValidMapIdentifier(
            itemId
          ) ||
          seenIds.has(
            itemId
          )
        ) {
          return false;
        }

        seenIds.add(
          itemId
        );

        return true;
      }
    )
    .sort();
}

function normalizeItemCombinationRecipe(
  recipe
) {
  if (
    !recipe ||
    typeof recipe !==
      "object" ||
    Array.isArray(
      recipe
    ) ||
    !Array.isArray(
      recipe.items
    ) ||
    recipe.items.length !==
      2 ||
    !isValidMapIdentifier(
      recipe.result
    )
  ) {
    return null;
  }

  const itemIds =
    normalizeCombinationIds(
      recipe.items
    );

  if (
    itemIds.length !==
      recipe.items.length ||
    itemIds.length !==
      2
  ) {
    return null;
  }

  const sourceItemsKnown =
    itemIds.every(
      (itemId) =>
        isKnownItemId(
          itemId
        )
    );

  if (!sourceItemsKnown) {
    return null;
  }

  const resultItem =
    getItemDefinition(
      recipe.result
    );

  if (!resultItem) {
    return null;
  }

  if (
    itemIds.includes(
      resultItem.id
    )
  ) {
    return null;
  }

  return {
    ...recipe,

    items:
      itemIds,

    result:
      resultItem.id,
  };
}

function getItemCombinationRecipe(
  firstItemId,
  secondItemId
) {
  if (
    !isValidMapIdentifier(
      firstItemId
    ) ||
    !isValidMapIdentifier(
      secondItemId
    ) ||
    firstItemId ===
      secondItemId
  ) {
    return null;
  }

  const selectedIds =
    normalizeCombinationIds([
      firstItemId,
      secondItemId,
    ]);

  if (
    selectedIds.length !==
    2
  ) {
    return null;
  }

  for (
    const candidate
    of ITEM_COMBINATIONS
  ) {
    const normalizedRecipe =
      normalizeItemCombinationRecipe(
        candidate
      );

    if (!normalizedRecipe) {
      continue;
    }

    const matches =
      normalizedRecipe.items.every(
        (id, index) =>
          id ===
          selectedIds[
            index
          ]
      );

    if (matches) {
      return normalizedRecipe;
    }
  }

  return null;
}

function itemHasCombinationRecipe(
  itemId
) {
  if (
    !isValidMapIdentifier(
      itemId
    )
  ) {
    return false;
  }

  return ITEM_COMBINATIONS.some(
    (candidate) => {
      const normalizedRecipe =
        normalizeItemCombinationRecipe(
          candidate
        );

      return (
        normalizedRecipe !==
          null &&
        normalizedRecipe.items.includes(
          itemId
        )
      );
    }
  );
}

const ITEM_CATALOG_STATUS = {
  target:
    ITEM_TARGET_TOTAL,

  registered:
    getProductionItemCount(),

  remaining:
    getRemainingItemSlots(),

  diaryTarget:
    DIARY_PAGE_TARGET_TOTAL,

  registeredDiaryPages:
    getProductionDiaryPageCount(),

  memoryTarget:
    MEMORY_FRAGMENT_TARGET_TOTAL,

  registeredMemoryFragments:
    getProductionMemoryFragmentCount(),
};

const DOOR_SYSTEM_STATUS = {
  keyTypeTarget:
    KEY_TYPE_TARGET_TOTAL,

  registeredKeyItems:
    Object.values(
      PRODUCTION_ITEMS
    ).filter(
      (item) =>
        item.type ===
        "key"
    ).length,
};

function normalizeRequirementContext(
  context
) {
  if (
    !context ||
    typeof context !==
      "object" ||
    Array.isArray(
      context
    )
  ) {
    return {
      inventory: [],
      gameFlags: {},
      doorStates: {},
      collectibles: {},
    };
  }

  return {
    inventory:
      Array.isArray(
        context.inventory
      )
        ? context.inventory
        : [],

    gameFlags:
      normalizeGameFlagsRecord(
        context.gameFlags
      ),

    doorStates:
      normalizeDoorStatesRecord(
        context.doorStates
      ),

    collectibles:
      normalizeCollectibleState(
        context.collectibles
      ),
  };
}

function evaluateRequirement(
  requirement,
  context = {}
) {
  if (
    !requirement ||
    typeof requirement !==
      "object" ||
    Array.isArray(
      requirement
    ) ||
    typeof requirement.type !==
      "string" ||
    !isValidMapIdentifier(
      requirement.id
    )
  ) {
    return false;
  }

  const {
    inventory,
    gameFlags,
    doorStates,
    collectibles,
  } =
    normalizeRequirementContext(
      context
    );

  let matched = false;

  if (
    requirement.type ===
      "item"
  ) {
    matched =
      inventoryHasItem(
        inventory,
        requirement.id
      );
  } else if (
    requirement.type ===
      "flag"
  ) {
    const value =
      gameFlags[
        requirement.id
      ];

    if (
      Object.prototype
        .hasOwnProperty.call(
          requirement,
          "equals"
        )
    ) {
      matched =
        value ===
        requirement.equals;
    } else if (
      Object.prototype
        .hasOwnProperty.call(
          requirement,
          "value"
        )
    ) {
      matched =
        value ===
        requirement.value;
    } else {
      matched =
        value === true;
    }
  } else if (
    requirement.type ===
      "door" ||
    requirement.type ===
      "doorOpened"
  ) {
    matched =
      doorStates[
        requirement.id
      ]?.opened === true;
  } else if (
    requirement.type ===
      "collectible"
  ) {
    matched =
      hasCollectible(
        collectibles,
        requirement.id
      );
  } else if (
    requirement.type ===
      "collectibleGroup"
  ) {
    matched =
      hasCompleteCollectibleGroup(
        collectibles,
        requirement.id
      );
  } else {
    return false;
  }

  if (
    requirement.not ===
      true
  ) {
    return !matched;
  }

  return matched;
}

function evaluateRequirements(
  requirements = [],
  context = {}
) {
  if (
    !Array.isArray(
      requirements
    )
  ) {
    return false;
  }

  return requirements.every(
    (requirement) =>
      evaluateRequirement(
        requirement,
        context
      )
  );
}

function getMissingRequirements(
  requirements = [],
  context = {}
) {
  if (
    !Array.isArray(
      requirements
    )
  ) {
    return [];
  }

  return requirements.filter(
    (requirement) =>
      !evaluateRequirement(
        requirement,
        context
      )
  );
}

function getRequirementDisplayText(
  requirement
) {
  if (
    !requirement ||
    typeof requirement !==
      "object" ||
    Array.isArray(
      requirement
    )
  ) {
    return null;
  }

  if (
    requirement.type ===
      "item"
  ) {
    const item =
      getItemDefinition(
        requirement.id,
        {
          includeDevelopment:
            ENABLE_DEV_ITEMS,
        }
      );

    return item
      ? `${item.name}이 필요하다.`
      : "필요한 열쇠나 아이템이 없다.";
  }

  if (
    requirement.type ===
      "flag"
  ) {
    if (
      requirement.id ===
        "rooftop_door_handle_installed"
    ) {
      return "옥상문 손잡이를 먼저 설치해야 한다.";
    }

    if (
      requirement.id ===
        "ladder_handle_installed"
    ) {
      return "사다리 손잡이를 먼저 설치해야 한다.";
    }

    return "아직 필요한 조건을 충족하지 못했다.";
  }

  if (
    requirement.type ===
      "door" ||
    requirement.type ===
      "doorOpened"
  ) {
    return "먼저 연결된 문을 열어야 한다.";
  }

  if (
    requirement.type ===
      "collectible"
  ) {
    const collectible =
      COLLECTIBLE_DEFINITIONS[
        requirement.id
      ];

    return collectible
      ? `${collectible.name}이 필요하다.`
      : "필요한 수집 요소가 부족하다.";
  }

  if (
    requirement.type ===
      "collectibleGroup"
  ) {
    const group =
      COLLECTIBLE_GROUPS[
        requirement.id
      ];

    return group
      ? `${group.label} 수집을 완료해야 한다.`
      : "필요한 수집 조건을 충족하지 못했다.";
  }

  return null;
}

function createMissingRequirementMessage(
  requirements = [],
  context = {},
  fallback =
    "문이 잠겨 있다."
) {
  const missing =
    getMissingRequirements(
      requirements,
      context
    );

  if (
    missing.length === 0
  ) {
    return fallback;
  }

  const messages =
    missing
      .map(
        getRequirementDisplayText
      )
      .filter(Boolean);

  if (
    messages.length === 0
  ) {
    return fallback;
  }

  return messages.join(
    " "
  );
}

function createInteractionRequirementMessage(
  interaction,
  context = {},
  fallback =
    "아직 사용할 수 없다."
) {
  if (
    !interaction ||
    typeof interaction !==
      "object" ||
    Array.isArray(
      interaction
    )
  ) {
    return fallback;
  }

  const customMessage =
    typeof interaction
      .requirementMessage ===
      "string" &&
    interaction
      .requirementMessage
      .trim()
      .length > 0
      ? interaction
          .requirementMessage
          .trim()
      : null;

  if (customMessage) {
    return customMessage;
  }

  return createMissingRequirementMessage(
    interaction.requirements,
    context,
    fallback
  );
}

function getInstallationItemName(
  itemId
) {
  if (
    !isValidMapIdentifier(
      itemId
    )
  ) {
    return null;
  }

  const item =
    getItemDefinition(
      itemId,
      {
        includeDevelopment:
          ENABLE_DEV_ITEMS,
      }
    );

  return item?.name ||
    null;
}

function createInstallationMissingMessage(
  interaction,
  fallback =
    "필요한 부품이 없다."
) {
  if (
    interaction &&
    typeof interaction ===
      "object" &&
    !Array.isArray(
      interaction
    ) &&
    typeof interaction
      .missingMessage ===
      "string" &&
    interaction
      .missingMessage
      .trim()
      .length > 0
  ) {
    return interaction
      .missingMessage
      .trim();
  }

  const itemName =
    getInstallationItemName(
      interaction?.requiredItem
    );

  return itemName
    ? `필요한 아이템: ${itemName}.`
    : fallback;
}

function createInstallationSuccessMessage(
  interaction,
  fallback =
    "부품을 설치했다."
) {
  if (
    interaction &&
    typeof interaction ===
      "object" &&
    !Array.isArray(
      interaction
    ) &&
    typeof interaction
      .installedMessage ===
      "string" &&
    interaction
      .installedMessage
      .trim()
      .length > 0
  ) {
    return interaction
      .installedMessage
      .trim();
  }

  const itemName =
    getInstallationItemName(
      interaction?.requiredItem
    );

  return itemName
    ? `${itemName} 설치 완료.`
    : fallback;
}

function createInstallationAlreadyMessage(
  interaction,
  fallback =
    "이미 설치되어 있다."
) {
  if (
    interaction &&
    typeof interaction ===
      "object" &&
    !Array.isArray(
      interaction
    ) &&
    typeof interaction
      .alreadyInstalledMessage ===
      "string" &&
    interaction
      .alreadyInstalledMessage
      .trim()
      .length > 0
  ) {
    return interaction
      .alreadyInstalledMessage
      .trim();
  }

  const itemName =
    getInstallationItemName(
      interaction?.requiredItem
    );

  return itemName
    ? `설치 완료 상태: ${itemName}.`
    : fallback;
}

function createInstallationFailureMessage(
  interaction,
  fallback =
    "부품을 설치하지 못했다."
) {
  if (
    interaction &&
    typeof interaction ===
      "object" &&
    !Array.isArray(
      interaction
    ) &&
    typeof interaction
      .failureMessage ===
      "string" &&
    interaction
      .failureMessage
      .trim()
      .length > 0
  ) {
    return interaction
      .failureMessage
      .trim();
  }

  const itemName =
    getInstallationItemName(
      interaction?.requiredItem
    );

  return itemName
    ? `${itemName} 설치에 실패했다.`
    : fallback;
}

function createDoorInteraction({
  id,
  x,
  y,
  width,
  height,
  requirements = [],
  lockedMessage =
    "문이 잠겨 있다.",
  openedMessage =
    "문을 열었다.",
} = {}) {
  if (
    !isValidMapIdentifier(
      id
    ) ||
    !Array.isArray(
      requirements
    )
  ) {
    return null;
  }

  const normalizedRect =
    normalizeMapRectEntry({
      id,
      x,
      y,
      width,
      height,
    });

  if (!normalizedRect) {
    return null;
  }

  const normalizedRequirements =
    normalizeInteractionRequirements(
      requirements
    );

  if (
    normalizedRequirements.length !==
    requirements.length
  ) {
    return null;
  }

  return {
    ...normalizedRect,
    type: "door",
    requirements:
      normalizedRequirements,
    lockedMessage:
      typeof lockedMessage ===
        "string"
        ? lockedMessage
        : "문이 잠겨 있다.",
    openedMessage:
      typeof openedMessage ===
        "string"
        ? openedMessage
        : "문을 열었다.",
  };
}

function createInstallInteraction({
  id,
  x,
  y,
  width,
  height,
  requiredItem,
  installedFlag,
  consumeItem = true,
  missingMessage = null,
  installedMessage = null,
  alreadyInstalledMessage = null,
  failureMessage = null,
} = {}) {
  if (
    !isValidMapIdentifier(
      id
    ) ||
    !isValidMapIdentifier(
      requiredItem
    ) ||
    !isValidMapIdentifier(
      installedFlag
    )
  ) {
    return null;
  }

  const normalizedRect =
    normalizeMapRectEntry({
      id,
      x,
      y,
      width,
      height,
    });

  if (!normalizedRect) {
    return null;
  }

  return {
    ...normalizedRect,
    type: "install",
    requiredItem,
    installedFlag,
    consumeItem:
      consumeItem !== false,
    missingMessage:
      typeof missingMessage ===
        "string" &&
      missingMessage.trim().length >
        0
        ? missingMessage.trim()
        : null,
    installedMessage:
      typeof installedMessage ===
        "string" &&
      installedMessage.trim().length >
        0
        ? installedMessage.trim()
        : null,
    alreadyInstalledMessage:
      typeof alreadyInstalledMessage ===
        "string" &&
      alreadyInstalledMessage
        .trim()
        .length > 0
        ? alreadyInstalledMessage
            .trim()
        : null,
    failureMessage:
      typeof failureMessage ===
        "string" &&
      failureMessage.trim().length >
        0
        ? failureMessage.trim()
        : null,
  };
}

const SPECIAL_LOCK_REQUIREMENTS = {
  rooftopDoor: [
    {
      type: "item",
      id: "rooftop_key",
    },
    {
      type: "flag",
      id:
        "rooftop_door_handle_installed",
    },
  ],

  ladder: [
    {
      type: "flag",
      id:
        "ladder_handle_installed",
    },
  ],
};

const SPECIAL_INSTALLATIONS = {
  rooftopDoorHandle: {
    requiredItem:
      "rooftop_door_handle",
    installedFlag:
      "rooftop_door_handle_installed",
    consumeItem: true,
  },

  ladderHandle: {
    requiredItem:
      "ladder_handle",
    installedFlag:
      "ladder_handle_installed",
    consumeItem: true,
  },
};


/* ======================================================
   저장
====================================================== */

function normalizeSaveSlotId(
  slotId,
  fallback = 1
) {
  let safeFallback = 1;

  // v477: fallback과 슬롯 변환을 각각 격리해 한쪽 오류가 다른 쪽을 막지 않는다.
  try {
    const fallbackNumber =
      Number(fallback);

    if (
      Number.isInteger(
        fallbackNumber
      ) &&
      fallbackNumber >= 1 &&
      fallbackNumber <=
        SAVE_SLOT_COUNT
    ) {
      safeFallback =
        fallbackNumber;
    }
  } catch {
    // 기본 fallback 1을 유지한다.
  }

  try {
    const slotNumber =
      Number(slotId);

    if (
      !Number.isInteger(
        slotNumber
      ) ||
      slotNumber < 1 ||
      slotNumber >
        SAVE_SLOT_COUNT
    ) {
      return safeFallback;
    }

    return slotNumber;
  } catch {
    return safeFallback;
  }
}

function getSaveSlotKey(
  slotId
) {
  const slot =
    normalizeSaveSlotId(
      slotId
    );

  return (
    SAVE_SLOT_PREFIX +
    slot
  );
}

function getSaveSlotBackupKey(
  slotId
) {
  const slot =
    normalizeSaveSlotId(
      slotId
    );

  return (
    SAVE_SLOT_BACKUP_PREFIX +
    slot
  );
}

function createSaveIntegrityHash(
  value
) {
  let source;

  try {
    source =
      typeof value ===
        "string"
        ? value
        : JSON.stringify(
            value
          );
  } catch {
    return null;
  }

  // v448: 해시 함수 자체에서도 입력 형식과 크기를 제한한다.
  // 직렬화할 수 없거나 저장 상한을 넘는 값은 계산하지 않는다.
  if (
    typeof source !==
      "string" ||
    source.length >
      MAX_SAVE_RECORD_CHARS
  ) {
    return null;
  }

  let hash =
    2166136261;

  for (
    let index = 0;
    index <
      source.length;
    index += 1
  ) {
    hash ^=
      source.charCodeAt(
        index
      );

    hash =
      Math.imul(
        hash,
        16777619
      );
  }

  return (
    hash >>> 0
  )
    .toString(16)
    .padStart(
      8,
      "0"
    );
}

function createIntegrityPayload(
  save
) {
  try {
    // v446: 객체 타입 판별부터 payload 추출까지 전체를 감싼다.
    // 폐기된 Proxy처럼 판별 자체가 실패하는 입력도 안전하게 거부한다.
    if (
      !isPlainRecord(
        save
      )
    ) {
      return null;
    }

    const {
      integrityHash: _ignoredIntegrityHash,
      ...payload
    } = save;

    return payload;
  } catch {
    // v444: getter/Proxy가 객체 펼치기 중 예외를 던져도
    // 저장 및 무결성 검증 경로 밖으로 전파하지 않는다.
    return null;
  }
}

function attachSaveIntegrity(
  save
) {
  const payload =
    createIntegrityPayload(
      save
    );

  if (!payload) {
    return null;
  }

  // v442: 해시 계산 전 payload를 안전하게 직렬화하고 크기 상한을 확인한다.
  // 순환 참조는 예외를 전파하지 않고 저장 불가로 처리한다.
  const serializedPayload =
    serializeSaveRecord(
      payload
    );

  if (
    serializedPayload === null
  ) {
    return null;
  }

  const saveWithIntegrity = {
    ...payload,

    integrityHash:
      createSaveIntegrityHash(
        serializedPayload
      ),
  };

  // 해시 필드가 추가된 최종 레코드도 저장 상한 안에 있어야 한다.
  return serializeSaveRecord(
    saveWithIntegrity
  ) === null
    ? null
    : saveWithIntegrity;
}

function serializeSaveRecord(
  save
) {
  try {
    // v445: 타입 판별도 폐기된 Proxy 등에서 예외가 날 수 있으므로
    // 검사부터 직렬화까지 하나의 안전 경계 안에서 처리한다.
    if (
      !isPlainRecord(
        save
      )
    ) {
      return null;
    }

    const raw =
      JSON.stringify(
        save
      );

    return (
      typeof raw ===
        "string" &&
      raw.length > 0 &&
      raw.length <=
        MAX_SAVE_RECORD_CHARS
    )
      ? raw
      : null;
  } catch {
    return null;
  }
}

function hasValidSaveIntegrity(
  save
) {
  try {
    // v447: 타입 판별과 integrityHash 접근을 포함한 전체 검증을 감싼다.
    // 폐기된 Proxy나 오류 getter는 무결성 실패로 안전하게 처리한다.
  if (
    !isPlainRecord(
      save
    )
  ) {
    return false;
  }

  if (
    save.integrityHash ===
      undefined
  ) {
    return true;
  }

  if (
    typeof save.integrityHash !==
      "string" ||
    !/^[0-9a-f]{8}$/i.test(
      save.integrityHash
    )
  ) {
    return false;
  }

  const payload =
    createIntegrityPayload(
      save
    );

  if (!payload) {
    return false;
  }

  // v443: 무결성 검증도 해시 부착과 같은 안전 직렬화 규칙을 사용한다.
  // 순환 참조나 과대 payload는 예외 대신 검증 실패로 처리한다.
  const serializedPayload =
    serializeSaveRecord(
      payload
    );

  if (
    serializedPayload === null
  ) {
    return false;
  }

  return (
    createSaveIntegrityHash(
      serializedPayload
    ) ===
    save.integrityHash
      .toLowerCase()
  );
  } catch {
    return false;
  }
}

function parseSaveRecord(
  raw,
  savedAtNowMsSnapshot =
    undefined
) {
  if (
    typeof raw !==
      "string" ||
    raw.length === 0 ||
    raw.length >
      MAX_SAVE_RECORD_CHARS
  ) {
    return null;
  }

  // v436: 저장소에서 읽은 비정상 대용량 문자열은 JSON 파싱 전에 거부한다.

  try {
    const parsed =
      JSON.parse(raw);

    if (
      !isPlainRecord(
        parsed
      )
    ) {
      return null;
    }

    if (
      parsed.version !==
        undefined
    ) {
      const version =
        parsed.version;

      // v435: 문자열이나 암묵적 숫자 변환을 허용하지 않는다.
      if (
        typeof version !==
          "number" ||
        !Number.isSafeInteger(
          version
        ) ||
        version < 1 ||
        version >
          SAVE_DATA_VERSION
      ) {
        return null;
      }
    }

    if (
      !hasValidSaveIntegrity(
        parsed
      )
    ) {
      return null;
    }

    // v400: 무결성 검사를 먼저 통과한 뒤 메타데이터를 정규화한다.
    // 비정상 saveGeneration/savedAt이 런타임과 다음 self-heal에 남지 않게 한다.
    return normalizeSaveRecordMetadata(
      parsed,
      savedAtNowMsSnapshot
    );
  } catch {
    return null;
  }
}

function getSaveRecordSavedAtMs(
  save,
  nowMs = null
) {
  try {
  if (
    !isPlainRecord(
      save
    ) ||
    typeof save.savedAt !==
      "string"
  ) {
    return null;
  }

  const savedAtMs =
    Date.parse(
      save.savedAt
    );

  let safeNowMs =
    nowMs;

  if (
    !Number.isSafeInteger(
      safeNowMs
    ) ||
    safeNowMs < 0
  ) {
    safeNowMs =
      Date.now();
  }

  // v485: 전달값과 시스템 fallback 모두 정상 밀리초 범위여야 한다.
  if (
    !Number.isSafeInteger(
      safeNowMs
    ) ||
    safeNowMs < 0
  ) {
    return null;
  }

  // v403: 런타임이 생성하는 UTC ISO 형식만 허용한다. 브라우저마다
  // 다르게 해석될 수 있는 날짜 문자열과 과도한 미래 시간은 무효화한다.
  if (
    !Number.isFinite(
      savedAtMs
    ) ||
    new Date(
      savedAtMs
    ).toISOString() !==
      save.savedAt ||
    savedAtMs >
      safeNowMs +
        MAX_SAVE_FUTURE_SKEW_MS
  ) {
    return null;
  }

  return savedAtMs;
  } catch {
    // v452: 타입 판별이나 메타데이터 getter 실패는 유효하지 않은 값으로 본다.
    return null;
  }
}

function getSaveRecordGeneration(
  save
) {
  try {
  if (
    !isPlainRecord(
      save
    )
  ) {
    return null;
  }

  const generation =
    save.saveGeneration;

  // v399: 문자열 변환을 하지 않는다. NaN, Infinity, 음수, 소수,
  // 안전하지 않은 정수와 비정상적으로 큰 값은 구형 메타데이터처럼 취급한다.
  if (
    typeof generation !==
      "number" ||
    !Number.isFinite(
      generation
    ) ||
    !Number.isSafeInteger(
      generation
    ) ||
    generation < 0 ||
    generation >
      MAX_SAVE_GENERATION
  ) {
    return null;
  }

  return generation;
  } catch {
    return null;
  }
}

function getSaveRecordCommitId(
  save
) {
  try {
  if (
    !isPlainRecord(
      save
    ) ||
    typeof save.saveCommitId !==
      "string" ||
    !/^[a-z0-9-]{16,80}$/.test(
      save.saveCommitId
    )
  ) {
    return null;
  }

  return save.saveCommitId;
  } catch {
    return null;
  }
}

function createSaveCommitId() {
  try {
    // v455: randomUUID의 존재 여부를 확인하는 속성 접근도 예외 경계에 넣는다.
    // 제한된 런타임이나 오류 Proxy에서는 아래 호환 fallback을 사용한다.
    if (
      typeof crypto !==
        "undefined" &&
      typeof crypto.randomUUID ===
        "function"
    ) {
      const secureCommitId =
        crypto
          .randomUUID()
          .toLowerCase();

      if (
        getSaveRecordCommitId({
          saveCommitId:
            secureCommitId,
        }) !== null
      ) {
        return secureCommitId;
      }
    }
  } catch {
    // v415/v455: 보안 난수 API 접근 또는 호출 실패는 fallback으로 처리한다.
  }

  const createRandomHexPart =
    () => {
      try {
        const randomValue =
          Math.random();

        if (
          !Number.isFinite(
            randomValue
          ) ||
          randomValue < 0 ||
          randomValue >= 1
        ) {
          return "00000000";
        }

        return Math.floor(
          randomValue *
            0x100000000
        )
          .toString(16)
          .padStart(
            8,
            "0"
          );
      } catch {
        return "00000000";
      }
    };

  let timestampPart = "0";

  try {
    const nowMs = Date.now();

    // v484: 비교 기준시각은 0 이상의 안전 정수 밀리초만 허용한다.
    if (
      Number.isSafeInteger(
        nowMs
      ) &&
      nowMs >= 0
    ) {
      timestampPart =
        nowMs.toString(36);
    }
  } catch {
    // v456: 시간 API 실패도 고정된 유효 조각으로 대체한다.
  }

  // 구형/제한 브라우저 fallback. 고정 길이 조각을 사용해 Math.random()이
  // 비정상 값을 반환하거나 예외를 던져도 커밋 ID 검증 형식을 만족한다.
  return `${timestampPart}-${createRandomHexPart()}-${createRandomHexPart()}`;
}

function createUniqueSaveCommitId(
  primarySave,
  backupSave
) {
  const existingCommitIds =
    new Set(
      [
        getSaveRecordCommitId(
          primarySave
        ),
        getSaveRecordCommitId(
          backupSave
        ),
      ].filter(
        (value) =>
          value !== null
      )
    );

  // v414: 정상 난수 경로에서 충돌하면 제한적으로 다시 생성한다.
  for (
    let attempt = 0;
    attempt < 8;
    attempt += 1
  ) {
    const candidate =
      createSaveCommitId();

    if (
      !existingCommitIds.has(
        candidate
      )
    ) {
      return candidate;
    }
  }

  // 난수 API가 비정상적으로 같은 값을 반복해도 슬롯 내 기존 ID와
  // 겹치지 않는 단조 증가 fallback을 사용한다.
  let fallbackCommitId;
  let fallbackTimestampPart =
    "000000";

  try {
    const nowMs = Date.now();

    if (
      Number.isSafeInteger(
        nowMs
      ) &&
      nowMs >= 0
    ) {
      fallbackTimestampPart =
        nowMs
          .toString(36)
          .padStart(
            6,
            "0"
          );
    }
  } catch {
    // v457: 시간 API 실패 시에도 커밋 ID 최소 길이를 만족하는 조각을 쓴다.
  }

  do {
    if (
      !Number.isSafeInteger(
        saveCommitFallbackCounter
      ) ||
      saveCommitFallbackCounter <
        0 ||
      saveCommitFallbackCounter >=
        Number.MAX_SAFE_INTEGER
    ) {
      saveCommitFallbackCounter =
        0;
    }

    saveCommitFallbackCounter +=
      1;

    fallbackCommitId =
      `${fallbackTimestampPart}-fallback-${saveCommitFallbackCounter.toString(36)}`;
  } while (
    existingCommitIds.has(
      fallbackCommitId
    )
  );

  return fallbackCommitId;
}

function normalizeSaveRecordMetadata(
  save,
  savedAtNowMsSnapshot =
    undefined
) {
  try {
  // v451: 객체 판별·복사·메타데이터 접근·재서명 전체를 감싼다.
  // 오류 getter와 폐기된 Proxy는 정규화 실패로 안전하게 처리한다.
  if (
    !isPlainRecord(
      save
    )
  ) {
    return null;
  }

  const normalized = {
    ...save,
  };

  if (
    getSaveRecordGeneration(
      save
    ) === null
  ) {
    delete normalized.saveGeneration;
  }

  const savedAtMs =
    savedAtNowMsSnapshot ===
      null
      ? null
      : getSaveRecordSavedAtMs(
          save,
          savedAtNowMsSnapshot
        );

  if (savedAtMs === null) {
    delete normalized.savedAt;
  }

  if (
    getSaveRecordCommitId(
      save
    ) === null
  ) {
    delete normalized.saveCommitId;
  }

  // 메타데이터 삭제 뒤에도 정규화된 레코드 자체의 무결성은 유지한다.
  return attachSaveIntegrity(
    normalized
  );
  } catch {
    return null;
  }
}

function repairInvalidStoredSaveMetadata(
  storageKey,
  storedRaw,
  normalizedSave,
  slotId,
  recordLabel,
  savedAtNowMsSnapshot =
    undefined
) {
  if (
    typeof storedRaw !==
      "string" ||
    storedRaw.length >
      MAX_SAVE_RECORD_CHARS
  ) {
    return false;
  }

  // v440: 복구 확인이 실패하면 storedRaw를 다시 기록할 수 있으므로,
  // 원문도 저장 상한 안에 있을 때만 정규화 트랜잭션을 시작한다.
  // 일반 로드 경로의 크기 검사와 별개인 방어 계층이다.

  const serializedNormalizedSave =
    serializeSaveRecord(
      normalizedSave
    );

  // v450: normalizedSave의 타입 판별도 안전 직렬화 내부에서 수행한다.
  // 폐기된 Proxy처럼 판별 자체가 실패하는 입력도 저장소 접근 전에 거부된다.

  // v439: 정규화 복구도 일반 저장과 같은 직렬화/크기 제한을 적용한다.
  // 제한을 넘은 데이터 때문에 기존 primary/backup을 덮지 않는다.
  if (
    serializedNormalizedSave ===
    null
  ) {
    console.warn(
      `세이브 슬롯 ${slotId} ${recordLabel} 데이터의 정규화 결과가 너무 크거나 직렬화할 수 없습니다.`
    );

    return false;
  }

  try {
    const storedSave =
      JSON.parse(
        storedRaw
      );

    const hasGeneration =
      isPlainRecord(
        storedSave
      ) &&
      Object.prototype
        .hasOwnProperty.call(
          storedSave,
          "saveGeneration"
        );

    const hasSavedAt =
      isPlainRecord(
        storedSave
      ) &&
      Object.prototype
        .hasOwnProperty.call(
          storedSave,
          "savedAt"
        );

    const hasCommitId =
      isPlainRecord(
        storedSave
      ) &&
      Object.prototype
        .hasOwnProperty.call(
          storedSave,
          "saveCommitId"
        );

    const hasInvalidGeneration =
      hasGeneration &&
      getSaveRecordGeneration(
        storedSave
      ) === null;

    const storedSavedAtMs =
      savedAtNowMsSnapshot ===
        null
        ? null
        : getSaveRecordSavedAtMs(
            storedSave,
            savedAtNowMsSnapshot
          );

    const hasInvalidSavedAt =
      hasSavedAt &&
      storedSavedAtMs === null;

    // v539: 읽기 때 사용한 시각으로 메타데이터 판정과 복구 검증을 끝까지 묶는다.

    const hasInvalidCommitId =
      hasCommitId &&
      getSaveRecordCommitId(
        storedSave
      ) === null;

    // v401~v403: 실제로 비정상 메타데이터가 저장된 레코드만 복구한다.
    // 해당 필드가 없는 정상 구형 세이브에는 불필요한 쓰기를 하지 않는다.
    if (
      !hasInvalidGeneration &&
      !hasInvalidSavedAt &&
      !hasInvalidCommitId
    ) {
      return true;
    }

    // v419: 읽은 뒤 다른 실행이 레코드를 바꿨으면 정규화 쓰기로 덮지 않는다.
    if (
      localStorage.getItem(
        storageKey
      ) !== storedRaw
    ) {
      console.warn(
        `세이브 슬롯 ${slotId} ${recordLabel} 데이터가 메타데이터 복구 준비 중 변경되어 정규화를 취소했습니다.`
      );

      return false;
    }

    localStorage.setItem(
      storageKey,
      serializedNormalizedSave
    );

    const repairedRaw =
      localStorage.getItem(
        storageKey
      );

    if (
      !isExpectedPersistedSave(
        repairedRaw,
        normalizedSave,
        savedAtNowMsSnapshot
      )
    ) {
      // 다른 실행의 정상 레코드는 보존한다. 불완전한 쓰기만 원문으로 되돌린다.
      if (
        parseSaveRecord(
          repairedRaw,
          savedAtNowMsSnapshot
        ) === null
      ) {
        // v420: 방금 확인한 실패 값이 그대로일 때만 원문을 복원한다.
        // 그 사이 다른 실행이 쓴 값은 롤백으로 덮지 않는다.
        if (
          localStorage.getItem(
            storageKey
          ) === repairedRaw
        ) {
          localStorage.setItem(
            storageKey,
            storedRaw
          );

          if (
            localStorage.getItem(
              storageKey
            ) !== storedRaw
          ) {
            console.warn(
              `세이브 슬롯 ${slotId} ${recordLabel} 데이터의 메타데이터 원문 복원을 확인하지 못했습니다.`
            );
          }
        }
      }

      console.warn(
        `세이브 슬롯 ${slotId} ${recordLabel} 데이터의 메타데이터 정규화 결과를 확인하지 못했습니다.`
      );

      return false;
    }

    console.warn(
      `세이브 슬롯 ${slotId} ${recordLabel} 데이터의 비정상 저장 메타데이터를 정규화했습니다.`
    );

    return true;
  } catch (repairError) {
    // 정규화 쓰기가 실패해도 이미 검증된 인메모리 세이브 로드는 유지한다.
    console.warn(
      `세이브 슬롯 ${slotId} ${recordLabel} 데이터의 메타데이터를 복구하지 못했습니다.`,
      repairError
    );

    return false;
  }
}

function getNextSaveGeneration(
  primarySave,
  backupSave
) {
  try {
  // v454: 두 레코드 판독과 다음 세대 산출 전체를 감싼다.
  // 예상 밖 오류가 발생하면 신규 슬롯과 같은 안전한 첫 세대부터 시작한다.
  const primaryGeneration =
    getSaveRecordGeneration(
      primarySave
    );

  const backupGeneration =
    getSaveRecordGeneration(
      backupSave
    );

  const currentGeneration =
    Math.max(
      primaryGeneration ?? 0,
      backupGeneration ?? 0
    );

  // 상한에서는 세대 번호를 고정한다. 같은 세대끼리는 savedAt 비교가
  // 계속 적용되므로 최신 저장 판정과 backup self-heal이 유지된다.
  return currentGeneration >=
    MAX_SAVE_GENERATION
    ? MAX_SAVE_GENERATION
    : currentGeneration + 1;
  } catch {
    return 1;
  }
}

function createBackupForNextGeneration(
  previousSave,
  nextGeneration
) {
  try {
  // v453: 이전 세이브 판별·메타데이터 접근·복사·재서명 전체를 감싼다.
  // 특수 객체 오류는 백업 생성 실패로 안전하게 처리한다.
  if (
    !isPlainRecord(
      previousSave
    )
  ) {
    return null;
  }

  const previousGeneration =
    getSaveRecordGeneration(
      previousSave
    );

  // v404: 상한에 도달한 뒤에도 새 primary와 직전 backup의 세대가
  // 같아지지 않도록 backup만 한 단계 낮춰 다시 서명한다.
  if (
    nextGeneration ===
      MAX_SAVE_GENERATION &&
    previousGeneration ===
      MAX_SAVE_GENERATION
  ) {
    return attachSaveIntegrity({
      ...previousSave,

      saveGeneration:
        MAX_SAVE_GENERATION - 1,
    });
  }

  return previousSave;
  } catch {
    return null;
  }
}

function isExpectedPersistedSave(
  raw,
  expectedSave,
  savedAtNowMsSnapshot =
    undefined
) {
  try {
  // v449: 파싱부터 예상 객체 판별·직렬화·비교까지 전체를 감싼다.
  // 특수 객체의 타입 판별이 실패해도 저장 확인은 안전하게 false가 된다.
  const persistedSave =
    parseSaveRecord(
      raw,
      savedAtNowMsSnapshot
    );

  if (
    persistedSave === null ||
    !isPlainRecord(
      expectedSave
    )
  ) {
    return false;
  }

  // v441: 확인 단계에서도 공통 직렬화/크기 제한을 사용한다.
  // 순환 참조나 과대 예상 객체는 예외를 전파하지 않고 검증 실패로 처리한다.
  const serializedPersistedSave =
    serializeSaveRecord(
      persistedSave
    );

  const serializedExpectedSave =
    serializeSaveRecord(
      expectedSave
    );

  return (
    serializedPersistedSave !==
      null &&
    serializedExpectedSave !==
      null &&
    serializedPersistedSave ===
      serializedExpectedSave
  );
  } catch {
    return false;
  }
}

function isSaveSlotSnapshotUnchanged(
  primaryKey,
  primaryRaw,
  backupKey,
  backupRaw
) {
  try {
    return (
      localStorage.getItem(
        primaryKey
      ) === primaryRaw &&
      localStorage.getItem(
        backupKey
      ) === backupRaw
    );
  } catch {
    // v464: 저장소 확인 실패는 안전하게 스냅샷 변경으로 취급한다.
    return false;
  }
}

function shouldRollbackUnexpectedPrimary(
  persistedRaw,
  expectedSave,
  savedAtNowMsSnapshot =
    undefined
) {
  try {
  // v461: 파싱·메타데이터 비교·시간 판정 전체를 감싼다.
  // 판정 자체가 실패하면 현재 저장소 값을 보존하도록 롤백하지 않는다.
  let comparisonNowMs =
    savedAtNowMsSnapshot;

  if (
    comparisonNowMs ===
      undefined
  ) {
    comparisonNowMs =
      Date.now();
  }

  if (comparisonNowMs === null) {
    return false;
  }

  const persistedSave =
    parseSaveRecord(
      persistedRaw,
      comparisonNowMs
    );

  // v542: 예상 밖 primary의 보존·롤백 판정도 저장 시작 시각에 고정한다.

  if (!persistedSave) {
    return true;
  }

  const persistedGeneration =
    getSaveRecordGeneration(
      persistedSave
    );

  const expectedGeneration =
    getSaveRecordGeneration(
      expectedSave
    );

  const persistedCommitId =
    getSaveRecordCommitId(
      persistedSave
    );

  const expectedCommitId =
    getSaveRecordCommitId(
      expectedSave
    );

  // v413: 서로 다른 정상 커밋 ID가 있으면 다른 실행이 완료한 저장이다.
  // 세대가 같고 시계가 뒤로 갔더라도 현재 저장소의 커밋을 보존한다.
  if (
    persistedCommitId !== null &&
    expectedCommitId !== null &&
    persistedCommitId !==
      expectedCommitId
  ) {
    return false;
  }

  if (
    persistedGeneration ===
      null ||
    expectedGeneration ===
      null
  ) {
    return true;
  }

  if (
    persistedGeneration !==
      expectedGeneration
  ) {
    return (
      persistedGeneration <
      expectedGeneration
    );
  }

  const persistedSavedAtMs =
    getSaveRecordSavedAtMs(
      persistedSave,
      comparisonNowMs
    );

  const expectedSavedAtMs =
    getSaveRecordSavedAtMs(
      expectedSave,
      comparisonNowMs
    );

  // v412: 세대가 같으면 정상 savedAt을 최종 tie-break로 사용한다.
  // 시각이 없거나 더 오래된 예상 밖 레코드는 직전 정상본으로 복구한다.
  if (
    persistedSavedAtMs ===
      null ||
    expectedSavedAtMs ===
      null
  ) {
    return true;
  }

  return (
    persistedSavedAtMs <
    expectedSavedAtMs
  );
  } catch {
    return false;
  }
}

function rollbackFailedPrimaryWrite(
  primaryKey,
  safeBackup,
  slotId,
  savedAtNowMsSnapshot =
    undefined
) {
  try {
    // v543: primary 롤백본 확인도 원래 저장 트랜잭션의 시각을 재사용한다.
    let rollbackRaw;

    if (safeBackup) {
      const serializedSafeBackup =
        serializeSaveRecord(
          safeBackup
        );

      // v458: primary 롤백도 공통 직렬화/크기 제한을 통과한
      // 백업만 기록한다. 실패 시 현재 저장소 값을 건드리지 않는다.
      if (
        serializedSafeBackup ===
        null
      ) {
        return false;
      }

      localStorage.setItem(
        primaryKey,
        serializedSafeBackup
      );

      rollbackRaw =
        localStorage.getItem(
          primaryKey
        );

      if (
        isExpectedPersistedSave(
          rollbackRaw,
          safeBackup,
          savedAtNowMsSnapshot
        )
      ) {
        return true;
      }
    } else {
      rollbackRaw =
        localStorage.getItem(
          primaryKey
        );
    }

    // v421: 롤백 도중 다른 실행이 정상 primary를 기록했다면 보존한다.
    if (
      parseSaveRecord(
        rollbackRaw,
        savedAtNowMsSnapshot
      ) !== null
    ) {
      console.warn(
        `세이브 슬롯 ${slotId} 롤백 중 다른 정상 기본 데이터가 확인되어 유지합니다.`
      );

      return false;
    }

    // 제거 직전에도 같은 실패 값인지 확인해 소유권 없는 삭제를 막는다.
    if (
      localStorage.getItem(
        primaryKey
      ) !== rollbackRaw
    ) {
      return false;
    }

    // 검증되지 않은 primary만 제거해 다음 readSave가 정상 backup을 사용한다.
    localStorage.removeItem(
      primaryKey
    );

    return (
      localStorage.getItem(
        primaryKey
      ) === null
    );
  } catch (rollbackError) {
    console.warn(
      `세이브 슬롯 ${slotId} 쓰기 검증 실패 후 기본 데이터를 격리하지 못했습니다.`,
      rollbackError
    );

    return false;
  }
}

function rollbackFailedBackupRotation(
  backupKey,
  previousBackup,
  slotId,
  savedAtNowMsSnapshot =
    undefined
) {
  try {
    // v544: backup 롤백본 확인도 원래 저장 트랜잭션의 시각을 재사용한다.
    let rollbackRaw;

    if (previousBackup) {
      const serializedPreviousBackup =
        serializeSaveRecord(
          previousBackup
        );

      // v459: backup 회전 롤백도 공통 직렬화/크기 제한을 통과한
      // 이전 백업만 기록하며, 실패 시 현재 저장소를 건드리지 않는다.
      if (
        serializedPreviousBackup ===
        null
      ) {
        return false;
      }

      localStorage.setItem(
        backupKey,
        serializedPreviousBackup
      );

      rollbackRaw =
        localStorage.getItem(
          backupKey
        );

      if (
        isExpectedPersistedSave(
          rollbackRaw,
          previousBackup,
          savedAtNowMsSnapshot
        )
      ) {
        return true;
      }
    } else {
      rollbackRaw =
        localStorage.getItem(
          backupKey
        );
    }

    // v422: rollback 도중 다른 실행이 만든 정상 backup은 보존한다.
    if (
      parseSaveRecord(
        rollbackRaw,
        savedAtNowMsSnapshot
      ) !== null
    ) {
      console.warn(
        `세이브 슬롯 ${slotId} 백업 롤백 중 다른 정상 데이터가 확인되어 유지합니다.`
      );

      return false;
    }

    // 격리 직전에도 같은 실패 값인지 확인해 다른 실행의 backup 삭제를 막는다.
    if (
      localStorage.getItem(
        backupKey
      ) !== rollbackRaw
    ) {
      return false;
    }

    // 이전 backup 복원도 검증되지 않으면 변경되지 않은 손상 backup만 제거한다.
    // primary는 아직 덮지 않았으므로 현재 정상 진행 데이터는 유지된다.
    localStorage.removeItem(
      backupKey
    );

    return (
      localStorage.getItem(
        backupKey
      ) === null
    );
  } catch (rollbackError) {
    console.warn(
      `세이브 슬롯 ${slotId} 백업 회전 실패 후 백업 데이터를 격리하지 못했습니다.`,
      rollbackError
    );

    return false;
  }
}

function shouldPreferBackupSave(
  primarySave,
  backupSave,
  savedAtNowMsSnapshot =
    undefined
) {
  try {
  // v462: 세대·시간 비교 전체를 감싸 판정 오류가 로드 실패로 번지지 않게 한다.
  // 오류 시 기존 호환 원칙대로 primary를 우선한다.
  if (!backupSave) {
    return false;
  }

  if (!primarySave) {
    return true;
  }

  const primaryGeneration =
    getSaveRecordGeneration(
      primarySave
    );

  const backupGeneration =
    getSaveRecordGeneration(
      backupSave
    );

  // v398 유지 + v399 정규화: 양쪽 모두 정상 세대 번호가 있으면
  // 시스템 시간과 무관하게 세대를 우선한다.
  if (
    primaryGeneration !==
      null &&
    backupGeneration !==
      null &&
    primaryGeneration !==
      backupGeneration
  ) {
    return (
      backupGeneration >
      primaryGeneration
    );
  }

  // 한쪽만 정상 세대 번호를 가지면 새 형식인 쪽을 최신으로 본다.
  // 비정상 값은 null로 정규화되어 최신 판정을 왜곡할 수 없다.
  if (
    primaryGeneration !==
      null &&
    backupGeneration ===
      null
  ) {
    return false;
  }

  if (
    primaryGeneration ===
      null &&
    backupGeneration !==
      null
  ) {
    return true;
  }

  // 양쪽 날짜를 반드시 같은 현재 시각 기준으로 검증한다.
  let comparisonNowMs =
    savedAtNowMsSnapshot;

  if (
    comparisonNowMs ===
      undefined
  ) {
    comparisonNowMs =
      Date.now();
  }

  if (comparisonNowMs === null) {
    return false;
  }

  const primarySavedAtMs =
    getSaveRecordSavedAtMs(
      primarySave,
      comparisonNowMs
    );

  const backupSavedAtMs =
    getSaveRecordSavedAtMs(
      backupSave,
      comparisonNowMs
    );

  // 구형 세이브, 양쪽의 동일 세대, 양쪽의 비정상 세대 번호는
  // 기존 savedAt 비교로 fallback한다. savedAt도 비교할 수 없으면
  // 기존 호환성을 위해 정상 primary를 우선한다.
  if (
    primarySavedAtMs ===
      null ||
    backupSavedAtMs ===
      null
  ) {
    return false;
  }

  return (
    backupSavedAtMs >
    primarySavedAtMs
  );
  } catch {
    return false;
  }
}

function selfHealPrimaryFromBackup(
  primaryKey,
  expectedPrimaryRaw,
  backupSave,
  slotId,
  savedAtNowMsSnapshot =
    undefined
) {
  // v538: readSave가 사용한 savedAt 기준 시각을 복구 직후 재검증에도 재사용한다.
  const serializedBackup =
    serializeSaveRecord(
      backupSave
    );

  // v463: backupSave 타입 판별도 안전 직렬화 내부에서 수행한다.
  // 폐기된 Proxy 등은 저장소 접근 전에 self-heal 실패로 처리된다.

  // v438: 검증된 backup이라도 정규화 후 크기 상한을 넘으면
  // primary 복구 쓰기를 시작하지 않고 인메모리 로드만 유지한다.
  if (serializedBackup === null) {
    console.warn(
      `세이브 슬롯 ${slotId} 백업 데이터가 너무 커서 기본 슬롯으로 복구하지 않았습니다.`
    );

    return false;
  }

  try {
    // v418: readSave가 확인한 primary 상태가 그대로일 때만 복구한다.
    // 그 사이 다른 실행이 쓴 데이터는 self-heal로 덮지 않는다.
    if (
      localStorage.getItem(
        primaryKey
      ) !== expectedPrimaryRaw
    ) {
      console.warn(
        `세이브 슬롯 ${slotId} 기본 데이터가 복구 준비 중 변경되어 self-heal을 취소했습니다.`
      );

      return false;
    }

    localStorage.setItem(
      primaryKey,
      serializedBackup
    );

    const repairedRaw =
      localStorage.getItem(
        primaryKey
      );

    if (
      isExpectedPersistedSave(
        repairedRaw,
        backupSave,
        savedAtNowMsSnapshot
      )
    ) {
      return true;
    }

    // v416: 복구 직후 다른 실행의 정상 primary가 확인되면 보존한다.
    // 손상되거나 불완전한 복구 결과만 제거해 backup fallback을 유지한다.
    if (
      parseSaveRecord(
        repairedRaw,
        savedAtNowMsSnapshot
      ) !== null
    ) {
      console.warn(
        `세이브 슬롯 ${slotId} 복구 중 다른 정상 기본 데이터가 확인되어 유지합니다.`
      );

      return false;
    }

    // v423: 손상된 복구본을 확인한 뒤 다른 실행이 값을 바꿨다면
    // 소유권 없는 제거를 하지 않는다.
    if (
      localStorage.getItem(
        primaryKey
      ) !== repairedRaw
    ) {
      console.warn(
        `세이브 슬롯 ${slotId} 기본 복구 데이터가 격리 직전 변경되어 제거를 취소했습니다.`
      );

      return false;
    }

    localStorage.removeItem(
      primaryKey
    );

    if (
      localStorage.getItem(
        primaryKey
      ) !== null
    ) {
      console.warn(
        `세이브 슬롯 ${slotId} 검증되지 않은 기본 복구 데이터를 격리하지 못했습니다.`
      );
    }

    return false;
  } catch (repairError) {
    console.warn(
      `세이브 슬롯 ${slotId} 백업 데이터로 기본 슬롯을 복구하지 못했습니다.`,
      repairError
    );

    return false;
  }
}

function readLegacySave(
  savedAtNowMsSnapshot =
    undefined
) {
  try {
    const raw =
      localStorage.getItem(
        SAVE_KEY
      );

    if (!raw) {
      return null;
    }

    // v417: 구형 키도 현재 슬롯과 같은 버전·무결성·메타데이터
    // 검증 경로를 사용한다. integrityHash가 없는 옛 형식은 계속 허용한다.
    return parseSaveRecord(
      raw,
      savedAtNowMsSnapshot
    );
  } catch (error) {
    console.error(
      "기존 세이브 불러오기 실패:",
      error
    );

    return null;
  }
}

function readSave(
  slotId = 1,
  savedAtNowMsSnapshot =
    undefined
) {
  if (
    savedAtNowMsSnapshot ===
      undefined
  ) {
    savedAtNowMsSnapshot =
      null;

    try {
      const nowMs = Date.now();

      if (
        Number.isSafeInteger(
          nowMs
        ) &&
        nowMs >= 0
      ) {
        savedAtNowMsSnapshot =
          nowMs;
      }
    } catch {
      // 시간 API 실패 시 이번 읽기 트랜잭션 전체에서 savedAt을 사용하지 않는다.
    }
  }

  // v540: 직접 불러오기도 primary·backup·복구 검증 전체에 한 시각만 사용한다.

  const normalizedSlotId =
    getStrictSaveSlotId(
      slotId
    );

  // v430: 잘못된 읽기 대상이 슬롯 1로 fallback되는 것을 막는다.
  if (normalizedSlotId === null) {
    console.error(
      "유효하지 않은 저장 슬롯은 불러올 수 없습니다."
    );

    return null;
  }

  try {
    const primaryKey =
      getSaveSlotKey(
        normalizedSlotId
      );

    const backupKey =
      getSaveSlotBackupKey(
        normalizedSlotId
      );

    const primaryRaw =
      localStorage.getItem(
        primaryKey
      );

    const backupRaw =
      localStorage.getItem(
        backupKey
      );

    const primarySave =
      primaryRaw
        ? parseSaveRecord(
            primaryRaw,
            savedAtNowMsSnapshot
          )
        : null;

    const backupSave =
      backupRaw
        ? parseSaveRecord(
            backupRaw,
            savedAtNowMsSnapshot
          )
        : null;

    // v402: primary가 정상이라 backup을 선택하지 않더라도, 검증을 통과한
    // backup의 비정상 세대 필드는 미리 정규화해 다음 복구에 남기지 않는다.
    if (backupSave) {
      repairInvalidStoredSaveMetadata(
        backupKey,
        backupRaw,
        backupSave,
        normalizedSlotId,
        "백업",
        savedAtNowMsSnapshot
      );
    }

    if (
      primaryRaw &&
      !primarySave
    ) {
      console.warn(
        `세이브 슬롯 ${normalizedSlotId} 기본 데이터가 손상되었거나 현재 버전과 호환되지 않아 백업을 확인합니다.`
      );
    }

    const preferBackup =
      shouldPreferBackupSave(
        primarySave,
        backupSave,
        savedAtNowMsSnapshot
      );

    if (preferBackup) {
      // v397: primary와 backup이 둘 다 정상이어도 backup의 savedAt이
      // 더 최신이면 더 최신 세대를 선택하고 primary를 자동 복구한다.
      // 복구 쓰기 실패는 검증된 backup을 읽는 것까지 막지 않는다.
      if (
        backupRaw &&
        backupSave
      ) {
        selfHealPrimaryFromBackup(
          primaryKey,
          primaryRaw,
          backupSave,
          normalizedSlotId,
          savedAtNowMsSnapshot
        );

        if (primarySave) {
          console.warn(
            `세이브 슬롯 ${normalizedSlotId} 백업이 기본 데이터보다 최신이라 백업 세대를 사용합니다.`
          );
        }

        return backupSave;
      }
    }

    if (primarySave) {
      repairInvalidStoredSaveMetadata(
        primaryKey,
        primaryRaw,
        primarySave,
        normalizedSlotId,
        "기본",
        savedAtNowMsSnapshot
      );

      return primarySave;
    }

    if (backupSave) {
      // v396 유지: primary가 없거나 손상됐지만 backup이 정상이라면
      // backup을 반환하는 데서 끝내지 않고 primary도 즉시 복구한다.
      selfHealPrimaryFromBackup(
        primaryKey,
        primaryRaw,
        backupSave,
        normalizedSlotId,
        savedAtNowMsSnapshot
      );

      return backupSave;
    }

    if (
      normalizedSlotId === 1
    ) {
      const legacySave =
        readLegacySave(
          savedAtNowMsSnapshot
        );

      if (legacySave) {
        // 구형 키는 삭제하지 않고 검증된 정규화 복사본만 슬롯 1에 옮긴다.
        // 마이그레이션 쓰기 실패 여부와 관계없이 정상 구형 데이터는 로드한다.
        selfHealPrimaryFromBackup(
          primaryKey,
          primaryRaw,
          legacySave,
          normalizedSlotId,
          savedAtNowMsSnapshot
        );
      }

      return legacySave;
    }

    return null;
  } catch (error) {
    console.error(
      "세이브 불러오기 실패:",
      error
    );

    return null;
  }
}

function writeSave(
  data,
  slotId = 1
) {
  if (!isPlainRecord(data)) {
    return false;
  }

  // v437: backup 회전이나 저장소 조회 전에 원본 payload 크기부터 확인한다.
  if (
    serializeSaveRecord(
      data
    ) === null
  ) {
    console.error(
      "저장 데이터가 너무 크거나 직렬화할 수 없습니다."
    );

    return false;
  }

  const normalizedSlotId =
    getStrictSaveSlotId(
      slotId
    );

  // v429: 잘못된 저장 대상이 normalize fallback으로 슬롯 1을 덮지 않게 한다.
  if (normalizedSlotId === null) {
    console.error(
      "유효하지 않은 저장 슬롯에는 저장할 수 없습니다."
    );

    return false;
  }

  const primaryKey =
    getSaveSlotKey(
      normalizedSlotId
    );

  const backupKey =
    getSaveSlotBackupKey(
      normalizedSlotId
    );

  let savedAtNowMsSnapshot =
    null;

  try {
    const nowMs = Date.now();

    if (
      Number.isSafeInteger(
        nowMs
      ) &&
      nowMs >= 0
    ) {
      savedAtNowMsSnapshot =
        nowMs;
    }
  } catch {
    // 시간 API 실패 시 이번 저장 검증 전체에서 savedAt을 사용하지 않는다.
  }

  // v541: 기존 레코드 해석과 새 primary/backup 쓰기 검증에 한 시각만 사용한다.

  try {
    const previousRaw =
      localStorage.getItem(
        primaryKey
      );

    const backupRaw =
      localStorage.getItem(
        backupKey
      );

    const previousSave =
      previousRaw
        ? parseSaveRecord(
            previousRaw,
            savedAtNowMsSnapshot
          )
        : null;

    const backupSave =
      backupRaw
        ? parseSaveRecord(
            backupRaw,
            savedAtNowMsSnapshot
          )
        : null;

    // v398/v399: 각 슬롯의 검증된 primary/backup 세대만 기준으로
    // 다음 번호를 계산한다. 손상되거나 비정상적인 값은 무시한다.
    const nextSaveGeneration =
      getNextSaveGeneration(
        previousSave,
        backupSave
      );

    const safeData =
      attachSaveIntegrity({
        ...data,

        saveGeneration:
          nextSaveGeneration,

        saveCommitId:
          createUniqueSaveCommitId(
            previousSave,
            backupSave
          ),
      });

    if (!safeData) {
      return false;
    }

    const safeDataRaw =
      serializeSaveRecord(
        safeData
      );

    if (safeDataRaw === null) {
      console.error(
        "메타데이터를 포함한 저장 데이터가 허용 크기를 초과했습니다."
      );

      return false;
    }

    // v409: 읽기 이후 다른 탭/실행이 슬롯을 갱신했다면 오래된 스냅샷으로
    // backup과 primary를 덮지 않고 실패 처리해 최신 요청에서 재시도한다.
    if (
      !isSaveSlotSnapshotUnchanged(
        primaryKey,
        previousRaw,
        backupKey,
        backupRaw
      )
    ) {
      console.warn(
        `세이브 슬롯 ${normalizedSlotId} 데이터가 저장 준비 중 변경되어 현재 쓰기를 취소했습니다.`
      );

      return false;
    }

    let safeBackup = null;

    if (
      previousRaw &&
      previousSave
    ) {
      safeBackup =
        createBackupForNextGeneration(
          previousSave,
          nextSaveGeneration
        );

      if (!safeBackup) {
        return false;
      }

      const safeBackupRaw =
        serializeSaveRecord(
          safeBackup
        );

      if (safeBackupRaw === null) {
        console.error(
          `세이브 슬롯 ${normalizedSlotId} 백업 데이터가 허용 크기를 초과했습니다.`
        );

        return false;
      }

      localStorage.setItem(
        backupKey,
        safeBackupRaw
      );

      // v406: primary를 덮기 전에 backup 회전 결과부터 정확히 검증한다.
      // backup 쓰기가 불완전하면 기존 primary를 그대로 둔 채 실패한다.
      if (
        !isExpectedPersistedSave(
          localStorage.getItem(
            backupKey
          ),
          safeBackup,
          savedAtNowMsSnapshot
        )
      ) {
        const backupRollbackSucceeded =
          rollbackFailedBackupRotation(
            backupKey,
            backupSave,
            normalizedSlotId,
            savedAtNowMsSnapshot
          );

        if (!backupRollbackSucceeded) {
          console.warn(
            `세이브 슬롯 ${normalizedSlotId} 백업 회전 실패 후 백업 데이터의 안전 상태를 확인하지 못했습니다.`
          );
        }

        console.error(
          `세이브 슬롯 ${normalizedSlotId} 백업 회전 후 검증에 실패했습니다.`
        );

        return false;
      }

      // backup 회전 중 다른 실행이 primary를 갱신했다면 그 최신 primary를
      // 건드리지 않는다. 우리가 기록한 backup일 때만 이전 backup을 복원한다.
      if (
        localStorage.getItem(
          primaryKey
        ) !== previousRaw
      ) {
        const currentBackupRaw =
          localStorage.getItem(
            backupKey
          );

        if (
          currentBackupRaw ===
            safeBackupRaw
        ) {
          // v460: 회전 전에 검증·저장한 동일 문자열 스냅샷으로 소유권을 확인한다.
          rollbackFailedBackupRotation(
            backupKey,
            backupSave,
            normalizedSlotId,
            savedAtNowMsSnapshot
          );
        }

        console.warn(
          `세이브 슬롯 ${normalizedSlotId} 기본 데이터가 백업 회전 중 변경되어 현재 쓰기를 취소했습니다.`
        );

        return false;
      }
    }

    localStorage.setItem(
      primaryKey,
      safeDataRaw
    );

    // v405: 쓰기 직후 실제 저장된 문자열을 다시 파싱해 무결성과
    // 기대 세대를 확인한다. 실패하면 직전 정상 primary로 롤백한다.
    const persistedRaw =
      localStorage.getItem(
        primaryKey
      );

    if (
      !isExpectedPersistedSave(
        persistedRaw,
        safeData,
        savedAtNowMsSnapshot
      )
    ) {
      if (
        shouldRollbackUnexpectedPrimary(
          persistedRaw,
          safeData,
          savedAtNowMsSnapshot
        )
      ) {
        const rollbackSucceeded =
          rollbackFailedPrimaryWrite(
            primaryKey,
            safeBackup,
            normalizedSlotId,
            savedAtNowMsSnapshot
          );

        if (!rollbackSucceeded) {
          console.warn(
            `세이브 슬롯 ${normalizedSlotId} 쓰기 검증 실패 후 기본 데이터의 안전 상태를 확인하지 못했습니다.`
          );
        }
      } else {
        console.warn(
          `세이브 슬롯 ${normalizedSlotId}에 다른 정상 저장이 확인되어 롤백하지 않았습니다.`
        );
      }

      console.error(
        `세이브 슬롯 ${normalizedSlotId} 쓰기 후 검증에 실패했습니다.`
      );

      return false;
    }

    return true;
  } catch (error) {
    console.error(
      "세이브 저장 실패:",
      error
    );

    return false;
  }
}

function rollbackPartialSaveDeletion(
  entries,
  slotId,
  savedAtNowMsSnapshot =
    undefined
) {
  let rollbackEntries;
  let allowedRollbackKeys;

  try {
    // v468: 롤백 컬렉션 자체가 정상 배열인지 반복 전에 확인한다.
    if (!Array.isArray(entries)) {
      return false;
    }

    const entryCount =
      entries.length;

    // v475: 길이는 한 번만 읽고 안전한 슬롯 항목 범위로 고정한다.
    if (
      !Number.isSafeInteger(
        entryCount
      ) ||
      entryCount < 0 ||
      entryCount > 3
    ) {
      return false;
    }

    const normalizedSlotId =
      getStrictSaveSlotId(
        slotId
      );

    if (normalizedSlotId === null) {
      return false;
    }

    allowedRollbackKeys =
      new Set([
        getSaveSlotKey(
          normalizedSlotId
        ),
        getSaveSlotBackupKey(
          normalizedSlotId
        ),
      ]);

    if (normalizedSlotId === 1) {
      allowedRollbackKeys.add(
        SAVE_KEY
      );
    }

    // v469: 사용자 정의 iterator를 실행하지 않고, 슬롯당 최대 세 항목을
    // 인덱스로 복사해 반복 중 컬렉션 변경과 iterator 예외를 차단한다.
    rollbackEntries = [];

    for (
      let index = 0;
      index < entryCount;
      index += 1
    ) {
      rollbackEntries.push(
        entries[index]
      );
    }
  } catch {
    // 폐기된 Proxy 등 Array 판별이 실패하는 입력도 안전하게 거부한다.
    return false;
  }

  let rollbackVerified = true;
  const processedKeys =
    new Set();

  for (const entry of rollbackEntries) {
    let entryLabel =
      "알 수 없는";

    try {
      const candidateLabel =
        entry?.label;

      // v476: 과대 label이 경고 메시지를 불필요하게 키우지 않게 제한한다.
      if (
        typeof candidateLabel ===
          "string" &&
        candidateLabel.length > 0 &&
        candidateLabel.length <= 40
      ) {
        entryLabel =
          candidateLabel;
      }
    } catch {
      // v474: 로그용 label 접근 실패는 실제 key/raw 롤백을 막지 않는다.
    }

    try {
      const rollbackKey =
        entry?.key;

      const rollbackRaw =
        entry?.raw;

      // v467: 잘못된 항목 descriptor가 임의 저장소 key로 변환되지 않게 한다.
      if (
        typeof rollbackKey !==
          "string" ||
        rollbackKey.length ===
          0 ||
        !allowedRollbackKeys.has(
          rollbackKey
        )
      ) {
        // v471: 요청 슬롯에 속하지 않는 저장소 key는 절대 복원하지 않는다.
        rollbackVerified = false;
        continue;
      }

      // v470: 동일 저장소 key는 한 롤백 트랜잭션에서 한 번만 처리한다.
      if (
        processedKeys.has(
          rollbackKey
        )
      ) {
        rollbackVerified = false;
        continue;
      }

      processedKeys.add(
        rollbackKey
      );

      // v466: 삭제 전부터 없었던 키는 복원할 데이터가 없는 정상 상태다.
      if (rollbackRaw === null) {
        continue;
      }

      // v465: 삭제 롤백은 크기 상한과 전체 세이브 검증을 통과한
      // 원문만 복원한다. 손상·과대 데이터는 저장소에 다시 넣지 않는다.
      if (
        typeof rollbackRaw !==
          "string" ||
        rollbackRaw.length ===
          0 ||
        rollbackRaw.length >
          MAX_SAVE_RECORD_CHARS
      ) {
        rollbackVerified = false;
        continue;
      }

      const rollbackSave =
        parseSaveRecord(
          rollbackRaw,
          savedAtNowMsSnapshot
        );

      const serializedRollbackSave =
        serializeSaveRecord(
          rollbackSave
        );

      // v473: 검증 과정에서 정규화된 레코드를 다시 직렬화해 복원한다.
      // 비정상 메타데이터 원문이 삭제 롤백으로 되살아나지 않게 한다.
      if (
        serializedRollbackSave ===
        null
      ) {
        rollbackVerified = false;
        continue;
      }

      const currentRaw =
        localStorage.getItem(
          rollbackKey
        );

      // v425: 다른 실행이 이미 값을 만들었다면 덮지 않는다.
      if (currentRaw !== null) {
        // v472: 다른 실행의 값도 정상 세이브일 때만 보존 성공으로 인정한다.
        // 손상 값은 소유권 없이 덮지 않되 롤백 실패로 정확히 보고한다.
        const currentSaveIsValid =
          parseSaveRecord(
            currentRaw,
            savedAtNowMsSnapshot
          ) !== null;

        const currentSnapshotUnchanged =
          localStorage.getItem(
            rollbackKey
          ) === currentRaw;

        if (
          !currentSaveIsValid ||
          !currentSnapshotUnchanged
        ) {
          rollbackVerified = false;
        }

        // v547: 충돌 세이브 검증 뒤에도 같은 문자열인지 확인해 경쟁 변경을 놓치지 않는다.

        continue;
      }

      localStorage.setItem(
        rollbackKey,
        serializedRollbackSave
      );

      const restoredRaw =
        localStorage.getItem(
          rollbackKey
        );

      const restoredSaveIsValid =
        isExpectedPersistedSave(
          restoredRaw,
          rollbackSave,
          savedAtNowMsSnapshot
        );

      const restoredSnapshotUnchanged =
        localStorage.getItem(
          rollbackKey
        ) === restoredRaw;

      if (
        !restoredSaveIsValid ||
        !restoredSnapshotUnchanged
      ) {
        rollbackVerified = false;
      }

      // v546: 복원 직후 문자열 존재뿐 아니라 무결성·메타데이터까지 재검증한다.
      // v548: 검증 직후에도 같은 복원 문자열인지 확인해 경쟁 변경을 성공으로 숨기지 않는다.
    } catch (rollbackError) {
      rollbackVerified = false;

      console.warn(
        `세이브 슬롯 ${slotId} 부분 삭제 실패 후 ${entryLabel} 데이터를 복원하지 못했습니다.`,
        rollbackError
      );
    }
  }

  return rollbackVerified;
}

function getStrictSaveSlotId(
  slotId
) {
  return (
    typeof slotId ===
      "number" &&
    Number.isInteger(
      slotId
    ) &&
    slotId >= 1 &&
    slotId <= SAVE_SLOT_COUNT
  )
    ? slotId
    : null;
}

function deleteSave(
  slotId = 1
) {
  const normalizedSlotId =
    getStrictSaveSlotId(
      slotId
    );

  // v428: 잘못된 삭제 대상이 normalize fallback으로 슬롯 1이 되는 것을 막는다.
  if (normalizedSlotId === null) {
    console.error(
      "유효하지 않은 저장 슬롯은 삭제할 수 없습니다."
    );

    return false;
  }

  const primaryKey =
    getSaveSlotKey(
      normalizedSlotId
    );

  const backupKey =
    getSaveSlotBackupKey(
      normalizedSlotId
    );

  let deletionEntries = [];

  let savedAtNowMsSnapshot =
    null;

  try {
    const nowMs = Date.now();

    if (
      Number.isSafeInteger(
        nowMs
      ) &&
      nowMs >= 0
    ) {
      savedAtNowMsSnapshot =
        nowMs;
    }
  } catch {
    // 시간 API 실패 시 삭제 롤백 전체에서 savedAt을 사용하지 않는다.
  }

  // v545: 삭제 전 스냅샷 복원과 충돌 데이터 검증에 한 시각만 사용한다.

  try {
    deletionEntries = [
      {
        key: primaryKey,
        raw:
          localStorage.getItem(
            primaryKey
          ),
        label: "기본",
      },
      {
        key: backupKey,
        raw:
          localStorage.getItem(
            backupKey
          ),
        label: "백업",
      },
    ];

    if (
      normalizedSlotId === 1
    ) {
      deletionEntries.push({
        key: SAVE_KEY,
        raw:
          localStorage.getItem(
            SAVE_KEY
          ),
        label: "구형",
      });
    }

    for (const entry of deletionEntries) {
      // v426: 각 키를 제거하기 직전에 삭제 전 스냅샷과 같은지 확인한다.
      // 다른 실행이 갱신한 값은 삭제하지 않고 앞선 부분 삭제만 롤백한다.
      if (
        localStorage.getItem(
          entry.key
        ) !== entry.raw
      ) {
        rollbackPartialSaveDeletion(
          deletionEntries,
          normalizedSlotId,
          savedAtNowMsSnapshot
        );

        console.warn(
          `세이브 슬롯 ${normalizedSlotId} ${entry.label} 데이터가 삭제 준비 중 변경되어 삭제를 취소했습니다.`
        );

        return false;
      }

      if (entry.raw !== null) {
        localStorage.removeItem(
          entry.key
        );
      }
    }

    // v424: 삭제 API 호출 뒤 실제 키 부재를 확인한다. 삭제 중 다른 실행이
    // 새 저장을 만든 경우에도 성공으로 오인하거나 다시 삭제하지 않는다.
    const deleteVerified =
      localStorage.getItem(
        primaryKey
      ) === null &&
      localStorage.getItem(
        backupKey
      ) === null &&
      (
        normalizedSlotId !== 1 ||
        localStorage.getItem(
          SAVE_KEY
        ) === null
      );

    if (!deleteVerified) {
      const rollbackVerified =
        rollbackPartialSaveDeletion(
          deletionEntries,
          normalizedSlotId,
          savedAtNowMsSnapshot
        );

      if (!rollbackVerified) {
        console.warn(
          `세이브 슬롯 ${normalizedSlotId} 부분 삭제 실패 후 원래 상태를 완전히 복원하지 못했습니다.`
        );
      }

      console.error(
        `세이브 슬롯 ${normalizedSlotId} 삭제 후 검증에 실패했습니다.`
      );

      return false;
    }

    return true;
  } catch (error) {
    // v427: 삭제 도중 removeItem/getItem이 예외를 던져도 이미 제거된
    // 스냅샷 항목을 복원해 실패한 삭제가 부분 상태로 남지 않게 한다.
    if (deletionEntries.length > 0) {
      const rollbackVerified =
        rollbackPartialSaveDeletion(
          deletionEntries,
          normalizedSlotId,
          savedAtNowMsSnapshot
        );

      if (!rollbackVerified) {
        console.warn(
          `세이브 슬롯 ${normalizedSlotId} 삭제 예외 후 원래 상태를 완전히 복원하지 못했습니다.`
        );
      }
    }

    console.error(
      "세이브 삭제 실패:",
      error
    );

    return false;
  }
}

function normalizePlayTimeSeconds(
  value
) {
  let number;

  try {
    number =
      Number(value);
  } catch {
    // v478: Symbol이나 오류 valueOf가 슬롯 요약 렌더링을 중단하지 않게 한다.
    return 0;
  }

  if (
    !Number.isFinite(
      number
    ) ||
    number < 0 ||
    number >
      Number.MAX_SAFE_INTEGER
  ) {
    // v479: 정밀도를 보장할 수 없는 과대 플레이 시간은 표시하지 않는다.
    return 0;
  }

  return Math.floor(
    number
  );
}

function formatPlayTime(
  seconds
) {
  const totalSeconds =
    normalizePlayTimeSeconds(
      seconds
    );

  const hours =
    Math.floor(
      totalSeconds /
        3600
    );

  const minutes =
    Math.floor(
      (
        totalSeconds %
        3600
      ) /
        60
    );

  const remainingSeconds =
    totalSeconds %
    60;

  if (
    hours > 0
  ) {
    return (
      `${String(hours).padStart(2, "0")}:` +
      `${String(minutes).padStart(2, "0")}:` +
      `${String(remainingSeconds).padStart(2, "0")}`
    );
  }

  return (
    `${String(minutes).padStart(2, "0")}:` +
    `${String(remainingSeconds).padStart(2, "0")}`
  );
}

function hasUnpairedUtf16Surrogate(
  value
) {
  for (
    let index = 0;
    index < value.length;
    index += 1
  ) {
    const codeUnit =
      value.charCodeAt(
        index
      );

    if (
      codeUnit >= 0xd800 &&
      codeUnit <= 0xdbff
    ) {
      const nextCodeUnit =
        value.charCodeAt(
          index + 1
        );

      if (
        index + 1 >= value.length ||
        nextCodeUnit < 0xdc00 ||
        nextCodeUnit > 0xdfff
      ) {
        return true;
      }

      index += 1;
      continue;
    }

    if (
      codeUnit >= 0xdc00 &&
      codeUnit <= 0xdfff
    ) {
      return true;
    }
  }

  return false;
}

function hasUnicodeNoncharacter(
  value
) {
  for (const character of value) {
    const codePoint =
      character.codePointAt(0);

    if (
      (
        codePoint >= 0xfdd0 &&
        codePoint <= 0xfdef
      ) ||
      (
        codePoint <= 0x10ffff &&
        (
          codePoint & 0xffff
        ) >= 0xfffe
      )
    ) {
      return true;
    }
  }

  return false;
}

function isSafeSaveSlotChapterLabel(
  value
) {
  try {
    return (
      typeof value ===
        "string" &&
      value.trim().length > 0 &&
      value.length <= 120 &&
      !hasUnpairedUtf16Surrogate(
        value
      ) &&
      !hasUnicodeNoncharacter(
        value
      ) &&
      !/[\u0000-\u001f\u007f\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/u.test(
        value
      )
    );
  } catch {
    return false;
  }
}

function normalizeSaveSlotChapterLabel(
  value,
  fallback
) {
  if (
    typeof value !==
      "string" ||
    value.length === 0 ||
    value.length > 120
  ) {
    return fallback;
  }

  try {
    const trimmedValue =
      value.trim();

    const normalizedValue =
      trimmedValue.normalize(
        "NFC"
      );

    return isSafeSaveSlotChapterLabel(
      normalizedValue
    )
      ? normalizedValue
      : fallback;
  } catch {
    return fallback;
  }
}

// v523: 화면에서 숨겨질 수 있는 주요 Unicode format 문자도 제목에서 거부한다.
// v524: 단독 UTF-16 surrogate는 거부하고 정상 pair는 유지한다.
// v525: Unicode 비문자 코드 포인트는 모든 평면에서 제목으로 인정하지 않는다.
// v526: 검증된 제목은 NFC로 정규화해 표시·비교 결과를 일관되게 유지한다.
// v527: 원본 길이를 먼저 제한해 거대한 문자열이 Unicode 정규화에 진입하지 못하게 한다.
// v528: 앞뒤 공백을 제거해 같은 제목의 표시·비교 문자열이 갈라지지 않게 한다.

function getSaveSlotSummary(
  slotId,
  savedAtNowMsSnapshot =
    undefined
) {
  const normalizedSlotId =
    getStrictSaveSlotId(
      slotId
    );

  // v434: 잘못된 요약 대상에 슬롯 1의 정보를 표시하지 않는다.
  if (normalizedSlotId === null) {
    return {
      slotId: null,
      exists: false,
      chapterLabel: "",
      savedAt: null,
      playTimeSeconds: 0,
      hp: 100,
      sanity: 100,
      battery: 100,
    };
  }

  try {
  // v491: 읽기·챕터 조회·상태 요약 실패를 해당 슬롯 안에서 격리한다.
  const save =
    readSave(
      normalizedSlotId,
      savedAtNowMsSnapshot
    );

  // v537: 저장 레코드 해석부터 슬롯 요약까지 같은 savedAt 기준 시각을 사용한다.

  if (
    !isPlainRecord(
      save
    )
  ) {
    return {
      slotId:
        normalizedSlotId,
      exists: false,
      chapterLabel: "",
      savedAt: null,
      playTimeSeconds: 0,
      hp: 100,
      sanity: 100,
      battery: 100,
    };
  }

  // v506: truthy 원시값·배열 등 비정상 읽기 결과를 실제 슬롯으로 표시하지 않는다.

  let candidateChapterId =
    null;

  try {
    candidateChapterId =
      save.currentChapterId;
  } catch {
    // v497: 챕터 ID getter 실패는 해당 필드만 무효화한다.
  }

  let chapter =
    null;

  if (
    typeof candidateChapterId ===
      "string" &&
    candidateChapterId.length > 0 &&
    candidateChapterId.length <= 80
  ) {
    try {
      chapter =
        getChapterDefinition(
          candidateChapterId
        );
    } catch {
      // v502: 챕터 조회 실패는 제목 fallback으로만 격리한다.
    }
  }

  // v495: 비정상 챕터 ID는 조회 함수에 전달하지 않고 기본 표시로 처리한다.

  let candidateChapterTitle =
    null;

  try {
    candidateChapterTitle =
      chapter?.title;
  } catch {
    // v496: 제목 getter 실패는 세이브 존재 상태와 생존 요약에 영향을 주지 않는다.
  }

  const chapterLabel =
    normalizeSaveSlotChapterLabel(
      candidateChapterTitle,
      "PROLOGUE"
    );

  // v494: 챕터 제목은 한 번만 읽고 UI에 안전한 문자열 길이만 허용한다.
  // v520: 실제 세이브 요약에서도 공백 전용·제어문자 제목을 fallback 처리한다.
  // v521: Unicode 줄 구분자와 bidi 제어문자로 제목 표시를 위장하지 못하게 한다.

  let candidateSurvival =
    null;

  try {
    candidateSurvival =
      save.survival;
  } catch {
    // v498: 생존 상태 getter 실패는 해당 필드만 기본값으로 격리한다.
  }

  // v492: 실제 저장 요약도 생존 상태를 한 번만 읽고 정규화한다.
  let summarySurvival = {
    hp: 100,
    sanity: 100,
    battery: 100,
  };

  try {
    summarySurvival =
      normalizeSurvivalState(
        candidateSurvival
      );
  } catch {
    // v501: 내부 필드 getter·Proxy 실패도 생존 요약 기본값으로 격리한다.
  }

  let candidateSavedAt =
    null;

  try {
    candidateSavedAt =
      save.savedAt;
  } catch {
    // v499: 저장 시각 getter 실패는 해당 필드만 무효화한다.
  }

  // v493: 실제 저장의 savedAt도 한 번만 읽은 스냅샷으로 요약한다.

  let summarySavedAt =
    null;

  if (
    typeof candidateSavedAt ===
      "string" &&
    candidateSavedAt.length > 0 &&
    candidateSavedAt.length <= 64
  ) {
    try {
      const savedAtMs =
        savedAtNowMsSnapshot ===
          null
          ? null
          : getSaveRecordSavedAtMs(
              {
                savedAt:
                  candidateSavedAt,
              },
              savedAtNowMsSnapshot
            );

      if (savedAtMs !== null) {
        summarySavedAt =
          candidateSavedAt;
      }
    } catch {
      // v504: 저장 시각 검증 실패는 해당 필드 무효화로만 격리한다.
    }
  }

  // v505: 거대한 날짜 문자열은 파서에 전달하기 전에 차단한다.

  let candidatePlayTimeSeconds =
    0;

  try {
    candidatePlayTimeSeconds =
      save.playTimeSeconds;
  } catch {
    // v500: 플레이 시간 getter 실패는 해당 필드만 기본값으로 격리한다.
  }

  let summaryPlayTimeSeconds =
    0;

  try {
    summaryPlayTimeSeconds =
      normalizePlayTimeSeconds(
        candidatePlayTimeSeconds
      );
  } catch {
    // v503: 플레이 시간 정규화 실패도 해당 필드 기본값으로 격리한다.
  }

  return {
    slotId:
      normalizedSlotId,
    exists: true,
    chapterLabel:
      chapterLabel,
    savedAt:
      summarySavedAt,

    playTimeSeconds:
      summaryPlayTimeSeconds,

    hp:
      summarySurvival.hp,

    sanity:
      summarySurvival.sanity,

    battery:
      summarySurvival.battery,
  };
  } catch {
    return {
      slotId:
        normalizedSlotId,
      exists: false,
      chapterLabel: "",
      savedAt: null,
      playTimeSeconds: 0,
      hp: 100,
      sanity: 100,
      battery: 100,
    };
  }
}

function getAllSaveSlotSummaries(
  savedAtNowMsSnapshot =
    undefined
) {
  if (
    savedAtNowMsSnapshot ===
      undefined
  ) {
    savedAtNowMsSnapshot =
      null;

    try {
      const nowMs = Date.now();

      if (
        Number.isSafeInteger(
          nowMs
        ) &&
        nowMs >= 0
      ) {
        savedAtNowMsSnapshot =
          nowMs;
      }
    } catch {
      // 시간 API 실패 시 모든 슬롯의 savedAt을 같은 기준으로 무효화한다.
    }
  }

  return Array.from(
    {
      length:
        SAVE_SLOT_COUNT,
    },
    (_, index) =>
      getSaveSlotSummary(
        index + 1,
        savedAtNowMsSnapshot
      )
  );
}


function getMostRecentSaveSlotId(
  summaries
) {
  try {
  // v490: 기본 요약 생성도 함수 본문 예외 경계 안에서 실행한다.
  let comparisonNowMs = null;

  try {
    const nowMs = Date.now();

    if (
      Number.isSafeInteger(
        nowMs
      ) &&
      nowMs >= 0
    ) {
      comparisonNowMs = nowMs;
    }
  } catch {
    // v483: 시간 API 실패 시 savedAt을 사용하지 않고 슬롯 번호로 fallback한다.
  }

  const summarySource =
    summaries === undefined
      ? getAllSaveSlotSummaries(
          comparisonNowMs
        )
      : summaries;

  // v536: 슬롯 요약의 savedAt 추출·정규화·정렬에 같은 시각을 사용한다.

  const safeSummaries =
    normalizeSaveSlotSummaries(
      summarySource,
      comparisonNowMs
    );

  // v535: 정규화와 최신 슬롯 정렬에 같은 현재 시각 스냅샷을 사용한다.

  const existing =
    safeSummaries.filter(
      (slot) =>
        slot.exists
    );

  if (
    existing.length === 0
  ) {
    return 1;
  }

  existing.sort(
    (left, right) => {
      const leftTime =
        comparisonNowMs !== null &&
        left.savedAt
          ? getSaveRecordSavedAtMs(
              {
                savedAt:
                  left.savedAt,
              },
              comparisonNowMs
            ) ?? 0
          : 0;

      const rightTime =
        comparisonNowMs !== null &&
        right.savedAt
          ? getSaveRecordSavedAtMs(
              {
                savedAt:
                  right.savedAt,
              },
              comparisonNowMs
            ) ?? 0
          : 0;

      if (
        rightTime !==
          leftTime
      ) {
        return (
          rightTime -
          leftTime
        );
      }

      return (
        left.slotId -
        right.slotId
      );
    }
  );

  return (
    existing[0]
      ?.slotId || 1
  );
  } catch {
    return 1;
  }
}

function normalizeSaveSlotSummary(
  value,
  fallbackSlotId = 1,
  slotIdSnapshot = null,
  savedAtNowMsSnapshot =
    undefined
) {
  try {
  // v480: 슬롯 요약의 속성 접근·날짜 파싱·상태 정규화 전체를 감싼다.
  let candidateSlotId;

  if (
    typeof slotIdSnapshot ===
      "number" &&
    Number.isInteger(
      slotIdSnapshot
    ) &&
    slotIdSnapshot >= 1 &&
    slotIdSnapshot <=
      SAVE_SLOT_COUNT
  ) {
    candidateSlotId =
      slotIdSnapshot;
  } else {
    try {
      candidateSlotId =
        value?.slotId;
    } catch {
      // v514: 슬롯 ID getter 실패는 fallback 슬롯 번호 사용으로만 격리한다.
    }
  }

  // v533: 컬렉션에서 이미 검증한 슬롯 번호가 있으면 getter를 다시 읽지 않는다.

  const slotId =
    normalizeSaveSlotId(
      candidateSlotId,
      fallbackSlotId
    );

  if (
    !isPlainRecord(value)
  ) {
    return {
      slotId,
      exists: false,
      chapterLabel: "",
      savedAt: null,
      playTimeSeconds: 0,
      hp: 100,
      sanity: 100,
      battery: 100,
    };
  }

  let exists =
    false;

  try {
    exists =
      value.exists === true;
  } catch {
    // v515: 존재 여부 getter 실패는 빈 슬롯 판정에만 격리한다.
  }

  let candidateChapterLabel =
    "";

  if (exists) {
    try {
      candidateChapterLabel =
        value.chapterLabel;
    } catch {
      // v509: 정규화 대상 제목 getter 실패는 제목 필드에만 격리한다.
    }
  }

  const chapterLabel =
    normalizeSaveSlotChapterLabel(
      candidateChapterLabel,
      ""
    );

  // v487: 챕터 표시는 한 번만 읽고 UI에 필요한 제한된 길이만 허용한다.
  // v519: 공백뿐인 제목과 UI를 흔드는 ASCII 제어문자는 표시하지 않는다.
  // v521: 정규화 경로도 Unicode 줄 구분자와 bidi 제어문자를 거부한다.
  // v522: 공통 검증기로 zero-width·BOM 등 추가 format 문자도 함께 차단한다.

  let candidateSavedAt =
    null;

  if (exists) {
    try {
      candidateSavedAt =
        value.savedAt;
    } catch {
      // v510: 정규화 대상 저장 시각 getter 실패는 해당 필드에만 격리한다.
    }
  }

  let savedAt =
    null;

  if (
    typeof candidateSavedAt ===
      "string" &&
    candidateSavedAt.length > 0 &&
    candidateSavedAt.length <= 64
  ) {
    try {
      const savedAtMs =
        savedAtNowMsSnapshot ===
          null
          ? null
          : getSaveRecordSavedAtMs(
              {
                savedAt:
                  candidateSavedAt,
              },
              savedAtNowMsSnapshot
            );

      if (savedAtMs !== null) {
        savedAt =
          candidateSavedAt;
      }
    } catch {
      // v510: 날짜 검증 실패도 저장 시각 무효화로만 격리한다.
    }
  }

  // v482: 요약 날짜도 본 세이브와 같은 UTC ISO·미래 시각 제한을 사용한다.

  const survivalSnapshot = {
    hp: 100,
    sanity: 100,
    battery: 100,
    flashlightOn: false,
  };

  if (exists) {
    try {
      survivalSnapshot.hp =
        value.hp;
    } catch {
      // v511: HP getter 실패는 HP 기본값에만 격리한다.
    }

    try {
      survivalSnapshot.sanity =
        value.sanity;
    } catch {
      // v511: 정신력 getter 실패는 정신력 기본값에만 격리한다.
    }

    try {
      survivalSnapshot.battery =
        value.battery;
    } catch {
      // v511: 배터리 getter 실패는 배터리 기본값에만 격리한다.
    }
  }

  // v486: 생존 상태 필드를 한 번만 읽고 하나의 정규화 스냅샷을 공유한다.
  let summarySurvival = {
    hp: 100,
    sanity: 100,
    battery: 100,
  };

  if (exists) {
    let normalizedSurvival =
      null;

    try {
      normalizedSurvival =
        normalizeSurvivalState(
          survivalSnapshot
        );
    } catch {
      // v512: 생존 스냅샷 정규화 실패는 생존 수치 기본값으로만 격리한다.
    }

    try {
      const normalizedHp =
        normalizedSurvival?.hp;

      if (
        Number.isFinite(
          normalizedHp
        ) &&
        normalizedHp >= 0 &&
        normalizedHp <= 100
      ) {
        summarySurvival.hp =
          normalizedHp;
      }
    } catch {
      // v518: 비정상 HP 결과는 HP 기본값에만 격리한다.
    }

    try {
      const normalizedSanity =
        normalizedSurvival?.sanity;

      if (
        Number.isFinite(
          normalizedSanity
        ) &&
        normalizedSanity >= 0 &&
        normalizedSanity <= 100
      ) {
        summarySurvival.sanity =
          normalizedSanity;
      }
    } catch {
      // v518: 비정상 정신력 결과는 정신력 기본값에만 격리한다.
    }

    try {
      const normalizedBattery =
        normalizedSurvival?.battery;

      if (
        Number.isFinite(
          normalizedBattery
        ) &&
        normalizedBattery >= 0 &&
        normalizedBattery <= 100
      ) {
        summarySurvival.battery =
          normalizedBattery;
      }
    } catch {
      // v518: 비정상 배터리 결과는 배터리 기본값에만 격리한다.
    }
  }

  // v516: 비정상 정규화 결과와 결과 객체 getter 실패도 기본 생존 수치로 차단한다.
  // v517: 유한하더라도 0~100 범위를 벗어난 생존 결과는 반영하지 않는다.
  // v518: 결과 필드 하나가 실패해도 나머지 정상 생존 수치는 보존한다.

  let summaryPlayTimeSeconds =
    0;

  if (exists) {
    let candidatePlayTimeSeconds =
      0;

    try {
      candidatePlayTimeSeconds =
        value.playTimeSeconds;
    } catch {
      // v513: 정규화 대상 플레이 시간 getter 실패는 해당 필드에만 격리한다.
    }

    try {
      summaryPlayTimeSeconds =
        normalizePlayTimeSeconds(
          candidatePlayTimeSeconds
        );
    } catch {
      // v513: 플레이 시간 정규화 실패도 해당 필드 기본값으로만 격리한다.
    }
  }

  return {
    slotId,
    exists,
    chapterLabel,
    savedAt,

    playTimeSeconds:
      summaryPlayTimeSeconds,

    hp:
      summarySurvival.hp,

    sanity:
      summarySurvival.sanity,

    battery:
      summarySurvival.battery,
  };
  } catch {
    return {
      slotId:
        normalizeSaveSlotId(
          undefined,
          fallbackSlotId
        ),
      exists: false,
      chapterLabel: "",
      savedAt: null,
      playTimeSeconds: 0,
      hp: 100,
      sanity: 100,
      battery: 100,
    };
  }
}

function normalizeSaveSlotSummaries(
  value,
  savedAtNowMsSnapshot =
    undefined
) {
  const source = [];

  if (
    savedAtNowMsSnapshot ===
      undefined
  ) {
    savedAtNowMsSnapshot =
      null;

    try {
      const nowMs = Date.now();

      if (
        Number.isSafeInteger(
          nowMs
        ) &&
        nowMs >= 0
      ) {
        savedAtNowMsSnapshot =
          nowMs;
      }
    } catch {
      // 시간 API 실패는 기존 savedAt 무효화 규칙으로 안전하게 처리한다.
    }
  }

  // v534: 한 컬렉션의 모든 savedAt을 동일한 현재 시각 스냅샷으로 검증한다.

  try {
    if (Array.isArray(value)) {
      const maximumEntryCount =
        SAVE_SLOT_COUNT * 4;

      let entryCount =
        null;

      let lengthReadFailed =
        false;

      try {
        entryCount =
          value.length;
      } catch {
        lengthReadFailed =
          true;
      }

      // v481: 슬롯 수의 네 배까지만 고정 인덱스로 복사해
      // 과대 배열과 사용자 정의 iterator 영향을 차단한다.
      const copyEntryCount =
        lengthReadFailed
          ? maximumEntryCount
          : Number.isSafeInteger(
                entryCount
              ) &&
              entryCount >= 0 &&
              entryCount <=
                maximumEntryCount
            ? entryCount
            : 0;

      // v530: length getter만 실패하면 기존 상한까지 인덱스를 안전 탐색한다.
      if (copyEntryCount > 0) {
        for (
          let index = 0;
          index < copyEntryCount;
          index += 1
        ) {
          try {
            source.push(
              value[index]
            );
          } catch {
            // v529: 한 인덱스 getter 실패가 뒤 슬롯 복사를 막지 않게 한다.
          }
        }
      }
    }
  } catch {
    // 배열 Proxy 접근 실패 시 빈 요약 컬렉션으로 처리한다.
  }

  const bySlot =
    new Map();

  for (
    const entry
    of source
  ) {
    try {
    if (
      !isPlainRecord(entry)
    ) {
      continue;
    }

    const rawSlotId =
      entry.slotId;

    if (
      typeof rawSlotId !==
        "number" ||
      !Number.isInteger(
        rawSlotId
      ) ||
      rawSlotId < 1 ||
      rawSlotId >
        SAVE_SLOT_COUNT
    ) {
      continue;
    }

    // v531: 문자열·객체 slotId를 숫자로 강제 변환해 슬롯을 가장하지 못하게 한다.

    const normalizedEntry = {
      ...normalizeSaveSlotSummary(
        entry,
        rawSlotId,
        rawSlotId,
        savedAtNowMsSnapshot
      ),

      slotId:
        rawSlotId,
    };

    // v532: 상태성 getter가 정규화 중 다른 slotId를 반환해도
    // 최초 검증한 숫자 스냅샷으로 결과와 Map 키를 같은 슬롯에 묶는다.

    const existingEntry =
      bySlot.get(
        rawSlotId
      );

    // v488: 앞선 빈/손상 중복 요약은 뒤의 정상 존재 요약으로 교체한다.
    // v489: 둘 다 정상이면 엄격 UTC ISO savedAt이 더 최신인 쪽을 선택한다.
    const hasNewerSavedAt =
      existingEntry?.exists &&
      normalizedEntry.exists &&
      typeof normalizedEntry.savedAt ===
        "string" &&
      (
        typeof existingEntry.savedAt !==
          "string" ||
        normalizedEntry.savedAt >
          existingEntry.savedAt
      );

    if (
      !existingEntry ||
      (
        !existingEntry.exists &&
        normalizedEntry.exists
      ) ||
      hasNewerSavedAt
    ) {
      bySlot.set(
        rawSlotId,
        normalizedEntry
      );
    }
    } catch {
      // 오류 getter나 숫자 변환 실패 항목만 건너뛴다.
    }
  }

  return Array.from(
    {
      length:
        SAVE_SLOT_COUNT,
    },
    (_, index) => {
      const slotId =
        index + 1;

      return (
        bySlot.get(
          slotId
        ) ||
        normalizeSaveSlotSummary(
          null,
          slotId
        )
      );
    }
  );
}

function hasAnySave() {
  return getAllSaveSlotSummaries()
    .some(
      (slot) =>
        slot.exists
    );
}

function clampVolume(
  value,
  fallback
) {
  const number =
    Number(value);

  if (
    !Number.isFinite(number)
  ) {
    return fallback;
  }

  return Math.max(
    0,
    Math.min(
      1,
      number
    )
  );
}

function readSettings() {
  try {
    const raw =
      localStorage.getItem(
        SETTINGS_KEY
      );

    if (!raw) {
      return normalizeSettings(
        DEFAULT_SETTINGS
      );
    }

    const parsed =
      JSON.parse(raw);

    return normalizeSettings(
      parsed
    );
  } catch (error) {
    console.error(
      "설정 불러오기 실패:",
      error
    );

    return normalizeSettings(
      DEFAULT_SETTINGS
    );
  }
}


function writeSettings(
  settings
) {
  const safeSettings =
    normalizeSettings(
      settings
    );

  try {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify(
        safeSettings
      )
    );

    return true;
  } catch (error) {
    console.error(
      "설정 저장 실패:",
      error
    );

    return false;
  }
}

/* ======================================================
   AUDIO
====================================================== */

function clampAudioPan(
  value
) {
  const number =
    Number(value);

  if (
    !Number.isFinite(number)
  ) {
    return 0;
  }

  return Math.max(
    -1,
    Math.min(
      1,
      number
    )
  );
}

function getSpatialAudioMix({
  listenerX = 0,
  listenerY = 0,
  sourceX = 0,
  sourceY = 0,
  maxDistance = 900,
  minVolume = 0,
} = {}) {
  const dx =
    Number(sourceX || 0) -
    Number(listenerX || 0);

  const dy =
    Number(sourceY || 0) -
    Number(listenerY || 0);

  const distance =
    Math.hypot(
      dx,
      dy
    );

  const safeMaxDistance =
    Math.max(
      1,
      Number(maxDistance) ||
        900
    );

  const distanceRatio =
    Math.max(
      0,
      Math.min(
        1,
        distance /
          safeMaxDistance
      )
    );

  const floor =
    Math.max(
      0,
      Math.min(
        1,
        Number(minVolume) ||
          0
      )
    );

  const volume =
    floor +
    (
      1 -
      floor
    ) *
      (
        1 -
        distanceRatio
      );

  const pan =
    clampAudioPan(
      dx /
        Math.max(
          1,
          safeMaxDistance *
            0.55
        )
    );

  return {
    distance,
    volume,
    pan,
  };
}

function useGameAudio(
  settings
) {
  const safeSettings =
    normalizeSettings(
      settings
    );

  const bgmRef =
    useRef(null);

  const bgmIdRef =
    useRef(null);

  const bgmFadeRef =
    useRef(null);

  const bgmPausedByFocusRef =
    useRef(false);

  const activeSfxRef =
    useRef(
      new Set()
    );

  const spatialSfxRef =
    useRef(
      new Set()
    );

  const audioContextRef =
    useRef(null);

  function getAudioContext() {
    if (
      typeof window ===
        "undefined"
    ) {
      return null;
    }

    const Context =
      window.AudioContext ||
      window.webkitAudioContext;

    if (!Context) {
      return null;
    }

    if (
      !audioContextRef.current
    ) {
      audioContextRef.current =
        new Context();
    }

    return (
      audioContextRef.current
    );
  }

  const clearBgmFade =
    useCallback(() => {
      if (
        bgmFadeRef.current
      ) {
        clearInterval(
          bgmFadeRef.current
        );

        bgmFadeRef.current =
          null;
      }
    }, []);

  const stopBgm =
    useCallback(
      (
        fadeMs = 400
      ) => {
        const audio =
          bgmRef.current;

        clearBgmFade();

        if (!audio) {
          bgmIdRef.current =
            null;

          return;
        }

        if (
          fadeMs <= 0 ||
          audio.volume <= 0
        ) {
          audio.pause();
          audio.currentTime = 0;

          bgmRef.current =
            null;

          bgmIdRef.current =
            null;

          return;
        }

        const startVolume =
          audio.volume;

        const startedAt =
          performance.now();

        bgmFadeRef.current =
          setInterval(
            () => {
              const progress =
                Math.min(
                  1,
                  (
                    performance.now() -
                    startedAt
                  ) / fadeMs
                );

              audio.volume =
                Math.max(
                  0,
                  startVolume *
                    (
                      1 -
                      progress
                    )
                );

              if (
                progress >= 1
              ) {
                clearBgmFade();

                audio.pause();
                audio.currentTime =
                  0;

                if (
                  bgmRef.current ===
                  audio
                ) {
                  bgmRef.current =
                    null;

                  bgmIdRef.current =
                    null;
                }
              }
            },
            30
          );
      },
      [clearBgmFade]
    );

  const playBgm =
    useCallback(
      async (
        id,
        {
          loop = true,
          fadeMs = 700,
          restart = false,
        } = {}
      ) => {
        const src =
          AUDIO_LIBRARY.bgm[
            id
          ];

        if (!src) {
          return false;
        }

        if (
          bgmIdRef.current ===
            id &&
          bgmRef.current &&
          !restart
        ) {
          return true;
        }

        stopBgm(
          Math.min(
            300,
            fadeMs
          )
        );

        const audio =
          new Audio(src);

        audio.loop =
          loop;

        audio.preload =
          "auto";

        audio.volume =
          fadeMs > 0
            ? 0
            : safeSettings
                .masterVolume *
              safeSettings
                .bgmVolume;

        bgmRef.current =
          audio;

        bgmIdRef.current =
          id;

        try {
          await audio.play();
        } catch (error) {
          if (
            bgmRef.current ===
            audio
          ) {
            bgmRef.current =
              null;

            bgmIdRef.current =
              null;
          }

          return false;
        }

        if (
          fadeMs <= 0
        ) {
          audio.volume =
            safeSettings
              .masterVolume *
            safeSettings
              .bgmVolume;

          return true;
        }

        clearBgmFade();

        const startedAt =
          performance.now();

        bgmFadeRef.current =
          setInterval(
            () => {
              if (
                bgmRef.current !==
                audio
              ) {
                clearBgmFade();
                return;
              }

              const progress =
                Math.min(
                  1,
                  (
                    performance.now() -
                    startedAt
                  ) / fadeMs
                );

              audio.volume =
                safeSettings
                  .masterVolume *
                safeSettings
                  .bgmVolume *
                progress;

              if (
                progress >= 1
              ) {
                clearBgmFade();
              }
            },
            30
          );

        return true;
      },
      [
        clearBgmFade,
        safeSettings.masterVolume,
        safeSettings.bgmVolume,
        stopBgm,
      ]
    );

  const playSfx =
    useCallback(
      async (
        id,
        {
          volume = 1,
          playbackRate = 1,
        } = {}
      ) => {
        const src =
          AUDIO_LIBRARY.sfx[
            id
          ];

        if (!src) {
          return false;
        }

        const audio =
          new Audio(src);

        audio.preload =
          "auto";

        audio.volume =
          clampVolume(
            safeSettings
              .masterVolume *
            safeSettings
              .sfxVolume *
            volume,
            safeSettings
              .masterVolume *
            safeSettings
              .sfxVolume
          );

        audio.playbackRate =
          Math.max(
            0.25,
            Math.min(
              4,
              Number(
                playbackRate
              ) || 1
            )
          );

        activeSfxRef.current.add(
          audio
        );

        const cleanup =
          () => {
            activeSfxRef.current.delete(
              audio
            );
          };

        audio.addEventListener(
          "ended",
          cleanup,
          {
            once: true,
          }
        );

        audio.addEventListener(
          "error",
          cleanup,
          {
            once: true,
          }
        );

        try {
          await audio.play();

          return true;
        } catch (error) {
          cleanup();

          return false;
        }
      },
      [safeSettings.sfxVolume]
    );

  const playSpatialSfx =
    useCallback(
      async (
        id,
        {
          listenerX = 0,
          listenerY = 0,
          sourceX = 0,
          sourceY = 0,
          maxDistance = 900,
          minVolume = 0,
          volume = 1,
          playbackRate = 1,
        } = {}
      ) => {
        const src =
          AUDIO_LIBRARY.sfx[
            id
          ];

        if (!src) {
          return false;
        }

        const mix =
          getSpatialAudioMix({
            listenerX,
            listenerY,
            sourceX,
            sourceY,
            maxDistance,
            minVolume,
          });

        const baseVolume =
          clampVolume(
            volume,
            1
          );

        const audio =
          new Audio(src);

        audio.preload =
          "auto";

        audio.playbackRate =
          Math.max(
            0.25,
            Math.min(
              4,
              Number(
                playbackRate
              ) || 1
            )
          );

        const context =
          getAudioContext();

        if (
          !context ||
          typeof context
            .createMediaElementSource !==
            "function" ||
          typeof context
            .createGain !==
            "function"
        ) {
          audio.volume =
            clampVolume(
              settings
                .sfxVolume *
                baseVolume *
                mix.volume,
              settings
                .sfxVolume
            );

          activeSfxRef.current.add(
            audio
          );

          const cleanup =
            () => {
              activeSfxRef.current.delete(
                audio
              );
            };

          audio.addEventListener(
            "ended",
            cleanup,
            {
              once: true,
            }
          );

          audio.addEventListener(
            "error",
            cleanup,
            {
              once: true,
            }
          );

          try {
            await audio.play();

            return true;
          } catch (error) {
            cleanup();

            return false;
          }
        }

        try {
          if (
            context.state ===
            "suspended"
          ) {
            await context.resume();
          }

          const source =
            context
              .createMediaElementSource(
                audio
              );

          const gain =
            context.createGain();

          const panner =
            typeof context
              .createStereoPanner ===
              "function"
              ? context
                  .createStereoPanner()
              : null;

          gain.gain.value =
            settings
              .sfxVolume *
            baseVolume *
            mix.volume;

          if (panner) {
            panner.pan.value =
              mix.pan;

            source.connect(
              panner
            );

            panner.connect(
              gain
            );
          } else {
            source.connect(
              gain
            );
          }

          gain.connect(
            context.destination
          );

          audio.volume = 1;

          const entry = {
            audio,
            source,
            gain,
            panner,
            baseVolume,
            distanceVolume:
              mix.volume,
          };

          spatialSfxRef
            .current
            .add(entry);

          const cleanup =
            () => {
              spatialSfxRef
                .current
                .delete(entry);

              try {
                source.disconnect();
              } catch {
                // 이미 분리된 노드는 무시한다.
              }

              try {
                panner?.disconnect();
              } catch {
                // 이미 분리된 노드는 무시한다.
              }

              try {
                gain.disconnect();
              } catch {
                // 이미 분리된 노드는 무시한다.
              }
            };

          audio.addEventListener(
            "ended",
            cleanup,
            {
              once: true,
            }
          );

          audio.addEventListener(
            "error",
            cleanup,
            {
              once: true,
            }
          );

          await audio.play();

          return true;
        } catch (error) {
          return false;
        }
      },
      [
        safeSettings.masterVolume,
        safeSettings.sfxVolume,
      ]
    );

  const stopAllSfx =
    useCallback(() => {
      activeSfxRef.current.forEach(
        (audio) => {
          audio.pause();
          audio.currentTime =
            0;
        }
      );

      activeSfxRef.current.clear();

      spatialSfxRef.current.forEach(
        (entry) => {
          entry.audio.pause();
          entry.audio.currentTime =
            0;

          try {
            entry.source.disconnect();
          } catch {
            // 이미 분리된 노드는 무시한다.
          }

          try {
            entry.panner?.disconnect();
          } catch {
            // 이미 분리된 노드는 무시한다.
          }

          try {
            entry.gain.disconnect();
          } catch {
            // 이미 분리된 노드는 무시한다.
          }
        }
      );

      spatialSfxRef.current.clear();
    }, []);

  useEffect(() => {
    if (
      bgmRef.current
    ) {
      bgmRef.current.volume =
        safeSettings
          .masterVolume *
        safeSettings
          .bgmVolume;
    }
  }, [
    safeSettings.masterVolume,
    safeSettings.bgmVolume,
  ]);

  useEffect(() => {
    activeSfxRef.current.forEach(
      (audio) => {
        audio.volume =
          Math.min(
            audio.volume,
            safeSettings
              .masterVolume *
            safeSettings
              .sfxVolume
          );
      }
    );

    spatialSfxRef.current.forEach(
      (entry) => {
        entry.gain.gain.value =
          safeSettings
            .masterVolume *
          safeSettings
            .sfxVolume *
          entry.baseVolume *
          entry.distanceVolume;
      }
    );
  }, [
    safeSettings.masterVolume,
    safeSettings.sfxVolume,
  ]);

  useEffect(() => {
    function pauseAudioForFocusLoss() {
      const bgm =
        bgmRef.current;

      if (
        bgm &&
        !bgm.paused
      ) {
        clearBgmFade();

        bgmPausedByFocusRef.current =
          true;

        bgm.pause();
      } else {
        bgmPausedByFocusRef.current =
          false;
      }

      stopAllSfx();

      if (
        audioContextRef.current &&
        audioContextRef.current
          .state === "running"
      ) {
        audioContextRef.current
          .suspend()
          .catch(() => {});
      }
    }

    function resumeAudioAfterFocus() {
      const bgm =
        bgmRef.current;

      if (
        bgmPausedByFocusRef.current &&
        bgm
      ) {
        bgmPausedByFocusRef.current =
          false;

        bgm.volume =
          safeSettings
            .masterVolume *
          safeSettings
            .bgmVolume;

        bgm.play()
          .catch(() => {});
      }

      if (
        audioContextRef.current &&
        audioContextRef.current
          .state === "suspended"
      ) {
        audioContextRef.current
          .resume()
          .catch(() => {});
      }
    }

    function handleVisibilityChange() {
      if (
        document.visibilityState ===
          "hidden"
      ) {
        pauseAudioForFocusLoss();

        return;
      }

      resumeAudioAfterFocus();
    }

    window.addEventListener(
      "blur",
      pauseAudioForFocusLoss
    );

    window.addEventListener(
      "focus",
      resumeAudioAfterFocus
    );

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      window.removeEventListener(
        "blur",
        pauseAudioForFocusLoss
      );

      window.removeEventListener(
        "focus",
        resumeAudioAfterFocus
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, [
    clearBgmFade,
    safeSettings.masterVolume,
    safeSettings.bgmVolume,
    stopAllSfx,
  ]);

  useEffect(
    () => () => {
      clearBgmFade();

      if (
        bgmRef.current
      ) {
        bgmRef.current.pause();
        bgmRef.current =
          null;
      }

      activeSfxRef.current.forEach(
        (audio) =>
          audio.pause()
      );

      activeSfxRef.current.clear();

      spatialSfxRef.current.forEach(
        (entry) => {
          entry.audio.pause();

          try {
            entry.source.disconnect();
          } catch {
            // 이미 분리된 노드는 무시한다.
          }

          try {
            entry.panner?.disconnect();
          } catch {
            // 이미 분리된 노드는 무시한다.
          }

          try {
            entry.gain.disconnect();
          } catch {
            // 이미 분리된 노드는 무시한다.
          }
        }
      );

      spatialSfxRef.current.clear();

      if (
        audioContextRef.current &&
        audioContextRef.current
          .state !== "closed"
      ) {
        audioContextRef.current
          .close()
          .catch(() => {});
      }

      audioContextRef.current =
        null;
    },
    [clearBgmFade]
  );

  return {
    playBgm,
    stopBgm,
    playSfx,
    playSpatialSfx,
    stopAllSfx,
  };
}

/* ======================================================
   메인 메뉴
====================================================== */

function useVerticalMenuNavigation(
  buttonRefs
) {
  useEffect(() => {
    const getEnabledButtons =
      () =>
        buttonRefs.current.filter(
          (button) =>
            button &&
            !button.disabled
        );

    const focusFirstEnabled =
      () => {
        const buttons =
          getEnabledButtons();

        if (
          buttons.length === 0
        ) {
          return;
        }

        const active =
          document.activeElement;

        if (
          buttons.includes(
            active
          )
        ) {
          return;
        }

        buttons[0].focus();
      };

    const focusTimer =
      window.setTimeout(
        focusFirstEnabled,
        0
      );

    function keyDown(event) {
      if (
        event.defaultPrevented
      ) {
        return;
      }

      const key =
        event.key;

      const moveUp =
        key === "ArrowUp" ||
        key === "w" ||
        key === "W";

      const moveDown =
        key === "ArrowDown" ||
        key === "s" ||
        key === "S";

      if (
        !moveUp &&
        !moveDown
      ) {
        return;
      }

      const buttons =
        getEnabledButtons();

      if (
        buttons.length === 0
      ) {
        return;
      }

      event.preventDefault();

      const currentIndex =
        buttons.indexOf(
          document.activeElement
        );

      let nextIndex = 0;

      if (
        currentIndex >= 0
      ) {
        nextIndex =
          moveDown
            ? (
                currentIndex + 1
              ) %
              buttons.length
            : (
                currentIndex -
                1 +
                buttons.length
              ) %
              buttons.length;
      } else if (
        moveUp
      ) {
        nextIndex =
          buttons.length - 1;
      }

      buttons[
        nextIndex
      ].focus();
    }

    window.addEventListener(
      "keydown",
      keyDown
    );

    return () => {
      window.clearTimeout(
        focusTimer
      );

      window.removeEventListener(
        "keydown",
        keyDown
      );
    };
  }, [
    buttonRefs,
  ]);
}

function MainMenu({
  hasSave,
  onNewGame,
  onContinue,
  onLoad,
  onSettings,
  onQuit,
}) {
  const buttonRefs =
    useRef([]);

  useVerticalMenuNavigation(
    buttonRefs
  );

  return (
    <div className="main-menu">
      <div className="menu-darkness" />

      <div className="menu-content">
        <div className="game-title-small">
          MEMORY
        </div>

        <h1 className="game-title">
          기억의 숲
        </h1>

        <div className="menu-buttons">
          <button
            type="button"
            className="menu-button"
            ref={(node) => {
              buttonRefs.current[0] =
                node;
            }}
            onClick={onNewGame}
          >
            새 게임
          </button>

          <button
            type="button"
            className="menu-button"
            ref={(node) => {
              buttonRefs.current[1] =
                node;
            }}
            disabled={!hasSave}
            onClick={onContinue}
          >
            이어하기
          </button>

          <button
            type="button"
            className="menu-button"
            ref={(node) => {
              buttonRefs.current[2] =
                node;
            }}
            disabled={!hasSave}
            onClick={onLoad}
          >
            불러오기
          </button>

          <button
            type="button"
            className="menu-button"
            ref={(node) => {
              buttonRefs.current[3] =
                node;
            }}
            onClick={onSettings}
          >
            설정
          </button>

          <button
            type="button"
            className="menu-button"
            ref={(node) => {
              buttonRefs.current[4] =
                node;
            }}
            onClick={onQuit}
          >
            게임 종료
          </button>
        </div>

        {IS_DEVELOPMENT_BUILD && (
          <div className="menu-version">
            DEVELOPMENT BUILD
          </div>
        )}
      </div>
    </div>
  );
}

function SaveLoadOverlay({
  mode = "load",
  slots,
  activeSlot,
  onSave,
  onLoad,
  onDelete,
  onClose,
}) {
  const safeMode =
    mode === "save"
      ? "save"
      : "load";

  const safeSlots =
    normalizeSaveSlotSummaries(
      slots
    );

  const safeActiveSlot =
    normalizeSaveSlotId(
      activeSlot,
      1
    );

  const handleSave =
    typeof onSave ===
      "function"
      ? onSave
      : () => {};

  const handleLoad =
    typeof onLoad ===
      "function"
      ? onLoad
      : () => {};

  const handleDelete =
    typeof onDelete ===
      "function"
      ? onDelete
      : () => {};

  const handleClose =
    typeof onClose ===
      "function"
      ? onClose
      : () => {};

  const [
    pendingAction,
    setPendingAction,
  ] = useState(null);

  const slotActionRefs =
    useRef({});

  const [
    focusedSlotId,
    setFocusedSlotId,
  ] = useState(
    safeActiveSlot
  );

  const pendingSlot =
    pendingAction
      ? safeSlots.find(
          (slot) =>
            slot.slotId ===
            pendingAction.slotId
        ) || null
      : null;

  function getSlotActionButtons(
    slotId
  ) {
    const entry =
      slotActionRefs.current[
        slotId
      ];

    if (!entry) {
      return [];
    }

    return [
      entry.primary,
      entry.delete,
    ].filter(
      (button) =>
        button &&
        !button.disabled
    );
  }

  function focusSlotAction(
    slotId,
    actionIndex = 0
  ) {
    const buttons =
      getSlotActionButtons(
        slotId
      );

    if (
      buttons.length === 0
    ) {
      return false;
    }

    const safeIndex =
      Math.max(
        0,
        Math.min(
          buttons.length - 1,
          actionIndex
        )
      );

    buttons[
      safeIndex
    ].focus();

    setFocusedSlotId(
      slotId
    );

    return true;
  }

  function requestSave(
    slot
  ) {
    if (
      !slot ||
      !slot.slotId
    ) {
      return;
    }

    if (
      slot.exists
    ) {
      setPendingAction({
        type: "overwrite",
        slotId: slot.slotId,
      });

      return;
    }

    handleSave(
      slot.slotId
    );
  }

  function requestLoad(
    slot
  ) {
    if (
      !slot ||
      !slot.exists ||
      !slot.slotId
    ) {
      return;
    }

    setPendingAction({
      type: "load",
      slotId: slot.slotId,
    });
  }

  function requestDelete(
    slot
  ) {
    if (
      !slot ||
      !slot.exists ||
      !slot.slotId
    ) {
      return;
    }

    setPendingAction({
      type: "delete",
      slotId: slot.slotId,
    });
  }

  function cancelPendingAction() {
    setPendingAction(
      null
    );
  }

  function confirmPendingAction() {
    if (
      !pendingAction ||
      !pendingSlot
    ) {
      setPendingAction(
        null
      );

      return;
    }

    if (
      pendingAction.type ===
        "overwrite"
    ) {
      handleSave(
        pendingSlot.slotId
      );
    }

    if (
      pendingAction.type ===
        "load"
    ) {
      handleLoad(
        pendingSlot.slotId
      );
    }

    if (
      pendingAction.type ===
        "delete"
    ) {
      handleDelete(
        pendingSlot.slotId
      );
    }

    setPendingAction(
      null
    );
  }

  useEffect(() => {
    const focusTimer =
      window.setTimeout(
        () => {
          const preferred =
            safeSlots.find(
              (slot) =>
                slot.slotId ===
                  safeActiveSlot
            ) ||
            safeSlots[0];

          if (preferred) {
            focusSlotAction(
              preferred.slotId,
              0
            );
          }
        },
        0
      );

    function keyDown(event) {
      if (event.repeat) {
        return;
      }

      if (pendingAction) {
        if (
          event.key ===
            "Escape"
        ) {
          event.preventDefault();
          cancelPendingAction();
          return;
        }

        if (
          event.key ===
            "Enter"
        ) {
          event.preventDefault();
          confirmPendingAction();
        }

        return;
      }

      if (
        event.key ===
          "Escape"
      ) {
        event.preventDefault();
        handleClose();
        return;
      }

      const moveUp =
        event.key ===
          "ArrowUp" ||
        event.key ===
          "w" ||
        event.key ===
          "W";

      const moveDown =
        event.key ===
          "ArrowDown" ||
        event.key ===
          "s" ||
        event.key ===
          "S";

      const moveLeft =
        event.key ===
          "ArrowLeft" ||
        event.key ===
          "a" ||
        event.key ===
          "A";

      const moveRight =
        event.key ===
          "ArrowRight" ||
        event.key ===
          "d" ||
        event.key ===
          "D";

      if (
        !moveUp &&
        !moveDown &&
        !moveLeft &&
        !moveRight
      ) {
        return;
      }

      event.preventDefault();

      const slotIds =
        safeSlots.map(
          (slot) =>
            slot.slotId
        );

      if (
        slotIds.length === 0
      ) {
        return;
      }

      const currentSlot =
        slotIds.includes(
          focusedSlotId
        )
          ? focusedSlotId
          : slotIds[0];

      const currentSlotIndex =
        slotIds.indexOf(
          currentSlot
        );

      if (
        moveUp ||
        moveDown
      ) {
        const nextIndex =
          moveDown
            ? (
                currentSlotIndex +
                1
              ) %
              slotIds.length
            : (
                currentSlotIndex -
                1 +
                slotIds.length
              ) %
              slotIds.length;

        focusSlotAction(
          slotIds[
            nextIndex
          ],
          0
        );

        return;
      }

      const buttons =
        getSlotActionButtons(
          currentSlot
        );

      if (
        buttons.length === 0
      ) {
        return;
      }

      const currentButtonIndex =
        buttons.indexOf(
          document.activeElement
        );

      let nextButtonIndex = 0;

      if (
        currentButtonIndex >= 0
      ) {
        nextButtonIndex =
          moveRight
            ? (
                currentButtonIndex +
                1
              ) %
              buttons.length
            : (
                currentButtonIndex -
                1 +
                buttons.length
              ) %
              buttons.length;
      } else if (
        moveLeft
      ) {
        nextButtonIndex =
          buttons.length - 1;
      }

      buttons[
        nextButtonIndex
      ].focus();
    }

    window.addEventListener(
      "keydown",
      keyDown
    );

    return () => {
      window.clearTimeout(
        focusTimer
      );

      window.removeEventListener(
        "keydown",
        keyDown
      );
    };
  }, [
    pendingAction,
    pendingSlot,
    focusedSlotId,
    safeActiveSlot,
    safeSlots,
    handleClose,
  ]);


  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 15000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background:
          "rgba(0,0,0,0.88)",
        padding: 24,
      }}
    >
      <div
        style={{
          width:
            "min(640px, 92vw)",
          padding: 24,
          background:
            "rgba(12,12,14,0.98)",
          border:
            "1px solid rgba(255,255,255,0.18)",
        }}
      >
        <div
          style={{
            marginBottom: 18,
            fontSize: 24,
            letterSpacing:
              "0.08em",
          }}
        >
          {safeMode === "save"
            ? "SAVE"
            : "LOAD"}
        </div>

        <div
          style={{
            display: "grid",
            gap: 10,
          }}
        >
          {safeSlots.map(
            (slot) => (
              <div
                key={
                  slot.slotId
                }
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "1fr auto",
                  gap: 10,
                  alignItems:
                    "center",
                  padding: 14,
                  border:
                    slot.slotId ===
                    safeActiveSlot
                      ? "1px solid rgba(255,255,255,0.55)"
                      : "1px solid rgba(255,255,255,0.14)",
                }}
              >
                <div>
                  <div>
                    SLOT {
                      slot.slotId
                    }
                  </div>

                  <div
                    style={{
                      marginTop: 5,
                      opacity: 0.72,
                      fontSize: 13,
                    }}
                  >
                    {slot.exists
                      ? slot.chapterLabel
                      : "비어 있음"}
                  </div>

                  {slot.savedAt && (
                    <div
                      style={{
                        marginTop: 3,
                        opacity: 0.48,
                        fontSize: 11,
                      }}
                    >
                      {new Date(
                        slot.savedAt
                      ).toLocaleString()}
                    </div>
                  )}
                  
                  {slot.exists && (
                    <div
                      style={{
                        marginTop: 3,
                        opacity: 0.58,
                        fontSize: 11,
                      }}
                    >
                      플레이 시간{" "}
                      {formatPlayTime(
                        slot.playTimeSeconds
                      )}
                    </div>
                  )}
                  
                  {slot.exists && (
                    <div
                      style={{
                        marginTop: 7,
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 10,
                        opacity: 0.66,
                        fontSize: 11,
                      }}
                    >
                      <span>
                        HP {slot.hp}
                      </span>

                      <span>
                        정신력 {slot.sanity}
                      </span>

                      <span>
                        배터리 {slot.battery}
                      </span>
                    </div>
                  )}
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: 7,
                  }}
                >
                  {safeMode ===
                  "save" ? (
                    <button
                      type="button"
                      ref={(node) => {
                        if (
                          !slotActionRefs.current[
                            slot.slotId
                          ]
                        ) {
                          slotActionRefs.current[
                            slot.slotId
                          ] = {};
                        }

                        slotActionRefs.current[
                          slot.slotId
                        ].primary =
                          node;
                      }}
                      onFocus={() =>
                        setFocusedSlotId(
                          slot.slotId
                        )
                      }
                      disabled={
                        pendingAction !==
                        null
                      }
                      onClick={() =>
                        requestSave(
                          slot
                        )
                      }
                    >
                      저장
                    </button>
                  ) : (
                    <button
                      type="button"
                      ref={(node) => {
                        if (
                          !slotActionRefs.current[
                            slot.slotId
                          ]
                        ) {
                          slotActionRefs.current[
                            slot.slotId
                          ] = {};
                        }

                        slotActionRefs.current[
                          slot.slotId
                        ].primary =
                          node;
                      }}
                      onFocus={() =>
                        setFocusedSlotId(
                          slot.slotId
                        )
                      }
                      disabled={
                        !slot.exists ||
                        pendingAction !==
                          null
                      }
                      onClick={() =>
                        requestLoad(
                          slot
                        )
                      }
                    >
                      불러오기
                    </button>
                  )}

                  <button
                    type="button"
                    ref={(node) => {
                      if (
                        !slotActionRefs.current[
                          slot.slotId
                        ]
                      ) {
                        slotActionRefs.current[
                          slot.slotId
                        ] = {};
                      }

                      slotActionRefs.current[
                        slot.slotId
                      ].delete =
                        node;
                    }}
                    onFocus={() =>
                      setFocusedSlotId(
                        slot.slotId
                      )
                    }
                    disabled={
                      !slot.exists ||
                      pendingAction !==
                        null
                    }
                    onClick={() =>
                      requestDelete(
                        slot
                      )
                    }
                  >
                    삭제
                  </button>
                </div>
              </div>
            )
          )}
        </div>

        <div
          style={{
            marginTop: 16,
            opacity: 0.5,
            fontSize: 11,
            textAlign: "center",
            lineHeight: 1.6,
          }}
        >
          ↑↓ / W S 슬롯 이동 · ←→ / A D 동작 이동
          <br />
          Enter 선택 · Esc 닫기
        </div>

        <button
          type="button"
          style={{
            marginTop: 18,
          }}
          disabled={
            pendingAction !==
            null
          }
          onClick={
            handleClose
          }
        >
          닫기
        </button>
      </div>

      {pendingAction &&
        pendingSlot && (
          <div
            style={{
              position:
                "absolute",
              inset: 0,
              zIndex: 15100,
              display: "flex",
              alignItems:
                "center",
              justifyContent:
                "center",
              background:
                "rgba(0,0,0,0.78)",
            }}
          >
            <div
              style={{
                width: 430,
                padding: 26,
                textAlign:
                  "center",
                color: "#eee",
                background:
                  "rgba(12,12,14,0.99)",
                border:
                  "1px solid rgba(255,255,255,0.2)",
                boxShadow:
                  "0 24px 80px rgba(0,0,0,0.68)",
              }}
            >
              <div
                style={{
                  marginBottom:
                    14,
                  fontSize: 22,
                  letterSpacing: 3,
                }}
              >
                {pendingAction.type ===
                "overwrite"
                  ? "저장 덮어쓰기"
                  : pendingAction.type ===
                    "load"
                    ? "저장 데이터 불러오기"
                    : "저장 데이터 삭제"}
              </div>

              <div
                style={{
                  marginBottom:
                    22,
                  opacity: 0.82,
                  lineHeight: 1.7,
                }}
              >
                SLOT {
                  pendingSlot.slotId
                }
                을(를)
                <br />
                {pendingAction.type ===
                "overwrite"
                  ? "현재 진행으로 덮어쓸까요?"
                  : pendingAction.type ===
                    "load"
                    ? "이 슬롯을 불러올까요? 저장하지 않은 현재 진행은 사라질 수 있습니다."
                    : "정말 삭제할까요?"}
              </div>

              <div
                style={{
                  display:
                    "flex",
                  justifyContent:
                    "center",
                  gap: 12,
                }}
              >
                <button
                  type="button"
                  onClick={
                    cancelPendingAction
                  }
                >
                  취소
                </button>

                <button
                  type="button"
                  onClick={
                    confirmPendingAction
                  }
                >
                  {pendingAction.type ===
                  "overwrite"
                    ? "덮어쓰기"
                    : pendingAction.type ===
                      "load"
                      ? "불러오기"
                      : "삭제"}
                </button>
              </div>

              <div
                style={{
                  marginTop: 14,
                  opacity: 0.5,
                  fontSize: 12,
                }}
              >
                Enter 확인 · Esc 취소
              </div>
            </div>
          </div>
        )}
    </div>
  );
}

/* ======================================================
   WARNING
====================================================== */

function WarningScreen({
  onComplete,
}) {
  useEffect(() => {
    const timer =
      setTimeout(
        onComplete,
        5000
      );

    return () => {
      clearTimeout(timer);
    };
  }, [onComplete]);

  return (
    <div className="warning-screen">
      <div className="warning-content">
        <div className="warning-title">
          WARNING
        </div>

        <div className="warning-text">
          본 게임에는 갑작스러운
          연출과 공포 요소가 포함되어
          있습니다.
        </div>

        <div className="warning-sub">
          심약자는 플레이에 주의해 주세요.
        </div>
      </div>
    </div>
  );
}

/* ======================================================
   챕터 타이틀
====================================================== */

function ChapterTitle({
  chapter,
  subtitle,
  duration = 3000,
  reduceFlashing = false,
  onComplete,
}) {
  useEffect(() => {
    const timer =
      setTimeout(
        onComplete,
        duration
      );

    return () => {
      clearTimeout(timer);
    };
  }, [
    duration,
    onComplete,
  ]);

  return (
    <div
      className="chapter-screen"
      style={{
        position: "relative",
        overflow: "hidden",
        background: "#000",
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background:
            "radial-gradient(circle at center, rgba(255,255,255,0.028), transparent 46%)",
          opacity: 0.65,
        }}
      />

      <div
        className="chapter-title"
        style={{
          position: "relative",
          zIndex: 2,
          animation:
            reduceFlashing
              ? "memoryForestChapterTitleReducedV34 1200ms ease-out both"
              : "memoryForestChapterTitleV34 1800ms ease-in-out both",
          textShadow:
            "0 0 18px rgba(255,255,255,0.08)",
          willChange:
            "transform, opacity, filter",
        }}
      >
        {chapter}
      </div>

      {subtitle && (
        <div
          className="chapter-subtitle"
          style={{
            position: "relative",
            zIndex: 2,
            animation:
              "memoryForestChapterSubtitleV34 1500ms ease-out 260ms both",
            letterSpacing:
              "0.08em",
          }}
        >
          {subtitle}
        </div>
      )}

      <style>
        {`
          @keyframes memoryForestChapterTitleV34 {
            0% {
              opacity: 0;
              transform: translateY(5px) scale(0.99);
              filter: blur(4px);
            }

            28% {
              opacity: 1;
              transform: translate(0, 0) scale(1);
              filter: blur(0);
            }

            46% {
              transform: translate(-1px, 0.5px) scale(1.002);
            }

            51% {
              transform: translate(1.2px, -0.5px) scale(0.999);
            }

            56% {
              transform: translate(0, 0) scale(1);
            }

            100% {
              opacity: 1;
              transform: translate(0, 0) scale(1);
              filter: blur(0);
            }
          }

          @keyframes memoryForestChapterTitleReducedV34 {
            from {
              opacity: 0;
              transform: translateY(3px);
            }

            to {
              opacity: 1;
              transform: translateY(0);
            }
          }

          @keyframes memoryForestChapterSubtitleV34 {
            from {
              opacity: 0;
              transform: translateY(6px);
            }

            to {
              opacity: 0.78;
              transform: translateY(0);
            }
          }
        `}
      </style>
    </div>
  );
}

/* ======================================================
   화면 전환
====================================================== */

function StageFadeOverlay({
  duration = 650,
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 12000,
        pointerEvents: "none",
        background: "#000",
        animation: `memoryForestStageFade ${duration}ms ease-out forwards`,
      }}
    >
      <style>
        {`
          @keyframes memoryForestStageFade {
            0% {
              opacity: 1;
            }

            100% {
              opacity: 0;
            }
          }
        `}
      </style>
    </div>
  );
}

/* ======================================================
   PAUSE
====================================================== */

function PauseMenu({
  onResume,
  onSave,
  onSaveLoad,
  onSettings,
  onTitle,
  onQuit,
}) {
  const buttonRefs =
    useRef([]);

  useVerticalMenuNavigation(
    buttonRefs
  );

  const [
    saveMessage,
    setSaveMessage,
  ] = useState("");

  function handleSave() {
    const result =
      onSave();

    setSaveMessage(
      result
        ? "저장되었습니다."
        : "저장에 실패했습니다."
    );

    window.setTimeout(
      () => {
        setSaveMessage("");
      },
      1500
    );
  }

  return (
    <div className="pause-overlay">
      <div className="pause-panel">
        <div className="pause-title">
          PAUSE
        </div>

        <button
          type="button"
          className="pause-button"
          ref={(node) => {
            buttonRefs.current[0] =
              node;
          }}
          onClick={onResume}
        >
          계속하기
        </button>

        <button
          type="button"
          className="pause-button"
          ref={(node) => {
            buttonRefs.current[1] =
              node;
          }}
          onClick={handleSave}
        >
          빠른 저장
        </button>

        <button
          type="button"
          className="pause-button"
          ref={(node) => {
            buttonRefs.current[2] =
              node;
          }}
          onClick={onSaveLoad}
        >
          저장 / 불러오기
        </button>

        <button
          type="button"
          className="pause-button"
          ref={(node) => {
            buttonRefs.current[3] =
              node;
          }}
          onClick={onSettings}
        >
          설정
        </button>

        <button
          type="button"
          className="pause-button"
          ref={(node) => {
            buttonRefs.current[4] =
              node;
          }}
          onClick={onTitle}
        >
          타이틀로
        </button>

        <button
          type="button"
          className="pause-button"
          ref={(node) => {
            buttonRefs.current[5] =
              node;
          }}
          onClick={onQuit}
        >
          게임 종료
        </button>

        {saveMessage && (
          <div className="pause-message">
            {saveMessage}
          </div>
        )}
      </div>
    </div>
  );
}

function NewGameConfirmOverlay({
  onConfirm,
  onCancel,
}) {
  const handleConfirm =
    typeof onConfirm ===
      "function"
      ? onConfirm
      : () => {};

  const handleCancel =
    typeof onCancel ===
      "function"
      ? onCancel
      : () => {};

  useEffect(() => {
    function keyDown(event) {
      if (
        event.repeat
      ) {
        return;
      }

      if (
        event.key ===
          "Escape"
      ) {
        event.preventDefault();

        handleCancel();

        return;
      }

      if (
        event.key ===
          "Enter"
      ) {
        event.preventDefault();

        handleConfirm();
      }
    }

    window.addEventListener(
      "keydown",
      keyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        keyDown
      );
    };
  }, [
    handleConfirm,
    handleCancel,
  ]);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 17000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background:
          "rgba(0,0,0,0.9)",
      }}
    >
      <div
        style={{
          width: 460,
          padding: 28,
          border:
            "1px solid rgba(255,255,255,0.2)",
          background:
            "rgba(12,12,14,0.99)",
          color: "#eee",
          textAlign: "center",
          boxShadow:
            "0 24px 80px rgba(0,0,0,0.68)",
        }}
      >
        <div
          style={{
            marginBottom: 14,
            fontSize: 24,
            letterSpacing: 4,
          }}
        >
          새 게임
        </div>

        <div
          style={{
            marginBottom: 24,
            opacity: 0.82,
            lineHeight: 1.7,
          }}
        >
          저장된 진행 데이터가 있습니다.
          <br />
          새 게임을 시작할까요?
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: 12,
          }}
        >
          <button
            type="button"
            className="pause-button"
            onClick={
              handleCancel
            }
          >
            취소
          </button>

          <button
            type="button"
            className="pause-button"
            onClick={
              handleConfirm
            }
          >
            새 게임 시작
          </button>
        </div>

        <div
          style={{
            marginTop: 16,
            opacity: 0.5,
            fontSize: 12,
          }}
        >
          Enter 시작 · Esc 취소
        </div>
      </div>
    </div>
  );
}

function TitleConfirmOverlay({
  onSaveAndConfirm,
  onConfirmWithoutSave,
  onCancel,
}) {
  const handleSaveAndConfirm =
    typeof onSaveAndConfirm ===
      "function"
      ? onSaveAndConfirm
      : () => {};

  const handleConfirmWithoutSave =
    typeof onConfirmWithoutSave ===
      "function"
      ? onConfirmWithoutSave
      : () => {};

  const handleCancel =
    typeof onCancel ===
      "function"
      ? onCancel
      : () => {};

  useEffect(() => {
    function keyDown(event) {
      if (event.repeat) {
        return;
      }

      if (
        event.key ===
          "Escape"
      ) {
        event.preventDefault();
        handleCancel();
        return;
      }

      if (
        event.key ===
          "Enter"
      ) {
        event.preventDefault();
        handleSaveAndConfirm();
      }
    }

    window.addEventListener(
      "keydown",
      keyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        keyDown
      );
    };
  }, [
    handleSaveAndConfirm,
    handleCancel,
  ]);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 17000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background:
          "rgba(0,0,0,0.9)",
      }}
    >
      <div
        style={{
          width: 500,
          padding: 28,
          border:
            "1px solid rgba(255,255,255,0.2)",
          background:
            "rgba(12,12,14,0.99)",
          color: "#eee",
          textAlign: "center",
          boxShadow:
            "0 24px 80px rgba(0,0,0,0.68)",
        }}
      >
        <div
          style={{
            marginBottom: 14,
            fontSize: 24,
            letterSpacing: 4,
          }}
        >
          타이틀로
        </div>

        <div
          style={{
            marginBottom: 24,
            opacity: 0.82,
            lineHeight: 1.7,
          }}
        >
          타이틀 화면으로 돌아갈까요?
          <br />
          현재 진행을 저장한 뒤 이동할 수 있습니다.
        </div>

        <div
          style={{
            display: "grid",
            gap: 10,
          }}
        >
          <button
            type="button"
            className="pause-button"
            onClick={
              handleSaveAndConfirm
            }
          >
            저장 후 타이틀로
          </button>

          <button
            type="button"
            className="pause-button"
            onClick={
              handleConfirmWithoutSave
            }
          >
            저장하지 않고 타이틀로
          </button>

          <button
            type="button"
            className="pause-button"
            onClick={
              handleCancel
            }
          >
            취소
          </button>
        </div>

        <div
          style={{
            marginTop: 16,
            opacity: 0.5,
            fontSize: 12,
          }}
        >
          Enter 저장 후 이동 · Esc 취소
        </div>
      </div>
    </div>
  );
}

function QuitConfirmOverlay({
  onSaveAndQuit,
  onQuitWithoutSave,
  onCancel,
}) {
  const handleSaveAndQuit =
    typeof onSaveAndQuit ===
      "function"
      ? onSaveAndQuit
      : () => {};

  const handleQuitWithoutSave =
    typeof onQuitWithoutSave ===
      "function"
      ? onQuitWithoutSave
      : () => {};

  const handleCancel =
    typeof onCancel ===
      "function"
      ? onCancel
      : () => {};

  useEffect(() => {
    function keyDown(event) {
      if (
        event.repeat
      ) {
        return;
      }

      if (
        event.key ===
          "Escape"
      ) {
        event.preventDefault();

        handleCancel();

        return;
      }

      if (
        event.key ===
          "Enter"
      ) {
        event.preventDefault();

        handleSaveAndQuit();
      }
    }

    window.addEventListener(
      "keydown",
      keyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        keyDown
      );
    };
  }, [
    handleSaveAndQuit,
    handleCancel,
  ]);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 17000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background:
          "rgba(0,0,0,0.9)",
      }}
    >
      <div
        style={{
          width: 500,
          padding: 28,
          border:
            "1px solid rgba(255,255,255,0.2)",
          background:
            "rgba(12,12,14,0.99)",
          color: "#eee",
          textAlign: "center",
          boxShadow:
            "0 24px 80px rgba(0,0,0,0.68)",
        }}
      >
        <div
          style={{
            marginBottom: 14,
            fontSize: 24,
            letterSpacing: 4,
          }}
        >
          게임 종료
        </div>

        <div
          style={{
            marginBottom: 24,
            opacity: 0.82,
            lineHeight: 1.7,
          }}
        >
          게임을 종료할까요?
          <br />
          플레이 중이라면 저장한 뒤 종료할 수 있습니다.
        </div>

        <div
          style={{
            display: "grid",
            gap: 10,
          }}
        >
          <button
            type="button"
            className="pause-button"
            onClick={
              handleSaveAndQuit
            }
          >
            저장 후 종료
          </button>

          <button
            type="button"
            className="pause-button"
            onClick={
              handleQuitWithoutSave
            }
          >
            저장하지 않고 종료
          </button>

          <button
            type="button"
            className="pause-button"
            onClick={
              handleCancel
            }
          >
            취소
          </button>
        </div>

        <div
          style={{
            marginTop: 16,
            opacity: 0.5,
            fontSize: 12,
          }}
        >
          Enter 저장 후 종료 · Esc 취소
        </div>
      </div>
    </div>
  );
}

/* ======================================================
   SETTINGS
====================================================== */

function SettingsOverlay({
  settings,
  onChange,
  onClose,
  onToggleFullscreen,
  onResetDefaults,
}) {
  const safeSettings =
    normalizeSettings(
      settings
    );

  const handleChange =
    typeof onChange ===
      "function"
      ? onChange
      : () => {};

  const handleClose =
    typeof onClose ===
      "function"
      ? onClose
      : () => {};

  const handleToggleFullscreen =
    typeof onToggleFullscreen ===
      "function"
      ? onToggleFullscreen
      : () => {};

  const handleResetDefaults =
    typeof onResetDefaults ===
      "function"
      ? onResetDefaults
      : () => {};

  const [
    resetConfirmOpen,
    setResetConfirmOpen,
  ] = useState(false);

  const firstSettingControlRef =
    useRef(null);

  const masterPercent =
    Math.round(
      safeSettings.masterVolume *
        100
    );

  const bgmPercent =
    Math.round(
      safeSettings.bgmVolume *
        100
    );

  const sfxPercent =
    Math.round(
      safeSettings.sfxVolume *
        100
    );

  const currentTextSpeed =
    safeSettings.textSpeed;

  useEffect(() => {
    function keyDown(event) {
      if (
        !resetConfirmOpen ||
        event.repeat
      ) {
        return;
      }

      if (
        event.key ===
          "Escape"
      ) {
        event.preventDefault();
        setResetConfirmOpen(false);
        return;
      }

      if (
        event.key ===
          "Enter"
      ) {
        event.preventDefault();
        handleResetDefaults();
        setResetConfirmOpen(false);
      }
    }

    window.addEventListener(
      "keydown",
      keyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        keyDown
      );
    };
  }, [
    resetConfirmOpen,
    handleResetDefaults,
  ]);

  useEffect(() => {
    const focusTimer =
      window.setTimeout(
        () => {
          if (
            !resetConfirmOpen
          ) {
            firstSettingControlRef.current
              ?.focus();
          }
        },
        0
      );

    function keyDown(event) {
      if (
        resetConfirmOpen ||
        event.repeat
      ) {
        return;
      }

      if (
        event.key ===
          "Escape"
      ) {
        event.preventDefault();

        handleClose();
      }
    }

    window.addEventListener(
      "keydown",
      keyDown
    );

    return () => {
      window.clearTimeout(
        focusTimer
      );

      window.removeEventListener(
        "keydown",
        keyDown
      );
    };
  }, [
    resetConfirmOpen,
    handleClose,
  ]);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 13000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background:
          "rgba(0,0,0,0.88)",
      }}
    >
      <div
        style={{
          width:
            "min(520px, calc(100vw - 40px))",
          padding: 28,
          border:
            "1px solid rgba(255,255,255,0.18)",
          background:
            "rgba(12,12,14,0.98)",
          boxShadow:
            "0 24px 80px rgba(0,0,0,0.65)",
          color: "#eee",
        }}
      >
        <div
          style={{
            marginBottom: 28,
            fontSize: 28,
            letterSpacing: 7,
            textAlign: "center",
          }}
        >
          SETTINGS
        </div>

        <label
          style={{
            display: "block",
            marginBottom: 24,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent:
                "space-between",
              marginBottom: 10,
              fontSize: 14,
              letterSpacing: 2,
            }}
          >
            <span>MASTER</span>
            <span>
              {masterPercent}%
            </span>
          </div>

          <input
            ref={
              firstSettingControlRef
            }
            type="range"
            min="0"
            max="100"
            step="1"
            value={masterPercent}
            onChange={(event) =>
              handleChange({
                masterVolume:
                  Number(
                    event.target
                      .value
                  ) / 100,
              })
            }
            style={{
              width: "100%",
            }}
          />
        </label>

        <label
          style={{
            display: "block",
            marginBottom: 24,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent:
                "space-between",
              marginBottom: 10,
              fontSize: 14,
              letterSpacing: 2,
            }}
          >
            <span>BGM</span>
            <span>
              {bgmPercent}%
            </span>
          </div>

          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={bgmPercent}
            onChange={(event) =>
              handleChange({
                bgmVolume:
                  Number(
                    event.target
                      .value
                  ) / 100,
              })
            }
            style={{
              width: "100%",
            }}
          />
        </label>

        <label
          style={{
            display: "block",
            marginBottom: 28,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent:
                "space-between",
              marginBottom: 10,
              fontSize: 14,
              letterSpacing: 2,
            }}
          >
            <span>SFX</span>
            <span>
              {sfxPercent}%
            </span>
          </div>

          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={sfxPercent}
            onChange={(event) =>
              handleChange({
                sfxVolume:
                  Number(
                    event.target
                      .value
                  ) / 100,
              })
            }
            style={{
              width: "100%",
            }}
          />
        </label>

        <div
          style={{
            marginBottom: 28,
          }}
        >
          <div
            style={{
              marginBottom: 10,
              fontSize: 14,
              letterSpacing: 2,
            }}
          >
            대사 속도
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(4, minmax(0, 1fr))",
              gap: 8,
            }}
          >
            {Object.values(
              TEXT_SPEED_OPTIONS
            ).map(
              (option) => (
                <button
                  key={
                    option.id
                  }
                  type="button"
                  className="pause-button"
                  aria-pressed={
                    currentTextSpeed ===
                    option.id
                  }
                  onClick={() =>
                    handleChange({
                      textSpeed:
                        option.id,
                    })
                  }
                  style={{
                    padding:
                      "10px 6px",
                    opacity:
                      currentTextSpeed ===
                      option.id
                        ? 1
                        : 0.58,
                    outline:
                      currentTextSpeed ===
                      option.id
                        ? "1px solid rgba(255,255,255,0.72)"
                        : "none",
                  }}
                >
                  {option.label}
                </button>
              )
            )}
          </div>
        </div>

        <button
          type="button"
          className="pause-button"
          aria-pressed={
            safeSettings.dialogueAutoAdvance
          }
          onClick={() =>
            handleChange({
              dialogueAutoAdvance:
                !safeSettings.dialogueAutoAdvance,
            })
          }
          style={{
            width: "100%",
            marginBottom: 12,
          }}
        >
          대사 자동 진행{" "}
          {safeSettings.dialogueAutoAdvance
            ? "ON"
            : "OFF"}
        </button>

        <button
          type="button"
          className="pause-button"
          aria-pressed={
            safeSettings.reduceFlashing
          }
          onClick={() =>
            handleChange({
              reduceFlashing:
                !safeSettings.reduceFlashing,
            })
          }
          style={{
            width: "100%",
            marginBottom: 12,
          }}
        >
          번쩍임 완화{" "}
          {safeSettings.reduceFlashing
            ? "ON"
            : "OFF"}
        </button>

        <button
          type="button"
          className="pause-button"
          aria-pressed={
            safeSettings.screenShake
          }
          onClick={() =>
            handleChange({
              screenShake:
                !safeSettings.screenShake,
            })
          }
          style={{
            width: "100%",
            marginBottom: 12,
          }}
        >
          화면 흔들림{" "}
          {safeSettings.screenShake
            ? "ON"
            : "OFF"}
        </button>

        <button
          type="button"
          className="pause-button"
          onClick={
            handleToggleFullscreen
          }
          style={{
            width: "100%",
            marginBottom: 12,
          }}
        >
          {safeSettings.fullscreen
            ? "전체화면 해제"
            : "전체화면"}
        </button>

        <div
          style={{
            marginTop: 20,
            marginBottom: 20,
            padding: 16,
            border:
              "1px solid rgba(255,255,255,0.14)",
            background:
              "rgba(255,255,255,0.025)",
          }}
        >
          <div
            style={{
              marginBottom: 12,
              fontSize: 14,
              letterSpacing: 2,
            }}
          >
            조작
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "1fr auto",
              rowGap: 9,
              columnGap: 18,
              fontSize: 13,
              lineHeight: 1.5,
            }}
          >
            <span>이동</span>
            <span>
              W A S D / 방향키
            </span>

            <span>달리기</span>
            <span>Shift</span>

            <span>상호작용 / 대사 진행</span>
            <span>E / Enter</span>

            <span>인벤토리</span>
            <span>I</span>

            <span>손전등</span>
            <span>F</span>

            <span>일시정지 / 뒤로</span>
            <span>Esc</span>

            <span>전체화면 전환</span>
            <span>Alt + Enter</span>
          </div>
        </div>

        <div
          style={{
            marginBottom: 14,
            opacity: 0.5,
            fontSize: 11,
            textAlign: "center",
            lineHeight: 1.6,
          }}
        >
          Tab 항목 이동 · 방향키 값 조절
          <br />
          Enter 선택 · Esc 닫기
        </div>

        <button
          type="button"
          className="pause-button"
          onClick={() =>
            setResetConfirmOpen(
              true
            )
          }
          style={{
            width: "100%",
            marginBottom: 12,
          }}
        >
          설정 초기화
        </button>

        <button
          type="button"
          className="pause-button"
          onClick={handleClose}
          style={{
            width: "100%",
          }}
        >
          닫기
        </button>

        {resetConfirmOpen && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 13100,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background:
                "rgba(0,0,0,0.82)",
            }}
          >
            <div
              style={{
                width: 420,
                padding: 26,
                textAlign: "center",
                color: "#eee",
                background:
                  "rgba(12,12,14,0.995)",
                border:
                  "1px solid rgba(255,255,255,0.2)",
              }}
            >
              <div
                style={{
                  marginBottom: 14,
                  fontSize: 22,
                  letterSpacing: 3,
                }}
              >
                설정 초기화
              </div>

              <div
                style={{
                  marginBottom: 22,
                  opacity: 0.82,
                  lineHeight: 1.7,
                }}
              >
                모든 설정을 기본값으로 되돌릴까요?
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  gap: 12,
                }}
              >
                <button
                  type="button"
                  className="pause-button"
                  onClick={() =>
                    setResetConfirmOpen(
                      false
                    )
                  }
                >
                  취소
                </button>

                <button
                  type="button"
                  className="pause-button"
                  onClick={() => {
                    handleResetDefaults();
                    setResetConfirmOpen(false);
                  }}
                >
                  초기화
                </button>
              </div>

              <div
                style={{
                  marginTop: 14,
                  opacity: 0.5,
                  fontSize: 12,
                }}
              >
                Enter 초기화 · Esc 취소
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ======================================================
   GAME OVER
====================================================== */

function GameOver({
  hasSave,
  onRetry,
  onRestart,
  onTitle,
}) {
  return (
    <div
      className="game-over"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 12000,
      }}
    >
      <div className="game-over-title">
        GAME OVER
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 10,
          width: 240,
        }}
      >
        {hasSave ? (
          <button
            type="button"
            className="retry-button"
            onClick={onRetry}
          >
            마지막 저장 불러오기
          </button>
        ) : (
          <button
            type="button"
            className="retry-button"
            onClick={onRestart}
          >
            처음부터 다시 시작
          </button>
        )}

        <button
          type="button"
          className="retry-button"
          onClick={onTitle}
        >
          타이틀로
        </button>
      </div>
    </div>
  );
}

/* ======================================================
   숲 데이터
====================================================== */

const FOREST_COLLISIONS = [
  {
    id: "top",
    x: 0,
    y: 0,
    width: 1280,
    height: 80,
  },

  {
    id: "bottom",
    x: 0,
    y: 650,
    width: 1280,
    height: 70,
  },

  {
    id: "tree1",
    x: 260,
    y: 100,
    width: 130,
    height: 200,
  },

  {
    id: "tree2",
    x: 470,
    y: 390,
    width: 145,
    height: 190,
  },

  {
    id: "tree3",
    x: 720,
    y: 120,
    width: 150,
    height: 210,
  },

  {
    id: "tree4",
    x: 960,
    y: 390,
    width: 145,
    height: 190,
  },
];

/* ======================================================
   숲 추격전
====================================================== */

function ForestChase({
  paused,
  screenShakeEnabled = true,
  onEscape,
}) {
  const initialPlayer = {
    x: 90,
    y: 500,
  };

  const initialEnemy = {
    x: 15,
    y: 510,
  };

  const [
    playerPosition,
    setPlayerPosition,
  ] = useState(
    initialPlayer
  );

  const [
    enemyPosition,
    setEnemyPosition,
  ] = useState(
    initialEnemy
  );

  const [
    direction,
    setDirection,
  ] = useState(
    "right"
  );

  const [
    moving,
    setMoving,
  ] = useState(false);

  const [
    running,
    setRunning,
  ] = useState(false);

  const [
    gameOver,
    setGameOver,
  ] = useState(false);

  const playerRef =
    useRef(initialPlayer);

  const enemyRef =
    useRef(initialEnemy);

  const keysRef =
    useRef({});

  const animationRef =
    useRef(null);

  const previousTimeRef =
    useRef(null);

  const escapedRef =
    useRef(false);

  function collidesAt(
    x,
    y
  ) {
    const hitbox =
      getPlayerHitbox({
        x,
        y,
      });

    return FOREST_COLLISIONS.some(
      (collision) =>
        overlap(
          hitbox,
          collision
        )
    );
  }

  function retry() {
    const player = {
      x: 90,
      y: 500,
    };

    const enemy = {
      x: 15,
      y: 510,
    };

    playerRef.current =
      player;

    enemyRef.current =
      enemy;

    setPlayerPosition(player);
    setEnemyPosition(enemy);

    keysRef.current = {};

    escapedRef.current = false;
    previousTimeRef.current = null;

    setDirection("right");
    setMoving(false);
    setRunning(false);
    setGameOver(false);
  }

  useEffect(() => {
    function keyDown(event) {
      const key =
        event.key.toLowerCase();

      if (
        [
          "w",
          "a",
          "s",
          "d",
          "arrowup",
          "arrowdown",
          "arrowleft",
          "arrowright",
          "shift",
        ].includes(key)
      ) {
        event.preventDefault();
      }

      keysRef.current[key] =
        true;
    }

    function keyUp(event) {
      keysRef.current[
        event.key.toLowerCase()
      ] = false;
    }

    function blur() {
      keysRef.current = {};
      setMoving(false);
      setRunning(false);
    }

    window.addEventListener(
      "keydown",
      keyDown
    );

    window.addEventListener(
      "keyup",
      keyUp
    );

    window.addEventListener(
      "blur",
      blur
    );

    return () => {
      window.removeEventListener(
        "keydown",
        keyDown
      );

      window.removeEventListener(
        "keyup",
        keyUp
      );

      window.removeEventListener(
        "blur",
        blur
      );
    };
  }, []);

  useEffect(() => {
    if (
      paused ||
      gameOver
    ) {
      keysRef.current = {};

      setMoving(false);
      setRunning(false);

      return undefined;
    }

    function loop(time) {
      if (
        previousTimeRef.current ===
        null
      ) {
        previousTimeRef.current =
          time;
      }

      let delta =
        (
          time -
          previousTimeRef.current
        ) / 1000;

      previousTimeRef.current =
        time;

      delta =
        Math.min(
          delta,
          0.05
        );

      const keys =
        keysRef.current;

      let moveX = 0;
      let moveY = 0;

      if (
        keys.w ||
        keys.arrowup
      ) {
        moveY -= 1;
      }

      if (
        keys.s ||
        keys.arrowdown
      ) {
        moveY += 1;
      }

      if (
        keys.a ||
        keys.arrowleft
      ) {
        moveX -= 1;
      }

      if (
        keys.d ||
        keys.arrowright
      ) {
        moveX += 1;
      }

      if (
        moveX !== 0 &&
        moveY !== 0
      ) {
        moveX *=
          Math.SQRT1_2;

        moveY *=
          Math.SQRT1_2;
      }

      const isMoving =
        moveX !== 0 ||
        moveY !== 0;

      const isRunning =
        isMoving &&
        (
          keys.shift === true
        );

      setMoving(isMoving);
      setRunning(isRunning);

      if (isMoving) {
        if (
          Math.abs(moveX) >
          Math.abs(moveY)
        ) {
          setDirection(
            moveX > 0
              ? "right"
              : "left"
          );
        } else {
          setDirection(
            moveY > 0
              ? "down"
              : "up"
          );
        }

        const current =
          playerRef.current;

        const moveSpeed =
          PLAYER.speed *
          (
            isRunning
              ? 1.45
              : 1
          );

        let nextX =
          current.x;

        let nextY =
          current.y;

        const proposedX =
          current.x +
          moveX *
            moveSpeed *
            delta;

        if (
          !collidesAt(
            proposedX,
            current.y
          )
        ) {
          nextX =
            proposedX;
        }

        const proposedY =
          current.y +
          moveY *
            moveSpeed *
            delta;

        if (
          !collidesAt(
            nextX,
            proposedY
          )
        ) {
          nextY =
            proposedY;
        }

        nextX =
          Math.max(
            0,
            Math.min(
              GAME_WIDTH -
                PLAYER.width,
              nextX
            )
          );

        nextY =
          Math.max(
            0,
            Math.min(
              GAME_HEIGHT -
                PLAYER.height,
              nextY
            )
          );

        const next = {
          x: nextX,
          y: nextY,
        };

        playerRef.current =
          next;

        setPlayerPosition(
          next
        );
      }

      const currentEnemy =
        enemyRef.current;

      const currentPlayer =
        playerRef.current;

      const dx =
        currentPlayer.x -
        currentEnemy.x;

      const dy =
        currentPlayer.y -
        currentEnemy.y;

      const length =
        Math.sqrt(
          dx * dx +
          dy * dy
        );

      if (length > 0) {
        const nextEnemy = {
          x:
            currentEnemy.x +
            (dx / length) *
              ENEMY.speed *
              delta,

          y:
            currentEnemy.y +
            (dy / length) *
              ENEMY.speed *
              delta,
        };

        enemyRef.current =
          nextEnemy;

        setEnemyPosition(
          nextEnemy
        );
      }

      const enemyHitbox = {
        x:
          enemyRef.current.x +
          8,

        y:
          enemyRef.current.y +
          18,

        width:
          ENEMY.width -
          16,

        height:
          ENEMY.height -
          22,
      };

      if (
        overlap(
          getPlayerHitbox(
            playerRef.current
          ),
          enemyHitbox
        )
      ) {
        setGameOver(true);
        setMoving(false);
        setRunning(false);

        return;
      }

      if (
        playerRef.current.x >
          1200 &&
        !escapedRef.current
      ) {
        escapedRef.current =
          true;

        setMoving(false);
        setRunning(false);

        onEscape();

        return;
      }

      animationRef.current =
        requestAnimationFrame(
          loop
        );
    }

    previousTimeRef.current =
      null;

    animationRef.current =
      requestAnimationFrame(
        loop
      );

    return () => {
      if (
        animationRef.current
      ) {
        cancelAnimationFrame(
          animationRef.current
        );
      }

      previousTimeRef.current =
        null;
    };
  }, [
    paused,
    gameOver,
    onEscape,
  ]);

  if (gameOver) {
    return (
      <GameOver
        onRetry={retry}
      />
    );
  }

  const enemyDistance =
    getDistance(
      playerPosition,
      enemyPosition
    );

  const danger =
    Math.max(
      0,
      Math.min(
        1,
        1 -
          enemyDistance /
            400
      )
    );

  const shakeStrength =
    screenShakeEnabled
      ? danger * 4.5
      : 0;

  const cameraX =
    danger > 0.18
      ? Math.sin(
          performance.now() /
            28
        ) *
        shakeStrength
      : 0;

  const cameraY =
    danger > 0.18
      ? Math.cos(
          performance.now() /
            34
        ) *
        shakeStrength *
        0.65
      : 0;

  return (
    <div className="game-root">
      <div className="game-frame">
        <div
          className="forest-map"
          style={{
            transform:
              `translate(${cameraX}px, ${cameraY}px)`,
            transformOrigin:
              "center center",
          }}
        >
          <div
            className="danger-overlay"
            style={{
              opacity:
                danger * 0.62,
            }}
          />

          <div
            aria-hidden="true"
            style={{
              position:
                "absolute",
              inset: 0,
              zIndex: 71,
              pointerEvents:
                "none",
              boxShadow:
                `inset 0 0 ${90 + danger * 110}px rgba(0,0,0,${0.34 + danger * 0.36})`,
              opacity:
                0.75 +
                danger * 0.25,
            }}
          />

          {FOREST_COLLISIONS.map(
            (collision) => {
              if (
                collision.id ===
                  "top" ||
                collision.id ===
                  "bottom"
              ) {
                return null;
              }

              return (
                <div
                  key={
                    collision.id
                  }
                  className="forest-tree"
                  style={{
                    left:
                      collision.x,

                    top:
                      collision.y,

                    width:
                      collision.width,

                    height:
                      collision.height,
                  }}
                />
              );
            }
          )}

          <div
            className="enemy"
            style={{
              left:
                enemyPosition.x,

              top:
                enemyPosition.y,

              transform:
                `scale(${1 + danger * 0.08})`,
            }}
          >
            ?
          </div>

          <div
            className={
              `player player-${direction}` +
              (
                moving
                  ? " player-moving"
                  : ""
              ) +
              (
                running
                  ? " player-running"
                  : ""
              )
            }
            style={{
              left:
                playerPosition.x,

              top:
                playerPosition.y,

              filter:
                running
                  ? "brightness(1.08)"
                  : "none",
            }}
          >
            <div className="player-body">
              수진
            </div>
          </div>

          <div className="forest-exit">
            탈출
          </div>

          <div
            className="chase-message"
            style={{
              opacity:
                0.58 +
                danger * 0.42,
              transform:
                `translateX(-50%) scale(${1 + danger * 0.035})`,
            }}
          >
            도망쳐.
          </div>

          <div className="controls">
            WASD / 방향키 이동 · SHIFT 달리기 · ESC 메뉴
          </div>

          {danger > 0.58 && (
            <div
              aria-hidden="true"
              style={{
                position:
                  "absolute",
                inset: 0,
                zIndex: 72,
                pointerEvents:
                  "none",
                border:
                  `${Math.max(
                    1,
                    Math.round(
                      danger * 5
                    )
                  )}px solid rgba(90,0,0,${danger * 0.18})`,
                filter:
                  `blur(${danger * 0.45}px)`,
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/* ======================================================
   공통 DialogueBox
====================================================== */

function normalizeDialogueSpeaker(
  value,
  fallback = "수진"
) {
  return (
    typeof value ===
      "string" &&
    value.trim().length > 0
  )
    ? value
    : fallback;
}

function normalizeDialogueLineTime(
  value,
  fallback
) {
  if (
    value === undefined ||
    value === null ||
    (
      typeof value ===
        "string" &&
      value.trim().length ===
        0
    )
  ) {
    return fallback;
  }

  const number =
    Number(value);

  return (
    Number.isFinite(number) &&
    number >= 0
  )
    ? number
    : fallback;
}

function normalizeDialogueLines(
  lines,
  fallbackSpeaker = "수진",
  fallbackTypingSpeedMs = 28,
  fallbackAutoAdvanceMs = 0
) {
  if (!Array.isArray(lines)) {
    return [];
  }

  const safeFallbackSpeaker =
    normalizeDialogueSpeaker(
      fallbackSpeaker,
      "수진"
    );

  const safeFallbackTypingSpeedMs =
    normalizeDialogueLineTime(
      fallbackTypingSpeedMs,
      28
    );

  const safeFallbackAutoAdvanceMs =
    normalizeDialogueLineTime(
      fallbackAutoAdvanceMs,
      0
    );

  return lines
    .map(
      (entry) => {
        if (
          typeof entry ===
          "string"
        ) {
          return {
            text: entry,
            speaker:
              safeFallbackSpeaker,
            typingSpeedMs:
              safeFallbackTypingSpeedMs,
            autoAdvanceMs:
              safeFallbackAutoAdvanceMs,
          };
        }

        if (
          !entry ||
          typeof entry !==
            "object" ||
          Array.isArray(
            entry
          )
        ) {
          return null;
        }

        return {
          text:
            typeof entry.text ===
            "string"
              ? entry.text
              : "",

          speaker:
            normalizeDialogueSpeaker(
              entry.speaker,
              safeFallbackSpeaker
            ),

          typingSpeedMs:
            normalizeDialogueLineTime(
              entry.typingSpeedMs,
              safeFallbackTypingSpeedMs
            ),

          autoAdvanceMs:
            normalizeDialogueLineTime(
              entry.autoAdvanceMs,
              safeFallbackAutoAdvanceMs
            ),
        };
      }
    )
    .filter(Boolean);
}

function normalizeDialogueAutoModeDelay(
  value,
  fallback = 1500
) {
  const fallbackNumber =
    Number(fallback);

  const safeFallback =
    Number.isFinite(
      fallbackNumber
    ) &&
    fallbackNumber > 0
      ? Math.max(
          250,
          fallbackNumber
        )
      : 1500;

  if (
    value === undefined ||
    value === null ||
    (
      typeof value ===
        "string" &&
      value.trim().length ===
        0
    )
  ) {
    return safeFallback;
  }

  const number =
    Number(value);

  return (
    Number.isFinite(number) &&
    number > 0
  )
    ? Math.max(
        250,
        number
      )
    : safeFallback;
}

function DialogueBox({
  dialogueId = "",
  speaker = "수진",
  lines,
  choices = [],
  typingSpeedMs = 28,
  autoAdvanceMs = 0,
  autoMode = false,
  autoModeDelayMs = 1500,
  onComplete,
  onChoice,
}) {
  const normalizedLines =
    useMemo(
      () =>
        normalizeDialogueLines(
          lines,
          speaker,
          typingSpeedMs,
          autoAdvanceMs
        ),
      [
        lines,
        speaker,
        typingSpeedMs,
        autoAdvanceMs,
      ]
    );

  const normalizedChoices =
    useMemo(
      () =>
        normalizeDialogueChoicesData(
          choices
        ),
      [
        choices,
      ]
    );

  const [
    lineIndex,
    setLineIndex,
  ] = useState(0);

  const [
    visibleText,
    setVisibleText,
  ] = useState("");

  const [
    typing,
    setTyping,
  ] = useState(true);

  const [
    choosing,
    setChoosing,
  ] = useState(false);

  const [
    choiceLocked,
    setChoiceLocked,
  ] = useState(false);

  const textIndexRef =
    useRef(0);

  const autoAdvanceTimerRef =
    useRef(null);

  const currentLine =
    normalizedLines[
      lineIndex
    ] || {
      text: "",
      speaker:
        normalizeDialogueSpeaker(
          speaker,
          "수진"
        ),
      typingSpeedMs,
      autoAdvanceMs: 0,
    };

  const line =
    currentLine.text;

  const effectiveAutoAdvanceMs =
    currentLine.autoAdvanceMs > 0
      ? currentLine.autoAdvanceMs
      : autoMode
        ? normalizeDialogueAutoModeDelay(
            autoModeDelayMs,
            1500
          )
        : 0;

  const clearAutoAdvanceTimer =
    useCallback(() => {
      if (
        autoAdvanceTimerRef.current
      ) {
        clearTimeout(
          autoAdvanceTimerRef.current
        );

        autoAdvanceTimerRef.current =
          null;
      }
    }, []);

  useEffect(() => {
    clearAutoAdvanceTimer();

    setLineIndex(0);
    setVisibleText("");
    setTyping(true);
    setChoosing(false);
    setChoiceLocked(false);
    textIndexRef.current = 0;
  }, [
    dialogueId,
    clearAutoAdvanceTimer,
  ]);

  useEffect(() => {
    clearAutoAdvanceTimer();

    if (
      normalizedLines.length ===
      0
    ) {
      setTyping(false);

      const timer =
        window.setTimeout(
          () => {
            onComplete?.();
          },
          0
        );

      return () => {
        clearTimeout(timer);
      };
    }

    textIndexRef.current = 0;

    setVisibleText("");
    setTyping(true);
    setChoosing(false);
    setChoiceLocked(false);

    if (
      line.length === 0
    ) {
      setTyping(false);

      return undefined;
    }

    const requestedSpeed =
      Number(
        currentLine
          .typingSpeedMs
      );

    if (
      Number.isFinite(
        requestedSpeed
      ) &&
      requestedSpeed <= 0
    ) {
      textIndexRef.current =
        line.length;

      setVisibleText(
        line
      );

      setTyping(false);

      return undefined;
    }

    const speed =
      Math.max(
        1,
        requestedSpeed || 1
      );

    const timer =
      window.setInterval(
        () => {
          textIndexRef.current += 1;

          setVisibleText(
            line.slice(
              0,
              textIndexRef.current
            )
          );

          if (
            textIndexRef.current >=
            line.length
          ) {
            window.clearInterval(
              timer
            );

            setTyping(false);
          }
        },
        speed
      );

    return () => {
      window.clearInterval(
        timer
      );
    };
  }, [
    line,
    lineIndex,
    normalizedLines.length,
    currentLine.typingSpeedMs,
    onComplete,
    clearAutoAdvanceTimer,
  ]);

  const chooseOption =
    useCallback(
      (choice) => {
        if (
          !choosing ||
          choiceLocked ||
          !choice
        ) {
          return false;
        }

        setChoiceLocked(true);

        const handled =
          onChoice?.(
            choice
          );

        if (
          handled ===
            false
        ) {
          setChoiceLocked(
            false
          );

          return false;
        }

        return true;
      },
      [
        choosing,
        choiceLocked,
        onChoice,
      ]
    );

  const advance =
    useCallback(() => {
      clearAutoAdvanceTimer();

      if (choosing) {
        return;
      }

      if (typing) {
        textIndexRef.current =
          line.length;

        setVisibleText(
          line
        );

        setTyping(false);

        return;
      }

      if (
        lineIndex + 1 >=
        normalizedLines.length
      ) {
        if (
          normalizedChoices.length >
            0
        ) {
          setChoosing(true);

          return;
        }

        onComplete?.();

        return;
      }

      setLineIndex(
        (previous) =>
          previous + 1
      );
    }, [
      choosing,
      typing,
      line,
      lineIndex,
      normalizedLines.length,
      normalizedChoices,
      onComplete,
      clearAutoAdvanceTimer,
    ]);

  useEffect(() => {
    clearAutoAdvanceTimer();

    if (
      typing ||
      choosing ||
      normalizedLines.length ===
        0 ||
      effectiveAutoAdvanceMs <=
        0
    ) {
      return undefined;
    }

    autoAdvanceTimerRef.current =
      window.setTimeout(
        () => {
          autoAdvanceTimerRef.current =
            null;

          advance();
        },
        effectiveAutoAdvanceMs
      );

    return () => {
      clearAutoAdvanceTimer();
    };
  }, [
    typing,
    choosing,
    lineIndex,
    normalizedLines.length,
    effectiveAutoAdvanceMs,
    advance,
    clearAutoAdvanceTimer,
  ]);

  useEffect(() => {
    function keyDown(event) {
      if (choosing) {
        const number =
          Number(event.key);

        if (
          Number.isInteger(
            number
          ) &&
          number >= 1 &&
          number <=
            normalizedChoices.length
        ) {
          event.preventDefault();

          chooseOption(
            normalizedChoices[
              number - 1
            ]
          );
        }

        return;
      }

      if (
        event.key.toLowerCase() ===
          "e" ||
        event.key ===
          "Enter"
      ) {
        event.preventDefault();

        advance();
      }
    }

    window.addEventListener(
      "keydown",
      keyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        keyDown
      );
    };
  }, [
    choosing,
    normalizedChoices,
    chooseOption,
    advance,
  ]);

  useEffect(() => {
    return () => {
      clearAutoAdvanceTimer();
    };
  }, [
    clearAutoAdvanceTimer,
  ]);

  return (
    <div
      className="dialogue-box"
      onClick={
        choosing
          ? undefined
          : advance
      }
    >
      <div className="dialogue-name">
        {
          currentLine.speaker ||
          speaker
        }
      </div>

      <div className="dialogue-text">
        {visibleText}
      </div>

      {choosing && (
        <div
          style={{
            display: "grid",
            gap: 8,
            marginTop: 14,
          }}
        >
          {normalizedChoices.map(
            (
              choice,
              index
            ) => (
              <button
                type="button"
                key={
                  choice.id
                }
                disabled={
                  choiceLocked
                }
                className="menu-button"
                style={{
                  width: "100%",
                  textAlign:
                    "left",
                  padding:
                    "10px 12px",
                }}
                onClick={(
                  event
                ) => {
                  event
                    .stopPropagation();

                  chooseOption(
                    choice
                  );
                }}
              >
                {index + 1}.{" "}
                {choice.label}
              </button>
            )
          )}
        </div>
      )}

      {!typing &&
        !choosing && (
        <div className="dialogue-next">
          {currentLine
            .autoAdvanceMs >
          0
            ? "AUTO"
            : "E"}
        </div>
      )}
    </div>
  );
}

/* ======================================================
   아이템 상세
====================================================== */

function ItemDetail({
  item,
  onClose,
}) {
  const itemId =
    getInventoryEntryId(
      item
    );

  const canonicalItem =
    itemId
      ? getItemDefinition(
          itemId,
          {
            includeDevelopment:
              ENABLE_DEV_ITEMS,
          }
        )
      : null;

  if (!canonicalItem) {
    return null;
  }

  const handleClose =
    typeof onClose ===
      "function"
      ? onClose
      : () => {};

  return (
    <div className="item-detail-overlay">
      <div className="item-detail-box">
        <div className="item-detail-name">
          {canonicalItem.name}
        </div>

        <div className="item-detail-type">
          {getItemTypeLabel(
            canonicalItem
          )}

          {[
            "diary",
            "memory",
          ].includes(
            canonicalItem.type
          ) &&
          canonicalItem.pageNumber &&
          canonicalItem.pageTotal
            ? ` · ${canonicalItem.pageNumber}/${canonicalItem.pageTotal}`
            : ""}
        </div>

        <div className="item-detail-description">
          {canonicalItem.description}
        </div>

        <button
          type="button"
          className="item-detail-close"
          onClick={
            handleClose
          }
        >
          닫기
        </button>
      </div>
    </div>
  );
}

/* ======================================================
   집 데이터
====================================================== */

const HOUSE_STATIC_COLLISIONS = [
  {
    id: "wall_top",
    x: 0,
    y: 0,
    width: 1280,
    height: 55,
  },

  {
    id: "wall_bottom",
    x: 0,
    y: 665,
    width: 1280,
    height: 55,
  },

  {
    id: "wall_left",
    x: 0,
    y: 0,
    width: 55,
    height: 720,
  },

  {
    id: "wall_right",
    x: 1225,
    y: 0,
    width: 55,
    height: 720,
  },

  {
    id: "table",
    x: 460,
    y: 295,
    width: 240,
    height: 110,
  },

  {
    id: "sofa",
    x: 150,
    y: 145,
    width: 250,
    height: 95,
  },

  {
    id: "cabinet",
    x: 805,
    y: 100,
    width: 175,
    height: 90,
  },

  {
    id: "bed",
    x: 770,
    y: 480,
    width: 280,
    height: 120,
  },
];

const HOUSE_INTERACTIONS = [
  {
    id: "family_photo",

    type: "dialogue",

    x: 500,
    y: 255,

    width: 55,
    height: 35,

    lines: [
      "낡은 사진이다.",
      "사진 한쪽이 심하게 긁혀 있다.",
      "누군가 일부러 얼굴을 지운 것처럼 보인다.",
    ],
  },

  {
    id: "desk_note",

    type: "dialogue",

    x: 580,
    y: 310,

    width: 70,
    height: 60,

    lines: [
      "종이에는 번진 글씨가 남아 있다.",
      "지금은 내용을 제대로 읽을 수 없다.",
    ],
  },

  {
    id: "storage_key_pickup",

    type: "item",

    itemId:
      "house_storage_key",

    x: 855,
    y: 205,

    width: 34,
    height: 34,
  },

  {
    id: "storage_door",

    type: "door",

    requirements: [
      {
        type: "item",
        id: "house_storage_key",
      },
    ],

    x: 1090,
    y: 260,

    width: 75,
    height: 165,
  },

  {
    id: "storage_note",

    type: "item",

    itemId:
      "old_note",

    requiresDoor:
      "storage_door",

    x: 1120,
    y: 465,

    width: 34,
    height: 34,
  },
];

function DirectionalFlashlight({
  active,
  battery,
  position,
  direction,
  reduceFlashing = false,
}) {
  const safeBattery =
    Math.max(
      0,
      Math.min(
        100,
        Number(battery) || 0
      )
    );

  const playerCenterX =
    position.x +
    PLAYER.width / 2;

  const playerCenterY =
    position.y +
    PLAYER.height / 2;

  const directionOffset = {
    up: {
      x: 0,
      y: -135,
      rotation: -90,
    },

    down: {
      x: 0,
      y: 135,
      rotation: 90,
    },

    left: {
      x: -135,
      y: 0,
      rotation: 180,
    },

    right: {
      x: 135,
      y: 0,
      rotation: 0,
    },
  }[
    direction
  ] || {
    x: 0,
    y: 135,
    rotation: 90,
  };

  const focusX =
    playerCenterX +
    directionOffset.x;

  const focusY =
    playerCenterY +
    directionOffset.y;

  const lowBattery =
    safeBattery <= 20;

  if (!active) {
    return (
      <div
        aria-hidden="true"
        style={{
          position:
            "absolute",
          inset: 0,
          zIndex: 420,
          pointerEvents:
            "none",
          background:
            "rgba(0,0,0,0.34)",
        }}
      />
    );
  }

  return (
    <>
      <div
        aria-hidden="true"
        style={{
          position:
            "absolute",
          inset: 0,
          zIndex: 420,
          pointerEvents:
            "none",
          background:
            `radial-gradient(circle 190px at ${focusX}px ${focusY}px, rgba(0,0,0,0.06) 0%, rgba(0,0,0,0.22) 42%, rgba(0,0,0,0.72) 100%)`,
          animation:
            lowBattery &&
            !reduceFlashing
              ? "memoryForestFlashlightFlicker 1.15s steps(2, end) infinite"
              : "none",
        }}
      />

      <div
        aria-hidden="true"
        style={{
          position:
            "absolute",

          left:
            playerCenterX,

          top:
            playerCenterY,

          width: 330,
          height: 170,

          zIndex: 421,

          pointerEvents:
            "none",

          transformOrigin:
            "0 50%",

          transform:
            `translateY(-50%) rotate(${directionOffset.rotation}deg)`,

          clipPath:
            "polygon(0 42%, 100% 0, 100% 100%, 0 58%)",

          background:
            "linear-gradient(90deg, rgba(255,248,220,0.22), rgba(255,248,220,0.07) 58%, transparent 100%)",

          filter:
            "blur(2px)",

          opacity:
            lowBattery
              ? 0.72
              : 1,

          animation:
            lowBattery &&
            !reduceFlashing
              ? "memoryForestFlashlightBeamFlicker 0.9s steps(2, end) infinite"
              : "none",
        }}
      />

      {lowBattery &&
        !reduceFlashing && (
        <style>
          {`
            @keyframes memoryForestFlashlightFlicker {
              0%, 18%, 22%, 62%, 68%, 100% {
                opacity: 1;
              }

              20%, 65% {
                opacity: 0.78;
              }
            }

            @keyframes memoryForestFlashlightBeamFlicker {
              0%, 16%, 20%, 58%, 63%, 100% {
                opacity: 0.72;
              }

              18%, 60% {
                opacity: 0.28;
              }
            }
          `}
        </style>
      )}
    </>
  );
}

function getInteractionPromptLabel(
  interaction,
  {
    hidden = false,
    opened = false,
  } = {}
) {
  if (!interaction) {
    return "";
  }

  if (
    interaction.type ===
    "hide"
  ) {
    return hidden
      ? "나오기"
      : "숨기";
  }

  if (
    interaction.type ===
    "puzzle"
  ) {
    return "퍼즐";
  }

  if (
    interaction.type ===
    "door"
  ) {
    return opened
      ? "확인"
      : "문 열기";
  }

  if (
    interaction.type ===
    "install"
  ) {
    return "설치";
  }

  if (
    interaction.type ===
    "transition"
  ) {
    return "이동";
  }

  if (
    interaction.type ===
    "checkpoint"
  ) {
    return "저장";
  }

  if (
    interaction.type ===
    "chapterEnd"
  ) {
    return "챕터 완료";
  }

  if (
    interaction.type ===
    "item"
  ) {
    return "줍기";
  }

  if (
    interaction.type ===
    "cutscene"
  ) {
    return "이벤트";
  }

  if (
    interaction.type ===
    "ending"
  ) {
    return "엔딩 판정";
  }

  return "조사";
}

function InteractionPrompt({
  interaction,
  hidden = false,
  opened = false,
}) {
  if (!interaction) {
    return null;
  }

  const label =
    getInteractionPromptLabel(
      interaction,
      {
        hidden,
        opened,
      }
    );

  if (!label) {
    return null;
  }

  return (
    <div
      className="interaction-hint"
      role="status"
      aria-live="polite"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "7px 10px",
        border:
          "1px solid rgba(255,255,255,0.18)",
        borderRadius: 3,
        background:
          "rgba(5,5,7,0.84)",
        boxShadow:
          "0 8px 26px rgba(0,0,0,0.32)",
        backdropFilter:
          "blur(3px)",
        pointerEvents: "none",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          minWidth: 22,
          height: 22,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          border:
            "1px solid rgba(255,255,255,0.3)",
          borderRadius: 3,
          background:
            "rgba(255,255,255,0.06)",
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: 0,
        }}
      >
        E
      </span>

      <span>
        {label}
      </span>
    </div>
  );
}

function InteractionFeedback({
  message,
  kind = "info",
}) {
  if (!message) {
    return null;
  }

  const palette = {
    info: {
      border: "rgba(220,220,220,0.28)",
      background: "rgba(8,8,10,0.9)",
      accent: "rgba(235,235,235,0.84)",
    },
    success: {
      border: "rgba(205,220,205,0.32)",
      background: "rgba(8,12,9,0.92)",
      accent: "rgba(226,240,226,0.9)",
    },
    warning: {
      border: "rgba(224,194,170,0.34)",
      background: "rgba(15,10,8,0.93)",
      accent: "rgba(242,215,192,0.92)",
    },
    item: {
      border: "rgba(210,205,180,0.34)",
      background: "rgba(12,11,8,0.93)",
      accent: "rgba(238,230,194,0.94)",
    },
  };

  const colors =
    palette[kind] ||
    palette.info;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: "absolute",
        left: "50%",
        bottom: 92,
        zIndex: 7800,
        minWidth: 220,
        maxWidth: "min(620px, calc(100% - 64px))",
        padding: "11px 18px",
        transform: "translateX(-50%)",
        border: `1px solid ${colors.border}`,
        borderRadius: 3,
        background: colors.background,
        color: colors.accent,
        boxShadow: "0 10px 38px rgba(0,0,0,0.48)",
        backdropFilter: "blur(4px)",
        fontSize: 14,
        lineHeight: 1.5,
        letterSpacing: "0.035em",
        textAlign: "center",
        pointerEvents: "none",
        animation: "memoryForestInteractionFeedbackV33 180ms ease-out",
      }}
    >
      {message}

      <style>
        {`
          @keyframes memoryForestInteractionFeedbackV33 {
            from {
              opacity: 0;
              transform: translate(-50%, 6px);
            }

            to {
              opacity: 1;
              transform: translate(-50%, 0);
            }
          }
        `}
      </style>
    </div>
  );
}

/* ======================================================
   집
====================================================== */

function HouseScene({
  inventory,
  collectedItems,
  collectibles,
  doorStates,
  gameFlags,
  flashlightOn,
  battery,
  dialogueTypingSpeedMs,
  dialogueAutoAdvance = false,
  reduceFlashing = false,

  paused,

  onCollectItem,
  onOpenDoor,
  onSetFlag,
  onPrologueComplete,
}) {
  const initialPosition = {
    x: 90,
    y: 530,
  };

  const [
    position,
    setPosition,
  ] = useState(
    initialPosition
  );

  const positionRef =
    useRef(
      initialPosition
    );

  const [
    direction,
    setDirection,
  ] = useState("right");

  const [
    moving,
    setMoving,
  ] = useState(false);

  const [
    running,
    setRunning,
  ] = useState(false);

  const [
    nearbyInteraction,
    setNearbyInteraction,
  ] = useState(null);

  const [
    activeDialogue,
    setActiveDialogue,
  ] = useState(null);

  const [
    selectedItem,
    setSelectedItem,
  ] = useState(null);

  const [
    message,
    setMessage,
  ] = useState(
    "숲을 빠져나왔다."
  );

  const [
    messageKind,
    setMessageKind,
  ] = useState("info");

  const keysRef =
    useRef({});

  const eLockRef =
    useRef(false);

  const animationRef =
    useRef(null);

  const previousTimeRef =
    useRef(null);

  const messageTimerRef =
    useRef(null);

  const completeTimerRef =
    useRef(null);

  const dynamicCollisions =
    useMemo(() => {
      const collisions = [
        ...HOUSE_STATIC_COLLISIONS,
      ];

      const door =
        HOUSE_INTERACTIONS.find(
          (interaction) =>
            interaction.id ===
            "storage_door"
        );

      const opened =
        doorStates
          .storage_door
          ?.opened === true;

      if (
        door &&
        !opened
      ) {
        collisions.push({
          id:
            "storage_door_collision",

          x: door.x,
          y: door.y,

          width:
            door.width,

          height:
            door.height,
        });
      }

      return collisions;
    }, [doorStates]);

  function showMessage(
    text,
    kind = "info"
  ) {
    setMessage(text);
    setMessageKind(kind);

    if (
      messageTimerRef.current
    ) {
      clearTimeout(
        messageTimerRef.current
      );
    }

    messageTimerRef.current =
      window.setTimeout(
        () => {
          setMessage("");
        },
        2600
      );
  }

  function collidesAt(
    x,
    y
  ) {
    const hitbox =
      getPlayerHitbox({
        x,
        y,
      });

    return dynamicCollisions.some(
      (collision) =>
        overlap(
          hitbox,
          collision
        )
    );
  }

  function interactionAvailable(
    interaction
  ) {
    if (
      interaction.type ===
        "item" &&
      collectedItems[
        interaction.id
      ]
    ) {
      return false;
    }

    if (
      interaction.requiresDoor
    ) {
      const opened =
        doorStates[
          interaction.requiresDoor
        ]?.opened === true;

      if (!opened) {
        return false;
      }
    }

    return true;
  }

  function findNearestInteraction() {
    const playerCenter = {
      x:
        positionRef.current.x +
        PLAYER.width / 2,

      y:
        positionRef.current.y +
        PLAYER.height / 2,
    };

    let nearest = null;
    let nearestDistance =
      Infinity;

    for (
      const interaction
      of HOUSE_INTERACTIONS
    ) {
      if (
        !interactionAvailable(
          interaction
        )
      ) {
        continue;
      }

      const center = {
        x:
          interaction.x +
          interaction.width / 2,

        y:
          interaction.y +
          interaction.height / 2,
      };

      const distance =
        getDistance(
          playerCenter,
          center
        );

      if (
        distance < 100 &&
        distance <
          nearestDistance
      ) {
        nearest =
          interaction;

        nearestDistance =
          distance;
      }
    }

    return nearest;
  }

  function requirementsMet(
    requirements = []
  ) {
    return evaluateRequirements(
      requirements,
      {
        inventory,
        gameFlags,
        doorStates,
        collectibles,
      }
    );
  }

  function getLockedDoorMessage(
    target
  ) {
    return createMissingRequirementMessage(
      target?.requirements,
      {
        inventory,
        gameFlags,
        doorStates,
        collectibles,
      },
      target?.lockedMessage ||
        "문이 잠겨 있다."
    );
  }

  function interact() {
    if (
      paused ||
      activeDialogue ||
      selectedItem
    ) {
      return;
    }

    const target =
      findNearestInteraction();

    if (!target) {
      return;
    }

    const targetRequirements =
      Array.isArray(
        target.requirements
      )
        ? target.requirements
        : [];

    if (
      target.type !==
        "door" &&
      targetRequirements.length >
        0 &&
      !requirementsMet(
        targetRequirements
      )
    ) {
      showMessage(
        createInteractionRequirementMessage(
          target,
          {
            inventory,
            gameFlags,
            doorStates,
            collectibles,
          },
          "아직 사용할 수 없다."
        ),
        "warning"
      );

      return;
    }

    if (
      target.type ===
      "dialogue"
    ) {
      setActiveDialogue({
        id:
          target.id,

        speaker:
          target.speaker ||
          "수진",

        lines:
          target.lines,

        typingSpeedMs:
          Number.isFinite(
            target.typingSpeedMs
          )
            ? Math.max(
                0,
                target.typingSpeedMs
              )
            : dialogueTypingSpeedMs,

        autoAdvanceMs:
          Number.isFinite(
            target.autoAdvanceMs
          )
            ? Math.max(
                0,
                target.autoAdvanceMs
              )
            : 0,
      });

      return;
    }

    if (
      target.type ===
      "item"
    ) {
      const item =
        getItemDefinition(target.itemId);

      if (!item) {
        showMessage(
          "아이템 데이터를 찾을 수 없습니다."
        );

        return;
      }

      const collected =
        onCollectItem(
          target.id,
          item
        );

      if (!collected) {
        return;
      }

      showMessage(
        `${item.name} 획득`,
        "item"
      );

      setSelectedItem(
        item
      );

      return;
    }

    if (
      target.type ===
      "door"
    ) {
      if (
        !isValidMapIdentifier(
          target.id
        )
      ) {
        showMessage(
          "문 데이터를 찾을 수 없습니다.",
          "warning"
        );

        return;
      }

      const opened =
        doorStates[
          target.id
        ]?.opened === true;

      if (opened) {
        showMessage(
          "이미 열린 문이다.",
          "info"
        );

        return;
      }

      if (
        !requirementsMet(
          target.requirements
        )
      ) {
        showMessage(
          getLockedDoorMessage(
            target
          ),
          "warning"
        );

        return;
      }

      const openedNow =
        onOpenDoor(
          target.id
        );

      if (!openedNow) {
        return;
      }

      showMessage(
        target.openedMessage ||
          "문을 열었다.",
        "success"
      );
    }
  }

  function closeDialogue() {
    if (!activeDialogue) {
      return;
    }

    onSetFlag(
      `seen_${activeDialogue.id}`,
      true
    );

    setActiveDialogue(null);
  }

  useEffect(() => {
    function keyDown(event) {
      const key =
        event.key.toLowerCase();

      if (
        [
          "w",
          "a",
          "s",
          "d",
          "arrowup",
          "arrowdown",
          "arrowleft",
          "arrowright",
          "shift",
          "e",
        ].includes(key)
      ) {
        event.preventDefault();
      }

      if (
        paused ||
        activeDialogue ||
        selectedItem
      ) {
        return;
      }

      if (
        key === "e" &&
        !eLockRef.current
      ) {
        eLockRef.current =
          true;

        interact();
      }

      keysRef.current[
        key
      ] = true;
    }

    function keyUp(event) {
      const key =
        event.key.toLowerCase();

      if (
        key === "e"
      ) {
        eLockRef.current =
          false;
      }

      keysRef.current[
        key
      ] = false;
    }

    function blur() {
      keysRef.current = {};
      eLockRef.current = false;
      setMoving(false);
      setRunning(false);
    }

    window.addEventListener(
      "keydown",
      keyDown
    );

    window.addEventListener(
      "keyup",
      keyUp
    );

    window.addEventListener(
      "blur",
      blur
    );

    return () => {
      window.removeEventListener(
        "keydown",
        keyDown
      );

      window.removeEventListener(
        "keyup",
        keyUp
      );

      window.removeEventListener(
        "blur",
        blur
      );
    };
  }, [
    paused,
    activeDialogue,
    selectedItem,
    inventory,
    collectedItems,
    doorStates,
  ]);

  useEffect(() => {
    if (paused) {
      keysRef.current = {};
      setMoving(false);
      setRunning(false);

      return undefined;
    }

    function loop(time) {
      if (
        previousTimeRef.current ===
        null
      ) {
        previousTimeRef.current =
          time;
      }

      let delta =
        (
          time -
          previousTimeRef.current
        ) / 1000;

      previousTimeRef.current =
        time;

      delta =
        Math.min(
          delta,
          0.05
        );

      if (
        activeDialogue ||
        selectedItem
      ) {
        setMoving(false);
        setRunning(false);

        animationRef.current =
          requestAnimationFrame(
            loop
          );

        return;
      }

      const keys =
        keysRef.current;

      let moveX = 0;
      let moveY = 0;

      if (
        keys.w ||
        keys.arrowup
      ) {
        moveY -= 1;
      }

      if (
        keys.s ||
        keys.arrowdown
      ) {
        moveY += 1;
      }

      if (
        keys.a ||
        keys.arrowleft
      ) {
        moveX -= 1;
      }

      if (
        keys.d ||
        keys.arrowright
      ) {
        moveX += 1;
      }

      if (
        moveX !== 0 &&
        moveY !== 0
      ) {
        moveX *=
          Math.SQRT1_2;

        moveY *=
          Math.SQRT1_2;
      }

      const isMoving =
        moveX !== 0 ||
        moveY !== 0;

      const isRunning =
        isMoving &&
        keys.shift === true;

      setMoving(isMoving);
      setRunning(isRunning);

      if (isMoving) {
        if (
          Math.abs(moveX) >
          Math.abs(moveY)
        ) {
          setDirection(
            moveX > 0
              ? "right"
              : "left"
          );
        } else {
          setDirection(
            moveY > 0
              ? "down"
              : "up"
          );
        }

        const current =
          positionRef.current;

        const moveSpeed =
          PLAYER.speed *
          (
            isRunning
              ? 1.35
              : 1
          );

        let nextX =
          current.x;

        let nextY =
          current.y;

        const proposedX =
          current.x +
          moveX *
            moveSpeed *
            delta;

        if (
          !collidesAt(
            proposedX,
            current.y
          )
        ) {
          nextX =
            proposedX;
        }

        const proposedY =
          current.y +
          moveY *
            moveSpeed *
            delta;

        if (
          !collidesAt(
            nextX,
            proposedY
          )
        ) {
          nextY =
            proposedY;
        }

        nextX =
          Math.max(
            0,
            Math.min(
              GAME_WIDTH -
                PLAYER.width,
              nextX
            )
          );

        nextY =
          Math.max(
            0,
            Math.min(
              GAME_HEIGHT -
                PLAYER.height,
              nextY
            )
          );

        const next = {
          x: nextX,
          y: nextY,
        };

        positionRef.current =
          next;

        setPosition(next);
      }

      setNearbyInteraction(
        findNearestInteraction()
      );

      animationRef.current =
        requestAnimationFrame(
          loop
        );
    }

    previousTimeRef.current =
      null;

    animationRef.current =
      requestAnimationFrame(
        loop
      );

    return () => {
      if (
        animationRef.current
      ) {
        cancelAnimationFrame(
          animationRef.current
        );
      }

      previousTimeRef.current =
        null;
    };
  }, [
    paused,
    dynamicCollisions,
    activeDialogue,
    selectedItem,
    collectedItems,
    doorStates,
  ]);

  useEffect(() => {
    const completed =
      gameFlags
        .seen_family_photo ===
        true &&
      gameFlags
        .seen_desk_note ===
        true &&
      collectedItems
        .storage_key_pickup ===
        true &&
      doorStates
        .storage_door
        ?.opened ===
        true &&
      collectedItems
        .storage_note ===
        true;

    if (
      completed &&
      !gameFlags
        .prologue_house_complete
    ) {
      onSetFlag(
        "prologue_house_complete",
        true
      );

      showMessage(
        "집 안에서 필요한 단서를 확인했다."
      );

      completeTimerRef.current =
        window.setTimeout(
          () => {
            onPrologueComplete();
          },
          2800
        );
    }

    return () => {
      if (
        completeTimerRef.current
      ) {
        clearTimeout(
          completeTimerRef.current
        );
      }
    };
  }, [
    gameFlags,
    collectedItems,
    doorStates,
    onSetFlag,
    onPrologueComplete,
  ]);

  const storageDoorOpened =
    doorStates
      .storage_door
      ?.opened === true;


  return (
    <div className="game-root">
      <div className="game-frame">
        <div className="house-map">
          <div className="house-wall-top" />
          <div className="house-wall-bottom" />
          <div className="house-wall-left" />
          <div className="house-wall-right" />

          <div className="house-sofa">
            소파
          </div>

          <div className="house-table">
            <div className="photo-object">
              사진
            </div>

            <div className="paper-object">
              종이
            </div>
          </div>

          <div className="house-cabinet">
            서랍장
          </div>

          <div className="house-bed">
            침대
          </div>

          {!collectedItems
            .storage_key_pickup && (
            <div className="key-pickup">
              🔑
            </div>
          )}

          {storageDoorOpened &&
            !collectedItems
              .storage_note && (
              <div className="note-pickup">
                ?
              </div>
            )}

          <div
            className={
              storageDoorOpened
                ? "storage-door storage-door-open"
                : "storage-door storage-door-closed"
            }
          />

          <div
            className={
              `player player-${direction}` +
              (
                moving
                  ? " player-moving"
                  : ""
              ) +
              (
                running
                  ? " player-running"
                  : ""
              )
            }
            style={{
              left:
                position.x,

              top:
                position.y,

              filter:
                running
                  ? "brightness(1.06)"
                  : "none",
            }}
          >
            <div className="player-body">
              수진
            </div>
          </div>

          <DirectionalFlashlight
            active={
              flashlightOn
            }

            battery={
              battery
            }

            position={
              position
            }

            direction={
              direction
            }

            reduceFlashing={
              reduceFlashing
            }
          />


          {nearbyInteraction &&
            !activeDialogue &&
            !selectedItem &&
            !paused && (
              <InteractionPrompt
                interaction={
                  nearbyInteraction
                }

                opened={
                  nearbyInteraction
                    .type ===
                    "door" &&
                  doorStates[
                    nearbyInteraction.id
                  ]?.opened === true
                }
              />
            )}

          {message &&
            !activeDialogue &&
            !selectedItem && (
              <InteractionFeedback
                message={message}
                kind={messageKind}
              />
            )}

          <div className="controls">
            WASD / 방향키 이동 · E 조사 · ESC 메뉴
          </div>

          {activeDialogue &&
            !paused && (
              <DialogueBox
                dialogueId={
                  activeDialogue.id
                }

                speaker={
                  activeDialogue.speaker ||
                  "수진"
                }

                lines={
                  activeDialogue.lines
                }

                typingSpeedMs={
                  activeDialogue.typingSpeedMs ??
                  dialogueTypingSpeedMs
                }

                autoAdvanceMs={
                  activeDialogue.autoAdvanceMs ??
                  0
                }

                autoMode={
                  dialogueAutoAdvance
                }

                onComplete={
                  closeDialogue
                }
              />
            )}

          {selectedItem &&
            !paused && (
              <ItemDetail
                item={
                  selectedItem
                }

                onClose={() =>
                  setSelectedItem(
                    null
                  )
                }
              />
            )}
        </div>
      </div>
    </div>
  );
}

/* ======================================================
   공통 인벤토리
====================================================== */

function InventoryPanel({
  inventory,
  collectibles,
  onSelectItem,
}) {
  const safeInventory =
    Array.isArray(
      inventory
    )
      ? inventory
          .map((entry) => {
            const itemId =
              getInventoryEntryId(
                entry
              );

            if (!itemId) {
              return null;
            }

            return getItemDefinition(
              itemId,
              {
                includeDevelopment:
                  ENABLE_DEV_ITEMS,
              }
            );
          })
          .filter(Boolean)
      : [];

  const safeCollectibles =
    normalizeCollectibleState(
      collectibles
    );

  const [
    activeCategory,
    setActiveCategory,
  ] = useState("all");

  const categoryButtonRefs =
    useRef({});

  const itemButtonRefs =
    useRef({});

  const availableCategories =
    useMemo(() => {
      const seen =
        new Set();

      for (
        const item
        of safeInventory
      ) {
        if (
          item?.type &&
          ITEM_TYPE_DEFINITIONS[
            item.type
          ]
        ) {
          seen.add(
            item.type
          );
        }
      }

      return [
        {
          id: "all",
          label: "전체",
        },

        ...Object.values(
          ITEM_TYPE_DEFINITIONS
        ).filter(
          (definition) =>
            seen.has(
              definition.id
            )
        ),
      ];
    }, [
      safeInventory,
    ]);

  const visibleInventory =
    useMemo(
      () =>
        activeCategory ===
          "all"
          ? safeInventory
          : safeInventory.filter(
              (item) =>
                item.type ===
                activeCategory
            ),
      [
        safeInventory,
        activeCategory,
      ]
    );

  useEffect(() => {
    if (
      activeCategory ===
        "all"
    ) {
      return;
    }

    const stillAvailable =
      availableCategories.some(
        (category) =>
          category.id ===
            activeCategory
      );

    if (
      !stillAvailable
    ) {
      setActiveCategory(
        "all"
      );
    }
  }, [
    activeCategory,
    availableCategories,
  ]);

  useEffect(() => {
    const focusTimer =
      window.setTimeout(
        () => {
          const firstItem =
            visibleInventory[0];

          if (
            firstItem &&
            itemButtonRefs.current[
              firstItem.id
            ]
          ) {
            itemButtonRefs.current[
              firstItem.id
            ].focus();

            return;
          }

          categoryButtonRefs.current[
            activeCategory
          ]?.focus();
        },
        0
      );

    function keyDown(event) {
      if (event.repeat) {
        return;
      }

      const key =
        event.key;

      const moveLeft =
        key === "ArrowLeft" ||
        key === "a" ||
        key === "A";

      const moveRight =
        key === "ArrowRight" ||
        key === "d" ||
        key === "D";

      const moveUp =
        key === "ArrowUp" ||
        key === "w" ||
        key === "W";

      const moveDown =
        key === "ArrowDown" ||
        key === "s" ||
        key === "S";

      if (
        !moveLeft &&
        !moveRight &&
        !moveUp &&
        !moveDown
      ) {
        return;
      }

      event.preventDefault();

      if (
        moveLeft ||
        moveRight
      ) {
        if (
          availableCategories.length ===
            0
        ) {
          return;
        }

        const currentIndex =
          Math.max(
            0,
            availableCategories.findIndex(
              (category) =>
                category.id ===
                activeCategory
            )
          );

        const nextIndex =
          moveRight
            ? (
                currentIndex + 1
              ) %
              availableCategories.length
            : (
                currentIndex -
                1 +
                availableCategories.length
              ) %
              availableCategories.length;

        const nextCategory =
          availableCategories[
            nextIndex
          ];

        setActiveCategory(
          nextCategory.id
        );

        window.setTimeout(
          () => {
            categoryButtonRefs.current[
              nextCategory.id
            ]?.focus();
          },
          0
        );

        return;
      }

      if (
        visibleInventory.length ===
          0
      ) {
        return;
      }

      const visibleButtons =
        visibleInventory
          .map(
            (item) =>
              itemButtonRefs.current[
                item.id
              ]
          )
          .filter(Boolean);

      if (
        visibleButtons.length ===
          0
      ) {
        return;
      }

      const currentIndex =
        visibleButtons.indexOf(
          document.activeElement
        );

      let nextIndex = 0;

      if (
        currentIndex >= 0
      ) {
        nextIndex =
          moveDown
            ? (
                currentIndex + 1
              ) %
              visibleButtons.length
            : (
                currentIndex -
                1 +
                visibleButtons.length
              ) %
              visibleButtons.length;
      } else if (
        moveUp
      ) {
        nextIndex =
          visibleButtons.length - 1;
      }

      visibleButtons[
        nextIndex
      ].focus();
    }

    window.addEventListener(
      "keydown",
      keyDown
    );

    return () => {
      window.clearTimeout(
        focusTimer
      );

      window.removeEventListener(
        "keydown",
        keyDown
      );
    };
  }, [
    activeCategory,
    availableCategories,
    visibleInventory,
  ]);

  const jeonginDiaryProgress =
    getCollectibleProgress(
      safeCollectibles,
      "jeongin_diary"
    );

  const hwaseonDiaryProgress =
    getCollectibleProgress(
      safeCollectibles,
      "hwaseon_diary"
    );

  const generalMemoryProgress =
    getCollectibleProgress(
      safeCollectibles,
      "general_memory"
    );

  const hiddenMemoryProgress =
    getCollectibleProgress(
      safeCollectibles,
      "hidden_memory"
    );

  const handleSelectItem =
    typeof onSelectItem ===
      "function"
      ? onSelectItem
      : () => {};

  return (
    <div
      className="inventory"
      role="dialog"
      aria-modal="true"
      aria-label="인벤토리"
    >
      <div className="inventory-title">
        인벤토리
      </div>

      {availableCategories.length >
        1 && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 6,
            marginBottom: 12,
          }}
        >
          {availableCategories.map(
            (category) => {
              const selected =
                activeCategory ===
                category.id;

              const count =
                category.id ===
                  "all"
                  ? safeInventory.length
                  : safeInventory.filter(
                      (item) =>
                        item.type ===
                        category.id
                    ).length;

              return (
                <button
                  key={
                    category.id
                  }
                  ref={(node) => {
                    categoryButtonRefs.current[
                      category.id
                    ] = node;
                  }}
                  type="button"
                  className="inventory-item-button"
                  aria-pressed={
                    selected
                  }
                  onClick={() =>
                    setActiveCategory(
                      category.id
                    )
                  }
                  style={{
                    opacity:
                      selected
                        ? 1
                        : 0.56,
                    outline:
                      selected
                        ? "1px solid rgba(255,255,255,0.6)"
                        : "none",
                    padding:
                      "7px 9px",
                    fontSize: 11,
                  }}
                >
                  {category.label}{" "}
                  {count}
                </button>
              );
            }
          )}
        </div>
      )}

      <div
        style={{
          marginBottom: 12,
          padding: "10px 12px",
          border:
            "1px solid rgba(255,255,255,0.1)",
          fontSize: 12,
          lineHeight: 1.7,
          opacity: 0.72,
        }}
      >
        <div>
          정인의 일기{" "}
          {jeonginDiaryProgress.collected}/
          {jeonginDiaryProgress.total}
        </div>

        <div>
          화선의 일기{" "}
          {hwaseonDiaryProgress.collected}/
          {hwaseonDiaryProgress.total}
        </div>

        <div>
          기억 조각{" "}
          {generalMemoryProgress.collected}/
          {generalMemoryProgress.total}
        </div>

        <div>
          숨겨진 기억 조각{" "}
          {hiddenMemoryProgress.collected}/
          {hiddenMemoryProgress.total}
        </div>
      </div>

      <div
        style={{
          marginBottom: 10,
          opacity: 0.48,
          fontSize: 11,
          textAlign: "center",
          lineHeight: 1.6,
        }}
      >
        ←→ / A D 분류 이동 · ↑↓ / W S 아이템 이동
        <br />
        Enter 확인 · I / Esc 닫기
      </div>

      {safeInventory.length ===
      0 ? (
        <div className="inventory-empty">
          비어 있음
        </div>
      ) : visibleInventory.length ===
        0 ? (
        <div className="inventory-empty">
          이 분류에는 아이템이 없습니다.
        </div>
      ) : (
        visibleInventory.map(
          (item) => (
            <button
              type="button"
              key={
                item.id
              }
              ref={(node) => {
                itemButtonRefs.current[
                  item.id
                ] = node;
              }}
              className="inventory-item-button"
              onClick={() =>
                handleSelectItem(
                  item
                )
              }
            >
              {item.name}
            </button>
          )
        )
      )}
    </div>
  );
}

/* ======================================================
   프롤로그 종료
====================================================== */

function PrologueComplete({
  onNext,
}) {
  return (
    <div className="prologue-complete-screen">
      <div className="prologue-complete-small">
        PROLOGUE
      </div>

      <div className="prologue-complete-title">
        END
      </div>

      <button
        type="button"
        className="continue-button"
        onClick={onNext}
      >
        계속
      </button>
    </div>
  );
}

/* ======================================================
   CHAPTER 공통 테스트 데이터

   주의:
   아래 데이터는 실제 챕터1 스토리가 아니라
   시스템 동작 확인용 개발 데이터다.
====================================================== */

/* ======================================================
   공통 퍼즐 데이터
   실제 스토리 퍼즐은 같은 형식의 데이터로 교체
====================================================== */

const PRODUCTION_PUZZLES = {
  science_wiring: {
    id: "science_wiring",
    group: "science_room",
    type: "wiring",
    title: "배선 퍼즐",
    solvedFlag:
      "science_wiring_solved",
    ready: false,
  },

  science_black_liquid: {
    id:
      "science_black_liquid",
    group: "science_room",
    type: "liquid",
    title: "검은 액체 퍼즐",
    solvedFlag:
      "science_black_liquid_solved",
    ready: false,
  },

  music_piano_tuning: {
    id:
      "music_piano_tuning",
    group: "music_room",
    type: "piano_tuning",
    title: "피아노 조율",
    solvedFlag:
      "music_piano_tuning_solved",
    ready: false,
  },

  music_sheet_music: {
    id:
      "music_sheet_music",
    group: "music_room",
    type: "sheet_music",
    title: "악보 퍼즐",
    solvedFlag:
      "music_sheet_music_solved",
    ready: false,
  },

  art_statue_reconstruction: {
    id:
      "art_statue_reconstruction",
    group: "art_room",
    type:
      "statue_reconstruction",
    title: "조각상 복원",
    solvedFlag:
      "art_statue_reconstruction_solved",
    ready: false,
  },

  library_forbidden_book: {
    id:
      "library_forbidden_book",
    group: "library",
    type: "forbidden_book",
    title: "금서 퍼즐",
    solvedFlag:
      "library_forbidden_book_solved",
    ready: false,
  },

  locker_hide_and_seek: {
    id:
      "locker_hide_and_seek",
    group: "locker_storage",
    type: "hide_and_seek",
    title: "진새리 숨바꼭질",
    solvedFlag:
      "locker_hide_and_seek_complete",
    ready: false,
  },
};

const DEV_PUZZLES = {
  chapter1_sequence_test: {
    id:
      "chapter1_sequence_test",

    group:
      "development",

    type:
      "sequence",

    title:
      "개발용 순서 퍼즐",

    prompt:
      "정해진 순서대로 기호를 선택한다.",

    options: [
      "○",
      "△",
      "□",
      "◇",
    ],

    solution: [
      "△",
      "○",
      "◇",
      "□",
    ],

    solvedFlag:
      "chapter1_sequence_test_solved",

    ready: true,

    developmentOnly: true,
  },
};

const ENABLE_DEV_PUZZLES = false;

const PUZZLES = {
  ...PRODUCTION_PUZZLES,

  ...(ENABLE_DEV_PUZZLES
    ? DEV_PUZZLES
    : {}),
};

function isValidPuzzleDefinition(
  puzzle,
  expectedId = null
) {
  if (
    !puzzle ||
    typeof puzzle !==
      "object" ||
    Array.isArray(
      puzzle
    ) ||
    !isValidMapIdentifier(
      puzzle.id
    ) ||
    (
      expectedId !==
        null &&
      (
        !isValidMapIdentifier(
          expectedId
        ) ||
        puzzle.id !==
          expectedId
      )
    ) ||
    !isValidMapIdentifier(
      puzzle.group
    ) ||
    !isValidMapIdentifier(
      puzzle.type
    ) ||
    !isValidRequiredDisplayText(
      puzzle.title
    ) ||
    !isValidMapIdentifier(
      puzzle.solvedFlag
    ) ||
    typeof puzzle.ready !==
      "boolean" ||
    (
      puzzle.showAttemptCount !==
        undefined &&
      typeof puzzle.showAttemptCount !==
        "boolean"
    ) ||
    (
      puzzle.hintText !==
        undefined &&
      (
        typeof puzzle.hintText !==
          "string" ||
        puzzle.hintText.trim()
          .length === 0
      )
    ) ||
    (
      puzzle.hintAfterAttempts !==
        undefined &&
      (
        !Number.isInteger(
          Number(
            puzzle.hintAfterAttempts
          )
        ) ||
        Number(
          puzzle.hintAfterAttempts
        ) < 1 ||
        Number(
          puzzle.hintAfterAttempts
        ) > 99
      )
    ) ||
    (
      puzzle.hintAfterAttempts !==
        undefined &&
      puzzle.hintText ===
        undefined
    )
  ) {
    return false;
  }

  return true;
}

function getPuzzleDefinition(
  puzzleId,
  {
    includeDevelopment = false,
  } = {}
) {
  if (
    !isValidMapIdentifier(
      puzzleId
    )
  ) {
    return null;
  }

  if (
    Object.prototype
      .hasOwnProperty.call(
        PRODUCTION_PUZZLES,
        puzzleId
      )
  ) {
    const puzzle =
      PRODUCTION_PUZZLES[
        puzzleId
      ];

    return isValidPuzzleDefinition(
      puzzle,
      puzzleId
    )
      ? puzzle
      : null;
  }

  if (
    includeDevelopment &&
    Object.prototype
      .hasOwnProperty.call(
        DEV_PUZZLES,
        puzzleId
      )
  ) {
    const puzzle =
      DEV_PUZZLES[
        puzzleId
      ];

    return isValidPuzzleDefinition(
      puzzle,
      puzzleId
    )
      ? puzzle
      : null;
  }

  return null;
}

function normalizePuzzleFlagState(
  gameFlags
) {
  if (
    !gameFlags ||
    typeof gameFlags !==
      "object" ||
    Array.isArray(
      gameFlags
    )
  ) {
    return {};
  }

  return gameFlags;
}

function isPuzzleSolved(
  gameFlags,
  puzzleId
) {
  const puzzle =
    getPuzzleDefinition(
      puzzleId,
      {
        includeDevelopment: true,
      }
    );

  if (!puzzle) {
    return false;
  }

  const safeGameFlags =
    normalizeGameFlagsRecord(
      normalizePuzzleFlagState(
        gameFlags
      )
    );

  return (
    safeGameFlags[
      puzzle.solvedFlag
    ] === true
  );
}

function getPuzzleGroupProgress(
  gameFlags,
  groupId
) {
  if (
    !isValidMapIdentifier(
      groupId
    )
  ) {
    return {
      solved: 0,
      total: 0,
      complete: false,
    };
  }

  const safeGameFlags =
    normalizeGameFlagsRecord(
      normalizePuzzleFlagState(
        gameFlags
      )
    );

  const puzzles =
    Object.values(
      PRODUCTION_PUZZLES
    ).filter(
      (puzzle) =>
        isValidPuzzleDefinition(
          puzzle
        ) &&
        puzzle.group ===
          groupId
    );

  const solved =
    puzzles.filter(
      (puzzle) =>
        safeGameFlags[
          puzzle.solvedFlag
        ] === true
    ).length;

  return {
    solved,
    total:
      puzzles.length,
    complete:
      puzzles.length > 0 &&
      solved >=
        puzzles.length,
  };
}

function createPuzzleInteraction({
  id,
  puzzleId,
  x,
  y,
  width,
  height,
} = {}) {
  if (
    !isValidMapIdentifier(
      id
    ) ||
    !isValidMapIdentifier(
      puzzleId
    )
  ) {
    return null;
  }

  const puzzle =
    getPuzzleDefinition(
      puzzleId,
      {
        includeDevelopment: true,
      }
    );

  if (!puzzle) {
    return null;
  }

  const normalizedRect =
    normalizeMapRectEntry({
      id,
      x,
      y,
      width,
      height,
    });

  if (!normalizedRect) {
    return null;
  }

  return {
    ...normalizedRect,
    type: "puzzle",
    puzzleId:
      puzzle.id,
  };
}


const ENDING_TARGET_TOTAL = 5;

const PRODUCTION_HIDDEN_CHAPTER_DEFINITIONS = [
  {
    id:
      "chapter26_1",

    chapter:
      "CHAPTER 26-1",

    title:
      "진선 히든",

    enabled: false,

    unlockConditions:
      null,
  },
  {
    id:
      "chapter26_2",

    chapter:
      "CHAPTER 26-2",

    title:
      "진새리 히든 「그을린 머리핀」",

    enabled: false,

    unlockConditions:
      null,
  },
];

const DEV_HIDDEN_UNLOCK_DEFINITIONS = [
  {
    id:
      "dev_hidden_left",

    chapter:
      "DEV HIDDEN A",

    title:
      "개발용 히든 해금 A",

    enabled: true,

    unlockConditions: [
      {
        type:
          "endingSeen",

        id:
          "dev_ending_left",
      },
      {
        type:
          "flag",

        id:
          "test_b_choice_result",

        equals:
          "left",
      },
    ],
  },
  {
    id:
      "dev_hidden_right",

    chapter:
      "DEV HIDDEN B",

    title:
      "개발용 히든 해금 B",

    enabled: true,

    unlockConditions: [
      {
        type:
          "endingSeen",

        id:
          "dev_ending_right",
      },
      {
        type:
          "flag",

        id:
          "test_b_choice_result",

        equals:
          "right",
      },
    ],
  },
];

const PRODUCTION_ENDING_DEFINITIONS = [
  // 1탄 엔딩은 총 5개.
  // 이름과 조건이 확정된 엔딩만 여기에 등록한다.
];

const DEV_ENDING_DEFINITIONS = [
  {
    id:
      "dev_ending_left",

    title:
      "개발용 엔딩 A",

    subtitle:
      "첫 번째 선택 결과 테스트",

    priority: 20,

    conditions: [
      {
        type: "flag",
        id:
          "test_b_choice_result",
        equals:
          "left",
      },
    ],
  },
  {
    id:
      "dev_ending_right",

    title:
      "개발용 엔딩 B",

    subtitle:
      "두 번째 선택 결과 테스트",

    priority: 20,

    conditions: [
      {
        type: "flag",
        id:
          "test_b_choice_result",
        equals:
          "right",
      },
    ],
  },
  {
    id:
      "dev_ending_fallback",

    title:
      "개발용 기본 엔딩",

    subtitle:
      "선택 조건이 없을 때의 테스트",

    priority: 0,

    conditions: [],
  },
];

const ENABLE_DEV_ENDINGS = false;
const ENABLE_DEV_HIDDEN_UNLOCKS = false;

const ENDING_DEFINITIONS = [
  ...PRODUCTION_ENDING_DEFINITIONS,

  ...(ENABLE_DEV_ENDINGS
    ? DEV_ENDING_DEFINITIONS
    : []),
];

const HIDDEN_CHAPTER_DEFINITIONS = [
  ...PRODUCTION_HIDDEN_CHAPTER_DEFINITIONS,

  ...(ENABLE_DEV_HIDDEN_UNLOCKS
    ? DEV_HIDDEN_UNLOCK_DEFINITIONS
    : []),
];

const ENDING_SYSTEM_STATUS = {
  target:
    ENDING_TARGET_TOTAL,

  registeredProduction:
    PRODUCTION_ENDING_DEFINITIONS.length,

  remaining:
    Math.max(
      0,
      ENDING_TARGET_TOTAL -
        PRODUCTION_ENDING_DEFINITIONS.length
    ),
};



const CHAPTER_ORDER = [
  "chapter1",
  "chapter2",
  "chapter3",
  "chapter4",
  "chapter5",
  "chapter6",
  "chapter7",
  "chapter8",
  "chapter9",
  "chapter10",
  "chapter11",
  "chapter12",
  "chapter13",
  "chapter14",
  "chapter15",
  "chapter16",
  "chapter17",
  "chapter18",
  "chapter19",
  "chapter20",
  "chapter21",
  "chapter22",
  "chapter23",
  "chapter24",
  "chapter25",
];

const CHAPTER_DEFINITIONS = {
  chapter1: {
    id: "chapter1",
    title: "CHAPTER 1",
    subtitle: "",
    completeFlag:
      "chapter1_complete",

    mapIds: [],
  },
  chapter2: {
    id: "chapter2",
    title: "CHAPTER 2",
    subtitle: "",
    completeFlag:
      "chapter2_complete",

    mapIds: [],
  },
  chapter3: {
    id: "chapter3",
    title: "CHAPTER 3",
    subtitle: "",
    completeFlag:
      "chapter3_complete",

    mapIds: [],
  },
  chapter4: {
    id: "chapter4",
    title: "CHAPTER 4",
    subtitle: "",
    completeFlag:
      "chapter4_complete",

    mapIds: [],
  },
  chapter5: {
    id: "chapter5",
    title: "CHAPTER 5",
    subtitle: "",
    completeFlag:
      "chapter5_complete",

    mapIds: [],
  },
  chapter6: {
    id: "chapter6",
    title: "CHAPTER 6",
    subtitle: "",
    completeFlag:
      "chapter6_complete",

    mapIds: [],
  },
  chapter7: {
    id: "chapter7",
    title: "CHAPTER 7",
    subtitle: "",
    completeFlag:
      "chapter7_complete",

    mapIds: [],
  },
  chapter8: {
    id: "chapter8",
    title: "CHAPTER 8",
    subtitle: "",
    completeFlag:
      "chapter8_complete",

    mapIds: [],
  },
  chapter9: {
    id: "chapter9",
    title: "CHAPTER 9",
    subtitle: "",
    completeFlag:
      "chapter9_complete",

    mapIds: [],
  },
  chapter10: {
    id: "chapter10",
    title: "CHAPTER 10",
    subtitle: "",
    completeFlag:
      "chapter10_complete",

    mapIds: [],
  },
  chapter11: {
    id: "chapter11",
    title: "CHAPTER 11",
    subtitle: "",
    completeFlag:
      "chapter11_complete",

    mapIds: [],
  },
  chapter12: {
    id: "chapter12",
    title: "CHAPTER 12",
    subtitle: "",
    completeFlag:
      "chapter12_complete",

    mapIds: [],
  },
  chapter13: {
    id: "chapter13",
    title: "CHAPTER 13",
    subtitle: "",
    completeFlag:
      "chapter13_complete",

    mapIds: [],
  },
  chapter14: {
    id: "chapter14",
    title: "CHAPTER 14",
    subtitle: "",
    completeFlag:
      "chapter14_complete",

    mapIds: [],
  },
  chapter15: {
    id: "chapter15",
    title: "CHAPTER 15",
    subtitle: "이사장실, 화연과 화선의 사진",
    completeFlag:
      "chapter15_complete",

    mapIds: [],
  },
  chapter16: {
    id: "chapter16",
    title: "CHAPTER 16",
    subtitle: "금지된 기록실",
    completeFlag:
      "chapter16_complete",

    mapIds: [],
  },
  chapter17: {
    id: "chapter17",
    title: "CHAPTER 17",
    subtitle: "정인의 일기",
    completeFlag:
      "chapter17_complete",

    mapIds: [],
  },
  chapter18: {
    id: "chapter18",
    title: "CHAPTER 18",
    subtitle: "새로의 기억 속으로",
    completeFlag:
      "chapter18_complete",

    mapIds: [],
  },
  chapter19: {
    id: "chapter19",
    title: "CHAPTER 19",
    subtitle: "정인은 가해자인가",
    completeFlag:
      "chapter19_complete",

    mapIds: [],
  },
  chapter20: {
    id: "chapter20",
    title: "CHAPTER 20",
    subtitle: "목소리의 주인",
    completeFlag:
      "chapter20_complete",

    mapIds: [],
  },
  chapter21: {
    id: "chapter21",
    title: "CHAPTER 21",
    subtitle: "화선의 얼굴을 한 진선",
    completeFlag:
      "chapter21_complete",

    mapIds: [],
  },
  chapter22: {
    id: "chapter22",
    title: "CHAPTER 22",
    subtitle: "진새리의 추격과 불",
    completeFlag:
      "chapter22_complete",

    mapIds: [],
  },
  chapter23: {
    id: "chapter23",
    title: "CHAPTER 23",
    subtitle: "기억의 숲 중심부",
    completeFlag:
      "chapter23_complete",

    mapIds: [],
  },
  chapter24: {
    id: "chapter24",
    title: "CHAPTER 24",
    subtitle: "진선과 최종 대면",
    completeFlag:
      "chapter24_complete",

    mapIds: [],
  },
  chapter25: {
    id: "chapter25",
    title: "CHAPTER 25",
    subtitle: "선택과 엔딩",
    completeFlag:
      "chapter25_complete",

    mapIds: [],
  },
};

function getChapterDefinition(
  chapterId
) {
  if (
    !isValidMapIdentifier(
      chapterId
    ) ||
    !Object.prototype
      .hasOwnProperty.call(
        CHAPTER_DEFINITIONS,
        chapterId
      )
  ) {
    return null;
  }

  return (
    CHAPTER_DEFINITIONS[
      chapterId
    ]
  );
}

function getChapterRequiredFlags(
  chapterDefinition
) {
  if (
    !chapterDefinition ||
    !Array.isArray(
      chapterDefinition
        .requiredFlags
    )
  ) {
    return [];
  }

  const seenFlags =
    new Set();

  return chapterDefinition
    .requiredFlags
    .filter(
      (flag) => {
        if (
          !isValidMapIdentifier(
            flag
          ) ||
          seenFlags.has(
            flag
          )
        ) {
          return false;
        }

        seenFlags.add(
          flag
        );

        return true;
      }
    );
}

function getChapterMapIds(
  chapterDefinition
) {
  if (
    !chapterDefinition ||
    !Array.isArray(
      chapterDefinition
        .mapIds
    )
  ) {
    return [];
  }

  const seenMapIds =
    new Set();

  return chapterDefinition
    .mapIds
    .filter(
      (mapId) => {
        if (
          !isValidMapIdentifier(
            mapId
          ) ||
          seenMapIds.has(
            mapId
          )
        ) {
          return false;
        }

        seenMapIds.add(
          mapId
        );

        return true;
      }
    );
}

function resolveChapterMapId(
  chapterId,
  savedMapId = null
) {
  const definition =
    getChapterDefinition(
      chapterId
    );

  if (!definition) {
    return null;
  }

  const chapterMapIds =
    getChapterMapIds(
      definition
    ).filter(
      (mapId) =>
        Boolean(
          getChapterMap(
            mapId
          )
        )
    );

  if (
    savedMapId &&
    chapterMapIds.includes(
      savedMapId
    )
  ) {
    return savedMapId;
  }

  return (
    chapterMapIds[0] ||
    null
  );
}

function normalizeCurrentChapterId(
  value,
  fallback = "chapter1"
) {
  if (
    isValidMapIdentifier(
      value
    ) &&
    getChapterDefinition(
      value
    )
  ) {
    return value;
  }

  if (
    isValidMapIdentifier(
      fallback
    ) &&
    getChapterDefinition(
      fallback
    )
  ) {
    return fallback;
  }

  return null;
}

function normalizeCurrentMapId(
  chapterId,
  mapId
) {
  const safeChapterId =
    normalizeCurrentChapterId(
      chapterId
    );

  if (!safeChapterId) {
    return null;
  }

  return resolveChapterMapId(
    safeChapterId,
    mapId
  );
}

function getNextChapterId(
  chapterId
) {
  if (
    !isValidMapIdentifier(
      chapterId
    )
  ) {
    return null;
  }

  const index =
    CHAPTER_ORDER.indexOf(
      chapterId
    );

  if (
    index < 0 ||
    index >=
      CHAPTER_ORDER.length - 1
  ) {
    return null;
  }

  const nextChapterId =
    CHAPTER_ORDER[
      index + 1
    ];

  if (
    !isValidMapIdentifier(
      nextChapterId
    ) ||
    !getChapterDefinition(
      nextChapterId
    )
  ) {
    return null;
  }

  return nextChapterId;
}


const CHARACTER_DEFINITIONS = {
  sujin: {
    id: "sujin",
    name: "수진",
  },

  saero: {
    id: "saero",
    name: "새로",
  },

  jeongin: {
    id: "jeongin",
    name: "정인",
  },

  hwayeon: {
    id: "hwayeon",
    name: "화연",
  },

  hwaseon: {
    id: "hwaseon",
    name: "화선",
  },

  jinseon: {
    id: "jinseon",
    name: "진선",
  },

  jinsaeri: {
    id: "jinsaeri",
    name: "진새리",
  },

  joyeonjeong: {
    id: "joyeonjeong",
    name: "조연정",
  },
};

function getCharacterDefinition(
  characterId
) {
  if (
    !isValidMapIdentifier(
      characterId
    ) ||
    !Object.prototype
      .hasOwnProperty.call(
        CHARACTER_DEFINITIONS,
        characterId
      )
  ) {
    return null;
  }

  return (
    CHARACTER_DEFINITIONS[
      characterId
    ]
  );
}

function normalizeMapActors(
  actors
) {
  if (!Array.isArray(actors)) {
    return [];
  }

  const seenIds =
    new Set();

  const normalized = [];

  for (
    const actor
    of actors
  ) {
    if (
      !actor ||
      typeof actor !==
        "object" ||
      Array.isArray(
        actor
      ) ||
      !isValidMapIdentifier(
        actor.id
      ) ||
      seenIds.has(
        actor.id
      ) ||
      !isValidMapIdentifier(
        actor.characterId
      ) ||
      !getCharacterDefinition(
        actor.characterId
      )
    ) {
      continue;
    }

    const x =
      Number(
        actor.x
      );

    const y =
      Number(
        actor.y
      );

    const width =
      actor.width ===
        undefined
        ? PLAYER.width
        : Number(
            actor.width
          );

    const height =
      actor.height ===
        undefined
        ? PLAYER.height
        : Number(
            actor.height
          );

    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(
        width
      ) ||
      !Number.isFinite(
        height
      ) ||
      width <= 0 ||
      height <= 0
    ) {
      continue;
    }

    seenIds.add(
      actor.id
    );

    normalized.push({
      id:
        actor.id,

      characterId:
        actor.characterId,

      x,
      y,

      direction:
        normalizeActorDirection(
          actor.direction
        ),

      visible:
        actor.visible !==
        false,

      width,
      height,
    });
  }

  return normalized;
}

function normalizeActorDirection(
  direction
) {
  return [
    "up",
    "down",
    "left",
    "right",
  ].includes(direction)
    ? direction
    : "down";
}

function createMapActor({
  id,
  characterId,
  x,
  y,
  direction = "down",
  visible = true,
  width = PLAYER.width,
  height = PLAYER.height,
} = {}) {
  if (
    !isValidMapIdentifier(
      id
    ) ||
    !isValidMapIdentifier(
      characterId
    )
  ) {
    return null;
  }

  const character =
    getCharacterDefinition(
      characterId
    );

  const normalizedX =
    Number(x);

  const normalizedY =
    Number(y);

  const normalizedWidth =
    Number(width);

  const normalizedHeight =
    Number(height);

  if (
    !character ||
    !Number.isFinite(
      normalizedX
    ) ||
    !Number.isFinite(
      normalizedY
    ) ||
    !Number.isFinite(
      normalizedWidth
    ) ||
    !Number.isFinite(
      normalizedHeight
    ) ||
    normalizedWidth <= 0 ||
    normalizedHeight <= 0
  ) {
    return null;
  }

  return {
    id,
    characterId,

    x:
      normalizedX,

    y:
      normalizedY,

    direction:
      normalizeActorDirection(
        direction
      ),

    visible:
      visible !== false,

    width:
      normalizedWidth,

    height:
      normalizedHeight,
  };
}

const ENEMY_AI_STATES = Object.freeze({
  IDLE: "idle",
  PATROL: "patrol",
  DETECT: "detect",
  CHASE: "chase",
  SEARCH: "search",
  RETURN: "return",
  INVESTIGATE: "investigate",
});

const JUMP_SCARE_TARGET_TOTAL = 3;

const PRODUCTION_CHASE_DEFINITIONS = {
  chapter22_jinsaeri_chase: {
    id:
      "chapter22_jinsaeri_chase",

    chapterId:
      "chapter22",

    title:
      "진새리의 추격과 불",

    ready: false,

    startFlag:
      "chapter22_jinsaeri_chase_started",

    completeFlag:
      "chapter22_jinsaeri_chase_completed",
  },
};

const PRODUCTION_JUMP_SCARE_DEFINITIONS = {
  // 총 3개를 사용한다.
  // 정확한 발생 위치와 연출이 확정된 뒤에만 등록한다.
};

function getChaseDefinition(
  chaseId
) {
  if (
    !isValidMapIdentifier(
      chaseId
    ) ||
    !Object.prototype
      .hasOwnProperty.call(
        PRODUCTION_CHASE_DEFINITIONS,
        chaseId
      )
  ) {
    return null;
  }

  return (
    PRODUCTION_CHASE_DEFINITIONS[
      chaseId
    ]
  );
}

function getJumpScareDefinition(
  jumpScareId
) {
  if (
    !isValidMapIdentifier(
      jumpScareId
    ) ||
    !Object.prototype
      .hasOwnProperty.call(
        PRODUCTION_JUMP_SCARE_DEFINITIONS,
        jumpScareId
      )
  ) {
    return null;
  }

  return (
    PRODUCTION_JUMP_SCARE_DEFINITIONS[
      jumpScareId
    ]
  );
}

function normalizeTriggerArea(
  triggerArea
) {
  if (
    !triggerArea ||
    typeof triggerArea !==
      "object" ||
    Array.isArray(
      triggerArea
    )
  ) {
    return null;
  }

  const x =
    Number(triggerArea.x);

  const y =
    Number(triggerArea.y);

  const width =
    Number(
      triggerArea.width
    );

  const height =
    Number(
      triggerArea.height
    );

  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }

  return {
    ...triggerArea,
    x,
    y,
    width,
    height,
  };
}

function isValidTriggerArea(
  triggerArea
) {
  return Boolean(
    normalizeTriggerArea(
      triggerArea
    )
  );
}

function isValidHorrorEventIdentifier(
  value
) {
  return isValidMapIdentifier(
    value
  );
}

function normalizeJumpScareEvents(
  events
) {
  if (!Array.isArray(events)) {
    return [];
  }

  const seenIds =
    new Set();

  const seenFlags =
    new Set();

  const normalized = [];

  for (
    const event
    of events
  ) {
    if (
      !event ||
      typeof event !==
        "object" ||
      Array.isArray(
        event
      ) ||
      !isValidHorrorEventIdentifier(
        event.id
      ) ||
      seenIds.has(
        event.id
      ) ||
      !isValidHorrorEventIdentifier(
        event.seenFlag
      ) ||
      seenFlags.has(
        event.seenFlag
      ) ||
      !isValidTriggerArea(
        event.triggerArea
      )
    ) {
      continue;
    }

    const normalizedTriggerArea =
      normalizeTriggerArea(
        event.triggerArea
      );

    if (!normalizedTriggerArea) {
      continue;
    }

    if (
      event.objectiveCompleteFlag !==
        undefined &&
      event.objectiveCompleteFlag !==
        null &&
      !isValidHorrorEventIdentifier(
        event.objectiveCompleteFlag
      )
    ) {
      continue;
    }

    const durationMs =
      Number(
        event.durationMs
      );

    seenIds.add(
      event.id
    );

    seenFlags.add(
      event.seenFlag
    );

    normalized.push({
      ...event,

      triggerArea:
        normalizedTriggerArea,

      durationMs:
        Number.isFinite(
          durationMs
        ) &&
        durationMs >= 0
          ? durationMs
          : 650,

      label:
        typeof event.label ===
          "string"
          ? event.label
          : "",

      objectiveCompleteFlag:
        event.objectiveCompleteFlag ??
        null,
    });
  }

  return normalized.slice(
    0,
    JUMP_SCARE_TARGET_TOTAL
  );
}

function normalizeChaseEvents(
  events
) {
  if (!Array.isArray(events)) {
    return [];
  }

  const seenIds =
    new Set();

  const seenCompleteFlags =
    new Set();

  const normalized = [];

  for (
    const event
    of events
  ) {
    if (
      !event ||
      typeof event !==
        "object" ||
      Array.isArray(
        event
      ) ||
      !isValidHorrorEventIdentifier(
        event.id
      ) ||
      seenIds.has(
        event.id
      ) ||
      !isValidHorrorEventIdentifier(
        event.completeFlag
      ) ||
      seenCompleteFlags.has(
        event.completeFlag
      ) ||
      !isValidTriggerArea(
        event.triggerArea
      )
    ) {
      continue;
    }

    const normalizedTriggerArea =
      normalizeTriggerArea(
        event.triggerArea
      );

    if (!normalizedTriggerArea) {
      continue;
    }

    const durationSeconds =
      Number(
        event.durationSeconds
      );

    if (
      !Number.isFinite(
        durationSeconds
      ) ||
      durationSeconds <= 0
    ) {
      continue;
    }

    if (
      event.startFlag !==
        undefined &&
      event.startFlag !==
        null &&
      !isValidHorrorEventIdentifier(
        event.startFlag
      )
    ) {
      continue;
    }

    if (
      event.objectiveCompleteFlag !==
        undefined &&
      event.objectiveCompleteFlag !==
        null &&
      !isValidHorrorEventIdentifier(
        event.objectiveCompleteFlag
      )
    ) {
      continue;
    }

    let enemySpawn = null;

    if (
      event.enemySpawn !==
        undefined &&
      event.enemySpawn !==
        null
    ) {
      const spawnX =
        Number(
          event.enemySpawn?.x
        );

      const spawnY =
        Number(
          event.enemySpawn?.y
        );

      if (
        !Number.isFinite(
          spawnX
        ) ||
        !Number.isFinite(
          spawnY
        )
      ) {
        continue;
      }

      enemySpawn = {
        x:
          spawnX,
        y:
          spawnY,
      };
    }

    seenIds.add(
      event.id
    );

    seenCompleteFlags.add(
      event.completeFlag
    );

    normalized.push({
      ...event,

      triggerArea:
        normalizedTriggerArea,

      durationSeconds,

      startFlag:
        event.startFlag ??
        null,

      objectiveCompleteFlag:
        event.objectiveCompleteFlag ??
        null,

      enemySpawn,
    });
  }

  return normalized;
}

function createJumpScareEvent({
  id,
  seenFlag,
  objectiveCompleteFlag = null,
  triggerArea,
  durationMs = 650,
  label = "",
} = {}) {
  if (
    !isValidHorrorEventIdentifier(
      id
    ) ||
    !isValidHorrorEventIdentifier(
      seenFlag
    ) ||
    (
      objectiveCompleteFlag !==
        undefined &&
      objectiveCompleteFlag !==
        null &&
      !isValidHorrorEventIdentifier(
        objectiveCompleteFlag
      )
    ) ||
    !isValidTriggerArea(
      triggerArea
    )
  ) {
    return null;
  }

  const normalizedTriggerArea =
    normalizeTriggerArea(
      triggerArea
    );

  if (!normalizedTriggerArea) {
    return null;
  }

  const normalizedDurationMs =
    Number(
      durationMs
    );

  return {
    id,
    seenFlag,

    objectiveCompleteFlag:
      objectiveCompleteFlag ??
      null,

    triggerArea:
      normalizedTriggerArea,

    durationMs:
      Number.isFinite(
        normalizedDurationMs
      ) &&
      normalizedDurationMs >= 0
        ? normalizedDurationMs
        : 650,

    label:
      typeof label ===
        "string"
        ? label
        : "",
  };
}

function createChaseEvent({
  id,
  startFlag,
  completeFlag,
  objectiveCompleteFlag = null,
  triggerArea,
  durationSeconds,
  enemySpawn = null,
} = {}) {
  const normalizedTriggerArea =
    normalizeTriggerArea(
      triggerArea
    );

  const normalizedDuration =
    Number(
      durationSeconds
    );

  if (
    !isValidHorrorEventIdentifier(
      id
    ) ||
    !isValidHorrorEventIdentifier(
      completeFlag
    ) ||
    (
      startFlag !==
        undefined &&
      startFlag !==
        null &&
      !isValidHorrorEventIdentifier(
        startFlag
      )
    ) ||
    (
      objectiveCompleteFlag !==
        undefined &&
      objectiveCompleteFlag !==
        null &&
      !isValidHorrorEventIdentifier(
        objectiveCompleteFlag
      )
    ) ||
    !normalizedTriggerArea ||
    !Number.isFinite(
      normalizedDuration
    ) ||
    normalizedDuration <= 0
  ) {
    return null;
  }

  let normalizedSpawn = null;

  if (enemySpawn) {
    if (
      typeof enemySpawn !==
        "object" ||
      Array.isArray(
        enemySpawn
      )
    ) {
      return null;
    }

    const x =
      Number(
        enemySpawn.x
      );

    const y =
      Number(
        enemySpawn.y
      );

    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y)
    ) {
      return null;
    }

    normalizedSpawn = {
      x,
      y,
    };
  }

  return {
    id,

    startFlag:
      startFlag ??
      null,

    completeFlag,

    objectiveCompleteFlag:
      objectiveCompleteFlag ??
      null,

    triggerArea:
      normalizedTriggerArea,

    durationSeconds:
      normalizedDuration,

    enemySpawn:
      normalizedSpawn,
  };
}

const HORROR_EVENT_STATUS = {
  jumpScareTarget:
    JUMP_SCARE_TARGET_TOTAL,

  registeredJumpScares:
    Object.keys(
      PRODUCTION_JUMP_SCARE_DEFINITIONS
    ).length,

  registeredChases:
    Object.keys(
      PRODUCTION_CHASE_DEFINITIONS
    ).length,
};

function getProductionReadinessReport() {
  const chapterDefinitions =
    CHAPTER_ORDER.map(
      (chapterId) =>
        CHAPTER_DEFINITIONS[
          chapterId
        ]
    ).filter(Boolean);

  const chapterCount =
    chapterDefinitions.length;

  const chapterContentCount =
    chapterDefinitions.filter(
      (chapter) =>
        Array.isArray(
          chapter.mapIds
        ) &&
        chapter.mapIds.length > 0
    ).length;

  const hiddenDefinitions =
    Array.isArray(
      PRODUCTION_HIDDEN_CHAPTER_DEFINITIONS
    )
      ? PRODUCTION_HIDDEN_CHAPTER_DEFINITIONS
      : [];

  const hiddenChapterCount =
    hiddenDefinitions.length;

  const hiddenReadyCount =
    hiddenDefinitions.filter(
      (chapter) =>
        chapter.enabled ===
          true &&
        Array.isArray(
          chapter.unlockConditions
        ) &&
        chapter.unlockConditions
          .length > 0
    ).length;

  const itemCount =
    getProductionItemCount();

  const keyCount =
    Object.values(
      PRODUCTION_ITEMS
    ).filter(
      (item) =>
        item?.type === "key"
    ).length;

  const diaryCount =
    getProductionDiaryPageCount();

  const memoryFragmentCount =
    getProductionMemoryFragmentCount();

  const endingCount =
    PRODUCTION_ENDING_DEFINITIONS
      .length;

  const endingReadyCount =
    PRODUCTION_ENDING_DEFINITIONS
      .filter(
        (ending) =>
          Array.isArray(
            ending?.conditions
          )
      ).length;

  const collectibleCompletionFlagCount =
    Object.values(
      COLLECTIBLE_GROUPS
    ).filter(
      (group) =>
        isValidMapIdentifier(
          group?.completionFlag
        )
    ).length;

  const jumpScareDefinitions =
    Object.values(
      PRODUCTION_JUMP_SCARE_DEFINITIONS
    );

  const jumpScareCount =
    jumpScareDefinitions.length;

  const jumpScareReadyCount =
    jumpScareDefinitions.filter(
      (event) =>
        event?.ready !==
          false &&
        isValidHorrorEventIdentifier(
          event?.seenFlag
        ) &&
        isValidTriggerArea(
          event?.triggerArea
        )
    ).length;

  const chaseDefinitions =
    Object.values(
      PRODUCTION_CHASE_DEFINITIONS
    );

  const chaseReadyCount =
    chaseDefinitions.filter(
      (event) =>
        event?.ready ===
          true
    ).length;

  const checks = [
    {
      id: "chapterDefinitions",
      label:
        "챕터 정의",
      current: chapterCount,
      target: 25,
    },
    {
      id: "chapterContent",
      label:
        "챕터 실제 맵 연결",
      current:
        chapterContentCount,
      target: 25,
    },
    {
      id: "items",
      label: "아이템",
      current: itemCount,
      target:
        ITEM_TARGET_TOTAL,
    },
    {
      id: "keys",
      label: "열쇠 종류",
      current: keyCount,
      target:
        KEY_TYPE_TARGET_TOTAL,
    },
    {
      id: "diaryPages",
      label: "일기 페이지",
      current:
        diaryCount,
      target:
        DIARY_PAGE_TARGET_TOTAL,
    },
    {
      id: "memoryFragments",
      label: "기억 조각",
      current:
        memoryFragmentCount,
      target:
        MEMORY_FRAGMENT_TARGET_TOTAL,
    },
    {
      id: "collectionCompletionFlags",
      label:
        "수집 완료 플래그",
      current:
        collectibleCompletionFlagCount,
      target:
        Object.keys(
          COLLECTIBLE_GROUPS
        ).length,
    },
    {
      id: "endingDefinitions",
      label: "엔딩 정의",
      current: endingCount,
      target:
        ENDING_TARGET_TOTAL,
    },
    {
      id: "endingConditions",
      label:
        "엔딩 조건 연결",
      current:
        endingReadyCount,
      target:
        ENDING_TARGET_TOTAL,
    },
    {
      id: "hiddenDefinitions",
      label:
        "히든 챕터 정의",
      current:
        hiddenChapterCount,
      target: 2,
    },
    {
      id: "hiddenUnlocks",
      label:
        "히든 해금 조건 연결",
      current:
        hiddenReadyCount,
      target: 2,
    },
    {
      id: "jumpScareDefinitions",
      label:
        "점프스케어 정의",
      current:
        jumpScareCount,
      target:
        JUMP_SCARE_TARGET_TOTAL,
    },
    {
      id: "jumpScareReady",
      label:
        "점프스케어 실제 트리거",
      current:
        jumpScareReadyCount,
      target:
        JUMP_SCARE_TARGET_TOTAL,
    },
    {
      id: "chases",
      label:
        "등록된 추격 이벤트",
      current:
        chaseDefinitions.length,
      target:
        chaseDefinitions.length,
      informational: true,
    },
    {
      id: "chasesReady",
      label:
        "실제 활성 추격 이벤트",
      current:
        chaseReadyCount,
      target:
        chaseDefinitions.length,
      informational: true,
    },
  ];

  const requiredChecks =
    checks.filter(
      (check) =>
        check.informational !==
        true
    );

  return {
    ready:
      requiredChecks.every(
        (check) =>
          check.current ===
          check.target
      ),

    checks:
      checks.map(
        (check) => ({
          ...check,

          complete:
            check.current ===
            check.target,

          remaining:
            Math.max(
              0,
              check.target -
                check.current
            ),
        })
      ),
  };
}

function logProductionReadiness() {
  if (
    !IS_DEVELOPMENT_BUILD
  ) {
    return;
  }

  const report =
    getProductionReadinessReport();

  console.groupCollapsed(
    `[기억의 숲] 제작 상태: ${
      report.ready
        ? "필수 수량 충족"
        : "미완성 항목 있음"
    }`
  );

  for (
    const check
    of report.checks
  ) {
    console.log(
      `${
        check.complete
          ? "✓"
          : check.informational
            ? "i"
            : "·"
      } ${check.label}: ${check.current}/${check.target}` +
        (
          check.remaining > 0
            ? ` (남음 ${check.remaining})`
            : ""
        )
    );
  }

  console.groupEnd();
}


const DEV_CHAPTER_MAPS = {
  dev_chapter1: {
    id: "dev_chapter1",
    chapter: "CHAPTER 1",
    locationName: "개발용 테스트 맵",

    startPosition: {
      x: 100,
      y: 520,
    },

    collisions: [
      {
        id: "top",
        x: 0,
        y: 0,
        width: 1280,
        height: 55,
      },
      {
        id: "bottom",
        x: 0,
        y: 665,
        width: 1280,
        height: 55,
      },
      {
        id: "left",
        x: 0,
        y: 0,
        width: 55,
        height: 720,
      },
      {
        id: "right",
        x: 1225,
        y: 0,
        width: 55,
        height: 720,
      },
      {
        id: "test_object_collision_1",
        x: 350,
        y: 210,
        width: 180,
        height: 100,
      },
      {
        id: "test_object_collision_2",
        x: 760,
        y: 410,
        width: 210,
        height: 100,
      },
    ],

    interactions: [
      {
        id: "chapter1_test_interaction_1",
        type: "dialogue",
        x: 390,
        y: 320,
        width: 60,
        height: 60,
        speaker: "수진",
        lines: [
          "현재는 챕터 1 시스템 테스트용 오브젝트다.",
          "실제 스토리와 장소가 확정되면 이 데이터만 교체한다.",
        ],
        flag: "chapter1_test_1",
      },
      {
        id: "chapter1_test_interaction_2",
        type: "dialogue",
        x: 820,
        y: 360,
        width: 60,
        height: 60,
        speaker: "수진",
        lines: [
          "두 번째 조사 지점이다.",
          "조사 완료 여부도 세이브 데이터에 기록된다.",
        ],
        flag: "chapter1_test_2",
      },
      {
        id: "chapter1_puzzle_test",
        type: "puzzle",
        puzzleId: "chapter1_sequence_test",
        x: 600,
        y: 170,
        width: 80,
        height: 70,
      },
      {
        id:
          "chapter1_dev_handle_pickup",

        type:
          "item",

        itemId:
          "dev_door_handle",

        x: 940,
        y: 180,
        width: 42,
        height: 42,
      },

      {
        id:
          "chapter1_test_handle_socket",

        type: "install",

        requiredItem:
          "dev_door_handle",

        installedFlag:
          "chapter1_test_handle_installed",

        consumeItem: true,

        missingMessage:
          "손잡이를 끼울 자리가 비어 있다.",

        installedMessage:
          "손잡이를 설치했다.",

        x: 1060,
        y: 365,
        width: 48,
        height: 70,
      },

      {
        id:
          "chapter1_test_multi_door",

        type: "door",

        requirements: [
          {
            type: "item",
            id:
              "house_storage_key",
          },
          {
            type: "flag",
            id:
              "chapter1_test_handle_installed",
          },
        ],

        lockedMessage:
          "열쇠와 손잡이가 모두 필요하다.",

        openedMessage:
          "잠금 장치가 풀렸다.",

        x: 1120,
        y: 350,
        width: 70,
        height: 145,
      },

      {
        id:
          "chapter1_test_checkpoint",

        type:
          "checkpoint",

        flag:
          "chapter1_test_checkpoint_used",

        message:
          "현재 진행 상황을 저장했다.",

        x: 250,
        y: 520,
        width: 70,
        height: 70,
      },

      {
        id:
          "chapter1_to_test_map_b",

        type:
          "transition",

        targetMapId:
          "chapter1_test_b",

        targetPosition: {
          x: 120,
          y: 520,
        },

        message:
          "다음 구역으로 이동한다.",

        x: 80,
        y: 80,
        width: 80,
        height: 70,
      },

      {
        id: "chapter1_hide_1",
        type: "hide",
        x: 180,
        y: 170,
        width: 86,
        height: 110,
      },
      {
        id: "chapter1_hide_2",
        type: "hide",
        x: 1010,
        y: 480,
        width: 86,
        height: 110,
      },
    ],

    jumpScareEvents: [
      {
        id:
          "chapter1_test_jump_scare",

        triggerArea: {
          x: 730,
          y: 110,
          width: 150,
          height: 130,
        },

        seenFlag:
          "chapter1_test_jump_scare_seen",

        durationMs: 650,

        label:
          "TEST",
      },
    ],

    chaseEvents: [
      {
        id: "chapter1_test_chase",

        triggerArea: {
          x: 540,
          y: 500,
          width: 150,
          height: 120,
        },

        durationSeconds: 8,

        enemySpawn: {
          x: 1030,
          y: 120,
        },

        startFlag:
          "chapter1_test_chase_started",

        completeFlag:
          "chapter1_test_chase_completed",
      },
    ],

    enemy: {
      id: "chapter1_test_enemy",

      startPosition: {
        x: 1030,
        y: 120,
      },

      patrolPoints: [
        { x: 1030, y: 120 },
        { x: 850, y: 150 },
        { x: 850, y: 300 },
        { x: 1050, y: 320 },
      ],

      patrolSpeed: 82,
      chaseSpeed: 155,
      detectDistance: 230,
      detectSeconds: 0.55,
      loseDistance: 360,
      catchDistance: 42,
      searchSeconds: 3.2,
    },

    objectives: [
      {
        flag: "chapter1_test_1",
        label: "첫 번째 조사 지점 확인",
      },
      {
        flag: "chapter1_test_2",
        label: "두 번째 조사 지점 확인",
      },
      {
        flag: "chapter1_sequence_test_solved",
        label: "공통 퍼즐 시스템 확인",
      },
      {
        flag:
          "chapter1_test_handle_installed",
        label:
          "아이템 설치 시스템 확인",
      },
    ],
  },

  chapter1_dev_test_b: {
    id:
      "chapter1_test_b",

    chapter:
      "CHAPTER 1",

    locationName:
      "개발용 연결 테스트 맵 B",

    startPosition: {
      x: 120,
      y: 520,
    },

    collisions: [
      {
        id: "top",
        x: 0,
        y: 0,
        width: 1280,
        height: 55,
      },
      {
        id: "bottom",
        x: 0,
        y: 665,
        width: 1280,
        height: 55,
      },
      {
        id: "left",
        x: 0,
        y: 0,
        width: 55,
        height: 720,
      },
      {
        id: "right",
        x: 1225,
        y: 0,
        width: 55,
        height: 720,
      },
      {
        id:
          "test_b_center_block",
        x: 500,
        y: 250,
        width: 250,
        height: 140,
      },
    ],

    interactions: [
      {
        id:
          "test_b_dialogue",

        type:
          "dialogue",

        x: 820,
        y: 310,
        width: 70,
        height: 70,

        speaker:
          "수진",

        lines: [
          "맵 전환 시스템 확인용 두 번째 공간이다.",
          "실제 스토리 장소가 아니다.",
        ],

        flag:
          "chapter1_test_b_seen",
      },
      {
        id:
          "test_b_cutscene",

        type:
          "cutscene",

        x: 260,
        y: 170,
        width: 90,
        height: 80,

        cutscene: {
          id:
            "chapter1_test_cutscene",

          completeFlag:
            "chapter1_test_cutscene_complete",

          steps: [
            {
              type:
                "message",

              text:
                "개발용 컷신 시작",
            },
            {
              type:
                "playerMove",

              x: 400,
              y: 500,

              speed: 150,
            },
            {
              type:
                "wait",

              durationMs:
                450,
            },
            {
              type:
                "dialogue",

              speaker:
                "수진",

              lines: [
                "자동 이동과 대화 연결을 확인한다.",
                "실제 스토리 컷신은 아니다.",
              ],
            },
            {
              type:
                "playerMove",

              x: 460,
              y: 430,

              speed: 140,
            },
            {
              type:
                "flag",

              flag:
                "chapter1_test_cutscene_step_done",

              value: true,
            },
          ],
        },
      },

      {
        id:
          "test_b_choice",

        type:
          "dialogue",

        x: 870,
        y: 520,
        width: 80,
        height: 70,

        speaker:
          "수진",

        lines: [
          "개발용 선택지 시스템 테스트다.",
          "어느 쪽을 선택할까?",
        ],

        flag:
          "test_b_choice_seen",

        choiceFlag:
          "test_b_choice_result",

        choices: [
          {
            id: "left",
            label:
              "첫 번째 선택",
            flag:
              "test_b_choice_left",
          },
          {
            id: "right",
            label:
              "두 번째 선택",
            flag:
              "test_b_choice_right",
          },
        ],
      },

      {
        id:
          "test_b_choice_result_marker",

        type:
          "dialogue",

        visibleWhen: [
          {
            type: "flag",
            id:
              "test_b_choice_result",
          },
        ],

        x: 730,
        y: 520,
        width: 70,
        height: 60,

        speaker:
          "수진",

        lines: [
          "선택을 한 뒤에만 보이는 개발용 조사 지점이다.",
        ],

        flag:
          "test_b_choice_result_marker_seen",
      },

      {
        id:
          "test_b_conditional_dialogue",

        type:
          "dialogue",

        x: 1030,
        y: 180,
        width: 85,
        height: 70,

        speaker:
          "수진",

        lines: [
          "아직 선택 결과가 없다.",
        ],

        variants: [
          {
            when: [
              {
                type: "flag",
                id:
                  "test_b_choice_result",
                equals:
                  "left",
              },
            ],

            lines: [
              "첫 번째 선택이 저장되어 있다.",
              "조건에 따라 대사가 바뀌는 것을 확인했다.",
            ],
          },
          {
            when: [
              {
                type: "flag",
                id:
                  "test_b_choice_result",
                equals:
                  "right",
              },
            ],

            lines: [
              "두 번째 선택이 저장되어 있다.",
              "조건 분기 대사가 정상적으로 적용됐다.",
            ],
          },
        ],

        flag:
          "test_b_conditional_dialogue_seen",
      },

      {
        id:
          "test_b_ending_trigger",

        type:
          "ending",

        x: 1140,
        y: 180,
        width: 70,
        height: 70,

        requireChapterComplete:
          "chapter1",
      },

      {
        id:
          "chapter1_test_end",

        type:
          "chapterEnd",

        chapterId:
          "chapter1",

        x: 1030,
        y: 500,
        width: 100,
        height: 85,
      },

      {
        id:
          "test_b_to_chapter1",

        type:
          "transition",

        targetMapId:
          "dev_chapter1",

        targetPosition: {
          x: 170,
          y: 110,
        },

        message:
          "이전 구역으로 돌아간다.",

        x: 80,
        y: 80,
        width: 80,
        height: 70,
      },
    ],

    jumpScareEvents: [],
    chaseEvents: [],

    objectives: [
      {
        flag:
          "chapter1_test_b_seen",

        label:
          "연결된 테스트 맵 조사",
      },
    ],
  },
};


const DEV_CONTENT_ENABLED = false;

const PRODUCTION_CHAPTER_MAPS = {
  // 실제 챕터 맵은 확정된 스토리/맵 데이터가 생길 때만 여기에 추가한다.
};

const CHAPTER_MAPS = {
  ...PRODUCTION_CHAPTER_MAPS,
  ...(DEV_CONTENT_ENABLED
    ? DEV_CHAPTER_MAPS
    : {}),
};

function getChapterMap(
  mapId
) {
  if (
    !isValidMapIdentifier(
      mapId
    ) ||
    !Object.prototype
      .hasOwnProperty.call(
        CHAPTER_MAPS,
        mapId
      )
  ) {
    return null;
  }

  return (
    CHAPTER_MAPS[
      mapId
    ]
  );
}

function MissingChapterContent({
  chapter = "CHAPTER",
  onBack,
}) {
  return (
    <div className="simple-screen">
      <div className="simple-small">
        {chapter}
      </div>

      <div className="simple-large">
        제작 중
      </div>

      <div
        style={{
          marginTop: 22,
          color: "#777",
          fontSize: 14,
          letterSpacing: 3,
          textAlign: "center",
          lineHeight: 1.8,
        }}
      >
        확정되지 않은 스토리와 맵은
        임의로 생성하지 않습니다.
      </div>

      {onBack && (
        <button
          type="button"
          className="simple-button"
          onClick={onBack}
        >
          메뉴로
        </button>
      )}
    </div>
  );
}

/* ======================================================
   공통 챕터 Scene
====================================================== */

function isValidSequencePuzzleEntry(
  entry
) {
  return (
    typeof entry ===
      "string" ||
    (
      typeof entry ===
        "number" &&
      Number.isFinite(
        entry
      )
    )
  );
}

function normalizeSequencePuzzle(
  puzzle
) {
  if (
    !puzzle ||
    typeof puzzle !==
      "object" ||
    Array.isArray(
      puzzle
    ) ||
    !Array.isArray(
      puzzle.solution
    ) ||
    !Array.isArray(
      puzzle.options
    )
  ) {
    return null;
  }

  const solution =
    puzzle.solution.filter(
      isValidSequencePuzzleEntry
    );

  const options =
    puzzle.options.filter(
      isValidSequencePuzzleEntry
    );

  if (
    solution.length !==
      puzzle.solution.length ||
    options.length !==
      puzzle.options.length ||
    solution.length === 0 ||
    options.length === 0
  ) {
    return null;
  }

  const optionKeys =
    new Set(
      options.map(
        (entry) =>
          `${typeof entry}:${String(
            entry
          )}`
      )
    );

  if (
    optionKeys.size !==
      options.length
  ) {
    return null;
  }

  const solutionUsesKnownOptions =
    solution.every(
      (entry) =>
        optionKeys.has(
          `${typeof entry}:${String(
            entry
          )}`
        )
    );

  if (
    !solutionUsesKnownOptions
  ) {
    return null;
  }

  return {
    ...puzzle,

    title:
      typeof puzzle.title ===
        "string" &&
      puzzle.title.trim()
        ? puzzle.title
        : "PUZZLE",

    prompt:
      typeof puzzle.prompt ===
        "string"
        ? puzzle.prompt
        : "",

    solution,
    options,
  };
}

function PuzzleModal({
  puzzle,
  onSolved,
  onClose,
  onPlaySfx,
  onShake,
}) {
  const normalizedPuzzle =
    useMemo(
      () =>
        normalizeSequencePuzzle(
          puzzle
        ),
      [puzzle]
    );

  const handleSolved =
    useCallback(() => {
      if (
        typeof onSolved !==
          "function"
      ) {
        return false;
      }

      return (
        onSolved() !==
        false
      );
    }, [onSolved]);

  const handleClose =
    useCallback(() => {
      if (
        typeof onClose !==
          "function"
      ) {
        return false;
      }

      onClose();

      return true;
    }, [onClose]);

  const playPuzzleSfx =
    useCallback(
      (
        sfxId,
        options = {}
      ) => {
        if (
          !sfxId ||
          typeof onPlaySfx !==
            "function"
        ) {
          return false;
        }

        onPlaySfx(
          sfxId,
          options
        );

        return true;
      },
      [onPlaySfx]
    );

  const playPuzzleShake =
    useCallback(
      (config) => {
        if (
          typeof onShake !==
            "function" ||
          (
            config !== true &&
            (
              !config ||
              typeof config !==
                "object" ||
              Array.isArray(
                config
              )
            )
          )
        ) {
          return false;
        }

        const intensity =
          config === true
            ? 4
            : Number.isFinite(
                Number(
                  config.intensity
                )
              )
            ? Math.max(
                0,
                Math.min(
                  24,
                  Number(
                    config.intensity
                  )
                )
              )
            : 4;

        const durationMs =
          config === true
            ? 180
            : Number.isFinite(
                Number(
                  config.durationMs
                )
              )
            ? Math.max(
                0,
                Math.min(
                  1600,
                  Number(
                    config.durationMs
                  )
                )
              )
            : 180;

        if (
          intensity <= 0 ||
          durationMs <= 0
        ) {
          return false;
        }

        onShake(
          intensity,
          durationMs
        );

        return true;
      },
      [onShake]
    );

  const [
    input,
    setInput,
  ] = useState([]);

  const [
    status,
    setStatus,
  ] = useState("");

  const [
    attemptCount,
    setAttemptCount,
  ] = useState(0);

  const puzzleHintVisible =
    Boolean(
      normalizedPuzzle &&
      typeof normalizedPuzzle
        .hintText ===
        "string" &&
      normalizedPuzzle
        .hintText.trim()
        .length > 0 &&
      Number.isInteger(
        Number(
          normalizedPuzzle
            .hintAfterAttempts
        )
      ) &&
      Number(
        normalizedPuzzle
          .hintAfterAttempts
      ) >= 1 &&
      attemptCount >=
        Number(
          normalizedPuzzle
            .hintAfterAttempts
        )
    );

  const [
    solved,
    setSolved,
  ] = useState(false);

  const [
    selectedOptionIndex,
    setSelectedOptionIndex,
  ] = useState(0);

  const feedbackTimerRef =
    useRef(null);

  const solvedTimerRef =
    useRef(null);

  const solvedRef =
    useRef(false);

  const clearPuzzleTimers =
    useCallback(() => {
      if (
        feedbackTimerRef.current
      ) {
        clearTimeout(
          feedbackTimerRef.current
        );

        feedbackTimerRef.current =
          null;
      }

      if (
        solvedTimerRef.current
      ) {
        clearTimeout(
          solvedTimerRef.current
        );

        solvedTimerRef.current =
          null;
      }
    }, []);

  const resetInput =
    useCallback(
      (
        playSound = true
      ) => {
        if (
          solvedRef.current
        ) {
          return;
        }

        if (
          feedbackTimerRef.current
        ) {
          clearTimeout(
            feedbackTimerRef.current
          );

          feedbackTimerRef.current =
            null;
        }

        setInput([]);
        setStatus("");

        if (
          playSound &&
          normalizedPuzzle
            ?.resetSfxId
        ) {
          playPuzzleSfx(
            normalizedPuzzle
              .resetSfxId
          );
        }

        if (
          playSound &&
          normalizedPuzzle
            ?.resetShake
        ) {
          playPuzzleShake(
            normalizedPuzzle
              .resetShake
          );
        }
      },
      [
        normalizedPuzzle,
        playPuzzleSfx,
        playPuzzleShake,
      ]
    );

  useEffect(() => {
    clearPuzzleTimers();

    solvedRef.current =
      false;

    setSolved(false);
    setInput([]);
    setStatus("");
    setAttemptCount(0);

    setSelectedOptionIndex(
      0
    );
  }, [
    puzzle?.id,
    clearPuzzleTimers,
  ]);

  useEffect(() => {
    return () => {
      clearPuzzleTimers();
    };
  }, [
    clearPuzzleTimers,
  ]);

  const choose =
    useCallback(
      (value) => {
        if (
          !normalizedPuzzle ||
          solvedRef.current
        ) {
          return;
        }

        if (
          normalizedPuzzle
            .inputSfxId
        ) {
          playPuzzleSfx(
            normalizedPuzzle
              .inputSfxId
          );
        }

        setInput(
          (previous) => {
            if (
              previous.length >=
              normalizedPuzzle
                .solution.length
            ) {
              return previous;
            }

            const next = [
              ...previous,
              value,
            ];

            if (
              next.length <
              normalizedPuzzle
                .solution.length
            ) {
              return next;
            }

            const correct =
              next.every(
                (
                  entry,
                  index
                ) =>
                  entry ===
                  normalizedPuzzle
                    .solution[
                      index
                    ]
              );

            if (correct) {
              solvedRef.current =
                true;

              setSolved(true);

              setStatus(
                "퍼즐이 풀렸다."
              );

              if (
                normalizedPuzzle
                  .successSfxId
              ) {
                playPuzzleSfx(
                  normalizedPuzzle
                    .successSfxId
                );
              }

              if (
                normalizedPuzzle
                  .successShake
              ) {
                playPuzzleShake(
                  normalizedPuzzle
                    .successShake
                );
              }

              if (
                solvedTimerRef.current
              ) {
                clearTimeout(
                  solvedTimerRef.current
                );
              }

              solvedTimerRef.current =
                window.setTimeout(
                  () => {
                    solvedTimerRef.current =
                      null;

                    const completed =
                      handleSolved();

                    if (!completed) {
                      solvedRef.current =
                        false;

                      setSolved(false);
                      setInput([]);

                      setStatus(
                        "완료 상태 저장에 실패했다. 다시 시도할 수 있다."
                      );
                    }
                  },
                  450
                );

              return next;
            }

            setAttemptCount(
              (previous) =>
                previous + 1
            );

            setStatus(
              "순서가 맞지 않는다."
            );

            if (
              normalizedPuzzle
                .failureSfxId
            ) {
              playPuzzleSfx(
                normalizedPuzzle
                  .failureSfxId
              );
            }

            if (
              normalizedPuzzle
                .failureShake
            ) {
              playPuzzleShake(
                normalizedPuzzle
                  .failureShake
              );
            }

            if (
              feedbackTimerRef.current
            ) {
              clearTimeout(
                feedbackTimerRef.current
              );
            }

            feedbackTimerRef.current =
              window.setTimeout(
                () => {
                  feedbackTimerRef.current =
                    null;

                  if (
                    solvedRef.current
                  ) {
                    return;
                  }

                  setInput([]);
                  setStatus("");
                },
                700
              );

            return next;
          }
        );
      },
      [
        normalizedPuzzle,
        handleSolved,
        playPuzzleSfx,
        playPuzzleShake,
      ]
    );

  useEffect(() => {
    function keyDown(
      event
    ) {
      if (
        normalizedPuzzle &&
        !solvedRef.current &&
        (
          event.key ===
            "ArrowLeft" ||
          event.key ===
            "ArrowUp" ||
          event.key ===
            "ArrowRight" ||
          event.key ===
            "ArrowDown"
        )
      ) {
        event.preventDefault();

        const optionCount =
          normalizedPuzzle
            .options.length;

        if (optionCount <= 0) {
          return;
        }

        const direction =
          event.key ===
            "ArrowLeft" ||
          event.key ===
            "ArrowUp"
            ? -1
            : 1;

        setSelectedOptionIndex(
          (previous) =>
            (
              previous +
              direction +
              optionCount
            ) %
            optionCount
        );

        return;
      }

      if (
        normalizedPuzzle &&
        !solvedRef.current &&
        event.key ===
          "Enter"
      ) {
        event.preventDefault();

        const option =
          normalizedPuzzle
            .options[
              selectedOptionIndex
            ];

        if (
          option !==
          undefined
        ) {
          choose(option);
        }

        return;
      }

      if (
        normalizedPuzzle &&
        !solvedRef.current &&
        /^[1-9]$/.test(
          event.key
        )
      ) {
        const optionIndex =
          Number(event.key) -
          1;

        const option =
          normalizedPuzzle
            .options[
              optionIndex
            ];

        if (
          option !==
          undefined
        ) {
          event.preventDefault();

          setSelectedOptionIndex(
            optionIndex
          );

          choose(option);
        }

        return;
      }

      if (
        event.key ===
        "Escape"
      ) {
        event.preventDefault();

        if (
          !solvedRef.current
        ) {
          handleClose();
        }

        return;
      }

      if (
        event.key ===
          "Backspace" &&
        normalizedPuzzle &&
        !solvedRef.current
      ) {
        event.preventDefault();

        setStatus("");

        setInput(
          (previous) =>
            previous.slice(
              0,
              -1
            )
        );

        return;
      }

      if (
        event.key.toLowerCase() ===
          "r" &&
        !solvedRef.current
      ) {
        event.preventDefault();

        resetInput();
      }
    }

    window.addEventListener(
      "keydown",
      keyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        keyDown
      );
    };
  }, [
    normalizedPuzzle,
    handleClose,
    resetInput,
    choose,
    selectedOptionIndex,
  ]);

  if (!normalizedPuzzle) {
    return (
      <div className="puzzle-overlay">
        <div className="puzzle-window">
          <div className="puzzle-title">
            {puzzle?.title ||
              "PUZZLE"}
          </div>

          <div className="puzzle-prompt">
            퍼즐 데이터가 아직 준비되지 않았다.
          </div>

          <div className="puzzle-actions">
            <button
              type="button"
              className="puzzle-close"
              onClick={
                handleClose
              }
            >
              닫기
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="puzzle-overlay">
      <div className="puzzle-window">
        <div className="puzzle-title">
          {
            normalizedPuzzle
              .title
          }
        </div>

        {normalizedPuzzle
          .prompt && (
          <div className="puzzle-prompt">
            {
              normalizedPuzzle
                .prompt
            }
          </div>
        )}

        <div className="puzzle-input">
          {Array.from({
            length:
              normalizedPuzzle
                .solution.length,
          }).map(
            (_, index) => (
              <div
                key={index}
                className="puzzle-input-slot"
              >
                {input[index] ??
                  "·"}
              </div>
            )
          )}
        </div>

        <div className="puzzle-options">
          {normalizedPuzzle
            .options.map(
              (
                option,
                index
              ) => (
                <button
                  type="button"
                  key={
                    `${String(
                      option
                    )}_${index}`
                  }
                  className={
                    `puzzle-option${
                      index ===
                      selectedOptionIndex
                        ? " puzzle-option-selected"
                        : ""
                    }`
                  }
                  data-selected={
                    index ===
                    selectedOptionIndex
                      ? "true"
                      : "false"
                  }
                  style={
                    index ===
                    selectedOptionIndex
                      ? {
                          outline:
                            "2px solid currentColor",
                          outlineOffset:
                            2,
                        }
                      : undefined
                  }
                  disabled={
                    solved ||
                    input.length >=
                      normalizedPuzzle
                        .solution
                        .length
                  }
                  onMouseEnter={() =>
                    setSelectedOptionIndex(
                      index
                    )
                  }
                  onFocus={() =>
                    setSelectedOptionIndex(
                      index
                    )
                  }
                  onClick={() => {
                    setSelectedOptionIndex(
                      index
                    );

                    choose(
                      option
                    );
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      opacity:
                        0.55,
                      marginRight:
                        6,
                      fontSize:
                        "0.82em",
                    }}
                  >
                    {index < 9
                      ? `${index + 1}.`
                      : ""}
                  </span>

                  {String(
                    option
                  )}
                </button>
              )
            )}
        </div>

        {status && (
          <div className="puzzle-status">
            {status}
          </div>
        )}

        {normalizedPuzzle
          .showAttemptCount ===
          true && (
          <div
            aria-live="polite"
            style={{
              marginTop: 8,
              fontSize: 12,
              opacity: 0.62,
              textAlign:
                "center",
            }}
          >
            시도 횟수: {attemptCount}
          </div>
        )}

        {puzzleHintVisible && (
          <div
            role="status"
            aria-live="polite"
            style={{
              marginTop: 12,
              padding:
                "10px 12px",
              fontSize: 12,
              lineHeight: 1.55,
              opacity: 0.82,
              textAlign:
                "left",
              border:
                "1px solid rgba(255,255,255,0.16)",
              background:
                "rgba(255,255,255,0.035)",
            }}
          >
            힌트: {
              normalizedPuzzle
                .hintText
            }
          </div>
        )}

        <div className="puzzle-actions">
          <button
            type="button"
            className="puzzle-close"
            disabled={
              solved
            }
            onClick={
              resetInput
            }
          >
            초기화
          </button>

          <button
            type="button"
            className="puzzle-close"
            disabled={
              solved
            }
            onClick={
              handleClose
            }
          >
            닫기
          </button>
        </div>

        {!solved && (
          <div
            style={{
              marginTop: 10,
              fontSize: 11,
              opacity: 0.52,
              letterSpacing:
                "0.04em",
              textAlign:
                "center",
            }}
          >
            방향키 선택 · Enter 확인 · 1~9 바로 선택 · ESC 닫기 · R 초기화 · Backspace 되돌리기
          </div>
        )}
      </div>
    </div>
  );
}

function MemoryEffectOverlay({
  effect,
  reduceFlashing = false,
}) {
  if (!effect) {
    return null;
  }

  const intensity =
    Math.max(
      0,
      Math.min(
        1,
        Number(
          effect.intensity
        ) || 0.6
      )
    );

  const mode =
    effect.mode === "reconstruct"
      ? "reconstruct"
      : effect.mode === "exit"
        ? "exit"
        : "enter";

  const durationMs =
    Math.max(
      120,
      Number(
        effect.durationMs
      ) || 900
    );

  const animationName =
    reduceFlashing
      ? "memoryForestMemoryFadeReducedV32"
      : mode === "exit"
        ? "memoryForestMemoryExitV32"
        : mode === "reconstruct"
          ? "memoryForestMemoryReconstructV32"
          : "memoryForestMemoryEnterV32";

  return (
    <div
      key={
        effect.id
      }
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 8950,
        pointerEvents: "none",
        overflow: "hidden",
        opacity:
          0.3 +
          intensity * 0.55,
        animation:
          `${animationName} ${durationMs}ms ease-in-out forwards`,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            mode === "reconstruct"
              ? "radial-gradient(circle at center, rgba(230,230,230,0.16), rgba(8,8,12,0.68) 72%)"
              : "radial-gradient(circle at center, rgba(255,255,255,0.05), rgba(0,0,0,0.76) 76%)",
          backdropFilter:
            `grayscale(${0.25 + intensity * 0.5}) blur(${intensity * 1.6}px)`,
        }}
      />

      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity:
            0.08 +
            intensity * 0.12,
          backgroundImage:
            "repeating-linear-gradient(0deg, rgba(255,255,255,0.07) 0px, rgba(255,255,255,0.07) 1px, transparent 1px, transparent 4px)",
          mixBlendMode:
            "screen",
        }}
      />

      <div
        style={{
          position: "absolute",
          inset: 0,
          boxShadow:
            `inset 0 0 ${110 + intensity * 120}px rgba(0,0,0,${0.52 + intensity * 0.28})`,
        }}
      />

      <style>
        {`
          @keyframes memoryForestMemoryEnterV32 {
            0% {
              opacity: 0;
              filter: blur(0px) contrast(1);
              transform: scale(1);
            }

            32% {
              opacity: 1;
              filter: blur(1.2px) contrast(1.2);
              transform: scale(1.012);
            }

            100% {
              opacity: 0.72;
              filter: blur(0.3px) contrast(1.08);
              transform: scale(1);
            }
          }

          @keyframes memoryForestMemoryReconstructV32 {
            0% {
              opacity: 0.2;
              filter: blur(1.6px) contrast(0.9);
              transform: scale(1.018);
            }

            55% {
              opacity: 1;
              filter: blur(0.2px) contrast(1.28);
              transform: scale(0.996);
            }

            100% {
              opacity: 0.68;
              filter: blur(0px) contrast(1.08);
              transform: scale(1);
            }
          }

          @keyframes memoryForestMemoryExitV32 {
            0% {
              opacity: 0.72;
              filter: blur(0.4px);
            }

            100% {
              opacity: 0;
              filter: blur(1.8px);
            }
          }

          @keyframes memoryForestMemoryFadeReducedV32 {
            0% {
              opacity: 0.52;
            }

            100% {
              opacity: 0.18;
            }
          }
        `}
      </style>
    </div>
  );
}

function MirrorWorldEffectOverlay({
  effect,
  reduceFlashing = false,
}) {
  if (!effect) {
    return null;
  }

  const intensity =
    Math.max(
      0,
      Math.min(
        1,
        Number(
          effect.intensity
        ) || 0.55
      )
    );

  const mode =
    effect.mode === "distort"
      ? "distort"
      : effect.mode === "exit"
        ? "exit"
        : "enter";

  const durationMs =
    Math.max(
      120,
      Number(
        effect.durationMs
      ) || 850
    );

  const animationName =
    reduceFlashing
      ? "memoryForestMirrorReducedV42"
      : mode === "exit"
        ? "memoryForestMirrorExitV42"
        : mode === "distort"
          ? "memoryForestMirrorDistortV42"
          : "memoryForestMirrorEnterV42";

  return (
    <div
      key={effect.id}
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 8920,
        overflow: "hidden",
        pointerEvents: "none",
        animation:
          `${animationName} ${durationMs}ms ease-in-out forwards`,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: "-3%",
          opacity:
            0.16 +
            intensity * 0.36,
          background:
            "linear-gradient(90deg, rgba(185,205,215,0.12), rgba(15,18,24,0.28) 48%, rgba(205,215,225,0.1))",
          backdropFilter:
            `grayscale(${0.18 + intensity * 0.34}) contrast(${1 + intensity * 0.3})`,
          transform:
            mode === "distort"
              ? "scaleX(-1) scale(1.018)"
              : "scaleX(-1) scale(1.004)",
          mixBlendMode:
            "screen",
        }}
      />

      <div
        style={{
          position: "absolute",
          left: "50%",
          top: 0,
          bottom: 0,
          width:
            1 +
            intensity * 2,
          transform:
            "translateX(-50%)",
          background:
            "rgba(235,240,245,0.22)",
          boxShadow:
            `0 0 ${24 + intensity * 44}px rgba(210,225,235,${0.08 + intensity * 0.16})`,
          opacity:
            0.35 +
            intensity * 0.35,
        }}
      />

      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity:
            0.05 +
            intensity * 0.11,
          backgroundImage:
            "repeating-linear-gradient(90deg, transparent 0 23px, rgba(255,255,255,0.05) 24px, transparent 25px)",
          transform:
            mode === "distort"
              ? "skewX(-0.8deg)"
              : "none",
        }}
      />

      <div
        style={{
          position: "absolute",
          inset: 0,
          boxShadow:
            `inset 0 0 ${100 + intensity * 140}px rgba(0,0,0,${0.5 + intensity * 0.2})`,
        }}
      />

      <style>
        {`
          @keyframes memoryForestMirrorEnterV42 {
            0% {
              opacity: 0;
              filter: blur(0px) contrast(1);
              transform: scale(1);
            }

            42% {
              opacity: 0.9;
              filter: blur(0.8px) contrast(1.22);
              transform: scale(1.008);
            }

            100% {
              opacity: 0.66;
              filter: blur(0.15px) contrast(1.08);
              transform: scale(1);
            }
          }

          @keyframes memoryForestMirrorDistortV42 {
            0% {
              opacity: 0.42;
              filter: blur(0.4px) contrast(1.04);
              transform: translateX(0);
            }

            35% {
              opacity: 0.9;
              filter: blur(1px) contrast(1.32);
              transform: translateX(-2px);
            }

            68% {
              opacity: 0.72;
              filter: blur(0.3px) contrast(1.16);
              transform: translateX(2px);
            }

            100% {
              opacity: 0.58;
              filter: blur(0.1px) contrast(1.08);
              transform: translateX(0);
            }
          }

          @keyframes memoryForestMirrorExitV42 {
            0% {
              opacity: 0.66;
              filter: blur(0.2px);
            }

            100% {
              opacity: 0;
              filter: blur(1.4px);
            }
          }

          @keyframes memoryForestMirrorReducedV42 {
            0% {
              opacity: 0.42;
            }

            100% {
              opacity: 0.18;
            }
          }
        `}
      </style>
    </div>
  );
}

const DEFAULT_CAMERA_STATE = {
  x: 0,
  y: 0,
  zoom: 1,
  shakeX: 0,
  shakeY: 0,
  transitionMs: 0,
  blackout: 0,
};

function clampCameraZoom(
  value
) {
  const number =
    Number(value);

  if (
    !Number.isFinite(number)
  ) {
    return 1;
  }

  return Math.max(
    0.75,
    Math.min(
      1.8,
      number
    )
  );
}

function normalizeCameraState(
  value,
  fallback =
    DEFAULT_CAMERA_STATE
) {
  const source =
    value &&
    typeof value ===
      "object" &&
    !Array.isArray(
      value
    )
      ? value
      : {};

  const base =
    fallback &&
    typeof fallback ===
      "object" &&
    !Array.isArray(
      fallback
    )
      ? fallback
      : DEFAULT_CAMERA_STATE;

  const finiteOrFallback = (
    input,
    fallbackValue
  ) => {
    const number =
      Number(input);

    return Number.isFinite(
      number
    )
      ? number
      : fallbackValue;
  };

  return {
    x:
      finiteOrFallback(
        source.x,
        finiteOrFallback(
          base.x,
          0
        )
      ),

    y:
      finiteOrFallback(
        source.y,
        finiteOrFallback(
          base.y,
          0
        )
      ),

    zoom:
      clampCameraZoom(
        source.zoom ??
          base.zoom ??
          1
      ),

    shakeX:
      finiteOrFallback(
        source.shakeX,
        finiteOrFallback(
          base.shakeX,
          0
        )
      ),

    shakeY:
      finiteOrFallback(
        source.shakeY,
        finiteOrFallback(
          base.shakeY,
          0
        )
      ),

    transitionMs:
      Math.max(
        0,
        finiteOrFallback(
          source.transitionMs,
          finiteOrFallback(
            base.transitionMs,
            0
          )
        )
      ),

    blackout:
      Math.max(
        0,
        Math.min(
          1,
          finiteOrFallback(
            source.blackout,
            finiteOrFallback(
              base.blackout,
              0
            )
          )
        )
      ),
  };
}

function getCameraFocusOffset(
  value = {}
) {
  const source =
    value &&
    typeof value ===
      "object" &&
    !Array.isArray(
      value
    )
      ? value
      : {};

  const x =
    Number(source.x);

  const y =
    Number(source.y);

  const safeZoom =
    clampCameraZoom(
      source.zoom ??
        1
    );

  return {
    x:
      GAME_WIDTH / 2 -
      (
        Number.isFinite(x)
          ? x
          : 0
      ) *
        safeZoom,

    y:
      GAME_HEIGHT / 2 -
      (
        Number.isFinite(y)
          ? y
          : 0
      ) *
        safeZoom,
  };
}

function isValidMapIdentifier(
  value
) {
  return (
    typeof value ===
      "string" &&
    value.length > 0 &&
    value === value.trim()
  );
}

function isValidRequiredDisplayText(
  value
) {
  return (
    typeof value ===
      "string" &&
    value.trim().length > 0
  );
}

function isValidOptionalDisplayText(
  value
) {
  return (
    value === undefined ||
    value === null ||
    typeof value ===
      "string"
  );
}

function normalizeMapRectEntry(
  entry
) {
  if (
    !entry ||
    typeof entry !==
      "object" ||
    Array.isArray(
      entry
    )
  ) {
    return null;
  }

  const x =
    Number(entry.x);

  const y =
    Number(entry.y);

  const width =
    Number(entry.width);

  const height =
    Number(entry.height);

  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }

  return {
    ...entry,
    x,
    y,
    width,
    height,
  };
}

function normalizeMapCollisions(
  collisions
) {
  if (!Array.isArray(collisions)) {
    return [];
  }

  const seenIds =
    new Set();

  const normalizedCollisions = [];

  for (
    const collision
    of collisions
  ) {
    const normalized =
      normalizeMapRectEntry(
        collision
      );

    if (
      !normalized ||
      !isValidMapIdentifier(
        normalized.id
      ) ||
      seenIds.has(
        normalized.id
      )
    ) {
      continue;
    }

    seenIds.add(
      normalized.id
    );

    normalizedCollisions.push(
      normalized
    );
  }

  return normalizedCollisions;
}

const SUPPORTED_INTERACTION_TYPES =
  new Set([
    "dialogue",
    "item",
    "door",
    "install",
    "transition",
    "checkpoint",
    "chapterEnd",
    "puzzle",
    "hide",
    "cutscene",
    "ending",
  ]);

function interactionHasRequiredData(
  interaction
) {
  if (
    !interaction ||
    typeof interaction !==
      "object" ||
    Array.isArray(
      interaction
    ) ||
    !SUPPORTED_INTERACTION_TYPES.has(
      interaction.type
    )
  ) {
    return false;
  }

  if (
    interaction.flag !==
      undefined &&
    !isValidMapIdentifier(
      interaction.flag
    )
  ) {
    return false;
  }

  if (
    interaction.choiceFlag !==
      undefined &&
    !isValidMapIdentifier(
      interaction.choiceFlag
    )
  ) {
    return false;
  }

  if (
    interaction.completeFlag !==
      undefined &&
    !isValidMapIdentifier(
      interaction.completeFlag
    )
  ) {
    return false;
  }

  if (
    interaction.type ===
    "item"
  ) {
    return isValidMapIdentifier(
      interaction.itemId
    );
  }

  if (
    interaction.type ===
    "install"
  ) {
    return (
      isValidMapIdentifier(
        interaction.requiredItem
      ) &&
      isValidMapIdentifier(
        interaction.installedFlag
      )
    );
  }

  if (
    interaction.type ===
    "transition"
  ) {
    return (
      isValidMapIdentifier(
        interaction.targetMapId
      ) &&
      isValidOptionalWorldPositionData(
        interaction.targetPosition
      )
    );
  }

  if (
    interaction.type ===
    "chapterEnd"
  ) {
    return isValidMapIdentifier(
      interaction.chapterId
    );
  }

  if (
    interaction.type ===
    "puzzle"
  ) {
    return isValidMapIdentifier(
      interaction.puzzleId
    );
  }

  if (
    interaction.type ===
    "cutscene"
  ) {
    return Boolean(
      interaction.cutscene &&
        typeof interaction.cutscene ===
          "object" &&
        !Array.isArray(
          interaction.cutscene
        ) &&
        Array.isArray(
          interaction.cutscene
            .steps
        ) &&
        interaction.cutscene
          .steps.length > 0
    );
  }

  if (
    interaction.type ===
    "ending"
  ) {
    return (
      interaction
        .requireChapterComplete ===
        undefined ||
      isValidMapIdentifier(
        interaction
          .requireChapterComplete
      )
    );
  }

  if (
    interaction.type ===
    "dialogue"
  ) {
    const normalizedLines =
      normalizeDialogueLineEntriesData(
        interaction.lines
      );

    const normalizedVariants =
      normalizeDialogueVariants(
        interaction.variants
      );

    const hasLines =
      normalizedLines.length >
        0;

    const hasVariants =
      normalizedVariants.length >
        0;

    return (
      hasLines ||
      hasVariants
    );
  }

  return true;
}

function normalizeInteractionRequirement(
  requirement
) {
  if (
    !requirement ||
    typeof requirement !==
      "object" ||
    Array.isArray(
      requirement
    ) ||
    typeof requirement.type !==
      "string" ||
    !isValidMapIdentifier(
      requirement.id
    )
  ) {
    return null;
  }

  if (
    ![
      "item",
      "flag",
      "door",
      "doorOpened",
      "collectible",
      "collectibleGroup",
    ].includes(
      requirement.type
    )
  ) {
    return null;
  }

  return {
    ...requirement,

    not:
      requirement.not ===
      true,
  };
}

function normalizeInteractionRequirements(
  requirements
) {
  if (
    !Array.isArray(
      requirements
    )
  ) {
    return [];
  }

  return requirements
    .map(
      normalizeInteractionRequirement
    )
    .filter(Boolean);
}

function normalizeDialogueLineEntriesData(
  lines
) {
  if (!Array.isArray(lines)) {
    return [];
  }

  const normalizedLines = [];

  for (const entry of lines) {
    if (
      typeof entry ===
      "string"
    ) {
      normalizedLines.push(
        entry
      );

      continue;
    }

    if (
      !entry ||
      typeof entry !==
        "object" ||
      Array.isArray(
        entry
      ) ||
      typeof entry.text !==
        "string"
    ) {
      continue;
    }

    if (
      entry.speaker !==
        undefined &&
      (
        typeof entry.speaker !==
          "string" ||
        entry.speaker.trim()
          .length === 0
      )
    ) {
      continue;
    }

    if (
      entry.typingSpeedMs !==
        undefined &&
      (
        entry.typingSpeedMs ===
          null ||
        (
          typeof entry.typingSpeedMs ===
            "string" &&
          entry.typingSpeedMs
            .trim()
            .length === 0
        ) ||
        !Number.isFinite(
          Number(
            entry.typingSpeedMs
          )
        ) ||
        Number(
          entry.typingSpeedMs
        ) < 0
      )
    ) {
      continue;
    }

    if (
      entry.autoAdvanceMs !==
        undefined &&
      (
        entry.autoAdvanceMs ===
          null ||
        (
          typeof entry.autoAdvanceMs ===
            "string" &&
          entry.autoAdvanceMs
            .trim()
            .length === 0
        ) ||
        !Number.isFinite(
          Number(
            entry.autoAdvanceMs
          )
        ) ||
        Number(
          entry.autoAdvanceMs
        ) < 0
      )
    ) {
      continue;
    }

    normalizedLines.push({
      ...entry,

      typingSpeedMs:
        entry.typingSpeedMs ===
          undefined
          ? undefined
          : Number(
              entry.typingSpeedMs
            ),

      autoAdvanceMs:
        entry.autoAdvanceMs ===
          undefined
          ? undefined
          : Number(
              entry.autoAdvanceMs
            ),
    });
  }

  return normalizedLines;
}

function normalizeDialogueChoicesData(
  choices
) {
  if (!Array.isArray(choices)) {
    return [];
  }

  const seenIds =
    new Set();

  const normalizedChoices = [];

  for (const choice of choices) {
    if (
      !choice ||
      typeof choice !==
        "object" ||
      Array.isArray(
        choice
      ) ||
      !isValidMapIdentifier(
        choice.id
      ) ||
      seenIds.has(
        choice.id
      ) ||
      typeof choice.label !==
        "string" ||
      choice.label.trim()
        .length === 0 ||
      (
        choice.flag !==
          undefined &&
        !isValidMapIdentifier(
          choice.flag
        )
      )
    ) {
      continue;
    }

    seenIds.add(
      choice.id
    );

    normalizedChoices.push({
      ...choice,
    });
  }

  return normalizedChoices;
}

function normalizeDialogueVariants(
  variants
) {
  if (!Array.isArray(variants)) {
    return [];
  }

  const normalizedVariants = [];

  for (const variant of variants) {
    if (
      !variant ||
      typeof variant !==
        "object" ||
      Array.isArray(
        variant
      ) ||
      !Array.isArray(
        variant.when
      ) ||
      variant.when.length === 0
    ) {
      continue;
    }

    const normalizedWhen =
      normalizeInteractionRequirements(
        variant.when
      );

    if (
      normalizedWhen.length !==
        variant.when.length
    ) {
      continue;
    }

    if (
      variant.choiceFlag !==
        undefined &&
      !isValidMapIdentifier(
        variant.choiceFlag
      )
    ) {
      continue;
    }

    if (
      variant.speaker !==
        undefined &&
      typeof variant.speaker !==
        "string"
    ) {
      continue;
    }

    if (
      variant.lines !==
        undefined &&
      !Array.isArray(
        variant.lines
      )
    ) {
      continue;
    }

    if (
      variant.choices !==
        undefined &&
      !Array.isArray(
        variant.choices
      )
    ) {
      continue;
    }

    const normalizedLines =
      variant.lines ===
        undefined
        ? undefined
        : normalizeDialogueLineEntriesData(
            variant.lines
          );

    const normalizedChoices =
      variant.choices ===
        undefined
        ? undefined
        : normalizeDialogueChoicesData(
            variant.choices
          );

    normalizedVariants.push({
      ...variant,
      when:
        normalizedWhen,
      lines:
        normalizedLines,
      choices:
        normalizedChoices,
    });
  }

  return normalizedVariants;
}

function normalizeMapInteractions(
  interactions
) {
  if (!Array.isArray(interactions)) {
    return [];
  }

  const seenIds =
    new Set();

  const normalizedInteractions = [];

  for (
    const interaction
    of interactions
  ) {
    const normalized =
      normalizeMapRectEntry(
        interaction
      );

    if (
      !normalized ||
      !isValidMapIdentifier(
        normalized.id
      ) ||
      seenIds.has(
        normalized.id
      ) ||
      typeof normalized.type !==
        "string" ||
      normalized.type.length ===
        0
    ) {
      continue;
    }

    if (
      !interactionHasRequiredData(
        normalized
      )
    ) {
      continue;
    }

    const requirementFields = [
      "requirements",
      "visibleWhen",
      "hiddenWhen",
    ];

    const normalizedRequirementLists =
      {};

    let invalidRequirementList =
      false;

    for (
      const field
      of requirementFields
    ) {
      const rawList =
        normalized[field];

      if (
        rawList ===
          undefined
      ) {
        normalizedRequirementLists[
          field
        ] = [];

        continue;
      }

      if (
        !Array.isArray(
          rawList
        )
      ) {
        invalidRequirementList =
          true;

        break;
      }

      const normalizedList =
        normalizeInteractionRequirements(
          rawList
        );

      if (
        normalizedList.length !==
          rawList.length
      ) {
        invalidRequirementList =
          true;

        break;
      }

      normalizedRequirementLists[
        field
      ] = normalizedList;
    }

    if (
      invalidRequirementList
    ) {
      continue;
    }

    let normalizedVariants =
      normalized.variants;

    let normalizedLines =
      normalized.lines;

    let normalizedChoices =
      normalized.choices;

    if (
      normalized.type ===
        "dialogue"
    ) {
      if (
        normalized.variants !==
          undefined
      ) {
        if (
          !Array.isArray(
            normalized.variants
          )
        ) {
          continue;
        }

        normalizedVariants =
          normalizeDialogueVariants(
            normalized.variants
          );

        if (
          normalizedVariants.length !==
            normalized.variants.length
        ) {
          continue;
        }
      } else {
        normalizedVariants = [];
      }

      if (
        normalized.lines !==
          undefined
      ) {
        if (
          !Array.isArray(
            normalized.lines
          )
        ) {
          continue;
        }

        normalizedLines =
          normalizeDialogueLineEntriesData(
            normalized.lines
          );

        if (
          normalizedLines.length !==
            normalized.lines.length
        ) {
          continue;
        }
      } else {
        normalizedLines = [];
      }

      if (
        normalized.choices !==
          undefined
      ) {
        if (
          !Array.isArray(
            normalized.choices
          )
        ) {
          continue;
        }

        normalizedChoices =
          normalizeDialogueChoicesData(
            normalized.choices
          );

        if (
          normalizedChoices.length !==
            normalized.choices.length
        ) {
          continue;
        }
      } else {
        normalizedChoices = [];
      }
    }

    const normalizedTargetPosition =
      normalized.type ===
        "transition"
        ? normalizeOptionalWorldPositionData(
            normalized.targetPosition
          )
        : normalized.targetPosition;

    if (
      normalized.type ===
        "transition" &&
      !isValidOptionalWorldPositionData(
        normalizedTargetPosition
      )
    ) {
      continue;
    }

    seenIds.add(
      normalized.id
    );

    normalizedInteractions.push({
      ...normalized,

      hideWhenComplete:
        normalized.hideWhenComplete ===
        true,

      requireObjectivesComplete:
        normalized.type ===
          "chapterEnd" &&
        normalized
          .requireObjectivesComplete ===
          true,

      requirements:
        normalizedRequirementLists
          .requirements,

      visibleWhen:
        normalizedRequirementLists
          .visibleWhen,

      hiddenWhen:
        normalizedRequirementLists
          .hiddenWhen,

      variants:
        normalizedVariants,

      lines:
        normalizedLines,

      choices:
        normalizedChoices,

      targetPosition:
        normalizedTargetPosition,
    });
  }

  return normalizedInteractions;
}

function normalizeMapObjectives(
  objectives
) {
  if (!Array.isArray(objectives)) {
    return [];
  }

  const seenFlags =
    new Set();

  const normalizedObjectives = [];

  for (
    const objective
    of objectives
  ) {
    if (
      !objective ||
      typeof objective !==
        "object" ||
      Array.isArray(
        objective
      ) ||
      !isValidMapIdentifier(
        objective.flag
      ) ||
      seenFlags.has(
        objective.flag
      )
    ) {
      continue;
    }

    const flag =
      objective.flag;

    seenFlags.add(
      flag
    );

    const label =
      typeof objective.label ===
        "string"
        ? objective.label.trim()
        : "";

    const requirementFields = [
      "visibleWhen",
      "hiddenWhen",
      "autoCompleteWhen",
    ];

    const normalizedRequirementLists =
      {};

    let invalidRequirementList =
      false;

    for (
      const field
      of requirementFields
    ) {
      const rawList =
        objective[field];

      if (
        rawList ===
          undefined
      ) {
        normalizedRequirementLists[
          field
        ] = [];

        continue;
      }

      if (
        !Array.isArray(
          rawList
        )
      ) {
        invalidRequirementList =
          true;

        break;
      }

      const normalizedList =
        normalizeInteractionRequirements(
          rawList
        );

      if (
        normalizedList.length !==
          rawList.length
      ) {
        invalidRequirementList =
          true;

        break;
      }

      normalizedRequirementLists[
        field
      ] = normalizedList;
    }

    if (
      invalidRequirementList
    ) {
      continue;
    }

    normalizedObjectives.push({
      ...objective,

      flag,

      hideWhenComplete:
        objective.hideWhenComplete ===
        true,

      requiredForProgress:
        objective.requiredForProgress !==
        false,

      visibleWhen:
        normalizedRequirementLists
          .visibleWhen,

      hiddenWhen:
        normalizedRequirementLists
          .hiddenWhen,

      autoCompleteWhen:
        normalizedRequirementLists
          .autoCompleteWhen,

      label:
        label ||
        "목표",
    });
  }

  return normalizedObjectives;
}

function normalizeEnemyConfig(
  enemy
) {
  if (
    !enemy ||
    typeof enemy !==
      "object" ||
    Array.isArray(
      enemy
    )
  ) {
    return null;
  }

  const startPosition =
    normalizeWorldPosition(
      enemy.startPosition
    );

  const patrolPoints =
    Array.isArray(
      enemy.patrolPoints
    )
      ? enemy.patrolPoints
          .map(
            (point) => {
              const normalizedPoint =
                normalizeWorldPosition(
                  point,
                  startPosition
                );

              if (
                !normalizedPoint ||
                !Number.isFinite(
                  normalizedPoint.x
                ) ||
                !Number.isFinite(
                  normalizedPoint.y
                )
              ) {
                return null;
              }

              const waitSeconds =
                Number.isFinite(
                  Number(
                    point
                      ?.waitSeconds
                  )
                )
                  ? Math.max(
                      0,
                      Math.min(
                        30,
                        Number(
                          point
                            .waitSeconds
                        )
                      )
                    )
                  : null;

              const lookDirection =
                [
                  "up",
                  "down",
                  "left",
                  "right",
                ].includes(
                  point
                    ?.lookDirection
                )
                  ? point
                      .lookDirection
                  : null;

              return {
                ...normalizedPoint,

                waitSeconds,

                lookDirection,
              };
            }
          )
          .filter(Boolean)
      : [];

  const safePatrolPoints =
    patrolPoints.length > 0
      ? patrolPoints
      : [
          {
            ...startPosition,
          },
        ];

  const positiveNumber = (
    value,
    fallback
  ) => {
    const number =
      Number(value);

    return (
      Number.isFinite(number) &&
      number > 0
    )
      ? number
      : fallback;
  };

  const patrolSpeed =
    positiveNumber(
      enemy.patrolSpeed,
      82
    );

  const chaseSpeed =
    positiveNumber(
      enemy.chaseSpeed,
      Math.max(
        patrolSpeed,
        155
      )
    );

  const detectDistance =
    positiveNumber(
      enemy.detectDistance,
      230
    );

  const loseDistance =
    positiveNumber(
      enemy.loseDistance,
      Math.max(
        detectDistance,
        360
      )
    );

  const catchDistance =
    positiveNumber(
      enemy.catchDistance,
      42
    );

  const detectSeconds =
    positiveNumber(
      enemy.detectSeconds,
      0.55
    );

  const searchSeconds =
    positiveNumber(
      enemy.searchSeconds,
      3.2
    );

  const runDetectDistanceMultiplier =
    Number.isFinite(
      Number(
        enemy
          .runDetectDistanceMultiplier
      )
    )
      ? Math.max(
          1,
          Math.min(
            3,
            Number(
              enemy
                .runDetectDistanceMultiplier
            )
          )
        )
      : 1;

  const walkHearingRadius =
    Number.isFinite(
      Number(
        enemy.walkHearingRadius
      )
    )
      ? Math.max(
          0,
          Number(
            enemy.walkHearingRadius
          )
        )
      : 0;

  const runHearingRadius =
    Number.isFinite(
      Number(
        enemy.runHearingRadius
      )
    )
      ? Math.max(
          walkHearingRadius,
          Number(
            enemy.runHearingRadius
          )
        )
      : walkHearingRadius;

  const hearingInvestigateSeconds =
    positiveNumber(
      enemy
        .hearingInvestigateSeconds,
      4.5
    );

  const chaseLoseSightSeconds =
    Number.isFinite(
      Number(
        enemy
          .chaseLoseSightSeconds
      )
    )
      ? Math.max(
          0,
          Math.min(
            3,
            Number(
              enemy
                .chaseLoseSightSeconds
            )
          )
        )
      : 0.45;

  const hiddenDiscoveryDistance =
    Number.isFinite(
      Number(
        enemy
          .hiddenDiscoveryDistance
      )
    )
      ? Math.max(
          0,
          Number(
            enemy
              .hiddenDiscoveryDistance
          )
        )
      : 0;

  const hiddenDiscoverySeconds =
    Number.isFinite(
      Number(
        enemy
          .hiddenDiscoverySeconds
      )
    )
      ? Math.max(
          0.1,
          Math.min(
            10,
            Number(
              enemy
                .hiddenDiscoverySeconds
            )
          )
        )
      : 1.1;

  const hiddenDiscoveryDamage =
    Number.isFinite(
      Number(
        enemy
          .hiddenDiscoveryDamage
      )
    )
      ? Math.max(
          0,
          Math.min(
            100,
            Number(
              enemy
                .hiddenDiscoveryDamage
            )
          )
        )
      : 20;

  const hiddenDiscoveryRequiresLineOfSight =
    enemy
      .hiddenDiscoveryRequiresLineOfSight !==
    false;

  const catchRequiresLineOfSight =
    enemy
      .catchRequiresLineOfSight !==
    false;

  const enemyFootstepSfxId =
    isValidMapIdentifier(
      enemy
        .footstepSfxId
    )
      ? enemy.footstepSfxId
      : null;

  const enemyChaseFootstepSfxId =
    isValidMapIdentifier(
      enemy
        .chaseFootstepSfxId
    )
      ? enemy.chaseFootstepSfxId
      : enemyFootstepSfxId;

  const enemyWalkStepDistance =
    positiveNumber(
      enemy
        .walkStepDistance,
      46
    );

  const enemyChaseStepDistance =
    positiveNumber(
      enemy
        .chaseStepDistance,
      34
    );

  const enemyFootstepVolume =
    Number.isFinite(
      Number(
        enemy
          .footstepVolume
      )
    )
      ? Math.max(
          0,
          Number(
            enemy
              .footstepVolume
          )
        )
      : 1;

  const enemyFootstepMaxDistance =
    positiveNumber(
      enemy
        .footstepMaxDistance,
      520
    );

  const enemyFootstepMinVolume =
    Number.isFinite(
      Number(
        enemy
          .footstepMinVolume
      )
    )
      ? Math.max(
          0,
          Math.min(
            1,
            Number(
              enemy
                .footstepMinVolume
            )
          )
        )
      : 0;

  const detectSfxId =
    isValidMapIdentifier(
      enemy.detectSfxId
    )
      ? enemy.detectSfxId
      : null;

  const chaseSfxId =
    isValidMapIdentifier(
      enemy.chaseSfxId
    )
      ? enemy.chaseSfxId
      : null;

  const searchSfxId =
    isValidMapIdentifier(
      enemy.searchSfxId
    )
      ? enemy.searchSfxId
      : null;

  const investigateSfxId =
    isValidMapIdentifier(
      enemy.investigateSfxId
    )
      ? enemy.investigateSfxId
      : null;

  const returnSfxId =
    isValidMapIdentifier(
      enemy.returnSfxId
    )
      ? enemy.returnSfxId
      : null;

  const stateSfxSpatial =
    enemy.stateSfxSpatial ===
    true;

  const stateSfxVolume =
    Number.isFinite(
      Number(
        enemy.stateSfxVolume
      )
    )
      ? Math.max(
          0,
          Number(
            enemy.stateSfxVolume
          )
        )
      : 1;

  const stateSfxMaxDistance =
    positiveNumber(
      enemy.stateSfxMaxDistance,
      640
    );

  const stateSfxMinVolume =
    Number.isFinite(
      Number(
        enemy.stateSfxMinVolume
      )
    )
      ? Math.max(
          0,
          Math.min(
            1,
            Number(
              enemy.stateSfxMinVolume
            )
          )
        )
      : 0;

  const patrolWaitSeconds =
    Number.isFinite(
      Number(
        enemy.patrolWaitSeconds
      )
    )
      ? Math.max(
          0,
          Math.min(
            30,
            Number(
              enemy.patrolWaitSeconds
            )
          )
        )
      : 0;

  const searchScanRadius =
    Number.isFinite(
      Number(
        enemy.searchScanRadius
      )
    )
      ? Math.max(
          0,
          Math.min(
            480,
            Number(
              enemy.searchScanRadius
            )
          )
        )
      : 0;

  const searchScanPointCount =
    Number.isFinite(
      Number(
        enemy.searchScanPointCount
      )
    )
      ? Math.max(
          2,
          Math.min(
            8,
            Math.round(
              Number(
                enemy.searchScanPointCount
              )
            )
          )
        )
      : 4;

  const searchScanDwellSeconds =
    Number.isFinite(
      Number(
        enemy.searchScanDwellSeconds
      )
    )
      ? Math.max(
          0,
          Math.min(
            4,
            Number(
              enemy.searchScanDwellSeconds
            )
          )
        )
      : 0.35;

  const stuckRecoverySeconds =
    Number.isFinite(
      Number(
        enemy.stuckRecoverySeconds
      )
    )
      ? Math.max(
          0.25,
          Math.min(
            5,
            Number(
              enemy.stuckRecoverySeconds
            )
          )
        )
      : 0.85;

  const chaseStuckRecoverySeconds =
    Number.isFinite(
      Number(
        enemy.chaseStuckRecoverySeconds
      )
    )
      ? Math.max(
          0.2,
          Math.min(
            3,
            Number(
              enemy.chaseStuckRecoverySeconds
            )
          )
        )
      : 0.65;

  const detourCommitSeconds =
    Number.isFinite(
      Number(
        enemy.detourCommitSeconds
      )
    )
      ? Math.max(
          0.1,
          Math.min(
            2,
            Number(
              enemy.detourCommitSeconds
            )
          )
        )
      : 0.4;

  const visionAngleDegrees =
    Number.isFinite(
      Number(
        enemy.visionAngleDegrees
      )
    )
      ? Math.max(
          20,
          Math.min(
            360,
            Number(
              enemy.visionAngleDegrees
            )
          )
        )
      : 360;

  const visionConeGraceSeconds =
    Number.isFinite(
      Number(
        enemy.visionConeGraceSeconds
      )
    )
      ? Math.max(
          0,
          Math.min(
            0.75,
            Number(
              enemy.visionConeGraceSeconds
            )
          )
        )
      : 0.12;

  const visionSampleSpread =
    Number.isFinite(
      Number(
        enemy.visionSampleSpread
      )
    )
      ? Math.max(
          0,
          Math.min(
            20,
            Number(
              enemy.visionSampleSpread
            )
          )
        )
      : 8;

  const normalizedEnemyId =
    isValidMapIdentifier(
      enemy.id
    )
      ? enemy.id
      : "enemy";

  return {
    ...enemy,

    id:
      normalizedEnemyId,

    startPosition,

    patrolPoints:
      safePatrolPoints,

    patrolSpeed,

    chaseSpeed,

    detectDistance,

    detectSeconds,

    loseDistance:
      Math.max(
        detectDistance,
        loseDistance
      ),

    catchDistance:

      Math.min(
        Math.max(
          1,
          catchDistance
        ),
        Math.max(
          detectDistance,
          loseDistance
        )
      ),

    searchSeconds,

    runDetectDistanceMultiplier,

    walkHearingRadius,

    runHearingRadius,

    hearingInvestigateSeconds,

    chaseLoseSightSeconds,

    hiddenDiscoveryDistance,

    hiddenDiscoverySeconds,

    hiddenDiscoveryDamage,

    hiddenDiscoveryRequiresLineOfSight,

    catchRequiresLineOfSight,

    footstepSfxId:
      enemyFootstepSfxId,

    chaseFootstepSfxId:
      enemyChaseFootstepSfxId,

    walkStepDistance:
      enemyWalkStepDistance,

    chaseStepDistance:
      enemyChaseStepDistance,

    footstepVolume:
      enemyFootstepVolume,

    footstepMaxDistance:
      enemyFootstepMaxDistance,

    footstepMinVolume:
      enemyFootstepMinVolume,

    detectSfxId,

    chaseSfxId,

    searchSfxId,

    investigateSfxId,

    returnSfxId,

    stateSfxSpatial,

    stateSfxVolume,

    stateSfxMaxDistance,

    stateSfxMinVolume,

    patrolWaitSeconds,

    searchScanRadius,

    searchScanPointCount,

    searchScanDwellSeconds,

    stuckRecoverySeconds,

    chaseStuckRecoverySeconds,

    detourCommitSeconds,

    visionAngleDegrees,

    visionConeGraceSeconds,

    visionSampleSpread,
  };
}

function ChapterScene({
  mapData,
  savedPosition,
  gameFlags,
  inventory,
  collectedItems,
  collectibles,
  doorStates,
  chapterProgress,
  flashlightOn,
  battery,
  dialogueTypingSpeedMs,
  dialogueAutoAdvance = false,
  screenShakeEnabled = true,
  reduceFlashing = false,
  paused,
  onSetFlag,
  onSetFlags,
  onOpenDoor,
  onCollectItem,
  onInstallItem,
  onPositionChange,
  onMapTransition,
  onRequestSave,
  onChapterComplete,
  onResolveEnding,
  onSolvePuzzle,
  onEnemyHit,
  onPlaySfx,
  onPlaySpatialSfx,
  enemyLure,
  onEnemyLureConsumed,
}) {
  const mapCollisions =
    useMemo(
      () =>
        normalizeMapCollisions(
          mapData?.collisions
        ),
      [mapData?.collisions]
    );

  const mapInteractions =
    useMemo(
      () =>
        normalizeMapInteractions(
          mapData?.interactions
        ),
      [mapData?.interactions]
    );

  const mapObjectives =
    useMemo(
      () =>
        normalizeMapObjectives(
          mapData?.objectives
        ),
      [mapData?.objectives]
    );

  const objectivesCompleteFlag =
    isValidMapIdentifier(
      mapData?.objectivesCompleteFlag
    )
      ? mapData.objectivesCompleteFlag
      : null;

  const activeObjectivesCompleteFlag =
    isValidMapIdentifier(
      mapData
        ?.activeObjectivesCompleteFlag
    )
      ? mapData
          .activeObjectivesCompleteFlag
      : null;

  const requiredObjectivesCompleteFlag =
    isValidMapIdentifier(
      mapData
        ?.requiredObjectivesCompleteFlag
    )
      ? mapData
          .requiredObjectivesCompleteFlag
      : null;

  const activeOptionalObjectivesCompleteFlag =
    isValidMapIdentifier(
      mapData
        ?.activeOptionalObjectivesCompleteFlag
    )
      ? mapData
          .activeOptionalObjectivesCompleteFlag
      : null;

  function getObjectiveNoticeKey(
    notice
  ) {
    if (
      !notice ||
      typeof notice !==
        "object"
    ) {
      return null;
    }

    if (
      notice.kind ===
        "complete" &&
      isValidMapIdentifier(
        notice.flag
      )
    ) {
      return `complete:${notice.flag}`;
    }

    if (
      notice.kind ===
        "new" &&
      Array.isArray(
        notice.flags
      ) &&
      notice.flags.length >
        0
    ) {
      const safeFlags =
        notice.flags.filter(
          (flag) =>
            isValidMapIdentifier(
              flag
            )
        );

      if (
        safeFlags.length ===
        0
      ) {
        return null;
      }

      return `new:${safeFlags.join(
        "|"
      )}`;
    }

    return null;
  }

  function displayObjectiveNotice(
    notice,
    durationMs
  ) {
    if (
      !notice ||
      typeof notice !==
        "object"
    ) {
      return false;
    }

    objectiveNoticeActiveRef
      .current = true;

    setObjectiveNotice(
      notice
    );

    if (
      objectiveNoticeTimerRef.current
    ) {
      clearTimeout(
        objectiveNoticeTimerRef.current
      );
    }

    objectiveNoticeTimerRef.current =
      window.setTimeout(
        () => {
          const finishedKey =
            getObjectiveNoticeKey(
              notice
            );

          if (finishedKey) {
            objectiveNoticeKeysRef
              .current.delete(
                finishedKey
              );
          }

          setObjectiveNotice(
            null
          );

          objectiveNoticeTimerRef.current =
            null;

          objectiveNoticeActiveRef
            .current = false;

          const next =
            objectiveNoticeQueueRef
              .current.shift();

          if (next) {
            displayObjectiveNotice(
              next.notice,
              next.durationMs
            );
          }
        },
        Math.max(
          250,
          Number(durationMs) ||
            1800
        )
      );

    return true;
  }

  function queueObjectiveNotice(
    notice,
    durationMs = 1800
  ) {
    if (
      !notice ||
      typeof notice !==
        "object"
    ) {
      return false;
    }

    const noticeKey =
      getObjectiveNoticeKey(
        notice
      );

    if (
      !noticeKey ||
      objectiveNoticeKeysRef
        .current.has(
          noticeKey
        )
    ) {
      return false;
    }

    objectiveNoticeKeysRef
      .current.add(
        noticeKey
      );

    if (
      objectiveNoticeActiveRef
        .current
    ) {
      const queueEntry = {
        notice,
        durationMs,
      };

      if (
        notice.kind ===
        "complete"
      ) {
        const firstNewIndex =
          objectiveNoticeQueueRef
            .current.findIndex(
              (entry) =>
                entry?.notice
                  ?.kind ===
                "new"
            );

        if (
          firstNewIndex >=
          0
        ) {
          objectiveNoticeQueueRef
            .current.splice(
              firstNewIndex,
              0,
              queueEntry
            );
        } else {
          objectiveNoticeQueueRef
            .current.push(
              queueEntry
            );
        }
      } else {
        objectiveNoticeQueueRef
          .current.push(
            queueEntry
          );
      }

      return true;
    }

    return displayObjectiveNotice(
      notice,
      durationMs
    );
  }

  function showObjectiveCompletion(
    flag
  ) {
    if (
      !isValidMapIdentifier(
        flag
      ) ||
      gameFlags[
        flag
      ] === true
    ) {
      return false;
    }

    const objective =
      mapObjectives.find(
        (entry) =>
          entry.flag ===
          flag
      );

    if (
      !objective ||
      !objectiveVisible(
        objective
      )
    ) {
      return false;
    }

    return queueObjectiveNotice(
      {
        kind: "complete",
        flag,
        label:
          objective.label,
      },
      1800
    );
  }

  function showObjectiveReveals(
    objectives
  ) {
    const safeObjectives =
      Array.isArray(
        objectives
      )
        ? objectives.filter(
            (objective) =>
              objective &&
              isValidMapIdentifier(
                objective.flag
              ) &&
              typeof objective.label ===
                "string" &&
              objective.label.trim()
                .length > 0
          )
        : [];

    if (
      safeObjectives.length ===
      0
    ) {
      return false;
    }

    return queueObjectiveNotice(
      {
        kind: "new",

        flags:
          safeObjectives.map(
            (objective) =>
              objective.flag
          ),

        labels:
          safeObjectives.map(
            (objective) =>
              objective.label
          ),
      },
      Math.min(
        3200,
        1800 +
          Math.max(
            0,
            safeObjectives.length -
              1
          ) *
            450
      )
    );
  }

  function clearJumpScareRetryAttempts(
    eventId
  ) {
    if (
      !isValidMapIdentifier(
        eventId
      )
    ) {
      return false;
    }

    jumpScareRetryAttemptsRef.current
      .delete(
        eventId
      );

    return true;
  }

  function registerJumpScareRetryFailure(
    eventId
  ) {
    if (
      !isValidMapIdentifier(
        eventId
      )
    ) {
      return 0;
    }

    const next =
      (
        jumpScareRetryAttemptsRef.current
          .get(
            eventId
          ) ||
        0
      ) + 1;

    jumpScareRetryAttemptsRef.current
      .set(
        eventId,
        next
      );

    return next;
  }

  function clearJumpScareRetryLock(
    eventId
  ) {
    if (
      !isValidMapIdentifier(
        eventId
      )
    ) {
      return false;
    }

    jumpScareRetryLocksRef.current
      .delete(
        eventId
      );

    const timer =
      jumpScareRetryTimersRef.current
        .get(
          eventId
        );

    if (timer) {
      clearTimeout(
        timer
      );

      jumpScareRetryTimersRef.current
        .delete(
          eventId
        );
    }

    return true;
  }

  function lockJumpScareRetry(
    eventId,
    durationMs = 1200
  ) {
    if (
      !isValidMapIdentifier(
        eventId
      )
    ) {
      return false;
    }

    clearJumpScareRetryLock(
      eventId
    );

    jumpScareRetryLocksRef.current
      .add(
        eventId
      );

    const timer =
      window.setTimeout(
        () => {
          jumpScareRetryLocksRef.current
            .delete(
              eventId
            );

          jumpScareRetryTimersRef.current
            .delete(
              eventId
            );
        },
        Math.max(
          500,
          Number(durationMs) ||
            1200
        )
      );

    jumpScareRetryTimersRef.current
      .set(
        eventId,
        timer
      );

    return true;
  }

  function clearAllJumpScareRetryLocks() {
    for (
      const timer
      of jumpScareRetryTimersRef.current
        .values()
    ) {
      clearTimeout(
        timer
      );
    }

    jumpScareRetryTimersRef.current
      .clear();

    jumpScareRetryLocksRef.current
      .clear();

    jumpScareRetryAttemptsRef.current
      .clear();
  }

  function completeJumpScareEvent(
    jumpScareEvent
  ) {
    if (
      !jumpScareEvent ||
      !isValidMapIdentifier(
        jumpScareEvent.seenFlag
      )
    ) {
      return false;
    }

    const flagEntries = [
      {
        id:
          jumpScareEvent.seenFlag,
        value: true,
      },
    ];

    if (
      isValidMapIdentifier(
        jumpScareEvent
          .objectiveCompleteFlag
      ) &&
      jumpScareEvent
        .objectiveCompleteFlag !==
        jumpScareEvent.seenFlag
    ) {
      flagEntries.push({
        id:
          jumpScareEvent
            .objectiveCompleteFlag,
        value: true,
      });
    }

    const applied =
      onSetFlags(
        flagEntries
      ) !== false;

    if (
      applied &&
      isValidMapIdentifier(
        jumpScareEvent
          .objectiveCompleteFlag
      )
    ) {
      showObjectiveCompletion(
        jumpScareEvent
          .objectiveCompleteFlag
      );
    }

    return applied;
  }

  function clearChaseCompletionFailureLock(
    eventId
  ) {
    if (
      !isValidMapIdentifier(
        eventId
      )
    ) {
      return false;
    }

    chaseCompletionFailureLocksRef.current
      .delete(
        eventId
      );

    const timer =
      chaseCompletionFailureLockTimersRef.current
        .get(
          eventId
        );

    if (timer) {
      clearTimeout(
        timer
      );

      chaseCompletionFailureLockTimersRef.current
        .delete(
          eventId
        );
    }

    return true;
  }

  function lockChaseCompletionFailure(
    eventId,
    durationMs = 3000
  ) {
    if (
      !isValidMapIdentifier(
        eventId
      )
    ) {
      return false;
    }

    clearChaseCompletionFailureLock(
      eventId
    );

    chaseCompletionFailureLocksRef.current
      .add(
        eventId
      );

    const timer =
      window.setTimeout(
        () => {
          chaseCompletionFailureLocksRef.current
            .delete(
              eventId
            );

          chaseCompletionFailureLockTimersRef.current
            .delete(
              eventId
            );
        },
        Math.max(
          1000,
          Number(durationMs) ||
            3000
        )
      );

    chaseCompletionFailureLockTimersRef.current
      .set(
        eventId,
        timer
      );

    return true;
  }

  function clearAllChaseCompletionFailureLocks() {
    for (
      const timer
      of chaseCompletionFailureLockTimersRef.current
        .values()
    ) {
      clearTimeout(
        timer
      );
    }

    chaseCompletionFailureLockTimersRef.current
      .clear();

    chaseCompletionFailureLocksRef.current
      .clear();
  }

  function clearChaseStartFailureLock(
    eventId
  ) {
    if (
      !isValidMapIdentifier(
        eventId
      )
    ) {
      return false;
    }

    chaseStartFailureLocksRef.current
      .delete(
        eventId
      );

    const timer =
      chaseStartFailureLockTimersRef.current
        .get(
          eventId
        );

    if (timer) {
      clearTimeout(
        timer
      );

      chaseStartFailureLockTimersRef.current
        .delete(
          eventId
        );
    }

    return true;
  }

  function clearChaseStartFailureAttempts(
    eventId
  ) {
    if (
      !isValidMapIdentifier(
        eventId
      )
    ) {
      return false;
    }

    chaseStartFailureAttemptsRef.current
      .delete(
        eventId
      );

    return true;
  }

  function registerChaseStartFailure(
    eventId
  ) {
    if (
      !isValidMapIdentifier(
        eventId
      )
    ) {
      return 0;
    }

    const next =
      (
        chaseStartFailureAttemptsRef.current
          .get(
            eventId
          ) ||
        0
      ) + 1;

    chaseStartFailureAttemptsRef.current
      .set(
        eventId,
        next
      );

    return next;
  }

  function lockChaseStartFailure(
    eventId,
    durationMs = 1200
  ) {
    if (
      !isValidMapIdentifier(
        eventId
      )
    ) {
      return false;
    }

    clearChaseStartFailureLock(
      eventId
    );

    chaseStartFailureLocksRef.current
      .add(
        eventId
      );

    const timer =
      window.setTimeout(
        () => {
          chaseStartFailureLocksRef.current
            .delete(
              eventId
            );

          chaseStartFailureLockTimersRef.current
            .delete(
              eventId
            );
        },
        Math.max(
          500,
          Number(durationMs) ||
            1200
        )
      );

    chaseStartFailureLockTimersRef.current
      .set(
        eventId,
        timer
      );

    return true;
  }

  function clearAllChaseStartFailureLocks() {
    for (
      const timer
      of chaseStartFailureLockTimersRef.current
        .values()
    ) {
      clearTimeout(
        timer
      );
    }

    chaseStartFailureLockTimersRef.current
      .clear();

    chaseStartFailureLocksRef.current
      .clear();

    chaseStartFailureAttemptsRef.current
      .clear();
  }

  function completeChaseEvent(
    chaseEvent
  ) {
    if (
      !chaseEvent ||
      !isValidMapIdentifier(
        chaseEvent.completeFlag
      )
    ) {
      return false;
    }

    const flagEntries = [
      {
        id:
          chaseEvent.completeFlag,
        value: true,
      },
    ];

    if (
      isValidMapIdentifier(
        chaseEvent
          .objectiveCompleteFlag
      ) &&
      chaseEvent
        .objectiveCompleteFlag !==
        chaseEvent.completeFlag
    ) {
      flagEntries.push({
        id:
          chaseEvent
            .objectiveCompleteFlag,
        value: true,
      });
    }

    const applied =
      onSetFlags(
        flagEntries
      ) !== false;

    if (
      applied &&
      isValidMapIdentifier(
        chaseEvent
          .objectiveCompleteFlag
      )
    ) {
      showObjectiveCompletion(
        chaseEvent
          .objectiveCompleteFlag
      );
    }

    return applied;
  }

  function completeInteraction(
    interaction
  ) {
    const completeFlag =
      interaction?.completeFlag;

    if (
      completeFlag ===
        undefined ||
      completeFlag === null
    ) {
      return true;
    }

    if (
      !isValidMapIdentifier(
        completeFlag
      )
    ) {
      return false;
    }

    const alreadyCompleted =
      gameFlags[
        completeFlag
      ] === true;

    const applied =
      onSetFlags([
        {
          id:
            completeFlag,
          value:
            true,
        },
      ]) !== false;

    if (
      applied &&
      !alreadyCompleted
    ) {
      showObjectiveCompletion(
        completeFlag
      );
    }

    return applied;
  }

  const safeStartPosition =
    normalizeWorldPosition(
      mapData?.startPosition
    );

  function getStartupPlayerCollisions() {
    const collisions = [
      ...mapCollisions,
    ];

    for (
      const interaction
      of mapInteractions
    ) {
      if (
        interaction.type !==
        "door"
      ) {
        continue;
      }

      const opened =
        doorStates[
          interaction.id
        ]?.opened === true;

      if (!opened) {
        collisions.push({
          id:
            `${interaction.id}_startup_collision`,
          x:
            interaction.x,
          y:
            interaction.y,
          width:
            interaction.width,
          height:
            interaction.height,
        });
      }
    }

    return collisions;
  }

  const startupPlayerCollisions =
    getStartupPlayerCollisions();

  function isStartupPlayerPositionSafe(
    position
  ) {
    const x =
      Number(
        position?.x
      );

    const y =
      Number(
        position?.y
      );

    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      x < 0 ||
      y < 0 ||
      x >
        GAME_WIDTH -
          PLAYER.width ||
      y >
        GAME_HEIGHT -
          PLAYER.height
    ) {
      return false;
    }

    const hitbox =
      getPlayerHitbox({
        x,
        y,
      });

    return !startupPlayerCollisions.some(
      (collision) =>
        overlap(
          hitbox,
          collision
        )
    );
  }

  function findNearestStartupPlayerPosition(
    origin,
    maxRadius = 160,
    step = 16
  ) {
    const normalizedOrigin =
      normalizeWorldPosition(
        origin,
        safeStartPosition
      );

    if (
      isStartupPlayerPositionSafe(
        normalizedOrigin
      )
    ) {
      return normalizedOrigin;
    }

    for (
      let radius = step;
      radius <= maxRadius;
      radius += step
    ) {
      for (
        let offsetY =
          -radius;
        offsetY <= radius;
        offsetY += step
      ) {
        for (
          let offsetX =
            -radius;
          offsetX <= radius;
          offsetX += step
        ) {
          if (
            Math.max(
              Math.abs(
                offsetX
              ),
              Math.abs(
                offsetY
              )
            ) !== radius
          ) {
            continue;
          }

          const candidate =
            normalizeWorldPosition(
              {
                x:
                  normalizedOrigin.x +
                  offsetX,
                y:
                  normalizedOrigin.y +
                  offsetY,
              },
              normalizedOrigin
            );

          if (
            isStartupPlayerPositionSafe(
              candidate
            )
          ) {
            return candidate;
          }
        }
      }
    }

    return null;
  }

  function resolveStartupPlayerPosition() {
    const normalizedSaved =
      normalizeWorldPosition(
        savedPosition,
        safeStartPosition
      );

    if (
      isStartupPlayerPositionSafe(
        normalizedSaved
      )
    ) {
      return normalizedSaved;
    }

    if (
      isStartupPlayerPositionSafe(
        safeStartPosition
      )
    ) {
      return safeStartPosition;
    }

    return (
      findNearestStartupPlayerPosition(
        safeStartPosition
      ) ||
      findNearestStartupPlayerPosition(
        normalizedSaved
      ) ||
      safeStartPosition
    );
  }

  const startingPosition =
    resolveStartupPlayerPosition();

  const normalizedJumpScareEvents =
    useMemo(
      () =>
        normalizeJumpScareEvents(
          mapData?.jumpScareEvents
        ),
      [mapData?.jumpScareEvents]
    );

  const normalizedChaseEvents =
    useMemo(
      () =>
        normalizeChaseEvents(
          mapData?.chaseEvents
        ),
      [mapData?.chaseEvents]
    );

  const [position, setPosition] =
    useState(startingPosition);

  const positionRef =
    useRef(startingPosition);

  useEffect(() => {
    const normalizedSaved =
      normalizeWorldPosition(
        savedPosition,
        safeStartPosition
      );

    if (
      normalizedSaved.x ===
        startingPosition.x &&
      normalizedSaved.y ===
        startingPosition.y
    ) {
      return;
    }

    onPositionChange(
      mapData.id,
      startingPosition
    );
  }, [
    mapData.id,
  ]);

  const [direction, setDirection] =
    useState("down");

  const mapActors =
    useMemo(
      () =>
        normalizeMapActors(
          mapData?.actors || []
        ),
      [mapData?.actors]
    );

  const initialActorState =
    useMemo(
      () =>
        Object.fromEntries(
          mapActors.map(
            (actor) => [
              actor.id,
              {
                ...actor,
              },
            ]
          )
        ),
      [mapActors]
    );

  const [
    actorStates,
    setActorStates,
  ] = useState(
    initialActorState
  );

  const actorStatesRef =
    useRef(
      initialActorState
    );

  useEffect(() => {
    actorStatesRef.current =
      initialActorState;

    setActorStates(
      initialActorState
    );
  }, [initialActorState]);

  function updateActorState(
    actorId,
    updater
  ) {
    if (
      !isValidMapIdentifier(
        actorId
      )
    ) {
      return false;
    }

    const current =
      actorStatesRef.current[
        actorId
      ];

    if (!current) {
      return false;
    }

    const candidate =
      typeof updater ===
        "function"
        ? updater({
            ...current,
          })
        : (
            updater &&
            typeof updater ===
              "object"
              ? {
                  ...current,
                  ...updater,
                }
              : null
          );

    if (
      !candidate ||
      typeof candidate !==
        "object" ||
      Array.isArray(
        candidate
      )
    ) {
      return false;
    }

    const nextX =
      Number(
        candidate.x
      );

    const nextY =
      Number(
        candidate.y
      );

    const nextWidth =
      Number(
        candidate.width
      );

    const nextHeight =
      Number(
        candidate.height
      );

    if (
      !Number.isFinite(
        nextX
      ) ||
      !Number.isFinite(
        nextY
      ) ||
      !Number.isFinite(
        nextWidth
      ) ||
      !Number.isFinite(
        nextHeight
      ) ||
      nextWidth <= 0 ||
      nextHeight <= 0
    ) {
      return false;
    }

    const normalizedCandidateDirection =
      normalizeActorDirection(
        candidate.direction
      );

    const nextDirection =
      normalizedCandidateDirection ===
        "down" &&
      candidate.direction !==
        "down"
        ? current.direction
        : normalizedCandidateDirection;

    const nextActor = {
      ...current,

      x:
        nextX,
      y:
        nextY,
      direction:
        nextDirection,
      visible:
        candidate.visible !==
        false,
      width:
        nextWidth,
      height:
        nextHeight,
    };

    const unchanged =
      current.x ===
        nextActor.x &&
      current.y ===
        nextActor.y &&
      current.direction ===
        nextActor.direction &&
      current.visible ===
        nextActor.visible &&
      current.width ===
        nextActor.width &&
      current.height ===
        nextActor.height;

    if (unchanged) {
      return true;
    }

    const nextStates = {
      ...actorStatesRef.current,

      [actorId]:
        nextActor,
    };

    actorStatesRef.current =
      nextStates;

    setActorStates(
      nextStates
    );

    return true;
  }

  const [moving, setMoving] =
    useState(false);

  const [running, setRunning] =
    useState(false);

  const [
    playerAnimationFrame,
    setPlayerAnimationFrame,
  ] = useState(0);

  const playerAnimationFrameRef =
    useRef(0);

  const playerAnimationDistanceRef =
    useRef(0);

  const [
    nearbyInteraction,
    setNearbyInteraction,
  ] = useState(null);

  const [
    activeDialogue,
    setActiveDialogue,
  ] = useState(null);

  const [
    selectedItem,
    setSelectedItem,
  ] = useState(null);

  const [
    activePuzzle,
    setActivePuzzle,
  ] = useState(null);

  const [
    activeCutscene,
    setActiveCutscene,
  ] = useState(null);

  const activeCutsceneRef =
    useRef(null);

  const cutsceneTimerRef =
    useRef(null);

  const cutsceneCompletionRetryTimerRef =
    useRef(null);

  const cutsceneCompletionRetryAttemptsRef =
    useRef(0);

  const cutsceneFrameRef =
    useRef(null);

  const [
    cameraState,
    setCameraState,
  ] = useState({
    ...DEFAULT_CAMERA_STATE,
  });

  const cameraStateRef =
    useRef({
      ...DEFAULT_CAMERA_STATE,
    });

  const cameraShakeFrameRef =
    useRef(null);

  const [
    memoryEffect,
    setMemoryEffect,
  ] = useState(null);

  const memoryEffectTimerRef =
    useRef(null);

  const [
    mirrorEffect,
    setMirrorEffect,
  ] = useState(null);

  const mirrorEffectTimerRef =
    useRef(null);

  function clearMemoryEffectTimer() {
    if (
      memoryEffectTimerRef.current
    ) {
      clearTimeout(
        memoryEffectTimerRef.current
      );

      memoryEffectTimerRef.current =
        null;
    }
  }

  function clearMemoryEffect() {
    clearMemoryEffectTimer();

    setMemoryEffect(
      null
    );
  }

  function clearMirrorEffectTimer() {
    if (
      mirrorEffectTimerRef.current
    ) {
      clearTimeout(
        mirrorEffectTimerRef.current
      );

      mirrorEffectTimerRef.current =
        null;
    }
  }

  function clearMirrorEffect() {
    clearMirrorEffectTimer();

    setMirrorEffect(
      null
    );
  }

  function setCameraStateSafe(
    next
  ) {
    const previous =
      normalizeCameraState(
        cameraStateRef.current
      );

    const candidate =
      typeof next ===
      "function"
        ? next(
            previous
          )
        : next;

    const resolved =
      normalizeCameraState(
        candidate,
        previous
      );

    cameraStateRef.current =
      resolved;

    setCameraState(
      resolved
    );

    return resolved;
  }

  function resetCamera(
    transitionMs = 450
  ) {
    setCameraStateSafe(
      (previous) => ({
        ...DEFAULT_CAMERA_STATE,

        transitionMs:
          Math.max(
            0,
            Number(
              transitionMs
            ) || 0
          ),

        blackout:
          previous.blackout,
      })
    );
  }

  function stopCameraShake() {
    if (
      cameraShakeFrameRef.current
    ) {
      cancelAnimationFrame(
        cameraShakeFrameRef.current
      );

      cameraShakeFrameRef.current =
        null;
    }

    setCameraStateSafe(
      (previous) => ({
        ...previous,
        shakeX: 0,
        shakeY: 0,
      })
    );
  }

  const [hidden, setHidden] =
    useState(false);

  const hiddenRef =
    useRef(false);

  const activeHideInteractionIdRef =
    useRef(null);

  const hideReentryCooldownsRef =
    useRef(new Map());

  const [message, setMessage] =
    useState("");

  const [
    messageKind,
    setMessageKind,
  ] = useState("info");

  const [
    objectiveNotice,
    setObjectiveNotice,
  ] = useState(null);

  const objectiveNoticeTimerRef =
    useRef(null);

  const objectiveNoticeQueueRef =
    useRef([]);

  const objectiveNoticeActiveRef =
    useRef(false);

  const objectiveNoticeKeysRef =
    useRef(new Set());

  const previousVisibleObjectiveFlagsRef =
    useRef(new Set());

  const objectiveVisibilityInitializedRef =
    useRef(false);

  const [
    activeChaseEvent,
    setActiveChaseEvent,
  ] = useState(null);

  const [
    activeJumpScare,
    setActiveJumpScare,
  ] = useState(null);

  const activeJumpScareRef =
    useRef(null);

  const jumpScareTimerRef =
    useRef(null);

  const jumpScareRetryLocksRef =
    useRef(new Set());

  const jumpScareRetryTimersRef =
    useRef(new Map());

  const jumpScareRetryAttemptsRef =
    useRef(new Map());

  const activeChaseEventRef =
    useRef(null);

  const chaseTimerRef =
    useRef(0);

  const chaseCompletionRetryTimerRef =
    useRef(0);

  const chaseCompletionRetryAttemptsRef =
    useRef(0);

  const chaseCompletionFailureLocksRef =
    useRef(new Set());

  const chaseCompletionFailureLockTimersRef =
    useRef(new Map());

  const chaseStartFailureLocksRef =
    useRef(new Set());

  const chaseStartFailureLockTimersRef =
    useRef(new Map());

  const chaseStartFailureAttemptsRef =
    useRef(new Map());

  const messageTimerRef =
    useRef(null);

  const keysRef =
    useRef({});

  const pausedRef =
    useRef(
      paused
    );

  const eLockRef =
    useRef(false);

  const doorInteractionLocksRef =
    useRef(new Set());

  const doorInteractionLockTimersRef =
    useRef(new Map());

  const doorOpeningTimersRef =
    useRef(new Map());

  const doorOpeningIdsRef =
    useRef(new Set());

  const doorFeedbackHoldUntilRef =
    useRef(0);

  const itemInteractionLocksRef =
    useRef(new Set());

  const itemInteractionLockTimersRef =
    useRef(new Map());

  const itemCompletionRetryTimersRef =
    useRef(new Map());

  const itemCompletionRetryAttemptsRef =
    useRef(new Map());

  const transitionInteractionLockRef =
    useRef(false);

  const transitionInteractionLockTimerRef =
    useRef(null);

  const installInteractionLocksRef =
    useRef(new Set());

  const installInteractionLockTimersRef =
    useRef(new Map());

  const checkpointInteractionLocksRef =
    useRef(new Set());

  const checkpointInteractionLockTimersRef =
    useRef(new Map());

  const blockingInteractionLocksRef =
    useRef(new Set());

  const blockingInteractionLockTimersRef =
    useRef(new Map());

  const progressionInteractionLocksRef =
    useRef(new Set());

  const progressionInteractionLockTimersRef =
    useRef(new Map());

  const hideInteractionLocksRef =
    useRef(new Set());

  const hideInteractionLockTimersRef =
    useRef(new Map());

  const dialogueCompletionLocksRef =
    useRef(new Set());

  const dialogueCompletionLockTimersRef =
    useRef(new Map());

  const puzzleCompletionLocksRef =
    useRef(new Set());

  const puzzleCompletionLockTimersRef =
    useRef(new Map());

  const cutsceneCompletionLocksRef =
    useRef(new Set());

  const cutsceneCompletionLockTimersRef =
    useRef(new Map());

  const animationRef =
    useRef(null);

  const previousTimeRef =
    useRef(null);

  const footstepDistanceRef =
    useRef(0);

  const positionSaveTimerRef =
    useRef(null);

  const dynamicCollisions =
    useMemo(() => {
      const collisions = [
        ...mapCollisions,
      ];

      for (
        const interaction
        of mapInteractions
      ) {
        if (
          interaction.type !==
          "door"
        ) {
          continue;
        }

        const opened =
          doorStates[
            interaction.id
          ]?.opened === true;

        if (!opened) {
          collisions.push({
            id:
              `${interaction.id}_collision`,
            x:
              interaction.x,
            y:
              interaction.y,
            width:
              interaction.width,
            height:
              interaction.height,
          });
        }
      }

      return collisions;
    }, [
      mapCollisions,
      mapInteractions,
      doorStates,
    ]);


  useEffect(() => {
    enemyPathCollisionRevisionRef.current +=
      1;

    clearEnemyPathCache();
  }, [
    dynamicCollisions,
  ]);

  useEffect(() => {
    for (
      const checkpointId
      of Array.from(
        checkpointInteractionLocksRef.current
      )
    ) {
      const checkpoint =
        mapInteractions.find(
          (interaction) =>
            interaction.type ===
              "checkpoint" &&
            interaction.id ===
              checkpointId
        );

      if (
        checkpoint &&
        isValidMapIdentifier(
          checkpoint.flag
        ) &&
        gameFlags[
          checkpoint.flag
        ] === true
      ) {
        clearCheckpointInteractionLock(
          checkpointId
        );
      }
    }
  }, [
    gameFlags,
    mapInteractions,
  ]);

  useEffect(() => {
    for (
      const installedFlag
      of Array.from(
        installInteractionLocksRef.current
      )
    ) {
      if (
        gameFlags[
          installedFlag
        ] === true
      ) {
        clearInstallInteractionLock(
          installedFlag
        );
      }
    }
  }, [
    gameFlags,
  ]);

  useEffect(() => {
    for (
      const interactionId
      of Array.from(
        itemInteractionLocksRef.current
      )
    ) {
      if (
        collectedItems[
          interactionId
        ] === true
      ) {
        clearItemInteractionLock(
          interactionId
        );
      }
    }
  }, [
    collectedItems,
  ]);


  useEffect(() => {
    for (
      const interactionId
      of Array.from(
        itemCompletionRetryAttemptsRef.current
          .keys()
      )
    ) {
      const interaction =
        mapInteractions.find(
          (entry) =>
            entry.id ===
              interactionId &&
            entry.type ===
              "item"
        );

      const completeFlag =
        interaction
          ?.completeFlag;

      if (
        isValidMapIdentifier(
          completeFlag
        ) &&
        gameFlags[
          completeFlag
        ] === true
      ) {
        clearItemCompletionRetry(
          interactionId
        );
      }
    }
  }, [
    gameFlags,
    mapInteractions,
  ]);

  useEffect(() => {
    for (
      const doorId
      of Array.from(
        doorInteractionLocksRef.current
      )
    ) {
      if (
        doorStates[
          doorId
        ]?.opened === true
      ) {
        clearDoorInteractionLock(
          doorId
        );
      }
    }
  }, [
    doorStates,
  ]);

  useEffect(() => {
    for (
      const doorId
      of Array.from(
        doorOpeningIdsRef.current
      )
    ) {
      if (
        doorStates[
          doorId
        ]?.opened === true
      ) {
        clearDoorOpeningState(
          doorId
        );

        clearDoorInteractionLock(
          doorId
        );
      }
    }
  }, [
    doorStates,
  ]);


  useEffect(() => {
    if (
      !paused ||
      !cutsceneCompletionRetryTimerRef.current
    ) {
      return;
    }

    clearTimeout(
      cutsceneCompletionRetryTimerRef.current
    );

    cutsceneCompletionRetryTimerRef.current =
      null;

    const current =
      activeCutsceneRef.current;

    if (!current) {
      return;
    }

    scheduleCutsceneCompletionRetry(
      current,
      750
    );
  }, [
    paused,
  ]);

  useEffect(() => {
    if (
      !paused ||
      !activeJumpScareRef.current
    ) {
      return;
    }

    clearHorrorEventRuntime({
      clearJumpScare:
        true,
      clearChase:
        false,
    });

    keysRef.current = {};
    setMoving(false);
    setRunning(false);

    footstepDistanceRef.current =
      0;

    resetPlayerMovementAnimation();
  }, [
    paused,
  ]);

  useEffect(() => {
    if (!paused) {
      return;
    }

    const pendingDoorIds =
      Array.from(
        doorOpeningIdsRef.current
      );

    if (
      pendingDoorIds.length ===
      0
    ) {
      return;
    }

    for (
      const doorId
      of pendingDoorIds
    ) {
      clearDoorOpeningState(
        doorId
      );

      clearDoorInteractionLock(
        doorId
      );
    }

    keysRef.current = {};
    setMoving(false);
    setRunning(false);

    footstepDistanceRef.current =
      0;

    resetPlayerMovementAnimation();
  }, [
    paused,
  ]);

  const enemyConfig =
    useMemo(
      () =>
        normalizeEnemyConfig(
          mapData?.enemy
        ),
      [mapData?.enemy]
    );

  const [
    enemyPosition,
    setEnemyPosition,
  ] = useState(
    enemyConfig
      ? {
          ...enemyConfig.startPosition,
        }
      : {
          x: -999,
          y: -999,
        }
  );

  const enemyPositionRef =
    useRef(
      enemyConfig
        ? {
            ...enemyConfig.startPosition,
          }
        : {
            x: -999,
            y: -999,
          }
    );

  const [
    enemyDirection,
    setEnemyDirection,
  ] = useState("down");

  const enemyDirectionRef =
    useRef("down");

  const [
    enemyMoving,
    setEnemyMoving,
  ] = useState(false);

  const enemyMovingRef =
    useRef(false);

  const [
    enemyAnimationFrame,
    setEnemyAnimationFrame,
  ] = useState(0);

  const enemyAnimationFrameRef =
    useRef(0);

  const enemyAnimationDistanceRef =
    useRef(0);

  const [
    enemyState,
    setEnemyState,
  ] = useState(
    enemyConfig
      ? ENEMY_AI_STATES.PATROL
      : ENEMY_AI_STATES.IDLE
  );

  const enemyStateRef =
    useRef(
      enemyConfig
        ? ENEMY_AI_STATES.PATROL
        : ENEMY_AI_STATES.IDLE
    );

  useEffect(() => {
    const nextPosition =
      enemyConfig
        ? {
            ...enemyConfig
              .startPosition,
          }
        : {
            x: -999,
            y: -999,
          };

    enemyPositionRef.current =
      nextPosition;

    setEnemyPosition(
      nextPosition
    );

    enemyDirectionRef.current =
      "down";

    setEnemyDirection(
      "down"
    );

    enemyMovingRef.current =
      false;

    setEnemyMoving(
      false
    );

    enemyAnimationFrameRef.current =
      0;

    setEnemyAnimationFrame(
      0
    );

    enemyAnimationDistanceRef.current =
      0;

    patrolIndexRef.current =
      0;

    patrolWaitTimerRef.current =
      0;

    patrolWaitDirectionRef.current =
      null;

    searchTimerRef.current =
      0;

    searchScanOriginRef.current =
      null;

    searchScanIndexRef.current =
      0;

    searchScanDwellTimerRef.current =
      0;

    enemyStuckTimerRef.current =
      0;

    enemyChaseStuckTimerRef.current =
      0;

    enemyDetourSideRef.current =
      0;

    enemyDetourCommitTimerRef.current =
      0;

    detectTimerRef.current =
      0;

    visionConeGraceTimerRef.current =
      0;

    investigateTimerRef.current =
      0;

    chaseLostSightTimerRef.current =
      0;

    hiddenDiscoveryTimerRef.current =
      0;

    enemyFootstepDistanceRef.current =
      0;

    heardPlayerPositionRef.current =
      null;

    lastSeenPlayerPositionRef.current =
      null;

    enemyPathRef.current = [];
    enemyPathTargetRef.current =
      null;
    enemyPathRefreshTimerRef.current =
      0;

    enemyPathBuildFailedRef.current =
      false;

    enemyPathCollisionRevisionRef.current =
      0;

    enemyPathBuiltCollisionRevisionRef.current =
      -1;

    clearHorrorEventRuntime({
      clearJumpScare:
        false,
      clearChase:
        true,
    });

    const resetEnemyState =
      enemyConfig
        ? ENEMY_AI_STATES.PATROL
        : ENEMY_AI_STATES.IDLE;

    enemyStateRef.current =
      resetEnemyState;

    setEnemyState(
      resetEnemyState
    );
  }, [
    enemyConfig,
  ]);

  const patrolIndexRef =
    useRef(0);

  const patrolWaitTimerRef =
    useRef(0);

  const patrolWaitDirectionRef =
    useRef(null);

  const searchTimerRef =
    useRef(0);

  const searchScanOriginRef =
    useRef(null);

  const searchScanIndexRef =
    useRef(0);

  const searchScanDwellTimerRef =
    useRef(0);

  const enemyStuckTimerRef =
    useRef(0);

  const enemyChaseStuckTimerRef =
    useRef(0);

  const enemyDetourSideRef =
    useRef(0);

  const enemyDetourCommitTimerRef =
    useRef(0);

  const detectTimerRef =
    useRef(0);

  const visionConeGraceTimerRef =
    useRef(0);

  const investigateTimerRef =
    useRef(0);

  const chaseLostSightTimerRef =
    useRef(0);

  const hiddenDiscoveryTimerRef =
    useRef(0);

  const enemyFootstepDistanceRef =
    useRef(0);

  const activeLureIdRef =
    useRef(null);

  const heardPlayerPositionRef =
    useRef(null);

  const lastSeenPlayerPositionRef =
    useRef(null);

  const enemyPathRef =
    useRef([]);

  const enemyPathTargetRef =
    useRef(null);

  const enemyPathRefreshTimerRef =
    useRef(0);

  const enemyPathBuildFailedRef =
    useRef(false);

  const enemyPathCollisionRevisionRef =
    useRef(0);

  const enemyPathBuiltCollisionRevisionRef =
    useRef(-1);

  const hitCooldownRef =
    useRef(false);

  function setEnemyMovingSafe(
    next
  ) {
    const normalized =
      next === true;

    if (
      enemyMovingRef.current ===
      normalized
    ) {
      return false;
    }

    enemyMovingRef.current =
      normalized;

    setEnemyMoving(
      normalized
    );

    return true;
  }

  function setEnemyAnimationFrameSafe(
    next
  ) {
    const normalized =
      Number(next) === 1
        ? 1
        : 0;

    if (
      enemyAnimationFrameRef.current ===
      normalized
    ) {
      return false;
    }

    enemyAnimationFrameRef.current =
      normalized;

    setEnemyAnimationFrame(
      normalized
    );

    return true;
  }

  function faceEnemyTowardPosition(
    from,
    target
  ) {
    if (!from || !target) {
      return false;
    }

    const dx =
      Number(target.x) -
      Number(from.x);

    const dy =
      Number(target.y) -
      Number(from.y);

    if (
      !Number.isFinite(dx) ||
      !Number.isFinite(dy) ||
      (
        Math.abs(dx) < 0.001 &&
        Math.abs(dy) < 0.001
      )
    ) {
      return false;
    }

    const nextDirection =
      Math.abs(dx) >
      Math.abs(dy)
        ? dx >= 0
          ? "right"
          : "left"
        : dy >= 0
          ? "down"
          : "up";

    return setEnemyDirectionSafe(
      nextDirection
    );
  }

  function resetEnemyMovementAnimation() {
    enemyAnimationDistanceRef.current =
      0;

    setEnemyMovingSafe(
      false
    );

    setEnemyAnimationFrameSafe(
      0
    );
  }

  function setEnemyDirectionSafe(
    next
  ) {
    if (
      next !== "up" &&
      next !== "down" &&
      next !== "left" &&
      next !== "right"
    ) {
      return false;
    }

    if (
      enemyDirectionRef.current ===
      next
    ) {
      return false;
    }

    enemyDirectionRef.current =
      next;

    setEnemyDirection(next);

    return true;
  }

  function updateEnemyDirectionFromMovement(
    from,
    to
  ) {
    if (!from || !to) {
      return false;
    }

    const dx =
      Number(to.x) -
      Number(from.x);

    const dy =
      Number(to.y) -
      Number(from.y);

    if (
      !Number.isFinite(dx) ||
      !Number.isFinite(dy)
    ) {
      return false;
    }

    if (
      Math.abs(dx) <
        0.001 &&
      Math.abs(dy) <
        0.001
    ) {
      return false;
    }

    const nextDirection =
      Math.abs(dx) >
      Math.abs(dy)
        ? dx < 0
          ? "left"
          : "right"
        : dy < 0
          ? "up"
          : "down";

    return setEnemyDirectionSafe(
      nextDirection
    );
  }

  function resetEnemySearchScan() {
    searchScanOriginRef.current =
      null;

    searchScanIndexRef.current =
      0;

    searchScanDwellTimerRef.current =
      0;
  }

  function beginEnemySearchScan(
    origin
  ) {
    if (
      !enemyConfig ||
      !origin ||
      enemyConfig.searchScanRadius <=
        0
    ) {
      resetEnemySearchScan();

      return false;
    }

    const x =
      Number(origin.x);

    const y =
      Number(origin.y);

    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y)
    ) {
      resetEnemySearchScan();

      return false;
    }

    searchScanOriginRef.current = {
      x,
      y,
    };

    searchScanIndexRef.current =
      0;

    searchScanDwellTimerRef.current =
      0;

    return true;
  }

  function isEnemySearchTargetWalkable(
    target
  ) {
    if (!target) {
      return false;
    }

    const x =
      Number(target.x);

    const y =
      Number(target.y);

    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y)
    ) {
      return false;
    }

    if (
      x < 0 ||
      y < 0 ||
      x >
        GAME_WIDTH -
          ENEMY.width ||
      y >
        GAME_HEIGHT -
          ENEMY.height
    ) {
      return false;
    }

    return !enemyCollidesAt(
      x,
      y
    );
  }

  function getEnemySearchScanTarget() {
    const origin =
      searchScanOriginRef.current;

    if (
      !enemyConfig ||
      !origin ||
      enemyConfig.searchScanRadius <=
        0
    ) {
      return null;
    }

    const pointCount =
      enemyConfig
        .searchScanPointCount;

    for (
      let offset = 0;
      offset < pointCount;
      offset += 1
    ) {
      const index =
        (
          searchScanIndexRef.current +
          offset
        ) %
        pointCount;

      const angle =
        (
          Math.PI *
          2 *
          index
        ) /
        pointCount;

      const candidate = {
        x:
          Math.max(
            0,
            Math.min(
              GAME_WIDTH -
                ENEMY.width,
              origin.x +
                Math.cos(angle) *
                  enemyConfig
                    .searchScanRadius
            )
          ),

        y:
          Math.max(
            0,
            Math.min(
              GAME_HEIGHT -
                ENEMY.height,
              origin.y +
                Math.sin(angle) *
                  enemyConfig
                    .searchScanRadius
            )
          ),
      };

      if (
        isEnemySearchTargetWalkable(
          candidate
        )
      ) {
        if (offset > 0) {
          searchScanIndexRef.current =
            index;

          searchScanDwellTimerRef.current =
            0;
        }

        return candidate;
      }
    }

    return null;
  }

  function playEnemyStateSfx(
    nextState
  ) {
    if (!enemyConfig) {
      return false;
    }

    let sfxId = null;

    if (
      nextState ===
      ENEMY_AI_STATES.DETECT
    ) {
      sfxId =
        enemyConfig.detectSfxId;
    } else if (
      nextState ===
      ENEMY_AI_STATES.CHASE
    ) {
      sfxId =
        enemyConfig.chaseSfxId;
    } else if (
      nextState ===
      ENEMY_AI_STATES.SEARCH
    ) {
      sfxId =
        enemyConfig.searchSfxId;
    } else if (
      nextState ===
      ENEMY_AI_STATES.INVESTIGATE
    ) {
      sfxId =
        enemyConfig.investigateSfxId;
    } else if (
      nextState ===
      ENEMY_AI_STATES.RETURN
    ) {
      sfxId =
        enemyConfig.returnSfxId;
    }

    if (!sfxId) {
      return false;
    }

    if (
      enemyConfig
        .stateSfxSpatial &&
      onPlaySpatialSfx
    ) {
      const sourceX =
        enemyPositionRef.current.x +
        ENEMY.width / 2;

      const sourceY =
        enemyPositionRef.current.y +
        ENEMY.height / 2;

      const listener =
        getPlayerCenter();

      onPlaySpatialSfx(
        sfxId,
        {
          sourceX,
          sourceY,
          listenerX:
            listener.x,
          listenerY:
            listener.y,
          maxDistance:
            enemyConfig
              .stateSfxMaxDistance,
          minVolume:
            enemyConfig
              .stateSfxMinVolume,
          volume:
            enemyConfig
              .stateSfxVolume,
        }
      );

      return true;
    }

    if (onPlaySfx) {
      onPlaySfx(
        sfxId,
        {
          volume:
            enemyConfig
              .stateSfxVolume,
        }
      );

      return true;
    }

    return false;
  }

  function setEnemyStateSafe(next) {
    const previous =
      enemyStateRef.current;

    if (previous === next) {
      return false;
    }

    enemyStateRef.current =
      next;

    setEnemyState(next);

    playEnemyStateSfx(
      next
    );

    return true;
  }

  function showMessage(
    text,
    kind = "info"
  ) {
    setMessage(text);
    setMessageKind(kind);

    if (
      messageTimerRef.current
    ) {
      clearTimeout(
        messageTimerRef.current
      );
    }

    messageTimerRef.current =
      window.setTimeout(
        () => {
          setMessage("");
        },
        1800
      );
  }

  function clearHorrorEventRuntime({
    clearJumpScare = true,
    clearChase = true,
  } = {}) {
    if (
      clearJumpScare &&
      jumpScareTimerRef.current
    ) {
      clearTimeout(
        jumpScareTimerRef.current
      );

      jumpScareTimerRef.current =
        null;
    }

    if (clearJumpScare) {
      activeJumpScareRef.current =
        null;

      setActiveJumpScare(
        null
      );
    }

    if (clearChase) {
      activeChaseEventRef.current =
        null;

      setActiveChaseEvent(
        null
      );

      chaseTimerRef.current =
        0;

      patrolWaitTimerRef.current =
        0;

      searchTimerRef.current =
        0;

      searchScanOriginRef.current =
        null;

      searchScanIndexRef.current =
        0;

      searchScanDwellTimerRef.current =
        0;

      enemyStuckTimerRef.current =
        0;

      enemyChaseStuckTimerRef.current =
        0;

      enemyDetourSideRef.current =
        0;

      enemyDetourCommitTimerRef.current =
        0;

      detectTimerRef.current =
        0;

      investigateTimerRef.current =
        0;

      chaseLostSightTimerRef.current =
        0;

      hiddenDiscoveryTimerRef.current =
        0;

      enemyFootstepDistanceRef.current =
        0;

      enemyAnimationDistanceRef.current =
        0;

      enemyMovingRef.current =
        false;

      setEnemyMoving(
        false
      );

      enemyAnimationFrameRef.current =
        0;

      setEnemyAnimationFrame(
        0
      );

      activeLureIdRef.current =
        null;

      heardPlayerPositionRef.current =
        null;

      lastSeenPlayerPositionRef.current =
        null;
    }
  }

  function collidesAt(x, y) {
    const hitbox =
      getPlayerHitbox({
        x,
        y,
      });

    return dynamicCollisions.some(
      (collision) =>
        overlap(
          hitbox,
          collision
        )
    );
  }

  function playerCanTravelDirectly(
    start,
    end
  ) {
    if (
      !start ||
      !end
    ) {
      return false;
    }

    const startX =
      Number(start.x);

    const startY =
      Number(start.y);

    const endX =
      Number(end.x);

    const endY =
      Number(end.y);

    if (
      !Number.isFinite(
        startX
      ) ||
      !Number.isFinite(
        startY
      ) ||
      !Number.isFinite(
        endX
      ) ||
      !Number.isFinite(
        endY
      )
    ) {
      return false;
    }

    const dx =
      endX -
      startX;

    const dy =
      endY -
      startY;

    const distance =
      Math.hypot(
        dx,
        dy
      );

    if (
      distance <=
      0.001
    ) {
      return (
        endX >= 0 &&
        endY >= 0 &&
        endX <=
          GAME_WIDTH -
            PLAYER.width &&
        endY <=
          GAME_HEIGHT -
            PLAYER.height &&
        !collidesAt(
          endX,
          endY
        )
      );
    }

    const sampleSpacing =
      6;

    const sampleCount =
      Math.max(
        1,
        Math.ceil(
          distance /
          sampleSpacing
        )
      );

    for (
      let index = 1;
      index <= sampleCount;
      index += 1
    ) {
      const ratio =
        index /
        sampleCount;

      const sampleX =
        startX +
        dx * ratio;

      const sampleY =
        startY +
        dy * ratio;

      if (
        sampleX < 0 ||
        sampleY < 0 ||
        sampleX >
          GAME_WIDTH -
            PLAYER.width ||
        sampleY >
          GAME_HEIGHT -
            PLAYER.height ||
        collidesAt(
          sampleX,
          sampleY
        )
      ) {
        return false;
      }
    }

    return true;
  }

  function getEnemyHitbox({
    x,
    y,
  }) {
    return {
      x:
        x + 12,

      y:
        y + 58,

      width:
        Math.max(
          18,
          ENEMY.width - 24
        ),

      height:
        Math.max(
          18,
          ENEMY.height - 64
        ),
    };
  }

  function enemyCollidesAt(
    x,
    y
  ) {
    const hitbox =
      getEnemyHitbox({
        x,
        y,
      });

    return dynamicCollisions.some(
      (collision) =>
        overlap(
          hitbox,
          collision
        )
    );
  }

  function isEnemyWorldPositionSafe(
    position
  ) {
    const x =
      Number(
        position?.x
      );

    const y =
      Number(
        position?.y
      );

    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      x < 0 ||
      y < 0 ||
      x >
        GAME_WIDTH -
          ENEMY.width ||
      y >
        GAME_HEIGHT -
          ENEMY.height
    ) {
      return false;
    }

    return !enemyCollidesAt(
      x,
      y
    );
  }

  function clearEnemyPathCache() {
    enemyPathRef.current = [];
    enemyPathTargetRef.current =
      null;
    enemyPathRefreshTimerRef.current =
      0;

    enemyPathBuildFailedRef.current =
      false;

    enemyPathBuiltCollisionRevisionRef.current =
      -1;
  }

  function isEnemyGridCellInBounds(
    gridX,
    gridY,
    cellSize
  ) {
    if (
      !Number.isFinite(
        gridX
      ) ||
      !Number.isFinite(
        gridY
      ) ||
      !Number.isFinite(
        cellSize
      ) ||
      cellSize <= 0
    ) {
      return false;
    }

    const maxGridX =
      Math.ceil(
        (
          GAME_WIDTH -
          ENEMY.width
        ) /
          cellSize
      );

    const maxGridY =
      Math.ceil(
        (
          GAME_HEIGHT -
          ENEMY.height
        ) /
          cellSize
      );

    return (
      gridX >= 0 &&
      gridY >= 0 &&
      gridX <= maxGridX &&
      gridY <= maxGridY
    );
  }

  function getEnemyGridPoint(
    gridX,
    gridY,
    cellSize
  ) {
    return {
      x:
        Math.max(
          0,
          Math.min(
            GAME_WIDTH -
              ENEMY.width,
            gridX * cellSize
          )
        ),

      y:
        Math.max(
          0,
          Math.min(
            GAME_HEIGHT -
              ENEMY.height,
            gridY * cellSize
          )
        ),
    };
  }

  function findNearestEnemyGridCell(
    position,
    cellSize,
    maxRadius = 3
  ) {
    if (!position) {
      return null;
    }

    const maxGridX =
      Math.ceil(
        (
          GAME_WIDTH -
          ENEMY.width
        ) /
          cellSize
      );

    const maxGridY =
      Math.ceil(
        (
          GAME_HEIGHT -
          ENEMY.height
        ) /
          cellSize
      );

    const baseGridX =
      Math.max(
        0,
        Math.min(
          maxGridX,
          Math.round(
            Number(position.x) /
              cellSize
          )
        )
      );

    const baseGridY =
      Math.max(
        0,
        Math.min(
          maxGridY,
          Math.round(
            Number(position.y) /
              cellSize
          )
        )
      );

    let best = null;
    let bestDistance =
      Infinity;

    for (
      let radius = 0;
      radius <= maxRadius;
      radius += 1
    ) {
      for (
        let offsetY =
          -radius;
        offsetY <= radius;
        offsetY += 1
      ) {
        for (
          let offsetX =
            -radius;
          offsetX <= radius;
          offsetX += 1
        ) {
          if (
            radius > 0 &&
            Math.max(
              Math.abs(offsetX),
              Math.abs(offsetY)
            ) !== radius
          ) {
            continue;
          }

          const gridX =
            baseGridX +
            offsetX;

          const gridY =
            baseGridY +
            offsetY;

          if (
            gridX < 0 ||
            gridY < 0 ||
            gridX > maxGridX ||
            gridY > maxGridY
          ) {
            continue;
          }

          const point =
            getEnemyGridPoint(
              gridX,
              gridY,
              cellSize
            );

          if (
            !isEnemyWorldPositionSafe(
              point
            )
          ) {
            continue;
          }

          const distance =
            getDistance(
              point,
              position
            );

          if (
            distance <
            bestDistance
          ) {
            bestDistance =
              distance;

            best = {
              gridX,
              gridY,
              point,
            };
          }
        }
      }

      if (best) {
        return best;
      }
    }

    return null;
  }

  function appendExactEnemyPathTarget(
    path,
    target
  ) {
    const safePath =
      Array.isArray(path)
        ? [...path]
        : [];

    if (
      safePath.length ===
        0 ||
      !target ||
      !isEnemyWorldPositionSafe(
        target
      )
    ) {
      return safePath;
    }

    const lastWaypoint =
      safePath[
        safePath.length - 1
      ];

    if (
      !enemyCanTravelDirectly(
        lastWaypoint,
        target
      )
    ) {
      return safePath;
    }

    if (
      getDistance(
        lastWaypoint,
        target
      ) <= 1
    ) {
      safePath[
        safePath.length - 1
      ] = {
        x:
          Number(target.x),
        y:
          Number(target.y),
      };

      return safePath;
    }

    safePath.push({
      x:
        Number(target.x),
      y:
        Number(target.y),
    });

    return safePath;
  }

  function buildEnemyGridPath(
    start,
    target
  ) {
    const cellSize = 32;

    const startCell =
      findNearestEnemyGridCell(
        start,
        cellSize,
        2
      );

    const targetCell =
      findNearestEnemyGridCell(
        target,
        cellSize,
        4
      );

    if (
      !startCell ||
      !targetCell
    ) {
      return [];
    }

    const keyOf = (
      gridX,
      gridY
    ) =>
      `${gridX},${gridY}`;

    const startKey =
      keyOf(
        startCell.gridX,
        startCell.gridY
      );

    const targetKey =
      keyOf(
        targetCell.gridX,
        targetCell.gridY
      );

    if (
      startKey ===
      targetKey
    ) {
      return appendExactEnemyPathTarget(
        [
          targetCell.point,
        ],
        target
      );
    }

    function enemyGridHeuristic(
      gridX,
      gridY
    ) {
      const deltaX =
        Math.abs(
          gridX -
            targetCell.gridX
        );

      const deltaY =
        Math.abs(
          gridY -
            targetCell.gridY
        );

      const diagonalSteps =
        Math.min(
          deltaX,
          deltaY
        );

      const straightSteps =
        Math.max(
          deltaX,
          deltaY
        ) -
        diagonalSteps;

      return (
        diagonalSteps *
          Math.SQRT2 +
        straightSteps
      );
    }

    const open = [
      {
        gridX:
          startCell.gridX,
        gridY:
          startCell.gridY,
        g: 0,
        f:
          enemyGridHeuristic(
            startCell.gridX,
            startCell.gridY
          ),
      },
    ];

    const cameFrom =
      new Map();

    const bestG =
      new Map([
        [
          startKey,
          0,
        ],
      ]);

    const closed =
      new Set();

    const directions = [
      {
        x: 1,
        y: 0,
        cost: 1,
      },
      {
        x: -1,
        y: 0,
        cost: 1,
      },
      {
        x: 0,
        y: 1,
        cost: 1,
      },
      {
        x: 0,
        y: -1,
        cost: 1,
      },
      {
        x: 1,
        y: 1,
        cost:
          Math.SQRT2,
      },
      {
        x: 1,
        y: -1,
        cost:
          Math.SQRT2,
      },
      {
        x: -1,
        y: 1,
        cost:
          Math.SQRT2,
      },
      {
        x: -1,
        y: -1,
        cost:
          Math.SQRT2,
      },
    ];

    let visited = 0;
    const maxVisited =
      1200;

    while (
      open.length > 0 &&
      visited < maxVisited
    ) {
      visited += 1;

      let bestIndex = 0;

      for (
        let index = 1;
        index < open.length;
        index += 1
      ) {
        if (
          open[index].f <
          open[bestIndex].f
        ) {
          bestIndex =
            index;
        }
      }

      const current =
        open.splice(
          bestIndex,
          1
        )[0];

      const currentKey =
        keyOf(
          current.gridX,
          current.gridY
        );

      if (
        closed.has(
          currentKey
        )
      ) {
        continue;
      }

      if (
        currentKey ===
        targetKey
      ) {
        const reversed = [];
        let cursorKey =
          targetKey;

        while (
          cursorKey &&
          cursorKey !==
            startKey
        ) {
          const [
            gridX,
            gridY,
          ] =
            cursorKey
              .split(",")
              .map(Number);

          reversed.push(
            getEnemyGridPoint(
              gridX,
              gridY,
              cellSize
            )
          );

          cursorKey =
            cameFrom.get(
              cursorKey
            );
        }

        reversed.reverse();

        if (
          reversed.length > 0
        ) {
          reversed[
            reversed.length - 1
          ] =
            targetCell.point;
        }

        return appendExactEnemyPathTarget(
          reversed,
          target
        );
      }

      closed.add(
        currentKey
      );

      const currentPoint =
        getEnemyGridPoint(
          current.gridX,
          current.gridY,
          cellSize
        );

      for (
        const direction
        of directions
      ) {
        const offsetX =
          direction.x;

        const offsetY =
          direction.y;

        const nextGridX =
          current.gridX +
          offsetX;

        const nextGridY =
          current.gridY +
          offsetY;

        if (
          !isEnemyGridCellInBounds(
            nextGridX,
            nextGridY,
            cellSize
          )
        ) {
          continue;
        }

        const diagonalMove =
          offsetX !== 0 &&
          offsetY !== 0;

        if (diagonalMove) {
          const sideXGridX =
            current.gridX +
            offsetX;

          const sideXGridY =
            current.gridY;

          const sideYGridX =
            current.gridX;

          const sideYGridY =
            current.gridY +
            offsetY;

          if (
            !isEnemyGridCellInBounds(
              sideXGridX,
              sideXGridY,
              cellSize
            ) ||
            !isEnemyGridCellInBounds(
              sideYGridX,
              sideYGridY,
              cellSize
            )
          ) {
            continue;
          }

          const sideXPoint =
            getEnemyGridPoint(
              sideXGridX,
              sideXGridY,
              cellSize
            );

          const sideYPoint =
            getEnemyGridPoint(
              sideYGridX,
              sideYGridY,
              cellSize
            );

          if (
            !isEnemyWorldPositionSafe(
              sideXPoint
            ) ||
            !isEnemyWorldPositionSafe(
              sideYPoint
            )
          ) {
            continue;
          }
        }

        const nextPoint =
          getEnemyGridPoint(
            nextGridX,
            nextGridY,
            cellSize
          );

        if (
          !isEnemyWorldPositionSafe(
            nextPoint
          )
        ) {
          continue;
        }

        if (
          !enemyCanTravelDirectly(
            currentPoint,
            nextPoint
          )
        ) {
          continue;
        }

        const nextKey =
          keyOf(
            nextGridX,
            nextGridY
          );

        if (
          closed.has(
            nextKey
          )
        ) {
          continue;
        }

        const tentativeG =
          current.g +
          direction.cost;

        if (
          tentativeG >=
          (
            bestG.get(
              nextKey
            ) ??
            Infinity
          )
        ) {
          continue;
        }

        cameFrom.set(
          nextKey,
          currentKey
        );

        bestG.set(
          nextKey,
          tentativeG
        );

        const heuristic =
          enemyGridHeuristic(
            nextGridX,
            nextGridY
          );

        open.push({
          gridX:
            nextGridX,
          gridY:
            nextGridY,
          g:
            tentativeG,
          f:
            tentativeG +
            heuristic,
        });
      }
    }

    return [];
  }

  function enemyCanTravelDirectly(
    start,
    end
  ) {
    if (
      !start ||
      !end
    ) {
      return false;
    }

    const dx =
      Number(end.x) -
      Number(start.x);

    const dy =
      Number(end.y) -
      Number(start.y);

    if (
      !Number.isFinite(dx) ||
      !Number.isFinite(dy)
    ) {
      return false;
    }

    const distance =
      Math.hypot(
        dx,
        dy
      );

    if (
      distance <=
      0.001
    ) {
      return true;
    }

    const sampleSpacing =
      8;

    const sampleCount =
      Math.max(
        1,
        Math.ceil(
          distance /
          sampleSpacing
        )
      );

    for (
      let index = 1;
      index <= sampleCount;
      index += 1
    ) {
      const ratio =
        index /
        sampleCount;

      const sample = {
        x:
          Number(start.x) +
          dx * ratio,

        y:
          Number(start.y) +
          dy * ratio,
      };

      if (
        !isEnemyWorldPositionSafe(
          sample
        )
      ) {
        return false;
      }
    }

    return true;
  }

  function getEnemyPathWaypoint(
    current,
    target
  ) {
    if (
      !current ||
      !target
    ) {
      clearEnemyPathCache();

      return null;
    }

    const previousTarget =
      enemyPathTargetRef.current;

    const targetMoved =
      !previousTarget ||
      getDistance(
        previousTarget,
        target
      ) > 48;

    const collisionRevisionChanged =
      enemyPathBuiltCollisionRevisionRef.current !==
      enemyPathCollisionRevisionRef.current;

    const hasCachedPath =
      enemyPathRef.current.length >
      0;

    const shouldRebuildPath =
      targetMoved ||
      collisionRevisionChanged ||
      enemyPathRefreshTimerRef.current <=
        0 ||
      (
        !hasCachedPath &&
        !enemyPathBuildFailedRef.current
      );

    if (shouldRebuildPath) {
      const nextPath =
        buildEnemyGridPath(
          current,
          target
        );

      enemyPathRef.current =
        nextPath;

      enemyPathBuildFailedRef.current =
        nextPath.length ===
        0;

      enemyPathBuiltCollisionRevisionRef.current =
        enemyPathCollisionRevisionRef.current;

      enemyPathTargetRef.current = {
        x:
          Number(target.x),
        y:
          Number(target.y),
      };

      enemyPathRefreshTimerRef.current =
        0.45;
    }

    while (
      enemyPathRef.current.length >
        0 &&
      getDistance(
        current,
        enemyPathRef.current[0]
      ) <= 12
    ) {
      enemyPathRef.current.shift();
    }

    if (
      enemyPathRef.current.length >
      0
    ) {
      enemyPathBuildFailedRef.current =
        false;
    }

    if (
      enemyPathRef.current.length >
      1
    ) {
      let furthestReachableIndex =
        0;

      for (
        let index =
          enemyPathRef.current.length -
          1;
        index > 0;
        index -= 1
      ) {
        if (
          enemyCanTravelDirectly(
            current,
            enemyPathRef.current[
              index
            ]
          )
        ) {
          furthestReachableIndex =
            index;

          break;
        }
      }

      if (
        furthestReachableIndex >
        0
      ) {
        enemyPathRef.current.splice(
          0,
          furthestReachableIndex
        );
      }
    }

    return (
      enemyPathRef.current[0] ||
      null
    );
  }

  function pointInsideRect(
    point,
    rect
  ) {
    return (
      point.x >= rect.x &&
      point.x <=
        rect.x + rect.width &&
      point.y >= rect.y &&
      point.y <=
        rect.y + rect.height
    );
  }

  function segmentIntersectsRect(
    start,
    end,
    rect
  ) {
    if (
      !start ||
      !end ||
      !rect
    ) {
      return false;
    }

    const minX =
      Number(rect.x);

    const minY =
      Number(rect.y);

    const maxX =
      minX +
      Number(rect.width);

    const maxY =
      minY +
      Number(rect.height);

    if (
      ![
        start.x,
        start.y,
        end.x,
        end.y,
        minX,
        minY,
        maxX,
        maxY,
      ].every(
        (value) =>
          Number.isFinite(
            Number(value)
          )
      )
    ) {
      return false;
    }

    const dx =
      end.x - start.x;

    const dy =
      end.y - start.y;

    let tMin = 0;
    let tMax = 1;

    const axes = [
      {
        p:
          -dx,
        q:
          start.x -
          minX,
      },
      {
        p:
          dx,
        q:
          maxX -
          start.x,
      },
      {
        p:
          -dy,
        q:
          start.y -
          minY,
      },
      {
        p:
          dy,
        q:
          maxY -
          start.y,
      },
    ];

    for (
      const axis
      of axes
    ) {
      if (
        Math.abs(axis.p) <
        0.000001
      ) {
        if (axis.q < 0) {
          return false;
        }

        continue;
      }

      const ratio =
        axis.q /
        axis.p;

      if (axis.p < 0) {
        tMin =
          Math.max(
            tMin,
            ratio
          );
      } else {
        tMax =
          Math.min(
            tMax,
            ratio
          );
      }

      if (
        tMin >
        tMax
      ) {
        return false;
      }
    }

    return true;
  }

  function enemyFacingVector() {
    switch (
      enemyDirectionRef.current
    ) {
      case "up":
        return {
          x: 0,
          y: -1,
        };

      case "left":
        return {
          x: -1,
          y: 0,
        };

      case "right":
        return {
          x: 1,
          y: 0,
        };

      case "down":
      default:
        return {
          x: 0,
          y: 1,
        };
    }
  }

  function enemyHasPlayerInVisionCone(
    enemyCenter,
    playerCenter
  ) {
    if (
      !enemyConfig ||
      !enemyCenter ||
      !playerCenter
    ) {
      return false;
    }

    const angleDegrees =
      enemyConfig
        .visionAngleDegrees;

    if (
      !Number.isFinite(
        Number(
          angleDegrees
        )
      ) ||
      angleDegrees >= 359.999
    ) {
      return true;
    }

    const dx =
      Number(playerCenter.x) -
      Number(enemyCenter.x);

    const dy =
      Number(playerCenter.y) -
      Number(enemyCenter.y);

    const length =
      Math.hypot(
        dx,
        dy
      );

    if (length < 0.001) {
      return true;
    }

    const facing =
      enemyFacingVector();

    const normalizedX =
      dx / length;

    const normalizedY =
      dy / length;

    const dot =
      Math.max(
        -1,
        Math.min(
          1,
          facing.x *
            normalizedX +
            facing.y *
              normalizedY
        )
      );

    const angleRadians =
      Math.acos(dot);

    const halfVisionRadians =
      (
        angleDegrees *
        Math.PI /
        180
      ) /
      2;

    return (
      angleRadians <=
      halfVisionRadians
    );
  }

  function enemyHasClearSightRay(
    enemyCenter,
    targetPoint
  ) {
    if (
      !enemyCenter ||
      !targetPoint
    ) {
      return false;
    }

    return !dynamicCollisions.some(
      (collision) => {
        if (
          !collision ||
          !Number.isFinite(
            Number(
              collision.x
            )
          ) ||
          !Number.isFinite(
            Number(
              collision.y
            )
          ) ||
          !Number.isFinite(
            Number(
              collision.width
            )
          ) ||
          !Number.isFinite(
            Number(
              collision.height
            )
          )
        ) {
          return false;
        }

        return segmentIntersectsRect(
          enemyCenter,
          targetPoint,
          collision
        );
      }
    );
  }

  function enemyHasLineOfSight(
    enemyCenter,
    playerCenter
  ) {
    if (
      !enemyCenter ||
      !playerCenter
    ) {
      return false;
    }

    if (
      enemyHasClearSightRay(
        enemyCenter,
        playerCenter
      )
    ) {
      return true;
    }

    const spread =
      Number(
        enemyConfig
          ?.visionSampleSpread
      );

    if (
      !Number.isFinite(spread) ||
      spread <= 0
    ) {
      return false;
    }

    const sampleOffsets = [
      {
        x: -spread,
        y: 0,
      },
      {
        x: spread,
        y: 0,
      },
      {
        x: 0,
        y: -spread,
      },
      {
        x: 0,
        y: spread,
      },
    ];

    return sampleOffsets.some(
      (offset) =>
        enemyHasClearSightRay(
          enemyCenter,
          {
            x:
              playerCenter.x +
              offset.x,
            y:
              playerCenter.y +
              offset.y,
          }
        )
    );
  }

  function getPlayerCenter() {
    return {
      x:
        positionRef.current.x +
        PLAYER.width / 2,
      y:
        positionRef.current.y +
        PLAYER.height / 2,
    };
  }

  function findNearestInteraction() {
    const playerCenter =
      getPlayerCenter();

    let nearest = null;
    let nearestDistance =
      Infinity;

    for (
      const interaction
      of mapInteractions
    ) {
      if (
        !interactionVisible(
          interaction
        )
      ) {
        continue;
      }

      if (
        interaction.type ===
          "item" &&
        collectedItems[
          interaction.id
        ] === true
      ) {
        continue;
      }

      const center = {
        x:
          interaction.x +
          interaction.width / 2,
        y:
          interaction.y +
          interaction.height / 2,
      };

      const distance =
        getDistance(
          playerCenter,
          center
        );

      if (
        distance <= 105 &&
        distance <
          nearestDistance
      ) {
        nearest =
          interaction;

        nearestDistance =
          distance;
      }
    }

    return nearest;
  }

  function requirementMet(
    requirement
  ) {
    if (!requirement) {
      return false;
    }

    let matched = false;

    if (
      requirement.type ===
      "item"
    ) {
      matched =
        inventoryHasItem(
          inventory,
          requirement.id
        );
    } else if (
      requirement.type ===
      "flag"
    ) {
      const value =
        gameFlags[
          requirement.id
        ];

      if (
        Object.prototype
          .hasOwnProperty.call(
            requirement,
            "equals"
          )
      ) {
        matched =
          value ===
          requirement.equals;
      } else {
        matched =
          value === true;
      }
    } else if (
      requirement.type ===
      "door"
    ) {
      matched =
        doorStates[
          requirement.id
        ]?.opened === true;
    }

    if (
      requirement.not ===
      true
    ) {
      return !matched;
    }

    return matched;
  }

  function requirementsMet(
    requirements = []
  ) {
    return evaluateRequirements(
      requirements,
      {
        inventory,
        gameFlags,
        doorStates,
        collectibles,
      }
    );
  }

  function getLockedDoorMessage(
    target
  ) {
    return createMissingRequirementMessage(
      target?.requirements,
      {
        inventory,
        gameFlags,
        doorStates,
        collectibles,
      },
      target?.lockedMessage ||
        "문이 잠겨 있다."
    );
  }

  function objectiveVisible(
    objective
  ) {
    if (
      !objective ||
      typeof objective !==
        "object"
    ) {
      return false;
    }

    const context = {
      inventory,
      gameFlags,
      doorStates,
      collectibles,
    };

    const visibleWhen =
      Array.isArray(
        objective.visibleWhen
      )
        ? objective.visibleWhen
        : [];

    const hiddenWhen =
      Array.isArray(
        objective.hiddenWhen
      )
        ? objective.hiddenWhen
        : [];

    if (
      visibleWhen.length > 0 &&
      !evaluateRequirements(
        visibleWhen,
        context
      )
    ) {
      return false;
    }

    if (
      hiddenWhen.length > 0 &&
      evaluateRequirements(
        hiddenWhen,
        context
      )
    ) {
      return false;
    }

    return true;
  }

  function getActiveObjectives() {
    return mapObjectives.filter(
      (objective) =>
        objectiveVisible(
          objective
        ) ||
        gameFlags[
          objective.flag
        ] === true
    );
  }

  function getRequiredActiveObjectives() {
    return getActiveObjectives().filter(
      (objective) =>
        objective
          .requiredForProgress !==
          false
    );
  }

  function getRemainingObjectiveCount() {
    return getRequiredActiveObjectives()
      .filter(
        (objective) =>
          gameFlags[
            objective.flag
          ] !== true
      )
      .length;
  }

  function interactionVisible(
    interaction
  ) {
    if (
      !interaction ||
      typeof interaction !==
        "object"
    ) {
      return false;
    }

    if (
      interaction.hideWhenComplete ===
        true &&
      isValidMapIdentifier(
        interaction.completeFlag
      ) &&
      gameFlags[
        interaction.completeFlag
      ] === true
    ) {
      return false;
    }

    const visibleWhen =
      Array.isArray(
        interaction.visibleWhen
      )
        ? interaction.visibleWhen
        : [];

    const hiddenWhen =
      Array.isArray(
        interaction.hiddenWhen
      )
        ? interaction.hiddenWhen
        : [];

    if (
      visibleWhen.length > 0 &&
      !requirementsMet(
        visibleWhen
      )
    ) {
      return false;
    }

    if (
      hiddenWhen.length > 0 &&
      requirementsMet(
        hiddenWhen
      )
    ) {
      return false;
    }

    return true;
  }

  function resolveDialogueTime(
    value,
    fallback
  ) {
    if (
      value === null ||
      (
        typeof value ===
          "string" &&
        value.trim().length ===
          0
      )
    ) {
      return fallback;
    }

    const number =
      Number(value);

    return Number.isFinite(
      number
    ) &&
      number >= 0
      ? number
      : fallback;
  }

  function resolveDialogue(
    interaction
  ) {
    if (
      !interaction ||
      typeof interaction !==
        "object" ||
      Array.isArray(
        interaction
      )
    ) {
      return null;
    }

    const variants =
      normalizeDialogueVariants(
        interaction.variants
      );

    const matchedVariant =
      variants.find(
        (variant) =>
          requirementsMet(
            variant.when
          )
      );

    const resolvedLines =
      normalizeDialogueLineEntriesData(
        matchedVariant?.lines ??
        interaction.lines ??
        []
      );

    const resolvedChoices =
      normalizeDialogueChoicesData(
        matchedVariant?.choices ??
        interaction.choices ??
        []
      );

    return {
      ...interaction,

      speaker:
        normalizeDialogueSpeaker(
          matchedVariant
            ?.speaker ??
          interaction.speaker,
          "수진"
        ),

      lines:
        Array.isArray(
          resolvedLines
        )
          ? resolvedLines
          : [],

      choices:
        Array.isArray(
          resolvedChoices
        )
          ? resolvedChoices
          : [],

      choiceFlag:
        matchedVariant
          ?.choiceFlag ??
        interaction.choiceFlag,

      typingSpeedMs:
        resolveDialogueTime(
          matchedVariant
            ?.typingSpeedMs,
          resolveDialogueTime(
            interaction
              .typingSpeedMs,
            dialogueTypingSpeedMs
          )
        ),

      autoAdvanceMs:
        resolveDialogueTime(
          matchedVariant
            ?.autoAdvanceMs,
          resolveDialogueTime(
            interaction
              .autoAdvanceMs,
            0
          )
        ),
    };
  }

  function clearCutsceneTimers() {
    if (
      cutsceneTimerRef.current
    ) {
      clearTimeout(
        cutsceneTimerRef.current
      );

      cutsceneTimerRef.current =
        null;
    }

    if (
      cutsceneCompletionRetryTimerRef.current
    ) {
      clearTimeout(
        cutsceneCompletionRetryTimerRef.current
      );

      cutsceneCompletionRetryTimerRef.current =
        null;
    }

    if (
      cutsceneFrameRef.current
    ) {
      cancelAnimationFrame(
        cutsceneFrameRef.current
      );

      cutsceneFrameRef.current =
        null;
    }
  }

  useEffect(() => {
    return () => {
      if (
        cameraShakeFrameRef.current
      ) {
        cancelAnimationFrame(
          cameraShakeFrameRef.current
        );
      }
    };
  }, []);


  function setCutsceneState(
    next
  ) {
    const previousId =
      activeCutsceneRef.current
        ?.id;

    const nextId =
      next?.id;

    if (
      !next ||
      (
        isValidMapIdentifier(
          nextId
        ) &&
        previousId !==
          nextId
      )
    ) {
      cutsceneCompletionRetryAttemptsRef.current =
        0;
    }

    activeCutsceneRef.current =
      next;

    setActiveCutscene(
      next
    );
  }

  function abortCutsceneCompletionRetry(
    cutsceneId,
    warningMessage
  ) {
    if (
      cutsceneCompletionRetryTimerRef.current
    ) {
      clearTimeout(
        cutsceneCompletionRetryTimerRef.current
      );

      cutsceneCompletionRetryTimerRef.current =
        null;
    }

    cutsceneCompletionRetryAttemptsRef.current =
      0;

    clearCutsceneCompletionLock(
      cutsceneId
    );

    setCutsceneState(null);

    stopCameraShake();
    resetCamera(500);
    clearMemoryEffect();
    clearMirrorEffect();

    keysRef.current = {};
    setMoving(false);
    setRunning(false);

    footstepDistanceRef.current =
      0;

    resetPlayerMovementAnimation();

    setNearbyInteraction(
      null
    );

    showMessage(
      warningMessage ||
        "컷신 완료 상태를 계속 저장하지 못해 컷신을 안전하게 종료했다. 다시 시도할 수 있다.",
      "warning"
    );

    return false;
  }

  function handleCutsceneCompletionPersistenceFailure(
    cutscene,
    warningMessage
  ) {
    const cutsceneId =
      cutscene?.id;

    if (
      !isValidMapIdentifier(
        cutsceneId
      )
    ) {
      return false;
    }

    clearCutsceneCompletionLock(
      cutsceneId
    );

    cutsceneCompletionRetryAttemptsRef.current +=
      1;

    if (
      cutsceneCompletionRetryAttemptsRef.current >=
      6
    ) {
      return abortCutsceneCompletionRetry(
        cutsceneId,
        "컷신 완료 상태 저장을 여러 번 실패해 컷신을 안전하게 종료했다. 저장 상태를 확인한 뒤 다시 시도할 수 있다."
      );
    }

    scheduleCutsceneCompletionRetry(
      cutscene,
      750
    );

    showMessage(
      warningMessage,
      "warning"
    );

    return false;
  }

  function scheduleCutsceneCompletionRetry(
    cutscene,
    delayMs = 750
  ) {
    const cutsceneId =
      cutscene?.id;

    if (
      !isValidMapIdentifier(
        cutsceneId
      )
    ) {
      return false;
    }

    if (
      cutsceneCompletionRetryTimerRef.current
    ) {
      clearTimeout(
        cutsceneCompletionRetryTimerRef.current
      );
    }

    cutsceneCompletionRetryTimerRef.current =
      window.setTimeout(
        () => {
          cutsceneCompletionRetryTimerRef.current =
            null;

          const current =
            activeCutsceneRef.current;

          if (
            !current ||
            current.id !==
              cutsceneId
          ) {
            return;
          }

          if (
            pausedRef.current ===
            true
          ) {
            scheduleCutsceneCompletionRetry(
              current,
              750
            );

            return;
          }

          completeCutscene(
            current
          );
        },
        Math.max(
          250,
          Number(delayMs) ||
            750
        )
      );

    return true;
  }

  function completeCutscene(
    cutscene
  ) {
    const cutsceneId =
      cutscene?.id;

    if (
      !isValidMapIdentifier(
        cutsceneId
      )
    ) {
      showMessage(
        "컷신 ID 데이터가 올바르지 않다.",
        "warning"
      );

      return false;
    }

    if (
      cutsceneCompletionLocksRef.current
        .has(
          cutsceneId
        )
    ) {
      return false;
    }

    const completionLocked =
      lockCutsceneCompletion(
        cutsceneId
      );

    if (!completionLocked) {
      return false;
    }

    clearCutsceneTimers();

    const flagEntries = [];

    if (
      cutscene?.completeFlag !==
        undefined
    ) {
      if (
        !isValidCutsceneIdentifier(
          cutscene.completeFlag
        )
      ) {
        clearCutsceneCompletionLock(
          cutsceneId
        );

        showMessage(
          "컷신 완료 플래그 데이터가 올바르지 않다.",
          "warning"
        );

        return false;
      }

      flagEntries.push({
        id:
          cutscene.completeFlag,
        value:
          true,
      });
    }

    const applied =
      onSetFlags(
        flagEntries
      );

    if (!applied) {
      return handleCutsceneCompletionPersistenceFailure(
        cutscene,
        "컷신 완료 상태를 저장하지 못했다. 잠시 후 다시 시도한다."
      );
    }

    const interactionCompleted =
      completeInteraction({
        completeFlag:
          cutscene
            ?.interactionCompleteFlag,
      });

    if (
      !interactionCompleted
    ) {
      return handleCutsceneCompletionPersistenceFailure(
        cutscene,
        "컷신 목표 완료 상태를 저장하지 못했다. 잠시 후 다시 시도한다."
      );
    }

    if (
      cutsceneCompletionRetryTimerRef.current
    ) {
      clearTimeout(
        cutsceneCompletionRetryTimerRef.current
      );

      cutsceneCompletionRetryTimerRef.current =
        null;
    }

    cutsceneCompletionRetryAttemptsRef.current =
      0;

    setCutsceneState(null);

    stopCameraShake();
    resetCamera(500);
    clearMemoryEffect();
    clearMirrorEffect();

    keysRef.current = {};
    setMoving(false);
    setRunning(false);

    footstepDistanceRef.current =
      0;

    resetPlayerMovementAnimation();

    setNearbyInteraction(
      null
    );

    window.setTimeout(
      () => {
        clearCutsceneCompletionLock(
          cutsceneId
        );
      },
      0
    );

    onPositionChange(
      mapData.id,
      positionRef.current
    );

    requestSceneSave();

    showMessage(
      "컷신 완료"
    );

    return true;
  }

  function advanceCutscene() {
    const current =
      activeCutsceneRef.current;

    if (!current) {
      return;
    }

    const nextIndex =
      current.stepIndex + 1;

    if (
      nextIndex >=
      current.steps.length
    ) {
      completeCutscene(
        current
      );

      return;
    }

    setCutsceneState({
      ...current,
      stepIndex:
        nextIndex,
    });
  }

  const SUPPORTED_CUTSCENE_STEP_TYPES =
    new Set([
      "wait",
      "message",
      "flag",
      "dialogue",
      "sfx",
      "spatialSfx",
      "actorVisible",
      "actorMove",
      "cameraFocus",
      "cameraReset",
      "cameraShake",
      "cameraZoom",
      "memoryEffect",
      "mirrorEffect",
      "fade",
      "playerMove",
    ]);

  function isValidCutsceneIdentifier(
    value
  ) {
    return (
      typeof value ===
        "string" &&
      value.length > 0 &&
      value === value.trim()
    );
  }

  function isFiniteCutsceneNumber(
    value
  ) {
    return Number.isFinite(
      Number(value)
    );
  }

  function isValidOptionalCutsceneTime(
    value
  ) {
    return (
      value === undefined ||
      (
        isFiniteCutsceneNumber(
          value
        ) &&
        Number(value) >= 0
      )
    );
  }

  function isValidOptionalCutsceneRange(
    value,
    min,
    max
  ) {
    if (
      value === undefined
    ) {
      return true;
    }

    if (
      !isFiniteCutsceneNumber(
        value
      )
    ) {
      return false;
    }

    const number =
      Number(value);

    return (
      number >= min &&
      number <= max
    );
  }

  function cutsceneNumberOrDefault(
    value,
    fallback
  ) {
    return value ===
      undefined
      ? fallback
      : Number(value);
  }

  function isValidCutscenePlayerPosition(
    x,
    y
  ) {
    const nextX =
      Number(x);

    const nextY =
      Number(y);

    if (
      !Number.isFinite(
        nextX
      ) ||
      !Number.isFinite(
        nextY
      )
    ) {
      return false;
    }

    return (
      nextX >= 0 &&
      nextY >= 0 &&
      nextX <=
        GAME_WIDTH -
          PLAYER.width &&
      nextY <=
        GAME_HEIGHT -
          PLAYER.height
    );
  }

  function isValidCutsceneStep(
    step
  ) {
    if (
      !step ||
      typeof step !==
        "object" ||
      Array.isArray(
        step
      ) ||
      typeof step.type !==
        "string" ||
      !SUPPORTED_CUTSCENE_STEP_TYPES.has(
        step.type
      )
    ) {
      return false;
    }

    if (
      !isValidOptionalCutsceneTime(
        step.durationMs
      ) ||
      !isValidOptionalCutsceneTime(
        step.holdMs
      ) ||
      !isValidOptionalCutsceneTime(
        step.typingSpeedMs
      ) ||
      !isValidOptionalCutsceneTime(
        step.autoAdvanceMs
      )
    ) {
      return false;
    }

    if (
      step.type ===
      "cameraShake" &&
      !isValidOptionalCutsceneRange(
        step.strength,
        0,
        30
      )
    ) {
      return false;
    }

    if (
      (
        step.type ===
          "memoryEffect" ||
        step.type ===
          "mirrorEffect"
      ) &&
      !isValidOptionalCutsceneRange(
        step.intensity,
        0,
        1
      )
    ) {
      return false;
    }

    if (
      step.type ===
        "memoryEffect" &&
      step.mode !==
        undefined &&
      ![
        "enter",
        "reconstruct",
        "exit",
      ].includes(
        step.mode
      )
    ) {
      return false;
    }

    if (
      step.type ===
        "mirrorEffect" &&
      step.mode !==
        undefined &&
      ![
        "enter",
        "distort",
        "exit",
      ].includes(
        step.mode
      )
    ) {
      return false;
    }

    if (
      step.type ===
      "fade" &&
      !isValidOptionalCutsceneRange(
        step.opacity,
        0,
        1
      )
    ) {
      return false;
    }

    if (
      step.type ===
      "message"
    ) {
      return (
        step.text ===
          undefined ||
        typeof step.text ===
          "string"
      );
    }

    if (
      step.type ===
      "flag"
    ) {
      return isValidCutsceneIdentifier(
        step.flag
      );
    }

    if (
      step.type ===
      "dialogue"
    ) {
      return (
        (
          step.speaker ===
            undefined ||
          typeof step.speaker ===
            "string"
        ) &&
        Array.isArray(
          step.lines
        ) &&
        step.lines.length > 0 &&
        step.lines.every(
          (line) =>
            typeof line ===
              "string"
        )
      );
    }

    if (
      step.type ===
        "actorVisible" ||
      step.type ===
        "actorMove"
    ) {
      if (
        !isValidCutsceneIdentifier(
          step.actorId
        )
      ) {
        return false;
      }

      if (
        step.type ===
        "actorMove"
      ) {
        return (
          (
            step.x ===
              undefined ||
            isFiniteCutsceneNumber(
              step.x
            )
          ) &&
          (
            step.y ===
              undefined ||
            isFiniteCutsceneNumber(
              step.y
            )
          ) &&
          (
            step.respectCollisions ===
              undefined ||
            typeof step.respectCollisions ===
              "boolean"
          ) &&
          (
            step.speed ===
              undefined ||
            (
              isFiniteCutsceneNumber(
                step.speed
              ) &&
              Number(
                step.speed
              ) > 0
            )
          )
        );
      }

      return (
        step.visible ===
          undefined ||
        typeof step.visible ===
          "boolean"
      );
    }

    if (
      step.type ===
      "cameraFocus"
    ) {
      return (
        isFiniteCutsceneNumber(
          step.x
        ) &&
        isFiniteCutsceneNumber(
          step.y
        ) &&
        isValidOptionalCutsceneRange(
          step.zoom,
          0.75,
          1.8
        )
      );
    }

    if (
      step.type ===
      "playerMove"
    ) {
      return (
        isValidCutscenePlayerPosition(
          step.x,
          step.y
        ) &&
        (
          step.speed ===
            undefined ||
          (
            isFiniteCutsceneNumber(
              step.speed
            ) &&
            Number(
              step.speed
            ) > 0
          )
        )
      );
    }

    if (
      step.type ===
      "cameraZoom"
    ) {
      return (
        isFiniteCutsceneNumber(
          step.zoom
        ) &&
        Number(step.zoom) >=
          0.75 &&
        Number(step.zoom) <=
          1.8
      );
    }

    if (
      step.type ===
        "sfx" ||
      step.type ===
        "spatialSfx"
    ) {
      if (
        !isValidCutsceneIdentifier(
          step.id
        ) ||
        !isValidOptionalCutsceneRange(
          step.volume,
          0,
          1
        ) ||
        !isValidOptionalCutsceneRange(
          step.playbackRate,
          0.25,
          4
        )
      ) {
        return false;
      }

      if (
        step.type ===
        "spatialSfx"
      ) {
        if (
          (
            step.x !==
              undefined &&
            !isFiniteCutsceneNumber(
              step.x
            )
          ) ||
          (
            step.y !==
              undefined &&
            !isFiniteCutsceneNumber(
              step.y
            )
          ) ||
          !isValidOptionalCutsceneRange(
            step.minVolume,
            0,
            1
          ) ||
          (
            step.maxDistance !==
              undefined &&
            (
              !isFiniteCutsceneNumber(
                step.maxDistance
              ) ||
              Number(
                step.maxDistance
              ) <= 0
            )
          )
        ) {
          return false;
        }
      }

      return true;
    }

    return true;
  }

  function startCutscene(
    cutscene,
    interactionCompleteFlag = null
  ) {
    if (
      !cutscene ||
      typeof cutscene !==
        "object" ||
      !isValidCutsceneIdentifier(
        cutscene.id
      ) ||
      !Array.isArray(
        cutscene.steps
      ) ||
      cutscene.steps.length === 0
    ) {
      showMessage(
        "컷신 데이터가 올바르지 않다.",
        "warning"
      );

      return false;
    }

    const invalidStepIndex =
      cutscene.steps.findIndex(
        (step) =>
          !isValidCutsceneStep(
            step
          )
      );

    if (
      invalidStepIndex !==
      -1
    ) {
      showMessage(
        `컷신 단계 데이터가 올바르지 않다. (${invalidStepIndex + 1})`,
        "warning"
      );

      return false;
    }

    if (
      cutscene.completeFlag !==
        undefined &&
      (
        typeof cutscene.completeFlag !==
          "string" ||
        cutscene.completeFlag.length ===
          0
      )
    ) {
      showMessage(
        "컷신 완료 플래그 데이터가 올바르지 않다.",
        "warning"
      );

      return false;
    }

    const missingActorStepIndex =
      cutscene.steps.findIndex(
        (step) =>
          (
            step.type ===
              "actorVisible" ||
            step.type ===
              "actorMove"
          ) &&
          !actorStatesRef.current[
            step.actorId
          ]
      );

    if (
      missingActorStepIndex !==
      -1
    ) {
      const missingStep =
        cutscene.steps[
          missingActorStepIndex
        ];

      showMessage(
        `컷신 배우 데이터를 찾을 수 없다. (${missingStep.actorId})`,
        "warning"
      );

      return false;
    }

    clearCutsceneTimers();
    clearMemoryEffect();
    clearMirrorEffect();

    keysRef.current = {};
    hiddenRef.current = false;
    activeHideInteractionIdRef.current =
      null;
    setHidden(false);
    setMoving(false);
    setRunning(false);

    footstepDistanceRef.current =
      0;

    resetPlayerMovementAnimation();

    setCutsceneState({
      ...cutscene,
      stepIndex: 0,

      interactionCompleteFlag:
        isValidMapIdentifier(
          interactionCompleteFlag
        )
          ? interactionCompleteFlag
          : null,
    });

    return true;
  }

  function requestSceneSave(
    message = ""
  ) {
    onRequestSave();

    if (message) {
      showMessage(
        message
      );
    }
  }

  function playEnemyMovementFootstep(
    enemyConfig,
    enemyPosition,
    enemyState
  ) {
    if (
      !enemyConfig ||
      !enemyPosition
    ) {
      return false;
    }

    const chaseLike =
      enemyState ===
        ENEMY_AI_STATES.CHASE;

    const sfxId =
      chaseLike
        ? enemyConfig
            .chaseFootstepSfxId
        : enemyConfig
            .footstepSfxId;

    if (!sfxId) {
      return false;
    }

    const sourceX =
      enemyPosition.x +
      ENEMY.width / 2;

    const sourceY =
      enemyPosition.y +
      ENEMY.height / 2;

    if (onPlaySpatialSfx) {
      const listener =
        getPlayerCenter();

      onPlaySpatialSfx(
        sfxId,
        {
          sourceX,
          sourceY,
          listenerX:
            listener.x,
          listenerY:
            listener.y,
          maxDistance:
            enemyConfig
              .footstepMaxDistance,
          minVolume:
            enemyConfig
              .footstepMinVolume,
          volume:
            enemyConfig
              .footstepVolume,
        }
      );

      return true;
    }

    if (onPlaySfx) {
      onPlaySfx(
        sfxId,
        {
          volume:
            enemyConfig
              .footstepVolume,
        }
      );

      return true;
    }

    return false;
  }

  function registerMovementNoise(
    isRunning
  ) {
    if (
      !enemyConfig ||
      hiddenRef.current ||
      activeChaseEventRef.current ||
      activeLureIdRef.current
    ) {
      return false;
    }

    const hearingRadius =
      isRunning
        ? enemyConfig
            .runHearingRadius
        : enemyConfig
            .walkHearingRadius;

    if (
      !Number.isFinite(
        hearingRadius
      ) ||
      hearingRadius <= 0
    ) {
      return false;
    }

    const enemyCenter = {
      x:
        enemyPositionRef.current.x +
        ENEMY.width / 2,

      y:
        enemyPositionRef.current.y +
        ENEMY.height / 2,
    };

    const playerCenter =
      getPlayerCenter();

    const distance =
      getDistance(
        enemyCenter,
        playerCenter
      );

    if (
      distance >
      hearingRadius
    ) {
      return false;
    }

    const currentState =
      enemyStateRef.current;

    if (
      currentState ===
        ENEMY_AI_STATES.CHASE ||
      currentState ===
        ENEMY_AI_STATES.DETECT
    ) {
      return false;
    }

    heardPlayerPositionRef.current = {
      x:
        positionRef.current.x,
      y:
        positionRef.current.y,
    };

    investigateTimerRef.current =
      enemyConfig
        .hearingInvestigateSeconds;

    setEnemyStateSafe(
      ENEMY_AI_STATES.INVESTIGATE
    );

    return true;
  }

  function setPlayerAnimationFrameSafe(
    next
  ) {
    const normalized =
      Number(next) === 1
        ? 1
        : 0;

    if (
      playerAnimationFrameRef.current ===
      normalized
    ) {
      return false;
    }

    playerAnimationFrameRef.current =
      normalized;

    setPlayerAnimationFrame(
      normalized
    );

    return true;
  }

  function resetPlayerMovementAnimation() {
    playerAnimationDistanceRef.current =
      0;

    setPlayerAnimationFrameSafe(
      0
    );
  }

  function advancePlayerMovementAnimation(
    movedDistance,
    isRunning
  ) {
    if (
      !Number.isFinite(
        Number(
          movedDistance
        )
      ) ||
      Number(movedDistance) <= 0
    ) {
      return false;
    }

    playerAnimationDistanceRef.current +=
      Number(
        movedDistance
      );

    const frameDistance =
      isRunning
        ? 18
        : 27;

    if (
      playerAnimationDistanceRef.current <
      frameDistance
    ) {
      return false;
    }

    playerAnimationDistanceRef.current %=
      frameDistance;

    return setPlayerAnimationFrameSafe(
      playerAnimationFrameRef.current ===
        0
        ? 1
        : 0
    );
  }

  function playMovementFootstep(
    isRunning
  ) {
    const walkSfxId =
      isValidMapIdentifier(
        mapData?.footstepSfxId
      )
        ? mapData.footstepSfxId
        : null;

    const runSfxId =
      isValidMapIdentifier(
        mapData?.runFootstepSfxId
      )
        ? mapData.runFootstepSfxId
        : walkSfxId;

    const sfxId =
      isRunning
        ? runSfxId
        : walkSfxId;

    if (
      !sfxId ||
      !onPlaySfx
    ) {
      return false;
    }

    const volume =
      Number.isFinite(
        Number(
          mapData
            ?.footstepVolume
        )
      )
        ? Math.max(
            0,
            Number(
              mapData
                .footstepVolume
            )
          )
        : 1;

    const basePlaybackRate =
      Number.isFinite(
        Number(
          mapData
            ?.footstepPlaybackRate
        )
      )
        ? Math.max(
            0.05,
            Number(
              mapData
                .footstepPlaybackRate
            )
          )
        : 1;

    const runPlaybackRate =
      Number.isFinite(
        Number(
          mapData
            ?.runFootstepPlaybackRate
        )
      )
        ? Math.max(
            0.05,
            Number(
              mapData
                .runFootstepPlaybackRate
            )
          )
        : basePlaybackRate;

    onPlaySfx(
      sfxId,
      {
        volume,

        playbackRate:
          isRunning
            ? runPlaybackRate
            : basePlaybackRate,
      }
    );

    return true;
  }

  function playInteractionShake(
    interaction,
    field
  ) {
    if (
      !interaction ||
      typeof interaction !==
        "object" ||
      typeof field !==
        "string"
    ) {
      return false;
    }

    const config =
      interaction[field];

    if (
      config !== true &&
      (
        !config ||
        typeof config !==
          "object" ||
        Array.isArray(
          config
        )
      )
    ) {
      return false;
    }

    const intensity =
      config === true
        ? 4
        : Number.isFinite(
            Number(
              config.intensity
            )
          )
        ? Math.max(
            0,
            Math.min(
              24,
              Number(
                config.intensity
              )
            )
          )
        : 4;

    const durationMs =
      config === true
        ? 180
        : Number.isFinite(
            Number(
              config.durationMs
            )
          )
        ? Math.max(
            0,
            Math.min(
              1600,
              Number(
                config.durationMs
              )
            )
          )
        : 180;

    if (
      intensity <= 0 ||
      durationMs <= 0
    ) {
      return false;
    }

    startCameraShake(
      intensity,
      durationMs
    );

    return true;
  }

  function playInteractionSfx(
    interaction,
    field
  ) {
    if (
      !interaction ||
      typeof interaction !==
        "object" ||
      typeof field !==
        "string" ||
      !isValidMapIdentifier(
        interaction[field]
      )
    ) {
      return false;
    }

    const sfxId =
      interaction[field];

    if (
      interaction.spatialSfx ===
        true &&
      onPlaySpatialSfx
    ) {
      const listenerX =
        positionRef.current.x +
        PLAYER.width / 2;

      const listenerY =
        positionRef.current.y +
        PLAYER.height / 2;

      const sourceX =
        Number.isFinite(
          Number(
            interaction.sfxX
          )
        )
          ? Number(
              interaction.sfxX
            )
          : Number(
              interaction.x
            ) +
            Number(
              interaction.width
            ) /
              2;

      const sourceY =
        Number.isFinite(
          Number(
            interaction.sfxY
          )
        )
          ? Number(
              interaction.sfxY
            )
          : Number(
              interaction.y
            ) +
            Number(
              interaction.height
            ) /
              2;

      onPlaySpatialSfx(
        sfxId,
        {
          listenerX,
          listenerY,
          sourceX,
          sourceY,

          maxDistance:
            Number.isFinite(
              Number(
                interaction
                  .sfxMaxDistance
              )
            )
              ? Math.max(
                  1,
                  Number(
                    interaction
                      .sfxMaxDistance
                  )
                )
              : 900,

          minVolume:
            Number.isFinite(
              Number(
                interaction
                  .sfxMinVolume
              )
            )
              ? Math.max(
                  0,
                  Math.min(
                    1,
                    Number(
                      interaction
                        .sfxMinVolume
                    )
                  )
                )
              : 0,

          volume:
            Number.isFinite(
              Number(
                interaction
                  .sfxVolume
              )
            )
              ? Math.max(
                  0,
                  Number(
                    interaction
                      .sfxVolume
                  )
                )
              : 1,

          playbackRate:
            Number.isFinite(
              Number(
                interaction
                  .sfxPlaybackRate
              )
            )
              ? Math.max(
                  0.05,
                  Number(
                    interaction
                      .sfxPlaybackRate
                  )
                )
              : 1,
        }
      );

      return true;
    }

    onPlaySfx?.(
      sfxId,
      {
        volume:
          Number.isFinite(
            Number(
              interaction
                .sfxVolume
            )
          )
            ? Math.max(
                0,
                Number(
                  interaction
                    .sfxVolume
                )
              )
            : 1,

        playbackRate:
          Number.isFinite(
            Number(
              interaction
                .sfxPlaybackRate
            )
          )
            ? Math.max(
                0.05,
                Number(
                  interaction
                    .sfxPlaybackRate
                )
              )
            : 1,
      }
    );

    return true;
  }

  function getHideReentryCooldownSeconds(
    interaction
  ) {
    if (
      !interaction ||
      interaction.type !==
        "hide"
    ) {
      return 0;
    }

    const seconds =
      Number(
        interaction
          .reentryCooldownSeconds
      );

    if (
      !Number.isFinite(seconds)
    ) {
      return 0;
    }

    return Math.max(
      0,
      Math.min(
        10,
        seconds
      )
    );
  }

  function getHideReentryCooldownRemaining(
    interactionId
  ) {
    if (!interactionId) {
      return 0;
    }

    const remaining =
      Number(
        hideReentryCooldownsRef.current
          .get(
            interactionId
          )
      );

    return Number.isFinite(
      remaining
    )
      ? Math.max(
          0,
          remaining
        )
      : 0;
  }

  function startHideReentryCooldown(
    interaction
  ) {
    const seconds =
      getHideReentryCooldownSeconds(
        interaction
      );

    if (
      seconds <= 0 ||
      !interaction?.id
    ) {
      return false;
    }

    hideReentryCooldownsRef.current.set(
      interaction.id,
      seconds
    );

    return true;
  }

  function tickHideReentryCooldowns(
    delta
  ) {
    if (
      !Number.isFinite(delta) ||
      delta <= 0 ||
      hideReentryCooldownsRef.current
        .size === 0
    ) {
      return;
    }

    for (
      const [
        interactionId,
        remaining,
      ]
      of hideReentryCooldownsRef.current
        .entries()
    ) {
      const next =
        Math.max(
          0,
          Number(remaining) -
            delta
        );

      if (next <= 0) {
        hideReentryCooldownsRef.current
          .delete(
            interactionId
          );
      } else {
        hideReentryCooldownsRef.current
          .set(
            interactionId,
            next
          );
      }
    }
  }

  function getActiveHideInteraction() {
    const activeHideId =
      activeHideInteractionIdRef.current;

    if (
      !hiddenRef.current ||
      !activeHideId
    ) {
      return null;
    }

    return (
      mapInteractions.find(
        (interaction) =>
          interaction.type ===
            "hide" &&
          interaction.id ===
            activeHideId &&
          interactionVisible(
            interaction
          )
      ) ??
      null
    );
  }

  function getCurrentInteractionTarget() {
    if (hiddenRef.current) {
      return getActiveHideInteraction();
    }

    return findNearestInteraction();
  }

  function clearDoorOpeningState(
    doorId
  ) {
    if (
      !isValidMapIdentifier(
        doorId
      )
    ) {
      return false;
    }

    const timer =
      doorOpeningTimersRef.current
        .get(
          doorId
        );

    if (timer) {
      clearTimeout(
        timer
      );

      doorOpeningTimersRef.current
        .delete(
          doorId
        );
    }

    doorOpeningIdsRef.current
      .delete(
        doorId
      );

    return true;
  }

  function clearAllDoorOpeningStates() {
    for (
      const timer
      of doorOpeningTimersRef.current
        .values()
    ) {
      clearTimeout(
        timer
      );
    }

    doorOpeningTimersRef.current
      .clear();

    doorOpeningIdsRef.current
      .clear();
  }

  function getDoorOpeningDelayMs(
    interaction
  ) {
    if (
      !interaction ||
      interaction.type !==
        "door"
    ) {
      return 0;
    }

    const value =
      Number(
        interaction
          .openDelayMs
      );

    if (
      !Number.isFinite(
        value
      )
    ) {
      return 0;
    }

    return Math.max(
      0,
      Math.min(
        1500,
        value
      )
    );
  }

  function clearDoorInteractionLock(
    doorId
  ) {
    if (
      !isValidMapIdentifier(
        doorId
      )
    ) {
      return false;
    }

    doorInteractionLocksRef.current
      .delete(
        doorId
      );

    const timer =
      doorInteractionLockTimersRef.current
        .get(
          doorId
        );

    if (timer) {
      clearTimeout(
        timer
      );

      doorInteractionLockTimersRef.current
        .delete(
          doorId
        );
    }

    return true;
  }

  function lockDoorInteraction(
    doorId,
    durationMs = 350
  ) {
    if (
      !isValidMapIdentifier(
        doorId
      ) ||
      doorInteractionLocksRef.current
        .has(
          doorId
        )
    ) {
      return false;
    }

    doorInteractionLocksRef.current
      .add(
        doorId
      );

    const timer =
      window.setTimeout(
        () => {
          doorInteractionLocksRef.current
            .delete(
              doorId
            );

          doorInteractionLockTimersRef.current
            .delete(
              doorId
            );
        },
        Math.max(
          100,
          Number(durationMs) ||
            350
        )
      );

    doorInteractionLockTimersRef.current
      .set(
        doorId,
        timer
      );

    return true;
  }

  function clearAllDoorInteractionLocks() {
    for (
      const timer
      of doorInteractionLockTimersRef.current
        .values()
    ) {
      clearTimeout(
        timer
      );
    }

    doorInteractionLockTimersRef.current
      .clear();

    doorInteractionLocksRef.current
      .clear();
  }

  function clearCutsceneCompletionLock(
    cutsceneId
  ) {
    if (
      !isValidMapIdentifier(
        cutsceneId
      )
    ) {
      return false;
    }

    cutsceneCompletionLocksRef.current
      .delete(
        cutsceneId
      );

    const timer =
      cutsceneCompletionLockTimersRef.current
        .get(
          cutsceneId
        );

    if (timer) {
      clearTimeout(
        timer
      );

      cutsceneCompletionLockTimersRef.current
        .delete(
          cutsceneId
        );
    }

    return true;
  }

  function lockCutsceneCompletion(
    cutsceneId,
    durationMs = 900
  ) {
    if (
      !isValidMapIdentifier(
        cutsceneId
      ) ||
      cutsceneCompletionLocksRef.current
        .has(
          cutsceneId
        )
    ) {
      return false;
    }

    cutsceneCompletionLocksRef.current
      .add(
        cutsceneId
      );

    const timer =
      window.setTimeout(
        () => {
          cutsceneCompletionLocksRef.current
            .delete(
              cutsceneId
            );

          cutsceneCompletionLockTimersRef.current
            .delete(
              cutsceneId
            );
        },
        Math.max(
          250,
          Number(durationMs) ||
            900
        )
      );

    cutsceneCompletionLockTimersRef.current
      .set(
        cutsceneId,
        timer
      );

    return true;
  }

  function clearAllCutsceneCompletionLocks() {
    for (
      const timer
      of cutsceneCompletionLockTimersRef.current
        .values()
    ) {
      clearTimeout(
        timer
      );
    }

    cutsceneCompletionLockTimersRef.current
      .clear();

    cutsceneCompletionLocksRef.current
      .clear();
  }

  function clearPuzzleCompletionLock(
    puzzleId
  ) {
    if (
      !isValidMapIdentifier(
        puzzleId
      )
    ) {
      return false;
    }

    puzzleCompletionLocksRef.current
      .delete(
        puzzleId
      );

    const timer =
      puzzleCompletionLockTimersRef.current
        .get(
          puzzleId
        );

    if (timer) {
      clearTimeout(
        timer
      );

      puzzleCompletionLockTimersRef.current
        .delete(
          puzzleId
        );
    }

    return true;
  }

  function lockPuzzleCompletion(
    puzzleId,
    durationMs = 700
  ) {
    if (
      !isValidMapIdentifier(
        puzzleId
      ) ||
      puzzleCompletionLocksRef.current
        .has(
          puzzleId
        )
    ) {
      return false;
    }

    puzzleCompletionLocksRef.current
      .add(
        puzzleId
      );

    const timer =
      window.setTimeout(
        () => {
          puzzleCompletionLocksRef.current
            .delete(
              puzzleId
            );

          puzzleCompletionLockTimersRef.current
            .delete(
              puzzleId
            );
        },
        Math.max(
          200,
          Number(durationMs) ||
            700
        )
      );

    puzzleCompletionLockTimersRef.current
      .set(
        puzzleId,
        timer
      );

    return true;
  }

  function clearAllPuzzleCompletionLocks() {
    for (
      const timer
      of puzzleCompletionLockTimersRef.current
        .values()
    ) {
      clearTimeout(
        timer
      );
    }

    puzzleCompletionLockTimersRef.current
      .clear();

    puzzleCompletionLocksRef.current
      .clear();
  }

  function clearDialogueCompletionLock(
    dialogueId
  ) {
    if (
      !isValidMapIdentifier(
        dialogueId
      )
    ) {
      return false;
    }

    dialogueCompletionLocksRef.current
      .delete(
        dialogueId
      );

    const timer =
      dialogueCompletionLockTimersRef.current
        .get(
          dialogueId
        );

    if (timer) {
      clearTimeout(
        timer
      );

      dialogueCompletionLockTimersRef.current
        .delete(
          dialogueId
        );
    }

    return true;
  }

  function lockDialogueCompletion(
    dialogueId,
    durationMs = 700
  ) {
    if (
      !isValidMapIdentifier(
        dialogueId
      ) ||
      dialogueCompletionLocksRef.current
        .has(
          dialogueId
        )
    ) {
      return false;
    }

    dialogueCompletionLocksRef.current
      .add(
        dialogueId
      );

    const timer =
      window.setTimeout(
        () => {
          dialogueCompletionLocksRef.current
            .delete(
              dialogueId
            );

          dialogueCompletionLockTimersRef.current
            .delete(
              dialogueId
            );
        },
        Math.max(
          200,
          Number(durationMs) ||
            700
        )
      );

    dialogueCompletionLockTimersRef.current
      .set(
        dialogueId,
        timer
      );

    return true;
  }

  function clearAllDialogueCompletionLocks() {
    for (
      const timer
      of dialogueCompletionLockTimersRef.current
        .values()
    ) {
      clearTimeout(
        timer
      );
    }

    dialogueCompletionLockTimersRef.current
      .clear();

    dialogueCompletionLocksRef.current
      .clear();
  }

  function clearHideInteractionLock(
    interactionId
  ) {
    if (
      !isValidMapIdentifier(
        interactionId
      )
    ) {
      return false;
    }

    hideInteractionLocksRef.current
      .delete(
        interactionId
      );

    const timer =
      hideInteractionLockTimersRef.current
        .get(
          interactionId
        );

    if (timer) {
      clearTimeout(
        timer
      );

      hideInteractionLockTimersRef.current
        .delete(
          interactionId
        );
    }

    return true;
  }

  function lockHideInteraction(
    interactionId,
    durationMs = 300
  ) {
    if (
      !isValidMapIdentifier(
        interactionId
      ) ||
      hideInteractionLocksRef.current
        .has(
          interactionId
        )
    ) {
      return false;
    }

    hideInteractionLocksRef.current
      .add(
        interactionId
      );

    const timer =
      window.setTimeout(
        () => {
          hideInteractionLocksRef.current
            .delete(
              interactionId
            );

          hideInteractionLockTimersRef.current
            .delete(
              interactionId
            );
        },
        Math.max(
          100,
          Number(durationMs) ||
            300
        )
      );

    hideInteractionLockTimersRef.current
      .set(
        interactionId,
        timer
      );

    return true;
  }

  function clearAllHideInteractionLocks() {
    for (
      const timer
      of hideInteractionLockTimersRef.current
        .values()
    ) {
      clearTimeout(
        timer
      );
    }

    hideInteractionLockTimersRef.current
      .clear();

    hideInteractionLocksRef.current
      .clear();
  }

  function clearProgressionInteractionLock(
    interactionId
  ) {
    if (
      !isValidMapIdentifier(
        interactionId
      )
    ) {
      return false;
    }

    progressionInteractionLocksRef.current
      .delete(
        interactionId
      );

    const timer =
      progressionInteractionLockTimersRef.current
        .get(
          interactionId
        );

    if (timer) {
      clearTimeout(
        timer
      );

      progressionInteractionLockTimersRef.current
        .delete(
          interactionId
        );
    }

    return true;
  }

  function lockProgressionInteraction(
    interactionId,
    durationMs = 1200
  ) {
    if (
      !isValidMapIdentifier(
        interactionId
      ) ||
      progressionInteractionLocksRef.current
        .has(
          interactionId
        )
    ) {
      return false;
    }

    progressionInteractionLocksRef.current
      .add(
        interactionId
      );

    const timer =
      window.setTimeout(
        () => {
          progressionInteractionLocksRef.current
            .delete(
              interactionId
            );

          progressionInteractionLockTimersRef.current
            .delete(
              interactionId
            );
        },
        Math.max(
          300,
          Number(durationMs) ||
            1200
        )
      );

    progressionInteractionLockTimersRef.current
      .set(
        interactionId,
        timer
      );

    return true;
  }

  function clearAllProgressionInteractionLocks() {
    for (
      const timer
      of progressionInteractionLockTimersRef.current
        .values()
    ) {
      clearTimeout(
        timer
      );
    }

    progressionInteractionLockTimersRef.current
      .clear();

    progressionInteractionLocksRef.current
      .clear();
  }

  function clearBlockingInteractionLock(
    interactionId
  ) {
    if (
      !isValidMapIdentifier(
        interactionId
      )
    ) {
      return false;
    }

    blockingInteractionLocksRef.current
      .delete(
        interactionId
      );

    const timer =
      blockingInteractionLockTimersRef.current
        .get(
          interactionId
        );

    if (timer) {
      clearTimeout(
        timer
      );

      blockingInteractionLockTimersRef.current
        .delete(
          interactionId
        );
    }

    return true;
  }

  function lockBlockingInteraction(
    interactionId,
    durationMs = 450
  ) {
    if (
      !isValidMapIdentifier(
        interactionId
      ) ||
      blockingInteractionLocksRef.current
        .has(
          interactionId
        )
    ) {
      return false;
    }

    blockingInteractionLocksRef.current
      .add(
        interactionId
      );

    const timer =
      window.setTimeout(
        () => {
          blockingInteractionLocksRef.current
            .delete(
              interactionId
            );

          blockingInteractionLockTimersRef.current
            .delete(
              interactionId
            );
        },
        Math.max(
          150,
          Number(durationMs) ||
            450
        )
      );

    blockingInteractionLockTimersRef.current
      .set(
        interactionId,
        timer
      );

    return true;
  }

  function clearAllBlockingInteractionLocks() {
    for (
      const timer
      of blockingInteractionLockTimersRef.current
        .values()
    ) {
      clearTimeout(
        timer
      );
    }

    blockingInteractionLockTimersRef.current
      .clear();

    blockingInteractionLocksRef.current
      .clear();
  }

  function clearCheckpointInteractionLock(
    checkpointId
  ) {
    if (
      !isValidMapIdentifier(
        checkpointId
      )
    ) {
      return false;
    }

    checkpointInteractionLocksRef.current
      .delete(
        checkpointId
      );

    const timer =
      checkpointInteractionLockTimersRef.current
        .get(
          checkpointId
        );

    if (timer) {
      clearTimeout(
        timer
      );

      checkpointInteractionLockTimersRef.current
        .delete(
          checkpointId
        );
    }

    return true;
  }

  function lockCheckpointInteraction(
    checkpointId,
    durationMs = 650
  ) {
    if (
      !isValidMapIdentifier(
        checkpointId
      ) ||
      checkpointInteractionLocksRef.current
        .has(
          checkpointId
        )
    ) {
      return false;
    }

    checkpointInteractionLocksRef.current
      .add(
        checkpointId
      );

    const timer =
      window.setTimeout(
        () => {
          checkpointInteractionLocksRef.current
            .delete(
              checkpointId
            );

          checkpointInteractionLockTimersRef.current
            .delete(
              checkpointId
            );
        },
        Math.max(
          200,
          Number(durationMs) ||
            650
        )
      );

    checkpointInteractionLockTimersRef.current
      .set(
        checkpointId,
        timer
      );

    return true;
  }

  function clearAllCheckpointInteractionLocks() {
    for (
      const timer
      of checkpointInteractionLockTimersRef.current
        .values()
    ) {
      clearTimeout(
        timer
      );
    }

    checkpointInteractionLockTimersRef.current
      .clear();

    checkpointInteractionLocksRef.current
      .clear();
  }

  function clearInstallInteractionLock(
    installedFlag
  ) {
    if (
      !isValidMapIdentifier(
        installedFlag
      )
    ) {
      return false;
    }

    installInteractionLocksRef.current
      .delete(
        installedFlag
      );

    const timer =
      installInteractionLockTimersRef.current
        .get(
          installedFlag
        );

    if (timer) {
      clearTimeout(
        timer
      );

      installInteractionLockTimersRef.current
        .delete(
          installedFlag
        );
    }

    return true;
  }

  function lockInstallInteraction(
    installedFlag,
    durationMs = 500
  ) {
    if (
      !isValidMapIdentifier(
        installedFlag
      ) ||
      installInteractionLocksRef.current
        .has(
          installedFlag
        )
    ) {
      return false;
    }

    installInteractionLocksRef.current
      .add(
        installedFlag
      );

    const timer =
      window.setTimeout(
        () => {
          installInteractionLocksRef.current
            .delete(
              installedFlag
            );

          installInteractionLockTimersRef.current
            .delete(
              installedFlag
            );
        },
        Math.max(
          150,
          Number(durationMs) ||
            500
        )
      );

    installInteractionLockTimersRef.current
      .set(
        installedFlag,
        timer
      );

    return true;
  }

  function clearAllInstallInteractionLocks() {
    for (
      const timer
      of installInteractionLockTimersRef.current
        .values()
    ) {
      clearTimeout(
        timer
      );
    }

    installInteractionLockTimersRef.current
      .clear();

    installInteractionLocksRef.current
      .clear();
  }

  function clearTransitionInteractionLock() {
    transitionInteractionLockRef.current =
      false;

    if (
      transitionInteractionLockTimerRef.current
    ) {
      clearTimeout(
        transitionInteractionLockTimerRef.current
      );

      transitionInteractionLockTimerRef.current =
        null;
    }

    return true;
  }

  function lockTransitionInteraction(
    durationMs = 500
  ) {
    if (
      transitionInteractionLockRef.current
    ) {
      return false;
    }

    transitionInteractionLockRef.current =
      true;

    transitionInteractionLockTimerRef.current =
      window.setTimeout(
        () => {
          transitionInteractionLockRef.current =
            false;

          transitionInteractionLockTimerRef.current =
            null;
        },
        Math.max(
          150,
          Number(durationMs) ||
            500
        )
      );

    return true;
  }

  function clearItemCompletionRetry(
    interactionId
  ) {
    if (
      !isValidMapIdentifier(
        interactionId
      )
    ) {
      return false;
    }

    const timer =
      itemCompletionRetryTimersRef.current
        .get(
          interactionId
        );

    if (timer) {
      clearTimeout(
        timer
      );

      itemCompletionRetryTimersRef.current
        .delete(
          interactionId
        );
    }

    itemCompletionRetryAttemptsRef.current
      .delete(
        interactionId
      );

    return true;
  }

  function clearAllItemCompletionRetries() {
    for (
      const timer
      of itemCompletionRetryTimersRef.current
        .values()
    ) {
      clearTimeout(
        timer
      );
    }

    itemCompletionRetryTimersRef.current
      .clear();

    itemCompletionRetryAttemptsRef.current
      .clear();
  }

  function scheduleItemCompletionRetry(
    interactionId,
    completeFlag,
    delayMs = 750
  ) {
    if (
      !isValidMapIdentifier(
        interactionId
      ) ||
      !isValidMapIdentifier(
        completeFlag
      )
    ) {
      return false;
    }

    const existingTimer =
      itemCompletionRetryTimersRef.current
        .get(
          interactionId
        );

    if (existingTimer) {
      clearTimeout(
        existingTimer
      );
    }

    const timer =
      window.setTimeout(
        () => {
          itemCompletionRetryTimersRef.current
            .delete(
              interactionId
            );

          if (
            pausedRef.current ===
            true
          ) {
            scheduleItemCompletionRetry(
              interactionId,
              completeFlag,
              750
            );

            return;
          }

          if (
            gameFlags[
              completeFlag
            ] === true
          ) {
            clearItemCompletionRetry(
              interactionId
            );

            return;
          }

          const applied =
            completeInteraction({
              completeFlag,
            });

          if (applied) {
            clearItemCompletionRetry(
              interactionId
            );

            requestSceneSave();

            return;
          }

          const attempts =
            (
              itemCompletionRetryAttemptsRef.current
                .get(
                  interactionId
                ) ||
              0
            ) + 1;

          itemCompletionRetryAttemptsRef.current
            .set(
              interactionId,
              attempts
            );

          if (
            attempts >= 4
          ) {
            clearItemCompletionRetry(
              interactionId
            );

            showMessage(
              "아이템 목표 완료 상태를 여러 번 저장하지 못했다.",
              "warning"
            );

            return;
          }

          scheduleItemCompletionRetry(
            interactionId,
            completeFlag,
            750
          );
        },
        Math.max(
          250,
          Number(delayMs) ||
            750
        )
      );

    itemCompletionRetryTimersRef.current
      .set(
        interactionId,
        timer
      );

    return true;
  }

  function clearItemInteractionLock(
    interactionId
  ) {
    if (
      !isValidMapIdentifier(
        interactionId
      )
    ) {
      return false;
    }

    itemInteractionLocksRef.current
      .delete(
        interactionId
      );

    const timer =
      itemInteractionLockTimersRef.current
        .get(
          interactionId
        );

    if (timer) {
      clearTimeout(
        timer
      );

      itemInteractionLockTimersRef.current
        .delete(
          interactionId
        );
    }

    return true;
  }

  function lockItemInteraction(
    interactionId,
    durationMs = 350
  ) {
    if (
      !isValidMapIdentifier(
        interactionId
      ) ||
      itemInteractionLocksRef.current
        .has(
          interactionId
        )
    ) {
      return false;
    }

    itemInteractionLocksRef.current
      .add(
        interactionId
      );

    const timer =
      window.setTimeout(
        () => {
          itemInteractionLocksRef.current
            .delete(
              interactionId
            );

          itemInteractionLockTimersRef.current
            .delete(
              interactionId
            );
        },
        Math.max(
          100,
          Number(durationMs) ||
            350
        )
      );

    itemInteractionLockTimersRef.current
      .set(
        interactionId,
        timer
      );

    return true;
  }

  function clearAllItemInteractionLocks() {
    for (
      const timer
      of itemInteractionLockTimersRef.current
        .values()
    ) {
      clearTimeout(
        timer
      );
    }

    itemInteractionLockTimersRef.current
      .clear();

    itemInteractionLocksRef.current
      .clear();
  }

  function getDoorOpenFeedbackMs(
    interaction
  ) {
    if (
      !interaction ||
      interaction.type !==
        "door"
    ) {
      return 220;
    }

    const value =
      Number(
        interaction
          .openFeedbackMs
      );

    if (
      !Number.isFinite(value)
    ) {
      return 220;
    }

    return Math.max(
      0,
      Math.min(
        1200,
        value
      )
    );
  }

  function getSafeHideExitPosition(
    interaction
  ) {
    const configured =
      interaction?.exitPosition;

    if (
      configured ===
        undefined ||
      configured ===
        null
    ) {
      return {
        position: {
          ...positionRef.current,
        },
        configured:
          false,
        valid:
          true,
      };
    }

    if (
      !configured ||
      typeof configured !==
        "object" ||
      Array.isArray(
        configured
      )
    ) {
      return {
        position: null,
        configured:
          true,
        valid:
          false,
      };
    }

    const x =
      Number(
        configured.x
      );

    const y =
      Number(
        configured.y
      );

    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      x < 0 ||
      y < 0 ||
      x >
        GAME_WIDTH -
          PLAYER.width ||
      y >
        GAME_HEIGHT -
          PLAYER.height ||
      collidesAt(
        x,
        y
      )
    ) {
      return {
        position: null,
        configured:
          true,
        valid:
          false,
      };
    }

    return {
      position: {
        x,
        y,
      },
      configured:
        true,
      valid:
        true,
    };
  }

  function stopPlayerForBlockingInteraction() {
    keysRef.current = {};

    setMoving(false);
    setRunning(false);

    footstepDistanceRef.current =
      0;

    resetPlayerMovementAnimation();

    setNearbyInteraction(
      null
    );
  }

  function interact() {
    if (
      paused ||
      activeDialogue ||
      selectedItem ||
      activePuzzle ||
      activeJumpScare ||
      activeCutscene
    ) {
      return;
    }

    const target =
      getCurrentInteractionTarget();

    if (!target) {
      if (hiddenRef.current) {
        hiddenRef.current =
          false;

        activeHideInteractionIdRef.current =
          null;

        setHidden(false);

        hiddenDiscoveryTimerRef.current =
          0;

        keysRef.current = {};

        setMoving(false);
        setRunning(false);

        footstepDistanceRef.current =
          0;

        resetPlayerMovementAnimation();

        setNearbyInteraction(
          null
        );

        showMessage(
          "숨기 상태를 해제했다.",
          "warning"
        );
      }

      return;
    }

    const targetRequirements =
      Array.isArray(
        target.requirements
      )
        ? target.requirements
        : [];

    if (
      target.type !==
        "door" &&
      targetRequirements.length >
        0 &&
      !requirementsMet(
        targetRequirements
      )
    ) {
      playInteractionSfx(
        target,
        "failureSfxId"
      );

      playInteractionShake(
        target,
        "failureShake"
      );

      showMessage(
        createInteractionRequirementMessage(
          target,
          {
            inventory,
            gameFlags,
            doorStates,
            collectibles,
          },
          "아직 사용할 수 없다."
        ),
        "warning"
      );

      return;
    }

    if (
      target.type === "hide"
    ) {
      if (
        !isValidMapIdentifier(
          target.id
        )
      ) {
        showMessage(
          "숨기 상호작용 ID 데이터가 올바르지 않다.",
          "warning"
        );

        return;
      }

      if (
        hideInteractionLocksRef.current
          .has(
            target.id
          )
      ) {
        return;
      }

      if (
        !hiddenRef.current &&
        getHideReentryCooldownRemaining(
          target.id
        ) > 0
      ) {
        showMessage(
          "지금은 다시 숨을 수 없다.",
          "warning"
        );

        return;
      }

      const hideLocked =
        lockHideInteraction(
          target.id
        );

      if (!hideLocked) {
        return;
      }

      const nextHidden =
        !hiddenRef.current;

      const hideExit =
        nextHidden
          ? null
          : getSafeHideExitPosition(
              target
            );

      if (
        !nextHidden &&
        hideExit?.valid !==
          true
      ) {
        clearHideInteractionLock(
          target.id
        );

        showMessage(
          "숨은 곳의 나가기 위치가 안전하지 않다.",
          "warning"
        );

        return;
      }

      hiddenRef.current =
        nextHidden;

      activeHideInteractionIdRef.current =
        nextHidden
          ? target.id
          : null;

      setHidden(nextHidden);

      if (!nextHidden) {
        hiddenDiscoveryTimerRef.current =
          0;

        if (
          hideExit?.configured ===
            true &&
          hideExit.position
        ) {
          const nextPosition = {
            ...hideExit.position,
          };

          positionRef.current =
            nextPosition;

          setPosition(
            nextPosition
          );

          onPositionChange(
            mapData.id,
            nextPosition
          );
        }

        startHideReentryCooldown(
          target
        );
      }

      if (nextHidden) {
        onPositionChange(
          mapData.id,
          positionRef.current
        );

        const interactionCompleted =
          completeInteraction(
            target
          );

        if (
          !interactionCompleted
        ) {
          clearHideInteractionLock(
            target.id
          );

          hiddenRef.current =
            false;

          activeHideInteractionIdRef.current =
            null;

          setHidden(false);
          setMoving(false);
          setRunning(false);

          footstepDistanceRef.current =
            0;

          resetPlayerMovementAnimation();

          setNearbyInteraction(
            null
          );

          showMessage(
            "숨기 목표 완료 상태를 저장하지 못했다.",
            "warning"
          );

          return;
        }
      }

      keysRef.current = {};

      setMoving(false);
      setRunning(false);

      footstepDistanceRef.current =
        0;

      resetPlayerMovementAnimation();

      setNearbyInteraction(
        nextHidden
          ? target
          : null
      );

      showMessage(
        nextHidden
          ? "숨었다."
          : "숨은 곳에서 나왔다."
      );

      window.setTimeout(
        () => {
          clearHideInteractionLock(
            target.id
          );
        },
        0
      );

      return;
    }

    if (
      hiddenRef.current
    ) {
      return;
    }

    if (
      target.type ===
      "cutscene"
    ) {
      if (
        !isValidMapIdentifier(
          target.id
        )
      ) {
        showMessage(
          "상호작용 ID 데이터가 올바르지 않다.",
          "warning"
        );

        return;
      }

      if (
        blockingInteractionLocksRef.current
          .has(
            target.id
          )
      ) {
        return;
      }

      const blockingLocked =
        lockBlockingInteraction(
          target.id
        );

      if (!blockingLocked) {
        return;
      }

      const cutscene =
        target.cutscene;

      if (
        cutscene
          ?.completeFlag &&
        gameFlags[
          cutscene
            .completeFlag
        ] === true
      ) {
        clearBlockingInteractionLock(
          target.id
        );

        showMessage(
          "이미 본 컷신이다."
        );

        return;
      }

      stopPlayerForBlockingInteraction();

      const started =
        startCutscene(
          cutscene,
          target.completeFlag ??
            null
        );

      if (started === false) {
        clearBlockingInteractionLock(
          target.id
        );
      }

      return;
    }

    if (
      target.type ===
      "item"
    ) {
      const item =
        getItemDefinition(target.itemId);

      if (!item) {
        showMessage(
          "아이템 데이터를 찾을 수 없다."
        );

        return;
      }

      if (
        collectedItems[
          target.id
        ] === true
      ) {
        clearItemInteractionLock(
          target.id
        );

        return;
      }

      if (
        itemInteractionLocksRef.current
          .has(
            target.id
          )
      ) {
        return;
      }

      const interactionLocked =
        lockItemInteraction(
          target.id
        );

      if (!interactionLocked) {
        return;
      }

      const collected =
        onCollectItem(
          target.id,
          item
        );

      if (!collected) {
        clearItemInteractionLock(
          target.id
        );

        return;
      }

      if (
        !completeInteraction(
          target
        )
      ) {
        if (
          isValidMapIdentifier(
            target.completeFlag
          )
        ) {
          itemCompletionRetryAttemptsRef.current
            .set(
              target.id,
              0
            );

          scheduleItemCompletionRetry(
            target.id,
            target.completeFlag,
            750
          );
        }

        showMessage(
          "아이템은 획득했지만 목표 완료 상태 저장을 다시 시도한다.",
          "warning"
        );
      } else {
        clearItemCompletionRetry(
          target.id
        );
      }

      keysRef.current = {};
      setMoving(false);
      setRunning(false);

      footstepDistanceRef.current =
        0;

      resetPlayerMovementAnimation();

      playInteractionSfx(
        target,
        "successSfxId"
      );

      playInteractionShake(
        target,
        "successShake"
      );

      showMessage(
        `${item.name} 획득`,
        "item"
      );

      setSelectedItem(
        item
      );

      requestSceneSave();

      return;
    }

    if (
      target.type ===
      "ending"
    ) {
      if (
        !isValidMapIdentifier(
          target.id
        )
      ) {
        showMessage(
          "엔딩 상호작용 ID 데이터가 올바르지 않다.",
          "warning"
        );

        return;
      }

      if (
        progressionInteractionLocksRef.current
          .has(
            target.id
          )
      ) {
        return;
      }

      const requiredChapterId =
        target
          .requireChapterComplete;

      if (
        requiredChapterId !==
          undefined &&
        !isValidMapIdentifier(
          requiredChapterId
        )
      ) {
        showMessage(
          "엔딩 진행 챕터 ID 데이터가 올바르지 않다.",
          "warning"
        );

        return;
      }

      if (
        isValidMapIdentifier(
          requiredChapterId
        )
      ) {
        const chapterState =
          chapterProgress[
            requiredChapterId
          ];

        if (
          chapterState
            ?.completed !== true
        ) {
          showMessage(
            "아직 챕터 완료 조건을 충족하지 않았다."
          );

          return;
        }
      }

      const progressionLocked =
        lockProgressionInteraction(
          target.id
        );

      if (!progressionLocked) {
        return;
      }

      stopPlayerForBlockingInteraction();

      const resolved =
        onResolveEnding();

      if (resolved === false) {
        clearProgressionInteractionLock(
          target.id
        );

        showMessage(
          "엔딩 진행 상태를 적용하지 못했다.",
          "warning"
        );

        return;
      }

      const interactionCompleted =
        completeInteraction(
          target
        );

      if (
        !interactionCompleted
      ) {
        clearProgressionInteractionLock(
          target.id
        );

        showMessage(
          "엔딩 목표 완료 상태를 저장하지 못했다.",
          "warning"
        );

        return;
      }

      return;
    }

    if (
      target.type ===
      "chapterEnd"
    ) {
      if (
        !isValidMapIdentifier(
          target.id
        )
      ) {
        showMessage(
          "챕터 완료 상호작용 ID 데이터가 올바르지 않다.",
          "warning"
        );

        return;
      }

      if (
        progressionInteractionLocksRef.current
          .has(
            target.id
          )
      ) {
        return;
      }

      if (
        !isValidMapIdentifier(
          target.chapterId
        )
      ) {
        showMessage(
          "챕터 ID 데이터가 올바르지 않다.",
          "warning"
        );

        return;
      }

      const definition =
        getChapterDefinition(
          target.chapterId
        );

      if (!definition) {
        showMessage(
          "챕터 진행 데이터를 찾을 수 없다."
        );

        return;
      }

      if (
        target
          .requireObjectivesComplete ===
          true
      ) {
        const remainingObjectives =
          getRemainingObjectiveCount();

        if (
          remainingObjectives > 0
        ) {
          showMessage(
            remainingObjectives === 1
              ? "아직 완료하지 않은 목표가 1개 남아 있다."
              : `아직 완료하지 않은 목표가 ${remainingObjectives}개 남아 있다.`,
            "warning"
          );

          return;
        }
      }

      const requiredFlags =
        getChapterRequiredFlags(
          definition
        );

      const missingFlags =
        requiredFlags.filter(
          (flag) =>
            gameFlags[
              flag
            ] !== true
        );

      if (
        missingFlags.length >
        0
      ) {
        showMessage(
          "아직 완료하지 않은 진행 조건이 있다."
        );

        return;
      }

      const progressionLocked =
        lockProgressionInteraction(
          target.id
        );

      if (!progressionLocked) {
        return;
      }

      stopPlayerForBlockingInteraction();

      const completed =
        onChapterComplete(
          target.chapterId
        );

      if (
        completed === false
      ) {
        clearProgressionInteractionLock(
          target.id
        );

        stopPlayerForBlockingInteraction();

        return;
      }

      const interactionCompleted =
        completeInteraction(
          target
        );

      if (
        !interactionCompleted
      ) {
        clearProgressionInteractionLock(
          target.id
        );

        showMessage(
          "챕터 완료 목표 상태를 저장하지 못했다.",
          "warning"
        );

        return;
      }

      return;
    }

    if (
      target.type ===
      "checkpoint"
    ) {
      if (
        !isValidMapIdentifier(
          target.id
        )
      ) {
        showMessage(
          "체크포인트 ID 데이터가 올바르지 않다.",
          "warning"
        );

        return;
      }

      if (
        checkpointInteractionLocksRef.current
          .has(
            target.id
          )
      ) {
        return;
      }

      if (
        target.flag !==
          undefined &&
        target.flag !==
          null &&
        !isValidMapIdentifier(
          target.flag
        )
      ) {
        showMessage(
          "체크포인트 플래그 데이터가 올바르지 않다.",
          "warning"
        );

        return;
      }

      if (
        target.completeFlag !==
          undefined &&
        target.completeFlag !==
          null &&
        !isValidMapIdentifier(
          target.completeFlag
        )
      ) {
        showMessage(
          "체크포인트 목표 완료 플래그 데이터가 올바르지 않다.",
          "warning"
        );

        return;
      }

      const checkpointLocked =
        lockCheckpointInteraction(
          target.id
        );

      if (!checkpointLocked) {
        return;
      }

      const checkpointFlagEntries = [];

      if (
        isValidMapIdentifier(
          target.flag
        )
      ) {
        checkpointFlagEntries.push({
          id:
            target.flag,
          value:
            true,
        });
      }

      if (
        isValidMapIdentifier(
          target.completeFlag
        ) &&
        !checkpointFlagEntries.some(
          (entry) =>
            entry.id ===
              target.completeFlag
        )
      ) {
        checkpointFlagEntries.push({
          id:
            target.completeFlag,
          value:
            true,
        });
      }

      const objectiveWasCompleted =
        isValidMapIdentifier(
          target.completeFlag
        ) &&
        gameFlags[
          target.completeFlag
        ] === true;

      const checkpointFlagsApplied =
        onSetFlags(
          checkpointFlagEntries
        );

      if (
        checkpointFlagsApplied ===
        false
      ) {
        clearCheckpointInteractionLock(
          target.id
        );

        showMessage(
          "체크포인트 완료 상태를 저장하지 못했다.",
          "warning"
        );

        return;
      }

      if (
        isValidMapIdentifier(
          target.completeFlag
        ) &&
        !objectiveWasCompleted
      ) {
        showObjectiveCompletion(
          target.completeFlag
        );
      }

      onPositionChange(
        mapData.id,
        positionRef.current
      );

      keysRef.current = {};
      setMoving(false);
      setRunning(false);

      footstepDistanceRef.current =
        0;

      resetPlayerMovementAnimation();

      setNearbyInteraction(
        null
      );

      playInteractionSfx(
        target,
        "successSfxId"
      );

      playInteractionShake(
        target,
        "successShake"
      );

      requestSceneSave(
        typeof target.message ===
          "string" &&
        target.message.length > 0
          ? target.message
          : "진행 상황을 저장했다."
      );

      return;
    }

    if (
      target.type ===
      "transition"
    ) {
      if (
        transitionInteractionLockRef.current
      ) {
        return;
      }

      if (
        !isValidMapIdentifier(
          target.targetMapId
        ) ||
        !isValidOptionalWorldPositionData(
          target.targetPosition
        )
      ) {
        showMessage(
          "이동할 맵 데이터가 올바르지 않다.",
          "warning"
        );

        return;
      }

      if (
        target.completeFlag !==
          undefined &&
        target.completeFlag !==
          null &&
        !isValidMapIdentifier(
          target.completeFlag
        )
      ) {
        showMessage(
          "맵 이동 완료 플래그 데이터가 올바르지 않다.",
          "warning"
        );

        return;
      }

      const transitionLocked =
        lockTransitionInteraction();

      if (!transitionLocked) {
        return;
      }

      // 전환 직전 현재 맵의 실제 위치를 먼저 확정한다.
      // 새 맵 커밋 뒤에 이전 맵 좌표를 기록하면 자동저장과
      // 렌더 갱신 순서가 섞일 수 있으므로 이 순서를 고정한다.
      onPositionChange(
        mapData.id,
        positionRef.current
      );

      const transitioned =
        onMapTransition(
          target.targetMapId,
          target.targetPosition ??
            null
        );

      if (!transitioned) {
        clearTransitionInteractionLock();

        playInteractionSfx(
          target,
          "failureSfxId"
        );

        playInteractionShake(
          target,
          "failureShake"
        );

        showMessage(
          "맵 이동을 완료하지 못했다.",
          "warning"
        );

        return;
      }

      const interactionCompleted =
        completeInteraction(
          target
        );

      if (!interactionCompleted) {
        clearTransitionInteractionLock();

        requestSceneSave();

        showMessage(
          "맵 이동은 완료됐지만 이동 완료 상태를 저장하지 못했다.",
          "warning"
        );

        return;
      }

      playInteractionSfx(
        target,
        "successSfxId"
      );

      playInteractionShake(
        target,
        "successShake"
      );

      keysRef.current = {};
      setMoving(false);
      setRunning(false);

      footstepDistanceRef.current =
        0;

      resetPlayerMovementAnimation();

      setNearbyInteraction(
        null
      );

      // handleMapTransition이 예약한 저장을 최종 상태 기준으로
      // 다시 예약한다. 이 시점에는 새 맵, 새 좌표, 완료 플래그가
      // 모두 ref에 반영되어 한 세트로 저장된다.
      requestSceneSave();

      return;
    }

    if (
      target.type ===
      "install"
    ) {
      if (
        !isValidMapIdentifier(
          target.requiredItem
        ) ||
        !isValidMapIdentifier(
          target.installedFlag
        )
      ) {
        showMessage(
          "설치 데이터가 올바르지 않다.",
          "warning"
        );

        return;
      }

      if (
        installInteractionLocksRef.current
          .has(
            target.installedFlag
          )
      ) {
        return;
      }

      const interactionLocked =
        lockInstallInteraction(
          target.installedFlag
        );

      if (!interactionLocked) {
        return;
      }

      const result =
        onInstallItem({
          requiredItem:
            target.requiredItem,
          installedFlag:
            target.installedFlag,
          consumeItem:
            target.consumeItem !==
            false,
        });

      if (
        result?.reason ===
          "alreadyInstalled"
      ) {
        clearInstallInteractionLock(
          target.installedFlag
        );

        playInteractionSfx(
          target,
          "alreadySfxId"
        );

        playInteractionShake(
          target,
          "alreadyShake"
        );

        showMessage(
          createInstallationAlreadyMessage(
            target
          )
        );

        return;
      }

      if (
        result?.reason ===
          "missingItem"
      ) {
        clearInstallInteractionLock(
          target.installedFlag
        );

        playInteractionSfx(
          target,
          "failureSfxId"
        );

        playInteractionShake(
          target,
          "failureShake"
        );

        showMessage(
          createInstallationMissingMessage(
            target
          ),
          "warning"
        );

        return;
      }

      if (!result?.success) {
        clearInstallInteractionLock(
          target.installedFlag
        );

        playInteractionSfx(
          target,
          "failureSfxId"
        );

        playInteractionShake(
          target,
          "failureShake"
        );

        showMessage(
          createInstallationFailureMessage(
            target
          ),
          "warning"
        );

        return;
      }

      completeInteraction(
        target
      );

      keysRef.current = {};
      setMoving(false);
      setRunning(false);

      footstepDistanceRef.current =
        0;

      resetPlayerMovementAnimation();

      playInteractionSfx(
        target,
        "successSfxId"
      );

      playInteractionShake(
        target,
        "successShake"
      );

      showMessage(
        createInstallationSuccessMessage(
          target
        ),
        "success"
      );

      return;
    }

    if (
      target.type ===
      "door"
    ) {
      if (
        !isValidMapIdentifier(
          target.id
        )
      ) {
        showMessage(
          "문 데이터를 찾을 수 없다.",
          "warning"
        );

        return;
      }

      if (
        doorInteractionLocksRef.current
          .has(
            target.id
          ) ||
        doorOpeningIdsRef.current
          .has(
            target.id
          )
      ) {
        return;
      }

      const opened =
        doorStates[
          target.id
        ]?.opened === true;

      if (opened) {
        clearDoorInteractionLock(
          target.id
        );
        playInteractionSfx(
          target,
          "alreadySfxId"
        );

        playInteractionShake(
          target,
          "alreadyShake"
        );

        showMessage(
          "이미 열린 문이다."
        );
        return;
      }

      if (
        !requirementsMet(
          target.requirements
        )
      ) {
        playInteractionSfx(
          target,
          "failureSfxId"
        );

        playInteractionShake(
          target,
          "failureShake"
        );

        showMessage(
          getLockedDoorMessage(
            target
          ),
          "warning"
        );
        return;
      }

      const interactionLocked =
        lockDoorInteraction(
          target.id
        );

      if (!interactionLocked) {
        return;
      }

      const commitDoorOpen =
        () => {
          if (
            pausedRef.current ===
            true
          ) {
            clearDoorOpeningState(
              target.id
            );

            clearDoorInteractionLock(
              target.id
            );

            return false;
          }

          if (
            doorStates[
              target.id
            ]?.opened === true
          ) {
            clearDoorOpeningState(
              target.id
            );

            clearDoorInteractionLock(
              target.id
            );

            return true;
          }

          const openedNow =
            onOpenDoor(
              target.id
            );

          if (!openedNow) {
            clearDoorOpeningState(
              target.id
            );

            clearDoorInteractionLock(
              target.id
            );

            return false;
          }

          completeInteraction(
            target
          );

          clearDoorOpeningState(
            target.id
          );

          keysRef.current = {};
          setMoving(false);
          setRunning(false);

          footstepDistanceRef.current =
            0;

          resetPlayerMovementAnimation();

          playInteractionSfx(
            target,
            "successSfxId"
          );

          playInteractionShake(
            target,
            "successShake"
          );

          doorFeedbackHoldUntilRef.current =
            performance.now() +
            getDoorOpenFeedbackMs(
              target
            );

          showMessage(
            target.openedMessage ||
              "문을 열었다.",
            "success"
          );

          return true;
        };

      const openingDelayMs =
        getDoorOpeningDelayMs(
          target
        );

      if (
        openingDelayMs >
        0
      ) {
        doorOpeningIdsRef.current
          .add(
            target.id
          );

        stopPlayerForBlockingInteraction();

        const timer =
          window.setTimeout(
            () => {
              doorOpeningTimersRef.current
                .delete(
                  target.id
                );

              if (
                pausedRef.current ===
                  true ||
                doorStates[
                  target.id
                ]?.opened === true
              ) {
                clearDoorOpeningState(
                  target.id
                );

                clearDoorInteractionLock(
                  target.id
                );

                return;
              }

              commitDoorOpen();
            },
            openingDelayMs
          );

        doorOpeningTimersRef.current
          .set(
            target.id,
            timer
          );

        return;
      }

      commitDoorOpen();

      return;
    }

    if (
      target.type ===
      "puzzle"
    ) {
      if (
        !isValidMapIdentifier(
          target.id
        )
      ) {
        showMessage(
          "상호작용 ID 데이터가 올바르지 않다.",
          "warning"
        );

        return;
      }

      if (
        blockingInteractionLocksRef.current
          .has(
            target.id
          )
      ) {
        return;
      }

      const blockingLocked =
        lockBlockingInteraction(
          target.id
        );

      if (!blockingLocked) {
        return;
      }

      if (
        !isValidMapIdentifier(
          target.puzzleId
        )
      ) {
        clearBlockingInteractionLock(
          target.id
        );

        showMessage(
          "퍼즐 ID 데이터가 올바르지 않다.",
          "warning"
        );

        return;
      }

      const puzzle =
        getPuzzleDefinition(
          target.puzzleId,
          {
            includeDevelopment:
              ENABLE_DEV_PUZZLES,
          }
        );

      if (!puzzle) {
        clearBlockingInteractionLock(
          target.id
        );

        showMessage(
          "퍼즐 데이터를 찾을 수 없다."
        );

        return;
      }

      if (
        puzzle.ready !==
          true
      ) {
        clearBlockingInteractionLock(
          target.id
        );

        showMessage(
          "아직 퍼즐 구현 데이터가 연결되지 않았다.",
          "warning"
        );

        return;
      }

      if (
        gameFlags[
          puzzle.solvedFlag
        ] === true
      ) {
        completeInteraction(
          target
        );

        playInteractionSfx(
          target,
          "alreadySfxId"
        );

        playInteractionShake(
          target,
          "alreadyShake"
        );

        clearBlockingInteractionLock(
          target.id
        );

        showMessage(
          "이미 해결한 퍼즐이다."
        );

        return;
      }

      stopPlayerForBlockingInteraction();

      setActivePuzzle({
        ...puzzle,

        interactionCompleteFlag:
          isValidMapIdentifier(
            target.completeFlag
          )
            ? target.completeFlag
            : null,
      });

      return;
    }

    if (
      target.type ===
      "dialogue"
    ) {
      if (
        !isValidMapIdentifier(
          target.id
        )
      ) {
        showMessage(
          "상호작용 ID 데이터가 올바르지 않다.",
          "warning"
        );

        return;
      }

      if (
        blockingInteractionLocksRef.current
          .has(
            target.id
          )
      ) {
        return;
      }

      const blockingLocked =
        lockBlockingInteraction(
          target.id
        );

      if (!blockingLocked) {
        return;
      }

      const dialogue =
        resolveDialogue(
          target
        );

      if (!dialogue) {
        clearBlockingInteractionLock(
          target.id
        );

        showMessage(
          "대사 데이터를 찾을 수 없다.",
          "warning"
        );

        return;
      }

      stopPlayerForBlockingInteraction();

      setActiveDialogue({
        ...dialogue,

        interactionCompleteFlag:
          isValidMapIdentifier(
            target.completeFlag
          )
            ? target.completeFlag
            : null,
      });

      return;
    }
  }

  useEffect(() => {
    const current =
      activeCutscene;

    if (
      !current ||
      paused
    ) {
      return undefined;
    }

    const step =
      current.steps[
        current.stepIndex
      ];

    if (!step) {
      completeCutscene(
        current
      );

      return undefined;
    }

    clearCutsceneTimers();

    if (
      step.type ===
      "wait"
    ) {
      cutsceneTimerRef.current =
        window.setTimeout(
          advanceCutscene,
          Math.max(
            0,
            cutsceneNumberOrDefault(
              step.durationMs,
              0
            )
          )
        );

      return () => {
        clearCutsceneTimers();
      };
    }

    if (
      step.type ===
      "message"
    ) {
      if (step.text) {
        showMessage(
          step.text
        );
      }

      cutsceneTimerRef.current =
        window.setTimeout(
          advanceCutscene,
          Math.max(
            0,
            cutsceneNumberOrDefault(
              step.durationMs,
              500
            )
          )
        );

      return () => {
        clearCutsceneTimers();
      };
    }

    if (
      step.type ===
      "flag"
    ) {
      if (
        !isValidCutsceneIdentifier(
          step.flag
        )
      ) {
        clearCutsceneTimers();
        setCutsceneState(null);
        stopCameraShake();
        resetCamera(500);
        clearMemoryEffect();
        clearMirrorEffect();

        keysRef.current = {};
        setMoving(false);

        showMessage(
          "컷신 플래그 단계 데이터가 올바르지 않다.",
          "warning"
        );

        return undefined;
      }

      const applied =
        onSetFlags([
          {
            id:
              step.flag,
            value:
              step.value ??
              true,
          },
        ]);

      if (!applied) {
        clearCutsceneTimers();
        setCutsceneState(null);
        stopCameraShake();
        resetCamera(500);
        clearMemoryEffect();
        clearMirrorEffect();

        keysRef.current = {};
        setMoving(false);

        showMessage(
          "컷신 진행 상태를 저장하지 못했다.",
          "warning"
        );

        return undefined;
      }

      cutsceneTimerRef.current =
        window.setTimeout(
          advanceCutscene,
          0
        );

      return () => {
        clearCutsceneTimers();
      };
    }

    if (
      step.type ===
      "dialogue"
    ) {
      if (!activeDialogue) {
        setActiveDialogue({
          id:
            `${current.id}_step_${current.stepIndex}`,

          speaker:
            normalizeDialogueSpeaker(
              step.speaker,
              "수진"
            ),

          lines:
            step.lines || [],

          typingSpeedMs:
            step.typingSpeedMs ===
              undefined
              ? dialogueTypingSpeedMs
              : Math.max(
                  0,
                  Number(
                    step.typingSpeedMs
                  )
                ),

          autoAdvanceMs:
            step.autoAdvanceMs ===
              undefined
              ? 0
              : Math.max(
                  0,
                  Number(
                    step.autoAdvanceMs
                  )
                ),

          cutsceneStep:
            true,
        });
      }

      return undefined;
    }

    if (
      step.type ===
      "sfx"
    ) {
      if (
        step.id &&
        onPlaySfx
      ) {
        onPlaySfx(
          step.id,
          {
            volume:
              step.volume ===
                undefined
                ? 1
                : Number(
                    step.volume
                  ),

            playbackRate:
              step.playbackRate ===
                undefined
                ? 1
                : Number(
                    step.playbackRate
                  ),
          }
        );
      }

      cutsceneTimerRef.current =
        window.setTimeout(
          advanceCutscene,
          Math.max(
            0,
            Number(
              step.holdMs
            ) || 0
          )
        );

      return () => {
        clearCutsceneTimers();
      };
    }

    if (
      step.type ===
      "spatialSfx"
    ) {
      if (
        step.id &&
        onPlaySpatialSfx
      ) {
        const listener = {
          x:
            positionRef
              .current.x +
            PLAYER.width / 2,

          y:
            positionRef
              .current.y +
            PLAYER.height / 2,
        };

        onPlaySpatialSfx(
          step.id,
          {
            listenerX:
              listener.x,

            listenerY:
              listener.y,

            sourceX:
              Number(
                step.x
              ) || 0,

            sourceY:
              Number(
                step.y
              ) || 0,

            maxDistance:
              step.maxDistance ===
                undefined
                ? 900
                : Number(
                    step.maxDistance
                  ),

            minVolume:
              step.minVolume ===
                undefined
                ? 0
                : Number(
                    step.minVolume
                  ),

            volume:
              step.volume ===
                undefined
                ? 1
                : Number(
                    step.volume
                  ),

            playbackRate:
              step.playbackRate ===
                undefined
                ? 1
                : Number(
                    step.playbackRate
                  ),
          }
        );
      }

      cutsceneTimerRef.current =
        window.setTimeout(
          advanceCutscene,
          Math.max(
            0,
            Number(
              step.holdMs
            ) || 0
          )
        );

      return () => {
        clearCutsceneTimers();
      };
    }

    if (
      step.type ===
      "actorVisible"
    ) {
      const updated =
        updateActorState(
          step.actorId,
          (actor) => ({
            ...actor,
            visible:
              step.visible !==
              false,
          })
        );

      if (!updated) {
        clearCutsceneTimers();
        setCutsceneState(null);
        stopCameraShake();
        resetCamera(500);
        clearMemoryEffect();
        clearMirrorEffect();

        keysRef.current = {};
        setMoving(false);

        showMessage(
          "컷신 배우 표시 상태를 변경하지 못했다.",
          "warning"
        );

        return undefined;
      }

      cutsceneTimerRef.current =
        window.setTimeout(
          advanceCutscene,
          0
        );

      return () => {
        clearCutsceneTimers();
      };
    }

    function cutsceneActorCollidesAt(
      actor,
      x,
      y
    ) {
      if (
        !actor ||
        !Number.isFinite(
          Number(x)
        ) ||
        !Number.isFinite(
          Number(y)
        )
      ) {
        return true;
      }

      const actorWidth =
        Math.max(
          8,
          Number(
            actor.width
          ) || 40
        );

      const actorHeight =
        Math.max(
          8,
          Number(
            actor.height
          ) || 64
        );

      const worldX =
        Number(x);

      const worldY =
        Number(y);

      if (
        worldX < 0 ||
        worldY < 0 ||
        worldX >
          GAME_WIDTH -
            actorWidth ||
        worldY >
          GAME_HEIGHT -
            actorHeight
      ) {
        return true;
      }

      const horizontalInset =
        Math.min(
          actorWidth * 0.22,
          12
        );

      const footHeight =
        Math.max(
          8,
          Math.min(
            actorHeight * 0.28,
            24
          )
        );

      const hitbox = {
        x:
          worldX +
          horizontalInset,
        y:
          worldY +
          actorHeight -
          footHeight,
        width:
          Math.max(
            4,
            actorWidth -
              horizontalInset * 2
          ),
        height:
          footHeight,
      };

      return dynamicCollisions.some(
        (collision) =>
          overlap(
            hitbox,
            collision
          )
      );
    }

    function cutsceneActorCanTravelDirectly(
      actor,
      start,
      end
    ) {
      if (
        !actor ||
        !start ||
        !end
      ) {
        return false;
      }

      const startX =
        Number(start.x);

      const startY =
        Number(start.y);

      const endX =
        Number(end.x);

      const endY =
        Number(end.y);

      if (
        !Number.isFinite(
          startX
        ) ||
        !Number.isFinite(
          startY
        ) ||
        !Number.isFinite(
          endX
        ) ||
        !Number.isFinite(
          endY
        )
      ) {
        return false;
      }

      const dx =
        endX -
        startX;

      const dy =
        endY -
        startY;

      const distance =
        Math.hypot(
          dx,
          dy
        );

      if (
        distance <=
        0.001
      ) {
        return !cutsceneActorCollidesAt(
          actor,
          endX,
          endY
        );
      }

      const sampleSpacing =
        6;

      const sampleCount =
        Math.max(
          1,
          Math.ceil(
            distance /
            sampleSpacing
        )
      );

      for (
        let index = 1;
        index <= sampleCount;
        index += 1
      ) {
        const ratio =
          index /
          sampleCount;

        const sampleX =
          startX +
          dx * ratio;

        const sampleY =
          startY +
          dy * ratio;

        if (
          cutsceneActorCollidesAt(
            actor,
            sampleX,
            sampleY
          )
        ) {
          return false;
        }
      }

      return true;
    }

    if (
      step.type ===
      "actorMove"
    ) {
      const actor =
        actorStatesRef.current[
          step.actorId
        ];

      if (!actor) {
        clearCutsceneTimers();
        setCutsceneState(null);
        stopCameraShake();
        resetCamera(500);
        clearMemoryEffect();
        clearMirrorEffect();

        keysRef.current = {};
        setMoving(false);

        showMessage(
          "컷신 배우 이동 데이터를 찾을 수 없다.",
          "warning"
        );

        return undefined;
      }

      let lastTime =
        performance.now();

      const target = {
        x:
          step.x ===
            undefined
            ? actor.x
            : Number(
                step.x
              ),

        y:
          step.y ===
            undefined
            ? actor.y
            : Number(
                step.y
              ),
      };

      const respectCollisions =
        step.respectCollisions ===
        true;

      if (
        respectCollisions &&
        cutsceneActorCollidesAt(
          actor,
          target.x,
          target.y
        )
      ) {
        completeCutscene(
          current
        );

        showMessage(
          "컷신 배우 이동 목표 위치가 막혀 있어 안전하게 종료했다.",
          "warning"
        );

        return undefined;
      }

      const speed =
        Math.max(
          1,
          Number(
            step.speed
          ) ||
            PLAYER.speed
        );

      const actorMoveStartedAt =
        performance.now();

      const initialActorDistance =
        Math.hypot(
          target.x -
            actor.x,
          target.y -
            actor.y
        );

      const expectedActorTravelMs =
        (
          initialActorDistance /
          speed
        ) *
        1000;

      const actorMoveHardTimeoutMs =
        Math.max(
          2500,
          Math.min(
            30000,
            expectedActorTravelMs *
              4 +
              1500
          )
        );

      function stopCutsceneActorMove(
        warningMessage
      ) {
        if (warningMessage) {
          showMessage(
            warningMessage,
            "warning"
          );
        }

        completeCutscene(
          current
        );
      }

      function moveActorFrame(
        now
      ) {
        const currentActor =
          actorStatesRef.current[
            step.actorId
          ];

        if (!currentActor) {
          stopCutsceneActorMove(
            "컷신 배우 이동 중 배우 데이터를 잃어 안전하게 종료했다."
          );

          return;
        }

        if (
          now -
            actorMoveStartedAt >=
          actorMoveHardTimeoutMs
        ) {
          stopCutsceneActorMove(
            "컷신 배우 이동 시간이 초과되어 안전하게 종료했다."
          );

          return;
        }

        const delta =
          Math.min(
            (
              now -
              lastTime
            ) / 1000,
            0.05
          );

        lastTime = now;

        const dx =
          target.x -
          currentActor.x;

        const dy =
          target.y -
          currentActor.y;

        const distance =
          Math.hypot(
            dx,
            dy
          );

        if (
          distance <= 2
        ) {
          if (
            respectCollisions &&
            !cutsceneActorCanTravelDirectly(
              currentActor,
              currentActor,
              target
            )
          ) {
            stopCutsceneActorMove(
              "컷신 배우 최종 이동 구간이 막혀 있어 안전하게 종료했다."
            );

            return;
          }

          const finalUpdated =
            updateActorState(
              step.actorId,
              {
                ...currentActor,
                x: target.x,
                y: target.y,
              }
            );

          if (!finalUpdated) {
            stopCutsceneActorMove(
              "컷신 배우 최종 위치를 적용하지 못해 안전하게 종료했다."
            );

            return;
          }

          advanceCutscene();

          return;
        }

        const amount =
          Math.min(
            distance,
            speed * delta
          );

        const requestedX =
          currentActor.x +
          (
            dx /
            distance
          ) *
            amount;

        const requestedY =
          currentActor.y +
          (
            dy /
            distance
          ) *
            amount;

        let nextX =
          requestedX;

        let nextY =
          requestedY;

        if (respectCollisions) {
          nextX =
            currentActor.x;

          nextY =
            currentActor.y;

          const requestedXPosition = {
            x:
              requestedX,
            y:
              currentActor.y,
          };

          if (
            cutsceneActorCanTravelDirectly(
              currentActor,
              currentActor,
              requestedXPosition
            )
          ) {
            nextX =
              requestedX;
          }

          const requestedYStart = {
            x:
              nextX,
            y:
              currentActor.y,
          };

          const requestedYPosition = {
            x:
              nextX,
            y:
              requestedY,
          };

          if (
            cutsceneActorCanTravelDirectly(
              currentActor,
              requestedYStart,
              requestedYPosition
            )
          ) {
            nextY =
              requestedY;
          }

          if (
            Math.abs(
              nextX -
                currentActor.x
            ) < 0.001 &&
            Math.abs(
              nextY -
                currentActor.y
            ) < 0.001
          ) {
            stopCutsceneActorMove(
              "컷신 배우 이동 경로가 막혀 있어 안전하게 종료했다."
            );

            return;
          }
        }

        let nextDirection =
          currentActor.direction;

        if (
          Math.abs(dx) >
          Math.abs(dy)
        ) {
          nextDirection =
            dx >= 0
              ? "right"
              : "left";
        } else if (
          Math.abs(dy) > 0
        ) {
          nextDirection =
            dy >= 0
              ? "down"
              : "up";
        }

        const updated =
          updateActorState(
            step.actorId,
            {
              ...currentActor,
              x: nextX,
              y: nextY,
              direction:
                nextDirection,
            }
          );

        if (!updated) {
          stopCutsceneActorMove(
            "컷신 배우 이동 상태를 적용하지 못해 안전하게 종료했다."
          );

          return;
        }

        cutsceneFrameRef.current =
          requestAnimationFrame(
            moveActorFrame
          );
      }

      cutsceneFrameRef.current =
        requestAnimationFrame(
          moveActorFrame
        );

      return () => {
        clearCutsceneTimers();
      };
    }

    if (
      step.type ===
      "cameraFocus"
    ) {
      const zoom =
        clampCameraZoom(
          step.zoom ??
            cameraStateRef
              .current.zoom
        );

      const offset =
        getCameraFocusOffset({
          x:
            Number(
              step.x
            ) || 0,

          y:
            Number(
              step.y
            ) || 0,

          zoom,
        });

      setCameraStateSafe(
        (previous) => ({
          ...previous,

          x:
            offset.x,

          y:
            offset.y,

          zoom,

          transitionMs:
            Math.max(
              0,
              cutsceneNumberOrDefault(
                step.durationMs,
                450
              )
            ),
        })
      );

      cutsceneTimerRef.current =
        window.setTimeout(
          advanceCutscene,
          Math.max(
            0,
            Number(
              step.holdMs
            ) || 0
          )
        );

      return () => {
        clearCutsceneTimers();
      };
    }

    if (
      step.type ===
      "cameraZoom"
    ) {
      setCameraStateSafe(
        (previous) => ({
          ...previous,

          zoom:
            clampCameraZoom(
              step.zoom
            ),

          transitionMs:
            Math.max(
              0,
              cutsceneNumberOrDefault(
                step.durationMs,
                350
              )
            ),
        })
      );

      cutsceneTimerRef.current =
        window.setTimeout(
          advanceCutscene,
          Math.max(
            0,
            Number(
              step.holdMs
            ) || 0
          )
        );

      return () => {
        clearCutsceneTimers();
      };
    }

    if (
      step.type ===
      "cameraReset"
    ) {
      stopCameraShake();

      resetCamera(
        step.durationMs ??
          450
      );

      cutsceneTimerRef.current =
        window.setTimeout(
          advanceCutscene,
          Math.max(
            0,
            Number(
              step.holdMs
            ) || 0
          )
        );

      return () => {
        clearCutsceneTimers();
      };
    }

    if (
      step.type ===
      "cameraShake"
    ) {
      stopCameraShake();

      if (
        !screenShakeEnabled
      ) {
        cutsceneTimerRef.current =
          window.setTimeout(
            advanceCutscene,
            Math.max(
              0,
              Number(
                step.holdMs
              ) || 0
            )
          );

        return () => {
          clearCutsceneTimers();
        };
      }

      const durationMs =
        Math.max(
          0,
          cutsceneNumberOrDefault(
            step.durationMs,
            400
          )
        );

      const strength =
        Math.max(
          0,
          Math.min(
            30,
            cutsceneNumberOrDefault(
              step.strength,
              7
            )
          )
        );

      const startedAt =
        performance.now();

      function shakeFrame(
        now
      ) {
        const elapsed =
          now -
          startedAt;

        if (
          elapsed >=
          durationMs
        ) {
          stopCameraShake();

          advanceCutscene();

          return;
        }

        const decay =
          1 -
          elapsed /
            durationMs;

        setCameraStateSafe(
          (previous) => ({
            ...previous,

            shakeX:
              (
                Math.random() *
                  2 -
                1
              ) *
              strength *
              decay,

            shakeY:
              (
                Math.random() *
                  2 -
                1
              ) *
              strength *
              decay,

            transitionMs: 0,
          })
        );

        cameraShakeFrameRef.current =
          requestAnimationFrame(
            shakeFrame
          );
      }

      cameraShakeFrameRef.current =
        requestAnimationFrame(
          shakeFrame
        );

      return () => {
        stopCameraShake();
      };
    }

    if (
      step.type ===
      "memoryEffect"
    ) {
      clearMemoryEffectTimer();

      const durationMs =
        Math.max(
          120,
          Number(
            step.durationMs
          ) || 900
        );

      const holdMs =
        Math.max(
          0,
          Number(
            step.holdMs
          ) || 0
        );

      setMemoryEffect({
        id:
          `${current.id}_memory_${current.stepIndex}_${Date.now()}`,

        mode:
          step.mode ===
          "reconstruct"
            ? "reconstruct"
            : step.mode ===
              "exit"
              ? "exit"
              : "enter",

        intensity:
          Math.max(
            0,
            Math.min(
              1,
              cutsceneNumberOrDefault(
                step.intensity,
                0.6
              )
            )
          ),

        durationMs,
      });

      memoryEffectTimerRef.current =
        window.setTimeout(
          () => {
            setMemoryEffect(
              null
            );

            memoryEffectTimerRef.current =
              null;

            advanceCutscene();
          },
          durationMs +
            holdMs
        );

      return () => {
        clearMemoryEffectTimer();
      };
    }

    if (
      step.type ===
      "mirrorEffect"
    ) {
      clearMirrorEffectTimer();

      const durationMs =
        Math.max(
          120,
          Number(
            step.durationMs
          ) || 850
        );

      const holdMs =
        Math.max(
          0,
          Number(
            step.holdMs
          ) || 0
        );

      setMirrorEffect({
        id:
          `${current.id}_mirror_${current.stepIndex}_${Date.now()}`,

        mode:
          step.mode ===
          "distort"
            ? "distort"
            : step.mode ===
              "exit"
              ? "exit"
              : "enter",

        intensity:
          Math.max(
            0,
            Math.min(
              1,
              cutsceneNumberOrDefault(
                step.intensity,
                0.55
              )
            )
          ),

        durationMs,
      });

      mirrorEffectTimerRef.current =
        window.setTimeout(
          () => {
            setMirrorEffect(
              null
            );

            mirrorEffectTimerRef.current =
              null;

            advanceCutscene();
          },
          durationMs +
            holdMs
        );

      return () => {
        clearMirrorEffectTimer();
      };
    }

    if (
      step.type ===
      "fade"
    ) {
      const targetOpacity =
        Math.max(
          0,
          Math.min(
            1,
            Number(
              step.opacity
            ) || 0
          )
        );

      setCameraStateSafe(
        (previous) => ({
          ...previous,

          blackout:
            targetOpacity,

          transitionMs:
            Math.max(
              0,
              cutsceneNumberOrDefault(
                step.durationMs,
                350
              )
            ),
        })
      );

      cutsceneTimerRef.current =
        window.setTimeout(
          advanceCutscene,
          Math.max(
            0,
            Number(
              step.holdMs
            ) || 0
          )
        );

      return () => {
        clearCutsceneTimers();
      };
    }

    if (
      step.type ===
      "playerMove"
    ) {
      let lastTime =
        performance.now();

      const target = {
        x:
          Number(
            step.x
          ),

        y:
          Number(
            step.y
          ),
      };

      const speed =
        Math.max(
          1,
          step.speed ===
            undefined
            ? PLAYER.speed
            : Number(
                step.speed
              )
        );

      const moveStartedAt =
        performance.now();

      const initialDistance =
        Math.hypot(
          target.x -
            positionRef.current.x,
          target.y -
            positionRef.current.y
        );

      const expectedTravelMs =
        (
          initialDistance /
          speed
        ) *
        1000;

      const hardTimeoutMs =
        Math.max(
          2500,
          Math.min(
            30000,
            expectedTravelMs *
              4 +
              1500
          )
        );

      function stopCutscenePlayerMove(
        warningMessage
      ) {
        setMoving(false);
        setRunning(false);

        footstepDistanceRef.current =
          0;

        resetPlayerMovementAnimation();

        if (warningMessage) {
          showMessage(
            warningMessage,
            "warning"
          );
        }

        completeCutscene(
          current
        );
      }

      function moveFrame(
        now
      ) {
        const delta =
          Math.min(
            (
              now -
              lastTime
            ) / 1000,
            0.05
          );

        lastTime = now;

        if (
          now -
            moveStartedAt >=
          hardTimeoutMs
        ) {
          stopCutscenePlayerMove(
            "컷신 이동 시간이 초과되어 안전하게 종료했다."
          );

          return;
        }

        const currentPosition =
          positionRef.current;

        const dx =
          target.x -
          currentPosition.x;

        const dy =
          target.y -
          currentPosition.y;

        const distance =
          Math.hypot(
            dx,
            dy
          );

        if (
          distance <=
          2
        ) {
          if (
            !playerCanTravelDirectly(
              currentPosition,
              target
            )
          ) {
            stopCutscenePlayerMove(
              "컷신 이동 목표 위치가 막혀 있다."
            );

            return;
          }

          const finalPosition = {
            x:
              target.x,
            y:
              target.y,
          };

          positionRef.current =
            finalPosition;

          setPosition(
            finalPosition
          );

          setMoving(false);
          setRunning(false);

          footstepDistanceRef.current =
            0;

          resetPlayerMovementAnimation();

          onPositionChange(
            mapData.id,
            finalPosition
          );

          advanceCutscene();

          return;
        }

        const stepDistance =
          Math.min(
            distance,
            speed * delta
          );

        const moveX =
          (
            dx /
            distance
          ) *
          stepDistance;

        const moveY =
          (
            dy /
            distance
          ) *
          stepDistance;

        let nextX =
          currentPosition.x;

        let nextY =
          currentPosition.y;

        const proposedX =
          currentPosition.x +
          moveX;

        const proposedXPosition = {
          x:
            proposedX,
          y:
            currentPosition.y,
        };

        if (
          playerCanTravelDirectly(
            currentPosition,
            proposedXPosition
          )
        ) {
          nextX =
            proposedX;
        }

        const proposedY =
          currentPosition.y +
          moveY;

        const proposedYStart = {
          x:
            nextX,
          y:
            currentPosition.y,
        };

        const proposedYPosition = {
          x:
            nextX,
          y:
            proposedY,
        };

        if (
          playerCanTravelDirectly(
            proposedYStart,
            proposedYPosition
          )
        ) {
          nextY =
            proposedY;
        }

        const movedX =
          nextX -
          currentPosition.x;

        const movedY =
          nextY -
          currentPosition.y;

        if (
          Math.abs(movedX) <
            0.001 &&
          Math.abs(movedY) <
            0.001
        ) {
          stopCutscenePlayerMove(
            "컷신 이동 경로가 막혀 있다."
          );

          return;
        }

        if (
          Math.abs(movedX) >
          Math.abs(movedY)
        ) {
          setDirection(
            movedX > 0
              ? "right"
              : "left"
          );
        } else {
          setDirection(
            movedY > 0
              ? "down"
              : "up"
          );
        }

        const next = {
          x: nextX,
          y: nextY,
        };

        positionRef.current =
          next;

        setPosition(
          next
        );

        setMoving(true);

        cutsceneFrameRef.current =
          requestAnimationFrame(
            moveFrame
          );
      }

      cutsceneFrameRef.current =
        requestAnimationFrame(
          moveFrame
        );

      return () => {
        clearCutsceneTimers();
      };
    }

    clearCutsceneTimers();
    setCutsceneState(null);
    stopCameraShake();
    resetCamera(500);
    clearMemoryEffect();
    clearMirrorEffect();

    keysRef.current = {};
    setMoving(false);

    showMessage(
      "지원하지 않는 컷신 단계가 감지됐다.",
      "warning"
    );

    return undefined;
  }, [
    activeCutscene,
    activeDialogue,
    paused,
    mapData.id,
    onSetFlag,
    onSetFlags,
    onPositionChange,
  ]);

  function closeDialogue() {
    if (!activeDialogue) {
      return false;
    }

    const dialogueId =
      activeDialogue.id;

    if (
      !isValidMapIdentifier(
        dialogueId
      )
    ) {
      showMessage(
        "대화 ID 데이터가 올바르지 않다.",
        "warning"
      );

      return false;
    }

    if (
      dialogueCompletionLocksRef.current
        .has(
          dialogueId
        )
    ) {
      return false;
    }

    const dialogueLocked =
      lockDialogueCompletion(
        dialogueId
      );

    if (!dialogueLocked) {
      return false;
    }

    const wasCutsceneStep =
      activeDialogue
        .cutsceneStep === true;

    const flagEntries = [];

    if (
      activeDialogue.flag !==
        undefined
    ) {
      if (
        !isValidMapIdentifier(
          activeDialogue.flag
        )
      ) {
        clearDialogueCompletionLock(
          dialogueId
        );

        showMessage(
          "대화 완료 플래그 데이터가 올바르지 않다.",
          "warning"
        );

        return false;
      }

      flagEntries.push({
        id:
          activeDialogue.flag,
        value:
          true,
      });
    }

    const interactionCompleteFlag =
      activeDialogue
        .interactionCompleteFlag;

    if (
      interactionCompleteFlag !==
        undefined &&
      interactionCompleteFlag !==
        null
    ) {
      if (
        !isValidMapIdentifier(
          interactionCompleteFlag
        )
      ) {
        clearDialogueCompletionLock(
          dialogueId
        );

        showMessage(
          "대화 목표 완료 플래그 데이터가 올바르지 않다.",
          "warning"
        );

        return false;
      }

      if (
        !flagEntries.some(
          (entry) =>
            entry.id ===
              interactionCompleteFlag
        )
      ) {
        flagEntries.push({
          id:
            interactionCompleteFlag,
          value:
            true,
        });
      }
    }

    const applied =
      onSetFlags(
        flagEntries
      );

    if (!applied) {
      clearDialogueCompletionLock(
        dialogueId
      );

      showMessage(
        "대화 완료 상태를 저장하지 못했다.",
        "warning"
      );

      return false;
    }

    if (
      isValidMapIdentifier(
        interactionCompleteFlag
      )
    ) {
      showObjectiveCompletion(
        interactionCompleteFlag
      );
    }

    setActiveDialogue(
      null
    );

    keysRef.current = {};
    setMoving(false);
    setRunning(false);

    footstepDistanceRef.current =
      0;

    resetPlayerMovementAnimation();

    window.setTimeout(
      () => {
        clearDialogueCompletionLock(
          dialogueId
        );
      },
      0
    );

    if (
      wasCutsceneStep
    ) {
      window.setTimeout(
        advanceCutscene,
        0
      );

      return true;
    }

    requestSceneSave();

    return true;
  }

  function chooseDialogueOption(
    choice
  ) {
    if (
      !activeDialogue ||
      !choice ||
      typeof choice !==
        "object" ||
      Array.isArray(
        choice
      ) ||
      !isValidMapIdentifier(
        choice.id
      ) ||
      typeof choice.label !==
        "string" ||
      choice.label.trim()
        .length === 0
    ) {
      showMessage(
        "선택지 데이터가 올바르지 않다.",
        "warning"
      );

      return false;
    }

    const dialogueId =
      activeDialogue.id;

    if (
      !isValidMapIdentifier(
        dialogueId
      )
    ) {
      showMessage(
        "대화 ID 데이터가 올바르지 않다.",
        "warning"
      );

      return false;
    }

    if (
      dialogueCompletionLocksRef.current
        .has(
          dialogueId
        )
    ) {
      return false;
    }

    const dialogueLocked =
      lockDialogueCompletion(
        dialogueId
      );

    if (!dialogueLocked) {
      return false;
    }

    const flagEntries = [];

    if (
      activeDialogue.flag !==
        undefined
    ) {
      if (
        !isValidMapIdentifier(
          activeDialogue.flag
        )
      ) {
        clearDialogueCompletionLock(
          dialogueId
        );

        showMessage(
          "대화 플래그 데이터가 올바르지 않다.",
          "warning"
        );

        return false;
      }

      flagEntries.push({
        id:
          activeDialogue.flag,
        value:
          true,
      });
    }

    if (
      choice.flag !==
        undefined
    ) {
      if (
        !isValidMapIdentifier(
          choice.flag
        )
      ) {
        clearDialogueCompletionLock(
          dialogueId
        );

        showMessage(
          "선택지 플래그 데이터가 올바르지 않다.",
          "warning"
        );

        return false;
      }

      flagEntries.push({
        id:
          choice.flag,
        value:
          true,
      });
    }

    if (
      activeDialogue
        .choiceFlag !==
        undefined
    ) {
      if (
        !isValidMapIdentifier(
          activeDialogue
            .choiceFlag
        )
      ) {
        clearDialogueCompletionLock(
          dialogueId
        );

        showMessage(
          "선택 결과 플래그 데이터가 올바르지 않다.",
          "warning"
        );

        return false;
      }

      flagEntries.push({
        id:
          activeDialogue
            .choiceFlag,
        value:
          choice.id,
      });
    }

    const interactionCompleteFlag =
      activeDialogue
        .interactionCompleteFlag;

    if (
      interactionCompleteFlag !==
        undefined &&
      interactionCompleteFlag !==
        null
    ) {
      if (
        !isValidMapIdentifier(
          interactionCompleteFlag
        )
      ) {
        clearDialogueCompletionLock(
          dialogueId
        );

        showMessage(
          "대화 목표 완료 플래그 데이터가 올바르지 않다.",
          "warning"
        );

        return false;
      }

      if (
        !flagEntries.some(
          (entry) =>
            entry.id ===
              interactionCompleteFlag
        )
      ) {
        flagEntries.push({
          id:
            interactionCompleteFlag,
          value:
            true,
        });
      }
    }

    const applied =
      onSetFlags(
        flagEntries
      );

    if (!applied) {
      clearDialogueCompletionLock(
        dialogueId
      );

      showMessage(
        "선택 결과를 저장하지 못했다.",
        "warning"
      );

      return false;
    }

    if (
      isValidMapIdentifier(
        interactionCompleteFlag
      )
    ) {
      showObjectiveCompletion(
        interactionCompleteFlag
      );
    }

    setActiveDialogue(
      null
    );

    keysRef.current = {};
    setMoving(false);
    setRunning(false);

    footstepDistanceRef.current =
      0;

    resetPlayerMovementAnimation();

    setNearbyInteraction(
      null
    );

    window.setTimeout(
      () => {
        clearDialogueCompletionLock(
          dialogueId
        );
      },
      0
    );

    requestSceneSave();

    showMessage(
      `선택: ${choice.label}`
    );

    return true;
  }

  function schedulePositionSave(next) {
    if (
      positionSaveTimerRef.current
    ) {
      clearTimeout(
        positionSaveTimerRef.current
      );
    }

    positionSaveTimerRef.current =
      window.setTimeout(
        () => {
          onPositionChange(
            mapData.id,
            next
          );
        },
        750
      );
  }

  useEffect(() => {
    function keyDown(event) {
      const key =
        event.key.toLowerCase();

      if (
        [
          "w",
          "a",
          "s",
          "d",
          "arrowup",
          "arrowdown",
          "arrowleft",
          "arrowright",
          "shift",
          "e",
        ].includes(key)
      ) {
        event.preventDefault();
      }

      if (
        paused ||
        activeDialogue ||
        selectedItem ||
        activePuzzle ||
        activeCutscene
      ) {
        return;
      }

      if (
        key === "e" &&
        !eLockRef.current
      ) {
        eLockRef.current = true;

        interact();
      }

      if (
        hiddenRef.current
      ) {
        return;
      }

      keysRef.current[key] =
        true;
    }

    function keyUp(event) {
      const key =
        event.key.toLowerCase();

      if (key === "e") {
        eLockRef.current =
          false;
      }

      keysRef.current[key] =
        false;
    }

    function blur() {
      keysRef.current = {};
      eLockRef.current = false;
      setMoving(false);
      setRunning(false);
      footstepDistanceRef.current =
        0;
    }

    window.addEventListener(
      "keydown",
      keyDown
    );

    window.addEventListener(
      "keyup",
      keyUp
    );

    window.addEventListener(
      "blur",
      blur
    );

    return () => {
      window.removeEventListener(
        "keydown",
        keyDown
      );

      window.removeEventListener(
        "keyup",
        keyUp
      );

      window.removeEventListener(
        "blur",
        blur
      );
    };
  }, [
    paused,
    activeDialogue,
    selectedItem,
    activePuzzle,
    activeJumpScare,
    activeCutscene,
    mapData,
  ]);

  useEffect(() => {
    pausedRef.current =
      paused;
  }, [
    paused,
  ]);

  useEffect(() => {
    if (paused) {
      keysRef.current = {};
      setMoving(false);
      setRunning(false);
      footstepDistanceRef.current =
        0;

      return undefined;
    }

    function loop(time) {
      if (
        previousTimeRef.current ===
        null
      ) {
        previousTimeRef.current =
          time;
      }

      let delta =
        (
          time -
          previousTimeRef.current
        ) / 1000;

      previousTimeRef.current =
        time;

      delta =
        Math.min(
          delta,
          0.05
        );

      tickHideReentryCooldowns(
        delta
      );

      if (
        activeDialogue ||
        selectedItem ||
        activePuzzle ||
        activeCutscene ||
        hiddenRef.current
      ) {
        setMoving(false);
        setRunning(false);
        footstepDistanceRef.current =
          0;

        animationRef.current =
          requestAnimationFrame(
            loop
          );

        return;
      }

      const keys =
        keysRef.current;

      let moveX = 0;
      let moveY = 0;

      if (
        keys.w ||
        keys.arrowup
      ) {
        moveY -= 1;
      }

      if (
        keys.s ||
        keys.arrowdown
      ) {
        moveY += 1;
      }

      if (
        keys.a ||
        keys.arrowleft
      ) {
        moveX -= 1;
      }

      if (
        keys.d ||
        keys.arrowright
      ) {
        moveX += 1;
      }

      if (
        moveX !== 0 &&
        moveY !== 0
      ) {
        moveX *=
          Math.SQRT1_2;

        moveY *=
          Math.SQRT1_2;
      }

      const isMoving =
        moveX !== 0 ||
        moveY !== 0;

      const isRunning =
        isMoving &&
        keys.shift === true;

      setMoving(isMoving);
      setRunning(isRunning);

      if (!isMoving) {
        footstepDistanceRef.current =
          0;
      }

      if (isMoving) {
        if (
          Math.abs(moveX) >
          Math.abs(moveY)
        ) {
          setDirection(
            moveX > 0
              ? "right"
              : "left"
          );
        } else {
          setDirection(
            moveY > 0
              ? "down"
              : "up"
          );
        }

        const current =
          positionRef.current;

        const runSpeedMultiplier =
          Number.isFinite(
            Number(
              mapData
                ?.runSpeedMultiplier
            )
          )
            ? Math.max(
                1,
                Math.min(
                  2,
                  Number(
                    mapData
                      .runSpeedMultiplier
                  )
                )
              )
            : 1.35;

        const moveSpeed =
          PLAYER.speed *
          (
            isRunning
              ? runSpeedMultiplier
              : 1
          );

        let nextX = current.x;
        let nextY = current.y;

        const proposedX =
          current.x +
          moveX *
            moveSpeed *
            delta;

        const proposedXPosition = {
          x:
            proposedX,
          y:
            current.y,
        };

        if (
          playerCanTravelDirectly(
            current,
            proposedXPosition
          )
        ) {
          nextX =
            proposedX;
        }

        const proposedY =
          current.y +
          moveY *
            moveSpeed *
            delta;

        const proposedYStart = {
          x:
            nextX,
          y:
            current.y,
        };

        const proposedYPosition = {
          x:
            nextX,
          y:
            proposedY,
        };

        if (
          playerCanTravelDirectly(
            proposedYStart,
            proposedYPosition
          )
        ) {
          nextY =
            proposedY;
        }

        nextX =
          Math.max(
            0,
            Math.min(
              GAME_WIDTH -
                PLAYER.width,
              nextX
            )
          );

        nextY =
          Math.max(
            0,
            Math.min(
              GAME_HEIGHT -
                PLAYER.height,
              nextY
            )
          );

        const next = {
          x: nextX,
          y: nextY,
        };

        positionRef.current =
          next;

        setPosition(next);

        const movedDistance =
          Math.hypot(
            next.x -
              current.x,
            next.y -
              current.y
          );

        if (
          movedDistance > 0
        ) {
          advancePlayerMovementAnimation(
            movedDistance,
            isRunning
          );

          footstepDistanceRef
            .current +=
            movedDistance;

          const walkStepDistance =
            Number.isFinite(
              Number(
                mapData
                  ?.walkStepDistance
              )
            )
              ? Math.max(
                  20,
                  Number(
                    mapData
                      .walkStepDistance
                  )
                )
              : 72;

          const runStepDistance =
            Number.isFinite(
              Number(
                mapData
                  ?.runStepDistance
              )
            )
              ? Math.max(
                  16,
                  Number(
                    mapData
                      .runStepDistance
                  )
                )
              : 58;

          const stepDistance =
            isRunning
              ? runStepDistance
              : walkStepDistance;

          if (
            footstepDistanceRef
              .current >=
            stepDistance
          ) {
            footstepDistanceRef
              .current %=
              stepDistance;

            registerMovementNoise(
              isRunning
            );

            playMovementFootstep(
              isRunning
            );
          }
        } else {
          footstepDistanceRef.current =
            0;

          resetPlayerMovementAnimation();
        }

        schedulePositionSave(
          next
        );
      }

      if (
        performance.now() <
        doorFeedbackHoldUntilRef.current
      ) {
        setNearbyInteraction(
          null
        );
      } else {
        setNearbyInteraction(
          getCurrentInteractionTarget()
        );
      }

      animationRef.current =
        requestAnimationFrame(
          loop
        );
    }

    previousTimeRef.current =
      null;

    animationRef.current =
      requestAnimationFrame(
        loop
      );

    return () => {
      if (
        animationRef.current
      ) {
        cancelAnimationFrame(
          animationRef.current
        );
      }

      previousTimeRef.current =
        null;
    };
  }, [
    paused,
    activeDialogue,
    selectedItem,
    activePuzzle,
    activeCutscene,
    mapData,
  ]);

  useEffect(() => {
    if (!moving) {
      resetPlayerMovementAnimation();
    }
  }, [
    moving,
  ]);

  useEffect(() => {
    if (
      !enemyConfig ||
      !enemyLure ||
      enemyLure.mapId !==
        mapData.id
    ) {
      return;
    }

    if (
      activeLureIdRef
        .current ===
      enemyLure.id
    ) {
      return;
    }

    activeLureIdRef.current =
      enemyLure.id;

    heardPlayerPositionRef.current =
      null;

    investigateTimerRef.current =
      6;

    if (
      enemyStateRef.current !==
      ENEMY_AI_STATES.CHASE &&
      enemyStateRef.current !==
      ENEMY_AI_STATES.DETECT
    ) {
      setEnemyStateSafe(
        ENEMY_AI_STATES.INVESTIGATE
      );
    }
  }, [
    enemyConfig,
    enemyLure,
    mapData.id,
  ]);

  useEffect(() => {
    const jumpScareEvents =
      normalizedJumpScareEvents;

    if (
      paused ||
      activeDialogue ||
      selectedItem ||
      activePuzzle ||
      activeCutscene ||
      activeJumpScareRef.current ||
      jumpScareEvents.length === 0
    ) {
      return;
    }

    const playerCenter =
      getPlayerCenter();

    const nextEvent =
      jumpScareEvents.find(
        (event) =>
          event.ready !== false &&
          !jumpScareRetryLocksRef.current
            .has(
              event.id
            ) &&
          gameFlags[
            event.seenFlag
          ] !== true &&
          pointInsideRect(
            playerCenter,
            event.triggerArea
          )
      );

    if (!nextEvent) {
      return;
    }

    keysRef.current = {};
    setMoving(false);
    setRunning(false);

    footstepDistanceRef.current =
      0;

    resetPlayerMovementAnimation();

    activeJumpScareRef.current =
      nextEvent;

    setActiveJumpScare(
      nextEvent
    );

    if (
      jumpScareTimerRef.current
    ) {
      clearTimeout(
        jumpScareTimerRef.current
      );
    }

    jumpScareTimerRef.current =
      window.setTimeout(
        () => {
          jumpScareTimerRef.current =
            null;

          if (
            pausedRef.current ===
            true
          ) {
            activeJumpScareRef.current =
              null;

            setActiveJumpScare(
              null
            );

            return;
          }

          const seenApplied =
            completeJumpScareEvent(
              nextEvent
            );

          if (!seenApplied) {
            const failedAttempts =
              registerJumpScareRetryFailure(
                nextEvent.id
              );

            const retryCooldownMs =
              failedAttempts >= 4
                ? 10000
                : 1200;

            lockJumpScareRetry(
              nextEvent.id,
              retryCooldownMs
            );

            if (
              failedAttempts >= 4
            ) {
              clearJumpScareRetryAttempts(
                nextEvent.id
              );

              showMessage(
                "점프스케어 완료 상태 저장이 반복 실패해 잠시 재발동을 막았다.",
                "warning"
              );
            } else {
              showMessage(
                "점프스케어 완료 상태를 저장하지 못했다. 잠시 후 다시 시도할 수 있다.",
                "warning"
              );
            }
          } else {
            clearJumpScareRetryAttempts(
              nextEvent.id
            );

            clearJumpScareRetryLock(
              nextEvent.id
            );

            requestSceneSave();
          }

          clearHorrorEventRuntime({
            clearJumpScare:
              true,
            clearChase:
              false,
          });
        },
        nextEvent.durationMs ??
          650
      );
  }, [
    position,
    paused,
    activeDialogue,
    selectedItem,
    activePuzzle,
    activeCutscene,
    mapData,
    normalizedJumpScareEvents,
    gameFlags,
    onSetFlag,
    onSetFlags,
  ]);

  useEffect(() => {
    const chaseEvents =
      normalizedChaseEvents;

    if (
      paused ||
      activeDialogue ||
      selectedItem ||
      activePuzzle ||
      activeCutscene ||
      activeJumpScareRef.current ||
      hiddenRef.current ||
      activeChaseEventRef.current ||
      chaseEvents.length === 0
    ) {
      return;
    }

    const playerCenter =
      getPlayerCenter();

    const nextEvent =
      chaseEvents.find(
        (event) =>
          event.ready !== false &&
          !chaseCompletionFailureLocksRef.current
            .has(
              event.id
            ) &&
          !chaseStartFailureLocksRef.current
            .has(
              event.id
            ) &&
          gameFlags[
            event.completeFlag
          ] !== true &&
          pointInsideRect(
            playerCenter,
            event.triggerArea
          )
      );

    if (!nextEvent) {
      return;
    }

    if (
      nextEvent.startFlag
    ) {
      const startApplied =
        onSetFlags([
          {
            id:
              nextEvent.startFlag,
            value:
              true,
          },
        ]);

      if (!startApplied) {
        const failedAttempts =
          registerChaseStartFailure(
            nextEvent.id
          );

        const retryCooldownMs =
          failedAttempts >= 4
            ? 10000
            : 1200;

        lockChaseStartFailure(
          nextEvent.id,
          retryCooldownMs
        );

        if (
          failedAttempts >= 4
        ) {
          clearChaseStartFailureAttempts(
            nextEvent.id
          );

          showMessage(
            "추격 시작 상태 저장이 반복 실패해 잠시 재발동을 막았다.",
            "warning"
          );
        } else {
          showMessage(
            "추격 시작 상태를 저장하지 못했다. 잠시 후 다시 시도할 수 있다.",
            "warning"
          );
        }

        return;
      }

      clearChaseStartFailureAttempts(
        nextEvent.id
      );

      clearChaseStartFailureLock(
        nextEvent.id
      );

      requestSceneSave();
    }

    if (
      !nextEvent.startFlag
    ) {
      clearChaseStartFailureAttempts(
        nextEvent.id
      );

      clearChaseStartFailureLock(
        nextEvent.id
      );
    }

    activeChaseEventRef.current =
      nextEvent;

    setActiveChaseEvent(
      nextEvent
    );

    chaseTimerRef.current =
      nextEvent
        .durationSeconds;

    chaseCompletionRetryTimerRef.current =
      0;

    chaseCompletionRetryAttemptsRef.current =
      0;

    clearChaseCompletionFailureLock(
      nextEvent.id
    );

    if (
      nextEvent.enemySpawn
    ) {
      const requestedSpawn =
        normalizeWorldPosition(
          nextEvent.enemySpawn,
          enemyConfig
            ?.startPosition ||
            safeStartPosition
        );

      const fallbackSpawn =
        enemyConfig
          ?.startPosition
          ? normalizeWorldPosition(
              enemyConfig
                .startPosition,
              safeStartPosition
            )
          : null;

      const spawn =
        isEnemyWorldPositionSafe(
          requestedSpawn
        )
          ? requestedSpawn
          : (
              fallbackSpawn &&
              isEnemyWorldPositionSafe(
                fallbackSpawn
              )
                ? fallbackSpawn
                : null
            );

      if (!spawn) {
        activeChaseEventRef.current =
          null;

        setActiveChaseEvent(
          null
        );

        chaseTimerRef.current =
          0;

        chaseCompletionRetryTimerRef.current =
          0;

        showMessage(
          "추격 적 시작 위치가 안전하지 않다.",
          "warning"
        );

        return;
      }

      enemyPositionRef.current =
        spawn;

      setEnemyPosition(
        spawn
      );
    }

    setEnemyStateSafe(
      ENEMY_AI_STATES.CHASE
    );

    showMessage(
      "추격이 시작됐다."
    );
  }, [
    position,
    paused,
    activeDialogue,
    selectedItem,
    activePuzzle,
    activeCutscene,
    mapData,
    normalizedChaseEvents,
    gameFlags,
    onSetFlag,
    onSetFlags,
  ]);

  useEffect(() => {
    if (
      !enemyConfig ||
      paused ||
      activeDialogue ||
      selectedItem ||
      activePuzzle ||
      activeCutscene ||
      activeJumpScare
    ) {
      return undefined;
    }

    let lastTime =
      performance.now();

    let frameId = null;

    function recoverEnemyFromStuckTarget(
      state,
      target
    ) {
      enemyStuckTimerRef.current =
        0;

      if (
        state ===
        ENEMY_AI_STATES.SEARCH
      ) {
        if (
          searchScanOriginRef.current
        ) {
          searchScanIndexRef.current =
            (
              searchScanIndexRef.current +
              1
            ) %
            enemyConfig
              .searchScanPointCount;

          searchScanDwellTimerRef.current =
            0;

          return state;
        }

        if (
          lastSeenPlayerPositionRef.current
        ) {
          beginEnemySearchScan(
            lastSeenPlayerPositionRef
              .current
          );

          lastSeenPlayerPositionRef.current =
            null;

          return state;
        }

        return ENEMY_AI_STATES.RETURN;
      }

      if (
        state ===
        ENEMY_AI_STATES.INVESTIGATE
      ) {
        beginEnemySearchScan(
          target
        );

        activeLureIdRef.current =
          null;

        heardPlayerPositionRef.current =
          null;

        searchTimerRef.current =
          enemyConfig
            .searchSeconds;

        return ENEMY_AI_STATES.SEARCH;
      }

      if (
        state ===
        ENEMY_AI_STATES.RETURN
      ) {
        patrolIndexRef.current =
          (
            patrolIndexRef.current +
            1
          ) %
          enemyConfig
            .patrolPoints
            .length;

        return ENEMY_AI_STATES.PATROL;
      }

      if (
        state ===
        ENEMY_AI_STATES.PATROL
      ) {
        patrolIndexRef.current =
          (
            patrolIndexRef.current +
            1
          ) %
          enemyConfig
            .patrolPoints
            .length;

        patrolWaitTimerRef.current =
          0;

        patrolWaitDirectionRef.current =
          null;

        return state;
      }

      return state;
    }

    function moveToward(
      current,
      target,
      speed,
      delta,
      allowDetour = true
    ) {
      const dx =
        target.x -
        current.x;

      const dy =
        target.y -
        current.y;

      const length =
        Math.hypot(
          dx,
          dy
        );

      if (length < 0.001) {
        return current;
      }

      const distance =
        Math.min(
          length,
          speed * delta
        );

      const stepX =
        (
          dx / length
        ) * distance;

      const stepY =
        (
          dy / length
        ) * distance;

      const diagonal = {
        x:
          current.x +
          stepX,

        y:
          current.y +
          stepY,
      };

      if (
        isEnemyWorldPositionSafe(
          diagonal
        ) &&
        enemyCanTravelDirectly(
          current,
          diagonal
        )
      ) {
        if (
          enemyPathRef.current.length >
            0
        ) {
          clearEnemyPathCache();
        }

        return diagonal;
      }

      const xOnly = {
        x:
          current.x +
          stepX,

        y:
          current.y,
      };

      if (
        isEnemyWorldPositionSafe(
          xOnly
        ) &&
        enemyCanTravelDirectly(
          current,
          xOnly
        )
      ) {
        return xOnly;
      }

      const yOnly = {
        x:
          current.x,

        y:
          current.y +
          stepY,
      };

      if (
        isEnemyWorldPositionSafe(
          yOnly
        ) &&
        enemyCanTravelDirectly(
          current,
          yOnly
        )
      ) {
        return yOnly;
      }

      const pathWaypoint =
        getEnemyPathWaypoint(
          current,
          target
        );

      if (pathWaypoint) {
        const pathDx =
          pathWaypoint.x -
          current.x;

        const pathDy =
          pathWaypoint.y -
          current.y;

        const pathLength =
          Math.hypot(
            pathDx,
            pathDy
          );

        if (
          pathLength >
          0.001
        ) {
          const pathDistance =
            Math.min(
              pathLength,
              speed * delta
            );

          const pathCandidate = {
            x:
              current.x +
              (
                pathDx /
                pathLength
              ) *
                pathDistance,

            y:
              current.y +
              (
                pathDy /
                pathLength
              ) *
                pathDistance,
          };

          if (
            isEnemyWorldPositionSafe(
              pathCandidate
            ) &&
            enemyCanTravelDirectly(
              current,
              pathCandidate
            )
          ) {
            return pathCandidate;
          }

          clearEnemyPathCache();
        }
      }

      if (!allowDetour) {
        return current;
      }

      const perpendicularLength =
        Math.max(
          1,
          Math.hypot(
            stepX,
            stepY
          )
        );

      const detourDistance =
        Math.max(
          2,
          distance *
            0.9
        );

      const perpendicularX =
        (
          -stepY /
          perpendicularLength
        ) *
        detourDistance;

      const perpendicularY =
        (
          stepX /
          perpendicularLength
        ) *
        detourDistance;

      const detourCandidates = [
        {
          side: 1,
          x:
            current.x +
            perpendicularX,
          y:
            current.y +
            perpendicularY,
        },
        {
          side: -1,
          x:
            current.x -
            perpendicularX,
          y:
            current.y -
            perpendicularY,
        },
        {
          side: 1,
          x:
            current.x +
            perpendicularX +
            stepX *
              0.35,
          y:
            current.y +
            perpendicularY +
            stepY *
              0.35,
        },
        {
          side: -1,
          x:
            current.x -
            perpendicularX +
            stepX *
              0.35,
          y:
            current.y -
            perpendicularY +
            stepY *
              0.35,
        },
      ];

      const committedSide =
        enemyDetourCommitTimerRef.current >
          0
          ? enemyDetourSideRef.current
          : 0;

      let bestCandidate = null;
      let bestCandidateSide =
        0;

      let bestScore =
        Infinity;

      for (
        const candidate
        of detourCandidates
      ) {
        const clampedCandidate = {
          x:
            Math.max(
              0,
              Math.min(
                GAME_WIDTH -
                  ENEMY.width,
                candidate.x
              )
            ),

          y:
            Math.max(
              0,
              Math.min(
                GAME_HEIGHT -
                  ENEMY.height,
                candidate.y
              )
            ),
        };

        if (
          !isEnemyWorldPositionSafe(
            clampedCandidate
          ) ||
          !enemyCanTravelDirectly(
            current,
            clampedCandidate
          )
        ) {
          continue;
        }

        const candidateDistance =
          getDistance(
            clampedCandidate,
            target
          );

        const sidePenalty =
          committedSide !== 0 &&
          candidate.side !==
            committedSide
            ? Math.max(
                8,
                distance *
                  1.25
              )
            : 0;

        const candidateScore =
          candidateDistance +
          sidePenalty;

        if (
          candidateScore <
          bestScore
        ) {
          bestScore =
            candidateScore;

          bestCandidate =
            clampedCandidate;

          bestCandidateSide =
            candidate.side;
        }
      }

      if (bestCandidate) {
        if (
          bestCandidateSide !== 0
        ) {
          enemyDetourSideRef.current =
            bestCandidateSide;

          enemyDetourCommitTimerRef.current =
            enemyConfig
              .detourCommitSeconds;
        }

        return bestCandidate;
      }

      return current;
    }

    function loop(now) {
      const delta =
        Math.min(
          (
            now -
            lastTime
          ) / 1000,
          0.05
        );

      lastTime = now;

      const enemyCurrent =
        enemyPositionRef.current;

      const playerCenter =
        getPlayerCenter();

      const enemyCenter = {
        x:
          enemyCurrent.x +
          ENEMY.width / 2,
        y:
          enemyCurrent.y +
          ENEMY.height / 2,
      };

      const distance =
        getDistance(
          enemyCenter,
          playerCenter
        );

      const playerIsHidden =
        hiddenRef.current;

      const playerIsRunning =
        keysRef.current.shift ===
          true &&
        (
          keysRef.current.w ===
            true ||
          keysRef.current.a ===
            true ||
          keysRef.current.s ===
            true ||
          keysRef.current.d ===
            true ||
          keysRef.current
            .arrowup ===
            true ||
          keysRef.current
            .arrowdown ===
            true ||
          keysRef.current
            .arrowleft ===
            true ||
          keysRef.current
            .arrowright ===
            true
        );

      const effectiveDetectDistance =
        enemyConfig
          .detectDistance *
        (
          playerIsRunning
            ? enemyConfig
                .runDetectDistanceMultiplier
            : 1
        );

      const hasLineOfSight =
        enemyHasLineOfSight(
          enemyCenter,
          playerCenter
        );

      const hasVisionCone =
        enemyHasPlayerInVisionCone(
          enemyCenter,
          playerCenter
        );

      const directionalVisionEnabled =
        enemyConfig
          .visionAngleDegrees <
        359.999;

      if (
        hasLineOfSight &&
        hasVisionCone
      ) {
        visionConeGraceTimerRef.current =
          directionalVisionEnabled
            ? enemyConfig
                .visionConeGraceSeconds
            : 0;
      } else if (
        !hasLineOfSight
      ) {
        visionConeGraceTimerRef.current =
          0;
      } else if (
        directionalVisionEnabled &&
        visionConeGraceTimerRef.current >
          0
      ) {
        visionConeGraceTimerRef.current =
          Math.max(
            0,
            visionConeGraceTimerRef.current -
              delta
          );
      } else {
        visionConeGraceTimerRef.current =
          0;
      }

      const hasVisualContact =
        hasLineOfSight &&
        (
          hasVisionCone ||
          (
            directionalVisionEnabled &&
            visionConeGraceTimerRef.current >
              0
          )
        );

      let state =
        enemyStateRef.current;

      const chaseEvent =
        activeChaseEventRef.current;

      const forcedChase =
        Boolean(
          chaseEvent
        );

      if (
        !forcedChase &&
        !playerIsHidden &&
        hasVisualContact &&
        (
          state === "detect" ||
          state === "chase"
        )
      ) {
        lastSeenPlayerPositionRef.current = {
          x:
            positionRef.current.x,

          y:
            positionRef.current.y,
        };
      }

      if (
        forcedChase
      ) {
        visionConeGraceTimerRef.current =
          0;

        chaseLostSightTimerRef.current =
          0;

        enemyChaseStuckTimerRef.current =
          0;

        enemyDetourSideRef.current =
          0;

        enemyDetourCommitTimerRef.current =
          0;

        chaseTimerRef.current -=
          delta;

        chaseCompletionRetryTimerRef.current =
          Math.max(
            0,
            chaseCompletionRetryTimerRef.current -
              delta
          );

        state = "chase";

        if (
          chaseTimerRef.current <=
            0 &&
          chaseCompletionRetryTimerRef.current <=
            0
        ) {
          const completeApplied =
            completeChaseEvent(
              chaseEvent
            );

          if (!completeApplied) {
            chaseTimerRef.current =
              0;

            chaseCompletionRetryAttemptsRef.current +=
              1;

            if (
              chaseCompletionRetryAttemptsRef.current >=
              6
            ) {
              lockChaseCompletionFailure(
                chaseEvent.id,
                3000
              );

              activeChaseEventRef.current =
                null;

              chaseCompletionRetryTimerRef.current =
                0;

              chaseCompletionRetryAttemptsRef.current =
                0;

              setActiveChaseEvent(
                null
              );

              state = "search";

              searchTimerRef.current =
                enemyConfig
                  .searchSeconds;

              showMessage(
                "추격 완료 상태 저장을 여러 번 실패해 추격을 안전하게 종료했다. 잠시 후 다시 시도할 수 있다.",
                "warning"
              );
            } else {
              chaseCompletionRetryTimerRef.current =
                0.75;

              showMessage(
                "추격 완료 상태를 저장하지 못했다. 잠시 후 다시 시도한다.",
                "warning"
              );

              state = "chase";
            }
          } else {
            requestSceneSave();

            activeChaseEventRef.current =
              null;

            chaseCompletionRetryTimerRef.current =
              0;

            chaseCompletionRetryAttemptsRef.current =
              0;

            clearChaseCompletionFailureLock(
              chaseEvent.id
            );

            setActiveChaseEvent(
              null
            );

            state = "search";

            searchTimerRef.current =
              enemyConfig
                .searchSeconds;

            showMessage(
              "추격에서 벗어났다."
            );
          }
        }
      }

      const hiddenDiscoveryHasAccess =
        enemyConfig
          .hiddenDiscoveryRequiresLineOfSight ===
          false ||
        hasLineOfSight;

      if (playerIsHidden) {
        visionConeGraceTimerRef.current =
          0;
      }

      if (
        playerIsHidden &&
        enemyConfig
          .hiddenDiscoveryDistance >
          0 &&
        hiddenDiscoveryHasAccess &&
        distance <=
          enemyConfig
            .hiddenDiscoveryDistance &&
        (
          state === "search" ||
          state === "investigate" ||
          state === "chase"
        )
      ) {
        hiddenDiscoveryTimerRef.current +=
          delta;
      } else {
        hiddenDiscoveryTimerRef.current =
          0;
      }

      if (
        playerIsHidden &&
        hiddenDiscoveryTimerRef.current >=
          enemyConfig
            .hiddenDiscoverySeconds
      ) {
        hiddenDiscoveryTimerRef.current =
          0;

        hiddenRef.current =
          false;

        activeHideInteractionIdRef.current =
          null;

        setHidden(
          false
        );

        keysRef.current = {};
        setMoving(false);
        setRunning(false);
        footstepDistanceRef.current =
          0;

        resetPlayerMovementAnimation();

        setNearbyInteraction(
          null
        );

        if (
          onEnemyHit &&
          enemyConfig
            .hiddenDiscoveryDamage >
            0
        ) {
          onEnemyHit(
            enemyConfig
              .hiddenDiscoveryDamage
          );
        }

        showMessage(
          "숨은 곳을 들켰다.",
          "warning"
        );

        lastSeenPlayerPositionRef.current = {
          x:
            positionRef.current.x,
          y:
            positionRef.current.y,
        };

        state = "chase";

        chaseLostSightTimerRef.current =
          0;
      }

      const detectSeconds =
        enemyConfig
          .detectSeconds ??
        0.45;

      if (
        !forcedChase &&
        !playerIsHidden &&
        hasVisualContact &&
        distance <=
          effectiveDetectDistance
      ) {
        if (
          state === "patrol" ||
          state === "return" ||
          state === "investigate"
        ) {
          state = "detect";

          lastSeenPlayerPositionRef.current = {
            x:
              positionRef.current.x,

            y:
              positionRef.current.y,
          };

          detectTimerRef.current =
            detectSeconds;
        }
      }

      if (
        state === "detect"
      ) {
        if (
          playerIsHidden ||
          !hasVisualContact ||
          distance >
            effectiveDetectDistance
        ) {
          state = "patrol";

          detectTimerRef.current =
            0;
        } else {
          faceEnemyTowardPosition(
            enemyCurrent,
            positionRef.current
          );

          resetEnemyMovementAnimation();

          detectTimerRef.current -=
            delta;

          if (
            detectTimerRef.current <=
            0
          ) {
            state = "chase";

            chaseLostSightTimerRef.current =
              0;

            enemyChaseStuckTimerRef.current =
              0;
          }
        }
      }

      if (
        !forcedChase &&
        state === "chase"
      ) {
        if (
          !playerIsHidden &&
          hasLineOfSight
        ) {
          chaseLostSightTimerRef.current =
            0;

          lastSeenPlayerPositionRef.current = {
            x:
              positionRef.current.x,

            y:
              positionRef.current.y,
          };
        } else {
          chaseLostSightTimerRef.current +=
            delta;
        }

        const lostByDistance =
          distance >
          enemyConfig
            .loseDistance;

        const lostBySight =
          chaseLostSightTimerRef.current >=
          enemyConfig
            .chaseLoseSightSeconds;

        if (
          playerIsHidden ||
          lostByDistance ||
          lostBySight
        ) {
          state = "search";

          chaseLostSightTimerRef.current =
            0;

          enemyChaseStuckTimerRef.current =
            0;

          resetEnemySearchScan();

          searchTimerRef.current =
            enemyConfig
              .searchSeconds;
        }
      }

      if (
        !forcedChase &&
        state === "search"
      ) {
        searchTimerRef.current -=
          delta;

        if (
          !playerIsHidden &&
          hasVisualContact &&
          distance <=
            effectiveDetectDistance
        ) {
          state = "detect";

          resetEnemySearchScan();

          lastSeenPlayerPositionRef.current = {
            x:
              positionRef.current.x,

            y:
              positionRef.current.y,
          };

          detectTimerRef.current =
            Math.min(
              detectSeconds,
              0.3
            );
        } else if (
          searchTimerRef.current <=
          0
        ) {
          state = "return";

          chaseLostSightTimerRef.current =
            0;

          resetEnemySearchScan();

          lastSeenPlayerPositionRef.current =
            null;
        }
      }

      if (
        state === "investigate"
      ) {
        investigateTimerRef.current -=
          delta;

        if (
          investigateTimerRef.current <=
          0
        ) {
          state = "return";

          const hadActiveLure =
            activeLureIdRef.current !==
            null;

          activeLureIdRef.current =
            null;

          heardPlayerPositionRef.current =
            null;

          if (
            hadActiveLure &&
            onEnemyLureConsumed
          ) {
            onEnemyLureConsumed();
          }
        }
      }

      if (
        state !== "patrol"
      ) {
        patrolWaitTimerRef.current =
          0;

        patrolWaitDirectionRef.current =
          null;
      }

      let target = null;
      let speed =
        enemyConfig
          .patrolSpeed;

      if (
        state === "patrol"
      ) {
        const points =
          enemyConfig
            .patrolPoints;

        const currentPatrolPoint =
          points[
            patrolIndexRef.current %
              points.length
          ];

        if (
          patrolWaitTimerRef.current >
          0
        ) {
          patrolWaitTimerRef.current =
            Math.max(
              0,
              patrolWaitTimerRef.current -
                delta
            );

          if (
            patrolWaitDirectionRef.current
          ) {
            setEnemyDirectionSafe(
              patrolWaitDirectionRef.current
            );
          }

          resetEnemyMovementAnimation();

          if (
            patrolWaitTimerRef.current <=
            0
          ) {
            patrolWaitDirectionRef.current =
              null;
          }

          target = null;
        } else {
          target =
            currentPatrolPoint;

          const targetDistance =
            getDistance(
              enemyCenter,
              {
                x:
                  target.x +
                  ENEMY.width / 2,
                y:
                  target.y +
                  ENEMY.height / 2,
              }
            );

          if (
            targetDistance < 10
          ) {
            const pointWaitSeconds =
              Number.isFinite(
                Number(
                  currentPatrolPoint
                    ?.waitSeconds
                )
              )
                ? Math.max(
                    0,
                    Number(
                      currentPatrolPoint
                        .waitSeconds
                    )
                  )
                : enemyConfig
                    .patrolWaitSeconds;

            patrolWaitTimerRef.current =
              pointWaitSeconds;

            patrolWaitDirectionRef.current =
              currentPatrolPoint
                ?.lookDirection ??
              null;

            if (
              patrolWaitDirectionRef.current
            ) {
              setEnemyDirectionSafe(
                patrolWaitDirectionRef.current
              );
            }

            resetEnemyMovementAnimation();

            patrolIndexRef.current =
              (
                patrolIndexRef.current +
                1
              ) %
              points.length;

            target = null;
          }
        }
      }

      if (
        state === "detect"
      ) {
        target = null;
      }

      if (
        state === "chase"
      ) {
        target = {
          x:
            positionRef.current.x,
          y:
            positionRef.current.y,
        };

        speed =
          enemyConfig
            .chaseSpeed;
      }

      if (
        state === "search" &&
        lastSeenPlayerPositionRef
          .current
      ) {
        target = {
          x:
            lastSeenPlayerPositionRef
              .current.x,

          y:
            lastSeenPlayerPositionRef
              .current.y,
        };

        speed =
          enemyConfig
            .patrolSpeed *
          1.18;

        const lastSeenDistance =
          getDistance(
            enemyCenter,
            {
              x:
                target.x +
                ENEMY.width / 2,

              y:
                target.y +
                ENEMY.height / 2,
            }
          );

        if (
          lastSeenDistance <
          28
        ) {
          beginEnemySearchScan(
            lastSeenPlayerPositionRef
              .current
          );

          lastSeenPlayerPositionRef.current =
            null;

          target = null;
        }
      }

      if (
        state === "search" &&
        !lastSeenPlayerPositionRef
          .current &&
        searchScanOriginRef.current
      ) {
        const scanTarget =
          getEnemySearchScanTarget();

        if (!scanTarget) {
          resetEnemySearchScan();
        } else {
          const scanDistance =
            getDistance(
              enemyCenter,
              {
                x:
                  scanTarget.x +
                  ENEMY.width / 2,

                y:
                  scanTarget.y +
                  ENEMY.height / 2,
              }
            );

          if (
            scanDistance <
            24
          ) {
            if (
              searchScanDwellTimerRef.current <=
              0
            ) {
              searchScanDwellTimerRef.current =
                enemyConfig
                  .searchScanDwellSeconds;
            }

            searchScanDwellTimerRef.current =
              Math.max(
                0,
                searchScanDwellTimerRef.current -
                  delta
              );

            faceEnemyTowardPosition(
              enemyCurrent,
              scanTarget
            );

            resetEnemyMovementAnimation();

            target = null;

            if (
              searchScanDwellTimerRef.current <=
              0
            ) {
              searchScanIndexRef.current =
                (
                  searchScanIndexRef.current +
                  1
                ) %
                enemyConfig
                  .searchScanPointCount;

              searchScanDwellTimerRef.current =
                0;
            }
          } else {
            searchScanDwellTimerRef.current =
              0;

            target =
              scanTarget;

            speed =
              enemyConfig
                .patrolSpeed *
              1.08;
          }
        }
      }

      if (
        state === "investigate" &&
        enemyLure &&
        enemyLure.mapId ===
          mapData.id
      ) {
        target = {
          x:
            enemyLure.x -
            ENEMY.width / 2,

          y:
            enemyLure.y -
            ENEMY.height / 2,
        };

        speed =
          enemyConfig
            .patrolSpeed *
          1.15;

        const lureDistance =
          getDistance(
            enemyCenter,
            {
              x:
                enemyLure.x,

              y:
                enemyLure.y,
            }
          );

        if (
          lureDistance < 32
        ) {
          state = "search";

          beginEnemySearchScan({
            x:
              enemyLure.x -
              ENEMY.width / 2,
            y:
              enemyLure.y -
              ENEMY.height / 2,
          });

          searchTimerRef.current =
            enemyConfig
              .searchSeconds;

          activeLureIdRef.current =
            null;

          if (
            onEnemyLureConsumed
          ) {
            onEnemyLureConsumed();
          }
        }
      }

      if (
        state === "investigate" &&
        !enemyLure &&
        heardPlayerPositionRef
          .current
      ) {
        target = {
          x:
            heardPlayerPositionRef
              .current.x,

          y:
            heardPlayerPositionRef
              .current.y,
        };

        speed =
          enemyConfig
            .patrolSpeed *
          1.12;

        const heardTargetDistance =
          getDistance(
            enemyCenter,
            {
              x:
                target.x +
                ENEMY.width / 2,

              y:
                target.y +
                ENEMY.height / 2,
            }
          );

        if (
          heardTargetDistance <
          32
        ) {
          state = "search";

          beginEnemySearchScan(
            heardPlayerPositionRef
              .current
          );

          searchTimerRef.current =
            enemyConfig
              .searchSeconds;

          heardPlayerPositionRef.current =
            null;
        }
      }

      if (
        state === "return"
      ) {
        target =
          enemyConfig
            .patrolPoints[
              patrolIndexRef.current %
                enemyConfig
                  .patrolPoints
                  .length
            ];

        const returnDistance =
          getDistance(
            enemyCenter,
            {
              x:
                target.x +
                ENEMY.width / 2,
              y:
                target.y +
                ENEMY.height / 2,
            }
          );

        if (
          returnDistance < 12
        ) {
          state = "patrol";
        }
      }

      if (
        state !==
        ENEMY_AI_STATES.PATROL
      ) {
        patrolWaitTimerRef.current =
          0;
      }

      if (
        state !==
          ENEMY_AI_STATES.SEARCH &&
        enemyStateRef.current ===
          ENEMY_AI_STATES.SEARCH
      ) {
        resetEnemySearchScan();
      }

      if (
        state !==
        enemyStateRef.current
      ) {
        setEnemyStateSafe(
          state
        );
      }

      enemyDetourCommitTimerRef.current =
        Math.max(
          0,
          enemyDetourCommitTimerRef.current -
            delta
        );

      enemyPathRefreshTimerRef.current =
        Math.max(
          0,
          enemyPathRefreshTimerRef.current -
            delta
        );

      if (
        enemyDetourCommitTimerRef.current <=
        0
      ) {
        enemyDetourSideRef.current =
          0;
      }

      let next =
        enemyCurrent;

      if (target) {
        next =
          moveToward(
            enemyCurrent,
            target,
            speed,
            delta,
            !forcedChase
          );
      }

      const enemyMovedDistance =
        getDistance(
          enemyCurrent,
          next
        );

      const canRecoverFromStuck =
        !forcedChase &&
        target &&
        (
          state ===
            ENEMY_AI_STATES.PATROL ||
          state ===
            ENEMY_AI_STATES.SEARCH ||
          state ===
            ENEMY_AI_STATES.INVESTIGATE ||
          state ===
            ENEMY_AI_STATES.RETURN
        );

      if (
        canRecoverFromStuck &&
        enemyMovedDistance <=
          0.001
      ) {
        enemyStuckTimerRef.current +=
          delta;

        if (
          enemyStuckTimerRef.current >=
          enemyConfig
            .stuckRecoverySeconds
        ) {
          clearEnemyPathCache();

          state =
            recoverEnemyFromStuckTarget(
              state,
              target
            );

          target = null;

          if (
            state !==
            enemyStateRef.current
          ) {
            setEnemyStateSafe(
              state
            );
          }
        }
      } else {
        enemyStuckTimerRef.current =
          0;
      }

      const canRecoverNormalChase =
        !forcedChase &&
        state ===
          ENEMY_AI_STATES.CHASE &&
        target;

      if (
        canRecoverNormalChase &&
        enemyMovedDistance <=
          0.001
      ) {
        enemyChaseStuckTimerRef.current +=
          delta;

        if (
          enemyChaseStuckTimerRef.current >=
          enemyConfig
            .chaseStuckRecoverySeconds
        ) {
          clearEnemyPathCache();

          enemyChaseStuckTimerRef.current =
            0;

          state =
            ENEMY_AI_STATES.SEARCH;

          searchTimerRef.current =
            enemyConfig
              .searchSeconds;

          resetEnemySearchScan();

          if (
            !lastSeenPlayerPositionRef.current &&
            !playerIsHidden &&
            hasLineOfSight
          ) {
            lastSeenPlayerPositionRef.current = {
              x:
                positionRef.current.x,

              y:
                positionRef.current.y,
            };
          }

          target =
            lastSeenPlayerPositionRef.current
              ? {
                  x:
                    lastSeenPlayerPositionRef
                      .current.x,
                  y:
                    lastSeenPlayerPositionRef
                      .current.y,
                }
              : null;

          setEnemyStateSafe(
            state
          );
        }
      } else {
        enemyChaseStuckTimerRef.current =
          0;
      }

      if (
        enemyMovedDistance >
        0.001
      ) {
        updateEnemyDirectionFromMovement(
          enemyCurrent,
          next
        );

        setEnemyMovingSafe(
          true
        );

        enemyAnimationDistanceRef.current +=
          enemyMovedDistance;

        const enemyAnimationStepDistance =
          state ===
            ENEMY_AI_STATES.CHASE
            ? 18
            : 26;

        if (
          enemyAnimationDistanceRef.current >=
          enemyAnimationStepDistance
        ) {
          enemyAnimationDistanceRef.current =
            enemyAnimationDistanceRef.current %
            enemyAnimationStepDistance;

          setEnemyAnimationFrameSafe(
            enemyAnimationFrameRef.current ===
              0
              ? 1
              : 0
          );
        }

        enemyFootstepDistanceRef.current +=
          enemyMovedDistance;

        const enemyStepDistance =
          state ===
            ENEMY_AI_STATES.CHASE
            ? enemyConfig
                .chaseStepDistance
            : enemyConfig
                .walkStepDistance;

        if (
          enemyFootstepDistanceRef.current >=
          enemyStepDistance
        ) {
          enemyFootstepDistanceRef.current =
            enemyFootstepDistanceRef.current %
            enemyStepDistance;

          playEnemyMovementFootstep(
            enemyConfig,
            next,
            state
          );
        }
      } else {
        enemyFootstepDistanceRef.current =
          0;

        resetEnemyMovementAnimation();
      }

      enemyPositionRef.current =
        next;

      setEnemyPosition(next);

      const catchHasAccess =
        enemyConfig
          .catchRequiresLineOfSight ===
          false ||
        hasLineOfSight;

      if (
        state === "chase" &&
        !playerIsHidden &&
        catchHasAccess &&
        distance <=
          enemyConfig
            .catchDistance &&
        !hitCooldownRef.current
      ) {
        hitCooldownRef.current =
          true;

        if (onEnemyHit) {
          onEnemyHit(20);
        }

        showMessage(
          "적에게 붙잡혔다."
        );

        const reset = {
          ...safeStartPosition,
        };

        positionRef.current =
          reset;

        setPosition(reset);

        lastSeenPlayerPositionRef.current =
          null;

        chaseLostSightTimerRef.current =
          0;

        enemyStuckTimerRef.current =
          0;

        enemyChaseStuckTimerRef.current =
          0;

        setEnemyStateSafe(
          "return"
        );

        window.setTimeout(
          () => {
            hitCooldownRef.current =
              false;
          },
          1400
        );
      }

      frameId =
        requestAnimationFrame(
          loop
        );
    }

    frameId =
      requestAnimationFrame(
        loop
      );

    return () => {
      if (frameId) {
        cancelAnimationFrame(
          frameId
        );
      }
    };
  }, [
    enemyConfig,
    paused,
    activeDialogue,
    selectedItem,
    activePuzzle,
    activeCutscene,
    activeJumpScare,
    mapData,
    onEnemyHit,
    onSetFlag,
    onSetFlags,
    enemyLure,
    onEnemyLureConsumed,
  ]);

  useEffect(() => {
    return () => {
      if (
        positionSaveTimerRef.current
      ) {
        clearTimeout(
          positionSaveTimerRef.current
        );
      }

      if (
        messageTimerRef.current
      ) {
        clearTimeout(
          messageTimerRef.current
        );
      }

      onPositionChange(
        mapData.id,
        positionRef.current
      );
    };
  }, [
    mapData.id,
    onPositionChange,
  ]);

  useEffect(() => {
    return () => {
      clearCutsceneTimers();
      clearMemoryEffectTimer();
      clearMirrorEffectTimer();

      if (
        objectiveNoticeTimerRef.current
      ) {
        clearTimeout(
          objectiveNoticeTimerRef.current
        );

        objectiveNoticeTimerRef.current =
          null;
      }

      objectiveNoticeQueueRef
        .current = [];

      objectiveNoticeKeysRef
        .current.clear();

      objectiveNoticeActiveRef
        .current = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (
        jumpScareTimerRef.current
      ) {
        clearTimeout(
          jumpScareTimerRef.current
        );

        jumpScareTimerRef.current =
          null;
      }

      activeJumpScareRef.current =
        null;

      clearAllJumpScareRetryLocks();

      activeChaseEventRef.current =
        null;

      chaseTimerRef.current =
        0;

      chaseCompletionRetryTimerRef.current =
        0;

      chaseCompletionRetryAttemptsRef.current =
        0;

      clearAllChaseCompletionFailureLocks();
      clearAllChaseStartFailureLocks();

      patrolWaitTimerRef.current =
        0;

      patrolWaitDirectionRef.current =
        null;

      searchTimerRef.current =
        0;

      searchScanOriginRef.current =
        null;

      searchScanIndexRef.current =
        0;

      searchScanDwellTimerRef.current =
        0;

      enemyStuckTimerRef.current =
        0;

      enemyChaseStuckTimerRef.current =
        0;

      enemyDetourSideRef.current =
        0;

      enemyDetourCommitTimerRef.current =
        0;

      detectTimerRef.current =
        0;

      visionConeGraceTimerRef.current =
        0;

      investigateTimerRef.current =
        0;

      chaseLostSightTimerRef.current =
        0;

      hiddenDiscoveryTimerRef.current =
        0;

      enemyFootstepDistanceRef.current =
        0;

      enemyAnimationDistanceRef.current =
        0;

      enemyMovingRef.current =
        false;

      enemyAnimationFrameRef.current =
        0;

      activeHideInteractionIdRef.current =
        null;

      hideReentryCooldownsRef.current
        .clear();

      clearAllDoorOpeningStates();
      clearAllDoorInteractionLocks();
      clearAllItemInteractionLocks();
      clearAllItemCompletionRetries();
      clearTransitionInteractionLock();
      clearAllInstallInteractionLocks();
      clearAllCheckpointInteractionLocks();
      clearAllBlockingInteractionLocks();
      clearAllProgressionInteractionLocks();
      clearAllHideInteractionLocks();
      clearAllDialogueCompletionLocks();
      clearAllPuzzleCompletionLocks();
      clearAllCutsceneCompletionLocks();

      doorFeedbackHoldUntilRef.current =
        0;

      activeLureIdRef.current =
        null;

      heardPlayerPositionRef.current =
        null;

      lastSeenPlayerPositionRef.current =
        null;

      clearEnemyPathCache();

      enemyPathCollisionRevisionRef.current =
        0;
    };
  }, []);

  useEffect(() => {
    clearHorrorEventRuntime();

    clearAllJumpScareRetryLocks();

    chaseCompletionRetryTimerRef.current =
      0;

    chaseCompletionRetryAttemptsRef.current =
      0;

    clearAllChaseCompletionFailureLocks();
    clearAllChaseStartFailureLocks();

    if (
      objectiveNoticeTimerRef.current
    ) {
      clearTimeout(
        objectiveNoticeTimerRef.current
      );

      objectiveNoticeTimerRef.current =
        null;
    }

    objectiveNoticeQueueRef
      .current = [];

    objectiveNoticeKeysRef
      .current.clear();

    objectiveNoticeActiveRef
      .current = false;

    setObjectiveNotice(
      null
    );

    previousVisibleObjectiveFlagsRef
      .current =
      new Set();

    objectiveVisibilityInitializedRef
      .current = false;

    hiddenRef.current =
      false;

    activeHideInteractionIdRef.current =
      null;

    hideReentryCooldownsRef.current
      .clear();

    clearAllDoorOpeningStates();
    clearAllDoorInteractionLocks();
    clearAllItemInteractionLocks();
    clearAllItemCompletionRetries();
    clearTransitionInteractionLock();
    clearAllInstallInteractionLocks();
    clearAllCheckpointInteractionLocks();
    clearAllBlockingInteractionLocks();
    clearAllProgressionInteractionLocks();
    clearAllHideInteractionLocks();
    clearAllDialogueCompletionLocks();
    clearAllPuzzleCompletionLocks();
    clearAllCutsceneCompletionLocks();

    doorFeedbackHoldUntilRef.current =
      0;

    setHidden(
      false
    );

    keysRef.current = {};
    setMoving(false);
    setRunning(false);
    footstepDistanceRef.current =
      0;

    hiddenDiscoveryTimerRef.current =
      0;

    clearEnemyPathCache();

    enemyPathCollisionRevisionRef.current =
      0;
  }, [
    mapData.id,
  ]);

  const activeObjectives =
    getActiveObjectives();

  const completedObjectives =
    activeObjectives.filter(
      (objective) =>
        gameFlags[
          objective.flag
        ] === true
    ).length;

  const requiredActiveObjectives =
    getRequiredActiveObjectives();

  const completedRequiredObjectives =
    requiredActiveObjectives.filter(
      (objective) =>
        gameFlags[
          objective.flag
        ] === true
    ).length;

  const requiredObjectivesComplete =
    requiredActiveObjectives.length ===
      0 ||
    completedRequiredObjectives >=
      requiredActiveObjectives.length;

  const activeOptionalObjectives =
    activeObjectives.filter(
      (objective) =>
        objective
          .requiredForProgress ===
          false
    );

  const completedActiveOptionalObjectives =
    activeOptionalObjectives.filter(
      (objective) =>
        gameFlags[
          objective.flag
        ] === true
    ).length;

  const activeOptionalObjectivesComplete =
    activeOptionalObjectives.length >
      0 &&
    completedActiveOptionalObjectives >=
      activeOptionalObjectives.length;

  const visibleObjectives =
    activeObjectives.filter(
      (objective) =>
        objectiveVisible(
          objective
        ) &&
        !(
          objective
            .hideWhenComplete ===
            true &&
          gameFlags[
            objective.flag
          ] === true
        )
    );

  const allObjectivesComplete =
    activeObjectives.length > 0 &&
    completedObjectives >=
      activeObjectives.length;

  const allDeclaredObjectivesComplete =
    mapObjectives.length > 0 &&
    mapObjectives.every(
      (objective) =>
        gameFlags[
          objective.flag
        ] === true
    );

  const declaredRequiredObjectives =
    mapObjectives.filter(
      (objective) =>
        objective
          .requiredForProgress !==
          false
    );

  const allDeclaredRequiredObjectivesComplete =
    declaredRequiredObjectives.length >
      0 &&
    declaredRequiredObjectives.every(
      (objective) =>
        gameFlags[
          objective.flag
        ] === true
    );

  useEffect(() => {
    const currentlyVisibleFlags =
      new Set(
        mapObjectives
          .filter(
            (objective) =>
              objectiveVisible(
                objective
              )
          )
          .map(
            (objective) =>
              objective.flag
          )
      );

    if (
      !objectiveVisibilityInitializedRef
        .current
    ) {
      previousVisibleObjectiveFlagsRef
        .current =
        currentlyVisibleFlags;

      objectiveVisibilityInitializedRef
        .current = true;

      return;
    }

    const previousFlags =
      previousVisibleObjectiveFlagsRef
        .current;

    const newlyVisibleObjectives =
      mapObjectives.filter(
        (objective) =>
          currentlyVisibleFlags.has(
            objective.flag
          ) &&
          !previousFlags.has(
            objective.flag
          ) &&
          gameFlags[
            objective.flag
          ] !== true
      );

    previousVisibleObjectiveFlagsRef
      .current =
      currentlyVisibleFlags;

    if (
      newlyVisibleObjectives.length >
      0
    ) {
      showObjectiveReveals(
        newlyVisibleObjectives
      );
    }
  }, [
    mapObjectives,
    gameFlags,
    inventory,
    doorStates,
    collectibles,
  ]);

  useEffect(() => {
    const context = {
      inventory,
      gameFlags,
      doorStates,
      collectibles,
    };

    const autoCompletedObjectives =
      mapObjectives.filter(
        (objective) => {
          if (
            gameFlags[
              objective.flag
            ] === true
          ) {
            return false;
          }

          const conditions =
            Array.isArray(
              objective.autoCompleteWhen
            )
              ? objective.autoCompleteWhen
              : [];

          return (
            conditions.length > 0 &&
            evaluateRequirements(
              conditions,
              context
            )
          );
        }
      );

    if (
      autoCompletedObjectives.length ===
      0
    ) {
      return;
    }

    const applied =
      onSetFlags(
        autoCompletedObjectives.map(
          (objective) => ({
            id:
              objective.flag,
            value: true,
          })
        )
      );

    if (applied === false) {
      showMessage(
        "자동 목표 완료 상태를 저장하지 못했다.",
        "warning"
      );

      return;
    }

    for (
      const objective
      of autoCompletedObjectives
    ) {
      if (
        objectiveVisible(
          objective
        )
      ) {
        showObjectiveCompletion(
          objective.flag
        );
      }
    }

    requestSceneSave();
  }, [
    mapObjectives,
    inventory,
    gameFlags,
    doorStates,
    collectibles,
  ]);

  useEffect(() => {
    if (
      !allDeclaredObjectivesComplete ||
      !objectivesCompleteFlag ||
      gameFlags[
        objectivesCompleteFlag
      ] === true
    ) {
      return;
    }

    const applied =
      onSetFlag(
        objectivesCompleteFlag,
        true
      );

    if (applied === false) {
      showMessage(
        "전체 목표 완료 상태를 저장하지 못했다.",
        "warning"
      );

      return;
    }

    requestSceneSave();
  }, [
    allDeclaredObjectivesComplete,
    objectivesCompleteFlag,
    gameFlags,
  ]);

  useEffect(() => {
    if (
      !activeOptionalObjectivesComplete ||
      !activeOptionalObjectivesCompleteFlag ||
      gameFlags[
        activeOptionalObjectivesCompleteFlag
      ] === true
    ) {
      return;
    }

    const applied =
      onSetFlag(
        activeOptionalObjectivesCompleteFlag,
        true
      );

    if (applied === false) {
      showMessage(
        "선택 목표 묶음 완료 상태를 저장하지 못했다.",
        "warning"
      );

      return;
    }

    requestSceneSave();
  }, [
    activeOptionalObjectivesComplete,
    activeOptionalObjectivesCompleteFlag,
    gameFlags,
  ]);

  useEffect(() => {
    if (
      !allDeclaredRequiredObjectivesComplete ||
      !requiredObjectivesCompleteFlag ||
      gameFlags[
        requiredObjectivesCompleteFlag
      ] === true
    ) {
      return;
    }

    const applied =
      onSetFlag(
        requiredObjectivesCompleteFlag,
        true
      );

    if (applied === false) {
      showMessage(
        "필수 목표 전체 완료 상태를 저장하지 못했다.",
        "warning"
      );

      return;
    }

    requestSceneSave();
  }, [
    allDeclaredRequiredObjectivesComplete,
    requiredObjectivesCompleteFlag,
    gameFlags,
  ]);

  useEffect(() => {
    if (
      !allObjectivesComplete ||
      !activeObjectivesCompleteFlag ||
      gameFlags[
        activeObjectivesCompleteFlag
      ] === true
    ) {
      return;
    }

    const applied =
      onSetFlag(
        activeObjectivesCompleteFlag,
        true
      );

    if (applied === false) {
      showMessage(
        "현재 목표 묶음 완료 상태를 저장하지 못했다.",
        "warning"
      );

      return;
    }

    requestSceneSave();
  }, [
    allObjectivesComplete,
    activeObjectivesCompleteFlag,
    gameFlags,
  ]);

  return (
    <div className="game-root">
      <div className="game-frame">
        <div
          className="chapter-map"
          style={{
            transform:
              `translate(${cameraState.x + cameraState.shakeX}px, ${cameraState.y + cameraState.shakeY}px) scale(${cameraState.zoom})`,

            transformOrigin:
              "0 0",

            transition:
              cameraState.transitionMs >
              0
                ? `transform ${cameraState.transitionMs}ms ease`
                : "none",
          }}
        >
          <div className="chapter-map-header">
            <div className="chapter-map-number">
              {mapData?.chapter || ""}
            </div>

            <div className="chapter-map-location">
              {mapData?.locationName || ""}
            </div>
          </div>

          {mapCollisions.map(
            (collision) => {
              if (
                [
                  "top",
                  "bottom",
                  "left",
                  "right",
                ].includes(
                  collision.id
                )
              ) {
                return null;
              }

              return (
                <div
                  key={
                    collision.id
                  }
                  className="chapter-debug-object"
                  style={{
                    left: collision.x,
                    top: collision.y,
                    width: collision.width,
                    height: collision.height,
                  }}
                />
              );
            }
          )}

          {mapInteractions.map(
            (interaction) => {
              if (
                !interactionVisible(
                  interaction
                )
              ) {
                return null;
              }

              const isHide =
                interaction.type ===
                "hide";

              const isPuzzle =
                interaction.type ===
                "puzzle";

              const isDoor =
                interaction.type ===
                "door";

              const isInstall =
                interaction.type ===
                "install";

              const isTransition =
                interaction.type ===
                "transition";

              const isCheckpoint =
                interaction.type ===
                "checkpoint";

              const isChapterEnd =
                interaction.type ===
                "chapterEnd";

              const isItem =
                interaction.type ===
                "item";

              const isCutscene =
                interaction.type ===
                "cutscene";

              const isEnding =
                interaction.type ===
                "ending";

              const cutsceneCompleted =
                isCutscene &&
                interaction
                  .cutscene
                  ?.completeFlag &&
                gameFlags[
                  interaction
                    .cutscene
                    .completeFlag
                ] === true;

              const itemCollected =
                isItem &&
                collectedItems[
                  interaction.id
                ] === true;

              const installed =
                isInstall &&
                gameFlags[
                  interaction
                    .installedFlag
                ] === true;

              const doorOpened =
                isDoor &&
                doorStates[
                  interaction.id
                ]?.opened === true;

              if (
                doorOpened ||
                installed ||
                itemCollected ||
                cutsceneCompleted
              ) {
                return null;
              }

              return (
                <div
                  key={
                    interaction.id
                  }
                  className={
                    isHide
                      ? "chapter-hide-spot"
                      : isPuzzle
                      ? "chapter-puzzle-object"
                      : isDoor
                      ? "chapter-interaction"
                      : isInstall
                      ? "chapter-interaction"
                      : isTransition
                      ? "chapter-interaction"
                      : isCheckpoint
                      ? "chapter-interaction"
                      : isChapterEnd
                      ? "chapter-interaction"
                      : isItem
                      ? "chapter-interaction"
                      : isCutscene
                      ? "chapter-interaction"
                      : isEnding
                      ? "chapter-interaction"
                      : gameFlags[
                          interaction.flag
                        ]
                      ? "chapter-interaction chapter-interaction-seen"
                      : "chapter-interaction"
                  }
                  style={{
                    left: interaction.x,
                    top: interaction.y,
                    width: interaction.width,
                    height: interaction.height,
                  }}
                >
                  {isHide
                    ? "HIDE"
                    : isPuzzle
                    ? "PUZZLE"
                    : isDoor
                    ? "DOOR"
                    : isInstall
                    ? "INSTALL"
                    : isTransition
                    ? "MAP"
                    : isCheckpoint
                    ? "SAVE"
                    : isChapterEnd
                    ? "END"
                    : isItem
                    ? "ITEM"
                    : isCutscene
                    ? "CUT"
                    : isEnding
                    ? "ENDING"
                    : "?"}
                </div>
              );
            }
          )}

          {normalizedJumpScareEvents
            .filter(
              (event) =>
                event?.triggerArea &&
                gameFlags[
                  event.seenFlag
                ] !== true
            )
            .map(
              (event) => (
                <div
                  key={
                    event.id
                  }
                  aria-label="개발용 점프스케어 트리거"
                  style={{
                    position:
                      "absolute",
                    left:
                      event
                        .triggerArea
                        .x,
                    top:
                      event
                        .triggerArea
                        .y,
                    width:
                      event
                        .triggerArea
                        .width,
                    height:
                      event
                        .triggerArea
                        .height,
                    zIndex: 19,
                    border:
                      "1px dashed rgba(225,225,225,0.28)",
                    background:
                      "rgba(255,255,255,0.018)",
                    pointerEvents:
                      "none",
                  }}
                />
              )
            )}

          {normalizedChaseEvents
            .filter(
              (event) =>
                event?.triggerArea &&
                gameFlags[
                  event.completeFlag
                ] !== true
            )
            .map(
              (event) => (
                <div
                  key={
                    event.id
                  }
                  aria-label="개발용 추격 트리거"
                  style={{
                    position:
                      "absolute",
                    left:
                      event
                        .triggerArea
                        .x,
                    top:
                      event
                        .triggerArea
                        .y,
                    width:
                      event
                        .triggerArea
                        .width,
                    height:
                      event
                        .triggerArea
                        .height,
                    zIndex: 18,
                    border:
                      "1px dashed rgba(180,55,55,0.35)",
                    background:
                      "rgba(120,0,0,0.035)",
                    pointerEvents:
                      "none",
                  }}
                />
              )
            )}

          {activeChaseEvent && (
            <div
              aria-hidden="true"
              style={{
                position:
                  "absolute",
                inset: 0,
                zIndex: 740,
                pointerEvents:
                  "none",
                border:
                  "5px solid rgba(125,15,15,0.2)",
                boxShadow:
                  "inset 0 0 110px rgba(90,0,0,0.28)",
              }}
            />
          )}

          {enemyLure &&
            enemyLure.mapId ===
              mapData.id && (
              <div
                aria-label="개발용 적 유인 지점"
                style={{
                  position: "absolute",
                  left:
                    enemyLure.x - 9,
                  top:
                    enemyLure.y - 9,
                  width: 18,
                  height: 18,
                  zIndex: 46,
                  border:
                    "1px solid rgba(210,180,95,0.7)",
                  borderRadius:
                    "50%",
                  background:
                    "rgba(210,180,95,0.18)",
                  boxShadow:
                    "0 0 18px rgba(210,180,95,0.28)",
                  pointerEvents:
                    "none",
                }}
              />
            )}

          <MemoryEffectOverlay
            effect={
              memoryEffect
            }

            reduceFlashing={
              reduceFlashing
            }
          />

          <MirrorWorldEffectOverlay
            effect={
              mirrorEffect
            }

            reduceFlashing={
              reduceFlashing
            }
          />

          {cameraState.blackout >
            0 && (
            <div
              aria-hidden="true"
              style={{
                position:
                  "absolute",

                inset: 0,

                zIndex: 9000,

                pointerEvents:
                  "none",

                background:
                  "#000",

                opacity:
                  cameraState.blackout,

                transition:
                  `opacity ${cameraState.transitionMs}ms ease`,
              }}
            />
          )}

          {activeJumpScare && (
            <div
              role="presentation"
              style={{
                position:
                  "absolute",
                inset: 0,
                zIndex: 9000,
                display:
                  "flex",
                alignItems:
                  "center",
                justifyContent:
                  "center",
                pointerEvents:
                  "none",
                overflow:
                  "hidden",
                background:
                  "rgba(0,0,0,0.94)",
                animation:
                  reduceFlashing
                    ? "none"
                    : "jumpScareFlashV13 90ms steps(2,end) infinite",
              }}
            >
              <div
                style={{
                  width: 330,
                  height: 430,
                  display:
                    "flex",
                  alignItems:
                    "center",
                  justifyContent:
                    "center",
                  fontSize: 58,
                  fontWeight: 900,
                  letterSpacing:
                    "0.12em",
                  color:
                    "rgba(235,235,235,0.94)",
                  background:
                    "radial-gradient(circle at 50% 42%, rgba(230,230,230,0.13) 0 5%, rgba(45,45,45,0.85) 26%, rgba(0,0,0,0.98) 66%)",
                  borderRadius:
                    "48% 48% 42% 42%",
                  transform:
                    "scale(1.22)",
                  filter:
                    "contrast(1.35) blur(0.35px)",
                  boxShadow:
                    "0 0 80px rgba(255,255,255,0.08)",
                }}
              >
                {
                  activeJumpScare
                    .label ||
                  "!"
                }
              </div>

              {!reduceFlashing && (
              <style>
                {`
                  @keyframes jumpScareFlashV13 {
                    0% {
                      filter: brightness(0.78) contrast(1.25);
                      transform: translate(0, 0);
                    }

                    50% {
                      filter: brightness(1.45) contrast(1.65);
                      transform: translate(-4px, 2px);
                    }

                    100% {
                      filter: brightness(0.92) contrast(1.4);
                      transform: translate(3px, -2px);
                    }
                  }
                `}
              </style>
              )}
            </div>
          )}

                    {Object.values(
            actorStates
          ).map(
            (actor) => {
              if (
                actor.visible ===
                false
              ) {
                return null;
              }

              const character =
                getCharacterDefinition(
                  actor.characterId
                );

              if (!character) {
                return null;
              }

              return (
                <div
                  key={
                    actor.id
                  }
                  className={
                    `chapter-actor actor-${actor.direction}`
                  }
                  style={{
                    position:
                      "absolute",

                    left:
                      actor.x,

                    top:
                      actor.y,

                    width:
                      actor.width,

                    height:
                      actor.height,

                    zIndex:
                      34,

                    display:
                      "flex",

                    alignItems:
                      "center",

                    justifyContent:
                      "center",

                    pointerEvents:
                      "none",
                  }}
                >
                  <div
                    className="chapter-actor-body"
                    style={{
                      minWidth:
                        44,

                      minHeight:
                        58,

                      padding:
                        "8px 10px",

                      display:
                        "flex",

                      alignItems:
                        "center",

                      justifyContent:
                        "center",

                      background:
                        "rgba(20,20,20,0.82)",

                      border:
                        "1px solid rgba(255,255,255,0.18)",

                      borderRadius:
                        8,

                      fontSize:
                        13,

                      whiteSpace:
                        "nowrap",
                    }}
                  >
                    {
                      character.name
                    }
                  </div>
                </div>
              );
            }
          )}

{enemyConfig && (
            <div
              className={
                `chapter-enemy chapter-enemy-${
                  enemyState ===
                  "detect"
                    ? "chase"
                    : enemyState
                } enemy-facing-${enemyDirection}${
                  enemyMoving
                    ? " enemy-moving"
                    : " enemy-idle"
                } enemy-frame-${enemyAnimationFrame}`
              }
              data-direction={
                enemyDirection
              }
              data-moving={
                enemyMoving
                  ? "true"
                  : "false"
              }
              data-animation-frame={
                enemyAnimationFrame
              }
              style={{
                left:
                  enemyPosition.x,
                top:
                  enemyPosition.y,
              }}
            >
              <div className="chapter-enemy-body">
                적
              </div>
            </div>
          )}

          <div
            className={
              `player player-${direction}` +
              (
                moving
                  ? " player-moving"
                  : " player-idle"
              ) +
              (
                running
                  ? " player-running"
                  : ""
              ) +
              (
                hidden
                  ? " player-hidden"
                  : ""
              ) +
              ` player-frame-${playerAnimationFrame}`
            }
            data-direction={
              direction
            }
            data-moving={
              moving
                ? "true"
                : "false"
            }
            data-running={
              running
                ? "true"
                : "false"
            }
            data-animation-frame={
              playerAnimationFrame
            }
            style={{
              left: position.x,
              top: position.y,
            }}
          >
            <div className="player-body">
              수진
            </div>
          </div>

          {hidden && (
            <div className="hidden-status">
              숨는 중 · E로 나오기
            </div>
          )}

          {enemyConfig && (
            <div
              className={
                `enemy-state enemy-state-${enemyState}`
              }
            >
              AI: {
                activeDialogue ||
                selectedItem ||
                activePuzzle ||
                activeCutscene ||
                activeJumpScare
                  ? "paused"
                  : activeChaseEvent
                  ? "event chase"
                  : enemyState ===
                    "detect"
                  ? "detect !"
                  : enemyState ===
                    "investigate"
                  ? "investigate"
                  : enemyState
              }
            </div>
          )}

          {activeCutscene && (
            <div
              style={{
                position:
                  "absolute",
                top: 18,
                left: "50%",
                transform:
                  "translateX(-50%)",
                zIndex: 780,
                padding:
                  "6px 12px",
                background:
                  "rgba(0,0,0,0.7)",
                border:
                  "1px solid rgba(255,255,255,0.2)",
                fontSize: 12,
                letterSpacing:
                  "0.12em",
                pointerEvents:
                  "none",
              }}
            >
              CUTSCENE
            </div>
          )}

          <DirectionalFlashlight
            active={
              flashlightOn
            }

            battery={
              battery
            }

            position={
              position
            }

            direction={
              direction
            }

            reduceFlashing={
              reduceFlashing
            }
          />

          {objectiveNotice && (
            <div
              aria-live="polite"
              style={{
                position:
                  "absolute",
                top: 72,
                left: "50%",
                transform:
                  "translateX(-50%)",
                zIndex: 790,
                minWidth: 260,
                maxWidth: 560,
                padding:
                  "10px 18px",
                background:
                  "rgba(0,0,0,0.82)",
                border:
                  "1px solid rgba(255,255,255,0.28)",
                textAlign:
                  "center",
                letterSpacing:
                  "0.04em",
                pointerEvents:
                  "none",
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  opacity: 0.72,
                  marginBottom: 4,
                }}
              >
                {objectiveNotice.kind ===
                "new"
                  ? "새 목표"
                  : "목표 완료"}
              </div>

              {objectiveNotice.kind ===
              "new" ? (
                <div>
                  {(
                    Array.isArray(
                      objectiveNotice.labels
                    )
                      ? objectiveNotice.labels
                      : []
                  ).map(
                    (label) => (
                      <div
                        key={
                          label
                        }
                        style={{
                          marginTop: 2,
                        }}
                      >
                        {label}
                      </div>
                    )
                  )}
                </div>
              ) : (
                <div>
                  {objectiveNotice.label}
                </div>
              )}
            </div>
          )}

          {activeObjectives.length >
            0 && (
            <div className="chapter-objectives">
              <div className="chapter-objectives-title">
                {allObjectivesComplete
                  ? "조사 완료"
                  : "조사 진행"}
              </div>

              {visibleObjectives.map(
                (objective) => {
                  const completed =
                    gameFlags[
                      objective.flag
                    ] === true;

                  return (
                    <div
                      key={
                        objective.flag
                      }
                      className={
                        completed
                          ? "chapter-objective completed"
                          : "chapter-objective"
                      }
                    >
                      {completed
                        ? "✓"
                        : "○"}{" "}
                      {objective.label}
                      {objective
                        .requiredForProgress ===
                        false
                        ? " · 선택"
                        : ""}
                    </div>
                  );
                }
              )}

              <div className="chapter-objective-count">
                {completedObjectives}
                {" / "}
                {activeObjectives.length}

                {requiredActiveObjectives
                  .length !==
                  activeObjectives.length && (
                  <>
                    {" · 필수 "}
                    {completedRequiredObjectives}
                    {" / "}
                    {requiredActiveObjectives.length}

                    {" · 선택 "}
                    {completedActiveOptionalObjectives}
                    {" / "}
                    {activeOptionalObjectives.length}
                  </>
                )}
              </div>
            </div>
          )}


          {nearbyInteraction &&
            !activeDialogue &&
            !selectedItem &&
            !activeCutscene &&
            !paused && (
              <InteractionPrompt
                interaction={
                  nearbyInteraction
                }

                hidden={
                  hidden
                }

                opened={
                  nearbyInteraction
                    .type ===
                    "door" &&
                  doorStates[
                    nearbyInteraction.id
                  ]?.opened === true
                }
              />
            )}

          {message &&
            !activeDialogue &&
            !selectedItem && (
              <InteractionFeedback
                message={message}
                kind={messageKind}
              />
            )}

          <div className="controls">
            WASD / 방향키 이동 · E 조사/숨기 · I 인벤토리 · F 손전등 · ESC 메뉴
          </div>

          {activePuzzle &&
            !paused && (
              <PuzzleModal
                puzzle={
                  activePuzzle
                }

                onSolved={() => {
                  const puzzleId =
                    activePuzzle.id;

                  if (
                    !isValidMapIdentifier(
                      puzzleId
                    )
                  ) {
                    showMessage(
                      "퍼즐 ID 데이터가 올바르지 않다.",
                      "warning"
                    );

                    return false;
                  }

                  if (
                    puzzleCompletionLocksRef.current
                      .has(
                        puzzleId
                      )
                  ) {
                    return false;
                  }

                  const puzzleLocked =
                    lockPuzzleCompletion(
                      puzzleId
                    );

                  if (!puzzleLocked) {
                    return false;
                  }

                  const interactionCompleteFlag =
                    activePuzzle
                      .interactionCompleteFlag;

                  const solved =
                    onSolvePuzzle(
                      puzzleId,
                      interactionCompleteFlag
                    );

                  if (!solved) {
                    clearPuzzleCompletionLock(
                      puzzleId
                    );

                    showMessage(
                      "퍼즐 완료 상태를 저장하지 못했다.",
                      "warning"
                    );

                    return false;
                  }

                  if (
                    isValidMapIdentifier(
                      interactionCompleteFlag
                    )
                  ) {
                    showObjectiveCompletion(
                      interactionCompleteFlag
                    );
                  }

                  requestSceneSave();

                  setActivePuzzle(
                    null
                  );

                  keysRef.current = {};
                  setMoving(false);
                  setRunning(false);

                  footstepDistanceRef.current =
                    0;

                  resetPlayerMovementAnimation();

                  setNearbyInteraction(
                    null
                  );

                  window.setTimeout(
                    () => {
                      clearPuzzleCompletionLock(
                        puzzleId
                      );
                    },
                    0
                  );

                  showMessage(
                    "퍼즐 해결"
                  );

                  return true;
                }}

                onClose={() => {
                  clearPuzzleCompletionLock(
                    activePuzzle.id
                  );

                  setActivePuzzle(
                    null
                  );
                }}

                onPlaySfx={
                  onPlaySfx
                }

                onShake={(
                  intensity,
                  durationMs
                ) =>
                  startCameraShake(
                    intensity,
                    durationMs
                  )
                }
              />
            )}

          {activeDialogue &&
            !paused && (
              <DialogueBox
                dialogueId={
                  activeDialogue.id
                }

                speaker={
                  activeDialogue.speaker
                }

                lines={
                  activeDialogue.lines
                }

                choices={
                  activeDialogue.choices ||
                  []
                }

                typingSpeedMs={
                  activeDialogue.typingSpeedMs ??
                  dialogueTypingSpeedMs
                }

                autoAdvanceMs={
                  activeDialogue.autoAdvanceMs ??
                  0
                }

                autoMode={
                  dialogueAutoAdvance
                }

                onComplete={
                  closeDialogue
                }

                onChoice={
                  chooseDialogueOption
                }
              />
            )}

          {selectedItem &&
            !paused && (
              <ItemDetail
                item={
                  selectedItem
                }
                onClose={() =>
                  setSelectedItem(
                    null
                  )
                }
              />
            )}
        </div>
      </div>
    </div>
  );
}


/* ======================================================
   전체 화면 인벤토리
====================================================== */

function getInventoryCategories(
  inventory = []
) {
  const seenTypes =
    new Set(
      inventory
        .map(
          (item) =>
            item?.type
        )
        .filter(
          (type) =>
            typeof type ===
              "string" &&
            ITEM_TYPE_DEFINITIONS[
              type
            ]
        )
    );

  return [
    {
      id: "all",
      label: "전체",
    },

    ...Object.values(
      ITEM_TYPE_DEFINITIONS
    ).filter(
      (definition) =>
        seenTypes.has(
          definition.id
        )
    ),
  ];
}

function InventoryOverlay({
  inventory,
  collectibles = {},

  combineFirstItem,

  onClose,
  onUseItem,
  onStartCombine,
  onCombineWith,
  onCancelCombine,
}) {
  const safeInventory =
    useMemo(
      () =>
        Array.isArray(
          inventory
        )
          ? inventory
              .map((entry) => {
                const itemId =
                  getInventoryEntryId(
                    entry
                  );

                if (!itemId) {
                  return null;
                }

                return getItemDefinition(
                  itemId,
                  {
                    includeDevelopment:
                      ENABLE_DEV_ITEMS,
                  }
                );
              })
              .filter(Boolean)
          : [],
      [inventory]
    );

  const [
    category,
    setCategory,
  ] = useState("all");

  const categoryButtonRefs =
    useRef({});

  const itemButtonRefs =
    useRef({});

  const actionButtonRefs =
    useRef({});

  const availableCategories =
    useMemo(
      () =>
        getInventoryCategories(
          safeInventory
        ),
      [safeInventory]
    );

  const [
    selectedId,
    setSelectedId,
  ] = useState(
    () =>
      getInventoryEntryId(
        safeInventory[0]
      )
  );

  const [
    archiveOpen,
    setArchiveOpen,
  ] = useState(false);

  const combineFirstItemId =
    getInventoryEntryId(
      combineFirstItem
    );

  const safeCombineFirstItem =
    combineFirstItemId
      ? getItemDefinition(
          combineFirstItemId,
          {
            includeDevelopment:
              ENABLE_DEV_ITEMS,
          }
        )
      : null;

  const filteredItems =
    category === "all"
      ? safeInventory
      : safeInventory.filter(
          (item) =>
            item.type === category
        );

  const selectedItem =
    safeInventory.find(
      (item) =>
        item.id === selectedId
    ) || null;

  useEffect(() => {
    if (
      selectedId &&
      safeInventory.some(
        (item) =>
          item.id === selectedId
      )
    ) {
      return;
    }

    setSelectedId(
      getInventoryEntryId(
        safeInventory[0]
      )
    );
  }, [
    safeInventory,
    selectedId,
  ]);

  useEffect(() => {
    if (
      availableCategories.some(
        (entry) =>
          entry.id ===
            category
      )
    ) {
      return;
    }

    setCategory("all");
  }, [
    availableCategories,
    category,
  ]);

  useEffect(() => {
    if (
      filteredItems.length ===
        0
    ) {
      setSelectedId(null);

      return;
    }

    if (
      filteredItems.some(
        (item) =>
          item.id ===
            selectedId
      )
    ) {
      return;
    }

    setSelectedId(
      filteredItems[0].id
    );
  }, [
    filteredItems,
    selectedId,
  ]);

  const availableActions =
    useMemo(() => {
      const actions = [];

      if (
        selectedItem?.usable
      ) {
        actions.push("use");
      }

      if (
        !safeCombineFirstItem &&
        selectedItem &&
        itemHasCombinationRecipe(
          selectedItem.id
        )
      ) {
        actions.push("combineStart");
      }

      if (
        safeCombineFirstItem &&
        selectedItem &&
        safeCombineFirstItem.id !==
          selectedItem.id &&
        getItemCombinationRecipe(
          safeCombineFirstItem.id,
          selectedItem.id
        )
      ) {
        actions.push("combineWith");
      }

      if (
        safeCombineFirstItem
      ) {
        actions.push("combineCancel");
      }

      return actions;
    }, [
      safeCombineFirstItem,
      selectedItem,
    ]);

  function focusSelectedItem() {
    if (!selectedId) {
      return false;
    }

    const button =
      itemButtonRefs.current[
        selectedId
      ];

    if (!button) {
      return false;
    }

    button.focus();

    return true;
  }

  function focusFirstAction() {
    const actionId =
      availableActions[0];

    if (!actionId) {
      return false;
    }

    const button =
      actionButtonRefs.current[
        actionId
      ];

    if (!button) {
      return false;
    }

    button.focus();

    return true;
  }

  useEffect(() => {
    const focusTimer =
      window.setTimeout(
        () => {
          const selectedButton =
            selectedId
              ? itemButtonRefs
                  .current[
                    selectedId
                  ]
              : null;

          if (selectedButton) {
            selectedButton.focus();

            return;
          }

          categoryButtonRefs
            .current[
              category
            ]?.focus();
        },
        0
      );

    function keyDown(event) {
      if (event.repeat) {
        return;
      }

      const key =
        event.key;

      const moveLeft =
        key ===
          "ArrowLeft" ||
        key === "a" ||
        key === "A";

      const moveRight =
        key ===
          "ArrowRight" ||
        key === "d" ||
        key === "D";

      const moveUp =
        key ===
          "ArrowUp" ||
        key === "w" ||
        key === "W";

      const moveDown =
        key ===
          "ArrowDown" ||
        key === "s" ||
        key === "S";

      const activeElement =
        document.activeElement;

      const activeActionIndex =
        availableActions.findIndex(
          (actionId) =>
            actionButtonRefs.current[
              actionId
            ] === activeElement
        );

      if (
        activeActionIndex >= 0
      ) {
        if (
          moveLeft ||
          moveRight
        ) {
          event.preventDefault();

          const nextIndex =
            moveRight
              ? (
                  activeActionIndex + 1
                ) %
                availableActions.length
              : (
                  activeActionIndex -
                  1 +
                  availableActions.length
                ) %
                availableActions.length;

          actionButtonRefs.current[
            availableActions[
              nextIndex
            ]
          ]?.focus();

          return;
        }

        if (moveUp) {
          event.preventDefault();

          focusSelectedItem();

          return;
        }

        return;
      }

      if (
        moveLeft ||
        moveRight
      ) {
        if (
          activeElement &&
          Object.values(
            itemButtonRefs.current
          ).includes(
            activeElement
          ) &&
          moveRight &&
          availableActions.length >
            0
        ) {
          event.preventDefault();

          focusFirstAction();

          return;
        }

        event.preventDefault();

        if (
          availableCategories.length ===
            0
        ) {
          return;
        }

        const currentIndex =
          Math.max(
            0,
            availableCategories
              .findIndex(
                (entry) =>
                  entry.id ===
                    category
              )
          );

        const nextIndex =
          moveRight
            ? (
                currentIndex + 1
              ) %
              availableCategories.length
            : (
                currentIndex -
                1 +
                availableCategories.length
              ) %
              availableCategories.length;

        const nextCategory =
          availableCategories[
            nextIndex
          ];

        setCategory(
          nextCategory.id
        );

        return;
      }

      if (
        moveUp ||
        moveDown
      ) {
        event.preventDefault();

        if (
          filteredItems.length ===
            0
        ) {
          return;
        }

        const currentIndex =
          Math.max(
            0,
            filteredItems.findIndex(
              (item) =>
                item.id ===
                  selectedId
            )
          );

        const nextIndex =
          moveDown
            ? (
                currentIndex + 1
              ) %
              filteredItems.length
            : (
                currentIndex -
                1 +
                filteredItems.length
              ) %
              filteredItems.length;

        const nextItem =
          filteredItems[
            nextIndex
          ];

        setSelectedId(
          nextItem.id
        );

        window.setTimeout(
          () => {
            itemButtonRefs.current[
              nextItem.id
            ]?.focus();
          },
          0
        );
      }
    }

    window.addEventListener(
      "keydown",
      keyDown
    );

    return () => {
      window.clearTimeout(
        focusTimer
      );

      window.removeEventListener(
        "keydown",
        keyDown
      );
    };
  }, [
    availableActions,
    availableCategories,
    category,
    filteredItems,
    selectedId,
  ]);

  const handleClose =
    typeof onClose ===
      "function"
      ? onClose
      : () => {};

  const handleUseItem =
    typeof onUseItem ===
      "function"
      ? onUseItem
      : () => {};

  const handleStartCombine =
    typeof onStartCombine ===
      "function"
      ? onStartCombine
      : () => {};

  const handleCombineWith =
    typeof onCombineWith ===
      "function"
      ? onCombineWith
      : () => {};

  const handleCancelCombine =
    typeof onCancelCombine ===
      "function"
      ? onCancelCombine
      : () => {};

  const collectibleProgress =
    Object.values(
      COLLECTIBLE_GROUPS
    )
      .map(
        (group) => ({
          ...group,
          ...getCollectibleProgress(
            collectibles,
            group.id
          ),
        })
      )
      .filter(
        (group) =>
          group.id !==
            "hidden_memory" ||
          group.collected > 0
      );

  const archiveGroups =
    useMemo(
      () =>
        Object.values(
          COLLECTIBLE_GROUPS
        )
          .map((group) => {
            const entries =
              Object.values(
                COLLECTIBLE_DEFINITIONS
              )
                .filter(
                  (definition) =>
                    definition.group ===
                      group.id
                )
                .map(
                  (definition) => ({
                    ...definition,
                    collected:
                      hasCollectible(
                        collectibles,
                        definition.id
                      ),
                  })
                );

            const progress =
              getCollectibleProgress(
                collectibles,
                group.id
              );

            return {
              ...group,
              ...progress,
              entries,
            };
          })
          .filter(
            (group) =>
              group.id !==
                "hidden_memory" ||
              group.collected > 0
          ),
      [collectibles]
    );

  return (
    <div className="inventory-overlay-screen">
      <div className="inventory-window">
        <div className="inventory-window-header">
          <div className="inventory-window-title">
            INVENTORY
          </div>

          <button
            type="button"
            className="inventory-window-close"
            onClick={
              handleClose
            }
          >
            ×
          </button>
        </div>

        <div className="inventory-tabs">
          {availableCategories.map(
            (tab) => {
              const count =
                tab.id === "all"
                  ? safeInventory.length
                  : safeInventory.filter(
                      (item) =>
                        item.type ===
                          tab.id
                    ).length;

              return (
                <button
                  type="button"
                  key={tab.id}
                  ref={(node) => {
                    categoryButtonRefs
                      .current[
                        tab.id
                      ] = node;
                  }}
                  className={
                    category === tab.id
                      ? "inventory-tab active"
                      : "inventory-tab"
                  }
                  aria-pressed={
                    category ===
                      tab.id
                  }
                  onClick={() =>
                    setCategory(
                      tab.id
                    )
                  }
                >
                  {tab.label}{" "}
                  {count}
                </button>
              );
            }
          )}
        </div>

        <div className="inventory-window-body">
          <div className="inventory-window-list">
            {filteredItems.length === 0 ? (
              <div className="inventory-window-empty">
                아이템이 없습니다.
              </div>
            ) : (
              filteredItems.map(
                (item) => (
                  <button
                    type="button"
                    key={item.id}
                    ref={(node) => {
                      itemButtonRefs
                        .current[
                          item.id
                        ] = node;
                    }}
                    className={
                      selectedId === item.id
                        ? "inventory-window-item selected"
                        : "inventory-window-item"
                    }
                    onClick={() =>
                      setSelectedId(
                        item.id
                      )
                    }
                  >
                    <span>
                      {item.name}
                    </span>

                    <small>
                      {getItemTypeLabel(
                        item.type
                      )}
                    </small>
                  </button>
                )
              )
            )}
          </div>

          <div className="inventory-window-detail">
            {selectedItem ? (
              <>
                <div className="inventory-detail-name">
                  {selectedItem.name}
                </div>

                <div className="inventory-detail-type">
                  {getItemTypeLabel(
                    selectedItem.type
                  )}
                  {Number.isFinite(
                    selectedItem.pageNumber
                  ) &&
                  Number.isFinite(
                    selectedItem.pageTotal
                  )
                    ? ` · ${selectedItem.pageNumber}/${selectedItem.pageTotal}`
                    : ""}
                </div>

                <div className="inventory-detail-description">
                  {selectedItem.description}
                </div>

                <div className="inventory-actions">
                  <button
                    type="button"
                    ref={(node) => {
                      actionButtonRefs.current[
                        "use"
                      ] = node;
                    }}
                    className="inventory-action-button"
                    disabled={
                      !selectedItem.usable
                    }
                    onClick={() =>
                      handleUseItem(
                        selectedItem
                      )
                    }
                  >
                    사용
                  </button>

                  {!combineFirstItem &&
                    itemHasCombinationRecipe(
                      selectedItem.id
                    ) && (
                    <button
                      type="button"
                      ref={(node) => {
                        actionButtonRefs.current[
                          "combineStart"
                        ] = node;
                      }}
                      className="inventory-action-button"
                      onClick={() =>
                        handleStartCombine(
                          selectedItem
                        )
                      }
                    >
                      조합
                    </button>
                  )}

                  {safeCombineFirstItem &&
                    safeCombineFirstItem.id !==
                      selectedItem.id &&
                    getItemCombinationRecipe(
                      safeCombineFirstItem.id,
                      selectedItem.id
                    ) && (
                      <button
                        type="button"
                        ref={(node) => {
                          actionButtonRefs.current[
                            "combineWith"
                          ] = node;
                        }}
                        className="inventory-action-button combine"
                        onClick={() =>
                          handleCombineWith(
                            selectedItem
                          )
                        }
                      >
                        이 아이템과 결합
                      </button>
                    )}

                  {safeCombineFirstItem && (
                    <button
                      type="button"
                      ref={(node) => {
                        actionButtonRefs.current[
                          "combineCancel"
                        ] = node;
                      }}
                      className="inventory-action-button"
                      onClick={
                        handleCancelCombine
                      }
                    >
                      조합 취소
                    </button>
                  )}
                </div>

                {safeCombineFirstItem && (
                  <div className="inventory-combine-state">
                    조합 대상:{" "}
                    <strong>
                      {safeCombineFirstItem.name}
                    </strong>
                  </div>
                )}
              </>
            ) : (
              <div className="inventory-window-empty">
                아이템을 선택하세요.
              </div>
            )}
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gap: 7,
            marginTop: 12,
            padding: "12px 14px",
            borderTop:
              "1px solid rgba(255,255,255,0.1)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div
              style={{
                fontSize: 11,
                letterSpacing: "0.12em",
                opacity: 0.62,
              }}
            >
              RECORDS
            </div>

            <button
              type="button"
              className="inventory-action-button"
              aria-expanded={
                archiveOpen
              }
              onClick={() =>
                setArchiveOpen(
                  (previous) =>
                    !previous
                )
              }
              style={{
                padding:
                  "5px 8px",
                fontSize: 10,
              }}
            >
              {archiveOpen
                ? "수집 기록 닫기"
                : "수집 기록 보기"}
            </button>
          </div>

          {collectibleProgress.map(
            (group) => (
              <div
                key={group.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  fontSize: 12,
                  opacity:
                    group.complete
                      ? 0.95
                      : 0.72,
                }}
              >
                <span>
                  {group.label}
                </span>

                <span>
                  {group.collected}
                  {" / "}
                  {group.total}
                  {group.complete
                    ? " ✓"
                    : ""}
                </span>
              </div>
            )
          )}

          {archiveOpen && (
            <div
              style={{
                display: "grid",
                gap: 10,
                marginTop: 4,
                paddingTop: 10,
                borderTop:
                  "1px solid rgba(255,255,255,0.08)",
              }}
            >
              {archiveGroups.map(
                (group) => (
                  <div
                    key={
                      group.id
                    }
                    style={{
                      display: "grid",
                      gap: 6,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent:
                          "space-between",
                        gap: 12,
                        fontSize: 11,
                        opacity: 0.78,
                      }}
                    >
                      <strong>
                        {group.label}
                      </strong>

                      <span>
                        {group.collected}
                        {" / "}
                        {group.total}
                      </span>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns:
                          "repeat(auto-fit, minmax(120px, 1fr))",
                        gap: 6,
                      }}
                    >
                      {group.entries.map(
                        (entry) => (
                          <div
                            key={
                              entry.id
                            }
                            style={{
                              padding:
                                "7px 8px",
                              border:
                                "1px solid rgba(255,255,255,0.08)",
                              fontSize: 10,
                              lineHeight: 1.45,
                              opacity:
                                entry.collected
                                  ? 0.92
                                  : 0.34,
                            }}
                          >
                            {entry.collected
                              ? entry.name
                              : "미수집"}
                          </div>
                        )
                      )}
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </div>

        <div className="inventory-window-help">
          ←→ / A D 분류·액션 · ↑↓ / W S 아이템 · → 액션 이동 · Enter 실행 · I / ESC 닫기
        </div>
      </div>
    </div>
  );
}



const SURVIVAL_LIMITS = {
  hp: { min: 0, max: 100 },
  sanity: { min: 0, max: 100 },
  battery: { min: 0, max: 100 },
};

const DEFAULT_SURVIVAL_STATE = {
  hp: 100,
  sanity: 100,
  battery: 100,
  flashlightOn: false,
};

function clampSurvivalValue(
  key,
  value
) {
  const limits =
    SURVIVAL_LIMITS[key];

  if (!limits) {
    return value;
  }

  const number =
    Number(value);

  if (
    !Number.isFinite(number)
  ) {
    return DEFAULT_SURVIVAL_STATE[
      key
    ];
  }

  return Math.max(
    limits.min,
    Math.min(
      limits.max,
      number
    )
  );
}

function normalizeSurvivalState(
  value
) {
  const source =
    value &&
    typeof value ===
      "object"
      ? value
      : {};

  const hp =
    clampSurvivalValue(
      "hp",
      source.hp
    );

  const sanity =
    clampSurvivalValue(
      "sanity",
      source.sanity
    );

  const battery =
    clampSurvivalValue(
      "battery",
      source.battery
    );

  return {
    hp,
    sanity,
    battery,
    flashlightOn:
      battery > 0 &&
      source.flashlightOn === true,
  };
}

function normalizeSurvivalDelta(
  value
) {
  const number =
    Number(value);

  if (
    !Number.isFinite(number)
  ) {
    return 0;
  }

  return number;
}

function changeSurvivalValue(
  survival,
  key,
  amount
) {
  const current =
    normalizeSurvivalState(
      survival
    );

  const delta =
    normalizeSurvivalDelta(
      amount
    );

  if (
    !Object.prototype
      .hasOwnProperty.call(
        SURVIVAL_LIMITS,
        key
      ) ||
    delta === 0
  ) {
    return current;
  }

  return normalizeSurvivalState({
    ...current,

    [key]:
      current[key] +
      delta,
  });
}

/* ======================================================
   생존 HUD
====================================================== */

function SurvivalHUD({
  survival,
}) {
  const hp =
    Math.max(
      0,
      Math.min(
        100,
        survival.hp
      )
    );

  const sanity =
    Math.max(
      0,
      Math.min(
        100,
        survival.sanity
      )
    );

  const battery =
    Math.max(
      0,
      Math.min(
        100,
        survival.battery
      )
    );

  return (
    <div className="survival-hud">
      <div className="survival-row">
        <div className="survival-label">
          HP
        </div>

        <div className="survival-bar">
          <div
            className="survival-bar-fill hp"
            style={{
              width: `${hp}%`,
            }}
          />
        </div>

        <div className="survival-value">
          {Math.round(hp)}
        </div>
      </div>

      <div className="survival-row">
        <div className="survival-label">
          정신력
        </div>

        <div className="survival-bar">
          <div
            className="survival-bar-fill sanity"
            style={{
              width:
                `${sanity}%`,
            }}
          />
        </div>

        <div className="survival-value">
          {Math.round(sanity)}
        </div>
      </div>

      <div className="survival-row">
        <div className="survival-label">
          배터리
        </div>

        <div className="survival-bar">
          <div
            className="survival-bar-fill battery"
            style={{
              width:
                `${battery}%`,
            }}
          />
        </div>

        <div className="survival-value">
          {Math.round(battery)}
        </div>
      </div>

      <div
        className={
          survival.flashlightOn
            ? "flashlight-status on"
            : "flashlight-status"
        }
      >
        손전등{" "}
        {survival.flashlightOn
          ? "ON"
          : "OFF"}{" "}
        · F
      </div>
    </div>
  );
}

/* ======================================================
   정신력 시각 효과
   스토리 환각/대사는 넣지 않고 화면 효과만 처리
====================================================== */

function DamageFeedbackOverlay({
  event,
  reduceFlashing = false,
}) {
  if (
    !event ||
    typeof event !==
      "object" ||
    Array.isArray(
      event
    )
  ) {
    return null;
  }

  const rawId =
    Number(event.id);

  const safeEventId =
    Number.isFinite(
      rawId
    )
      ? rawId
      : 0;

  const hpDamage =
    Math.max(
      0,
      Number(event.hp) || 0
    );

  const sanityDamage =
    Math.max(
      0,
      Number(event.sanity) || 0
    );

  if (
    hpDamage <= 0 &&
    sanityDamage <= 0
  ) {
    return null;
  }

  const hpStrength =
    Math.min(
      1,
      hpDamage / 40
    );

  const sanityStrength =
    Math.min(
      1,
      sanityDamage / 30
    );

  return (
    <div
      key={
        safeEventId
      }
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 7650,
        pointerEvents: "none",
        background:
          hpDamage > 0
            ? `radial-gradient(circle at center, transparent 20%, rgba(100,0,0,${0.28 + hpStrength * 0.34}) 100%)`
            : `radial-gradient(circle at center, transparent 24%, rgba(34,0,46,${0.20 + sanityStrength * 0.26}) 100%)`,
        opacity: 0,
        animation:
          reduceFlashing
            ? "memoryForestDamageFadeReduced 520ms ease-out forwards"
            : "memoryForestDamageFade 360ms ease-out forwards",
      }}
    >
      <style>
        {`
          @keyframes memoryForestDamageFade {
            0% {
              opacity: 0;
            }

            18% {
              opacity: 1;
            }

            100% {
              opacity: 0;
            }
          }

          @keyframes memoryForestDamageFadeReduced {
            0% {
              opacity: 0.5;
            }

            100% {
              opacity: 0;
            }
          }
        `}
      </style>
    </div>
  );
}

function SanityEffects({
  sanity,
  active,
  reduceFlashing = false,
}) {
  if (!active) {
    return null;
  }

  let opacity = 0;
  let pulse = false;

  if (sanity < 60) {
    opacity = 0.12;
  }

  if (sanity < 35) {
    opacity = 0.22;
  }

  if (sanity < 15) {
    opacity = 0.34;
    pulse = true;
  }

  if (opacity <= 0) {
    return null;
  }

  return (
    <>
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 7600,
          pointerEvents: "none",
          opacity,
          background:
            "radial-gradient(circle at center, transparent 28%, rgba(40,0,0,0.68) 100%)",
          mixBlendMode: "screen",
        }}
      />

      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 7601,
          pointerEvents: "none",
          opacity:
            sanity < 35
              ? 0.14
              : 0.06,
          backgroundImage:
            "repeating-linear-gradient(0deg, rgba(255,255,255,0.035) 0px, rgba(255,255,255,0.035) 1px, transparent 1px, transparent 3px)",
          filter:
            sanity < 15
              ? "blur(0.8px) contrast(1.18)"
              : "none",
          animation:
            pulse &&
            !reduceFlashing
              ? "sanityPulseV8 0.85s ease-in-out infinite alternate"
              : "none",
        }}
      />

      {pulse &&
        !reduceFlashing && (
        <style>
          {`
            @keyframes sanityPulseV8 {
              from {
                opacity: 0.08;
                transform: scale(1);
              }

              to {
                opacity: 0.20;
                transform: scale(1.012);
              }
            }
          `}
        </style>
      )}
    </>
  );
}

/* ======================================================
   공통 엔딩 화면
====================================================== */

function EndingScreen({
  ending,
  newlyUnlockedHidden = [],
  onTitle,
  onReturn,
}) {
  if (!ending) {
    return (
      <div
        className="game-root"
        style={{
          background:
            "#000",
        }}
      >
        <div
          className="game-frame"
          style={{
            display:
              "flex",
            alignItems:
              "center",
            justifyContent:
              "center",
            background:
              "#000",
          }}
        >
          엔딩 데이터를 찾을 수 없습니다.
        </div>
      </div>
    );
  }

  return (
    <div
      className="game-root"
      style={{
        background:
          "#000",
      }}
    >
      <div
        className="game-frame"
        style={{
          display:
            "flex",
          flexDirection:
            "column",
          alignItems:
            "center",
          justifyContent:
            "center",
          gap: 18,
          background:
            "#000",
          textAlign:
            "center",
        }}
      >
        <div
          style={{
            fontSize: 18,
            letterSpacing:
              "0.3em",
            opacity: 0.7,
          }}
        >
          ENDING
        </div>

        <div
          style={{
            fontSize: 42,
            fontWeight: 800,
            letterSpacing:
              "0.08em",
          }}
        >
          {ending.title}
        </div>

        {ending.subtitle && (
          <div
            style={{
              maxWidth: 680,
              fontSize: 16,
              lineHeight: 1.7,
              opacity: 0.78,
            }}
          >
            {ending.subtitle}
          </div>
        )}

        {newlyUnlockedHidden.length > 0 && (
          <div
            style={{
              marginTop: 10,
              padding:
                "12px 16px",
              border:
                "1px solid rgba(255,255,255,0.22)",
              background:
                "rgba(255,255,255,0.04)",
              maxWidth: 620,
            }}
          >
            <div
              style={{
                fontSize: 13,
                letterSpacing:
                  "0.16em",
                opacity: 0.72,
                marginBottom: 8,
              }}
            >
              HIDDEN UNLOCKED
            </div>

            {newlyUnlockedHidden.map(
              (hidden) => (
                <div
                  key={
                    hidden.id
                  }
                  style={{
                    lineHeight: 1.7,
                  }}
                >
                  {hidden.chapter}
                  {" · "}
                  {hidden.title}
                </div>
              )
            )}
          </div>
        )}

        <div
          style={{
            display: "flex",
            gap: 10,
            marginTop: 18,
          }}
        >
          <button
            type="button"
            className="menu-button"
            onClick={onReturn}
          >
            테스트 맵으로
          </button>

          <button
            type="button"
            className="menu-button"
            onClick={onTitle}
          >
            타이틀로
          </button>
        </div>
      </div>
    </div>
  );
}

function AutosaveIndicator({
  state,
}) {
  if (
    !state ||
    typeof state !==
      "object" ||
    Array.isArray(
      state
    )
  ) {
    return null;
  }

  const rawId =
    Number(state.id);

  const safeStateId =
    Number.isFinite(
      rawId
    )
      ? rawId
      : 0;

  const safeStatus =
    state.status ===
      "failed"
      ? "failed"
      : state.status ===
          "saved"
        ? "saved"
        : null;

  if (!safeStatus) {
    return null;
  }

  const failed =
    safeStatus ===
    "failed";

  return (
    <div
      key={
        safeStateId
      }
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        top: 24,
        right: 26,
        zIndex: 11850,
        display: "flex",
        alignItems: "center",
        gap: 9,
        padding: "8px 11px",
        border:
          failed
            ? "1px solid rgba(225,175,175,0.28)"
            : "1px solid rgba(215,215,215,0.2)",
        borderRadius: 3,
        background:
          "rgba(8,8,10,0.82)",
        color:
          failed
            ? "rgba(245,205,205,0.92)"
            : "rgba(230,230,230,0.8)",
        boxShadow:
          "0 8px 26px rgba(0,0,0,0.32)",
        backdropFilter:
          "blur(4px)",
        pointerEvents: "none",
        fontSize: 11,
        letterSpacing: "0.13em",
        animation:
          "memoryForestAutosaveIndicatorV35 180ms ease-out",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 7,
          height: 7,
          borderRadius: "50%",
          background:
            failed
              ? "currentColor"
              : "rgba(225,225,225,0.72)",
          opacity: 0.85,
        }}
      />

      <span>
        {failed
          ? "SAVE FAILED"
          : "AUTO SAVE"}
      </span>

      <style>
        {`
          @keyframes memoryForestAutosaveIndicatorV35 {
            from {
              opacity: 0;
              transform: translateY(-4px);
            }

            to {
              opacity: 1;
              transform: translateY(0);
            }
          }
        `}
      </style>
    </div>
  );
}

function isPlainRecord(
  value
) {
  try {
    if (
      !value ||
      typeof value !==
        "object" ||
      Array.isArray(value)
    ) {
      return false;
    }

    const prototype =
      Object.getPrototypeOf(
        value
      );

    // v508: Date·Map·클래스 인스턴스는 일반 데이터 레코드로 인정하지 않는다.
    return (
      prototype ===
        Object.prototype ||
      prototype === null
    );
  } catch {
    // v507: 폐기된 Proxy 등 형태 확인 자체가 실패하는 값은 레코드로 인정하지 않는다.
    return false;
  }
}

function normalizeBooleanRecord(
  value
) {
  if (!isPlainRecord(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value)
      .filter(
        ([key, state]) =>
          isValidMapIdentifier(
            key
          ) &&
          state === true
      )
  );
}

function normalizeCollectedItemsRecord(
  value
) {
  return normalizeBooleanRecord(
    value
  );
}

function isValidGameFlagValue(
  value
) {
  return (
    value === null ||
    [
      "string",
      "number",
      "boolean",
    ].includes(
      typeof value
    )
  );
}

function normalizeGameFlagsRecord(
  value
) {
  if (!isPlainRecord(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value)
      .filter(
        ([key, flagValue]) =>
          isValidMapIdentifier(
            key
          ) &&
          isValidGameFlagValue(
            flagValue
          )
      )
  );
}

function normalizeDoorStatesRecord(
  value
) {
  if (!isPlainRecord(value)) {
    return {};
  }

  const result = {};

  for (
    const [
      doorId,
      state,
    ]
    of Object.entries(value)
  ) {
    if (
      !isValidMapIdentifier(
        doorId
      ) ||
      !isPlainRecord(state)
    ) {
      continue;
    }

    result[doorId] = {
      ...state,
      opened:
        state.opened === true,
    };
  }

  return result;
}

function normalizePlayerPositionsRecord(
  value
) {
  if (!isPlainRecord(value)) {
    return {};
  }

  const result = {};

  for (
    const [
      mapId,
      position,
    ]
    of Object.entries(value)
  ) {
    if (
      !isValidMapIdentifier(
        mapId
      ) ||
      !isPlainRecord(position)
    ) {
      continue;
    }

    const x =
      Number(position.x);

    const y =
      Number(position.y);

    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y)
    ) {
      continue;
    }

    result[mapId] = {
      x,
      y,
    };
  }

  return result;
}

function normalizeChapterProgressRecord(
  value
) {
  if (!isPlainRecord(value)) {
    return {};
  }

  const result = {};

  for (
    const [
      chapterId,
      state,
    ]
    of Object.entries(value)
  ) {
    if (
      !isValidMapIdentifier(
        chapterId
      ) ||
      !getChapterDefinition(
        chapterId
      ) ||
      !isPlainRecord(state)
    ) {
      continue;
    }

    result[chapterId] = {
      completed:
        state.completed === true,

      completedAt:
        typeof state.completedAt ===
          "string"
          ? state.completedAt
          : null,
    };
  }

  return result;
}

function normalizeEndingRecords(
  value
) {
  if (!isPlainRecord(value)) {
    return {};
  }

  const validEndingIds =
    new Set(
      ENDING_DEFINITIONS
        .filter(
          (ending) =>
            ending &&
            typeof ending ===
              "object" &&
            !Array.isArray(
              ending
            ) &&
            isValidMapIdentifier(
              ending.id
            )
        )
        .map(
          (ending) =>
            ending.id
        )
    );

  const result = {};

  for (
    const [
      endingId,
      state,
    ]
    of Object.entries(value)
  ) {
    if (
      !validEndingIds.has(
        endingId
      ) ||
      !isPlainRecord(state)
    ) {
      continue;
    }

    result[endingId] = {
      seen:
        state.seen === true,

      seenAt:
        typeof state.seenAt ===
          "string"
          ? state.seenAt
          : null,
    };
  }

  return result;
}

function normalizeHiddenUnlockRecords(
  value
) {
  if (!isPlainRecord(value)) {
    return {};
  }

  const validHiddenIds =
    new Set(
      HIDDEN_CHAPTER_DEFINITIONS
        .filter(
          (hidden) =>
            hidden &&
            typeof hidden ===
              "object" &&
            !Array.isArray(
              hidden
            ) &&
            isValidMapIdentifier(
              hidden.id
            )
        )
        .map(
          (hidden) =>
            hidden.id
        )
    );

  const result = {};

  for (
    const [
      hiddenId,
      state,
    ]
    of Object.entries(value)
  ) {
    if (
      !validHiddenIds.has(
        hiddenId
      ) ||
      !isPlainRecord(state)
    ) {
      continue;
    }

    result[hiddenId] = {
      unlocked:
        state.unlocked === true,

      unlockedAt:
        typeof state.unlockedAt ===
          "string"
          ? state.unlockedAt
          : null,
    };
  }

  return result;
}

function normalizeSavedInventory(
  value,
  {
    includeDevelopment = false,
  } = {}
) {
  if (!Array.isArray(value)) {
    return [];
  }

  const seen =
    new Set();

  const normalized = [];

  for (
    const savedItem
    of value
  ) {
    const itemId =
      typeof savedItem ===
        "string"
        ? savedItem
        : (
            savedItem &&
            typeof savedItem ===
              "object" &&
            !Array.isArray(
              savedItem
            )
              ? savedItem.id
              : null
          );

    if (
      !isValidMapIdentifier(
        itemId
      ) ||
      seen.has(itemId)
    ) {
      continue;
    }

    const definition =
      getItemDefinition(
        itemId,
        {
          includeDevelopment,
        }
      );

    if (!definition) {
      continue;
    }

    seen.add(itemId);

    normalized.push(
      definition
    );
  }

  return normalized;
}

/* ======================================================
   APP
====================================================== */

function reconcileInstalledConsumedItems(
  inventory,
  gameFlags
) {
  const currentInventory =
    normalizeRuntimeInventory(
      inventory,
      {
        includeDevelopment:
          ENABLE_DEV_ITEMS,
      }
    );

  const currentFlags =
    normalizeGameFlagsRecord(
      gameFlags
    );

  const consumedInstalledItemIds =
    new Set();

  for (
    const map
    of Object.values(
      CHAPTER_MAPS
    )
  ) {
    const interactions =
      normalizeMapInteractions(
        map?.interactions
      );

    for (
      const interaction
      of interactions
    ) {
      if (
        interaction.type !==
          "install" ||
        interaction.consumeItem ===
          false ||
        !isValidMapIdentifier(
          interaction.requiredItem
        ) ||
        !isValidMapIdentifier(
          interaction.installedFlag
        ) ||
        currentFlags[
          interaction.installedFlag
        ] !== true
      ) {
        continue;
      }

      consumedInstalledItemIds.add(
        interaction.requiredItem
      );
    }
  }

  if (
    consumedInstalledItemIds.size ===
      0
  ) {
    return {
      inventory:
        currentInventory,
      changed: false,
      removedItemIds: [],
    };
  }

  const removedItemIds = [];

  const nextInventory =
    currentInventory.filter(
      (item) => {
        if (
          !consumedInstalledItemIds.has(
            item.id
          )
        ) {
          return true;
        }

        removedItemIds.push(
          item.id
        );

        return false;
      }
    );

  return {
    inventory:
      nextInventory,
    changed:
      removedItemIds.length > 0,
    removedItemIds:
      Array.from(
        new Set(
          removedItemIds
        )
      ),
  };
}

export default function App() {
  useEffect(() => {
    logProductionReadiness();
  }, []);

  const VALID_STAGES = new Set([
    "menu",
    "warning",
    "prologueTitle",
    "forest",
    "house",
    "prologueComplete",
    "chapterTitle",
    "chapter",
    "ending",
  ]);

  function normalizeAppStage(
    value,
    fallback = "warning"
  ) {
    if (
      typeof value ===
        "string" &&
      VALID_STAGES.has(
        value
      )
    ) {
      return value;
    }

    if (
      typeof fallback ===
        "string" &&
      VALID_STAGES.has(
        fallback
      )
    ) {
      return fallback;
    }

    return "warning";
  }

  const [
    stage,
    setStage,
  ] = useState(
    "menu"
  );

  const [
    inventory,
    setInventory,
  ] = useState([]);

  const [
    collectedItems,
    setCollectedItems,
  ] = useState({});

  const [
    collectibles,
    setCollectibles,
  ] = useState({});

  const [
    doorStates,
    setDoorStates,
  ] = useState({});

  const [
    gameFlags,
    setGameFlags,
  ] = useState({});

  const [
    playerPositions,
    setPlayerPositions,
  ] = useState({});

  const [
    currentChapterId,
    setCurrentChapterId,
  ] = useState("chapter1");

  const [
    currentMapId,
    setCurrentMapId,
  ] = useState(null);

  const [
    chapterProgress,
    setChapterProgress,
  ] = useState({});

  const [
    endingRecords,
    setEndingRecords,
  ] = useState({});

  const [
    activeEndingId,
    setActiveEndingId,
  ] = useState(null);

  const [
    hiddenUnlocks,
    setHiddenUnlocks,
  ] = useState({});

  const [
    newlyUnlockedHiddenIds,
    setNewlyUnlockedHiddenIds,
  ] = useState([]);

  const [
    paused,
    setPaused,
  ] = useState(false);

  const [
    settingsOpen,
    setSettingsOpen,
  ] = useState(false);

  const [
    settings,
    setSettings,
  ] = useState(
    readSettings
  );

  const runtimeSettings =
    useMemo(
      () =>
        normalizeSettings(
          settings
        ),
      [settings]
    );

  const {
    playBgm,
    stopBgm,
    playSfx,
    playSpatialSfx,
    stopAllSfx,
  } = useGameAudio(
    runtimeSettings
  );

  const audioApiRef =
    useRef(null);

  useEffect(() => {
    audioApiRef.current = {
      playBgm,
      stopBgm,
      playSfx,
      playSpatialSfx,
      stopAllSfx,
    };
  }, [
    playBgm,
    stopBgm,
    playSfx,
    playSpatialSfx,
    stopAllSfx,
  ]);

  const collectibleApiRef =
    useRef(null);

  const [
    inventoryOpen,
    setInventoryOpen,
  ] = useState(false);

  const [
    combineFirstItem,
    setCombineFirstItem,
  ] = useState(null);

  const [
    systemMessage,
    setSystemMessage,
  ] = useState("");

  const [
    damageFeedback,
    setDamageFeedback,
  ] = useState(null);

  const damageFeedbackTimerRef =
    useRef(null);

  const [
    enemyLure,
    setEnemyLure,
  ] = useState(null);

  const [
    survival,
    setSurvival,
  ] = useState(() =>
    normalizeSurvivalState(
      DEFAULT_SURVIVAL_STATE
    )
  );

  
  const safeRenderedStage =
    normalizeAppStage(
      stage,
      "warning"
    );

  const safeRenderedSurvival =
    normalizeSurvivalState(
      survival
    );

  const survivalGameOver =
    safeRenderedSurvival
      .hp <= 0 &&
    [
      "house",
      "chapter",
    ].includes(
      safeRenderedStage
    );

const [
    hasSave,
    setHasSave,
  ] = useState(
    () =>
      hasAnySave()
  );

  const initialSaveSlot =
    getMostRecentSaveSlotId();

  const [
    activeSaveSlot,
    setActiveSaveSlot,
  ] = useState(
    initialSaveSlot
  );

  const activeSaveSlotRef =
    useRef(
      initialSaveSlot
    );

  const deletedActiveSaveSlotRef =
    useRef(null);

  const autosaveTimerRef =
    useRef(null);

  const pendingAutosaveRequestRef =
    useRef(null);

  const autosaveInProgressRef =
    useRef(false);

  const autosaveRetryCountRef =
    useRef(0);

  // v393: 예약 취소 뒤 늦게 실행되는 이전 autosave callback을 무효화한다.
  const autosaveGenerationRef =
    useRef(0);

  const playTimeSecondsRef =
    useRef(0);

  const lastAutosaveAtRef =
    useRef(0);

  const lastDesktopLifecycleSaveAtRef =
    useRef(0);

  const [
    autosaveIndicator,
    setAutosaveIndicator,
  ] = useState(null);

  const autosaveIndicatorTimerRef =
    useRef(null);

  const [
    saveLoadMode,
    setSaveLoadMode,
  ] = useState(null);

  const [
    quitConfirmOpen,
    setQuitConfirmOpen,
  ] = useState(false);

  const [
    titleConfirmOpen,
    setTitleConfirmOpen,
  ] = useState(false);

  const [
    newGameConfirmOpen,
    setNewGameConfirmOpen,
  ] = useState(false);

  const [
    saveSlotSummaries,
    setSaveSlotSummaries,
  ] = useState(
    getAllSaveSlotSummaries
  );

  const modalOverlayOpen =
    settingsOpen ||
    saveLoadMode !== null ||
    quitConfirmOpen ||
    titleConfirmOpen ||
    newGameConfirmOpen;

  const dialogueTypingSpeedMs =
    getTypingSpeedMs(
      runtimeSettings.textSpeed
    );

  const gameplayInputLocked =
    paused ||
    inventoryOpen ||
    modalOverlayOpen ||
    survivalGameOver;

  const stageRef =
    useRef(stage);

  const inventoryRef =
    useRef(inventory);

  const inventoryActionLocksRef =
    useRef(new Set());

  const inventoryActionLockTimersRef =
    useRef(new Map());

  const collectedItemsRef =
    useRef(
      collectedItems
    );

  const collectiblesRef =
    useRef(
      collectibles
    );

  const doorStatesRef =
    useRef(
      doorStates
    );

  const gameFlagsRef =
    useRef(
      gameFlags
    );

  const playerPositionsRef =
    useRef(
      playerPositions
    );

  const currentChapterIdRef =
    useRef(
      currentChapterId
    );

  const currentMapIdRef =
    useRef(
      currentMapId
    );

  const chapterProgressRef =
    useRef(
      chapterProgress
    );

  const endingRecordsRef =
    useRef(
      endingRecords
    );

  const activeEndingIdRef =
    useRef(
      activeEndingId
    );

  const hiddenUnlocksRef =
    useRef(
      hiddenUnlocks
    );

  const survivalRef =
    useRef(
      survival
    );

  useEffect(() => {
    stageRef.current =
      stage;
  }, [stage]);

  useEffect(() => {
    inventoryRef.current =
      inventory;
  }, [inventory]);

  function clearInventoryActionLock(
    actionId
  ) {
    if (
      typeof actionId !==
        "string" ||
      actionId.length === 0
    ) {
      return false;
    }

    inventoryActionLocksRef.current
      .delete(
        actionId
      );

    const timer =
      inventoryActionLockTimersRef.current
        .get(
          actionId
        );

    if (timer) {
      clearTimeout(
        timer
      );

      inventoryActionLockTimersRef.current
        .delete(
          actionId
        );
    }

    return true;
  }

  function lockInventoryAction(
    actionId,
    durationMs = 250
  ) {
    if (
      typeof actionId !==
        "string" ||
      actionId.length === 0 ||
      inventoryActionLocksRef.current
        .has(
          actionId
        )
    ) {
      return false;
    }

    inventoryActionLocksRef.current
      .add(
        actionId
      );

    const timer =
      window.setTimeout(
        () => {
          inventoryActionLocksRef.current
            .delete(
              actionId
            );

          inventoryActionLockTimersRef.current
            .delete(
              actionId
            );
        },
        Math.max(
          120,
          Number(durationMs) ||
            250
        )
      );

    inventoryActionLockTimersRef.current
      .set(
        actionId,
        timer
      );

    return true;
  }

  function clearAllInventoryActionLocks() {
    for (
      const timer
      of inventoryActionLockTimersRef.current
        .values()
    ) {
      clearTimeout(
        timer
      );
    }

    inventoryActionLockTimersRef.current
      .clear();

    inventoryActionLocksRef.current
      .clear();
  }

  useEffect(() => {
    return () => {
      clearAllInventoryActionLocks();
    };
  }, []);

  useEffect(() => {
    collectedItemsRef.current =
      collectedItems;
  }, [collectedItems]);

  useEffect(() => {
    collectiblesRef.current =
      collectibles;
  }, [collectibles]);

  useEffect(() => {
    doorStatesRef.current =
      doorStates;
  }, [doorStates]);

  useEffect(() => {
    gameFlagsRef.current =
      gameFlags;
  }, [gameFlags]);

  useEffect(() => {
    playerPositionsRef.current =
      playerPositions;
  }, [playerPositions]);

  useEffect(() => {
    currentChapterIdRef.current =
      currentChapterId;
  }, [currentChapterId]);

  useEffect(() => {
    currentMapIdRef.current =
      currentMapId;
  }, [currentMapId]);

  useEffect(() => {
    chapterProgressRef.current =
      chapterProgress;
  }, [chapterProgress]);

  useEffect(() => {
    endingRecordsRef.current =
      endingRecords;
  }, [endingRecords]);

  useEffect(() => {
    activeEndingIdRef.current =
      activeEndingId;
  }, [activeEndingId]);

  useEffect(() => {
    hiddenUnlocksRef.current =
      hiddenUnlocks;
  }, [hiddenUnlocks]);

  useEffect(() => {
    survivalRef.current =
      survival;
  }, [survival]);

  const getCanonicalCurrentStage =
    useCallback(() =>
      normalizeAppStage(
        stageRef.current,
        "warning"
      ),
    []
  );

  const commitStage =
    useCallback(
      (
        nextStage,
        fallback = null
      ) => {
        const currentStage =
          getCanonicalCurrentStage();

        const safeStage =
          normalizeAppStage(
            nextStage,
            fallback ??
              currentStage
          );

        stageRef.current =
          safeStage;

        setStage(
          safeStage
        );

        return safeStage;
      },
      [
        getCanonicalCurrentStage,
      ]
    );

  const commitChapterMap =
    useCallback(
      (
        chapterId,
        mapId,
        {
          allowNullMap = false,
          chapterFallback = null,
        } = {}
      ) => {
        const fallbackChapterId =
          normalizeCurrentChapterId(
            chapterFallback ??
              currentChapterIdRef.current
          );

        const safeChapterId =
          normalizeCurrentChapterId(
            chapterId,
            fallbackChapterId
          );

        if (!safeChapterId) {
          return {
            chapterId: null,
            mapId: null,
          };
        }

        const safeMapId =
          allowNullMap &&
          (
            mapId === null ||
            mapId === undefined
          )
            ? null
            : normalizeCurrentMapId(
                safeChapterId,
                mapId
              );

        currentChapterIdRef.current =
          safeChapterId;

        currentMapIdRef.current =
          safeMapId;

        setCurrentChapterId(
          safeChapterId
        );

        setCurrentMapId(
          safeMapId
        );

        return {
          chapterId:
            safeChapterId,
          mapId:
            safeMapId,
        };
      },
      []
    );

  const commitPlayerPositions =
    useCallback(
      (value) => {
        const safePositions =
          normalizePlayerPositionsRecord(
            value
          );

        playerPositionsRef.current =
          safePositions;

        setPlayerPositions(
          safePositions
        );

        return safePositions;
      },
      []
    );

  const commitDoorStates =
    useCallback(
      (value) => {
        const safeDoorStates =
          normalizeDoorStatesRecord(
            value
          );

        doorStatesRef.current =
          safeDoorStates;

        setDoorStates(
          safeDoorStates
        );

        return safeDoorStates;
      },
      []
    );

  const commitGameFlags =
    useCallback(
      (value) => {
        const safeGameFlags =
          normalizeGameFlagsRecord(
            value
          );

        gameFlagsRef.current =
          safeGameFlags;

        setGameFlags(
          safeGameFlags
        );

        return safeGameFlags;
      },
      []
    );

  const commitChapterProgress =
    useCallback(
      (value) => {
        const safeChapterProgress =
          normalizeChapterProgressRecord(
            value
          );

        chapterProgressRef.current =
          safeChapterProgress;

        setChapterProgress(
          safeChapterProgress
        );

        return safeChapterProgress;
      },
      []
    );

  const commitEndingRecords =
    useCallback(
      (value) => {
        const safeEndingRecords =
          normalizeEndingRecords(
            value
          );

        endingRecordsRef.current =
          safeEndingRecords;

        setEndingRecords(
          safeEndingRecords
        );

        return safeEndingRecords;
      },
      []
    );

  const commitActiveEndingId =
    useCallback(
      (value) => {
        const safeEndingId =
          normalizeActiveEndingId(
            value
          );

        activeEndingIdRef.current =
          safeEndingId;

        setActiveEndingId(
          safeEndingId
        );

        return safeEndingId;
      },
      []
    );

  const commitHiddenUnlocks =
    useCallback(
      (value) => {
        const safeHiddenUnlocks =
          normalizeHiddenUnlockRecords(
            value
          );

        hiddenUnlocksRef.current =
          safeHiddenUnlocks;

        setHiddenUnlocks(
          safeHiddenUnlocks
        );

        return safeHiddenUnlocks;
      },
      []
    );

  const commitSurvival =
    useCallback(
      (value) => {
        const safeSurvival =
          normalizeSurvivalState(
            value
          );

        survivalRef.current =
          safeSurvival;

        setSurvival(
          safeSurvival
        );

        return safeSurvival;
      },
      []
    );

  const saveGame =
    useCallback(
      (
        stageOverride,
        slotOverride = null
      ) => {
        const currentStage =
          getCanonicalCurrentStage();

        const requestedSaveSlotId =
          slotOverride === null
            ? activeSaveSlotRef.current
            : slotOverride;

        const targetSaveSlotId =
          getStrictSaveSlotId(
            requestedSaveSlotId
          );

        // v431: 손상된 활성 슬롯을 1번 슬롯으로 조용히 바꾸지 않는다.
        if (targetSaveSlotId === null) {
          console.error(
            "유효하지 않은 활성 저장 슬롯에는 저장할 수 없습니다."
          );

          return false;
        }

        const safeStage =
          normalizeAppStage(
            stageOverride,
            currentStage
          );

        stageRef.current =
          currentStage;

        const safeCurrentChapterId =
          normalizeCurrentChapterId(
            currentChapterIdRef.current
          );

        const safeCurrentMapId =
          normalizeCurrentMapId(
            safeCurrentChapterId,
            currentMapIdRef.current
          );

        const data = {
          version:
            SAVE_DATA_VERSION,

          stage:
            safeStage,

          inventory:
            normalizeRuntimeInventory(
              inventoryRef.current,
              {
                includeDevelopment:
                  ENABLE_DEV_ITEMS,
              }
            ),

          collectedItems:
            normalizeCollectedItemsRecord(
              collectedItemsRef.current
            ),

          collectibles:
            normalizeCollectibleState(
              collectiblesRef.current
            ),

          doorStates:
            normalizeDoorStatesRecord(
              doorStatesRef.current
            ),

          gameFlags:
            normalizeGameFlagsRecord(
              gameFlagsRef.current
            ),

          playerPositions:
            normalizePlayerPositionsRecord(
              playerPositionsRef.current
            ),

          currentChapterId:
            safeCurrentChapterId,

          currentMapId:
            safeCurrentMapId,

          chapterProgress:
            normalizeChapterProgressRecord(
              chapterProgressRef.current
            ),

          endingRecords:
            normalizeEndingRecords(
              endingRecordsRef.current
            ),

          activeEndingId:
            normalizeActiveEndingId(
              activeEndingIdRef.current
            ),

          hiddenUnlocks:
            normalizeHiddenUnlockRecords(
              hiddenUnlocksRef.current
            ),

          survival:
            normalizeSurvivalState(
              survivalRef.current
            ),

          playTimeSeconds:
            normalizePlayTimeSeconds(
              playTimeSecondsRef.current
            ),

          savedAt:
            new Date().toISOString(),
        };

        const result =
          writeSave(
            data,
            targetSaveSlotId
          );

        if (result) {
          if (
            deletedActiveSaveSlotRef.current ===
              targetSaveSlotId
          ) {
            deletedActiveSaveSlotRef.current =
              null;
          }

          setHasSave(true);

          setSaveSlotSummaries(
            getAllSaveSlotSummaries()
          );
        }

        return result;
      },
      [
        getCanonicalCurrentStage,
      ]
    );

  const clearScheduledAutosave =
    useCallback(() => {
      // v393: clearTimeout 직전에 이미 이벤트 큐에 들어간 callback도
      // 다음 실행에서 스스로 중단할 수 있도록 세대를 올린다.
      autosaveGenerationRef.current +=
        1;

      if (
        autosaveTimerRef.current
      ) {
        clearTimeout(
          autosaveTimerRef.current
        );

        autosaveTimerRef.current =
          null;
      }

      pendingAutosaveRequestRef.current =
        null;

      autosaveRetryCountRef.current =
        0;
    }, []);

  const showAutosaveIndicator =
    useCallback(
      (status) => {
        if (
          autosaveIndicatorTimerRef.current
        ) {
          clearTimeout(
            autosaveIndicatorTimerRef.current
          );
        }

        setAutosaveIndicator({
          id: Date.now(),
          status:
            status ===
            "failed"
              ? "failed"
              : "saved",
        });

        autosaveIndicatorTimerRef.current =
          window.setTimeout(
            () => {
              setAutosaveIndicator(
                null
              );

              autosaveIndicatorTimerRef.current =
                null;
            },
            status === "failed"
              ? 2400
              : 1250
          );
      },
      []
    );

  const scheduleAutosave =
    useCallback(
      (
        {
          stageOverride = null,
          delayMs =
            EVENT_AUTOSAVE_DELAY_MS,
        } = {}
      ) => {
        const currentStage =
          getCanonicalCurrentStage();

        // v394: 자동저장 요청이 생성된 순간의 슬롯을 함께 묶는다.
        // 실행 시 활성 슬롯이 달라졌다면 이전 요청을 다른 슬롯에 쓰지 않는다.
        const requestSaveSlotId =
          getStrictSaveSlotId(
            activeSaveSlotRef.current
          );

        if (requestSaveSlotId === null) {
          pendingAutosaveRequestRef.current =
            null;

          autosaveRetryCountRef.current =
            0;

          console.warn(
            "유효하지 않은 활성 저장 슬롯의 자동저장 요청을 취소했습니다."
          );

          return false;
        }

        if (
          deletedActiveSaveSlotRef.current ===
            requestSaveSlotId
        ) {
          pendingAutosaveRequestRef.current =
            null;

          autosaveRetryCountRef.current =
            0;

          return false;
        }

        const hadAutosaveWork =
          pendingAutosaveRequestRef.current !==
            null ||
          autosaveTimerRef.current !==
            null ||
          autosaveInProgressRef.current ===
            true;

        pendingAutosaveRequestRef.current = {
          stageOverride:
            normalizeAppStage(
              stageOverride,
              currentStage
            ),
          // v395: 요청이 만들어진 실제 stage도 함께 묶어 둔다.
          // 실행 전에 화면 단계가 바뀌면 낡은 stageOverride 대신
          // 실행 시점의 최신 stage를 저장한다.
          stageAtRequest:
            currentStage,
          saveSlotId:
            requestSaveSlotId,
        };

        // v393: 실패 재시도 대기 중 새 요청이 합쳐져도
        // 이미 사용한 재시도 횟수를 되돌리지 않는다.
        if (!hadAutosaveWork) {
          autosaveRetryCountRef.current =
            0;
        }

        let requestGeneration =
          autosaveGenerationRef.current;

        const queueRun = (
          run,
          requestedDelayMs
        ) => {
          if (
            autosaveTimerRef.current
          ) {
            return false;
          }

          autosaveTimerRef.current =
            window.setTimeout(
              run,
              Math.max(
                1,
                Number.isFinite(
                  requestedDelayMs
                )
                  ? requestedDelayMs
                  : EVENT_AUTOSAVE_DELAY_MS
              )
            );

          return true;
        };

        const run = () => {
          // v393: 취소/로드/슬롯 전환 이전 세대의 callback이면
          // 새 예약 상태를 건드리지 않고 즉시 폐기한다.
          if (
            requestGeneration !==
            autosaveGenerationRef.current
          ) {
            return;
          }

          autosaveTimerRef.current =
            null;

          if (
            autosaveInProgressRef.current
          ) {
            queueRun(
              run,
              EVENT_AUTOSAVE_DELAY_MS
            );

            return;
          }

          const pendingRequest =
            pendingAutosaveRequestRef.current;

          pendingAutosaveRequestRef.current =
            null;

          if (!pendingRequest) {
            autosaveRetryCountRef.current =
              0;

            return;
          }

          const latestStage =
            getCanonicalCurrentStage();

          const pendingSaveSlotId =
            getStrictSaveSlotId(
              pendingRequest.saveSlotId
            );

          // v394: 예약 후 슬롯이 바뀌었다면 해당 요청은 폐기한다.
          // 새 슬롯의 현재 런타임을 옛 슬롯 또는 반대 방향으로 덮어쓰지 않는다.
          if (
            pendingSaveSlotId ===
              null ||
            pendingSaveSlotId !==
              activeSaveSlotRef.current ||
            deletedActiveSaveSlotRef.current ===
              pendingSaveSlotId
          ) {
            autosaveRetryCountRef.current =
              0;

            return;
          }

          const currentSurvival =
            normalizeSurvivalState(
              survivalRef.current
            );

          survivalRef.current =
            currentSurvival;

          if (
            latestStage ===
              "menu" ||
            currentSurvival
              .hp <= 0
          ) {
            autosaveRetryCountRef.current =
              0;

            return;
          }

          autosaveInProgressRef.current =
            true;

          let saved = false;

          try {
            const requestStage =
              normalizeAppStage(
                pendingRequest.stageAtRequest,
                latestStage
              );

            const stageChangedSinceRequest =
              requestStage !==
              latestStage;

            const safeStageOverride =
              stageChangedSinceRequest
                ? latestStage
                : normalizeAppStage(
                    pendingRequest.stageOverride,
                    latestStage
                  );

            saved =
              saveGame(
                safeStageOverride,
                pendingSaveSlotId
              );

            if (saved) {
              lastAutosaveAtRef.current =
                Date.now();

              autosaveRetryCountRef.current =
                0;

              showAutosaveIndicator(
                "saved"
              );
            }
          } finally {
            autosaveInProgressRef.current =
              false;
          }

          if (!saved) {
            const nextRetryCount =
              autosaveRetryCountRef.current +
              1;

            if (
              nextRetryCount <=
              AUTOSAVE_MAX_RETRIES
            ) {
              autosaveRetryCountRef.current =
                nextRetryCount;

              if (
                !pendingAutosaveRequestRef.current
              ) {
                pendingAutosaveRequestRef.current = {
                  stageOverride:
                    latestStage,
                  stageAtRequest:
                    latestStage,
                  saveSlotId:
                    pendingSaveSlotId,
                };
              }

              queueRun(
                run,
                AUTOSAVE_RETRY_DELAY_MS
              );

              return;
            }

            autosaveRetryCountRef.current =
              0;

            showAutosaveIndicator(
              "failed"
            );
          }

          if (
            pendingAutosaveRequestRef.current
          ) {
            queueRun(
              run,
              EVENT_AUTOSAVE_DELAY_MS
            );
          }
        };

        if (delayMs <= 0) {
          if (
            autosaveTimerRef.current
          ) {
            clearTimeout(
              autosaveTimerRef.current
            );

            autosaveTimerRef.current =
              null;

            // 기존 timer callback이 이미 큐에 들어갔을 수 있으므로
            // 즉시 실행되는 이번 요청만 새 세대로 승격한다.
            autosaveGenerationRef.current +=
              1;

            requestGeneration =
              autosaveGenerationRef.current;
          }

          run();
          return;
        }

        queueRun(
          run,
          delayMs
        );
      },
      [
        getCanonicalCurrentStage,
        saveGame,
        showAutosaveIndicator,
      ]
    );
  useEffect(() => {
    return () => {
      clearScheduledAutosave();

      if (
        autosaveIndicatorTimerRef.current
      ) {
        clearTimeout(
          autosaveIndicatorTimerRef.current
        );
      }
    };
  }, [
    clearScheduledAutosave,
  ]);

    useEffect(() => {
    writeSettings(
      runtimeSettings
    );
  }, [runtimeSettings]);

  useEffect(() => {
    const countsPlayTime =
      [
        "forest",
        "house",
        "chapter",
      ].includes(
        safeRenderedStage
      ) &&
      !paused &&
      !inventoryOpen &&
      !modalOverlayOpen &&
      !survivalGameOver &&
      document.visibilityState !==
        "hidden";

    if (
      !countsPlayTime
    ) {
      return undefined;
    }

    const interval =
      window.setInterval(
        () => {
          playTimeSecondsRef.current =
            normalizePlayTimeSeconds(
              playTimeSecondsRef.current
            ) + 1;
        },
        1000
      );

    return () => {
      window.clearInterval(
        interval
      );
    };
  }, [
    safeRenderedStage,
    paused,
    inventoryOpen,
    modalOverlayOpen,
    survivalGameOver,
  ]);

  useEffect(() => {
    const bgmId =
      STAGE_BGM[
        safeRenderedStage
      ];

    if (!bgmId) {
      stopBgm(350);

      return;
    }

    playBgm(
      bgmId,
      {
        loop: true,
        fadeMs: 700,
      }
    );
  }, [
    safeRenderedStage,
    playBgm,
    stopBgm,
  ]);

  useEffect(() => {
    function handleFullscreenChange() {
      const fullscreen =
        Boolean(
          document
            .fullscreenElement
        );

      setSettings(
        (previous) => {
          if (
            previous
              .fullscreen ===
            fullscreen
          ) {
            return previous;
          }

          return normalizeSettings({
            ...normalizeSettings(
              previous
            ),
            fullscreen,
          });
        }
      );
    }

    document.addEventListener(
      "fullscreenchange",
      handleFullscreenChange
    );

    return () => {
      document.removeEventListener(
        "fullscreenchange",
        handleFullscreenChange
      );
    };
  }, []);

  function updateSettings(
    patch
  ) {
    if (
      !patch ||
      typeof patch !==
        "object" ||
      Array.isArray(
        patch
      )
    ) {
      return false;
    }

    setSettings(
      (previous) =>
        normalizeSettings({
          ...normalizeSettings(
            previous
          ),
          ...patch,
        })
    );

    return true;
  }


  function resetSettingsToDefaults() {
    const defaults =
      normalizeSettings(
        DEFAULT_SETTINGS
      );

    setSettings(
      defaults
    );

    writeSettings(
      defaults
    );

    setSystemMessage(
      "설정을 기본값으로 되돌렸다."
    );

    return true;
  }

  async function toggleFullscreen() {
    try {
      if (
        document
          .fullscreenElement
      ) {
        await document
          .exitFullscreen();

        return;
      }

      await document
        .documentElement
        .requestFullscreen();
    } catch (error) {
      console.error(
        "전체화면 전환 실패:",
        error
      );

      setSystemMessage(
        "전체화면을 전환할 수 없다."
      );
    }
  }

  function collectCollectible(
    collectibleId,
    {
      autosave = true,
      showMessage = true,
    } = {}
  ) {
    if (
      !isCollectibleId(
        collectibleId
      )
    ) {
      return false;
    }

    const definition =
      COLLECTIBLE_DEFINITIONS[
        collectibleId
      ];

    if (
      !definition ||
      definition.id !==
        collectibleId ||
      typeof definition.name !==
        "string" ||
      definition.name.length ===
        0 ||
      typeof definition.group !==
        "string" ||
      !COLLECTIBLE_GROUPS[
        definition.group
      ]
    ) {
      return false;
    }

    const currentCollectibles =
      normalizeCollectibleState(
        collectiblesRef.current
      );

    if (
      hasCollectible(
        currentCollectibles,
        collectibleId
      )
    ) {
      collectiblesRef.current =
        currentCollectibles;

      setCollectibles(
        currentCollectibles
      );

      return false;
    }

    const next = {
      ...currentCollectibles,

      [collectibleId]:
        true,
    };

    collectiblesRef.current =
      next;

    setCollectibles(
      next
    );

    const nextGameFlags =
      synchronizeCollectibleCompletionFlags(
        next,
        gameFlagsRef.current
      );

    commitGameFlags(
      nextGameFlags
    );

    if (
      showMessage === true
    ) {
      const progress =
        getCollectibleProgress(
          next,
          definition.group
        );

      setSystemMessage(
        progress.complete
          ? `${definition.name} 획득 · ${progress.collected}/${progress.total} · 수집 완료`
          : `${definition.name} 획득 · ${progress.collected}/${progress.total}`
      );
    }

    if (
      autosave === true
    ) {
      scheduleAutosave({
        stageOverride:
          getCanonicalCurrentStage(),
      });
    }

    return true;
  }

  function ownsCollectible(
    collectibleId
  ) {
    return hasCollectible(
      collectiblesRef.current,
      collectibleId
    );
  }

  function collectibleGroupComplete(
    groupId
  ) {
    return hasCompleteCollectibleGroup(
      collectiblesRef.current,
      groupId
    );
  }

  useEffect(() => {
    collectibleApiRef.current = {
      collect:
        collectCollectible,

      has:
        ownsCollectible,

      groupComplete:
        collectibleGroupComplete,

      getProgress:
        (groupId) =>
          getCollectibleProgress(
            collectiblesRef.current,
            groupId
          ),
    };
  });

  function resetGameState() {
    clearScheduledAutosave();

    deletedActiveSaveSlotRef.current =
      null;

    playTimeSecondsRef.current =
      0;

    setInventory([]);
    setCollectedItems({});
    setCollectibles({});
    commitDoorStates({});
    commitGameFlags({});
    commitPlayerPositions({});

    commitChapterMap(
      "chapter1",
      null,
      {
        allowNullMap: true,
        chapterFallback:
          "chapter1",
      }
    );

    commitChapterProgress({});

    commitEndingRecords({});

    commitActiveEndingId(
      null
    );

    commitHiddenUnlocks({});

    setNewlyUnlockedHiddenIds(
      []
    );

    setPaused(false);
    setSettingsOpen(false);
    setInventoryOpen(false);
    setCombineFirstItem(null);
    setSystemMessage("");
    setDamageFeedback(null);
    setAutosaveIndicator(null);

    if (
      autosaveIndicatorTimerRef.current
    ) {
      clearTimeout(
        autosaveIndicatorTimerRef.current
      );

      autosaveIndicatorTimerRef.current =
        null;
    }

    if (
      damageFeedbackTimerRef.current
    ) {
      clearTimeout(
        damageFeedbackTimerRef.current
      );

      damageFeedbackTimerRef.current =
        null;
    }

    const freshSurvival =
      normalizeSurvivalState(
        DEFAULT_SURVIVAL_STATE
      );

    commitSurvival(
      freshSurvival
    );

    inventoryRef.current = [];
    collectedItemsRef.current = {};
    collectiblesRef.current = {};
  }

  function beginNewGame() {
    clearScheduledAutosave();

    resetGameState();

    setSaveLoadMode(
      null
    );

    setNewGameConfirmOpen(
      false
    );

    commitStage(
      "warning",
      "warning"
    );
  }

  function requestNewGame() {
    if (
      hasSave
    ) {
      setNewGameConfirmOpen(
        true
      );

      return;
    }

    beginNewGame();
  }

  function cancelNewGame() {
    setNewGameConfirmOpen(
      false
    );
  }

  function captureLoadRuntimeSnapshot() {
    const snapshotChapterId =
      normalizeCurrentChapterId(
        currentChapterIdRef.current,
        "chapter1"
      );

    const rawSnapshotMapId =
      currentMapIdRef.current;

    const snapshotMapId =
      rawSnapshotMapId === null ||
      rawSnapshotMapId === undefined
        ? null
        : normalizeCurrentMapId(
            snapshotChapterId,
            rawSnapshotMapId
          );

    return {
      stage:
        getCanonicalCurrentStage(),
      inventory:
        normalizeRuntimeInventory(
          inventoryRef.current,
          {
            includeDevelopment:
              ENABLE_DEV_ITEMS,
          }
        ),
      collectedItems:
        normalizeCollectedItemsRecord(
          collectedItemsRef.current
        ),
      collectibles:
        normalizeCollectibleState(
          collectiblesRef.current
        ),
      doorStates:
        normalizeDoorStatesRecord(
          doorStatesRef.current
        ),
      gameFlags:
        normalizeGameFlagsRecord(
          gameFlagsRef.current
        ),
      playerPositions:
        normalizePlayerPositionsRecord(
          playerPositionsRef.current
        ),
      currentChapterId:
        snapshotChapterId,
      currentMapId:
        snapshotMapId,
      chapterProgress:
        normalizeChapterProgressRecord(
          chapterProgressRef.current
        ),
      endingRecords:
        normalizeEndingRecords(
          endingRecordsRef.current
        ),
      activeEndingId:
        normalizeActiveEndingId(
          activeEndingIdRef.current
        ),
      hiddenUnlocks:
        normalizeHiddenUnlockRecords(
          hiddenUnlocksRef.current
        ),
      newlyUnlockedHiddenIds:
        normalizeNewlyUnlockedHiddenIds(
          newlyUnlockedHiddenIds
        ),
      survival:
        normalizeSurvivalState(
          survivalRef.current
        ),
      playTimeSeconds:
        normalizePlayTimeSeconds(
          playTimeSecondsRef.current
        ),
      activeSaveSlot:
        normalizeSaveSlotId(
          activeSaveSlotRef.current,
          1
        ),
      deletedActiveSaveSlot:
        deletedActiveSaveSlotRef.current,
      pendingAutosaveRequest:
        pendingAutosaveRequestRef.current
          ? {
              ...pendingAutosaveRequestRef.current,
            }
          : null,
      autosaveWasScheduled:
        autosaveTimerRef.current !==
        null,
      autosaveRetryCount:
        Math.max(
          0,
          Number(
            autosaveRetryCountRef.current
          ) || 0
        ),
    };
  }

  function restoreLoadRuntimeSnapshot(
    snapshot
  ) {
    if (
      !snapshot ||
      typeof snapshot !==
        "object" ||
      Array.isArray(snapshot)
    ) {
      return false;
    }

    activeSaveSlotRef.current =
      snapshot.activeSaveSlot;

    setActiveSaveSlot(
      snapshot.activeSaveSlot
    );

    deletedActiveSaveSlotRef.current =
      snapshot.deletedActiveSaveSlot ??
      null;

    playTimeSecondsRef.current =
      snapshot.playTimeSeconds;

    inventoryRef.current =
      snapshot.inventory;

    collectedItemsRef.current =
      snapshot.collectedItems;

    collectiblesRef.current =
      snapshot.collectibles;

    setInventory(
      snapshot.inventory
    );

    setCollectedItems(
      snapshot.collectedItems
    );

    setCollectibles(
      snapshot.collectibles
    );

    commitDoorStates(
      snapshot.doorStates
    );

    commitGameFlags(
      snapshot.gameFlags
    );

    commitPlayerPositions(
      snapshot.playerPositions
    );

    commitChapterMap(
      snapshot.currentChapterId,
      snapshot.currentMapId,
      {
        allowNullMap:
          snapshot.currentMapId ===
          null,
        chapterFallback:
          snapshot.currentChapterId ??
          "chapter1",
      }
    );

    commitChapterProgress(
      snapshot.chapterProgress
    );

    commitEndingRecords(
      snapshot.endingRecords
    );

    commitActiveEndingId(
      snapshot.activeEndingId
    );

    commitHiddenUnlocks(
      snapshot.hiddenUnlocks
    );

    setNewlyUnlockedHiddenIds(
      snapshot.newlyUnlockedHiddenIds
    );

    commitSurvival(
      snapshot.survival
    );

    commitStage(
      snapshot.stage,
      "warning"
    );

    return true;
  }

  function continueGame(
    slotId =
      activeSaveSlotRef.current
  ) {
    const normalizedSlotId =
      getStrictSaveSlotId(
        slotId
      );

    // v433: 손상된 활성 슬롯을 1번 슬롯 불러오기로 바꾸지 않는다.
    if (normalizedSlotId === null) {
      setSystemMessage(
        "유효하지 않은 활성 저장 슬롯은 불러올 수 없다."
      );

      return false;
    }

    const save =
      readSave(
        normalizedSlotId
      );

    if (!save) {
      refreshSaveSlots();

      setSystemMessage(
        "불러올 저장 데이터가 없다."
      );

      return false;
    }

    let loadedInventory =
      normalizeSavedInventory(
        save.inventory,
        {
          includeDevelopment:
            ENABLE_DEV_ITEMS,
        }
      );

    const loadedCollected =
      normalizeCollectedItemsRecord(
        save.collectedItems
      );

    const loadedCollectibles =
      normalizeCollectibleState(
        save.collectibles
      );

    const migratedCollectibles = {
      ...loadedCollectibles,
    };

    for (
      const item
      of loadedInventory
    ) {
      const linkedCollectibleId =
        getItemCollectibleId(
          item
        );

      if (
        linkedCollectibleId
      ) {
        migratedCollectibles[
          linkedCollectibleId
        ] = true;
      }
    }

    const loadedDoors =
      normalizeDoorStatesRecord(
        save.doorStates
      );

    const loadedFlags =
      normalizeGameFlagsRecord(
        save.gameFlags
      );

    let migratedFlags =
      synchronizeCollectibleCompletionFlags(
        migratedCollectibles,
        loadedFlags
      );

    const loadedPositions =
      normalizePlayerPositionsRecord(
        save.playerPositions
      );

    const loadedChapterId =
      normalizeCurrentChapterId(
        save.currentChapterId
      );

    const loadedMapId =
      normalizeCurrentMapId(
        loadedChapterId,
        save.currentMapId
      );

    const loadedChapterProgress =
      normalizeChapterProgressRecord(
        save.chapterProgress
      );

    for (
      const [
        completedChapterId,
        progress
      ]
      of Object.entries(
        loadedChapterProgress
      )
    ) {
      if (
        progress?.completed !==
          true
      ) {
        continue;
      }

      const chapterDefinition =
        getChapterDefinition(
          completedChapterId
        );

      const completeFlag =
        chapterDefinition
          ?.completeFlag;

      if (
        !isValidMapIdentifier(
          completeFlag
        )
      ) {
        continue;
      }

      if (
        migratedFlags[
          completeFlag
        ] === true
      ) {
        continue;
      }

      migratedFlags = {
        ...migratedFlags,

        [completeFlag]:
          true,
      };
    }

    const installedItemReconciliation =
      reconcileInstalledConsumedItems(
        loadedInventory,
        migratedFlags
      );

    loadedInventory =
      installedItemReconciliation
        .inventory;

    const installedItemMigrationChanged =
      installedItemReconciliation
        .changed === true;

    let loadedEndingRecords =
      normalizeEndingRecords(
        save.endingRecords
      );

    const loadedEndingId =
      normalizeActiveEndingId(
        save.activeEndingId
      );

    let endingRecordMigrationChanged =
      false;

    if (loadedEndingId) {
      const existingEndingRecord =
        loadedEndingRecords[
          loadedEndingId
        ];

      if (
        existingEndingRecord
          ?.seen !== true
      ) {
        const fallbackSeenAt =
          typeof existingEndingRecord
            ?.seenAt ===
            "string" &&
          existingEndingRecord
            .seenAt.length > 0
            ? existingEndingRecord
                .seenAt
            : (
                typeof save.savedAt ===
                  "string" &&
                save.savedAt.length >
                  0
                  ? save.savedAt
                  : new Date()
                      .toISOString()
              );

        loadedEndingRecords = {
          ...loadedEndingRecords,

          [loadedEndingId]: {
            seen: true,
            seenAt:
              fallbackSeenAt,
          },
        };

        endingRecordMigrationChanged =
          true;
      }
    }

    const loadedHiddenUnlocks =
      normalizeHiddenUnlockRecords(
        save.hiddenUnlocks
      );

    const loadedSurvival =
      normalizeSurvivalState(
        save.survival
      );

    const loadedPlayTimeSeconds =
      normalizePlayTimeSeconds(
        save.playTimeSeconds
      );

    // v390: 로드 후보의 화면/맵 일관성까지 먼저 계산한 뒤
    // 활성 슬롯과 런타임 상태를 커밋한다.
    const migratedStage =
      save.stage ===
        "chapterTitle"
        ? "chapterTitle"
        : save.stage ===
            "chapter"
          ? "chapter"
          : save.stage;

    let loadedStage =
      normalizeAppStage(
        migratedStage,
        "warning"
      );

    let stageConsistencyMigrationChanged =
      false;

    if (
      loadedStage ===
        "chapter" &&
      !loadedMapId
    ) {
      loadedStage =
        "chapterTitle";

      stageConsistencyMigrationChanged =
        true;
    }

    if (
      loadedStage ===
        "ending" &&
      !loadedEndingId
    ) {
      loadedStage =
        loadedMapId
          ? "chapter"
          : "chapterTitle";

      stageConsistencyMigrationChanged =
        true;
    }

    const chapterCompletionMigrationChanged =
      Object.keys(
        migratedFlags
      ).some(
        (flagId) =>
          migratedFlags[
            flagId
          ] !==
          loadedFlags[
            flagId
          ]
      );

    const loadRuntimeSnapshot =
      captureLoadRuntimeSnapshot();

    let hiddenUnlockMigrationChanged =
      false;

    // v391: 검증이 끝난 뒤에만 기존 자동저장을 취소한다.
    // 로드 적용 중 예외가 발생하면 아래 스냅샷으로 런타임을 복구한다.
    // v392: 롤백 시 기존 자동저장을 즉시 실행하지 않고
    // 복구 렌더/refs가 안정된 뒤 다시 예약한다.
    clearScheduledAutosave();

    try {
      deletedActiveSaveSlotRef.current =
        null;

      activeSaveSlotRef.current =
        normalizedSlotId;

      setActiveSaveSlot(
        normalizedSlotId
      );

      playTimeSecondsRef.current =
        loadedPlayTimeSeconds;

      setInventory(
        loadedInventory
      );

      setCollectedItems(
        loadedCollected
      );

      setCollectibles(
        migratedCollectibles
      );

      setNewlyUnlockedHiddenIds(
        []
      );

      inventoryRef.current =
        loadedInventory;

      collectedItemsRef.current =
        loadedCollected;

      collectiblesRef.current =
        migratedCollectibles;

      commitDoorStates(
        loadedDoors
      );

      commitGameFlags(
        migratedFlags
      );

      commitPlayerPositions(
        loadedPositions
      );

      commitChapterMap(
        loadedChapterId,
        loadedMapId,
        {
          allowNullMap:
            loadedMapId === null,
          chapterFallback:
            "chapter1",
        }
      );

      commitChapterProgress(
        loadedChapterProgress
      );

      commitEndingRecords(
        loadedEndingRecords
      );

      commitActiveEndingId(
        loadedEndingId
      );

      commitHiddenUnlocks(
        loadedHiddenUnlocks
      );

      commitSurvival(
        loadedSurvival
      );

      const reconciledHiddenUnlocksBefore =
        normalizeHiddenUnlockRecords(
          hiddenUnlocksRef.current
        );

      const recoveredHiddenUnlocks =
        evaluateHiddenUnlocks(
          loadedEndingRecords,
          {
            suppressPresentation:
              true,
          }
        );

      const reconciledHiddenUnlocksAfter =
        normalizeHiddenUnlockRecords(
          hiddenUnlocksRef.current
        );

      hiddenUnlockMigrationChanged =
        recoveredHiddenUnlocks.length >
          0 ||
        Object.keys(
          reconciledHiddenUnlocksAfter
        ).some(
          (hiddenId) =>
            reconciledHiddenUnlocksAfter[
              hiddenId
            ]?.unlocked ===
              true &&
            reconciledHiddenUnlocksBefore[
              hiddenId
            ]?.unlocked !==
              true
        );

      commitStage(
        loadedStage,
        "warning"
      );
    } catch (error) {
      console.error(
        "저장 데이터 런타임 적용 실패:",
        error
      );

      restoreLoadRuntimeSnapshot(
        loadRuntimeSnapshot
      );

      const rollbackAutosaveRequest =
        loadRuntimeSnapshot
          .pendingAutosaveRequest;

      const shouldRestoreRollbackAutosave =
        Boolean(
          rollbackAutosaveRequest
        ) &&
        loadRuntimeSnapshot
          .autosaveWasScheduled ===
          true &&
        deletedActiveSaveSlotRef.current !==
          activeSaveSlotRef.current;

      if (
        shouldRestoreRollbackAutosave
      ) {
        const rollbackAutosaveDelayMs =
          loadRuntimeSnapshot
            .autosaveRetryCount > 0
            ? AUTOSAVE_RETRY_DELAY_MS
            : LOAD_ROLLBACK_AUTOSAVE_DELAY_MS;

        scheduleAutosave({
          stageOverride:
            rollbackAutosaveRequest
              .stageOverride,
          delayMs:
            rollbackAutosaveDelayMs,
        });
      }

      setSystemMessage(
        "저장 데이터를 적용하지 못했다. 현재 진행 상태를 유지했다."
      );

      return false;
    }

    setSaveLoadMode(
      null
    );

    setPaused(false);
    setSettingsOpen(false);
    setInventoryOpen(false);
    setCombineFirstItem(null);
    setEnemyLure(null);
    setDamageFeedback(null);
    setAutosaveIndicator(null);

    if (
      autosaveIndicatorTimerRef.current
    ) {
      clearTimeout(
        autosaveIndicatorTimerRef.current
      );

      autosaveIndicatorTimerRef.current =
        null;
    }

    if (
      damageFeedbackTimerRef.current
    ) {
      clearTimeout(
        damageFeedbackTimerRef.current
      );

      damageFeedbackTimerRef.current =
        null;
    }

    if (
      chapterCompletionMigrationChanged ||
      installedItemMigrationChanged ||
      endingRecordMigrationChanged ||
      hiddenUnlockMigrationChanged ||
      stageConsistencyMigrationChanged
    ) {
      scheduleAutosave({
        stageOverride:
          loadedStage,
        delayMs: 0,
      });
    }

    return true;
  }

  function refreshSaveSlots(
    {
      preferredActiveSlotId = null,
    } = {}
  ) {
    const summaries =
      getAllSaveSlotSummaries();

    setSaveSlotSummaries(
      summaries
    );

    const anySave =
      summaries.some(
        (slot) =>
          slot.exists
      );

    setHasSave(
      anySave
    );

    const hasPreferredSlot =
      Number.isInteger(
        Number(
          preferredActiveSlotId
        )
      );

    if (hasPreferredSlot) {
      const safePreferredSlotId =
        normalizeSaveSlotId(
          preferredActiveSlotId,
          activeSaveSlotRef.current
        );

      activeSaveSlotRef.current =
        safePreferredSlotId;

      setActiveSaveSlot(
        safePreferredSlotId
      );

      return summaries;
    }

    if (!anySave) {
      activeSaveSlotRef.current =
        1;

      setActiveSaveSlot(
        1
      );

      return summaries;
    }

    const currentSlotExists =
      summaries.some(
        (slot) =>
          slot.slotId ===
            activeSaveSlotRef.current &&
          slot.exists
      );

    if (
      !currentSlotExists
    ) {
      const recentSlotId =
        getMostRecentSaveSlotId(
          summaries
        );

      activeSaveSlotRef.current =
        recentSlotId;

      setActiveSaveSlot(
        recentSlotId
      );
    }

    return summaries;
  }

  function openSaveLoad(
    mode
  ) {
    refreshSaveSlots();

    setSaveLoadMode(
      mode === "save"
        ? "save"
        : "load"
    );
  }

  function saveToSlot(
    slotId
  ) {
    const previousActiveSlotId =
      activeSaveSlotRef.current;

    const normalizedSlotId =
      getStrictSaveSlotId(
        slotId
      );

    // v432: 잘못된 UI 입력을 현재 슬롯 저장으로 바꾸지 않는다.
    if (normalizedSlotId === null) {
      setSystemMessage(
        "유효하지 않은 저장 슬롯이다."
      );

      return false;
    }

    clearScheduledAutosave();

    const result =
      saveGame(
        undefined,
        normalizedSlotId
      );

    if (result) {
      deletedActiveSaveSlotRef.current =
        null;

      activeSaveSlotRef.current =
        normalizedSlotId;

      setActiveSaveSlot(
        normalizedSlotId
      );

      refreshSaveSlots({
        preferredActiveSlotId:
          normalizedSlotId,
      });

      return true;
    }

    refreshSaveSlots({
      preferredActiveSlotId:
        previousActiveSlotId,
    });

    return false;
  }

  function loadFromSlot(
    slotId
  ) {
    const normalizedSlotId =
      getStrictSaveSlotId(
        slotId
      );

    if (normalizedSlotId === null) {
      setSystemMessage(
        "유효하지 않은 불러오기 슬롯이다."
      );

      return false;
    }

    return continueGame(
      normalizedSlotId
    );
  }

  function deleteSaveSlot(
    slotId
  ) {
    const normalizedSlotId =
      getStrictSaveSlotId(
        slotId
      );

    if (normalizedSlotId === null) {
      setSystemMessage(
        "유효하지 않은 삭제 슬롯이다."
      );

      return false;
    }

    const deletingActiveSlot =
      normalizedSlotId ===
      activeSaveSlotRef.current;

    clearScheduledAutosave();

    const deleted =
      deleteSave(
        normalizedSlotId
      );

    if (!deleted) {
      setSystemMessage(
        `저장 슬롯 ${normalizedSlotId} 삭제에 실패했다.`
      );

      refreshSaveSlots();

      return false;
    }

    if (deletingActiveSlot) {
      deletedActiveSaveSlotRef.current =
        normalizedSlotId;
    }

    refreshSaveSlots({
      preferredActiveSlotId:
        deletingActiveSlot
          ? normalizedSlotId
          : null,
    });

    setSystemMessage(
      deletingActiveSlot
        ? `저장 슬롯 ${normalizedSlotId}을 삭제했다. 다른 슬롯에 직접 저장하기 전까지 자동저장이 중지된다.`
        : `저장 슬롯 ${normalizedSlotId}을 삭제했다.`
    );

    return true;
  }


  function collectItem(
    pickupId,
    item
  ) {
    const itemId =
      getInventoryEntryId(
        item
      );

    if (
      !isValidMapIdentifier(
        pickupId
      ) ||
      !itemId
    ) {
      return false;
    }

    const currentCollectedItems =
      normalizeCollectedItemsRecord(
        collectedItemsRef.current
      );

    if (
      currentCollectedItems[
        pickupId
      ] === true
    ) {
      collectedItemsRef.current =
        currentCollectedItems;

      setCollectedItems(
        currentCollectedItems
      );

      const existingCanonicalItem =
        getItemDefinition(
          itemId,
          {
            includeDevelopment:
              ENABLE_DEV_ITEMS,
          }
        );

      const existingLinkedCollectibleId =
        existingCanonicalItem
          ? getItemCollectibleId(
              existingCanonicalItem
            )
          : null;

      if (
        existingLinkedCollectibleId &&
        isCollectibleId(
          existingLinkedCollectibleId
        )
      ) {
        const currentCollectibles =
          normalizeCollectibleState(
            collectiblesRef.current
          );

        if (
          currentCollectibles[
            existingLinkedCollectibleId
          ] !== true
        ) {
          const repairedCollectibles = {
            ...currentCollectibles,

            [existingLinkedCollectibleId]:
              true,
          };

          collectiblesRef.current =
            repairedCollectibles;

          setCollectibles(
            repairedCollectibles
          );

          const repairedGameFlags =
            synchronizeCollectibleCompletionFlags(
              repairedCollectibles,
              gameFlagsRef.current
            );

          commitGameFlags(
            repairedGameFlags
          );

          scheduleAutosave({
            stageOverride:
              getCanonicalCurrentStage(),
          });

          return true;
        }
      }

      return false;
    }

    const canonicalItem =
      getItemDefinition(
        itemId,
        {
          includeDevelopment:
            ENABLE_DEV_ITEMS,
        }
      );

    if (!canonicalItem) {
      return false;
    }

    const currentInventory =
      normalizeRuntimeInventory(
        inventoryRef.current,
        {
          includeDevelopment:
            ENABLE_DEV_ITEMS,
        }
      );

    const currentCollectibles =
      normalizeCollectibleState(
        collectiblesRef.current
      );

    const linkedCollectibleId =
      getItemCollectibleId(
        canonicalItem
      );

    if (linkedCollectibleId) {
      const linkedDefinition =
        COLLECTIBLE_DEFINITIONS[
          linkedCollectibleId
        ];

      if (
        !isCollectibleId(
          linkedCollectibleId
        ) ||
        !linkedDefinition ||
        linkedDefinition.id !==
          linkedCollectibleId ||
        typeof linkedDefinition.group !==
          "string" ||
        !COLLECTIBLE_GROUPS[
          linkedDefinition.group
        ]
      ) {
        return false;
      }
    }

    const nextCollected = {
      ...currentCollectedItems,

      [pickupId]:
        true,
    };

    const alreadyOwned =
      inventoryHasItem(
        currentInventory,
        canonicalItem.id
      );

    const nextInventory =
      alreadyOwned
        ? currentInventory
        : [
            ...currentInventory,
            canonicalItem,
          ];

    const nextCollectibles =
      linkedCollectibleId
        ? {
            ...currentCollectibles,

            [linkedCollectibleId]:
              true,
          }
        : currentCollectibles;

    const nextGameFlags =
      linkedCollectibleId
        ? synchronizeCollectibleCompletionFlags(
            nextCollectibles,
            gameFlagsRef.current
          )
        : normalizeGameFlagsRecord(
            gameFlagsRef.current
          );

    collectedItemsRef.current =
      nextCollected;

    inventoryRef.current =
      nextInventory;

    collectiblesRef.current =
      nextCollectibles;

    setCollectedItems(
      nextCollected
    );

    setInventory(
      nextInventory
    );

    setCollectibles(
      nextCollectibles
    );

    commitGameFlags(
      nextGameFlags
    );

    scheduleAutosave({
      stageOverride:
        getCanonicalCurrentStage(),
    });

    return true;
  }

  function openDoor(
    doorId
  ) {
    if (
      !isValidMapIdentifier(
        doorId
      )
    ) {
      return false;
    }

    const currentDoorStates =
      normalizeDoorStatesRecord(
        doorStatesRef.current
      );

    if (
      currentDoorStates[
        doorId
      ]?.opened === true
    ) {
      commitDoorStates(
        currentDoorStates
      );

      return false;
    }

    const currentDoorState =
      currentDoorStates[
        doorId
      ];

    const next = {
      ...currentDoorStates,

      [doorId]: {
        ...(
          currentDoorState &&
          typeof currentDoorState ===
            "object" &&
          !Array.isArray(
            currentDoorState
          )
            ? currentDoorState
            : {}
        ),

        opened:
          true,
      },
    };

    commitDoorStates(
      next
    );

    scheduleAutosave({
      stageOverride:
        getCanonicalCurrentStage(),
    });

    return true;
  }

  function setFlag(
    flagName,
    value
  ) {
    if (
      !isValidMapIdentifier(
        flagName
      ) ||
      !isValidGameFlagValue(
        value
      )
    ) {
      return false;
    }

    const currentFlags =
      normalizeGameFlagsRecord(
        gameFlagsRef.current
      );

    if (
      currentFlags[
        flagName
      ] === value
    ) {
      commitGameFlags(
        currentFlags
      );

      return false;
    }

    const next = {
      ...currentFlags,

      [flagName]:
        value,
    };

    commitGameFlags(
      next
    );

    return true;
  }

  function setFlags(
    entries
  ) {
    if (
      !Array.isArray(
        entries
      )
    ) {
      return false;
    }

    const currentFlags =
      normalizeGameFlagsRecord(
        gameFlagsRef.current
      );

    if (
      entries.length === 0
    ) {
      commitGameFlags(
        currentFlags
      );

      return true;
    }

    const normalizedEntries = [];

    for (
      const entry
      of entries
    ) {
      if (
        !entry ||
        typeof entry !==
          "object" ||
        Array.isArray(
          entry
        ) ||
        !isValidMapIdentifier(
          entry.id
        ) ||
        !isValidGameFlagValue(
          entry.value
        )
      ) {
        return false;
      }

      normalizedEntries.push({
        id:
          entry.id,
        value:
          entry.value,
      });
    }

    const next = {
      ...currentFlags,
    };

    let changed = false;

    for (
      const entry
      of normalizedEntries
    ) {
      if (
        next[
          entry.id
        ] === entry.value
      ) {
        continue;
      }

      next[
        entry.id
      ] = entry.value;

      changed = true;
    }

    commitGameFlags(
      next
    );

    return true;
  }

  function removeInventoryItem(
    itemId
  ) {
    if (
      !isValidMapIdentifier(
        itemId
      )
    ) {
      return false;
    }

    const currentInventory =
      normalizeRuntimeInventory(
        inventoryRef.current,
        {
          includeDevelopment:
            ENABLE_DEV_ITEMS,
        }
      );

    const next =
      currentInventory.filter(
        (item) =>
          item.id !==
          itemId
      );

    if (
      next.length ===
      currentInventory.length
    ) {
      inventoryRef.current =
        currentInventory;

      setInventory(
        currentInventory
      );

      return false;
    }

    inventoryRef.current =
      next;

    setInventory(
      next
    );

    return true;
  }

  function installInventoryItem({
    requiredItem,
    installedFlag,
    consumeItem = true,
  } = {}) {
    if (
      !isValidMapIdentifier(
        requiredItem
      ) ||
      !isValidMapIdentifier(
        installedFlag
      )
    ) {
      return {
        success: false,
        reason:
          "invalidData",
      };
    }

    const currentInventory =
      normalizeRuntimeInventory(
        inventoryRef.current,
        {
          includeDevelopment:
            ENABLE_DEV_ITEMS,
        }
      );

    const currentFlags =
      normalizeGameFlagsRecord(
        gameFlagsRef.current
      );

    if (
      currentFlags[
        installedFlag
      ] === true
    ) {
      const staleConsumedItemPresent =
        consumeItem === true &&
        inventoryHasItem(
          currentInventory,
          requiredItem
        );

      const repairedInventory =
        staleConsumedItemPresent
          ? currentInventory.filter(
              (item) =>
                item.id !==
                requiredItem
            )
          : currentInventory;

      inventoryRef.current =
        repairedInventory;

      commitGameFlags(
        currentFlags
      );

      setInventory(
        repairedInventory
      );

      if (
        staleConsumedItemPresent
      ) {
        scheduleAutosave({
          stageOverride:
            getCanonicalCurrentStage(),
        });
      }

      return {
        success: false,
        reason:
          "alreadyInstalled",
        requiredItem,
        installedFlag,
        consumed:
          staleConsumedItemPresent,
        repaired:
          staleConsumedItemPresent,
      };
    }

    const hasRequiredItem =
      inventoryHasItem(
        currentInventory,
        requiredItem
      );

    if (!hasRequiredItem) {
      inventoryRef.current =
        currentInventory;

      commitGameFlags(
        currentFlags
      );

      setInventory(
        currentInventory
      );

      return {
        success: false,
        reason:
          "missingItem",
        requiredItem,
        installedFlag,
        consumed: false,
      };
    }

    const nextFlags = {
      ...currentFlags,

      [installedFlag]:
        true,
    };

    const nextInventory =
      consumeItem
        ? currentInventory.filter(
            (item) =>
              item.id !==
              requiredItem
          )
        : currentInventory;

    commitGameFlags(
      nextFlags
    );

    inventoryRef.current =
      nextInventory;

    setInventory(
      nextInventory
    );

    scheduleAutosave({
      stageOverride:
        getCanonicalCurrentStage(),
    });

    return {
      success: true,
      reason: "installed",
      requiredItem,
      installedFlag,
      consumed:
        consumeItem === true,
    };
  }

  function ensureDevDoorHandle() {
    const itemId =
      "dev_door_handle";

    const currentInventory =
      normalizeRuntimeInventory(
        inventoryRef.current,
        {
          includeDevelopment: true,
        }
      );

    if (
      inventoryHasItem(
        currentInventory,
        itemId
      )
    ) {
      inventoryRef.current =
        currentInventory;

      setInventory(
        currentInventory
      );

      return;
    }

    const item =
      getItemDefinition(
        itemId,
        {
          includeDevelopment: true,
        }
      );

    if (!item) {
      inventoryRef.current =
        currentInventory;

      setInventory(
        currentInventory
      );

      return;
    }

    const next = [
      ...currentInventory,
      item,
    ];

    inventoryRef.current =
      next;

    setInventory(next);
  }


  function ensureDevEnemyLure() {
    const itemId =
      "dev_enemy_lure";

    const currentInventory =
      normalizeRuntimeInventory(
        inventoryRef.current,
        {
          includeDevelopment: true,
        }
      );

    if (
      inventoryHasItem(
        currentInventory,
        itemId
      )
    ) {
      inventoryRef.current =
        currentInventory;

      setInventory(
        currentInventory
      );

      return;
    }

    const item =
      getItemDefinition(
        itemId,
        {
          includeDevelopment: true,
        }
      );

    if (!item) {
      inventoryRef.current =
        currentInventory;

      setInventory(
        currentInventory
      );

      return;
    }

    const next = [
      ...currentInventory,
      item,
    ];

    inventoryRef.current =
      next;

    setInventory(next);
  }


  function ensureDevBattery() {
    const itemId =
      "dev_flashlight_battery";

    const currentInventory =
      normalizeRuntimeInventory(
        inventoryRef.current,
        {
          includeDevelopment: true,
        }
      );

    if (
      inventoryHasItem(
        currentInventory,
        itemId
      )
    ) {
      inventoryRef.current =
        currentInventory;

      setInventory(
        currentInventory
      );

      return;
    }

    const item =
      getItemDefinition(
        itemId,
        {
          includeDevelopment: true,
        }
      );

    if (!item) {
      inventoryRef.current =
        currentInventory;

      setInventory(
        currentInventory
      );

      return;
    }

    const next = [
      ...currentInventory,
      item,
    ];

    inventoryRef.current =
      next;

    setInventory(next);
  }


  function updateSurvival(
    updater
  ) {
    const previous =
      normalizeSurvivalState(
        survivalRef.current
      );

    const candidate =
      typeof updater ===
      "function"
        ? updater(
            previous
          )
        : {
            ...previous,
            ...(
              updater &&
              typeof updater ===
                "object"
                ? updater
                : {}
            ),
          };

    const next =
      normalizeSurvivalState(
        candidate
      );

    const changed =
      previous.hp !==
        next.hp ||
      previous.sanity !==
        next.sanity ||
      previous.battery !==
        next.battery ||
      previous.flashlightOn !==
        next.flashlightOn;

    if (!changed) {
      return false;
    }

    commitSurvival(
      next
    );

    return true;
  }

  function applyHealthChange(
    amount
  ) {
    return updateSurvival(
      (previous) =>
        changeSurvivalValue(
          previous,
          "hp",
          amount
        )
    );
  }

  function applySanityChange(
    amount
  ) {
    return updateSurvival(
      (previous) =>
        changeSurvivalValue(
          previous,
          "sanity",
          amount
        )
    );
  }

  function applyBatteryChange(
    amount
  ) {
    return updateSurvival(
      (previous) =>
        changeSurvivalValue(
          previous,
          "battery",
          amount
        )
    );
  }

  function toggleFlashlight() {
    return updateSurvival(
      (previous) => {
        if (
          !previous
            .flashlightOn &&
          previous.battery <= 0
        ) {
          setSystemMessage(
            "배터리가 없다."
          );

          return previous;
        }

        return {
          ...previous,

          flashlightOn:
            !previous
              .flashlightOn,
        };
      }
    );
  }


  function applyItemEffects(
    item,
    {
      commit = true,
    } = {}
  ) {
    const effects =
      getItemEffects(item);

    if (
      effects.length === 0
    ) {
      return {
        applied: false,
        changed: false,
        nextSurvival: null,
      };
    }

    const previous =
      normalizeSurvivalState(
        survivalRef.current
      );

    let next = {
      ...previous,
    };

    let changed = false;

    for (
      const effect
      of effects
    ) {
      if (
        effect.type ===
        ITEM_EFFECT_TYPES.HEALTH
      ) {
        const value =
          clampSurvivalValue(
            "hp",
            next.hp +
              effect.amount
          );

        if (
          value !== next.hp
        ) {
          changed = true;
          next.hp = value;
        }

        continue;
      }

      if (
        effect.type ===
        ITEM_EFFECT_TYPES.SANITY
      ) {
        const value =
          clampSurvivalValue(
            "sanity",
            next.sanity +
              effect.amount
          );

        if (
          value !== next.sanity
        ) {
          changed = true;
          next.sanity =
            value;
        }

        continue;
      }

      if (
        effect.type ===
        ITEM_EFFECT_TYPES.BATTERY
      ) {
        const value =
          clampSurvivalValue(
            "battery",
            next.battery +
              effect.amount
          );

        if (
          value !==
          next.battery
        ) {
          changed = true;
          next.battery =
            value;
        }
      }
    }

    if (!changed) {
      return {
        applied: true,
        changed: false,
        nextSurvival:
          previous,
      };
    }

    next =
      normalizeSurvivalState(
        next
      );

    if (commit) {
      commitSurvival(
        next
      );
    }

    return {
      applied: true,
      changed: true,
      nextSurvival:
        next,
    };
  }

  function useItem(item) {
    const itemId =
      getInventoryEntryId(
        item
      );

    if (!itemId) {
      setSystemMessage(
        "잘못된 아이템 데이터다."
      );

      return;
    }

    const inventoryActionId =
      `use:${itemId}`;

    if (
      !lockInventoryAction(
        inventoryActionId,
        300
      )
    ) {
      return;
    }

    const canonicalItem =
      getItemDefinition(
        itemId,
        {
          includeDevelopment:
            ENABLE_DEV_ITEMS,
        }
      );

    if (!canonicalItem) {
      setSystemMessage(
        "등록되지 않은 아이템이다."
      );

      return;
    }

    if (
      canonicalItem.developmentOnly &&
      !ENABLE_DEV_ITEMS
    ) {
      setSystemMessage(
        "개발용 아이템은 현재 비활성화되어 있다."
      );

      return;
    }

    if (!canonicalItem.usable) {
      setSystemMessage(
        "이 아이템은 여기서 바로 사용할 수 없다."
      );

      return;
    }

    if (
      !itemHasValidEffectData(
        canonicalItem
      )
    ) {
      setSystemMessage(
        "아이템 효과 데이터가 올바르지 않다."
      );

      return;
    }

    const currentInventory =
      normalizeRuntimeInventory(
        inventoryRef.current,
        {
          includeDevelopment:
            ENABLE_DEV_ITEMS,
        }
      );

    inventoryRef.current =
      currentInventory;

    setInventory(
      currentInventory
    );

    const owned =
      inventoryHasItem(
        currentInventory,
        canonicalItem.id
      );

    if (!owned) {
      setSystemMessage(
        "인벤토리에 없는 아이템이다."
      );

      return;
    }

    if (
      itemHasUsableEffects(
        canonicalItem
      )
    ) {
      const result =
        applyItemEffects(
          canonicalItem,
          {
            commit: false,
          }
        );

      if (
        !result.changed ||
        !result.nextSurvival
      ) {
        setSystemMessage(
          "지금은 사용할 필요가 없다."
        );

        return;
      }

      if (
        canonicalItem.consumeOnUse !==
        false
      ) {
        const removed =
          removeInventoryItem(
            canonicalItem.id
          );

        if (!removed) {
          setSystemMessage(
            "아이템 상태가 변경되어 사용을 완료하지 못했다."
          );

          return;
        }
      }

      commitSurvival(
        result.nextSurvival
      );

      setSystemMessage(
        canonicalItem.useMessage ||
          `${canonicalItem.name} 사용`
      );

      scheduleAutosave({
        stageOverride:
          getCanonicalCurrentStage(),
      });

      return;
    }

    if (
      canonicalItem.id ===
      "dev_enemy_lure"
    ) {
      const currentStage =
        normalizeAppStage(
          stageRef.current,
          "warning"
        );

      if (
        currentStage !==
        "chapter"
      ) {
        setSystemMessage(
          "지금은 사용할 수 없다."
        );

        return;
      }

      const safeCurrentChapterId =
        normalizeCurrentChapterId(
          currentChapterIdRef.current
        );

      const safeCurrentMapId =
        normalizeCurrentMapId(
          safeCurrentChapterId,
          currentMapIdRef.current
        );

      const activeMap =
        safeCurrentMapId
          ? getChapterMap(
              safeCurrentMapId
            )
          : null;

      const currentPositions =
        normalizePlayerPositionsRecord(
          playerPositionsRef.current
        );

      const playerPosition =
        safeCurrentMapId
          ? (
              currentPositions[
                safeCurrentMapId
              ] ||
              normalizeOptionalWorldPositionData(
                activeMap?.startPosition
              )
            )
          : null;

      if (!playerPosition) {
        commitChapterMap(
          safeCurrentChapterId,
          safeCurrentMapId,
          {
            allowNullMap:
              safeCurrentMapId ===
              null,
          }
        );

        commitPlayerPositions(
          currentPositions
        );

        setSystemMessage(
          "현재 위치에서는 사용할 수 없다."
        );

        return;
      }

      commitChapterMap(
        safeCurrentChapterId,
        safeCurrentMapId,
        {
          allowNullMap:
            safeCurrentMapId ===
            null,
        }
      );

      commitPlayerPositions(
        currentPositions
      );

      const placedLure = {
        id:
          `lure_${Date.now()}`,

        mapId:
          safeCurrentMapId,

        x:
          playerPosition.x +
          PLAYER.width / 2,

        y:
          playerPosition.y +
          PLAYER.height / 2,

        createdAt:
          Date.now(),
      };

      const removed =
        removeInventoryItem(
          canonicalItem.id
        );

      if (!removed) {
        setSystemMessage(
          "아이템 상태가 변경되어 사용할 수 없다."
        );

        return;
      }

      setEnemyLure(
        placedLure
      );

      setInventoryOpen(
        false
      );

      setCombineFirstItem(
        null
      );

      setSystemMessage(
        "소리를 내는 물건을 놓았다."
      );

      scheduleAutosave({
        stageOverride:
          getCanonicalCurrentStage(),
      });

      return;
    }

    setSystemMessage(
      `${canonicalItem.name} 사용`
    );
  }

  function combineItems(
    secondItem
  ) {
    const firstItemId =
      getInventoryEntryId(
        combineFirstItem
      );

    const secondItemId =
      getInventoryEntryId(
        secondItem
      );

    if (
      !firstItemId ||
      !secondItemId
    ) {
      setCombineFirstItem(
        null
      );

      return false;
    }

    const combinationActionId =
      `combine:${[
        firstItemId,
        secondItemId,
      ]
        .sort()
        .join(":")}`;

    if (
      !lockInventoryAction(
        combinationActionId,
        350
      )
    ) {
      return false;
    }

    const recipe =
      getItemCombinationRecipe(
        firstItemId,
        secondItemId
      );

    if (!recipe) {
      setCombineFirstItem(
        null
      );

      setSystemMessage(
        "두 아이템은 조합할 수 없다."
      );

      return false;
    }

    const resultItem =
      getItemDefinition(
        recipe.result
      );

    if (!resultItem) {
      setCombineFirstItem(
        null
      );

      setSystemMessage(
        "조합 결과 아이템 데이터가 없다."
      );

      return false;
    }

    const currentInventory =
      normalizeRuntimeInventory(
        inventoryRef.current,
        {
          includeDevelopment:
            ENABLE_DEV_ITEMS,
        }
      );

    const requiredIds =
      normalizeCombinationIds(
        recipe.items
      );

    if (
      requiredIds.length <
        2 ||
      new Set(
        requiredIds
      ).size !==
        requiredIds.length ||
      requiredIds.includes(
        resultItem.id
      )
    ) {
      setCombineFirstItem(
        null
      );

      setSystemMessage(
        "아이템 조합 데이터가 올바르지 않다."
      );

      return false;
    }

    const selectedIds =
      [
        firstItemId,
        secondItemId,
      ].sort();

    const normalizedRequiredIds =
      [...requiredIds].sort();

    const selectedPairMatchesRecipe =
      normalizedRequiredIds.length ===
        selectedIds.length &&
      normalizedRequiredIds.every(
        (itemId, index) =>
          itemId ===
          selectedIds[
            index
          ]
      );

    if (
      !selectedPairMatchesRecipe
    ) {
      setCombineFirstItem(
        null
      );

      setSystemMessage(
        "선택한 아이템과 조합식이 일치하지 않는다."
      );

      return false;
    }

    const ownedIds =
      currentInventory.map(
        (item) =>
          item.id
      );

    const hasAllRequired =
      requiredIds.every(
        (itemId) =>
          ownedIds.includes(
            itemId
          )
      );

    if (!hasAllRequired) {
      setCombineFirstItem(
        null
      );

      setSystemMessage(
        "조합에 필요한 아이템이 부족하다."
      );

      return false;
    }

    const resultAlreadyOwnedBeforeCombine =
      currentInventory.some(
        (item) =>
          item.id ===
          resultItem.id
      );

    if (
      resultAlreadyOwnedBeforeCombine
    ) {
      setCombineFirstItem(
        null
      );

      setSystemMessage(
        `${resultItem.name}은(는) 이미 가지고 있다.`
      );

      return false;
    }

    const consumed =
      new Set(
        requiredIds
      );

    const remaining =
      currentInventory.filter(
        (item) =>
          !consumed.has(
            item.id
          )
      );

    const nextInventory = [
      ...remaining,
      resultItem,
    ];

    inventoryRef.current =
      nextInventory;

    setInventory(
      nextInventory
    );

    setCombineFirstItem(
      null
    );

    setSystemMessage(
      `${resultItem.name} 완성`
    );

    scheduleAutosave({
      stageOverride:
        getCanonicalCurrentStage(),
    });

    return true;
  }

  function normalizeDamageAmount(
    value
  ) {
    const amount =
      Number(value);

    if (
      !Number.isFinite(
        amount
      ) ||
      amount <= 0
    ) {
      return 0;
    }

    return amount;
  }

  function triggerDamageFeedback({
    hp = 0,
    sanity = 0,
  } = {}) {
    const normalizedHp =
      normalizeDamageAmount(
        hp
      );

    const normalizedSanity =
      normalizeDamageAmount(
        sanity
      );

    if (
      normalizedHp <= 0 &&
      normalizedSanity <= 0
    ) {
      return false;
    }

    const nextEvent = {
      id: Date.now(),
      hp:
        normalizedHp,
      sanity:
        normalizedSanity,
    };

    if (
      damageFeedbackTimerRef.current
    ) {
      clearTimeout(
        damageFeedbackTimerRef.current
      );
    }

    setDamageFeedback(
      nextEvent
    );

    damageFeedbackTimerRef.current =
      window.setTimeout(
        () => {
          setDamageFeedback(
            null
          );

          damageFeedbackTimerRef.current =
            null;
        },
        650
      );

    return true;
  }

  function applyDamage({
    hp = 0,
    sanity = 0,
    message = "",
  } = {}) {
    const hpDamage =
      normalizeDamageAmount(
        hp
      );

    const sanityDamage =
      normalizeDamageAmount(
        sanity
      );

    if (
      hpDamage <= 0 &&
      sanityDamage <= 0
    ) {
      return false;
    }

    const previous =
      normalizeSurvivalState(
        survivalRef.current
      );

    const next =
      normalizeSurvivalState({
        ...previous,

        hp:
          previous.hp -
          hpDamage,

        sanity:
          previous.sanity -
          sanityDamage,
      });

    const changed =
      previous.hp !==
        next.hp ||
      previous.sanity !==
        next.sanity;

    if (!changed) {
      return false;
    }

    triggerDamageFeedback({
      hp:
        hpDamage,
      sanity:
        sanityDamage,
    });

    commitSurvival(
      next
    );

    if (
      typeof message ===
        "string" &&
      message.length > 0
    ) {
      setSystemMessage(
        message
      );
    } else if (
      next.hp <= 0 &&
      previous.hp > 0
    ) {
      setSystemMessage(
        "HP가 0이 되었다."
      );
    } else if (
      hpDamage > 0
    ) {
      setSystemMessage(
        `HP -${hpDamage}`
      );
    } else if (
      sanityDamage > 0
    ) {
      setSystemMessage(
        `정신력 -${sanityDamage}`
      );
    }

    return true;
  }

  function handleEnemyHit(
    amount
  ) {
    return applyDamage({
      hp: amount,
      sanity: 6,
    });
  }

  const updatePlayerPosition =
    useCallback(
      (
        mapId,
        position
      ) => {
        if (
          !isValidMapIdentifier(
            mapId
          ) ||
          !position ||
          typeof position !==
            "object" ||
          Array.isArray(
            position
          )
        ) {
          return false;
        }

        const x =
          Number(position.x);

        const y =
          Number(position.y);

        if (
          !Number.isFinite(x) ||
          !Number.isFinite(y)
        ) {
          return false;
        }

        const currentPositions =
          normalizePlayerPositionsRecord(
            playerPositionsRef.current
          );

        const previousPosition =
          currentPositions[
            mapId
          ];

        if (
          previousPosition &&
          previousPosition.x ===
            x &&
          previousPosition.y ===
            y
        ) {
          commitPlayerPositions(
            currentPositions
          );

          return false;
        }

        const next = {
          ...currentPositions,

          [mapId]: {
            x,
            y,
          },
        };

        commitPlayerPositions(
          next
        );

        return true;
      },
      []
    );

  const CONDITION_TYPES =
    new Set([
      "flag",
      "item",
      "collected",
      "collectible",
      "collectibleGroup",
      "door",
      "chapter",
      "endingSeen",
    ]);

  function isValidProgressCondition(
    condition,
    {
      allowEndingSeen = true,
    } = {}
  ) {
    if (
      !condition ||
      typeof condition !==
        "object" ||
      Array.isArray(
        condition
      ) ||
      typeof condition.type !==
        "string" ||
      !CONDITION_TYPES.has(
        condition.type
      ) ||
      !isValidMapIdentifier(
        condition.id
      )
    ) {
      return false;
    }

    if (
      condition.type ===
        "endingSeen" &&
      !allowEndingSeen
    ) {
      return false;
    }

    return true;
  }

  function normalizeProgressConditions(
    conditions,
    options = {}
  ) {
    if (!Array.isArray(conditions)) {
      return [];
    }

    return conditions
      .filter(
        (condition) =>
          isValidProgressCondition(
            condition,
            options
          )
      )
      .map(
        (condition) => ({
          ...condition,

          not:
            condition.not ===
            true,
        })
      );
  }

  function hiddenConditionMet(
    condition,
    endingRecordsOverride = null
  ) {
    if (
      !isValidProgressCondition(
        condition
      )
    ) {
      return false;
    }

    const endingSource =
      normalizeEndingRecords(
        endingRecordsOverride ||
          endingRecordsRef.current
      );

    const currentInventory =
      normalizeRuntimeInventory(
        inventoryRef.current,
        {
          includeDevelopment:
            ENABLE_DEV_ITEMS,
        }
      );

    const currentCollectibles =
      normalizeCollectibleState(
        collectiblesRef.current
      );

    const currentCollectedItems =
      normalizeCollectedItemsRecord(
        collectedItemsRef.current
      );

    const currentChapterProgress =
      normalizeChapterProgressRecord(
        chapterProgressRef.current
      );

    const currentFlags =
      normalizeGameFlagsRecord(
        gameFlagsRef.current
      );

    const currentDoorStates =
      normalizeDoorStatesRecord(
        doorStatesRef.current
      );

    let matched = false;

    if (
      condition.type ===
      "flag"
    ) {
      const value =
        currentFlags[
          condition.id
        ];

      if (
        Object.prototype
          .hasOwnProperty.call(
            condition,
            "equals"
          )
      ) {
        matched =
          value ===
          condition.equals;
      } else {
        matched =
          value === true;
      }
    } else if (
      condition.type ===
      "item"
    ) {
      matched =
        inventoryHasItem(
          currentInventory,
          condition.id
        );
    } else if (
      condition.type ===
      "collected"
    ) {
      matched =
        currentCollectedItems[
          condition.id
        ] === true;
    } else if (
      condition.type ===
      "collectible"
    ) {
      matched =
        hasCollectible(
          currentCollectibles,
          condition.id
        );
    } else if (
      condition.type ===
      "collectibleGroup"
    ) {
      matched =
        hasCompleteCollectibleGroup(
          currentCollectibles,
          condition.id
        );
    } else if (
      condition.type ===
      "door"
    ) {
      matched =
        currentDoorStates[
          condition.id
        ]?.opened === true;
    } else if (
      condition.type ===
      "chapter"
    ) {
      matched =
        currentChapterProgress[
          condition.id
        ]?.completed ===
        true;
    } else if (
      condition.type ===
      "endingSeen"
    ) {
      matched =
        endingSource[
          condition.id
        ]?.seen === true;
    }

    if (
      condition.not ===
      true
    ) {
      return !matched;
    }

    return matched;
  }

  function isValidHiddenDefinition(
    hidden
  ) {
    if (
      !hidden ||
      typeof hidden !==
        "object" ||
      Array.isArray(
        hidden
      ) ||
      !isValidMapIdentifier(
        hidden.id
      ) ||
      !isValidRequiredDisplayText(
        hidden.chapter
      ) ||
      !isValidRequiredDisplayText(
        hidden.title
      ) ||
      hidden.enabled !== true ||
      !Array.isArray(
        hidden.unlockConditions
      ) ||
      hidden.unlockConditions
        .length === 0
    ) {
      return false;
    }

    const unlockConditions =
      normalizeProgressConditions(
        hidden.unlockConditions
      );

    return (
      unlockConditions.length ===
      hidden.unlockConditions
        .length
    );
  }

  function isValidEndingDefinition(
    ending
  ) {
    if (
      !ending ||
      typeof ending !==
        "object" ||
      Array.isArray(
        ending
      ) ||
      !isValidMapIdentifier(
        ending.id
      ) ||
      !isValidRequiredDisplayText(
        ending.title
      ) ||
      !isValidOptionalDisplayText(
        ending.subtitle
      ) ||
      !Array.isArray(
        ending.conditions
      ) ||
      ending.conditions
        .length === 0
    ) {
      return false;
    }

    const conditions =
      normalizeProgressConditions(
        ending.conditions,
        {
          allowEndingSeen:
            false,
        }
      );

    return (
      conditions.length ===
      ending.conditions
        .length
    );
  }
  function normalizeActiveEndingId(
    value
  ) {
    if (
      !isValidMapIdentifier(
        value
      )
    ) {
      return null;
    }

    const ending =
      ENDING_DEFINITIONS.find(
        (candidate) =>
          candidate?.id ===
          value
      );

    return (
      ending &&
      isValidEndingDefinition(
        ending
      )
        ? ending.id
        : null
    );
  }


  function normalizeNewlyUnlockedHiddenIds(
    value
  ) {
    if (!Array.isArray(value)) {
      return [];
    }

    const validHiddenIds =
      new Set(
        HIDDEN_CHAPTER_DEFINITIONS
          .filter(
            isValidHiddenDefinition
          )
          .map(
            (hidden) =>
              hidden.id
          )
      );

    const seen =
      new Set();

    return value.filter(
      (hiddenId) => {
        if (
          !isValidMapIdentifier(
            hiddenId
          ) ||
          !validHiddenIds.has(
            hiddenId
          ) ||
          seen.has(
            hiddenId
          )
        ) {
          return false;
        }

        seen.add(
          hiddenId
        );

        return true;
      }
    );
  }


  function evaluateHiddenUnlocks(
    endingRecordsOverride = null,
    {
      suppressPresentation = false,
    } = {}
  ) {
    const normalizedEndingRecordsOverride =
      normalizeEndingRecords(
        endingRecordsOverride ===
          null
          ? endingRecordsRef.current
          : endingRecordsOverride
      );

    const definitions = [
      ...HIDDEN_CHAPTER_DEFINITIONS,
    ];

    const currentUnlocks =
      normalizeHiddenUnlockRecords(
        hiddenUnlocksRef.current
      );

    const newlyUnlocked = [];
    const nextUnlocks = {
      ...currentUnlocks,
    };

    for (
      const hidden
      of definitions
    ) {
      if (
        !isValidHiddenDefinition(
          hidden
        )
      ) {
        continue;
      }

      const unlockConditions =
        normalizeProgressConditions(
          hidden.unlockConditions
        );

      if (
        nextUnlocks[
          hidden.id
        ]?.unlocked === true
      ) {
        continue;
      }

      const unlocked =
        unlockConditions.every(
          (condition) =>
            hiddenConditionMet(
              condition,
              normalizedEndingRecordsOverride
            )
        );

      if (!unlocked) {
        continue;
      }

      nextUnlocks[
        hidden.id
      ] = {
        unlocked: true,

        unlockedAt:
          new Date()
            .toISOString(),
      };

      newlyUnlocked.push(
        hidden
      );
    }

    const committedHiddenUnlocks =
      commitHiddenUnlocks(
        nextUnlocks
      );

    if (
      suppressPresentation ===
        true
    ) {
      setNewlyUnlockedHiddenIds(
        []
      );
    } else {
      setNewlyUnlockedHiddenIds(
        normalizeNewlyUnlockedHiddenIds(
          newlyUnlocked.map(
            (hidden) =>
              hidden.id
          )
        )
      );
    }

    return newlyUnlocked.filter(
      (hidden) =>
        committedHiddenUnlocks[
          hidden.id
        ]?.unlocked === true
    );
  }

  function endingConditionMet(
    condition
  ) {
    if (
      !isValidProgressCondition(
        condition,
        {
          allowEndingSeen:
            false,
        }
      )
    ) {
      return false;
    }

    const currentInventory =
      normalizeRuntimeInventory(
        inventoryRef.current,
        {
          includeDevelopment:
            ENABLE_DEV_ITEMS,
        }
      );

    const currentCollectibles =
      normalizeCollectibleState(
        collectiblesRef.current
      );

    const currentCollectedItems =
      normalizeCollectedItemsRecord(
        collectedItemsRef.current
      );

    const currentChapterProgress =
      normalizeChapterProgressRecord(
        chapterProgressRef.current
      );

    const currentFlags =
      normalizeGameFlagsRecord(
        gameFlagsRef.current
      );

    const currentDoorStates =
      normalizeDoorStatesRecord(
        doorStatesRef.current
      );

    let matched = false;

    if (
      condition.type ===
      "flag"
    ) {
      const value =
        currentFlags[
          condition.id
        ];

      if (
        Object.prototype
          .hasOwnProperty.call(
            condition,
            "equals"
          )
      ) {
        matched =
          value ===
          condition.equals;
      } else {
        matched =
          value === true;
      }
    } else if (
      condition.type ===
      "item"
    ) {
      matched =
        inventoryHasItem(
          currentInventory,
          condition.id
        );
    } else if (
      condition.type ===
      "collected"
    ) {
      matched =
        currentCollectedItems[
          condition.id
        ] === true;
    } else if (
      condition.type ===
      "collectible"
    ) {
      matched =
        hasCollectible(
          currentCollectibles,
          condition.id
        );
    } else if (
      condition.type ===
      "collectibleGroup"
    ) {
      matched =
        hasCompleteCollectibleGroup(
          currentCollectibles,
          condition.id
        );
    } else if (
      condition.type ===
      "door"
    ) {
      matched =
        currentDoorStates[
          condition.id
        ]?.opened === true;
    } else if (
      condition.type ===
      "chapter"
    ) {
      matched =
        currentChapterProgress[
          condition.id
        ]?.completed ===
        true;
    }

    if (
      condition.not ===
      true
    ) {
      return !matched;
    }

    return matched;
  }

  function resolveEnding() {
    const ordered =
      [...ENDING_DEFINITIONS]
        .filter(
          isValidEndingDefinition
        )
        .sort(
          (a, b) => {
            const aPriority =
              Number(a.priority);

            const bPriority =
              Number(b.priority);

            return (
              (
                Number.isFinite(
                  bPriority
                )
                  ? bPriority
                  : 0
              ) -
              (
                Number.isFinite(
                  aPriority
                )
                  ? aPriority
                  : 0
              )
            );
          }
        );

    const ending =
      ordered.find(
        (candidate) => {
          const conditions =
            normalizeProgressConditions(
              candidate.conditions,
              {
                allowEndingSeen:
                  false,
              }
            );

          return conditions.every(
            endingConditionMet
          );
        }
      );

    if (!ending) {
      setSystemMessage(
        "엔딩 조건 데이터가 아직 연결되지 않았다."
      );

      return false;
    }

    const safeEndingId =
      normalizeActiveEndingId(
        ending.id
      );

    if (!safeEndingId) {
      setSystemMessage(
        "엔딩 ID 데이터를 확인할 수 없다."
      );

      return false;
    }

    const currentEndingRecords =
      normalizeEndingRecords(
        endingRecordsRef.current
      );

    const previousEndingRecords =
      currentEndingRecords;

    const previousActiveEndingId =
      normalizeActiveEndingId(
        activeEndingIdRef.current
      );

    const previousHiddenUnlocks =
      normalizeHiddenUnlockRecords(
        hiddenUnlocksRef.current
      );

    const previousRecord =
      currentEndingRecords[
        safeEndingId
      ];

    const seenAt =
      typeof previousRecord
        ?.seenAt ===
        "string"
        ? previousRecord.seenAt
        : new Date()
            .toISOString();

    const nextRecords = {
      ...currentEndingRecords,

      [safeEndingId]: {
        seen: true,
        seenAt,
      },
    };

    const committedEndingRecords =
      commitEndingRecords(
        nextRecords
      );

    evaluateHiddenUnlocks(
      committedEndingRecords
    );

    const committedEndingId =
      commitActiveEndingId(
        safeEndingId
      );

    if (!committedEndingId) {
      commitEndingRecords(
        previousEndingRecords
      );

      commitHiddenUnlocks(
        previousHiddenUnlocks
      );

      commitActiveEndingId(
        previousActiveEndingId
      );

      setNewlyUnlockedHiddenIds(
        []
      );

      setSystemMessage(
        "엔딩 상태를 적용할 수 없어 변경 내용을 되돌렸다."
      );

      return false;
    }

    const transitioned =
      goStage(
        "ending",
        false
      );

    if (!transitioned) {
      commitEndingRecords(
        previousEndingRecords
      );

      commitHiddenUnlocks(
        previousHiddenUnlocks
      );

      commitActiveEndingId(
        previousActiveEndingId
      );

      setNewlyUnlockedHiddenIds(
        []
      );

      setSystemMessage(
        "엔딩 화면 전환에 실패해 변경 내용을 되돌렸다."
      );

      return false;
    }

    scheduleAutosave({
      stageOverride:
        "ending",
    });

    return true;
  }

  function solvePuzzle(
    puzzleId,
    interactionCompleteFlag = null
  ) {
    if (
      !isValidMapIdentifier(
        puzzleId
      )
    ) {
      return false;
    }

    const puzzle =
      getPuzzleDefinition(
        puzzleId,
        {
          includeDevelopment:
            ENABLE_DEV_PUZZLES,
        }
      );

    if (
      !puzzle ||
      puzzle.ready !== true ||
      !isValidMapIdentifier(
        puzzle.solvedFlag
      )
    ) {
      return false;
    }

    if (
      interactionCompleteFlag !==
        null &&
      interactionCompleteFlag !==
        undefined &&
      !isValidMapIdentifier(
        interactionCompleteFlag
      )
    ) {
      return false;
    }

    const currentFlags =
      normalizeGameFlagsRecord(
        gameFlagsRef.current
      );

    const solvedAlready =
      currentFlags[
        puzzle.solvedFlag
      ] === true;

    const interactionAlreadyComplete =
      !isValidMapIdentifier(
        interactionCompleteFlag
      ) ||
      currentFlags[
        interactionCompleteFlag
      ] === true;

    if (
      solvedAlready &&
      interactionAlreadyComplete
    ) {
      commitGameFlags(
        currentFlags
      );

      return false;
    }

    const nextFlags = {
      ...currentFlags,

      [puzzle.solvedFlag]:
        true,
    };

    if (
      isValidMapIdentifier(
        interactionCompleteFlag
      )
    ) {
      nextFlags[
        interactionCompleteFlag
      ] = true;
    }

    commitGameFlags(
      nextFlags
    );

    scheduleAutosave({
      stageOverride:
        getCanonicalCurrentStage(),
    });

    return true;
  }

  function handleChapterComplete(
    chapterId
  ) {
    if (
      !isValidMapIdentifier(
        chapterId
      )
    ) {
      setSystemMessage(
        "챕터 ID 데이터가 올바르지 않다."
      );

      return false;
    }

    const definition =
      getChapterDefinition(
        chapterId
      );

    if (!definition) {
      setSystemMessage(
        "챕터 진행 데이터를 찾을 수 없다."
      );

      return false;
    }

    const safeCurrentChapterId =
      normalizeCurrentChapterId(
        currentChapterIdRef.current
      );

    if (
      chapterId !==
      safeCurrentChapterId
    ) {
      currentChapterIdRef.current =
        safeCurrentChapterId;

      setCurrentChapterId(
        safeCurrentChapterId
      );

      setSystemMessage(
        "현재 챕터와 완료 데이터가 일치하지 않는다."
      );

      return false;
    }

    if (
      !isValidMapIdentifier(
        definition.completeFlag
      )
    ) {
      setSystemMessage(
        "챕터 완료 플래그 데이터가 없다."
      );

      return false;
    }

    const currentProgress =
      normalizeChapterProgressRecord(
        chapterProgressRef.current
      );

    const currentFlags =
      normalizeGameFlagsRecord(
        gameFlagsRef.current
      );

    if (
      currentProgress[
        chapterId
      ]?.completed === true
    ) {
      commitChapterProgress(
        currentProgress
      );

      if (
        currentFlags[
          definition.completeFlag
        ] !== true
      ) {
        const repairedFlags = {
          ...currentFlags,

          [definition.completeFlag]:
            true,
        };

        commitGameFlags(
          repairedFlags
        );

        setSystemMessage(
          `${definition.title} 완료 플래그를 복구했다.`
        );

        scheduleAutosave({
          stageOverride:
            getCanonicalCurrentStage(),
        });

        return true;
      }

      commitGameFlags(
        currentFlags
      );

      setSystemMessage(
        `${definition.title}은 이미 완료되어 있다.`
      );

      return false;
    }

    const completedAt =
      new Date().toISOString();

    const nextFlags = {
      ...currentFlags,

      [definition.completeFlag]:
        true,
    };

    const nextProgress = {
      ...currentProgress,

      [chapterId]: {
        completed: true,
        completedAt,
      },
    };

    commitGameFlags(
      nextFlags
    );

    commitChapterProgress(
      nextProgress
    );

    setSystemMessage(
      `${definition.title} 완료 상태 저장`
    );

    scheduleAutosave({
      stageOverride:
        getCanonicalCurrentStage(),
    });

    return true;
  }

  function requestSceneSave(
    message = ""
  ) {
    scheduleAutosave({
      stageOverride:
        getCanonicalCurrentStage(),
    });

    if (
      typeof message ===
        "string" &&
      message.length > 0
    ) {
      setSystemMessage(
        message
      );
    }

    return true;
  }

  function handleMapTransition(
    targetMapId,
    targetPosition = null
  ) {
    if (
      !isValidMapIdentifier(
        targetMapId
      )
    ) {
      setSystemMessage(
        "이동할 맵 ID가 올바르지 않다."
      );

      return false;
    }

    if (
      !isValidOptionalWorldPositionData(
        targetPosition
      )
    ) {
      setSystemMessage(
        "이동 위치 데이터가 올바르지 않다."
      );

      return false;
    }

    const targetMap =
      getChapterMap(
        targetMapId
      );

    if (!targetMap) {
      setSystemMessage(
        "이동할 맵을 찾을 수 없다."
      );

      return false;
    }

    const safeCurrentChapterId =
      normalizeCurrentChapterId(
        currentChapterIdRef.current
      );

    const safeCurrentMapId =
      normalizeCurrentMapId(
        safeCurrentChapterId,
        currentMapIdRef.current
      );

    commitChapterMap(
      safeCurrentChapterId,
      safeCurrentMapId,
      {
        allowNullMap:
          safeCurrentMapId ===
          null,
      }
    );

    const currentDefinition =
      getChapterDefinition(
        safeCurrentChapterId
      );

    const allowedMapIds =
      getChapterMapIds(
        currentDefinition
      );

    if (
      allowedMapIds.length > 0 &&
      !allowedMapIds.includes(
        targetMapId
      )
    ) {
      setSystemMessage(
        "현재 챕터에 연결되지 않은 맵이다."
      );

      return false;
    }

    const targetStartPosition =
      normalizeWorldPosition(
        targetMap.startPosition
      );

    const normalizedTargetPosition =
      normalizeOptionalWorldPositionData(
        targetPosition
      );

    const requestedNextPosition =
      normalizeWorldPosition(
        normalizedTargetPosition,
        targetStartPosition
      );

    const targetMapCollisions =
      normalizeMapCollisions(
        targetMap.collisions
      );

    const targetMapInteractions =
      normalizeMapInteractions(
        targetMap.interactions
      );

    const targetDoorStates =
      normalizeDoorStatesRecord(
        doorStatesRef.current
      );

    const targetDynamicCollisions = [
      ...targetMapCollisions,
    ];

    for (
      const interaction
      of targetMapInteractions
    ) {
      if (
        interaction.type !==
        "door"
      ) {
        continue;
      }

      const opened =
        targetDoorStates[
          interaction.id
        ]?.opened === true;

      if (!opened) {
        targetDynamicCollisions.push({
          id:
            `${interaction.id}_transition_collision`,
          x:
            interaction.x,
          y:
            interaction.y,
          width:
            interaction.width,
          height:
            interaction.height,
        });
      }
    }

    function isTransitionDestinationSafe(
      position
    ) {
      const x =
        Number(
          position?.x
        );

      const y =
        Number(
          position?.y
        );

      if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        x < 0 ||
        y < 0 ||
        x >
          GAME_WIDTH -
            PLAYER.width ||
        y >
          GAME_HEIGHT -
            PLAYER.height
      ) {
        return false;
      }

      const hitbox =
        getPlayerHitbox({
          x,
          y,
        });

      return !targetDynamicCollisions.some(
        (collision) =>
          overlap(
            hitbox,
            collision
          )
      );
    }

    function findSafeTransitionDestination(
      origin,
      maxRadius = 160,
      step = 16
    ) {
      const safeOrigin =
        normalizeWorldPosition(
          origin,
          targetStartPosition
        );

      if (
        isTransitionDestinationSafe(
          safeOrigin
        )
      ) {
        return safeOrigin;
      }

      for (
        let radius = step;
        radius <= maxRadius;
        radius += step
      ) {
        for (
          let offsetY =
            -radius;
          offsetY <= radius;
          offsetY += step
        ) {
          for (
            let offsetX =
              -radius;
            offsetX <= radius;
            offsetX += step
          ) {
            if (
              Math.max(
                Math.abs(offsetX),
                Math.abs(offsetY)
              ) !== radius
            ) {
              continue;
            }

            const candidate =
              normalizeWorldPosition(
                {
                  x:
                    safeOrigin.x +
                    offsetX,
                  y:
                    safeOrigin.y +
                    offsetY,
                },
                safeOrigin
              );

            if (
              isTransitionDestinationSafe(
                candidate
              )
            ) {
              return candidate;
            }
          }
        }
      }

      return null;
    }

    const nextPosition =
      isTransitionDestinationSafe(
        requestedNextPosition
      )
        ? requestedNextPosition
        : (
            isTransitionDestinationSafe(
              targetStartPosition
            )
              ? targetStartPosition
              : (
                  findSafeTransitionDestination(
                    targetStartPosition
                  ) ||
                  findSafeTransitionDestination(
                    requestedNextPosition
                  )
                )
          );

    if (!nextPosition) {
      setSystemMessage(
        "이동할 맵에서 안전한 시작 위치를 찾지 못했다."
      );

      return false;
    }

    const currentPositions =
      normalizePlayerPositionsRecord(
        playerPositionsRef.current
      );

    const nextPositions = {
      ...currentPositions,

      [targetMapId]: {
        x:
          nextPosition.x,
        y:
          nextPosition.y,
      },
    };

    commitPlayerPositions(
      nextPositions
    );

    commitChapterMap(
      safeCurrentChapterId,
      targetMapId
    );

    setEnemyLure(
      null
    );

    scheduleAutosave({
      stageOverride:
        "chapter",
    });

    return true;
  }

  function openChapter(
    chapterId,
    autosave = true
  ) {
    const definition =
      getChapterDefinition(
        chapterId
      );

    if (!definition) {
      setSystemMessage(
        "챕터 데이터를 찾을 수 없다."
      );

      return;
    }

    const safeChapterId =
      normalizeCurrentChapterId(
        chapterId
      );

    const firstMapId =
      normalizeCurrentMapId(
        safeChapterId,
        null
      );

    commitChapterMap(
      safeChapterId,
      firstMapId
    );

    goStage(
      "chapterTitle",
      autosave
    );
  }

  function goStage(
    nextStage,
    autosave = true
  ) {
    if (
      typeof nextStage !==
        "string" ||
      !VALID_STAGES.has(
        nextStage
      )
    ) {
      setSystemMessage(
        "잘못된 화면 전환 요청을 차단했다."
      );

      return false;
    }

    const safeStage =
      commitStage(
        nextStage,
        getCanonicalCurrentStage()
      );

    setPaused(false);
    setSettingsOpen(false);
    setInventoryOpen(false);
    setCombineFirstItem(null);
    setEnemyLure(null);

    if (
      [
        "menu",
        "warning",
        "prologueTitle",
        "chapterTitle",
        "ending",
      ].includes(
        safeStage
      )
    ) {
      stopAllSfx();
    }

    if (autosave) {
      scheduleAutosave({
        stageOverride:
          safeStage,
      });
    }

    return true;
  }

  function retryFromLastSave() {
    const loaded =
      continueGame(
        activeSaveSlotRef.current
      );

    if (loaded) {
      setDamageFeedback(
        null
      );
    }

    return loaded;
  }

  function restartFromGameOver() {
    clearScheduledAutosave();

    resetGameState();

    setSaveLoadMode(
      null
    );

    setNewGameConfirmOpen(
      false
    );

    commitStage(
      "warning",
      "warning"
    );
  }

  function saveAndReturnToTitle() {
    clearScheduledAutosave();

    const currentStage =
      getCanonicalCurrentStage();

    const currentSurvival =
      normalizeSurvivalState(
        survivalRef.current
      );

    commitSurvival(
      currentSurvival
    );

    if (
      currentSurvival.hp <= 0
    ) {
      setSystemMessage(
        "게임 오버 상태에서는 현재 진행을 저장할 수 없다."
      );

      return false;
    }

    const saved =
      saveGame(
        currentStage
      );

    if (!saved) {
      setSystemMessage(
        "저장에 실패해 타이틀 이동을 취소했다."
      );

      return false;
    }

    setTitleConfirmOpen(
      false
    );

    returnToTitle(false);

    return true;
  }

  function returnToTitleWithoutSave() {
    setTitleConfirmOpen(
      false
    );

    returnToTitle(false);

    return true;
  }

  function cancelReturnToTitle() {
    setTitleConfirmOpen(
      false
    );
  }

  function requestGameExit() {
    setQuitConfirmOpen(
      true
    );
  }

  function cancelGameExit() {
    setQuitConfirmOpen(
      false
    );
  }

  function requestWindowClose() {
    try {
      window.close();
    } catch (error) {
      console.error(
        "게임 종료 요청 실패:",
        error
      );
    }

    window.setTimeout(
      () => {
        if (
          document.visibilityState !==
          "hidden"
        ) {
          setSystemMessage(
            "현재 실행 환경에서는 창을 직접 닫을 수 없다."
          );
        }
      },
      150
    );
  }

  function saveAndGameExit() {
    clearScheduledAutosave();

    const currentStage =
      getCanonicalCurrentStage();

    const isGameplayStage =
      [
        "house",
        "chapter",
      ].includes(
        currentStage
      );

    if (
      isGameplayStage
    ) {
      const currentSurvival =
        normalizeSurvivalState(
          survivalRef.current
        );

      commitSurvival(
        currentSurvival
      );

      if (
        currentSurvival.hp <= 0
      ) {
        setSystemMessage(
          "게임 오버 상태에서는 현재 진행을 저장할 수 없다."
        );

        return false;
      }

      const saved =
        saveGame(
          currentStage
        );

      if (!saved) {
        setSystemMessage(
          "저장에 실패해 게임 종료를 취소했다."
        );

        return false;
      }
    }

    setQuitConfirmOpen(
      false
    );

    requestWindowClose();

    return true;
  }

  function gameExitWithoutSave() {
    clearScheduledAutosave();

    setQuitConfirmOpen(
      false
    );

    requestWindowClose();

    return true;
  }

  function returnToTitle(
    saveBeforeExit = true
  ) {
    clearScheduledAutosave();

    if (saveBeforeExit) {
      saveGame();
    }

    setPaused(false);
    setInventoryOpen(false);
    setCombineFirstItem(null);
    setSettingsOpen(false);
    setSaveLoadMode(null);
    setQuitConfirmOpen(false);
    setTitleConfirmOpen(false);
    setNewGameConfirmOpen(false);
    setEnemyLure(null);
    setDamageFeedback(null);
    setAutosaveIndicator(null);

    if (
      autosaveIndicatorTimerRef.current
    ) {
      clearTimeout(
        autosaveIndicatorTimerRef.current
      );

      autosaveIndicatorTimerRef.current =
        null;
    }

    if (
      damageFeedbackTimerRef.current
    ) {
      clearTimeout(
        damageFeedbackTimerRef.current
      );

      damageFeedbackTimerRef.current =
        null;
    }

    commitStage(
      "menu",
      "menu"
    );
  }

  useEffect(() => {
    const isGameplayStage =
      (value) =>
        [
          "house",
          "chapter",
        ].includes(
          value
        );

    const saveDesktopLifecycle =
      () => {
        const currentStage =
          getCanonicalCurrentStage();

        if (
          !isGameplayStage(
            currentStage
          )
        ) {
          return false;
        }

        if (
          deletedActiveSaveSlotRef.current ===
            activeSaveSlotRef.current
        ) {
          return false;
        }

        const currentSurvival =
          normalizeSurvivalState(
            survivalRef.current
          );

        commitSurvival(
          currentSurvival
        );

        if (
          currentSurvival.hp <=
          0
        ) {
          return false;
        }

        const now =
          Date.now();

        if (
          now -
            lastDesktopLifecycleSaveAtRef.current <
          500
        ) {
          return false;
        }

        lastDesktopLifecycleSaveAtRef.current =
          now;

        return saveGame(
          currentStage
        );
      };

    const pauseForFocusLoss =
      () => {
        const currentStage =
          getCanonicalCurrentStage();

        if (
          !isGameplayStage(
            currentStage
          )
        ) {
          return;
        }

        setPaused(true);
        setInventoryOpen(false);
        setCombineFirstItem(
          null
        );

        saveDesktopLifecycle();
      };

    const handleVisibilityChange =
      () => {
        if (
          document.visibilityState ===
          "hidden"
        ) {
          pauseForFocusLoss();
        }
      };

    const handleBeforeUnload =
      () => {
        saveDesktopLifecycle();
      };

    window.addEventListener(
      "blur",
      pauseForFocusLoss
    );

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    window.addEventListener(
      "beforeunload",
      handleBeforeUnload
    );

    return () => {
      window.removeEventListener(
        "blur",
        pauseForFocusLoss
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );

      window.removeEventListener(
        "beforeunload",
        handleBeforeUnload
      );
    };
  }, [
    commitSurvival,
    getCanonicalCurrentStage,
    saveGame,
  ]);

  useEffect(() => {
    function blockContextMenu(event) {
      event.preventDefault();
    }

    function blockDragStart(event) {
      event.preventDefault();
    }

    function blockDrop(event) {
      event.preventDefault();
    }

    function blockDragOver(event) {
      event.preventDefault();
    }

    document.addEventListener(
      "contextmenu",
      blockContextMenu
    );

    document.addEventListener(
      "dragstart",
      blockDragStart
    );

    document.addEventListener(
      "drop",
      blockDrop
    );

    document.addEventListener(
      "dragover",
      blockDragOver
    );

    return () => {
      document.removeEventListener(
        "contextmenu",
        blockContextMenu
      );

      document.removeEventListener(
        "dragstart",
        blockDragStart
      );

      document.removeEventListener(
        "drop",
        blockDrop
      );

      document.removeEventListener(
        "dragover",
        blockDragOver
      );
    };
  }, []);

  useEffect(() => {
    function keyDown(event) {
      const key =
        event.key.toLowerCase();

      const target =
        event.target;

      const isTextInputTarget =
        target instanceof
          HTMLElement &&
        (
          target.tagName ===
            "INPUT" ||
          target.tagName ===
            "TEXTAREA" ||
          target.isContentEditable
        );

      if (
        isTextInputTarget
      ) {
        return;
      }

      const commandKey =
        event.ctrlKey ||
        event.metaKey;

      const blocksBrowserReload =
        event.key === "F5" ||
        (
          commandKey &&
          key === "r"
        );

      const blocksBrowserFullscreen =
        event.key === "F11";

      const blocksBrowserZoom =
        commandKey &&
        [
          "+",
          "=",
          "-",
          "_",
          "0",
        ].includes(
          event.key
        );

      if (
        blocksBrowserReload ||
        blocksBrowserFullscreen ||
        blocksBrowserZoom
      ) {
        event.preventDefault();

        return;
      }

      const isSinglePressCommand =
        (
          event.altKey &&
          key === "enter"
        ) ||
        event.key ===
          "Escape" ||
        key === "f" ||
        key === "i";

      if (
        event.repeat &&
        isSinglePressCommand
      ) {
        event.preventDefault();

        return;
      }

      if (
        event.altKey &&
        key === "enter"
      ) {
        event.preventDefault();

        toggleFullscreen();

        return;
      }

      if (
        event.key ===
          "Escape"
      ) {
        if (
          newGameConfirmOpen
        ) {
          event.preventDefault();

          setNewGameConfirmOpen(
            false
          );

          return;
        }

        if (
          quitConfirmOpen
        ) {
          event.preventDefault();

          setQuitConfirmOpen(
            false
          );

          return;
        }

        if (
          saveLoadMode !==
          null
        ) {
          event.preventDefault();

          setSaveLoadMode(
            null
          );

          return;
        }

        if (
          settingsOpen
        ) {
          event.preventDefault();

          setSettingsOpen(
            false
          );

          return;
        }

        if (
          inventoryOpen
        ) {
          event.preventDefault();

          setInventoryOpen(
            false
          );

          setCombineFirstItem(
            null
          );

          return;
        }

        if (
          [
            "menu",
            "warning",
            "prologueTitle",
            "prologueComplete",
            "chapterTitle",
            "ending",
          ].includes(
            safeRenderedStage
          ) ||
          survivalGameOver
        ) {
          return;
        }

        event.preventDefault();

        setPaused(
          (previous) =>
            !previous
        );

        return;
      }

      if (
        key === "f"
      ) {
        if (
          ![
            "house",
            "chapter",
          ].includes(
            safeRenderedStage
          ) ||
          gameplayInputLocked
        ) {
          return;
        }

        event.preventDefault();

        toggleFlashlight();

        return;
      }

      if (
        key === "i"
      ) {
        if (
          ![
            "house",
            "chapter",
          ].includes(
            safeRenderedStage
          ) ||
          modalOverlayOpen ||
          survivalGameOver
        ) {
          return;
        }

        event.preventDefault();

        if (paused) {
          return;
        }

        setCombineFirstItem(
          null
        );

        setInventoryOpen(
          (previous) =>
            !previous
        );
      }
    }

    window.addEventListener(
      "keydown",
      keyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        keyDown
      );
    };
  }, [
    safeRenderedStage,
    paused,
    inventoryOpen,
    settingsOpen,
    saveLoadMode,
    quitConfirmOpen,
    newGameConfirmOpen,
    modalOverlayOpen,
    gameplayInputLocked,
    survivalGameOver,
  ]);

  useEffect(() => {
    if (
      !safeRenderedSurvival
        .flashlightOn ||
      paused ||
      inventoryOpen ||
      modalOverlayOpen ||
      survivalGameOver ||
      ![
        "house",
        "chapter",
      ].includes(
        safeRenderedStage
      )
    ) {
      return undefined;
    }

    const timer =
      window.setInterval(
        () => {
          applyBatteryChange(
            -1
          );
        },
        1000
      );

    return () => {
      clearInterval(timer);
    };
  }, [
    safeRenderedStage,
    paused,
    inventoryOpen,
    modalOverlayOpen,
    safeRenderedSurvival.flashlightOn,
    survivalGameOver,
  ]);

  useEffect(() => {
    return () => {
      if (
        damageFeedbackTimerRef.current
      ) {
        clearTimeout(
          damageFeedbackTimerRef.current
        );
      }
    };
  }, []);

  useEffect(() => {
    if (!systemMessage) {
      return undefined;
    }

    const timer =
      window.setTimeout(
        () => {
          setSystemMessage("");
        },
        2400
      );

    return () => {
      clearTimeout(timer);
    };
  }, [systemMessage]);

  useEffect(() => {
    if (
      !AUTOSAVE_GAMEPLAY_STAGES
        .has(
          safeRenderedStage
        ) ||
      survivalGameOver
    ) {
      return undefined;
    }

    const interval =
      window.setInterval(
        () => {
          const currentSurvival =
            normalizeSurvivalState(
              survivalRef.current
            );

          commitSurvival(
            currentSurvival
          );

          const currentStage =
            getCanonicalCurrentStage();

          if (
            paused ||
            inventoryOpen ||
            modalOverlayOpen ||
            currentSurvival
              .hp <= 0 ||
            !AUTOSAVE_GAMEPLAY_STAGES
              .has(
                currentStage
              )
          ) {
            return;
          }

          scheduleAutosave({
            stageOverride:
              currentStage,
          });
        },
        AUTOSAVE_INTERVAL_MS
      );

    return () => {
      clearInterval(
        interval
      );
    };
  }, [
    safeRenderedStage,
    paused,
    inventoryOpen,
    modalOverlayOpen,
    survivalGameOver,
    scheduleAutosave,
  ]);

  let content = null;

  if (
    safeRenderedStage ===
    "menu"
  ) {
    content = (
      <MainMenu
        hasSave={
          hasSave
        }

        onNewGame={
          requestNewGame
        }

        onContinue={() => {
          const recentSlotId =
            getMostRecentSaveSlotId();

          activeSaveSlotRef.current =
            recentSlotId;

          setActiveSaveSlot(
            recentSlotId
          );

          continueGame(
            recentSlotId
          );
        }}

        onLoad={() =>
          openSaveLoad(
            "load"
          )
        }

        onSettings={() =>
          setSettingsOpen(
            true
          )
        }

        onQuit={
          requestGameExit
        }
      />
    );
  }

  if (
    safeRenderedStage ===
    "warning"
  ) {
    content = (
      <WarningScreen
        onComplete={() =>
          goStage(
            "prologueTitle"
          )
        }
      />
    );
  }

  if (
    safeRenderedStage ===
    "prologueTitle"
  ) {
    content = (
      <ChapterTitle
        chapter="프롤로그"
        subtitle="검은 숲"
        duration={3400}

        reduceFlashing={
          runtimeSettings.reduceFlashing
        }

        onComplete={() =>
          goStage(
            "forest"
          )
        }
      />
    );
  }

  if (
    safeRenderedStage ===
    "forest"
  ) {
    content = (
      <ForestChase
        paused={
          gameplayInputLocked
        }

        screenShakeEnabled={
          runtimeSettings.screenShake
        }

        onEscape={() =>
          goStage(
            "house"
          )
        }
      />
    );
  }

  if (
    safeRenderedStage ===
    "house"
  ) {
    const safeInventory =
      normalizeRuntimeInventory(
        inventory,
        {
          includeDevelopment:
            ENABLE_DEV_ITEMS,
        }
      );

    const safeCollectedItems =
      normalizeCollectedItemsRecord(
        collectedItems
      );

    const safeCollectibles =
      normalizeCollectibleState(
        collectibles
      );

    const safeDoorStates =
      normalizeDoorStatesRecord(
        doorStates
      );

    const safeGameFlags =
      normalizeGameFlagsRecord(
        gameFlags
      );

    const safeSurvival =
      normalizeSurvivalState(
        survival
      );

    content = (
      <HouseScene
        inventory={
          safeInventory
        }

        collectedItems={
          safeCollectedItems
        }

        collectibles={
          safeCollectibles
        }

        doorStates={
          safeDoorStates
        }

        gameFlags={
          safeGameFlags
        }

        flashlightOn={
          safeSurvival.flashlightOn
        }

        battery={
          safeSurvival.battery
        }

        dialogueTypingSpeedMs={
          dialogueTypingSpeedMs
        }

        dialogueAutoAdvance={
          runtimeSettings.dialogueAutoAdvance
        }

        reduceFlashing={
          runtimeSettings.reduceFlashing
        }

        paused={
          gameplayInputLocked
        }

        onCollectItem={
          collectItem
        }

        onOpenDoor={
          openDoor
        }

        onSetFlag={
          setFlag
        }

        onPrologueComplete={() =>
          goStage(
            "prologueComplete"
          )
        }
      />
    );
  }

  if (
    safeRenderedStage ===
    "prologueComplete"
  ) {
    content = (
      <PrologueComplete
        onNext={() =>
          openChapter(
            "chapter1"
          )
        }
      />
    );
  }

  if (
    safeRenderedStage ===
    "chapterTitle"
  ) {
    const safeChapterId =
      normalizeCurrentChapterId(
        currentChapterId
      );

    const chapterDefinition =
      safeChapterId
        ? getChapterDefinition(
            safeChapterId
          )
        : null;

    content = (
      <ChapterTitle
        chapter={
          chapterDefinition
            ?.title ||
          "CHAPTER"
        }

        subtitle={
          chapterDefinition
            ?.subtitle ||
          ""
        }

        reduceFlashing={
          runtimeSettings.reduceFlashing
        }

        onComplete={() =>
          goStage(
            "chapter"
          )
        }
      />
    );
  }


  if (
    safeRenderedStage ===
    "chapter"
  ) {
    const safeChapterId =
      normalizeCurrentChapterId(
        currentChapterId
      );

    const safeMapId =
      normalizeCurrentMapId(
        safeChapterId,
        currentMapId
      );

    const activeChapterMap =
      safeMapId
        ? getChapterMap(
            safeMapId
          )
        : null;

    const safePlayerPositions =
      normalizePlayerPositionsRecord(
        playerPositions
      );

    const safeInventory =
      normalizeRuntimeInventory(
        inventory,
        {
          includeDevelopment:
            ENABLE_DEV_ITEMS,
        }
      );

    const safeCollectedItems =
      normalizeCollectedItemsRecord(
        collectedItems
      );

    const safeCollectibles =
      normalizeCollectibleState(
        collectibles
      );

    const safeDoorStates =
      normalizeDoorStatesRecord(
        doorStates
      );

    const safeGameFlags =
      normalizeGameFlagsRecord(
        gameFlags
      );

    const safeChapterProgress =
      normalizeChapterProgressRecord(
        chapterProgress
      );

    const safeSurvival =
      normalizeSurvivalState(
        survival
      );

    content =
      activeChapterMap
        ? (
      <ChapterScene
        key={
          safeMapId
        }

        mapData={
          activeChapterMap
        }

        savedPosition={
          safePlayerPositions[
            safeMapId
          ]
        }

        gameFlags={
          safeGameFlags
        }

        inventory={
          safeInventory
        }

        collectedItems={
          safeCollectedItems
        }

        collectibles={
          safeCollectibles
        }

        doorStates={
          safeDoorStates
        }

        chapterProgress={
          safeChapterProgress
        }

        flashlightOn={
          safeSurvival.flashlightOn
        }

        battery={
          safeSurvival.battery
        }

        dialogueTypingSpeedMs={
          dialogueTypingSpeedMs
        }

        dialogueAutoAdvance={
          runtimeSettings.dialogueAutoAdvance
        }

        screenShakeEnabled={
          runtimeSettings.screenShake
        }

        reduceFlashing={
          runtimeSettings.reduceFlashing
        }

        onOpenDoor={
          openDoor
        }

        onCollectItem={
          collectItem
        }

        onInstallItem={
          installInventoryItem
        }

        paused={
          gameplayInputLocked
        }

        onSetFlag={
          setFlag
        }

        onSetFlags={
          setFlags
        }

        onEnemyHit={
          handleEnemyHit
        }

        onPlaySfx={
          playSfx
        }

        onPlaySpatialSfx={
          playSpatialSfx
        }

        enemyLure={
          enemyLure
        }

        onEnemyLureConsumed={() =>
          setEnemyLure(
            null
          )
        }

        onPositionChange={
          updatePlayerPosition
        }

        onMapTransition={
          handleMapTransition
        }

        onRequestSave={
          requestSceneSave
        }

        onChapterComplete={
          handleChapterComplete
        }

        onResolveEnding={
          resolveEnding
        }

        onSolvePuzzle={
          solvePuzzle
        }
      />
        )
        : (
          <MissingChapterContent
            chapter={
              [
                safeChapterId
                  ? getChapterDefinition(
                      safeChapterId
                    )?.title
                  : null,
                safeChapterId
                  ? getChapterDefinition(
                      safeChapterId
                    )?.subtitle
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")
            }
            onBack={() =>
              goStage(
                "menu",
                false
              )
            }
          />
        );

  }


  if (
    safeRenderedStage ===
    "ending"
  ) {
    const safeActiveEndingId =
      normalizeActiveEndingId(
        activeEndingId
      );

    const activeEnding =
      safeActiveEndingId
        ? (
            ENDING_DEFINITIONS.find(
              (ending) =>
                ending.id ===
                safeActiveEndingId
            ) || null
          )
        : null;

    const hiddenDefinitions =
      HIDDEN_CHAPTER_DEFINITIONS
        .filter(
          isValidHiddenDefinition
        );

    const safeNewlyUnlockedHiddenIds =
      normalizeNewlyUnlockedHiddenIds(
        newlyUnlockedHiddenIds
      );

    const newlyUnlockedHidden =
      safeNewlyUnlockedHiddenIds
        .map(
          (id) =>
            hiddenDefinitions
              .find(
                (hidden) =>
                  hidden.id ===
                  id
              )
        )
        .filter(Boolean);

    content = (
      <EndingScreen
        ending={
          activeEnding
        }

        newlyUnlockedHidden={
          newlyUnlockedHidden
        }

        onReturn={() => {
          setNewlyUnlockedHiddenIds(
            []
          );

          goStage(
            "chapter",
            false
          );
        }}

        onTitle={() =>
          returnToTitle(false)
        }
      />
    );
  }

  if (!content) {
    content = (
      <div className="fatal-error">
        잘못된 게임 상태입니다.
      </div>
    );
  }

  const safeOverlayInventory =
    normalizeRuntimeInventory(
      inventory,
      {
        includeDevelopment:
          ENABLE_DEV_ITEMS,
      }
    );

  const safeOverlayCollectibles =
    normalizeCollectibleState(
      collectibles
    );

  const safeCombineFirstItemId =
    getInventoryEntryId(
      combineFirstItem
    );

  const safeCombineFirstItem =
    safeCombineFirstItemId
      ? (
          safeOverlayInventory.find(
            (item) =>
              item.id ===
              safeCombineFirstItemId
          ) || null
        )
      : null;

  return (
    <>
      {content}

      {[
        "house",
        "chapter",
      ].includes(
        safeRenderedStage
      ) && (
        <>
          <SurvivalHUD
            survival={
              safeRenderedSurvival
            }
          />

        </>
      )}

      <DamageFeedbackOverlay
        event={
          damageFeedback
        }

        reduceFlashing={
          runtimeSettings.reduceFlashing
        }
      />

      <SanityEffects
        sanity={
          safeRenderedSurvival.sanity
        }
        active={
          [
            "house",
            "chapter",
          ].includes(
            safeRenderedStage
          ) &&
          !survivalGameOver
        }

        reduceFlashing={
          runtimeSettings.reduceFlashing
        }
      />

      {inventoryOpen &&
        !modalOverlayOpen &&
        !survivalGameOver && (
        <InventoryOverlay
          inventory={
            safeOverlayInventory
          }

          collectibles={
            safeOverlayCollectibles
          }

          combineFirstItem={
            safeCombineFirstItem
          }

          onClose={() => {
            setInventoryOpen(false);
            setCombineFirstItem(null);
          }}

          onUseItem={
            useItem
          }

          onStartCombine={
            setCombineFirstItem
          }

          onCombineWith={
            combineItems
          }

          onCancelCombine={() =>
            setCombineFirstItem(null)
          }
        />
      )}

      {paused &&
        !inventoryOpen &&
        !modalOverlayOpen &&
        !survivalGameOver && (
        <PauseMenu
          onResume={() =>
            setPaused(false)
          }

          onSave={() =>
            saveGame()
          }

          onSaveLoad={() =>
            openSaveLoad(
              "save"
            )
          }

          onSettings={() =>
            setSettingsOpen(
              true
            )
          }

          onTitle={() =>
            setTitleConfirmOpen(
              true
            )
          }

          onQuit={
            requestGameExit
          }
        />
      )}

      {settingsOpen && (
        <SettingsOverlay
          settings={
            runtimeSettings
          }

          onChange={
            updateSettings
          }

          onClose={() =>
            setSettingsOpen(
              false
            )
          }

          onToggleFullscreen={
            toggleFullscreen
          }

          onResetDefaults={
            resetSettingsToDefaults
          }
        />
      )}

      {newGameConfirmOpen && (
        <NewGameConfirmOverlay
          onConfirm={
            beginNewGame
          }

          onCancel={
            cancelNewGame
          }
        />
      )}

      {titleConfirmOpen && (
        <TitleConfirmOverlay
          onSaveAndConfirm={
            saveAndReturnToTitle
          }

          onConfirmWithoutSave={
            returnToTitleWithoutSave
          }

          onCancel={
            cancelReturnToTitle
          }
        />
      )}

      {quitConfirmOpen && (
        <QuitConfirmOverlay
          onSaveAndQuit={
            saveAndGameExit
          }

          onQuitWithoutSave={
            gameExitWithoutSave
          }

          onCancel={
            cancelGameExit
          }
        />
      )}

      {saveLoadMode && (
        <SaveLoadOverlay
          mode={
            saveLoadMode
          }

          slots={
            saveSlotSummaries
          }

          activeSlot={
            activeSaveSlot
          }

          onSave={
            saveToSlot
          }

          onLoad={
            loadFromSlot
          }

          onDelete={
            deleteSaveSlot
          }

          onClose={() =>
            setSaveLoadMode(
              null
            )
          }
        />
      )}

      {survivalGameOver && (
        <GameOver
          hasSave={
            hasSave
          }

          onRetry={
            retryFromLastSave
          }

          onRestart={
            restartFromGameOver
          }

          onTitle={() =>
            returnToTitle(false)
          }
        />
      )}

      <AutosaveIndicator
        state={
          autosaveIndicator
        }
      />

      {systemMessage &&
        !survivalGameOver && (
        <div className="system-toast">
          {systemMessage}
        </div>
      )}

      <StageFadeOverlay
        key={
          safeRenderedStage
        }
        duration={
          safeRenderedStage ===
            "forest"
            ? 900
            : safeRenderedStage ===
                "house"
              ? 780
              : 650
        }
      />
    </>
  );
}
