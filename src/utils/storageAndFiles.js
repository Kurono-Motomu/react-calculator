const HISTORY_STORAGE_KEY = "react_calc_history_v1";
const NOTES_STORAGE_KEY = "react_calc_notes_v1";
const ACTIVE_NOTE_STORAGE_KEY = "react_calc_active_note_v1";
const CURRENCY_PREFS_STORAGE_KEY = "react_calc_currency_prefs_v1";

export const WORKSPACE_SCHEMA_VERSION = 1;

export function createId(prefix = "id") {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createDefaultNote(title = "บันทึกการคำนวณ", content = "") {
  const now = new Date().toISOString();
  return {
    id: createId("note"),
    title,
    content,
    createdAt: now,
    updatedAt: now,
  };
}

export function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeHistoryItem).filter(Boolean) : [];
  } catch {
    return [];
  }
}

export function saveHistory(items) {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadNotesState() {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    const notes = Array.isArray(parsed)
      ? parsed.map(normalizeNoteItem).filter(Boolean)
      : [];

    if (notes.length === 0) {
      const initial = createDefaultNote();
      return { notes: [initial], activeNoteId: initial.id };
    }

    const storedActiveId = localStorage.getItem(ACTIVE_NOTE_STORAGE_KEY);
    const hasActive = notes.some((n) => n.id === storedActiveId);
    return {
      notes,
      activeNoteId: hasActive ? storedActiveId : notes[0].id,
    };
  } catch {
    const initial = createDefaultNote();
    return { notes: [initial], activeNoteId: initial.id };
  }
}

export function saveNotesState(notes, activeNoteId) {
  try {
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
    if (activeNoteId) {
      localStorage.setItem(ACTIVE_NOTE_STORAGE_KEY, activeNoteId);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCurrencyPrefs() {
  const defaults = {
    fromCurrency: "USD",
    toCurrency: "THB",
    watchlistBase: "THB",
  };
  try {
    const raw = localStorage.getItem(CURRENCY_PREFS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      fromCurrency: typeof parsed.fromCurrency === "string" ? parsed.fromCurrency : "USD",
      toCurrency: typeof parsed.toCurrency === "string" ? parsed.toCurrency : "THB",
      watchlistBase: typeof parsed.watchlistBase === "string" ? parsed.watchlistBase : "THB",
    };
  } catch {
    return defaults;
  }
}

export function saveCurrencyPrefs(prefs) {
  try {
    localStorage.setItem(CURRENCY_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeHistoryItem(item) {
  if (!item || typeof item !== "object") return null;
  if (typeof item.expression !== "string" || typeof item.result !== "string") {
    return null;
  }
  const allowedKinds = new Set(["basic", "advance", "unit", "currency"]);
  return {
    id: typeof item.id === "string" && item.id ? item.id : createId("hist"),
    kind: allowedKinds.has(item.kind) ? item.kind : "basic",
    expression: item.expression,
    result: item.result,
    rawResult:
      typeof item.rawResult === "string" ? item.rawResult : String(item.result),
    note: typeof item.note === "string" ? item.note : "",
    timestamp:
      typeof item.timestamp === "string" && item.timestamp
        ? item.timestamp
        : new Date().toISOString(),
  };
}

function normalizeNoteItem(item) {
  if (!item || typeof item !== "object") return null;
  if (typeof item.content !== "string" && typeof item.title !== "string") {
    return null;
  }
  const now = new Date().toISOString();
  return {
    id: typeof item.id === "string" && item.id ? item.id : createId("note"),
    title: typeof item.title === "string" && item.title.trim() ? item.title : "โน้ตไม่มีชื่อ",
    content: typeof item.content === "string" ? item.content : "",
    createdAt: typeof item.createdAt === "string" ? item.createdAt : now,
    updatedAt: typeof item.updatedAt === "string" ? item.updatedAt : now,
  };
}

export function buildWorkspacePayload({ history, notes, activeNoteId }) {
  return {
    app: "react-calculator",
    schemaVersion: WORKSPACE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    activeNoteId: activeNoteId || notes[0]?.id || null,
    history,
    notes,
  };
}

/**
 * Parse and validate an imported JSON workspace file.
 * Supports full workspace exports or standalone notes/history arrays.
 */
export function parseImportedWorkspace(jsonText) {
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("ไฟล์ไม่ใช่รูปแบบ JSON ที่ถูกต้อง");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("โครงสร้างไฟล์ไม่ถูกต้อง");
  }

  const hasHistory = Array.isArray(parsed.history);
  const hasNotes = Array.isArray(parsed.notes);

  if (!hasHistory && !hasNotes) {
    throw new Error("ไม่พบข้อมูลประวัติคำนวณ (history) หรือบันทึก (notes) ในไฟล์นี้");
  }

  const history = hasHistory ? parsed.history.map(normalizeHistoryItem).filter(Boolean) : [];
  const notes = hasNotes ? parsed.notes.map(normalizeNoteItem).filter(Boolean) : [];

  return {
    history,
    notes,
    activeNoteId: typeof parsed.activeNoteId === "string" ? parsed.activeNoteId : null,
    exportedAt: typeof parsed.exportedAt === "string" ? parsed.exportedAt : null,
  };
}

export function downloadTextFile(filename, content, mimeType = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildHistoryCsv(history, notes = []) {
  const lines = [
    ["วันที่-เวลา", "ประเภท", "รายการคำนวณ", "ผลลัพธ์", "โน้ตกำกับ"]
      .map(escapeCsvCell)
      .join(","),
  ];

  for (const item of history) {
    const dateLabel = formatThaiDateTime(item.timestamp);
    const kindLabel =
      item.kind === "currency"
        ? "อัตราแลกเปลี่ยน"
        : item.kind === "advance"
          ? "Advance"
          : item.kind === "unit"
            ? "หน่วย SI"
            : "คำนวณ";
    lines.push(
      [dateLabel, kindLabel, item.expression, item.result, item.note]
        .map(escapeCsvCell)
        .join(","),
    );
  }

  if (notes.length > 0) {
    lines.push("");
    lines.push(["หัวข้อโน้ต", "อัปเดตล่าสุด", "เนื้อหาบันทึก"].map(escapeCsvCell).join(","));
    for (const note of notes) {
      lines.push(
        [note.title, formatThaiDateTime(note.updatedAt), note.content]
          .map(escapeCsvCell)
          .join(","),
      );
    }
  }

  // UTF-8 BOM ensures Excel renders Thai characters cleanly
  return `\uFEFF${lines.join("\r\n")}`;
}

export function formatThaiDateTime(value) {
  if (!value) return "-";
  const date = typeof value === "number" ? new Date(value) : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function getDateFilenameStamp() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function supportsFileSystemAccess() {
  return (
    typeof window !== "undefined" &&
    typeof window.showOpenFilePicker === "function" &&
    typeof window.showSaveFilePicker === "function"
  );
}

export async function copyTextToClipboard(text) {
  const value = String(text ?? "");
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fallback below
    }
  }

  if (typeof document !== "undefined") {
    const helper = document.createElement("textarea");
    helper.value = value;
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    document.body.appendChild(helper);
    helper.select();
    try {
      const ok = document.execCommand("copy");
      document.body.removeChild(helper);
      return ok;
    } catch {
      document.body.removeChild(helper);
      return false;
    }
  }
  return false;
}
