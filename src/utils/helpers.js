export const todayISO = () => new Date().toISOString().slice(0, 10);
export const uid = (prefix = 'id') => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
export const slugify = (value = '') => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
export const safeNumber = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
export const money = (amount = 0, currency = 'GH₵') => `${currency}${Number(amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const isValidEmail = (email = '') => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());

// Ghana mobile numbers: local 0XXXXXXXXX (10 digits) or international
// +233XXXXXXXXX / 233XXXXXXXXX. Spaces, dashes and brackets are ignored.
export const isValidGhanaPhone = (phone = '') => /^(\+233|233|0)\d{9}$/.test(String(phone).replace(/[\s\-()]/g, ''));

// Normalises any accepted Ghana number to international digits (233XXXXXXXXX),
// which is the form wa.me links require.
export function toIntlDigits(raw = '') {
  let digits = String(raw).replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (digits.startsWith('0')) digits = `233${digits.slice(1)}`;
  else if (!digits.startsWith('233') && digits.length === 9) digits = `233${digits}`;
  return digits;
}

// Builds a WhatsApp click-to-chat link with an optional prefilled message.
export function whatsappLink(number, message = '') {
  const intl = toIntlDigits(number);
  return `https://wa.me/${intl}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}
// An email link for an address someone else typed. The address is encoded, so "a@b.co?bcc=x@y.z" cannot add
// hidden recipients to the reply.
export const mailLink = (email, subject = '', body = '') =>
  `mailto:${encodeURIComponent(String(email)).replace('%40', '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

// Buyers are only ever sent to Paystack's own payment page.
export function isPaystackUrl(url) {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' && /(^|\.)paystack\.(com|co)$/.test(hostname);
  } catch { return false; }
}

// What this browser saved may be damaged or edited. A list must be a list and settings must be settings,
// or the default is used: one bad entry must not stop the shop opening on that device.
export function soundOr(saved, initial) {
  if (Array.isArray(initial)) return Array.isArray(saved) ? saved.filter((x) => x !== null && x !== undefined) : initial;
  return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : initial;
}
export const statusClass = (status = '') => {
  const key = status.toLowerCase();
  if (['delivered', 'approved', 'active', 'paid', 'completed', 'resolved'].includes(key)) return 'status-ok';
  if (['processing', 'requested', 'reviewing', 'scheduled'].includes(key)) return 'status-wait';
  if (['shipped', 'refunded'].includes(key)) return 'status-move';
  if (['cancelled', 'declined', 'hidden', 'blocked', 'out-of-stock'].includes(key)) return 'status-stop';
  return 'status-info';
};
export function downloadFile(filename, content, type = 'application/json') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
export function toCSV(rows = []) {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  // Excel and Sheets run a cell that starts with = + - or @ as a formula, and buyers choose their own names
  // and notes. A leading ' makes it plain text. Numbers and phone numbers are left as they are.
  const plain = (text) => (/^[=+\-@\t\r]/.test(text) && !/^[+-]?[\d\s().,-]+$/.test(text) ? `'${text}` : text);
  const escape = (value) => `"${plain(String(value ?? '')).replaceAll('"', '""')}"`;
  return [headers.join(','), ...rows.map((row) => headers.map((header) => escape(row[header])).join(','))].join('\n');
}
export function normalizeProduct(product = {}) {
  return {
    ...product,
    price: safeNumber(product.price),
    wasPrice: safeNumber(product.wasPrice),
    stock: safeNumber(product.stock),
    rating: safeNumber(product.rating, 0),
    reviews: safeNumber(product.reviews),
    images: Array.isArray(product.images) ? product.images.filter(Boolean) : String(product.images || '').split(',').map((x) => x.trim()).filter(Boolean),
    available: Boolean(product.available)
  };
}

// what a shopper may see but not buy now; in a list these come after everything they can buy, in the same order
export const isSoldOut = (product) => !product.available || safeNumber(product.stock) <= 0;
export const soldOutLast = (list) => [...list.filter((p) => !isSoldOut(p)), ...list.filter(isSoldOut)];
