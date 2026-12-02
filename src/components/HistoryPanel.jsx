import React, { useEffect, useMemo, useRef, useState } from "react";
import { formatExpressionDisplay, formatPlainNumber } from "../utils/calculator";
import { copyTextToClipboard, formatThaiDateTime } from "../utils/storageAndFiles";

function getCopyableValues(item) {
  const withCommas =
    item.kind === "currency"
      ? item.result.replace(/\s+[A-Z]{2,}$/, "").trim()
      : String(item.result || "").trim();

  const withoutCommas = item.rawResult
    ? formatPlainNumber(item.rawResult, item.kind === "currency" ? 4 : 10)
    : withCommas.replace(/,/g, "");

  return { withCommas, withoutCommas };
}

export default function HistoryPanel({
  history,
  onUpdateItemNote,
  onDeleteItem,
  onClearAll,
  onUseResult,
  onSendToNote,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [kindFilter, setKindFilter] = useState("all"); // "all" | "basic" | "currency"
  const [confirmClear, setConfirmClear] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null); // `${item.id}:comma` | `${item.id}:plain`
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qPlain = q.replace(/,/g, "");
    return history.filter((item) => {
      if (kindFilter !== "all" && item.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        item.expression.toLowerCase().includes(q) ||
        item.result.toLowerCase().includes(q) ||
        (item.rawResult && item.rawResult.toLowerCase().includes(qPlain)) ||
        (item.note && item.note.toLowerCase().includes(q))
      );
    });
  }, [history, kindFilter, searchQuery]);

  const handleCopyValue = async (key, text) => {
    const ok = await copyTextToClipboard(text);
    if (!ok) return;
    setCopiedKey(key);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1600);
  };

  return (
    <section className="panel-card history-panel" aria-label="ประวัติการคำนวณ">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">ประวัติการคำนวณ</h2>
          <p className="panel-subtitle">
            บันทึกอัตโนมัติ ({history.length} รายการ) • คัดลอกได้ทั้งแบบมีและไม่มีจุลภาค
          </p>
        </div>

        {history.length > 0 && (
          <div className="clear-actions">
            {confirmClear ? (
              <>
                <button
                  type="button"
                  className="chip-btn chip-btn-danger"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                >
                  ยืนยันล้าง
                </button>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => setConfirmClear(false)}
                >
                  ยกเลิก
                </button>
              </>
            ) : (
              <button
                type="button"
                className="chip-btn"
                onClick={() => setConfirmClear(true)}
              >
                ล้างทั้งหมด
              </button>
            )}
          </div>
        )}
      </div>

      <div className="history-filters">
        <input
          type="search"
          className="text-input search-input"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="ค้นหาตัวเลขหรือโน้ตกำกับ..."
        />
        <div className="filter-pills" role="group" aria-label="ตัวกรองประเภทประวัติ">
          <button
            type="button"
            className={`filter-pill ${kindFilter === "all" ? "is-active" : ""}`}
            onClick={() => setKindFilter("all")}
          >
            ทั้งหมด
          </button>
          <button
            type="button"
            className={`filter-pill ${kindFilter === "basic" ? "is-active" : ""}`}
            onClick={() => setKindFilter("basic")}
          >
            คำนวณ
          </button>
          <button
            type="button"
            className={`filter-pill ${kindFilter === "currency" ? "is-active" : ""}`}
            onClick={() => setKindFilter("currency")}
          >
            ค่าเงิน
          </button>
        </div>
      </div>

      <div className="history-list">
        {history.length === 0 ? (
          <div className="empty-state">
            <p className="empty-title">ยังไม่มีประวัติการคำนวณ</p>
            <p className="empty-desc">
              กดปุ่ม <code>=</code> ในเครื่องคิดเลข หรือกดบันทึกจากการแปลงค่าเงิน
              เพื่อเก็บประวัติไว้ดูและจดโน้ตกำกับได้ที่นี่
            </p>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="empty-state">
            <p className="empty-title">ไม่พบรายการที่ตรงกับคำค้นหา</p>
          </div>
        ) : (
          filteredHistory.map((item) => {
            const displayExpr =
              item.kind === "basic"
                ? formatExpressionDisplay(item.expression)
                : item.expression;
            const { withCommas, withoutCommas } = getCopyableValues(item);
            const hasCommaVariant = withCommas !== withoutCommas;
            const commaKey = `${item.id}:comma`;
            const plainKey = `${item.id}:plain`;

            return (
              <article key={item.id} className="history-item">
                <div className="history-item-top">
                  <span className={`kind-badge ${item.kind === "currency" ? "is-currency" : ""}`}>
                    {item.kind === "currency" ? "ค่าเงิน" : "คำนวณ"}
                  </span>
                  <span className="history-time">{formatThaiDateTime(item.timestamp)}</span>
                </div>

                <div className="history-math">
                  <div className="history-expr">{displayExpr}</div>
                  <div className="history-res">= {item.result}</div>
                </div>

                <div className="history-copy-row" aria-label="คัดลอกผลลัพธ์">
                  <button
                    type="button"
                    className="copy-variant-btn"
                    onClick={() => handleCopyValue(commaKey, withCommas)}
                    title={`คัดลอก: ${withCommas}`}
                  >
                    <span className="copy-variant-label">
                      {hasCommaVariant ? "มี ," : "คัดลอก"}
                    </span>
                    <span className="copy-variant-value">
                      {copiedKey === commaKey ? "คัดลอกแล้ว ✓" : withCommas}
                    </span>
                  </button>

                  {hasCommaVariant && (
                    <button
                      type="button"
                      className="copy-variant-btn"
                      onClick={() => handleCopyValue(plainKey, withoutCommas)}
                      title={`คัดลอกแบบไม่มีจุลภาค: ${withoutCommas}`}
                    >
                      <span className="copy-variant-label">ไม่มี ,</span>
                      <span className="copy-variant-value">
                        {copiedKey === plainKey ? "คัดลอกแล้ว ✓" : withoutCommas}
                      </span>
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  className="history-note-input"
                  value={item.note || ""}
                  onChange={(e) => onUpdateItemNote(item.id, e.target.value)}
                  placeholder="จดโน้ตกำกับรายการนี้ เช่น ค่าอาหาร, ค่าตั๋ว..."
                  aria-label={`โน้ตกำกับสำหรับ ${displayExpr}`}
                />

                <div className="history-item-actions">
                  <button
                    type="button"
                    className="chip-btn"
                    onClick={() => onUseResult(item)}
                    title="นำผลลัพธ์กลับไปคำนวณต่อ"
                  >
                    ใช้ค่าต่อ
                  </button>
                  <button
                    type="button"
                    className="chip-btn chip-btn-accent"
                    onClick={() => onSendToNote(item)}
                    title="แทรกรายการนี้เข้าไปในหน้าต่างโน้ต"
                  >
                    + เข้าโน้ต
                  </button>
                  <button
                    type="button"
                    className="chip-btn chip-btn-danger-subtle"
                    onClick={() => onDeleteItem(item.id)}
                    aria-label="ลบรายการนี้"
                  >
                    ลบ
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
