// Only a local view name is persisted; never an arbitrary redirect or credentials.
const intentKey = 'museum-google-intent';
const targets = new Set(['archive', 'form', 'exhibitions']);
const intentLifetime = 30 * 60 * 1000;
export function saveGoogleIntent(storage, target, now = Date.now()) {
  storage.setItem(intentKey, JSON.stringify({target: targets.has(target) ? target : 'archive', startedAt: now}));
}
export function clearGoogleIntent(storage) {
  storage.removeItem(intentKey);
}
export function takeGoogleIntent(storage, now = Date.now()) {
  try {
    const raw = storage.getItem(intentKey);
    storage.removeItem(intentKey);
    if (!raw) return null;
    const intent = JSON.parse(raw);
    if (!intent || !targets.has(intent.target) || !Number.isFinite(intent.startedAt) || now < intent.startedAt || now - intent.startedAt > intentLifetime) return null;
    return intent.target;
  } catch { return null; }
}
export function recoveryTokenFromHash(hash) {
  const params = new URLSearchParams(hash.slice(1));
  const token = params.get('token_hash');
  if (params.get('type') !== 'recovery' || !token || !/^[A-Za-z0-9_-]{16,256}$/.test(token)) return null;
  return token;
}

export function callbackErrorCode(search, hash) {
  const query = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.slice(1));
  return query.get('error_code') || fragment.get('error_code')
    || query.get('error') || fragment.get('error');
}

export function callbackMessage(code, google = false) {
  if (google && code === 'access_denied') return 'Вход отменён. Попробуйте снова или войдите по email.';
  return google
    ? 'Не удалось завершить вход через Google. Начните вход заново в этом браузере или используйте email.'
    : 'Ссылка из письма недействительна, истекла или уже использована. Запросите новую и откройте её в том же браузере.';
}
