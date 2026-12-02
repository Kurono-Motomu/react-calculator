const CACHE_STORAGE_KEY = "react_calc_exchange_rates_v1";

export const EXCHANGE_API_ENDPOINT = "https://open.er-api.com/v6/latest/USD";
export const EXCHANGE_API_ATTRIBUTION = {
  label: "Rates By Exchange Rate API",
  url: "https://www.exchangerate-api.com",
  docsUrl: "https://www.exchangerate-api.com/docs/free",
  termsUrl: "https://www.exchangerate-api.com/terms",
};

/**
 * Popular currencies prioritized in selectors and the multi-country watchlist.
 * Flag emojis are standard Unicode characters (no external copyrighted images).
 */
export const POPULAR_CURRENCIES = [
  { code: "THB", flag: "🇹🇭", thName: "บาทไทย", enName: "Thai Baht" },
  { code: "USD", flag: "🇺🇸", thName: "ดอลลาร์สหรัฐ", enName: "US Dollar" },
  { code: "EUR", flag: "🇪🇺", thName: "ยูโร", enName: "Euro" },
  { code: "JPY", flag: "🇯🇵", thName: "เยนญี่ปุ่น", enName: "Japanese Yen" },
  { code: "GBP", flag: "🇬🇧", thName: "ปอนด์สเตอร์ลิง", enName: "British Pound" },
  { code: "CNY", flag: "🇨🇳", thName: "หยวนจีน", enName: "Chinese Yuan" },
  { code: "KRW", flag: "🇰🇷", thName: "วอนเกาหลีใต้", enName: "South Korean Won" },
  { code: "SGD", flag: "🇸🇬", thName: "ดอลลาร์สิงคโปร์", enName: "Singapore Dollar" },
  { code: "AUD", flag: "🇦🇺", thName: "ดอลลาร์ออสเตรเลีย", enName: "Australian Dollar" },
  { code: "MYR", flag: "🇲🇾", thName: "ริงกิตมาเลเซีย", enName: "Malaysian Ringgit" },
  { code: "VND", flag: "🇻🇳", thName: "ดองเวียดนาม", enName: "Vietnamese Dong" },
  { code: "TWD", flag: "🇹🇼", thName: "ดอลลาร์ไต้หวัน", enName: "New Taiwan Dollar" },
  { code: "HKD", flag: "🇭🇰", thName: "ดอลลาร์ฮ่องกง", enName: "Hong Kong Dollar" },
  { code: "CHF", flag: "🇨🇭", thName: "ฟรังก์สวิส", enName: "Swiss Franc" },
  { code: "CAD", flag: "🇨🇦", thName: "ดอลลาร์แคนาดา", enName: "Canadian Dollar" },
  { code: "INR", flag: "🇮🇳", thName: "รูปีอินเดีย", enName: "Indian Rupee" },
  { code: "LAK", flag: "🇱🇦", thName: "กีบลาว", enName: "Lao Kip" },
  { code: "KHR", flag: "🇰🇭", thName: "เรียลกัมพูชา", enName: "Cambodian Riel" },
  { code: "MMK", flag: "🇲🇲", thName: "จ๊าตเมียนมา", enName: "Myanmar Kyat" },
  { code: "PHP", flag: "🇵🇭", thName: "เปโซฟิลิปปินส์", enName: "Philippine Peso" },
  { code: "IDR", flag: "🇮🇩", thName: "รูเปียห์อินโดนีเซีย", enName: "Indonesian Rupiah" },
  { code: "NZD", flag: "🇳🇿", thName: "ดอลลาร์นิวซีแลนด์", enName: "New Zealand Dollar" },
  { code: "AED", flag: "🇦🇪", thName: "เดอร์แฮมสหรัฐอาหรับเอมิเรตส์", enName: "UAE Dirham" },
  { code: "SAR", flag: "🇸🇦", thName: "ริยัลซาอุดีอาระเบีย", enName: "Saudi Riyal" },
  { code: "SEK", flag: "🇸🇪", thName: "โครนาสวีเดน", enName: "Swedish Krona" },
  { code: "NOK", flag: "🇳🇴", thName: "โครนนอร์เวย์", enName: "Norwegian Krone" },
  { code: "DKK", flag: "🇩🇰", thName: "โครนเดนมาร์ก", enName: "Danish Krone" },
  { code: "BRL", flag: "🇧🇷", thName: "เรอัลบราซิล", enName: "Brazilian Real" },
  { code: "ZAR", flag: "🇿🇦", thName: "แรนด์แอฟริกาใต้", enName: "South African Rand" },
];

const POPULAR_BY_CODE = new Map(POPULAR_CURRENCIES.map((item) => [item.code, item]));

let thaiDisplayNames = null;
let englishDisplayNames = null;

function getDisplayNames() {
  if (typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function") {
    if (!thaiDisplayNames) {
      try {
        thaiDisplayNames = new Intl.DisplayNames(["th"], { type: "currency" });
      } catch {
        thaiDisplayNames = null;
      }
    }
    if (!englishDisplayNames) {
      try {
        englishDisplayNames = new Intl.DisplayNames(["en"], { type: "currency" });
      } catch {
        englishDisplayNames = null;
      }
    }
  }
  return { thaiDisplayNames, englishDisplayNames };
}

/**
 * Convert an ISO 3166-1 alpha-2 country code (e.g., "US", "TH") to a flag emoji.
 */
function countryCodeToFlag(countryCode) {
  if (!/^[A-Z]{2}$/.test(countryCode)) return "🌐";
  const base = 0x1f1e6;
  return (
    String.fromCodePoint(base + countryCode.charCodeAt(0) - 65) +
    String.fromCodePoint(base + countryCode.charCodeAt(1) - 65)
  );
}

const NON_COUNTRY_CURRENCY_FLAGS = {
  XAF: "🌍",
  XCD: "🏝️",
  XCG: "🏝️",
  XDR: "🏛️",
  XOF: "🌍",
  XPF: "🏝️",
  ANG: "🏝️",
};

export function getCurrencyMeta(code) {
  const upper = String(code || "").toUpperCase();
  const known = POPULAR_BY_CODE.get(upper);
  if (known) return known;

  const { thaiDisplayNames: thNames, englishDisplayNames: enNames } = getDisplayNames();
  let thName = upper;
  let enName = upper;
  try {
    if (thNames) thName = thNames.of(upper) || upper;
  } catch {
    thName = upper;
  }
  try {
    if (enNames) enName = enNames.of(upper) || upper;
  } catch {
    enName = upper;
  }

  const flag =
    NON_COUNTRY_CURRENCY_FLAGS[upper] ||
    (upper.startsWith("X") ? "🌐" : countryCodeToFlag(upper.slice(0, 2)));

  return {
    code: upper,
    flag,
    thName,
    enName,
  };
}

export function readCachedRates() {
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !parsed.rates || !parsed.rates.THB) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function isRatesCacheFresh(cached, nowMs = Date.now()) {
  if (!cached || !cached.timeNextUpdateUnix) return false;
  return nowMs < cached.timeNextUpdateUnix * 1000;
}

function writeCachedRates(data) {
  try {
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

/**
 * Fetch daily rates from ExchangeRate-API Open Access while respecting their
 * next-update caching timestamp to stay well within free-tier rate limits.
 */
export async function getDailyRates({ forceCheck = false } = {}) {
  const cached = readCachedRates();
  const nowMs = Date.now();

  if (cached && isRatesCacheFresh(cached, nowMs)) {
    return {
      data: cached,
      source: "cache",
      alreadyUpToDate: forceCheck,
    };
  }

  try {
    const response = await fetch(EXCHANGE_API_ENDPOINT);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const payload = await response.json();
    if (payload.result !== "success" || !payload.rates || typeof payload.rates !== "object") {
      throw new Error("Invalid exchange rate payload");
    }

    const normalized = {
      baseCode: payload.base_code || "USD",
      rates: payload.rates,
      timeLastUpdateUnix: Number(payload.time_last_update_unix) || Math.floor(nowMs / 1000),
      timeLastUpdateUtc: payload.time_last_update_utc || "",
      timeNextUpdateUnix:
        Number(payload.time_next_update_unix) || Math.floor(nowMs / 1000) + 86400,
      timeNextUpdateUtc: payload.time_next_update_utc || "",
      fetchedAt: nowMs,
      provider: payload.provider || EXCHANGE_API_ATTRIBUTION.url,
    };

    writeCachedRates(normalized);
    return {
      data: normalized,
      source: "network",
      alreadyUpToDate: false,
    };
  } catch (error) {
    if (cached) {
      return {
        data: cached,
        source: "stale-cache",
        alreadyUpToDate: false,
        warning: error instanceof Error ? error.message : "Network unavailable",
      };
    }
    throw error;
  }
}

/**
 * Convert an amount between any two currencies using a USD-based rate table.
 */
export function convertCurrencyAmount(amount, fromCode, toCode, rates) {
  if (!rates || !Number.isFinite(amount)) return null;
  const fromRate = rates[fromCode];
  const toRate = rates[toCode];
  if (!fromRate || !toRate) return null;

  const converted = (amount / fromRate) * toRate;
  return Number.isFinite(converted) ? converted : null;
}

export function getUnitRate(fromCode, toCode, rates) {
  return convertCurrencyAmount(1, fromCode, toCode, rates);
}
