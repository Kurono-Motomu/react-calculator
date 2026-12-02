import React, { useEffect, useRef, useState } from "react";
import {
  formatDisplayNumber,
  formatExpressionDisplay,
  formatPlainNumber,
} from "../utils/calculator";
import { copyTextToClipboard } from "../utils/storageAndFiles";

export default function CalculatorPanel({
  expression,
  result,
  isEvaluated,
  isActive,
  onInput,
  onPasteDigits,
  onPercentage,
  onClear,
  onDelete,
  onEqual,
  onSendResultToCurrency,
  onInsertResultToNote,
}) {
  const scopeRef = useRef(null);
  const [copiedMode, setCopiedMode] = useState(null); // "comma" | "plain" | null
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isActive) return undefined;

    const handleKeyDown = (e) => {
      if (!scopeRef.current || scopeRef.current.offsetParent === null) {
        return;
      }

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
        return;
      }
      if (key === "+") {
        e.preventDefault();
        onInput("+");
        return;
      }
      if (key === "-") {
        e.preventDefault();
        onInput("-");
        return;
      }
      if (key === "*") {
        e.preventDefault();
        onInput("×");
        return;
      }
      if (key === "/") {
        e.preventDefault();
        onInput("÷");
        return;
      }
      if (key === "%") {
        e.preventDefault();
        onPercentage();
        return;
      }
      if (key === "Backspace") {
        e.preventDefault();
        onDelete();
        return;
      }
      if (key === "Escape") {
        e.preventDefault();
        onClear();
        return;
      }
      if (key === "Enter" || key === "=") {
        const isOutsideCalcButton =
          target && target.tagName === "BUTTON" && !target.closest(".calc-keypad-scope");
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
  }, [isActive, onClear, onDelete, onEqual, onInput, onPasteDigits, onPercentage]);

  const hasValidResult = result !== "" && result !== "Error";
  const formattedExpression = formatExpressionDisplay(expression);
  const formattedResult =
    result === "Error" ? "Error" : result ? formatDisplayNumber(result, 10) : "";
  const plainResult = hasValidResult ? formatPlainNumber(result, 10) : "";

  const handleCopy = async (mode, text) => {
    const ok = await copyTextToClipboard(text);
    if (!ok) return;
    setCopiedMode(mode);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedMode(null), 1600);
  };

  return (
    <div ref={scopeRef} className="calc-keypad-scope">
      <div className="screen" aria-live="polite">
        <div className="expression-text">{formattedExpression || "0"}</div>
        <div className={`result-text ${result === "Error" ? "is-error" : ""}`}>
          {formattedResult ? `= ${formattedResult}` : ""}
        </div>
      </div>

      {hasValidResult && (
        <div className="quick-result-actions">
          <button
            type="button"
            className="chip-btn"
            onClick={() => onInsertResultToNote(expression, result)}
            title="ส่งผลลัพธ์นี้เข้าไปจดในหน้าต่างโน้ต"
          >
            + ส่งเข้าโน้ต
          </button>
          <button
            type="button"
            className="chip-btn chip-btn-accent"
            onClick={() => onSendResultToCurrency(result)}
            title="นำตัวเลขนี้ไปแปลงสกุลเงิน"
          >
            แปลงค่าเงิน →
          </button>
          <button
            type="button"
            className="chip-btn"
            onClick={() => handleCopy("comma", formattedResult)}
            title={`คัดลอกแบบมีจุลภาค: ${formattedResult}`}
          >
            {copiedMode === "comma" ? "คัดลอกแล้ว ✓" : `คัดลอก ${formattedResult}`}
          </button>
          {formattedResult !== plainResult && (
            <button
              type="button"
              className="chip-btn"
              onClick={() => handleCopy("plain", plainResult)}
              title={`คัดลอกแบบไม่มีจุลภาค: ${plainResult}`}
            >
              {copiedMode === "plain" ? "คัดลอกแล้ว ✓" : `คัดลอก ${plainResult}`}
            </button>
          )}
        </div>
      )}

      <div className="grid">
        <button type="button" className="btn btn-action" onClick={onClear}>
          AC
        </button>
        <button type="button" className="btn btn-action" onClick={onDelete} aria-label="ลบ">
          ⌫
        </button>
        <button type="button" className="btn btn-action" onClick={onPercentage}>
          %
        </button>
        <button type="button" className="btn btn-operator" onClick={() => onInput("÷")}>
          ÷
        </button>

        <button type="button" className="btn" onClick={() => onInput("7")}>
          7
        </button>
        <button type="button" className="btn" onClick={() => onInput("8")}>
          8
        </button>
        <button type="button" className="btn" onClick={() => onInput("9")}>
          9
        </button>
        <button type="button" className="btn btn-operator" onClick={() => onInput("×")}>
          ×
        </button>

        <button type="button" className="btn" onClick={() => onInput("4")}>
          4
        </button>
        <button type="button" className="btn" onClick={() => onInput("5")}>
          5
        </button>
        <button type="button" className="btn" onClick={() => onInput("6")}>
          6
        </button>
        <button type="button" className="btn btn-operator" onClick={() => onInput("-")}>
          -
        </button>

        <button type="button" className="btn" onClick={() => onInput("1")}>
          1
        </button>
        <button type="button" className="btn" onClick={() => onInput("2")}>
          2
        </button>
        <button type="button" className="btn" onClick={() => onInput("3")}>
          3
        </button>
        <button type="button" className="btn btn-operator" onClick={() => onInput("+")}>
          +
        </button>

        <button type="button" className="btn btn-zero" onClick={() => onInput("0")}>
          0
        </button>
        <button type="button" className="btn" onClick={() => onInput(".")}>
          .
        </button>
        <button
          type="button"
          className={`btn btn-equal ${isEvaluated ? "is-evaluated" : ""}`}
          onClick={onEqual}
        >
          =
        </button>
      </div>

      <p className="keyboard-hint">
        รองรับคีย์บอร์ด &amp; วางเลข (Ctrl+V): ตัวเลข, + - * /, Enter (=), Esc (AC)
      </p>
    </div>
  );
}
