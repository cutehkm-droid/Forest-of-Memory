import { useEffect, useRef } from "react";

export default function useKeyboard() {
  const keysRef = useRef({});

  useEffect(() => {
    function handleKeyDown(event) {
      const key = event.key.toLowerCase();

      const preventKeys = [
        "arrowup",
        "arrowdown",
        "arrowleft",
        "arrowright",
        "w",
        "a",
        "s",
        "d",
        "e",
      ];

      if (preventKeys.includes(key)) {
        event.preventDefault();
      }

      keysRef.current[key] = true;
    }

    function handleKeyUp(event) {
      const key = event.key.toLowerCase();

      keysRef.current[key] = false;
    }

    function handleWindowBlur() {
      keysRef.current = {};
    }

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    window.addEventListener(
      "keyup",
      handleKeyUp
    );

    window.addEventListener(
      "blur",
      handleWindowBlur
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );

      window.removeEventListener(
        "keyup",
        handleKeyUp
      );

      window.removeEventListener(
        "blur",
        handleWindowBlur
      );
    };
  }, []);

  return keysRef;
}