const MESSAGES: Record<string, string> = {
  'wrong passcode': 'הקוד שגוי',
  'too many attempts, try again later': 'יותר מדי ניסיונות. נסו שוב בעוד כמה דקות',
  'goal not reached yet': 'עוד לא הגיעו ליעד',
  'wrong current passcode': 'הקוד הנוכחי שגוי',
  'passcode must be at least 6 characters': 'הקוד צריך להכיל לפחות 6 תווים',
  'first-time setup is only allowed from the Mac itself (http://localhost)': 'את ההגדרה הראשונית עושים מהמק עצמו, בכתובת localhost',
}

export async function api<T = any>(method: string, url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  })
  let data: any = {}
  try { data = await r.json() } catch { /* empty body */ }
  if (r.status === 401 && !url.endsWith('/login') && !url.endsWith('/setup') && !url.endsWith('/status')) {
    window.dispatchEvent(new Event('nekudot:unauth'))
  }
  if (!r.ok) throw new Error(MESSAGES[data.error] || data.error || `שגיאה ${r.status}`)
  return data as T
}
