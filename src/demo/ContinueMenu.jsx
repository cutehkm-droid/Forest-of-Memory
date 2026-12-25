import { useEffect, useMemo, useState } from "react";
import { getSaveSlots, formatSaveDate } from "./demoStorage";
import "./ContinueMenu.css";

function safeRead() {
  try { return getSaveSlots() || {}; }
  catch (error) { console.error("이어하기 기록 확인 실패", error); return {}; }
}
function getTime(save) {
  const raw = save?.savedAt ?? save?.updatedAt ?? save?.timestamp ?? save?.date;
  const value = typeof raw === "number" && raw < 1e11 ? raw * 1000 : raw;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
}
export default function ContinueMenu({ onClose, onLoad, onOpenRecords }) {
  const [slots, setSlots] = useState(safeRead);
  useEffect(() => {
    const update = () => setSlots(safeRead());
    window.addEventListener("memory-forest-saves-changed", update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener("memory-forest-saves-changed", update);
      window.removeEventListener("storage", update);
    };
  }, []);
  const latest = useMemo(() => {
    const candidates = [1, 2, 3, "auto"]
      .map(id => ({ id, save: slots[id] }))
      .filter(entry => entry.save);
    candidates.sort((a, b) => getTime(b.save) - getTime(a.save));
    return candidates[0] || null;
  }, [slots]);
  const save = latest?.save;
  const chapter = save?.chapterName ?? save?.chapter ?? save?.location ?? "기억의 숲";
  const savedDate = save ? (save.savedAt ?? save.updatedAt ?? save.timestamp ?? save.date) : null;
  return (
    <div className="mf-continue-overlay">
      <section className="mf-continue-panel" role="dialog" aria-modal="true" aria-labelledby="mf-continue-title">
        <div className="mf-continue-topline">MEMORY FOREST <span>THE LAST MEMORY</span></div>
        <div className="mf-continue-emblem" aria-hidden="true">✦</div>
        <h2 id="mf-continue-title">이어하기</h2>
        <p className="mf-continue-subtitle">멈춰 있던 기억의 끝에서 다시 시작합니다.</p>
        <div className="mf-continue-record">
          <span className="mf-continue-label">가장 최근의 기억</span>
          {save ? (
            <>
              <strong>{chapter}</strong>
              <p>{latest.id === "auto" ? "자동 저장" : `저장 슬롯 ${String(latest.id).padStart(2, "0")}`}</p>
              <time>{savedDate ? formatSaveDate(savedDate) : "저장 시각 정보 없음"}</time>
            </>
          ) : (
            <><strong>아직 남겨진 기억이 없습니다</strong><p>새 게임을 시작해 기록을 남겨 주세요.</p></>
          )}
        </div>
        <button type="button" className="mf-continue-primary" disabled={!save} onClick={() => save && onLoad?.(save)}>
          ▶ 마지막 기억에서 시작
        </button>
        <div className="mf-continue-actions">
          {onOpenRecords && <button type="button" onClick={onOpenRecords}>다른 저장 기록 보기</button>}
          <button type="button" onClick={onClose}>돌아가기</button>
        </div>
        <div className="mf-continue-footer">THE FOREST REMEMBERS</div>
      </section>
    </div>
  );
}
