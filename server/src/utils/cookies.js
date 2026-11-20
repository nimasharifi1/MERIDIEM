export const SESSION_COOKIE = 'meridiem_sid';

const decode = (value) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value; // malformed %-escape: keep the raw text instead of crashing the request
  }
};

// "a=1; b=2" → { a: '1', b: '2' }
export function parseCookies(header = '') {
  const cookies = {};
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 1) continue;
    cookies[part.slice(0, index).trim()] = decode(part.slice(index + 1).trim());
  }
  return cookies;
}
