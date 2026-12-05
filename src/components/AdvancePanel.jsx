import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  formatDecimalInputString,
  formatDisplayNumber,
  formatExpressionDisplay,
  formatPlainNumber,
} from "../utils/calculator";
import { copyTextToClipboard } from "../utils/storageAndFiles";
import {
  BASE_UNIT_SYMBOLS,
  SI_UNIT_CATEGORIES,
  convertCategoryUnit,
  formatScientificAndSi,
  getDisplayUnitSymbol,
  getUnitCategory,
  toSuperscript,
} from "../utils/unitPrefixes";

const QUICK_UNIT_POWERS = [
  { label: "10⁻⁹", value: "0.000000001" },
  { label: "10⁻⁶", value: "0.000001" },
  { label: "10⁻³", value: "0.001" },
  { label: "1", value: "1" },
  { label: "10³", value: "1000" },
  { label: "10⁶", value: "1000000" },
];

export default function AdvancePanel({
  expression,
  result,
  isEvaluated,
  angleMode,
  isActive,
  onToggleAngleMode,
  onInput,
  onScientificToken,
  onPasteDigits,
  onClear,
  onDelete,
  onEqual,
  onInsertTextToNote,
  onSaveUnitHistory,
}) {
  const [subTab, setSubTab] = useState("sci"); // "sci" | "si"
  const [copiedMode, setCopiedMode] = useState(null);
  const scopeRef = useRef(null);
  const copyTimerRef = useRef(null);

  // SI Unit converter state
  const [categoryId, setCategoryId] = useState("time");
  const [baseSymbol, setBaseSymbol] = useState("s");
  const [fromUnitId, setFromUnitId] = useState("s");
  const [toUnitId, setToUnitId] = useState("ms");
  const [unitAmountText, setUnitAmountText] = useState("0.001");
  const unitInputRef = useRef(null);
  const pendingCaretRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isActive || subTab !== "sci") return undefined;

    const handleKeyDown = (e) => {
      if (!scopeRef.current || scopeRef.current.offsetParent === null) return;
      const target = e.target;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const key = e.key;
      if (/^[0-9]$/.test(key) || key === ".") {
        e.preventDefault();
        onInput(key);
      } else if (key === "+") {
        e.preventDefault();
        onInput("+");
      } else if (key === "-") {
        e.preventDefault();
        onInput("-");
      } else if (key === "*") {
        e.preventDefault();
        onInput("×");
      } else if (key === "/") {
        e.preventDefault();
        onInput("÷");
      } else if (key === "^") {
        e.preventDefault();
        onInput("^");
      } else if (key === "(" || key === ")") {
        e.preventDefault();
        onScientificToken("raw", key);
      } else if (key === "Backspace") {
        e.preventDefault();
        onDelete();
      } else if (key === "Escape") {
        e.preventDefault();
        onClear();
      } else if (key === "Enter" || key === "=") {
        const isOutsideCalcButton =
          target && target.tagName === "BUTTON" && !target.closest(".advance-keypad-scope");
        if (isOutsideCalcButton) return;
        e.preventDefault();
        onEqual();
      }
    };

    const handlePaste = (e) => {
      if (!scopeRef.current || scopeRef.current.offsetParent === null) return;
      const target = e.target;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const pasted = e.clipboardData?.getData("text");
      if (pasted && onPasteDigits) {
        onPasteDigits(pasted);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("paste", handlePaste);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("paste", handlePaste);
    };
  }, [
    isActive,
    onClear,
    onDelete,
    onEqual,
    onInput,
    onPasteDigits,
    onScientificToken,
    subTab,
  ]);

  const formattedUnitAmount = useMemo(
    () => formatDecimalInputString(unitAmountText),
    [unitAmountText],
  );

  useLayoutEffect(() => {
    if (pendingCaretRef.current !== null && unitInputRef.current) {
      const pos = pendingCaretRef.current;
      unitInputRef.current.setSelectionRange(pos, pos);
      pendingCaretRef.current = null;
    }
  }, [formattedUnitAmount]);

  const handleUnitAmountChange = (e) => {
    const rawInput = e.target.value;
    const caret = e.target.selectionStart ?? rawInput.length;

    let rawCharsBeforeCaret = 0;
    let seenDot = false;
    for (let i = 0; i < caret; i += 1) {
      const ch = rawInput[i];
      if (/[0-9]/.test(ch)) {
        rawCharsBeforeCaret += 1;
      } else if (ch === "." && !seenDot) {
        rawCharsBeforeCaret += 1;
        seenDot = true;
      } else if (ch === "-" && i === 0) {
        rawCharsBeforeCaret += 1;
      }
    }

    let cleaned = "";
    let hasDot = false;
    for (let idx = 0; idx < rawInput.length; idx += 1) {
      const ch = rawInput[idx];
      if (ch === "-" && idx === 0 && cleaned === "") {
        cleaned += "-";
      } else if (/[0-9]/.test(ch)) {
        cleaned += ch;
      } else if (ch === "." && !hasDot) {
        if (cleaned === "" || cleaned === "-") {
          cleaned += "0.";
          rawCharsBeforeCaret += 1;
        } else {
          cleaned += ".";
        }
        hasDot = true;
      }
    }

    const nextFormatted = formatDecimalInputString(cleaned);
    let nextCaret = 0;
    let counted = 0;
    while (nextCaret < nextFormatted.length && counted < rawCharsBeforeCaret) {
      if (/[0-9.\-]/.test(nextFormatted[nextCaret])) {
        counted += 1;
      }
      nextCaret += 1;
    }

    pendingCaretRef.current = nextCaret;
    setUnitAmountText(cleaned);
  };

  const handleCopy = async (mode, text) => {
    if (!text) return;
    const ok = await copyTextToClipboard(text);
    if (!ok) return;
    setCopiedMode(mode);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedMode(null), 1600);
  };

  // Scientific readout values
  const hasValidResult = result !== "" && result !== "Error";
  const formattedExpression = formatExpressionDisplay(expression);
  const formattedResult =
    result === "Error" ? "Error" : result ? formatDisplayNumber(result, 10) : "";
  const plainResult = hasValidResult ? formatPlainNumber(result, 10) : "";
  const sciInfo = useMemo(
    () => (hasValidResult ? formatScientificAndSi(result) : null),
    [hasValidResult, result],
  );

  // SI Converter values
  const category = useMemo(() => getUnitCategory(categoryId), [categoryId]);
  const numericUnitAmount = useMemo(() => {
    if (!unitAmountText || unitAmountText === "-") return NaN;
    const n = Number(unitAmountText);
    return Number.isFinite(n) ? n : NaN;
  }, [unitAmountText]);

  const fromUnit = category.units.find((u) => u.id === fromUnitId) || category.units[0];
  const toUnit = category.units.find((u) => u.id === toUnitId) || category.units[1] || category.units[0];

  const convertedUnitValue = useMemo(() => {
    if (Number.isNaN(numericUnitAmount)) return null;
    return convertCategoryUnit(numericUnitAmount, fromUnit.id, toUnit.id, category.id);
  }, [numericUnitAmount, fromUnit.id, toUnit.id, category.id]);

  const fromSymbol = getDisplayUnitSymbol(fromUnit, category.id, baseSymbol);
  const toSymbol = getDisplayUnitSymbol(toUnit, category.id, baseSymbol);
  const formattedUnitConverted =
    convertedUnitValue !== null ? formatDisplayNumber(convertedUnitValue, 10) : "-";
  const plainUnitConverted =
    convertedUnitValue !== null ? formatPlainNumber(convertedUnitValue, 10) : "";
  const unitSciInfo = useMemo(
    () => (convertedUnitValue !== null ? formatScientificAndSi(convertedUnitValue) : null),
    [convertedUnitValue],
  );

  const handleCategoryChange = (nextCategoryId) => {
    const nextCat = getUnitCategory(nextCategoryId);
    setCategoryId(nextCat.id);
    setFromUnitId(nextCat.defaultFrom);
    setToUnitId(nextCat.defaultTo);
  };

  const handleSendSciToSiConverter = () => {
    if (!hasValidResult) return;
    setUnitAmountText(formatPlainNumber(result, 12));
    setSubTab("si");
  };

  return (
    <div ref={scopeRef} className="advance-panel advance-keypad-scope">
      <div className="advance-subbar">
        <div className="submode-pills" role="tablist" aria-label="เครื่องมือขั้นสูง">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "sci"}
            className={`filter-pill ${subTab === "sci" ? "is-active" : ""}`}
            onClick={() => setSubTab("sci")}
          >
            คำนวณยกกำลัง / วิทย์
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "si"}
            className={`filter-pill ${subTab === "si" ? "is-active" : ""}`}
            onClick={() => setSubTab("si")}
          >
            แปลงหน่วย SI (10⁻³ / ms)
          </button>
        </div>

        {subTab === "sci" && (
          <button
            type="button"
            className="angle-badge-btn"
            onClick={onToggleAngleMode}
            title="สลับหน่วยมุมสำหรับ sin, cos, tan (องศา / เรเดียน)"
          >
            {angleMode}
          </button>
        )}
      </div>

      {subTab === "sci" ? (
        <>
          <div className="screen" aria-live="polite">
            <div className="expression-text">{formattedExpression || "0"}</div>
            <div className={`result-text ${result === "Error" ? "is-error" : ""}`}>
              {formattedResult ? `= ${formattedResult}` : ""}
            </div>
            {sciInfo && (
              <div className="sci-readout-line">
                <span>{sciInfo.sciText}</span>
                {sciInfo.siHint && sciInfo.siHint.power10 !== 0 && (
                  <>
                    <span>•</span>
                    <span className="si-hint-highlight">
                      {sciInfo.siHint.scaledDisplay} {sciInfo.siHint.symbol || "ฐาน"} (
                      {sciInfo.siHint.thName})
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          {hasValidResult && (
            <div className="quick-result-actions">
              <button
                type="button"
                className="chip-btn"
                onClick={() =>
                  onInsertTextToNote(
                    `${formattedExpression} = ${formattedResult}${
                      sciInfo ? ` (${sciInfo.sciText})` : ""
                    }`,
                  )
                }
              >
                + ส่งเข้าโน้ต
              </button>
              <button
                type="button"
                className="chip-btn chip-btn-accent"
                onClick={handleSendSciToSiConverter}
                title="ส่งเลขนี้ไปแปลงเป็น ms / µs / หน่วย SI"
              >
                แปลงหน่วย SI →
              </button>
              <button
                type="button"
                className="chip-btn"
                onClick={() => handleCopy("sci-comma", formattedResult)}
              >
                {copiedMode === "sci-comma" ? "คัดลอกแล้ว ✓" : `คัดลอก ${formattedResult}`}
              </button>
              {formattedResult !== plainResult && (
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => handleCopy("sci-plain", plainResult)}
                >
                  {copiedMode === "sci-plain" ? "คัดลอกแล้ว ✓" : `คัดลอก ${plainResult}`}
                </button>
              )}
            </div>
          )}

          {/* Scientific & Powers rows */}
          <div className="sci-grid">
            <button
              type="button"
              className="btn-sci"
              onClick={() => onScientificToken("raw", "(")}
            >
              (
            </button>
            <button
              type="button"
              className="btn-sci"
              onClick={() => onScientificToken("raw", ")")}
            >
              )
            </button>
            <button
              type="button"
              className="btn-sci btn-sci-accent"
              onClick={() => onInput("^")}
              title="ยกกำลัง เช่น 2^10 หรือ 10^-3"
            >
              xʸ
            </button>
            <button
              type="button"
              className="btn-sci btn-sci-accent"
              onClick={() => onScientificToken("tenPow")}
              title="ใส่ 10^ สำหรับเลขยกกำลัง เช่น 10^-3"
            >
              10ˣ
            </button>
            <button
              type="button"
              className="btn-sci btn-sci-accent"
              onClick={() => onScientificToken("timesTenPow")}
              title="คูณ 10 ยกกำลัง เช่น 5×10^-3"
            >
              ×10ⁿ
            </button>

            <button
              type="button"
              className="btn-sci"
              onClick={() => onScientificToken("square")}
              title="ยกกำลังสอง"
            >
              x²
            </button>
            <button
              type="button"
              className="btn-sci"
              onClick={() => onScientificToken("func", "√(")}
              title="รากที่สอง"
            >
              √
            </button>
            <button
              type="button"
              className="btn-sci"
              onClick={() => onScientificToken("func", "log(")}
              title="ลอการิทึมฐาน 10"
            >
              log
            </button>
            <button
              type="button"
              className="btn-sci"
              onClick={() => onScientificToken("func", "ln(")}
              title="ลอการิทึมฐานธรรมชาติ"
            >
              ln
            </button>
            <button
              type="button"
              className="btn-sci"
              onClick={() => onScientificToken("reciprocal")}
              title="ส่วนกลับ 1/x"
            >
              1/x
            </button>

            <button
              type="button"
              className="btn-sci"
              onClick={() => onScientificToken("func", "sin(")}
            >
              sin
            </button>
            <button
              type="button"
              className="btn-sci"
              onClick={() => onScientificToken("func", "cos(")}
            >
              cos
            </button>
            <button
              type="button"
              className="btn-sci"
              onClick={() => onScientificToken("func", "tan(")}
            >
              tan
            </button>
            <button
              type="button"
              className="btn-sci"
              onClick={() => onScientificToken("const", "π")}
            >
              π
            </button>
            <button
              type="button"
              className="btn-sci"
              onClick={() => onScientificToken("const", "e")}
            >
              e
            </button>
          </div>

          {/* Standard numeric keypad */}
          <div className="grid grid-compact">
            <button type="button" className="btn btn-compact btn-action" onClick={onClear}>
              AC
            </button>
            <button
              type="button"
              className="btn btn-compact btn-action"
              onClick={onDelete}
              aria-label="ลบ"
            >
              ⌫
            </button>
            <button
              type="button"
              className="btn btn-compact btn-action"
              onClick={() => onInput("^")}
              title="เครื่องหมายยกกำลัง ^"
            >
              ^
            </button>
            <button
              type="button"
              className="btn btn-compact btn-operator"
              onClick={() => onInput("÷")}
            >
              ÷
            </button>

            <button type="button" className="btn btn-compact" onClick={() => onInput("7")}>
              7
            </button>
            <button type="button" className="btn btn-compact" onClick={() => onInput("8")}>
              8
            </button>
            <button type="button" className="btn btn-compact" onClick={() => onInput("9")}>
              9
            </button>
            <button
              type="button"
              className="btn btn-compact btn-operator"
              onClick={() => onInput("×")}
            >
              ×
            </button>

            <button type="button" className="btn btn-compact" onClick={() => onInput("4")}>
              4
            </button>
            <button type="button" className="btn btn-compact" onClick={() => onInput("5")}>
              5
            </button>
            <button type="button" className="btn btn-compact" onClick={() => onInput("6")}>
              6
            </button>
            <button
              type="button"
              className="btn btn-compact btn-operator"
              onClick={() => onInput("-")}
            >
              -
            </button>

            <button type="button" className="btn btn-compact" onClick={() => onInput("1")}>
              1
            </button>
            <button type="button" className="btn btn-compact" onClick={() => onInput("2")}>
              2
            </button>
            <button type="button" className="btn btn-compact" onClick={() => onInput("3")}>
              3
            </button>
            <button
              type="button"
              className="btn btn-compact btn-operator"
              onClick={() => onInput("+")}
            >
              +
            </button>

            <button
              type="button"
              className="btn btn-compact btn-zero"
              onClick={() => onInput("0")}
            >
              0
            </button>
            <button type="button" className="btn btn-compact" onClick={() => onInput(".")}>
              .
            </button>
            <button
              type="button"
              className={`btn btn-compact btn-equal ${isEvaluated ? "is-evaluated" : ""}`}
              onClick={onEqual}
            >
              =
            </button>
          </div>
          <p className="keyboard-hint">
            ตัวอย่าง: กด 10ˣ แล้วกด - 3 = เพื่อคิด 10^-3 (0.001) หรือ 2^10
          </p>
        </>
      ) : (
        /* SI Prefix & Unit Converter Sub-tab */
        <div className="unit-converter-panel">
          <div className="field-group">
            <label htmlFor="si-category-select" className="field-label">
              หมวดหมู่หน่วยวัด
            </label>
            <select
              id="si-category-select"
              className="select-input"
              value={category.id}
              onChange={(e) => handleCategoryChange(e.target.value)}
            >
              {SI_UNIT_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          {category.supportsBaseSymbol && (
            <div className="field-group">
              <label htmlFor="si-base-symbol" className="field-label">
                หน่วยฐานที่ใช้คู่กัน (เช่น ms, mV, kHz)
              </label>
              <select
                id="si-base-symbol"
                className="select-input"
                value={baseSymbol}
                onChange={(e) => setBaseSymbol(e.target.value)}
              >
                {BASE_UNIT_SYMBOLS.map((item) => (
                  <option key={item.symbol} value={item.symbol}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="field-group">
            <div className="field-label-row">
              <label htmlFor="unit-amount-input" className="field-label">
                ค่าที่ต้องการแปลง
              </label>
              {hasValidResult && (
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={() => setUnitAmountText(formatPlainNumber(result, 12))}
                >
                  ใช้ผลคิดเลข ({formattedResult})
                </button>
              )}
            </div>
            <input
              ref={unitInputRef}
              id="unit-amount-input"
              type="text"
              inputMode="decimal"
              className="text-input amount-input"
              value={formattedUnitAmount}
              onChange={handleUnitAmountChange}
              placeholder="กรอกตัวเลข เช่น 0.001 หรือ 1000"
            />
            <div className="preset-row">
              {QUICK_UNIT_POWERS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className={`preset-pill ${unitAmountText === p.value ? "is-active" : ""}`}
                  onClick={() => setUnitAmountText(p.value)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="currency-pair-row">
            <div className="currency-select-wrap">
              <label htmlFor="from-unit-select" className="field-label">
                จากหน่วย
              </label>
              <select
                id="from-unit-select"
                className="select-input"
                value={fromUnit.id}
                onChange={(e) => setFromUnitId(e.target.value)}
              >
                {category.units.map((u) => {
                  const sym = getDisplayUnitSymbol(u, category.id, baseSymbol);
                  const powerLabel =
                    typeof u.power10 === "number" ? ` • 10${toSuperscript(u.power10)}` : "";
                  return (
                    <option key={u.id} value={u.id}>
                      {sym} ({u.name}
                      {powerLabel})
                    </option>
                  );
                })}
              </select>
            </div>

            <button
              type="button"
              className="swap-btn"
              onClick={() => {
                setFromUnitId(toUnit.id);
                setToUnitId(fromUnit.id);
              }}
              title="สลับหน่วย"
              aria-label="สลับหน่วย"
            >
              ⇄
            </button>

            <div className="currency-select-wrap">
              <label htmlFor="to-unit-select" className="field-label">
                เป็นหน่วย
              </label>
              <select
                id="to-unit-select"
                className="select-input"
                value={toUnit.id}
                onChange={(e) => setToUnitId(e.target.value)}
              >
                {category.units.map((u) => {
                  const sym = getDisplayUnitSymbol(u, category.id, baseSymbol);
                  const powerLabel =
                    typeof u.power10 === "number" ? ` • 10${toSuperscript(u.power10)}` : "";
                  return (
                    <option key={u.id} value={u.id}>
                      {sym} ({u.name}
                      {powerLabel})
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="conversion-result-card" aria-live="polite">
            <div className="conversion-equation">
              {Number.isNaN(numericUnitAmount)
                ? "0"
                : formatDisplayNumber(numericUnitAmount, 10)}{" "}
              {fromSymbol} =
            </div>
            <div className="conversion-main-value">
              {formattedUnitConverted} <span className="currency-code-badge">{toSymbol}</span>
            </div>
            {unitSciInfo && (
              <div className="unit-rates-meta">
                <span>
                  รูปสัญกรณ์: {unitSciInfo.sciText} {toSymbol}
                </span>
              </div>
            )}

            <div className="quick-result-actions">
              <button
                type="button"
                className="chip-btn chip-btn-accent"
                disabled={convertedUnitValue === null}
                onClick={() =>
                  onSaveUnitHistory({
                    expression: `${formatDisplayNumber(numericUnitAmount, 10)} ${fromSymbol} → ${toSymbol}`,
                    result: `${formattedUnitConverted} ${toSymbol}`,
                    rawResult: plainUnitConverted,
                  })
                }
              >
                + บันทึกลงประวัติ
              </button>
              <button
                type="button"
                className="chip-btn"
                disabled={convertedUnitValue === null}
                onClick={() =>
                  onInsertTextToNote(
                    `${formatDisplayNumber(numericUnitAmount, 10)} ${fromSymbol} = ${formattedUnitConverted} ${toSymbol}`,
                  )
                }
              >
                + ส่งเข้าโน้ต
              </button>
              {convertedUnitValue !== null && (
                <>
                  <button
                    type="button"
                    className="chip-btn"
                    onClick={() => handleCopy("si-comma", formattedUnitConverted)}
                  >
                    {copiedMode === "si-comma"
                      ? "คัดลอกแล้ว ✓"
                      : `คัดลอก ${formattedUnitConverted}`}
                  </button>
                  {formattedUnitConverted !== plainUnitConverted && (
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() => handleCopy("si-plain", plainUnitConverted)}
                    >
                      {copiedMode === "si-plain"
                        ? "คัดลอกแล้ว ✓"
                        : `คัดลอก ${plainUnitConverted}`}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* All units scale reference table */}
          <div className="watchlist-box">
            <div className="watchlist-header">
              <div>
                <h3 className="subpanel-title">ตารางเทียบทุกหน่วย ({category.label})</h3>
                <p className="subpanel-subtitle">คลิกแถวเพื่อเลือกเป็นหน่วยปลายทาง</p>
              </div>
            </div>

            <div className="watchlist-list" role="list">
              {category.units.map((u) => {
                const sym = getDisplayUnitSymbol(u, category.id, baseSymbol);
                const val = Number.isNaN(numericUnitAmount)
                  ? null
                  : convertCategoryUnit(numericUnitAmount, fromUnit.id, u.id, category.id);
                const isSelected = u.id === toUnit.id;
                const powerBadge =
                  typeof u.power10 === "number" ? `10${toSuperscript(u.power10)}` : "";

                return (
                  <button
                    key={u.id}
                    type="button"
                    role="listitem"
                    className={`watchlist-row ${isSelected ? "is-highlighted" : ""}`}
                    onClick={() => setToUnitId(u.id)}
                  >
                    <div className="watchlist-country">
                      <span className="si-power-badge">{powerBadge || "×"}</span>
                      <div className="watchlist-names">
                        <span className="currency-code">{sym}</span>
                        <span className="currency-name">{u.name}</span>
                      </div>
                    </div>
                    <div className="watchlist-rate">
                      <span className="rate-number">
                        {val !== null ? formatDisplayNumber(val, 10) : "-"}
                      </span>
                      <span className="rate-pair-caption">{sym}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
