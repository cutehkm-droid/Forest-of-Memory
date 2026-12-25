// src/utils/gameDataValidator.js

import {
  validateDialogueRegistry,
  allDialogues,
  allDialogueTriggers,
} from "../data/dialogue/dialogueRegistry";

import {
  validateChapterRegistry,
  chapterRegistry,
} from "../data/chapters/chapterRegistry";

import {
  validateItemData,
  itemRegistry,
  itemList,
} from "../data/items/itemData";

import {
  validateItemPickupData,
  storyItemPickups,
} from "../data/items/itemPickupData";

import {
  validateCombinationRecipes,
  combinationRecipes,
} from "../data/items/combinationRecipes";

import {
  validateLockedDoorData,
  lockedDoors,
} from "../data/doors/lockedDoorData";

import {
  validateObjectInteractionData,
  objectInteractions,
} from "../data/interactions/objectInteractionData";

import {
  validateEnemyData,
  enemyDefinitions,
} from "../data/enemies/enemyData";

import {
  validateHidingSpotData,
  hidingSpots,
} from "../data/enemies/hidingSpotData";

import {
  validateChaseData,
  chaseConfigurations,
} from "../data/enemies/chaseData";

import {
  validateJumpscareData,
  jumpscareDefinitions,
} from "../data/enemies/jumpscareData";

import {
  validatePuzzleData,
  puzzles,
} from "../data/puzzles/puzzleData";

import {
  validateAudioData,
  sceneAudioData,
} from "../data/audio/audioData";

function createValidationSection(
  name,
  result,
) {
  return {
    name,
    valid: result.valid,
    errors: result.errors ?? [],
    warnings: result.warnings ?? [],
    details: {
      ...result,
      errors: undefined,
      warnings: undefined,
      valid: undefined,
    },
  };
}

function addFlagSet(target, flags) {
  if (!Array.isArray(flags)) {
    return;
  }

  for (const flag of flags) {
    if (
      typeof flag === "string" &&
      flag.length > 0
    ) {
      target.add(flag);
    }
  }
}

function collectDialogueProvidedFlags() {
  const flags = new Set();

  for (const dialogue of allDialogues) {
    addFlagSet(
      flags,
      dialogue.startFlags?.set,
    );

    addFlagSet(
      flags,
      dialogue.completionFlags?.set,
    );

    for (
      const line of
      dialogue.lines ?? []
    ) {
      addFlagSet(
        flags,
        line.flags?.set,
      );

      for (
        const choice of
        line.choices ?? []
      ) {
        addFlagSet(
          flags,
          choice.flags?.set,
        );
      }
    }
  }

  return flags;
}

function collectSystemProvidedFlags() {
  const flags =
    collectDialogueProvidedFlags();

  for (const pickup of storyItemPickups) {
    flags.add(pickup.collectedFlag);
    flags.add(
      `obtained_${pickup.itemId}`,
    );
  }

  for (const recipe of combinationRecipes) {
    flags.add(recipe.completedFlag);
    flags.add(
      `crafted_${recipe.resultItemId}`,
    );
  }

  for (const door of lockedDoors) {
    flags.add(door.unlockedFlag);
    flags.add(door.openedFlag);
    flags.add(
      `used_${door.keyItemId}`,
    );
  }

  for (
    const interaction of
    objectInteractions
  ) {
    flags.add(
      interaction.completedFlag,
    );

    addFlagSet(
      flags,
      interaction.successFlags,
    );
  }

  for (const puzzle of puzzles) {
    flags.add(puzzle.completedFlag);

    addFlagSet(
      flags,
      puzzle.successFlags,
    );

    addFlagSet(
      flags,
      puzzle.failureFlags,
    );
  }

  for (
    const chase of
    chaseConfigurations
  ) {
    flags.add(chase.startFlag);
    flags.add(chase.completedFlag);
    flags.add(chase.failedFlag);

    for (
      const checkpoint of
      chase.checkpoints
    ) {
      addFlagSet(
        flags,
        checkpoint.successFlags,
      );

      if (
        checkpoint.collapseStage !==
        null
      ) {
        flags.add(
          `lockerCollapseStage${checkpoint.collapseStage}`,
        );
      }
    }
  }

  for (
    const jumpscare of
    jumpscareDefinitions
  ) {
    flags.add(
      jumpscare.completionFlag,
    );
  }

  for (
    const chapter of
    Object.values(chapterRegistry)
  ) {
    if (chapter.unlockedFlag) {
      flags.add(
        chapter.unlockedFlag,
      );
    }

    if (chapter.completedFlag) {
      flags.add(
        chapter.completedFlag,
      );
    }

    if (chapter.nextUnlockedFlag) {
      flags.add(
        chapter.nextUnlockedFlag,
      );
    }
  }

  return flags;
}

function collectRequiredFlags() {
  const flags = new Set();

  for (
    const trigger of
    allDialogueTriggers
  ) {
    addFlagSet(
      flags,
      trigger.condition
        ?.requiredFlags,
    );

    addFlagSet(
      flags,
      trigger.condition
        ?.blockedFlags,
    );
  }

  for (const pickup of storyItemPickups) {
    addFlagSet(
      flags,
      pickup.requiredFlags,
    );

    addFlagSet(
      flags,
      pickup.blockedFlags,
    );
  }

  for (const recipe of combinationRecipes) {
    addFlagSet(
      flags,
      recipe.requiredFlags,
    );

    addFlagSet(
      flags,
      recipe.blockedFlags,
    );
  }

  for (const door of lockedDoors) {
    addFlagSet(
      flags,
      door.requiredFlags,
    );

    addFlagSet(
      flags,
      door.blockedFlags,
    );
  }

  for (
    const interaction of
    objectInteractions
  ) {
    addFlagSet(
      flags,
      interaction.requiredFlags,
    );

    addFlagSet(
      flags,
      interaction.blockedFlags,
    );
  }

  for (const puzzle of puzzles) {
    addFlagSet(
      flags,
      puzzle.requiredFlags,
    );

    addFlagSet(
      flags,
      puzzle.blockedFlags,
    );
  }

  for (
    const enemy of
    enemyDefinitions
  ) {
    addFlagSet(
      flags,
      enemy.activationFlags,
    );

    addFlagSet(
      flags,
      enemy.deactivationFlags,
    );
  }

  for (const spot of hidingSpots) {
    addFlagSet(
      flags,
      spot.requiredFlags,
    );

    addFlagSet(
      flags,
      spot.blockedFlags,
    );
  }

  for (
    const chase of
    chaseConfigurations
  ) {
    for (
      const checkpoint of
      chase.checkpoints
    ) {
      addFlagSet(
        flags,
        checkpoint.requiredFlags,
      );
    }
  }

  return flags;
}

function validateItemReferences() {
  const errors = [];
  const warnings = [];

  function checkItem(
    itemId,
    source,
  ) {
    if (!itemRegistry[itemId]) {
      errors.push(
        `${source}: 등록되지 않은 아이템 ${itemId}`,
      );
    }
  }

  for (const pickup of storyItemPickups) {
    checkItem(
      pickup.itemId,
      `아이템 획득 ${pickup.id}`,
    );
  }

  for (const recipe of combinationRecipes) {
    checkItem(
      recipe.resultItemId,
      `조합 결과 ${recipe.id}`,
    );

    for (
      const ingredient of
      recipe.ingredients
    ) {
      checkItem(
        ingredient.itemId,
        `조합 재료 ${recipe.id}`,
      );
    }
  }

  for (const door of lockedDoors) {
    checkItem(
      door.keyItemId,
      `잠긴 문 ${door.id}`,
    );
  }

  for (
    const interaction of
    objectInteractions
  ) {
    for (
      const requirement of
      interaction.requiredItems
    ) {
      checkItem(
        requirement.itemId,
        `상호작용 ${interaction.id}`,
      );
    }
  }

  for (
    const trigger of
    allDialogueTriggers
  ) {
    for (
      const requirement of
      trigger.condition
        ?.requiredItems ?? []
    ) {
      const itemId =
        typeof requirement === "string"
          ? requirement
          : requirement.itemId;

      checkItem(
        itemId,
        `대화 트리거 ${trigger.id}`,
      );
    }
  }

  const usedItemIds = new Set();

  for (const pickup of storyItemPickups) {
    usedItemIds.add(pickup.itemId);
  }

  for (const recipe of combinationRecipes) {
    usedItemIds.add(
      recipe.resultItemId,
    );

    for (
      const ingredient of
      recipe.ingredients
    ) {
      usedItemIds.add(
        ingredient.itemId,
      );
    }
  }

  for (const door of lockedDoors) {
    usedItemIds.add(door.keyItemId);
  }

  for (
    const interaction of
    objectInteractions
  ) {
    for (
      const requirement of
      interaction.requiredItems
    ) {
      usedItemIds.add(
        requirement.itemId,
      );
    }
  }

  for (const item of itemList) {
    if (
      !usedItemIds.has(item.id) &&
      item.category !== "consumable"
    ) {
      warnings.push(
        `${item.id}: 아직 획득 또는 사용 위치가 연결되지 않았습니다.`,
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

function validatePuzzleReferences() {
  const errors = [];
  const warnings = [];

  const puzzleIds = new Set(
    puzzles.map((puzzle) => puzzle.id),
  );

  for (
    const trigger of
    allDialogueTriggers
  ) {
    for (
      const puzzleId of
      trigger.condition
        ?.requiredPuzzles ?? []
    ) {
      if (!puzzleIds.has(puzzleId)) {
        errors.push(
          `${trigger.id}: 등록되지 않은 퍼즐 ${puzzleId}`,
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

function validateChapterReferences() {
  const errors = [];
  const warnings = [];

  for (const pickup of storyItemPickups) {
    if (
      !chapterRegistry[
        pickup.chapterId
      ]
    ) {
      errors.push(
        `${pickup.id}: 등록되지 않은 챕터 ${pickup.chapterId}`,
      );
    }
  }

  for (const puzzle of puzzles) {
    if (
      !chapterRegistry[
        puzzle.chapterId
      ]
    ) {
      errors.push(
        `${puzzle.id}: 등록되지 않은 챕터 ${puzzle.chapterId}`,
      );
    }
  }

  for (
    const enemy of
    enemyDefinitions
  ) {
    if (
      !chapterRegistry[
        enemy.chapterId
      ]
    ) {
      errors.push(
        `${enemy.id}: 등록되지 않은 챕터 ${enemy.chapterId}`,
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

function validateAudioReferences() {
  const errors = [];
  const warnings = [];

  const requiredSceneIds = [
    "title",
    "prologue",

    ...Array.from(
      {
        length: 25,
      },

      (_, index) =>
        `chapter${String(
          index + 1,
        ).padStart(2, "0")}`,
    ),

    "chapter26Part1",
    "chapter26Part2",
  ];

  for (const sceneId of requiredSceneIds) {
    if (!sceneAudioData[sceneId]) {
      errors.push(
        `오디오 장면 누락: ${sceneId}`,
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

function validateFlags() {
  const providedFlags =
    collectSystemProvidedFlags();

  const requiredFlags =
    collectRequiredFlags();

  const warnings = [];

  for (const flag of requiredFlags) {
    if (!providedFlags.has(flag)) {
      warnings.push(
        `설정 위치를 찾지 못한 플래그: ${flag}`,
      );
    }
  }

  return {
    valid: true,
    providedFlagCount:
      providedFlags.size,
    requiredFlagCount:
      requiredFlags.size,
    errors: [],
    warnings,
  };
}

export function runGameDataValidation() {
  const sections = [
    createValidationSection(
      "dialogues",
      validateDialogueRegistry(),
    ),

    createValidationSection(
      "chapters",
      validateChapterRegistry(),
    ),

    createValidationSection(
      "items",
      validateItemData(),
    ),

    createValidationSection(
      "itemPickups",
      validateItemPickupData(),
    ),

    createValidationSection(
      "combinations",
      validateCombinationRecipes(),
    ),

    createValidationSection(
      "lockedDoors",
      validateLockedDoorData(),
    ),

    createValidationSection(
      "objectInteractions",
      validateObjectInteractionData(),
    ),

    createValidationSection(
      "enemies",
      validateEnemyData(),
    ),

    createValidationSection(
      "hidingSpots",
      validateHidingSpotData(),
    ),

    createValidationSection(
      "chases",
      validateChaseData(),
    ),

    createValidationSection(
      "jumpscares",
      validateJumpscareData(),
    ),

    createValidationSection(
      "puzzles",
      validatePuzzleData(),
    ),

    createValidationSection(
      "audio",
      validateAudioData(),
    ),

    createValidationSection(
      "itemReferences",
      validateItemReferences(),
    ),

    createValidationSection(
      "puzzleReferences",
      validatePuzzleReferences(),
    ),

    createValidationSection(
      "chapterReferences",
      validateChapterReferences(),
    ),

    createValidationSection(
      "audioReferences",
      validateAudioReferences(),
    ),

    createValidationSection(
      "flags",
      validateFlags(),
    ),
  ];

  const errors =
    sections.flatMap((section) =>
      section.errors.map(
        (message) => ({
          section: section.name,
          message,
        }),
      ),
    );

  const warnings =
    sections.flatMap((section) =>
      section.warnings.map(
        (message) => ({
          section: section.name,
          message,
        }),
      ),
    );

  return {
    valid: errors.length === 0,

    summary: {
      dialogueCount:
        allDialogues.length,

      dialogueTriggerCount:
        allDialogueTriggers.length,

      chapterCount:
        Object.keys(
          chapterRegistry,
        ).length,

      itemCount:
        itemList.length,

      pickupCount:
        storyItemPickups.length,

      doorCount:
        lockedDoors.length,

      puzzleCount:
        puzzles.length,

      enemyCount:
        enemyDefinitions.length,

      hidingSpotCount:
        hidingSpots.length,

      chaseCount:
        chaseConfigurations.length,

      jumpscareCount:
        jumpscareDefinitions.length,

      audioSceneCount:
        Object.keys(
          sceneAudioData,
        ).length,
    },

    sections,
    errors,
    warnings,
  };
}

export function printGameDataValidation() {
  const result =
    runGameDataValidation();

  if (result.valid) {
    console.info(
      "[기억의 숲] 데이터 검사 완료",
      result.summary,
    );
  } else {
    console.error(
      "[기억의 숲] 데이터 오류",
      result.errors,
    );
  }

  if (result.warnings.length > 0) {
    console.warn(
      "[기억의 숲] 데이터 경고",
      result.warnings,
    );
  }

  return result;
}

const gameDataValidator = Object.freeze({
  runGameDataValidation,
  printGameDataValidation,
});

export default gameDataValidator;