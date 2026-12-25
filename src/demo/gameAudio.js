
import { useEffect, useState } from "react";
import { loadSettings } from "./demoStorage";

const music = {
  title: "main-menu",
  dream_start: "dream-room",
  hallway: "hallway",
  classroom: "classroom",
  closedExhibit: "exhibit",
  archiveRoom: "archive",
  oldStairwell: "stairwell",
  undergroundStorage: "storage",
  hiddenPassage: "hidden-passage",
  forgottenRoom: "forgotten-room",
  sealedMemoryRoom: "sealed-memory",
};

const ambience = {
  dream_start: "dream-wind",
  hallway: "hallway-hum",
  classroom: "classroom-clock",
  closedExhibit: "exhibit-air",
  archiveRoom: "archive-paper",
  oldStairwell: "stairwell-wind",
  undergroundStorage: "storage-pipes",
  hiddenPassage: "passage-whisper",
  forgottenRoom: "forgotten-room",
  sealedMemoryRoom: "sealed-room",
};

function volume(settings, category, gain = 1) {
  const master = Number(settings.masterVolume ?? 100);
  const level = Number(settings[category] ?? 100);

  return Math.max(
    0,
    Math.min(1, (master * level * gain) / 10000)
  );
}

// ==========================================
// 일반 효과음
// ==========================================
export function playEffect(path, gain = 0.45) {
  const sound = new Audio(`/assets/audio/${path}`);
  sound.volume = volume(
    loadSettings(),
    "effectVolume",
    gain
  );

  sound.play().catch(() => {});
  return sound;
}

// ==========================================
// 발걸음 전용 오디오
// ==========================================
export function useFootstepAudio(
  walking,
  running = false,
  scene = "hallway",
  blocked = false
) {
  useEffect(() => {
    if (!walking || blocked) return;

    const woodScenes = [
      "dream_start",
      "classroom",
      "archiveRoom",
    ];

    const surface = woodScenes.includes(scene)
      ? "wood"
      : "tile";

    let active = true;
    let stepIndex = 0;
    let currentSound = null;

    const sounds = [1, 2].map((number) => {
      const sound = new Audio(
        `/assets/audio/footsteps/footstep-${surface}-0${number}.wav`
      );
      sound.preload = "auto";
      return sound;
    });

    const stop = () => {
      if (currentSound) {
        currentSound.pause();
        currentSound.currentTime = 0;
        currentSound = null;
      }
    };

    const playStep = () => {
      if (!active) return;

      stop();

      const sound = sounds[stepIndex % sounds.length];
      stepIndex += 1;

      sound.volume = volume(
        loadSettings(),
        "effectVolume",
        running ? 0.32 : 0.24
      );

      sound.currentTime = 0;
      currentSound = sound;
      sound.play().catch(() => {});
    };

    playStep();

    const interval = window.setInterval(
      playStep,
      running ? 260 : 420
    );

    return () => {
      active = false;
      window.clearInterval(interval);
      stop();
      sounds.forEach((sound) => {
        sound.pause();
        sound.currentTime = 0;
      });
    };
  }, [walking, running, scene, blocked]);
}

// ==========================================
// 배경음악 및 환경음
// ==========================================
export function useSceneAudio(
  scene,
  chase = false,
  blocked = false,
  settings
) {
  const [savedSettings, setSavedSettings] =
    useState(loadSettings);

  useEffect(() => {
    const refresh = () =>
      setSavedSettings(loadSettings());

    window.addEventListener(
      "memory-forest-settings-changed",
      refresh
    );

    return () => {
      window.removeEventListener(
        "memory-forest-settings-changed",
        refresh
      );
    };
  }, []);

  const current = settings || savedSettings;
  const master = current.masterVolume;
  const musicLevel = current.musicVolume;
  const effectLevel = current.effectVolume;

  useEffect(() => {
    if (!scene || blocked) return;

    const config = current;
    const name = chase
      ? `${chase}-chase`
      : music[scene];

    const tracks = [];

    if (name) {
      tracks.push([
        `bgm/bgm-${name}.mp3`,
        "musicVolume",
        0.4,
      ]);
    }

    if (ambience[scene] && !chase) {
      tracks.push([
        `ambience/amb-${ambience[scene]}.mp3`,
        "effectVolume",
        0.22,
      ]);
    }

    const sounds = tracks.map(
      ([path, category, gain]) => {
        const sound = new Audio(
          `/assets/audio/${path}`
        );

        sound.loop = true;
        sound.volume = volume(
          config,
          category,
          gain
        );

        sound.play().catch(() => {});
        return sound;
      }
    );

    const resume = () => {
      sounds.forEach((sound) => {
        if (sound.paused) {
          sound.play().catch(() => {});
        }
      });
    };

    window.addEventListener("pointerdown", resume);
    window.addEventListener("keydown", resume);

    return () => {
      window.removeEventListener(
        "pointerdown",
        resume
      );
      window.removeEventListener(
        "keydown",
        resume
      );

      sounds.forEach((sound) => {
        sound.pause();
        sound.currentTime = 0;
      });
    };
  }, [
    scene,
    chase,
    blocked,
    master,
    musicLevel,
    effectLevel,
  ]);
}
