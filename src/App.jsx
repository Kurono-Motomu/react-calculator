import React, { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";
import AdvancePanel from "./components/AdvancePanel";
import CalculatorPanel from "./components/CalculatorPanel";
import CurrencyPanel from "./components/CurrencyPanel";
import HistoryPanel from "./components/HistoryPanel";
import NotesPanel from "./components/NotesPanel";
import {
  evaluateExpression,
  formatDisplayNumber,
  formatExpressionDisplay,
} from "./utils/calculator";
import {
  getDailyRates,
  isRatesCacheFresh,
  readCachedRates,
} from "./utils/currencyApi";
import {
  buildHistoryCsv,
  buildWorkspacePayload,
  createDefaultNote,
  createId,
  downloadTextFile,
  formatThaiDateTime,
  getDateFilenameStamp,
  loadCurrencyPrefs,
  loadHistory,
  loadNotesState,
  parseImportedWorkspace,
  saveCurrencyPrefs,
  saveHistory,
  saveNotesState,
  supportsFileSystemAccess,
} from "./utils/storageAndFiles";

const isOperator = (char) => ["+", "-", "×", "÷", "^"].includes(char);
const isUnaryMinusAllowedAfter = (char) => ["^", "(", "×", "÷"].includes(char);

export default function App() {
  // Left panel mode & mobile tab
  const [calcMode, setCalcMode] = useState("basic"); // "basic" | "advance" | "currency"
  const [mobileTab, setMobileTab] = useState("calc"); // "calc" | "history" | "notes"

  // Basic & Advance calculator state
  const [expression, setExpression] = useState("");
  const [result, setResult] = useState("");
  const [isEvaluated, setIsEvaluated] = useState(false);
  const [angleMode, setAngleMode] = useState("DEG"); // "DEG" | "RAD"

  // Currency converter state
  const initialPrefs = useRef(loadCurrencyPrefs());
  const [currencyAmount, setCurrencyAmount] = useState("100");
  const [fromCurrency, setFromCurrency] = useState(initialPrefs.current.fromCurrency);
  const [toCurrency, setToCurrency] = useState(initialPrefs.current.toCurrency);
  const [watchlistBase, setWatchlistBase] = useState(initialPrefs.current.watchlistBase);

  const [ratesState, setRatesState] = useState(() => {
    const cached = readCachedRates();
    return {
      loading: false,
      error: null,
      data: cached,
      source: cached ? "cache" : null,
      statusNote:
        cached && isRatesCacheFresh(cached)
          ? "ใช้ข้อมูลแคชรายวันที่อัปเดตล่าสุด"
          : "",
    };
  });

  // Persistent history & notes state
  const [history, setHistory] = useState(() => loadHistory());
  const initialNotes = useRef(loadNotesState());
  const [notes, setNotes] = useState(initialNotes.current.notes);
  const [activeNoteId, setActiveNoteId] = useState(initialNotes.current.activeNoteId);

  // File management & UI feedback state
  const [linkedFileHandle, setLinkedFileHandle] = useState(null);
  const [linkedFileName, setLinkedFileName] = useState("");
  const [pendingImport, setPendingImport] = useState(null);
  const [toast, setToast] = useState(null);

  const fileInputRef = useRef(null);
  const noteTextareaRef = useRef(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, tone = "info") => {
    setToast({ message, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Sync persistent state to localStorage
  useEffect(() => {
    saveHistory(history);
  }, [history]);

  useEffect(() => {
    saveNotesState(notes, activeNoteId);
  }, [notes, activeNoteId]);

  useEffect(() => {
    saveCurrencyPrefs({ fromCurrency, toCurrency, watchlistBase });
  }, [fromCurrency, toCurrency, watchlistBase]);

  // Fetch daily rates on entering currency mode (honors cache until next scheduled update)
  useEffect(() => {
    if (calcMode !== "currency") return undefined;
    let cancelled = false;

    const loadRates = async () => {
      setRatesState((prev) => ({ ...prev, loading: true, error: null }));
      try {
        const res = await getDailyRates({ forceCheck: false });
        if (cancelled) return;
        let statusNote = "";
        if (res.source === "network") {
          statusNote = "อัปเดตเรตล่าสุดสำเร็จ";
        } else if (res.source === "stale-cache") {
          statusNote = "ออฟไลน์: กำลังแสดงเรตที่บันทึกล่าสุดไว้";
        } else {
          statusNote = "ใช้ข้อมูลแคชรายวันที่ยังไม่หมดรอบอัปเดต";
        }
        setRatesState({
          loading: false,
          error: null,
          data: res.data,
          source: res.source,
          statusNote,
        });
      } catch (err) {
        if (cancelled) return;
        setRatesState((prev) => ({
          ...prev,
          loading: false,
          error: err instanceof Error ? err.message : "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ",
          statusNote: "",
        }));
      }
    };

    loadRates();
    return () => {
      cancelled = true;
    };
  }, [calcMode]);

  const handleRefreshRates = async () => {
    setRatesState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const res = await getDailyRates({ forceCheck: true });
      let statusNote = "";
      if (res.alreadyUpToDate) {
        statusNote = "ข้อมูลเป็นชุดล่าสุดแล้ว (อัปเดตวันละ 1 รอบตามเงื่อนไข API)";
      } else if (res.source === "network") {
        statusNote = "อัปเดตเรตล่าสุดสำเร็จ";
      } else if (res.source === "stale-cache") {
        statusNote = "เชื่อมต่อไม่ได้: แสดงข้อมูลล่าสุดที่บันทึกไว้";
      }
      setRatesState({
        loading: false,
        error: null,
        data: res.data,
        source: res.source,
        statusNote,
      });
    } catch (err) {
      setRatesState((prev) => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ",
      }));
    }
  };

  // Basic & Advance Calculator handlers
  const handleInput = useCallback(
    (val) => {
      if (isEvaluated) {
        if (isOperator(val)) {
          const base = result && result !== "Error" ? result : "";
          setExpression(base + val);
          setIsEvaluated(false);
          return;
        }
        setExpression(val === "." ? "0." : val);
        setResult("");
        setIsEvaluated(false);
        return;
      }

      setExpression((prev) => {
        const lastChar = prev.slice(-1);

        if (isOperator(val)) {
          if (prev === "" && val !== "-") return prev;
          if (lastChar === "(" && val !== "-") return prev;

          if (val === "-" && isUnaryMinusAllowedAfter(lastChar)) {
            return prev + "-";
          }

          if (isOperator(lastChar)) {
            if (prev.length === 1 && prev === "-") return prev;
            const secondLast = prev.slice(-2, -1);
            if (lastChar === "-" && isUnaryMinusAllowedAfter(secondLast)) {
              if (secondLast === "(") return prev;
              return prev.slice(0, -2) + val;
            }
            return prev.slice(0, -1) + val;
          }
          return prev + val;
        }

        if (val === ".") {
          const parts = prev.split(/[+\-×÷^()]/);
          const currentNumber = parts[parts.length - 1];
          if (currentNumber.includes(".")) return prev;
          if (currentNumber === "") return prev + "0.";
        }

        return prev + val;
      });
    },
    [isEvaluated, result],
  );

  const handleScientificToken = useCallback(
    (type, value) => {
      const hasValidRes = result !== "" && result !== "Error";
      const wrapNeg = (val) => (Number(val) < 0 ? `(${val})` : String(val));

      if (type === "raw") {
        if (isEvaluated) {
          setExpression(value);
          setResult("");
          setIsEvaluated(false);
          return;
        }
        setExpression((prev) => prev + value);
        return;
      }

      if (type === "const") {
        if (isEvaluated) {
          setExpression(value);
          setResult("");
          setIsEvaluated(false);
          return;
        }
        setExpression((prev) => prev + value);
        return;
      }

      if (type === "func") {
        if (isEvaluated && hasValidRes) {
          setExpression(`${value}${result})`);
          setResult("");
          setIsEvaluated(false);
          return;
        }
        if (isEvaluated) {
          setExpression(value);
          setResult("");
          setIsEvaluated(false);
          return;
        }
        setExpression((prev) => prev + value);
        return;
      }

      if (type === "tenPow") {
        if (isEvaluated) {
          setExpression("10^");
          setResult("");
          setIsEvaluated(false);
          return;
        }
        setExpression((prev) => {
          const lastChar = prev.slice(-1);
          if (prev === "" || isOperator(lastChar) || lastChar === "(") {
            return `${prev}10^`;
          }
          return `${prev}×10^`;
        });
        return;
      }

      if (type === "timesTenPow") {
        if (isEvaluated && hasValidRes) {
          setExpression(`${wrapNeg(result)}×10^`);
          setResult("");
          setIsEvaluated(false);
          return;
        }
        setExpression((prev) => {
          const lastChar = prev.slice(-1);
          if (prev === "" || lastChar === "(") return `${prev}1×10^`;
          if (isOperator(lastChar)) return `${prev.slice(0, -1)}×10^`;
          return `${prev}×10^`;
        });
        return;
      }

      if (type === "square") {
        if (isEvaluated && hasValidRes) {
          setExpression(`${wrapNeg(result)}^2`);
          setResult("");
          setIsEvaluated(false);
          return;
        }
        setExpression((prev) => {
          const lastChar = prev.slice(-1);
          if (!prev || isOperator(lastChar) || lastChar === "(") return prev;
          return `${prev}^2`;
        });
        return;
      }

      if (type === "reciprocal") {
        if (isEvaluated && hasValidRes) {
          setExpression(`1÷${wrapNeg(result)}`);
          setResult("");
          setIsEvaluated(false);
          return;
        }
        setExpression((prev) => {
          const lastChar = prev.slice(-1);
          if (prev === "" || isOperator(lastChar) || lastChar === "(") {
            return `${prev}1÷(`;
          }
          return prev;
        });
      }
    },
    [isEvaluated, result],
  );

  const handlePercentage = useCallback(() => {
    if (isEvaluated && result && result !== "Error") {
      const pct = Number(result) / 100;
      if (Number.isFinite(pct)) {
        const formatted = String(Number(pct.toPrecision(12)));
        setExpression(formatted);
        setResult("");
        setIsEvaluated(false);
      }
      return;
    }

    setExpression((prev) => {
      if (!prev) return prev;
      const parts = prev.split(/([+\-×÷])/);
      const lastNumber = parts[parts.length - 1];
      if (!lastNumber || Number.isNaN(Number(lastNumber))) return prev;
      const percentValue = Number(lastNumber) / 100;
      if (!Number.isFinite(percentValue)) return prev;
      parts[parts.length - 1] = String(Number(percentValue.toPrecision(12)));
      return parts.join("");
    });
  }, [isEvaluated, result]);

  const handleClear = useCallback(() => {
    setExpression("");
    setResult("");
    setIsEvaluated(false);
  }, []);

  const handleDelete = useCallback(() => {
    if (isEvaluated) {
      handleClear();
      return;
    }
    setExpression((prev) => {
      const fnMatch = prev.match(/(sqrt\(|√\(|sin\(|cos\(|tan\(|log\(|ln\()$/);
      if (fnMatch) {
        return prev.slice(0, -fnMatch[0].length);
      }
      return prev.slice(0, -1);
    });
  }, [handleClear, isEvaluated]);

  const handleEqual = useCallback(() => {
    if (!expression || isEvaluated) return;
    const res = evaluateExpression(expression, { angleMode });
    setResult(res);
    setIsEvaluated(true);

    if (res && res !== "Error") {
      const newEntry = {
        id: createId("hist"),
        kind: calcMode === "advance" ? "advance" : "basic",
        expression,
        result: formatDisplayNumber(res, 10),
        rawResult: res,
        note: "",
        timestamp: new Date().toISOString(),
      };
      setHistory((prev) => [newEntry, ...prev]);
    }
  }, [angleMode, calcMode, expression, isEvaluated]);

  const handlePasteDigits = useCallback(
    (rawText) => {
      const cleaned = String(rawText || "")
        .replace(/[,\s]/g, "")
        .replace(/\*/g, "×")
        .replace(/\//g, "÷");
      const allowedPattern =
        calcMode === "advance"
          ? /^[0-9+\-×÷.^()πea-zA-Z]+$/
          : /^[0-9+\-×÷.]+$/;
      if (!cleaned || !allowedPattern.test(cleaned)) return;

      const evalCheck = evaluateExpression(cleaned, { angleMode });
      const startsWithOp = isOperator(cleaned[0]);

      if (isEvaluated) {
        if (startsWithOp && result && result !== "Error") {
          setExpression(result + cleaned);
          setIsEvaluated(false);
        } else {
          setExpression(cleaned);
          setResult("");
          setIsEvaluated(false);
        }
        return;
      }

      if (evalCheck !== "Error" || /^[0-9.\-]+$/.test(cleaned)) {
        setExpression((prev) => {
          if (!prev && startsWithOp && cleaned[0] !== "-") return prev;
          const lastChar = prev.slice(-1);
          if (isOperator(lastChar) && startsWithOp) {
            return prev.slice(0, -1) + cleaned;
          }
          return prev + cleaned;
        });
      }
    },
    [angleMode, calcMode, isEvaluated, result],
  );

  // History handlers
  const handleSaveConversionToHistory = ({ expression: expr, result: resLabel, rawResult }) => {
    const entry = {
      id: createId("hist"),
      kind: "currency",
      expression: expr,
      result: resLabel,
      rawResult,
      note: "",
      timestamp: new Date().toISOString(),
    };
    setHistory((prev) => [entry, ...prev]);
    showToast("บันทึกการแปลงค่าเงินลงประวัติแล้ว", "success");
  };

  const handleSaveUnitToHistory = ({ expression: expr, result: resLabel, rawResult }) => {
    const entry = {
      id: createId("hist"),
      kind: "unit",
      expression: expr,
      result: resLabel,
      rawResult,
      note: "",
      timestamp: new Date().toISOString(),
    };
    setHistory((prev) => [entry, ...prev]);
    showToast("บันทึกการแปลงหน่วย SI ลงประวัติแล้ว", "success");
  };

  const handleUpdateHistoryNote = (id, note) => {
    setHistory((prev) => prev.map((item) => (item.id === id ? { ...item, note } : item)));
  };

  const handleDeleteHistoryItem = (id) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearAllHistory = () => {
    setHistory([]);
    showToast("ล้างประวัติการคำนวณทั้งหมดแล้ว");
  };

  const handleUseHistoryResult = (item) => {
    if (item.kind === "currency") {
      setCurrencyAmount(String(item.rawResult || "0"));
      setCalcMode("currency");
    } else if (item.kind === "advance" || item.kind === "unit") {
      setExpression(String(item.rawResult || ""));
      setResult("");
      setIsEvaluated(false);
      setCalcMode("advance");
    } else {
      setExpression(String(item.rawResult || ""));
      setResult("");
      setIsEvaluated(false);
      setCalcMode("basic");
    }
    setMobileTab("calc");
    showToast("นำตัวเลขกลับมาเตรียมคำนวณต่อแล้ว");
  };

  // Notes handlers
  const activeNote = notes.find((n) => n.id === activeNoteId) || notes[0];

  const handleSelectNote = (id) => {
    setActiveNoteId(id);
  };

  const handleCreateNote = () => {
    const newNote = createDefaultNote(`บันทึก #${notes.length + 1}`, "");
    setNotes((prev) => [...prev, newNote]);
    setActiveNoteId(newNote.id);
  };

  const handleUpdateNote = (id, patch) => {
    const now = new Date().toISOString();
    setNotes((prev) =>
      prev.map((note) => (note.id === id ? { ...note, ...patch, updatedAt: now } : note)),
    );
  };

  const handleDeleteNote = (id) => {
    if (notes.length <= 1) {
      handleUpdateNote(id, { title: "บันทึกการคำนวณ", content: "" });
      showToast("ล้างข้อความในโน้ตแล้ว");
      return;
    }
    const remaining = notes.filter((n) => n.id !== id);
    setNotes(remaining);
    if (activeNoteId === id && remaining[0]) {
      setActiveNoteId(remaining[0].id);
    }
    showToast("ลบหน้าโน้ตแล้ว");
  };

  const handleInsertTextToNote = (text) => {
    if (!activeNote || !text) return;

    const textarea = noteTextareaRef.current;
    const isFocused = textarea && document.activeElement === textarea;

    let nextContent = activeNote.content;
    if (isFocused) {
      const start = textarea.selectionStart ?? activeNote.content.length;
      const end = textarea.selectionEnd ?? activeNote.content.length;
      const before = activeNote.content.slice(0, start);
      const after = activeNote.content.slice(end);
      nextContent = `${before}${text}${after}`;
    } else {
      const separator =
        activeNote.content.length === 0 || activeNote.content.endsWith("\n") ? "" : "\n";
      nextContent = `${activeNote.content}${separator}${text}`;
    }

    handleUpdateNote(activeNote.id, { content: nextContent });
    showToast("เพิ่มข้อมูลลงในหน้าต่างโน้ตแล้ว", "success");
  };

  const handleSendHistoryItemToNote = (item) => {
    const noteSuffix = item.note ? ` — ${item.note}` : "";
    const exprLabel =
      item.kind === "basic" || item.kind === "advance"
        ? formatExpressionDisplay(item.expression)
        : item.expression;
    handleInsertTextToNote(`${exprLabel} = ${item.result}${noteSuffix}`);
  };

  // File Save / Open / Export handlers
  const handleSaveToExistingHandle = async () => {
    if (!linkedFileHandle) return;
    try {
      const payload = JSON.stringify(
        buildWorkspacePayload({ history, notes, activeNoteId }),
        null,
        2,
      );
      const writable = await linkedFileHandle.createWritable();
      await writable.write(payload);
      await writable.close();
      showToast(`บันทึกทับไฟล์ "${linkedFileName}" เรียบร้อย`, "success");
    } catch (err) {
      if (err && err.name === "AbortError") return;
      showToast("ไม่สามารถเขียนทับไฟล์เดิมได้ กรุณาใช้ปุ่มเซฟไฟล์ใหม่", "error");
    }
  };

  const handleSaveWorkspaceJson = async () => {
    const defaultName =
      linkedFileName || `calculator-notes-${getDateFilenameStamp()}.json`;
    const payload = JSON.stringify(
      buildWorkspacePayload({ history, notes, activeNoteId }),
      null,
      2,
    );

    if (supportsFileSystemAccess()) {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: defaultName,
          types: [
            {
              description: "Calculator & Notes JSON",
              accept: { "application/json": [".json"] },
            },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(payload);
        await writable.close();
        setLinkedFileHandle(handle);
        setLinkedFileName(handle.name);
        showToast(`บันทึกไฟล์ "${handle.name}" เรียบร้อย`, "success");
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
        // Fall through to standard download if picker throws unexpected permission error
      }
    }

    downloadTextFile(defaultName, payload, "application/json;charset=utf-8");
    showToast(`ดาวน์โหลดไฟล์ "${defaultName}" แล้ว`, "success");
  };

  const processImportedText = (text, fileName, fileHandle = null) => {
    try {
      const parsed = parseImportedWorkspace(text);
      const isCurrentBlank =
        history.length === 0 &&
        notes.length === 1 &&
        notes[0].content.trim() === "" &&
        notes[0].title === "บันทึกการคำนวณ";

      if (isCurrentBlank) {
        applyImportedWorkspace(parsed, "replace", fileName, fileHandle);
      } else {
        setPendingImport({ ...parsed, fileName, fileHandle });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "เปิดไฟล์ไม่สำเร็จ", "error");
    }
  };

  const applyImportedWorkspace = (imported, mode, fileName, fileHandle = null) => {
    if (mode === "replace") {
      const nextNotes =
        imported.notes.length > 0 ? imported.notes : [createDefaultNote()];
      const hasMatchingActive = nextNotes.some((n) => n.id === imported.activeNoteId);
      setHistory(imported.history);
      setNotes(nextNotes);
      setActiveNoteId(hasMatchingActive ? imported.activeNoteId : nextNotes[0].id);
    } else {
      // Merge while preserving unique IDs
      setHistory((prev) => {
        const existingIds = new Set(prev.map((item) => item.id));
        const additions = imported.history.filter((item) => !existingIds.has(item.id));
        return [...additions, ...prev];
      });
      setNotes((prev) => {
        const existingIds = new Set(prev.map((n) => n.id));
        const additions = imported.notes.map((n) =>
          existingIds.has(n.id) ? { ...n, id: createId("note") } : n,
        );
        return [...prev, ...additions];
      });
    }

    if (fileHandle) {
      setLinkedFileHandle(fileHandle);
      setLinkedFileName(fileName);
    }
    setPendingImport(null);
    showToast(`นำเข้าข้อมูลจาก "${fileName}" เรียบร้อย`, "success");
  };

  const handleOpenWorkspaceJson = async () => {
    if (supportsFileSystemAccess()) {
      try {
        const [handle] = await window.showOpenFilePicker({
          multiple: false,
          types: [
            {
              description: "Calculator & Notes JSON",
              accept: { "application/json": [".json"] },
            },
          ],
        });
        const file = await handle.getFile();
        const text = await file.text();
        processImportedText(text, file.name, handle);
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  };

  const handleFileInputChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      processImportedText(text, file.name, null);
    } catch {
      showToast("ไม่สามารถอ่านไฟล์ที่เลือกได้", "error");
    }
  };

  const handleExportCsv = () => {
    if (history.length === 0 && notes.every((n) => !n.content.trim())) {
      showToast("ยังไม่มีข้อมูลประวัติหรือโน้ตสำหรับส่งออก", "error");
      return;
    }
    const csvContent = buildHistoryCsv(history, notes);
    const filename = `calculator-export-${getDateFilenameStamp()}.csv`;
    downloadTextFile(filename, csvContent, "text/csv;charset=utf-8");
    showToast(`ส่งออกตาราง "${filename}" แล้ว`, "success");
  };

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand-group">
          <div className="brand-title-row">
            <h1 className="app-title">Web Calculator</h1>
            <span className="badge">PRO WORKSPACE</span>
          </div>
          <p className="brand-subtitle">
            คำนวณ • อัตราแลกเปลี่ยนรายวัน • ประวัติ &amp; หน้าต่างจดโน้ต
            {linkedFileName ? ` • ไฟล์ที่เปิด: ${linkedFileName}` : ""}
          </p>
        </div>

        <div className="file-toolbar" role="toolbar" aria-label="จัดการไฟล์บันทึก">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileInputChange}
            hidden
          />

          {linkedFileHandle && (
            <button
              type="button"
              className="toolbar-btn toolbar-btn-primary"
              onClick={handleSaveToExistingHandle}
              title={`บันทึกทับไฟล์ ${linkedFileName}`}
            >
              บันทึกทับไฟล์
            </button>
          )}
          <button
            type="button"
            className="toolbar-btn toolbar-btn-primary"
            onClick={handleSaveWorkspaceJson}
            title="บันทึกประวัติและโน้ตทั้งหมดเป็นไฟล์ .json เพื่อเปิดกลับมาจดต่อภายหลัง"
          >
            เซฟไฟล์ (.json)
          </button>
          <button
            type="button"
            className="toolbar-btn"
            onClick={handleOpenWorkspaceJson}
            title="เปิดไฟล์ .json เดิมกลับมาดูประวัติและจดบันทึกต่อ"
          >
            เปิดไฟล์ (.json)
          </button>
          <button
            type="button"
            className="toolbar-btn"
            onClick={handleExportCsv}
            title="ส่งออกเป็นไฟล์ตารางสำหรับ Excel / Google Sheets"
          >
            ส่งออก (.csv)
          </button>
        </div>
      </header>

      {pendingImport && (
        <div className="import-banner" role="region" aria-label="ตัวเลือกการนำเข้าไฟล์">
          <div className="import-banner-text">
            <strong>พบไฟล์ &ldquo;{pendingImport.fileName}&rdquo;</strong>
            <span>
              (ประวัติ {pendingImport.history.length} รายการ, โน้ต {pendingImport.notes.length} หน้า
              {pendingImport.exportedAt
                ? ` • บันทึกเมื่อ ${formatThaiDateTime(pendingImport.exportedAt)}`
                : ""}
              ) — ต้องการนำเข้าแบบใด?
            </span>
          </div>
          <div className="import-banner-actions">
            <button
              type="button"
              className="chip-btn chip-btn-accent"
              onClick={() =>
                applyImportedWorkspace(
                  pendingImport,
                  "merge",
                  pendingImport.fileName,
                  pendingImport.fileHandle,
                )
              }
            >
              รวมกับข้อมูลเดิม
            </button>
            <button
              type="button"
              className="chip-btn chip-btn-danger"
              onClick={() =>
                applyImportedWorkspace(
                  pendingImport,
                  "replace",
                  pendingImport.fileName,
                  pendingImport.fileHandle,
                )
              }
            >
              แทนที่ข้อมูลเดิม
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={() => setPendingImport(null)}
            >
              ยกเลิก
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div className={`toast-banner is-${toast.tone}`} role="status">
          {toast.message}
        </div>
      )}

      {/* Mobile navigation tabs (<1080px) */}
      <nav className="mobile-tabs" aria-label="สลับหน้าต่างใช้งาน">
        <button
          type="button"
          className={`mobile-tab-btn ${mobileTab === "calc" ? "is-active" : ""}`}
          onClick={() => setMobileTab("calc")}
        >
          เครื่องคิดเลข / ค่าเงิน
        </button>
        <button
          type="button"
          className={`mobile-tab-btn ${mobileTab === "history" ? "is-active" : ""}`}
          onClick={() => setMobileTab("history")}
        >
          ประวัติ ({history.length})
        </button>
        <button
          type="button"
          className={`mobile-tab-btn ${mobileTab === "notes" ? "is-active" : ""}`}
          onClick={() => setMobileTab("notes")}
        >
          หน้าต่างโน้ต ({notes.length})
        </button>
      </nav>

      <main className="workspace-grid">
        {/* Column 1: Calculator + Currency Converter */}
        <section
          className={`panel-card calculator-card ${mobileTab === "calc" ? "is-mobile-active" : ""}`}
          aria-label="เครื่องคิดเลขและอัตราแลกเปลี่ยน"
        >
          <div className="mode-switcher" role="tablist" aria-label="โหมดคำนวณ">
            <button
              type="button"
              role="tab"
              aria-selected={calcMode === "basic"}
              className={`mode-btn ${calcMode === "basic" ? "is-active" : ""}`}
              onClick={() => setCalcMode("basic")}
            >
              พื้นฐาน
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={calcMode === "advance"}
              className={`mode-btn ${calcMode === "advance" ? "is-active" : ""}`}
              onClick={() => setCalcMode("advance")}
            >
              Advance
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={calcMode === "currency"}
              className={`mode-btn ${calcMode === "currency" ? "is-active" : ""}`}
              onClick={() => setCalcMode("currency")}
            >
              ค่าเงิน
            </button>
          </div>

          {calcMode === "basic" ? (
            <CalculatorPanel
              expression={expression}
              result={result}
              isEvaluated={isEvaluated}
              isActive={calcMode === "basic"}
              onInput={handleInput}
              onPasteDigits={handlePasteDigits}
              onPercentage={handlePercentage}
              onClear={handleClear}
              onDelete={handleDelete}
              onEqual={handleEqual}
              onSendResultToCurrency={(val) => {
                setCurrencyAmount(String(val));
                setCalcMode("currency");
              }}
              onInsertResultToNote={(expr, res) =>
                handleInsertTextToNote(
                  `${formatExpressionDisplay(expr)} = ${formatDisplayNumber(res, 10)}`,
                )
              }
            />
          ) : calcMode === "advance" ? (
            <AdvancePanel
              expression={expression}
              result={result}
              isEvaluated={isEvaluated}
              angleMode={angleMode}
              isActive={calcMode === "advance"}
              onToggleAngleMode={() =>
                setAngleMode((prev) => (prev === "DEG" ? "RAD" : "DEG"))
              }
              onInput={handleInput}
              onScientificToken={handleScientificToken}
              onPasteDigits={handlePasteDigits}
              onClear={handleClear}
              onDelete={handleDelete}
              onEqual={handleEqual}
              onInsertTextToNote={handleInsertTextToNote}
              onSaveUnitHistory={handleSaveUnitToHistory}
            />
          ) : (
            <CurrencyPanel
              amountText={currencyAmount}
              onAmountChange={setCurrencyAmount}
              fromCurrency={fromCurrency}
              toCurrency={toCurrency}
              onFromChange={setFromCurrency}
              onToChange={setToCurrency}
              onSwapCurrencies={() => {
                setFromCurrency(toCurrency);
                setToCurrency(fromCurrency);
              }}
              watchlistBase={watchlistBase}
              onWatchlistBaseChange={setWatchlistBase}
              ratesState={ratesState}
              onRefreshRates={handleRefreshRates}
              lastCalcResult={result}
              onSaveConversionToHistory={handleSaveConversionToHistory}
              onInsertConversionToNote={handleInsertTextToNote}
            />
          )}
        </section>

        {/* Column 2: Calculation History */}
        <div className={`workspace-col ${mobileTab === "history" ? "is-mobile-active" : ""}`}>
          <HistoryPanel
            history={history}
            onUpdateItemNote={handleUpdateHistoryNote}
            onDeleteItem={handleDeleteHistoryItem}
            onClearAll={handleClearAllHistory}
            onUseResult={handleUseHistoryResult}
            onSendToNote={handleSendHistoryItemToNote}
          />
        </div>

        {/* Column 3: Dedicated Notes Window */}
        <div className={`workspace-col ${mobileTab === "notes" ? "is-mobile-active" : ""}`}>
          <NotesPanel
            notes={notes}
            activeNote={activeNote}
            activeNoteId={activeNote?.id}
            textareaRef={noteTextareaRef}
            lastCalcExpression={expression}
            lastCalcResult={result}
            onSelectNote={handleSelectNote}
            onCreateNote={handleCreateNote}
            onDeleteNote={handleDeleteNote}
            onUpdateNote={handleUpdateNote}
            onInsertText={handleInsertTextToNote}
          />
        </div>
      </main>
    </div>
  );
}
