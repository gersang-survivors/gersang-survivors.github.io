// 私人雲端：原圖包存喺 Supabase 私人儲存桶，只有你個帳戶（第一個認領嘅帳戶）讀寫得
(function () {
  const URL_ = 'https://zxvmuyrbfzwrpttqwbgu.supabase.co';
  const KEY = 'sb_publishable_kqlWdDv-pC36Jl5Le_Jh9g_VHTSbZwU';
  const BUCKET = 'gsv2-private', OBJ = 'pack.gspk', SKEY = 'gsv2-cloud-session';
  let session = null;
  try { session = JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { session = null; }

  function keep(s) { session = s; try { s ? localStorage.setItem(SKEY, JSON.stringify(s)) : localStorage.removeItem(SKEY); } catch (e) { /* ignore */ } }
  async function auth(path, body) {
    const r = await fetch(URL_ + '/auth/v1/' + path, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(msg(j));
    return j;
  }
  function msg(j) {
    const m = j.msg || j.error_description || j.message || j.error || '登入失敗';
    if (/Invalid login/i.test(m)) return '電郵或密碼唔啱';
    if (/not confirmed/i.test(m)) return '未確認電郵：請先撳確認信入面嘅連結，再返嚟登入';
    if (/already registered/i.test(m)) return '呢個電郵已經註冊咗，請直接登入';
    if (/Password should be/i.test(m)) return '密碼最少 6 個字';
    return m;
  }
  function save(j) { keep({ access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000 - 60000, email: j.user?.email }); }
  async function token() {
    if (!session) throw new Error('未登入');
    if (Date.now() > session.exp) {
      try { save(await auth('token?grant_type=refresh_token', { refresh_token: session.refresh })); }
      catch (e) { keep(null); throw new Error('登入已過期，請再登入'); }
    }
    return session.access;
  }
  async function signIn(email, password) { save(await auth('token?grant_type=password', { email, password })); return claim(); }
  async function signUp(email, password) {
    const j = await auth('signup', { email, password });
    if (j.access_token) { save(j); return claim(); }
    return 'confirm'; // 要撳確認信
  }
  function signOut() { keep(null); }
  async function claim() {
    const r = await fetch(URL_ + '/rest/v1/rpc/gsv2_claim', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json' }, body: '{}' });
    const ok = await r.json().catch(() => false);
    if (ok !== true) { keep(null); throw new Error('呢個私人雲端已經屬於另一個帳戶'); }
    return 'ok';
  }
  async function hasPack() {
    const r = await fetch(URL_ + '/storage/v1/object/info/authenticated/' + BUCKET + '/' + OBJ, { headers: { apikey: KEY, Authorization: 'Bearer ' + await token() } });
    if (r.status === 404 || r.status === 400) return null;
    if (!r.ok) return null;
    return r.json().catch(() => ({}));
  }
  // 下載（有進度）
  async function download(onProgress) {
    const r = await fetch(URL_ + '/storage/v1/object/authenticated/' + BUCKET + '/' + OBJ, { headers: { apikey: KEY, Authorization: 'Bearer ' + await token() } });
    if (!r.ok) throw new Error(r.status === 404 || r.status === 400 ? '雲端未有原圖包' : '下載失敗（' + r.status + '）');
    const total = Number(r.headers.get('content-length')) || 0;
    if (!r.body || !total) return new Blob([await r.arrayBuffer()]);
    const rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress && onProgress(got, total); }
    return new Blob(parts);
  }
  // 上傳（有進度，用 XHR）
  async function upload(blob, onProgress) {
    const tk = await token();
    return new Promise((res, rej) => {
      const x = new XMLHttpRequest();
      x.open('POST', URL_ + '/storage/v1/object/' + BUCKET + '/' + OBJ);
      x.setRequestHeader('apikey', KEY); x.setRequestHeader('Authorization', 'Bearer ' + tk);
      x.setRequestHeader('x-upsert', 'true'); x.setRequestHeader('Content-Type', 'application/octet-stream');
      x.upload.onprogress = e => onProgress && onProgress(e.loaded, e.total);
      x.onload = () => x.status < 300 ? res() : rej(new Error('上傳失敗（' + x.status + '）' + (x.responseText || '').slice(0, 120)));
      x.onerror = () => rej(new Error('上傳失敗：網絡錯誤'));
      x.send(blob);
    });
  }
  window.Cloud = { signIn, signUp, signOut, hasPack, download, upload, get email() { return session?.email || null; }, get signedIn() { return !!session; } };
})();
