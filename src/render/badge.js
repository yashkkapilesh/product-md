// README badge: "product.md | ready 91" style shields.io static badge, slate blue when ready.

/**
 * @param {string} s
 */
function shieldsEscape(s) {
  return encodeURIComponent(s.replace(/-/g, '--').replace(/_/g, '__'));
}

/**
 * @param {import('../report.js').Report} rep
 * @param {{link?: string}} [o]
 */
export function badge(rep, o = {}) {
  const s = rep.score;
  const label = 'product.md';
  const message = s.ready ? `ready ${s.score}/100` : `${s.score}/100`;
  const color = s.ready ? '3B5B7A' : rep.validation.errors ? 'B3261E' : '8A5A00';
  const url = `https://img.shields.io/badge/${shieldsEscape(label)}-${shieldsEscape(message)}-${color}`;
  const link = o.link ?? 'https://github.com/yashkkapilesh/product-md';
  return { label, message, color, url, markdown: `[![${label}: ${message}](${url})](${link})`, endpoint: { schemaVersion: 1, label, message, color } };
}
