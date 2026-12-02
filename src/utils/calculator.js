const OPERATORS = new Set(["+", "-", "*", "/"]);

/**
 * Tokenize a sanitized arithmetic expression into numbers and operators.
 * Supports unary +/- at the start of an expression or immediately after an operator.
 */
function tokenize(sanitized) {
  const tokens = [];
  let i = 0;

  while (i < sanitized.length) {
    const ch = sanitized[i];

    if (ch === " ") {
      i += 1;
      continue;
    }

    const prevToken = tokens[tokens.length - 1];
    const isUnarySign =
      (ch === "+" || ch === "-") &&
      (tokens.length === 0 || (prevToken && prevToken.type === "op"));

    if (isUnarySign || /[0-9.]/.test(ch)) {
      let numStr = "";
      if (isUnarySign) {
        numStr += ch;
        i += 1;
        while (i < sanitized.length && sanitized[i] === " ") {
          i += 1;
        }
      }

      let hasDigit = false;
      let dotCount = 0;
      while (i < sanitized.length && /[0-9.]/.test(sanitized[i])) {
        if (sanitized[i] === ".") {
          dotCount += 1;
          if (dotCount > 1) return null;
        } else {
          hasDigit = true;
        }
        numStr += sanitized[i];
        i += 1;
      }

      if (!hasDigit) return null;
      const value = Number(numStr);
      if (!Number.isFinite(value)) return null;
      tokens.push({ type: "num", value });
      continue;
    }

    if (OPERATORS.has(ch)) {
      tokens.push({ type: "op", value: ch });
      i += 1;
      continue;
    }

    return null;
  }

  return tokens;
}

/**
 * Evaluate a display arithmetic expression safely without eval/new Function.
 * Returns empty string for empty input, or "Error" for malformed expressions.
 */
export function evaluateExpression(expr) {
  if (!expr || !expr.trim()) return "";

  const sanitized = expr.replace(/×/g, "*").replace(/÷/g, "/").trim();
  const tokens = tokenize(sanitized);

  if (!tokens || tokens.length === 0) return "Error";
  if (tokens[0].type !== "num" || tokens[tokens.length - 1].type !== "num") {
    return "Error";
  }

  // Pass 1: evaluate * and / left-to-right
  const additiveTokens = [tokens[0]];
  for (let i = 1; i < tokens.length; i += 2) {
    const opToken = tokens[i];
    const rhsToken = tokens[i + 1];
    if (!opToken || opToken.type !== "op" || !rhsToken || rhsToken.type !== "num") {
      return "Error";
    }

    if (opToken.value === "*" || opToken.value === "/") {
      const lhs = additiveTokens.pop();
      if (opToken.value === "/" && rhsToken.value === 0) {
        return "Error";
      }
      const combined =
        opToken.value === "*" ? lhs.value * rhsToken.value : lhs.value / rhsToken.value;
      if (!Number.isFinite(combined)) return "Error";
      additiveTokens.push({ type: "num", value: combined });
    } else {
      additiveTokens.push(opToken, rhsToken);
    }
  }

  // Pass 2: evaluate + and - left-to-right
  let total = additiveTokens[0].value;
  for (let i = 1; i < additiveTokens.length; i += 2) {
    const op = additiveTokens[i].value;
    const rhs = additiveTokens[i + 1].value;
    total = op === "+" ? total + rhs : total - rhs;
  }

  if (!Number.isFinite(total)) return "Error";

  const normalized = Object.is(total, -0) ? 0 : Number(total.toPrecision(12));
  return String(Object.is(normalized, -0) ? 0 : normalized);
}

/**
 * Format numeric values cleanly with thousand separators for display.
 */
export function formatDisplayNumber(value, maxDecimals = 6) {
  if (value === "" || value === null || value === undefined) return "";
  if (value === "Error") return "Error";
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);

  const normalized = Object.is(num, -0) ? 0 : num;
  return new Intl.NumberFormat("th-TH", {
    maximumFractionDigits: maxDecimals,
  }).format(normalized);
}

/**
 * Format numeric values without thousand separators (plain number for copying).
 */
export function formatPlainNumber(value, maxDecimals = 10) {
  if (value === "" || value === null || value === undefined) return "";
  if (value === "Error") return "Error";
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);

  const normalized = Object.is(num, -0) ? 0 : num;
  return new Intl.NumberFormat("en-US", {
    useGrouping: false,
    maximumFractionDigits: maxDecimals,
  }).format(normalized);
}

/**
 * Format a partial or complete decimal string with thousand separators while
 * preserving trailing decimal point and trailing fractional zeros during typing.
 */
export function formatDecimalInputString(numStr) {
  if (numStr === "" || numStr === null || numStr === undefined) return "";
  const str = String(numStr);
  const sign = str.startsWith("-") ? "-" : "";
  const unsigned = sign ? str.slice(1) : str;

  const dotIndex = unsigned.indexOf(".");
  const intPart = dotIndex >= 0 ? unsigned.slice(0, dotIndex) : unsigned;
  const decPart = dotIndex >= 0 ? unsigned.slice(dotIndex + 1) : "";

  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return dotIndex >= 0
    ? `${sign}${formattedInt}.${decPart}`
    : `${sign}${formattedInt}`;
}

/**
 * Format an arithmetic expression string so every number has thousand commas
 * (e.g., "11000×9" -> "11,000 × 9") while keeping decimal typing intact.
 */
export function formatExpressionDisplay(expr) {
  if (!expr) return "";
  const str = String(expr);
  let out = "";
  let i = 0;
  let expectUnary = true;

  while (i < str.length) {
    const ch = str[i];
    if (ch === " ") {
      i += 1;
      continue;
    }

    const isUnaryMinus = ch === "-" && expectUnary;
    if (isUnaryMinus || /[0-9.]/.test(ch)) {
      let numToken = "";
      if (isUnaryMinus) {
        numToken += "-";
        i += 1;
      }
      while (i < str.length && /[0-9.]/.test(str[i])) {
        numToken += str[i];
        i += 1;
      }
      out += formatDecimalInputString(numToken);
      expectUnary = false;
      continue;
    }

    if (["+", "-", "×", "÷", "*", "/"].includes(ch)) {
      const displayOp = ch === "*" ? "×" : ch === "/" ? "÷" : ch;
      out += ` ${displayOp} `;
      expectUnary = true;
      i += 1;
      continue;
    }

    out += ch;
    expectUnary = false;
    i += 1;
  }

  return out.trim();
}
