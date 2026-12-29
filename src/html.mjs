/* Small helpers for the page template. Every interpolated value is escaped unless it is already markup. */
class Markup {
  constructor(value) {
    this.value = value;
  }
  toString() {
    return this.value;
  }
}
export const raw = (value) => new Markup(String(value));
export const escape = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function text(value) {
  if (value === null || value === undefined || value === false) return "";
  if (value instanceof Markup) return value.value;
  if (Array.isArray(value)) return value.map(text).join("");
  return escape(value);
}
export function html(strings, ...values) {
  return raw(strings.reduce((out, part, i) => out + text(values[i - 1]) + part));
}

/*
 * Copy files hold plain text with three marks, so that nobody has to edit HTML in seven languages:
 *   *emphasis*   `code`   [link text](name)   where name is a key of links
 */
export function rich(copy, links = {}) {
  const marked = escape(copy)
    .replace(/`([^`]+)`/g, '<code dir="ltr" translate="no">$1</code>')
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\((\w+)\)/g, (_, label, name) => {
      if (!links[name]) throw new Error(`Unknown link "${name}" in: ${copy}`);
      return `<a href="${escape(links[name])}">${label}</a>`;
    });
  return raw(marked);
}

/** "SHA-256", "UTF-8" and "64-digit" do not break at their hyphen. The head, scripts and attributes keep the plain name. */
export const whole = (page) =>
  page.replace(/<(head|script|svg)\b[\s\S]*?<\/\1>|<[^>]+>|\b(SHA(?=-\d)|UTF(?=-\d)|64(?=-\p{L}))-/gu, (found, _, name) => (name ? `${name}-&NoBreak;` : found));
