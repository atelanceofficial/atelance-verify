/*
 * Amounts of money and dates inside a line of text, and how far two of them are apart.
 *
 * Nothing is guessed. A number is only an amount together with its currency. "48.000 TL" means forty-eight
 * thousand in some countries and forty-eight in others, and "02/03/2027" is a day in March or in February.
 * So every way of writing is tried that fits all amounts and dates of both files, and a difference is only
 * given if all of these ways lead to the same one.
 */
const CODES = "TL|TRY|USD|EUR|GBP|CHF|CNY|RMB|AED|AUD|BHD|BRL|CAD|CZK|DKK|EGP|HKD|HUF|ILS|INR|JOD|JPY|KRW|KWD|MAD|MXN|NOK|NZD|OMR|PLN|QAR|RON|RUB|SAR|SEK|SGD|TND|UAH|ZAR|kr|zł|Kč|[Ee]uros?|(?:Türk )?[Ll]ira(?:sı)?|درهم|ريال|دولار|جنيه|دينار";
const UNIT = `(?:(?:${CODES})(?![\\p{L}\\p{N}])|[A-Z]{0,3}\\p{Sc}|元)`;
const BLANK = "[ \\u00a0\\u202f]";
const NUMBER = `[+\\-−]?(?:\\d{1,3}(?:${BLANK}\\d{3}){1,4}(?!\\d)|\\d+(?:[.,'’]\\d+)*)(?:[.,]\\d+)?`;
// "$5 million" and "5 Mio. €" are not five of them.
const TIMES = `${BLANK}?(?:(?:[KkMmBb]|[MBTmbt]n|[MBmb]ln|[Mm]io|[Mm]r|Mds?|Mrd|Mill|Tsd|[Tt]housand|[MBTmbt]r?illions?|[Tt]ausend|[Mm]illion(?:en)?|[Mm]illiarden?|mille|[Mm]illiards?|mil(?:${BLANK}millones)?|mill(?:ón|ones)|[Bb]in|[Mm]ily(?:on|ar)|[Tt]rilyon|lakhs?|crores?|ألف|آلاف|مليون|ملايين|مليارات?)(?![\\p{L}\\p{N}])\\.?|[十百千万萬亿億]+)`;
const AMOUNT = new RegExp(`(?:(${UNIT})${BLANK}?(${NUMBER})(?![.,'’]?\\d)(${TIMES})?|(${NUMBER})(?:(${TIMES}(?:${BLANK}(?:de${BLANK}|d['’])?)?)|${BLANK}?)(${UNIT})(?!\\d))`, "yu");
const DATE = /(?:([1-9]\d{3})([-/.]|\s?年\s?)(\d{1,2})(?:[-/.]|\s?月\s?)(\d{1,2})(?:\s?日)?|(\d{1,2})([./-])(\d{1,2})\6([1-9]\d{3})|(\d{1,2})(?:\.|er|st|nd|rd|th)?\s+(?:de\s+|of\s+)?(\p{L}+)\.?\s+(?:de\s+|del\s+)?([1-9]\d{3})|(\p{L}+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+([1-9]\d{3}))(?!\p{N})/yu;
const WORD = /\p{Script=Han}+|[\p{L}\p{M}\p{N}]+(?:[.,:/'’-]\p{N}+)*|\s+|[^]/yu;

let months;
function monthOf(word) {
  // No month name of these languages stands for another month in one of the others.
  months ||= new Map(["en", "tr", "de", "fr", "es", "ar-u-nu-latn"].flatMap((locale) => {
    const name = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" });
    return Array.from({ length: 12 }, (_, i) => [name.format(Date.UTC(2027, i, 15)).toLocaleLowerCase(locale), i + 1]);
  }));
  return months.get(word.toLowerCase()) || months.get(word.toLocaleLowerCase("tr"));
}
/** The number of a day, or undefined for one that no calendar has */
function dayOf(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === +day ? date.getTime() / 86400000 : undefined;
}
/** [day before month, month before day]: with a name or a dot in it, a date can only be read in one way. */
function dateOf([, y1, , m1, d1, first, mark, second, y2, d3, name3, y3, name4, d4, y4]) {
  const month = name3 || name4 ? monthOf(name3 || name4) : m1;
  if (!first) {
    const own = month && dayOf(y1 || y3 || y4, month, d1 || d3 || d4);
    return own === undefined || !month ? null : [own, own];
  }
  const own = [dayOf(y2, second, first), mark === "." ? dayOf(y2, second, first) : dayOf(y2, first, second)];
  return own.some((day) => day !== undefined) ? own : null;
}

// The ways to write a number: which sign stands before the decimals, and whether blanks separate thousands
const WAYS = [[",", false], [".", false], [",", true], [".", true]].map(([point, spaced]) => {
  const group = spaced ? "\u00a0" : point === "," ? "." : ",", between = spaced ? "[ \\u00a0\\u202f]" : `[${group}'’\\u00a0\\u202f]`;
  return { point, group, spaced, shape: new RegExp(`^([+\\-−]?)([1-9]\\d{0,2}(?:${between}\\d{3})+|\\d+)(?:\\${point}(\\d+))?$`) };
});
/** { value, decimals }, with a whole number for the value, or null if a number isn't written in this way */
function read(text, { spaced, shape }) {
  // "3 450,00" may be 3450, but also 3 pieces for 450 each. No amount begins with "000".
  const own = spaced ? text : text.replace(/^.* (?=\d)/, ""), [, sign, whole, decimals = ""] = shape.exec(own) || [];
  if (!whole || (own !== text && /^0\d/.test(whole))) return null;
  const digits = whole.replace(/\D/g, "") + decimals;
  return digits.length > 15 ? null : { value: Number(digits) * (/[-−]/.test(sign) ? -1 : 1), decimals: decimals.length };
}

const isDash = (piece) => /^[-−–—]$/.test(piece?.key);
/**
 * An amount with the minus that stands before its currency, or null if nobody can tell whether it is less than
 * nothing: "(500 €)", "- 500 €", "500 €-". In "300 €-500 €", the dash stands between two amounts.
 */
function signed(number, own, before, after) {
  if (isDash(own.at(-1)) && own.at(-2)?.number) return number;
  if (/[\p{L}\p{N}\p{Sc})]$/u.test(before)) return number.replace(/^[-−]/, "");
  if ((/\($/.test(before) && /^\)/.test(after) && /^\d/.test(number)) || /^[-−](?![\p{L}\p{N}\p{Sc}])/u.test(after)) return null;
  if (!isDash(own.at(-1)) || /—\s$/.test(before)) return number;
  return /(?:^|[\s(:])[-−]$/.test(before) ? `-${number}` : null;
}

/**
 * The pieces of a line: { key } for a word, { key, number, before, times, after } for an amount and { key, days }
 * for a date. All amounts in the same currency have the same key, and so have all dates.
 */
export function pieces(text) {
  const own = [];
  for (let at = 0; at < text.length; ) {
    DATE.lastIndex = AMOUNT.lastIndex = WORD.lastIndex = at;
    const date = DATE.exec(text), days = date && dateOf(date), found = days ? date : AMOUNT.exec(text) || WORD.exec(text);
    const [all, before = "", first, ofThem, second, times = ofThem || "", after = ""] = found;
    // "$1" in a script and "Euro 6" on a car are no amounts.
    const number = !days && (first || second) && !/^(?:\$|[Ee]uro )\d$/.test(all) && signed(first || second, own, text.slice(Math.max(0, at - 2), at), text.slice(at + all.length, at + all.length + 2));
    if (days) own.push({ key: "\0date", days, text: all });
    else if (number) {
      const minus = number.length > (first || second).length ? own.pop().key : "";
      own.push({ key: `\0${before}\0${times.trim()}\0${after}`, number, before, times, after, text: minus + all });
    }
    else if (/\S/.test(all)) own.push({ key: all });
    at += all.length;
  }
  return own;
}

/** The ways of writing that fit all amounts and dates of these texts. With a mixture, none is ruled out. */
export function writing(texts) {
  const amounts = new Map(), dates = [];
  for (const text of texts) for (const { number, before, after, days } of pieces(text)) {
    if (number) amounts.set(`${number}\0${before}${after}`, [number, before + after]);
    else if (days) dates.push(days);
  }
  // "48.000 €" beside "1.08 USD" is no amount with three decimals. Somebody has mixed two ways of writing, unless
  // an amount like "48,000.00 €" tells how the euros are written.
  const own = [...amounts.values()], clear = new Set(own.filter(([number]) => /\D\d{3}[.,]\d+$/.test(number)).map(([, unit]) => unit));
  const fits = (way) => {
    const found = own.map(([number]) => read(number, way));
    return found.every(Boolean) && !(found.some(({ decimals }) => decimals === 1 || decimals === 2)
      && own.some(([number, unit], i) => found[i].decimals === 3 && /^\D?[1-9]\d{0,2}\D\d{3}$/.test(number) && !clear.has(unit)));
  };
  const fit = (ways, test) => (ways.some(test) ? ways.filter(test) : ways);
  return { ways: fit(WAYS, fits), orders: fit([0, 1], (order) => dates.every((days) => days[order] !== undefined)) };
}
const ANY = { ways: WAYS, orders: [0, 1] };

const sign = (value) => (value < 0 ? "−" : "+");
const around = (before, number, after, times = "") => `${before}${/\p{L}$/u.test(before) ? " " : ""}${number}${times}${times || !after || after === "元" ? "" : " "}${after}`;
// "+1 Millionen" would be wrong, and Arabic has other words for two, five and twenty of them.
const inWords = (times, size) => !/\p{Script=Arabic}|(?:[nd]en|[ndhe]s)$/u.test(times.replace(/ (?:de |d['’])?$/, "")) || (Math.abs(size) >= 2 && !/\p{Script=Arabic}/u.test(times));
/** With the signs of the documents. Three decimals stay even if they are zeros, so that "8.000" is right in both ways of reading. */
function write(value, decimals, { point, group }) {
  const digits = String(Math.abs(value)).padStart(decimals + 1, "0"), end = digits.length - decimals, rest = digits.slice(end);
  return digits.slice(0, end).replace(/\B(?=(?:\d{3})+$)/g, group) + (decimals > 2 || /[1-9]/.test(rest) ? point + rest : "");
}

/** By how many days: "+7 days" */
export function inDays(days, locale) {
  const words = new Intl.NumberFormat(locale, { style: "unit", unit: "day", unitDisplay: "long" }).format(Math.abs(days));
  return days ? sign(days) + words.replace(/(\d)(?=\p{Script=Han})/u, "$1 ") : null;
}
/** By how much, for numbers that are known exactly. Without a language, they are written as in a JSON file. */
export function inNumbers(value, locale, before = "", after = "", decimals = 0, times = "") {
  if (!value) return null;
  const own = new Intl.NumberFormat(locale || "en", { minimumFractionDigits: Number.isInteger(value) ? 0 : decimals, maximumFractionDigits: 10, useGrouping: Boolean(locale) });
  return sign(value) + around(before, own.format(Math.abs(value)), after, times);
}
/** The distance between two amounts or dates with the same key, or null if it is zero or can't be known */
export function distance(a, b, locale, { ways, orders } = ANY) {
  if (a.days) {
    const found = new Set(orders.map((order) => b.days[order] - a.days[order]).filter(Number.isFinite));
    return found.size === 1 ? inDays([...found][0], locale) : null;
  }
  const mark = /['’]/.exec(a.number + b.number)?.[0]; // between thousands, as in Switzerland
  const found = ways.flatMap((way) => {
    const [from, to] = [a, b].map(({ number }) => read(number, way));
    if (!from || !to) return [];
    const decimals = Math.max(from.decimals, to.decimals), [x, y] = [from, to].map((own) => own.value * 10 ** (decimals - own.decimals));
    return Number.isSafeInteger(x) && Number.isSafeInteger(y) ? [{ value: y - x, size: (y - x) / 10 ** decimals, text: write(y - x, decimals, mark ? { ...way, group: mark } : way) }] : [];
  });
  if (!found.length || found.some(({ value, size }) => !value || !inWords(a.times, size))) return null;
  if (new Set(found.map(({ text }) => text)).size === 1) return sign(found[0].value) + around(a.before, found[0].text, a.after, a.times);
  return new Set(found.map(({ size }) => size)).size === 1 ? inNumbers(found[0].size, locale, a.before, a.after, 0, a.times) : null;
}
