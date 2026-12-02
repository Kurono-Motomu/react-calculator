import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  EXCHANGE_API_ATTRIBUTION,
  POPULAR_CURRENCIES,
  convertCurrencyAmount,
  getCurrencyMeta,
  getUnitRate,
} from "../utils/currencyApi";
import {
  formatDecimalInputString,
  formatDisplayNumber,
  formatPlainNumber,
} from "../utils/calculator";
import { copyTextToClipboard, formatThaiDateTime } from "../utils/storageAndFiles";

const QUICK_AMOUNTS = ["1", "100", "1000", "10000"];

export default function CurrencyPanel({
  amountText,
  onAmountChange,
  fromCurrency,
  toCurrency,
  onFromChange,
  onToChange,
  onSwapCurrencies,
  watchlistBase,
  onWatchlistBaseChange,
  ratesState,
  onRefreshRates,
  lastCalcResult,
  onSaveConversionToHistory,
  onInsertConversionToNote,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [watchlistDirection, setWatchlistDirection] = useState("toBase"); // "toBase": 1 foreign = X base
  const [copiedMode, setCopiedMode] = useState(null);

  const amountInputRef = useRef(null);
  const pendingCaretRef = useRef(null);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const rates = ratesState.data?.rates || null;

  const formattedAmountInput = useMemo(
    () => formatDecimalInputString(amountText),
    [amountText],
  );

  useLayoutEffect(() => {
    if (pendingCaretRef.current !== null && amountInputRef.current) {
      const pos = pendingCaretRef.current;
      amountInputRef.current.setSelectionRange(pos, pos);
      pendingCaretRef.current = null;
    }
  }, [formattedAmountInput]);

  const handleAmountInputChange = (e) => {
    const rawInput = e.target.value;
    const caret = e.target.selectionStart ?? rawInput.length;

    let rawCharsBeforeCaret = 0;
    let seenDotBeforeCaret = false;
    for (let i = 0; i < caret; i += 1) {
      const ch = rawInput[i];
      if (/[0-9]/.test(ch)) {
        rawCharsBeforeCaret += 1;
      } else if (ch === "." && !seenDotBeforeCaret) {
        rawCharsBeforeCaret += 1;
        seenDotBeforeCaret = true;
      }
    }

    let cleaned = "";
    let hasDot = false;
    for (const ch of rawInput) {
      if (/[0-9]/.test(ch)) {
        cleaned += ch;
      } else if (ch === "." && !hasDot) {
        if (cleaned === "") {
          cleaned = "0.";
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
      if (/[0-9.]/.test(nextFormatted[nextCaret])) {
        counted += 1;
      }
      nextCaret += 1;
    }

    pendingCaretRef.current = nextCaret;
    onAmountChange(cleaned);
  };

  const { popularList, otherList, allCurrencies } = useMemo(() => {
    const popularCodes = new Set(POPULAR_CURRENCIES.map((c) => c.code));
    if (!rates) {
      return {
        popularList: POPULAR_CURRENCIES,
        otherList: [],
        allCurrencies: POPULAR_CURRENCIES,
      };
    }

    const availableCodes = Object.keys(rates);
    const popular = POPULAR_CURRENCIES.filter((item) => rates[item.code]);
    const others = availableCodes
      .filter((code) => !popularCodes.has(code))
      .sort()
      .map((code) => getCurrencyMeta(code));

    return {
      popularList: popular,
      otherList: others,
      allCurrencies: [...popular, ...others],
    };
  }, [rates]);

  const numericAmount = useMemo(() => {
    if (!amountText) return 0;
    const parsed = Number(amountText);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : NaN;
  }, [amountText]);

  const convertedValue = useMemo(() => {
    if (!rates || Number.isNaN(numericAmount)) return null;
    return convertCurrencyAmount(numericAmount, fromCurrency, toCurrency, rates);
  }, [rates, numericAmount, fromCurrency, toCurrency]);

  const unitRateForward = useMemo(() => {
    if (!rates) return null;
    return getUnitRate(fromCurrency, toCurrency, rates);
  }, [rates, fromCurrency, toCurrency]);

  const unitRateReverse = useMemo(() => {
    if (!rates) return null;
    return getUnitRate(toCurrency, fromCurrency, rates);
  }, [rates, fromCurrency, toCurrency]);

  const filteredWatchlist = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const baseList = q ? allCurrencies : popularList;
    return baseList
      .filter((item) => item.code !== watchlistBase)
      .filter((item) => {
        if (!q) return true;
        return (
          item.code.toLowerCase().includes(q) ||
          item.thName.toLowerCase().includes(q) ||
          item.enName.toLowerCase().includes(q)
        );
      });
  }, [allCurrencies, popularList, searchQuery, watchlistBase]);

  const fromMeta = getCurrencyMeta(fromCurrency);
  const toMeta = getCurrencyMeta(toCurrency);
  const hasValidCalcResult =
    lastCalcResult && lastCalcResult !== "Error" && Number(lastCalcResult) >= 0;

  const formattedConverted =
    convertedValue !== null ? formatDisplayNumber(convertedValue, 4) : "-";
  const plainConverted =
    convertedValue !== null ? formatPlainNumber(convertedValue, 4) : "";

  const handleSaveHistory = () => {
    if (convertedValue === null || Number.isNaN(numericAmount)) return;
    const expression = `${formatDisplayNumber(numericAmount, 4)} ${fromCurrency} → ${toCurrency}`;
    const resultLabel = `${formattedConverted} ${toCurrency}`;
    onSaveConversionToHistory({
      expression,
      result: resultLabel,
      rawResult: plainConverted,
    });
  };

  const handleSendToNote = () => {
    if (convertedValue === null || Number.isNaN(numericAmount)) return;
    const rateNote =
      unitRateForward !== null
        ? ` (เรต 1 ${fromCurrency} = ${formatDisplayNumber(unitRateForward, 4)} ${toCurrency})`
        : "";
    onInsertConversionToNote(
      `${formatDisplayNumber(numericAmount, 4)} ${fromCurrency} = ${formattedConverted} ${toCurrency}${rateNote}`,
    );
  };

  const handleCopyResult = async (mode, text) => {
    if (!text) return;
    const ok = await copyTextToClipboard(text);
    if (!ok) return;
    setCopiedMode(mode);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedMode(null), 1600);
  };

  const renderCurrencyOptions = () => (
    <>
      <optgroup label="สกุลเงินยอดนิยม">
        {popularList.map((item) => (
          <option key={item.code} value={item.code}>
            {item.flag} {item.code} — {item.thName}
          </option>
        ))}
      </optgroup>
      {otherList.length > 0 && (
        <optgroup label="สกุลเงินอื่นๆ ทั่วโลก">
          {otherList.map((item) => (
            <option key={item.code} value={item.code}>
              {item.flag} {item.code} — {item.thName}
            </option>
          ))}
        </optgroup>
      )}
    </>
  );

  return (
    <div className="currency-panel">
      <div className="currency-converter-box">
        <div className="field-group">
          <div className="field-label-row">
            <label htmlFor="currency-amount-input" className="field-label">
              จำนวนเงินที่ต้องการแปลง
            </label>
            {hasValidCalcResult && (
              <button
                type="button"
                className="text-link-btn"
                onClick={() => onAmountChange(String(lastCalcResult))}
              >
                ใช้ผลคิดเลข ({formatDisplayNumber(lastCalcResult, 4)})
              </button>
            )}
          </div>
          <input
            ref={amountInputRef}
            id="currency-amount-input"
            type="text"
            inputMode="decimal"
            className="text-input amount-input"
            value={formattedAmountInput}
            onChange={handleAmountInputChange}
            placeholder="กรอกจำนวนเงิน เช่น 10,000"
          />
          <div className="preset-row">
            {QUICK_AMOUNTS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`preset-pill ${amountText === preset ? "is-active" : ""}`}
                onClick={() => onAmountChange(preset)}
              >
                {Number(preset).toLocaleString("th-TH")}
              </button>
            ))}
          </div>
        </div>

        <div className="currency-pair-row">
          <div className="currency-select-wrap">
            <label htmlFor="from-currency-select" className="field-label">
              จาก ({fromMeta.flag} {fromMeta.code})
            </label>
            <select
              id="from-currency-select"
              className="select-input"
              value={fromCurrency}
              onChange={(e) => onFromChange(e.target.value)}
            >
              {renderCurrencyOptions()}
            </select>
          </div>

          <button
            type="button"
            className="swap-btn"
            onClick={onSwapCurrencies}
            title="สลับสกุลเงิน"
            aria-label="สลับสกุลเงิน"
          >
            ⇄
          </button>

          <div className="currency-select-wrap">
            <label htmlFor="to-currency-select" className="field-label">
              เป็น ({toMeta.flag} {toMeta.code})
            </label>
            <select
              id="to-currency-select"
              className="select-input"
              value={toCurrency}
              onChange={(e) => onToChange(e.target.value)}
            >
              {renderCurrencyOptions()}
            </select>
          </div>
        </div>

        <div className="conversion-result-card" aria-live="polite">
          {ratesState.loading && !rates ? (
            <div className="rate-loading-text">กำลังโหลดอัตราแลกเปลี่ยนรายวัน...</div>
          ) : ratesState.error && !rates ? (
            <div className="rate-error-box">
              <p>ไม่สามารถโหลดอัตราแลกเปลี่ยนได้: {ratesState.error}</p>
              <button type="button" className="chip-btn chip-btn-accent" onClick={onRefreshRates}>
                ลองใหม่
              </button>
            </div>
          ) : (
            <>
              <div className="conversion-equation">
                {Number.isNaN(numericAmount) ? "0" : formatDisplayNumber(numericAmount, 4)}{" "}
                {fromMeta.flag} {fromCurrency} =
              </div>
              <div className="conversion-main-value">
                {formattedConverted} <span className="currency-code-badge">{toCurrency}</span>
              </div>
              {unitRateForward !== null && unitRateReverse !== null && (
                <div className="unit-rates-meta">
                  <span>
                    1 {fromCurrency} = {formatDisplayNumber(unitRateForward, 4)} {toCurrency}
                  </span>
                  <span>•</span>
                  <span>
                    1 {toCurrency} = {formatDisplayNumber(unitRateReverse, 4)} {fromCurrency}
                  </span>
                </div>
              )}

              <div className="quick-result-actions">
                <button
                  type="button"
                  className="chip-btn chip-btn-accent"
                  onClick={handleSaveHistory}
                  disabled={convertedValue === null}
                >
                  + บันทึกลงประวัติ
                </button>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={handleSendToNote}
                  disabled={convertedValue === null}
                >
                  + ส่งเข้าโน้ต
                </button>
                {convertedValue !== null && (
                  <>
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() => handleCopyResult("comma", formattedConverted)}
                    >
                      {copiedMode === "comma" ? "คัดลอกแล้ว ✓" : `คัดลอก ${formattedConverted}`}
                    </button>
                    {formattedConverted !== plainConverted && (
                      <button
                        type="button"
                        className="chip-btn"
                        onClick={() => handleCopyResult("plain", plainConverted)}
                      >
                        {copiedMode === "plain" ? "คัดลอกแล้ว ✓" : `คัดลอก ${plainConverted}`}
                      </button>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Multi-country daily watchlist */}
      <div className="watchlist-box">
        <div className="watchlist-header">
          <div>
            <h3 className="subpanel-title">เรตเงินแต่ละประเทศวันนี้</h3>
            <p className="subpanel-subtitle">คลิกที่ประเทศเพื่อเลือกคำนวณทันที</p>
          </div>
          <select
            aria-label="สกุลเงินหลักของตาราง"
            className="select-input select-compact"
            value={watchlistBase}
            onChange={(e) => onWatchlistBaseChange(e.target.value)}
          >
            {popularList.map((item) => (
              <option key={item.code} value={item.code}>
                เทียบ {item.code}
              </option>
            ))}
          </select>
        </div>

        <div className="watchlist-controls">
          <input
            type="search"
            className="text-input search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาประเทศ/สกุลเงิน เช่น USD, เยน, EUR..."
          />
          <button
            type="button"
            className="chip-btn"
            onClick={() =>
              setWatchlistDirection((prev) => (prev === "toBase" ? "fromBase" : "toBase"))
            }
            title="สลับทิศทางการเทียบเรต"
          >
            {watchlistDirection === "toBase"
              ? `1 หน่วย → ${watchlistBase}`
              : `1 ${watchlistBase} → หน่วย`}
          </button>
        </div>

        <div className="watchlist-list" role="list">
          {!rates ? (
            <div className="empty-state-small">ยังไม่มีข้อมูลอัตราแลกเปลี่ยน</div>
          ) : filteredWatchlist.length === 0 ? (
            <div className="empty-state-small">ไม่พบสกุลเงินที่ค้นหา</div>
          ) : (
            filteredWatchlist.slice(0, 40).map((item) => {
              const rateValue =
                watchlistDirection === "toBase"
                  ? getUnitRate(item.code, watchlistBase, rates)
                  : getUnitRate(watchlistBase, item.code, rates);
              const isSelected = item.code === fromCurrency || item.code === toCurrency;

              return (
                <button
                  key={item.code}
                  type="button"
                  role="listitem"
                  className={`watchlist-row ${isSelected ? "is-highlighted" : ""}`}
                  onClick={() => {
                    if (watchlistDirection === "toBase") {
                      onFromChange(item.code);
                      onToChange(watchlistBase);
                    } else {
                      onFromChange(watchlistBase);
                      onToChange(item.code);
                    }
                  }}
                >
                  <div className="watchlist-country">
                    <span className="flag-emoji" aria-hidden="true">
                      {item.flag}
                    </span>
                    <div className="watchlist-names">
                      <span className="currency-code">{item.code}</span>
                      <span className="currency-name">{item.thName}</span>
                    </div>
                  </div>
                  <div className="watchlist-rate">
                    <span className="rate-number">
                      {rateValue !== null ? formatDisplayNumber(rateValue, 4) : "-"}
                    </span>
                    <span className="rate-pair-caption">
                      {watchlistDirection === "toBase"
                        ? `1 ${item.code} = ${watchlistBase}`
                        : `1 ${watchlistBase} = ${item.code}`}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Required Attribution & Compliance Notice */}
      <footer className="api-compliance-footer">
        <div className="api-freshness-row">
          <div className="api-timestamps">
            <span>
              อัปเดตข้อมูลล่าสุด:{" "}
              {ratesState.data?.timeLastUpdateUnix
                ? formatThaiDateTime(ratesState.data.timeLastUpdateUnix * 1000)
                : "-"}
            </span>
            {ratesState.data?.timeNextUpdateUnix && (
              <span className="muted-line">
                รอบอัปเดตถัดไป: {formatThaiDateTime(ratesState.data.timeNextUpdateUnix * 1000)}
              </span>
            )}
            {ratesState.statusNote && <span className="status-note-text">{ratesState.statusNote}</span>}
          </div>
          <button
            type="button"
            className="chip-btn"
            onClick={onRefreshRates}
            disabled={ratesState.loading}
          >
            {ratesState.loading ? "กำลังเช็ก..." : "เช็กอัปเดต"}
          </button>
        </div>

        <div className="attribution-line">
          <a
            href={EXCHANGE_API_ATTRIBUTION.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {EXCHANGE_API_ATTRIBUTION.label}
          </a>
          <span className="dot-sep">•</span>
          <span>อัตราแลกเปลี่ยนกลางเพื่อการอ้างอิงเท่านั้น ไม่ใช่เรตซื้อ-ขายจริงของธนาคาร</span>
        </div>
      </footer>
    </div>
  );
}
