import { useEffect, useState } from "react";
import { deleteSave, formatSaveDate, getSaveSlots, MANUAL_SAVE_SLOTS } from "./demoStorage";
import "./SaveMenu.css";

function readSlots() {
  try { return getSaveSlots(); }
  catch (error) { console.error("저장 기록 읽기 실패:", error); return {}; }
}
function getSaveDate(save) {
  return save?.savedAt ?? save?.updatedAt ?? save?.timestamp ?? save?.date ?? null;
}

export default function SaveMenu({ onClose, onLoad }) {
  const [slots, setSlots] = useState(readSlots);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const refresh = () => setSlots(readSlots());
    window.addEventListener("memory-forest-saves-changed", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("memory-forest-saves-changed", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const selectedSave = selectedSlot == null ? null : slots[selectedSlot];

  function confirmDelete() {
    if (deleteTarget == null) return;
    const target = deleteTarget;
    if (!deleteSave(target)) {
      setError("삭제하지 못했습니다. 저장 공간을 확인해 주세요.");
      return;
    }
    setSlots(readSlots());
    if (selectedSlot === String(target)) setSelectedSlot(null);
    setDeleteTarget(null);
    setError("");
  }

  return (
    <div className="mf-save-overlay">
      <section className="mf-save-panel" role="dialog" aria-modal="true" aria-labelledby="mf-save-title">
        <header className="mf-save-header">
          <p className="mf-save-subtitle">MEMORY FOREST / RECORDS</p>
          <h2 id="mf-save-title">저장 기록</h2>
          <p className="mf-save-description">잊혀진 기억의 흔적</p>
        </header>
        <div className="mf-save-divider" />
        <div className="mf-save-list">
          {[1, 2, 3].map((slotId) => {
            const save = slots[slotId];
            const key = String(slotId);
            return (
              <div key={slotId} className={`mf-save-slot-row ${selectedSlot === key ? "selected" : ""} ${!save ? "empty" : ""}`}>
                <button
                  type="button"
                  className="mf-save-slot mf-save-slot-main"
                  disabled={!save}
                  aria-label={`저장 슬롯 ${slotId}${save ? " 선택" : " 비어 있음"}`}
                  onClick={() => setSelectedSlot(key)}
                  onDoubleClick={() => save && onLoad(save)}
                >
                  <span className="mf-save-slot-number">SLOT {String(slotId).padStart(2, "0")}</span>
                  <span className="mf-save-slot-content">
                    <strong>{save ? save.chapterName ?? save.chapter ?? save.location ?? "기억의 숲" : "빈 기록"}</strong>
                    <small>{save ? formatSaveDate(getSaveDate(save)) : "아직 기록되지 않은 기억"}</small>
                  </span>
                  <span className="mf-save-slot-mark">{save ? "◆" : "—"}</span>
                </button>
                <button
                  type="button"
                  className="mf-save-trash"
                  disabled={!save}
                  aria-label={`저장 슬롯 ${slotId} 삭제`}
                  title={`슬롯 ${slotId} 삭제`}
                  onClick={() => { setError(""); setDeleteTarget(slotId); }}
                >
                  <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 6h18M8 6V4h8v2M5 6l1 14h12l1-14M10 10v7M14 10v7" />
                  </svg>
                </button>
              </div>
            );
          })}
        </div>
        <p className="mf-save-hint">불러올 기억을 선택해 주세요.</p>
        <footer className="mf-save-footer">
          <button type="button" className="mf-save-back" onClick={onClose}>닫기</button>
          <button type="button" className="mf-save-load" disabled={!selectedSave} onClick={() => selectedSave && onLoad(selectedSave)}>불러오기</button>
        </footer>
        <p className="mf-save-bottom-text">SOME MEMORIES SHOULD REMAIN FORGOTTEN</p>

        {deleteTarget !== null && (
          <div className="mf-save-confirm-overlay">
            <div className="mf-save-confirm" role="alertdialog" aria-modal="true" aria-labelledby="mf-delete-title" aria-describedby="mf-delete-desc">
              <h3 id="mf-delete-title">기억을 지우시겠습니까?</h3>
              <p id="mf-delete-desc">저장 슬롯 {String(deleteTarget).padStart(2, "0")}의 기록이 영구적으로 삭제됩니다.</p>
              {error && <p className="mf-save-delete-error" role="alert">{error}</p>}
              <div className="mf-save-confirm-actions">
                <button type="button" className="mf-save-confirm-cancel" onClick={() => { setDeleteTarget(null); setError(""); }}>취소</button>
                <button type="button" className="mf-save-confirm-delete" onClick={confirmDelete}>삭제</button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
