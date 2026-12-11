// 私人雲端原圖：手機版網站本身唔附任何原圖。原圖、音效同配樂放喺你自己嘅 Supabase 私人儲存桶，
// 只有擁有者帳戶讀寫得；手機登入後按需要下載，存喺瀏覽器快取，之後離線都用得。
;(() => {
  const enabled = document.documentElement.dataset.artSource === 'cloud'
  const SUPABASE = 'https://zxvmuyrbfzwrpttqwbgu.supabase.co'
  const KEY = 'sb_publishable_kqlWdDv-pC36Jl5Le_Jh9g_VHTSbZwU'
  const BUCKET = 'gsv2-private', PREFIX = 'openroad/', SESSION = 'gsv2-cloud-session', CACHE = 'openroad-art-v3'
  const requiredPackVersion = 4  // v4：檔名跟內容雜湊，之後更新只會上傳有改過嘅檔
  let session = null
  try { session = JSON.parse(localStorage.getItem(SESSION) || 'null') } catch {}
  const urls = new Map()
  let packIndex = {}

  const keep = value => {
    session = value
    try { value ? localStorage.setItem(SESSION, JSON.stringify(value)) : localStorage.removeItem(SESSION) } catch {}
  }
  const message = body => {
    const text = body.msg || body.error_description || body.message || body.error || '登入失敗'
    if (/Invalid login/i.test(text)) return '電郵或密碼唔啱'
    if (/not confirmed/i.test(text)) return '未確認電郵：請先撳確認信入面嘅連結'
    if (/already registered/i.test(text)) return '呢個電郵已經註冊咗，請直接登入'
    return text
  }
  async function auth(path, body) {
    const response = await fetch(SUPABASE + '/auth/v1/' + path, {method: 'POST',
      headers: {apikey: KEY, 'Content-Type': 'application/json'}, body: JSON.stringify(body)})
    const json = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(message(json))
    return json
  }
  const store = json => keep({access: json.access_token, refresh: json.refresh_token,
    exp: Date.now() + (json.expires_in || 3600) * 1000 - 60000, email: json.user?.email ?? session?.email})
  async function token() {
    if (!session) throw new Error('未登入')
    if (Date.now() > session.exp) {
      try { store(await auth('token?grant_type=refresh_token', {refresh_token: session.refresh})) }
      catch { keep(null); throw new Error('登入已過期，請再登入') }
    }
    return session.access
  }
  async function claim() {
    const response = await fetch(SUPABASE + '/rest/v1/rpc/gsv2_claim', {method: 'POST',
      headers: {apikey: KEY, Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json'}, body: '{}'})
    if (await response.json().catch(() => false) !== true) { keep(null); throw new Error('呢個私人雲端屬於另一個帳戶') }
  }
  async function objectName(key) {
    const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(key))
    const hex = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('').slice(0, 24)
    const dot = key.lastIndexOf('.')
    return hex + (dot > key.lastIndexOf('/') ? key.slice(dot).toLowerCase() : '')
  }
  const normalise = path => { try { return decodeURIComponent(path) } catch { return path } }
  const cacheRequest = name => new Request('https://openroad.cache/' + name)

  async function fetchObject(name) {
    const cache = 'caches' in window ? await caches.open(CACHE).catch(() => null) : null
    const cached = cache && await cache.match(cacheRequest(name))
    if (cached) return cached.blob()
    const response = await fetch(SUPABASE + '/storage/v1/object/authenticated/' + BUCKET + '/' + PREFIX + name,
      {headers: {apikey: KEY, Authorization: 'Bearer ' + await token()}})
    if (!response.ok) throw new Error('雲端缺少原圖（' + response.status + '）')
    const blob = await response.blob()
    if (cache) cache.put(cacheRequest(name), new Response(blob)).catch(() => {})
    return blob
  }
  function url(path) {
    if (!enabled) return Promise.resolve(path)
    const key = normalise(path)
    if (!urls.has(key)) {
      urls.set(key, (packIndex[key] ? Promise.resolve(packIndex[key]) : objectName(key)).then(fetchObject).then(blob => URL.createObjectURL(blob)))
      urls.get(key).catch(() => urls.delete(key))
    }
    return urls.get(key)
  }

  // ---- 介面：登入、上傳原圖包 ----
  let overlay = null
  function show(html) {
    if (!overlay) {
      overlay = document.createElement('div')
      overlay.className = 'cloud-gate'
      document.body.append(overlay)
    }
    overlay.innerHTML = '<section class="cloud-card"><h2>巨商・萬里商途</h2>' + html + '</section>'
    overlay.hidden = false
    return overlay
  }
  const hide = () => { if (overlay) overlay.hidden = true }

  function explicitPortraitUpload() {
    return new URLSearchParams(location.search).get('upload') === 'portrait'
  }

  async function readArtRecord(name, allowMissing = false) {
    const response = await fetch(SUPABASE + '/storage/v1/object/authenticated/' + BUCKET + '/' + PREFIX + name,
      {cache:'no-store', headers:{apikey:KEY, Authorization:'Bearer ' + await token()}})
    if (response.ok) return response.json()
    if (allowMissing && (response.status === 404 || response.status === 400)) {
      const error = await response.json().catch(()=>null)
      if (response.status === 404 || /not found|no such key/i.test(error?.message ?? error?.error ?? '')) return null
    }
    throw new Error('讀唔到現有素材資料（' + response.status + '），未覆寫。')
  }

  async function cloudReady() {
    const response = await fetch(SUPABASE + '/storage/v1/object/authenticated/' + BUCKET + '/' + PREFIX + 'manifest.json',
      {cache: 'no-store', headers: {apikey: KEY, Authorization: 'Bearer ' + await token()}})
    if (!response.ok) return false
    const manifest = await response.json().catch(() => null)
    if ((manifest?.version ?? 0) < requiredPackVersion) return false
    const index = await fetch(SUPABASE + '/storage/v1/object/authenticated/' + BUCKET + '/' + PREFIX + 'index.json',
      {cache: 'no-store', headers: {apikey: KEY, Authorization: 'Bearer ' + await token()}})
    if (!index.ok) return false
    packIndex = await index.json()
    return true
  }
  async function existingObjects() {
    const names = new Set()
    for (let offset = 0; ; offset += 1000) {
      const response = await fetch(SUPABASE + '/storage/v1/object/list/' + BUCKET, {method: 'POST',
        headers: {apikey: KEY, Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json'},
        body: JSON.stringify({prefix: PREFIX.slice(0, -1), limit: 1000, offset})})
      if (!response.ok) return names
      const rows = await response.json()
      rows.forEach(row => names.add(row.name))
      if (rows.length < 1000) return names
    }
  }

  function loginForm(note = '') {
    return new Promise(resolve => {
      const gate = show(`<p>原圖只放喺你自己嘅私人雲端。請用你嘅帳戶登入（同巨商 Survivors v2 用同一個）。</p>
        <form class="cloud-form"><input name="email" type="email" placeholder="電郵" autocomplete="username" required>
        <input name="password" type="password" placeholder="密碼" autocomplete="current-password" required minlength="6">
        <div class="cloud-row"><button type="submit">登入</button><button type="button" data-act="signup">註冊</button></div></form>
        <p class="cloud-note">${note}</p>`)
      const form = gate.querySelector('form'), note_ = gate.querySelector('.cloud-note')
      const submit = async signup => {
        if (!form.reportValidity()) return
        note_.textContent = '處理緊…'
        try {
          const body = {email: form.email.value.trim(), password: form.password.value}
          const json = signup ? await auth('signup', body) : await auth('token?grant_type=password', body)
          if (!json.access_token) { note_.textContent = '已寄出確認信，撳完連結再返嚟登入。'; return }
          store(json)
          await claim()
          resolve()
        } catch (error) { note_.textContent = error.message }
      }
      form.addEventListener('submit', event => { event.preventDefault(); submit(false) })
      gate.querySelector('[data-act="signup"]').addEventListener('click', () => submit(true))
    })
  }

  function uploadForm(note = '') {
    return new Promise(resolve => {
      const gate = show(`<p>請喺<strong>電腦</strong>揀遊戲資料夾入面最新嘅 <code>openroad-art.orpk</code> 上傳（只會上傳新增或改咗嘅檔）；完成後手機可以重新入遊戲。</p>
        <label class="cloud-file">揀原圖包（.orpk）<input type="file" accept=".orpk"></label>
        <progress max="1" value="0" hidden></progress><p class="cloud-note">${note}</p>
        <div class="cloud-row"><button type="button" data-act="retry">再檢查雲端</button><button type="button" data-act="logout">登出</button></div>`)
      const note_ = gate.querySelector('.cloud-note'), bar = gate.querySelector('progress')
      const portrait = explicitPortraitUpload()
      if (portrait) {
        const help=gate.querySelector('p')
        help.textContent='只更新曹鐵西大頭像：揀已準備嘅私人原圖包。唔會替換其他素材或讀寫遊戲存檔。'
        gate.querySelector('[data-act="retry"]').textContent='檢查大頭像素材'
      }
      gate.querySelector('[data-act="logout"]').addEventListener('click', () => { keep(null); location.reload() })
      gate.querySelector('[data-act="retry"]').addEventListener('click', async () => {
        note_.textContent = '檢查緊…'
        if (portrait) {
          try {
            const manifest = await readArtRecord('manifest.json',true)
            const saved = manifest ? await readArtRecord('index.json') : null
            note_.textContent = saved?.['hero-portrait-c0.webp'] ?
              '雲端已經有大頭像素材。' : manifest ? '雲端原圖包版本 ' + manifest.version + '，暫未有大頭像。' : '雲端未有原圖包。'
          } catch(error) { note_.textContent=error.message }
        } else if (await cloudReady().catch(() => false)) resolve(); else note_.textContent = '雲端仲未有最新原圖包。'
      })
      gate.querySelector('input[type=file]').addEventListener('change', async event => {
        const file = event.target.files[0]
        if (!file || bar.dataset.busy) return
        bar.dataset.busy = '1'
        try {
          bar.hidden = false
          const upload = portrait ? uploadPortrait : uploadPack
          await upload(file, (done, total) => {
            bar.value = total ? done / total : 1
            note_.textContent = '上傳緊 ' + done + ' / ' + total + ' 個檔…'
          })
          if (portrait) {
            note_.textContent='曹鐵西大頭像已上傳並核對成功。其他素材同存檔冇改動。'
            bar.value=1
            const a=document.createElement('a')
            a.href='./'
            a.textContent='返回遊戲'
            a.style.color='inherit'
            gate.querySelector('.cloud-row').prepend(a)
            return
          }
          note_.textContent = '上傳完成！'
          resolve()
        } catch (error) { note_.textContent = error.message }
        finally { delete bar.dataset.busy; event.target.value='' }
      })
    })
  }

  async function packHeader(file) {
    const head = new Uint8Array(await file.slice(0,10).arrayBuffer())
    if (head.length !== 10 || String.fromCharCode(...head.slice(0,6)) !== 'ORPK1\n') throw new Error('呢個唔係萬里商途原圖包（.orpk）')
    const length = new DataView(head.buffer).getUint32(6,true)
    if (length < 2 || length > 2000000 || 10 + length >= file.size) throw new Error('讀唔到原圖包索引。')
    const index = JSON.parse(new TextDecoder().decode(await file.slice(10,10+length).arrayBuffer()))
    if (index?.version !== requiredPackVersion || !index.files) throw new Error('揀返最新嘅原圖包。')
    return {index, base:10+length}
  }

  async function uploadPortrait(file, progress) {
    const key='hero-portrait-c0.webp'
    const {index,base}=await packHeader(file)
    const part=index.files[key]
    if (!part || typeof part.name!=='string' || !/^[0-9a-f]{24}\.webp$/i.test(part.name) ||
        !Number.isSafeInteger(part.o) || !Number.isSafeInteger(part.n) || part.o<0 || part.n<1 || base+part.o+part.n>file.size) {
      throw new Error('呢個素材包冇有效嘅曹鐵西大頭像。')
    }
    const manifest=await readArtRecord('manifest.json',true)
    if (!manifest) throw new Error('雲端未有底包。要先確認可安裝完整原圖包。')
    if (manifest.version!==index.version) throw new Error('雲端原圖包版本唔同，冇覆寫。')
    const remote=await readArtRecord('index.json')
    if (!remote || Array.isArray(remote) || typeof remote !== 'object' || Object.keys(remote).length < 1) throw new Error('雲端索引唔完整，冇覆寫。')
    const write = async (name, data, type) => {
      const response=await fetch(SUPABASE+'/storage/v1/object/'+BUCKET+'/'+PREFIX+name,{method:'POST',
        headers:{apikey:KEY, Authorization:'Bearer '+await token(),'x-upsert':'true','Content-Type':type},body:data})
      if (!response.ok) throw new Error('未能更新私人素材（'+response.status+'）。')
    }
    progress(0,3)
    const portrait=file.slice(base+part.o,base+part.o+part.n)
    await write(part.name,portrait,'image/webp')
    const fresh=await readArtRecord('index.json')
    const newest=await readArtRecord('manifest.json')
    if (newest?.version!==index.version || !fresh || typeof fresh!=='object' || Array.isArray(fresh) || !Object.keys(fresh).length) {
      throw new Error('雲端索引喺上傳期間有變更，冇覆寫。')
    }
    const merged = {...fresh,[key]:part.name}
    progress(1,3)
    await write('index.json',JSON.stringify(merged),'application/json')
    await write('manifest.json',JSON.stringify({...newest,count:Object.keys(merged).length,uploaded:new Date().toISOString()}),'application/json')
    progress(2,3)
    const verified=await readArtRecord('index.json')
    const visible = await fetch(SUPABASE+'/storage/v1/object/authenticated/'+BUCKET+'/'+PREFIX+part.name,
      {cache:'no-store', headers:{apikey:KEY, Authorization:'Bearer '+await token()}})
    const sameBytes = visible.ok && await Promise.all([portrait.arrayBuffer(), visible.arrayBuffer()]).then(([original,saved]) =>
      {const bytes=new Uint8Array(saved);return original.byteLength===saved.byteLength && new Uint8Array(original).every((byte,i)=>byte===bytes[i])})
    if (verified?.[key]!==part.name || !sameBytes) {
      throw new Error('已嘗試上傳，但未核對到大頭像。')
    }
    progress(3,3)
  }

  async function uploadPack(file, progress) {
    const head = new Uint8Array(await file.slice(0, 10).arrayBuffer())
    if (String.fromCharCode(...head.slice(0, 6)) !== 'ORPK1\n') throw new Error('呢個唔係萬里商途原圖包（.orpk）')
    const length = new DataView(head.buffer).getUint32(6, true)
    const index = JSON.parse(new TextDecoder().decode(await file.slice(10, 10 + length).arrayBuffer()))
    if (index.version !== requiredPackVersion) throw new Error('揀返最新嘅原圖包再上傳。')
    const base = 10 + length
    const existing = await existingObjects()
    const all = Object.entries(index.files)
    const entries = all.filter(([, entry]) => !existing.has(entry.name))
    let done = 0
    progress(0, entries.length)
    const send = async ([key, entry]) => {
      const name = entry.name
      const body = file.slice(base + entry.o, base + entry.o + entry.n)
      for (let attempt = 0; ; attempt++) {
        const response = await fetch(SUPABASE + '/storage/v1/object/' + BUCKET + '/' + PREFIX + name, {method: 'POST',
          headers: {apikey: KEY, Authorization: 'Bearer ' + await token(), 'x-upsert': 'true',
            'Content-Type': 'application/octet-stream'}, body})
        if (response.ok) break
        if (attempt >= 2) throw new Error('上傳失敗（' + response.status + '）：' + key)
      }
      progress(++done, entries.length)
    }
    const queue = [...entries]
    await Promise.all(Array.from({length: 4}, async () => { while (queue.length) await send(queue.shift()) }))
    const map = Object.fromEntries(all.map(([key, entry]) => [key, entry.name]))
    const saved = await fetch(SUPABASE + '/storage/v1/object/' + BUCKET + '/' + PREFIX + 'index.json', {method: 'POST',
      headers: {apikey: KEY, Authorization: 'Bearer ' + await token(), 'x-upsert': 'true', 'Content-Type': 'application/json'},
      body: JSON.stringify(map)})
    if (!saved.ok) throw new Error('上傳索引失敗（' + saved.status + '）')
    packIndex = map
    const manifest = new Blob([JSON.stringify({version: index.version, count: all.length, uploaded: new Date().toISOString()})])
    const response = await fetch(SUPABASE + '/storage/v1/object/' + BUCKET + '/' + PREFIX + 'manifest.json', {method: 'POST',
      headers: {apikey: KEY, Authorization: 'Bearer ' + await token(), 'x-upsert': 'true', 'Content-Type': 'application/json'},
      body: manifest})
    if (!response.ok) throw new Error('上傳清單失敗（' + response.status + '）')
  }

  async function ready() {
    if (!enabled) return
    let note = ''
    for (;;) {
      if (!session) await loginForm(note)
      try {
        await token()
        if (new URLSearchParams(location.search).has('upload') || !await cloudReady()) await uploadForm()
        show('<p>載入原圖中…</p>')
        return
      } catch (error) { note = error.message; keep(null) }
    }
  }

  // ---- 雲端存檔：跟住擁有者帳戶，換網址、換手機、邊個更新網站都唔會冇咗進度 ----
  async function pullSave() {
    const response = await fetch(SUPABASE + '/rest/v1/openroad_saves?select=data,saved_at', {
      headers: {apikey: KEY, Authorization: 'Bearer ' + await token()}})
    if (!response.ok) throw new Error('讀唔到雲端存檔（' + response.status + '）')
    const [row] = await response.json()
    return row ? {data: row.data, at: Number(row.saved_at) || 0} : null
  }
  async function pushSave(data, at) {
    const response = await fetch(SUPABASE + '/rest/v1/openroad_saves?on_conflict=uid', {method: 'POST',
      headers: {apikey: KEY, Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal'},
      body: JSON.stringify({data, saved_at: at}), keepalive: true})
    if (!response.ok) throw new Error('上傳雲端存檔失敗（' + response.status + '）')
  }

  window.CloudArt = {enabled, ready, url, hide, pullSave, pushSave, signOut: () => { keep(null); location.reload() },
    get email() { return session?.email ?? null }}
})()
