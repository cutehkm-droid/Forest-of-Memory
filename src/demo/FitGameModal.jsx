import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./FitGameModal.css";

export default function FitGameModal({ children }) {
  const panelRef = useRef(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;

    const updateScale = () => {
      // 16:9 게임 화면의 실제 표시 크기
      const gameWidth = Math.min(
        window.innerWidth,
        window.innerHeight * (16 / 9)
      );

      const gameHeight = gameWidth * (9 / 16);

      // 설정창이 게임 화면의 90%를 넘지 않도록
      const maxWidth = gameWidth * 0.9;
      const maxHeight = gameHeight * 0.9;

      // 내부 콘텐츠의 원래 크기
      const contentWidth = panel.scrollWidth;
      const contentHeight = panel.scrollHeight;

      const nextScale = Math.min(
        1,
        maxWidth / Math.max(contentWidth, 1),
        maxHeight / Math.max(contentHeight, 1)
      );

      setScale(nextScale);
    };

    updateScale();

    const observer = new ResizeObserver(updateScale);
    observer.observe(panel);

    window.addEventListener("resize", updateScale);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateScale);
    };
  }, [children]);

  return createPortal(
    <div className="mf-fit-modal-overlay">
      <div
        ref={panelRef}
        className="mf-fit-modal-panel"
        style={{
          transform: `scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}