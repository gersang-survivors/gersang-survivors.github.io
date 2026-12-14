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
  const portraitKey = 'hero-portrait-c0.webp', portraitAddon = 'hero-portrait-c0-private-v1.webp'
  let packIndex = {}, originals = null
  const originalsName = "originals-addon-v1.json"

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
      const read = () => (originals?.portraits[key] ? Promise.resolve(originals.portraits[key]) : /^originals\/[a-f0-9]{64}\.png$/.test(key) ? Promise.resolve(key) : packIndex[key] ? Promise.resolve(packIndex[key]) : objectName(key)).then(fetchObject)
      urls.set(key, (key === portraitKey ? readPortraitAddon().catch(read) : read()).then(blob => URL.createObjectURL(blob)))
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

  async function readPortraitAddon() {
    const response=await fetch(SUPABASE+'/storage/v1/object/authenticated/'+BUCKET+'/'+PREFIX+portraitAddon+'?read='+Date.now(),
      {cache:'no-store', headers:{apikey:KEY, Authorization:'Bearer '+await token()}})
    if (!response.ok) throw new Error('未讀到大頭像（'+response.status+'）。')
    const blob=await response.blob()
    if (!blob.size) throw new Error('大頭像檔案係空嘅。')
    return blob
  }

  async function readArtRecord(name, allowMissing = false) {
    const response = await fetch(SUPABASE + '/storage/v1/object/authenticated/' + BUCKET + '/' + PREFIX + name + (name === originalsName ? '?fresh=' + Date.now() : ''),
      {cache:'no-store', headers:{apikey:KEY, Authorization:'Bearer ' + await token()}})
    if (response.ok) return response.json()
    if (allowMissing && (response.status === 404 || response.status === 400)) {
      const error = await response.json().catch(()=>null)
      if (response.status === 404 || /not found|no such key/i.test(error?.message ?? error?.error ?? '')) return null
    }
    throw new Error('讀唔到現有素材資料（' + response.status + '），未覆寫。')
  }

  const artworkHash = /^[a-f0-9]{64}\.png$/
  const safeAtlasKey = /^(?:localHero-(?:hunter|divineArcher)-(?:idle|move|attack)|local(?:Awakened)?KingPortraits|localOriginalMenuFaces|localHookPirateFace|jigukRingOriginal|damunRingOriginal|gwangmokRingOriginal|seaKingArmorOriginal|seaKingHelmOriginal|evilSpiritBootsOriginal|evilSpiritBeltOriginal|jungjangRingOriginal|ridge(?:Ghost|Map|Drops)Original|creekMapOriginal|creekDropsOriginal|creekSnakeBodyOriginal|creekSnakeFaceOriginal|creekSnakeDropsOriginal|daidunBodyD52Original|daidunBodyD65Original|daidunHideoutOriginal|daidunHideoutFacesOriginal|daidunHideoutDropsOriginal|localKundariFamilyFaces|localIceGolemFace|kingBodyE43|iceGolemOriginalBasic|localWindBeeFace|kingBodyH44|localAwakenedDollFace|dollWindBreath[1-4]|localDollFace|kingBodyD55|dollDeathbreath(?:Fire|Poison|Ice)|localNahanFace|kingBodyE44|nahanOriginalFirewall|localHaetaeFace|kingBodyE42|haetaeOriginalSplash|localAwakenedKundariFace|kundariAwakened(?:Flash|Spark)|kundari(?:SpearRain|Shred)|kingBodyH47|localAwakenedBeastPortraits|chaosAwakenedThorn[0-2]|kingBody(?:(?:T|V)\d{1,3}|FrostTiger)(?:-(?:idle|move|attack|cast|down))?|divineTrap(?:Fire|Net)|jigukOriginalBurn|jigukAwakenedFire|gwangmokAwakenedWind(?:Bottom|07|09|12)|damunIce(?:Bottom|Up)(?:1|5|7|11|12)|damunShock(?:Bottom|Top)|jungjangAwakened(?:StrikeTop|StrikeBottom|Shock|Bullet)|sultanaOriginal(?:Idle|Attack|Floor)|soulGlovesOriginal|underworldSecondMapOriginal|underworldSecondFacesOriginal|underworldBodyM131Original|underworldBodyM132Original|localYamantakaFace|yamantakaTornado|underworldSecondDropsOriginal|localAwakenedYamantakaFace|yamantakaAwake(?:Wind|Explode)|daeguanVillageMapOriginal|daeguanVillageFaceOriginal|daeguanVillageBodyM47Original|localGapmaFace|kingBodyE41|gapmaGodSpear|daeguanVillageDropsOriginal|localTribalElderFace|kingBodyE39|tribalElderCactus|ghostCastleThirdMapOriginal|ghostCastleThirdFaceOriginal|ghostCastleThirdBodyM81Original|localTauFace|kingBodyE40|tauNativeShock|ghostCastleThirdDropsOriginal|localFireDragonFace|fireDragonNativeRecall|guilinInnerMapOriginal|guilinInnerFacesOriginal|guilinInnerBodyD176Original|guilinInnerBodyD178Original|localDochulFace|kingBodyD56|dochulBasicOriginal|dochulGhostSpear|oldCatDollOriginal|guilinInnerDropsOriginal|evilSpiritMaskOriginal|localAwakenedDochulFace|kingBodyG193|dochulAvatarVortex|ryungsanThirdMapOriginal|ryungsanThirdFacesOriginal|ryungsanThirdBodyD18Original|ryungsanThirdBodyD19Original|localFireLizardFace|kingBodyH45|ryungsanThirdDropsOriginal|localHangsammFace|kingBodyI12|t89(?:FireRing|Bead[1-3]|BeadMerge|BeadBlast)|ghostHideoutMapOriginal|ghostHideoutFacesOriginal|ghostHideoutBodyD61Original|ghostHideoutBodyG194Original|localWaterHunterFace|kingBodyH46|waterHunterIce(?:Arrow|Tail)|ghostHideoutDropsOriginal|sumiMountainMapOriginal|sumiMountainFacesOriginal|sumiMountainBodyG42Original|sumiMountainBodyG77Original|kingBodyE36|localDokjoFace|dokjoOriginalPoison|sumiMountainDropsOriginal|kingBodyE38|localSnowSpiritFace|snowSpiritOriginalIce|nightmareFirstMapOriginal|nightmareFirstFacesOriginal|nightmareFirstBodyJ138Original|nightmareFirstBodyJ139Original|kingBodyE37|localTwinBladeFace|nightmareFirstDropsOriginal|kingBodyD57|localGunggiFace|gunggiBasicOriginal|gunggiNativeFeathers|evilSpiritArmorOriginal|localIceGunggiFace|iceGunggiBasicOriginal|iceGunggiRain[1-6]|nightmareSecondMapOriginal|nightmareSecondFacesOriginal|nightmareSecondBodyJ129Original|nightmareSecondBodyJ134Original|localBaseYachaFace|baseYachaShield|baseYachaBlizzard|nightmareSecondDropsOriginal|nightmareRoomMapOriginal|nightmareRoomFacesOriginal|nightmareRoomBodyI09Original|nightmareRoomBodyI10Original|nightmareRoomDropsOriginal|nightmareRootFirstMapOriginal|nightmareRootFirstFacesOriginal|nightmareRootFirstBodyI45Original|nightmareRootFirstBodyI38Original|lasyaMembraneOriginal|nightmareRootFirstDropsOriginal|bontenTeleportOriginal|nightmareRootSecondMapOriginal|nightmareRootSecondFacesOriginal|nightmareRootSecondBodyI35Original|nightmareRootSecondBodyI36Original|nightmareRootSecondDropsOriginal|ryungsanSecondMapOriginal|ryungsanSecondFacesOriginal|ryungsanSecondBodyD14Original|ryungsanSecondBodyD15Original|ryungsanSecondDropsOriginal|ryungsanFirstMapOriginal|ryungsanFirstFacesOriginal|ryungsanFirstBodyD09Original|ryungsanFirstBodyD10Original|ryungsanFirstDropsOriginal|nightmareAltarMapOriginal|nightmareAltarFacesOriginal|nightmareAltarBodyI99Original|nightmareAltarBodyI100Original|nightmareAltarDropsOriginal|nativeSupportWeaponIconsOriginal|abyssGuilinMapOriginal|abyssGuilinFacesOriginal|abyssGuilinBodyP99Original|abyssGuilinDropsOriginal|abyssNightmareMapOriginal|abyssNightmareFacesOriginal|abyssIceBodyP98Original|abyssIceMapOriginal|abyssIceFacesOriginal|abyssIceDropsOriginal|abyssNightmareBodyP101Original|abyssNightmareBodyP102Original|abyssNightmareBodyP103Original|abyssNightmareBodyP104Original|abyssNightmareDropsOriginal|abyssOrochiBodyP97Original|abyssOrochiMapOriginal|abyssOrochiFacesOriginal|abyssOrochiDropsOriginal|abyssSavageforestBodyP100Original|abyssSavageforestMapOriginal|abyssSavageforestFacesOriginal|abyssSavageforestDropsOriginal)$/
  const hojunRewardAtlasKey = 'hojunRewardIconsOriginal'
  const hojunRewardPage = '2d2cb036f3fe1236ea8b14addce78ae8f03319fb732a8e30d479aa72461e0d9c.png'
  const hojunRewardFrames = {"4765":[0,0,0,54,44,0,0],"4768":[0,54,0,50,41,0,0],"4769":[0,104,0,52,43,0,0]}
  function exactHojunRewardAtlas(atlas) {
    return !!atlas && Array.isArray(atlas.pages) && atlas.pages.length === 1 && atlas.pages[0] === hojunRewardPage &&
      Array.isArray(atlas.anchor) && atlas.anchor.length === 2 && atlas.anchor.every(n => n === 0) &&
      Object.keys(atlas).every(k => ['pages','frames','anchor','resident'].includes(k)) &&
      (atlas.resident === false || atlas.resident === undefined) &&
      atlas.frames && Object.keys(atlas.frames).length === 3 &&
      Object.entries(hojunRewardFrames).every(([id,expected]) => Array.isArray(atlas.frames[id]) &&
        atlas.frames[id].length === expected.length && expected.every((n,i)=>atlas.frames[id][i] === n))
  }
  const traineeAwardAtlasKey = 'traineeAwardIconsOriginal'
  const traineeAwardPage = '582a98eac8b7604833e6fcad010ac96ae82925a1e25b5ddfd1e3c2fcaf9dcfc2.png'
  const traineeAwardFrames = {"8774":[0,35,0,52,44,0,0],"8775":[0,0,0,35,49,0,0]}
  function exactTraineeAwardAtlas(atlas){
    return !!atlas && Array.isArray(atlas.pages) && atlas.pages.length===1 && atlas.pages[0]===traineeAwardPage &&
      Array.isArray(atlas.anchor) && atlas.anchor.length===2 && atlas.anchor.every(n=>n===0) &&
      (atlas.resident===false||atlas.resident===undefined) && Object.keys(atlas).every(k=>['pages','frames','anchor','resident'].includes(k)) &&
      atlas.frames && Object.keys(atlas.frames).length===2 && Object.entries(traineeAwardFrames).every(([id,expected])=>
        Array.isArray(atlas.frames[id]) && atlas.frames[id].length===expected.length && expected.every((n,i)=>atlas.frames[id][i]===n))
  }
  // Incoming ORPA limits do not grow with the accumulated private registry.
  const incomingAtlasLimit = 160
  const storedAtlasLimit = 384
  const storedPageRefLimit = 3072
  const storedFrameLimit = 120000
  function validateOriginals(record, atlasLimit = storedAtlasLimit) {
    if (record?.format !== 'openroad-originals-1') return null
    const result = {portraits:Object.create(null), atlases:Object.create(null)}
    const entries = Object.entries(record.atlases ?? {})
    if (!entries.length || entries.length > atlasLimit) return null
    let pageRefs = 0, frameCount = 0
    for (const [key, atlas] of entries) {
      if (key === hojunRewardAtlasKey && !exactHojunRewardAtlas(atlas)) return null
      if (key === traineeAwardAtlasKey && !exactTraineeAwardAtlas(atlas)) return null
      if ((!safeAtlasKey.test(key) && key !== 'gyeonggiMarketMap0Original' && key !== hojunRewardAtlasKey && key !== traineeAwardAtlasKey) || !atlas || !Array.isArray(atlas.pages) || !atlas.pages.length ||
          atlas.pages.length > 12 || !atlas.pages.every(p => typeof p === 'string' && artworkHash.test(p)) ||
          !atlas.frames || Object.keys(atlas.frames).length > 500 ||
          !Object.values(atlas.frames).every(f => Array.isArray(f) && f.length >= 5 && f.every(Number.isFinite) && Number.isInteger(f[0]) && f[0]>=0 && f[0]<atlas.pages.length) ||
          !Array.isArray(atlas.anchor) || atlas.anchor.length !== 2 || !atlas.anchor.every(Number.isFinite)) return null
      const {frames, anchor, resident, heroScale, kingScale, actions, kingPoses, heroFrames, heroPlayback, heroCycle} = atlas
      pageRefs += atlas.pages.length
      frameCount += Object.keys(frames).length
      if (pageRefs > storedPageRefLimit || frameCount > storedFrameLimit) return null
      result.atlases[key] = {frames, anchor, resident:Boolean(resident), heroScale, kingScale, actions, kingPoses, heroFrames, heroPlayback, heroCycle,
        pages:atlas.pages.map(p=>'originals/'+p)}
    }
    for (const [key, hash] of Object.entries(record.portraits ?? {})) {
      if (!['hero-portrait-hunter.png','hero-portrait-divine.png'].includes(key) || !artworkHash.test(hash)) return null
      result.portraits[key]='originals/'+hash
    }
    return result
  }

  async function uploadOriginals(file, progress) {
    const head = new Uint8Array(await file.slice(0,10).arrayBuffer())
    if (head.length !== 10 || new TextDecoder().decode(head.slice(0,6)) !== 'ORPA1\n') throw Error('揀返新增原圖包（.orpa）。')
    const n = new DataView(head.buffer).getUint32(6,true), base=10+n
    if (n<2 || n>1000000 || base>=file.size || file.size>100000000) throw Error('素材包索引無效。')
    const {manifest,files}=JSON.parse(await file.slice(10,base).text())
    const valid=validateOriginals(manifest, incomingAtlasLimit)
    if (!valid || !files) throw Error('素材包格式無效。')
    const requested=new Set([...Object.values(valid.portraits),...Object.values(valid.atlases).flatMap(a=>a.pages)])
    if (requested.size!==Object.keys(files).length) throw Error('素材檔案同清單唔相符。')
    const old=await readArtRecord(originalsName,true)
    if (old && !validateOriginals(old)) throw Error('現有素材清單唔可讀，未覆寫。')
    const next={format:manifest.format,atlases:{...(old?.atlases??{}),...manifest.atlases},
      portraits:{...(old?.portraits??{}),...manifest.portraits}}
    if (!validateOriginals(next)) throw Error('合併清單無效，未覆寫。')
    if ((await readArtRecord('manifest.json',true))?.version!==requiredPackVersion) throw Error('私人底包版本唔啱，未改動。')
    await claim()
    let done=0
    const digest=async blob=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('')
    const service='/storage/v1/object/'
    const suffix=BUCKET+'/'+PREFIX
    const headers=async()=>({apikey:KEY,Authorization:'Bearer '+await token()})
    const checked=async name=>fetch(SUPABASE+service+'authenticated/'+suffix+name+'?read='+Date.now(),{cache:'no-store',headers:await headers()})
    const forbiddenPublic=async name=>{
      const r=await fetch(SUPABASE+service+'public/'+suffix+name+'?verify='+Date.now(),{cache:'no-store',headers:{apikey:KEY}})
      if (r.ok || ![400,401,403,404].includes(r.status)) throw Error('未能核實只限私人讀取。')
    }
    const parts=[]
    for (const name of requested) {
      const fileName=name.slice('originals/'.length)
      const pair=files[fileName]
      if (!Array.isArray(pair)||pair.length!==2||!pair.every(Number.isSafeInteger)) throw Error('素材位置無效。')
      const [o,size]=pair
      if (o<0||size<1||base+o+size>file.size) throw Error('素材檔案未齊。')
      const blob=file.slice(base+o,base+o+size,'image/png')
      const hash=fileName.slice(0,-4)
      if (await digest(blob)!==hash) throw Error('素材校驗失敗，未上傳。')
      parts.push({name,hash,blob})
    }
    await forbiddenPublic('manifest.json')
    for (const {name,hash,blob} of parts) {
      let response=await checked(name)
      if (!response.ok) {
        if (![400,404].includes(response.status)) throw Error('讀唔到現有素材，未覆寫。')
        const posted=await fetch(SUPABASE+service+suffix+name,{method:'POST',
          headers:{...await headers(),'Content-Type':'image/png','x-upsert':'false'},body:blob})
        if (!posted.ok && posted.status!==409) throw Error('未能上傳原圖（'+posted.status+'）。')
        response=await checked(name)
      }
      if (!response.ok || await digest(await response.blob())!==hash) throw Error('雲端原圖校驗失敗。')
      await forbiddenPublic(name)
      progress(++done,requested.size+1)
    }
    const fresh=await readArtRecord(originalsName,true)
    if (JSON.stringify(fresh)!==JSON.stringify(old)) throw Error('另一個更新已改咗素材清單，未覆寫。')
    const serialized=JSON.stringify(next)
    const posted=await fetch(SUPABASE+service+suffix+originalsName,{method:'POST',
      headers:{...await headers(),'Content-Type':'application/json','x-upsert':'true','cache-control':'no-cache'},body:serialized})
    if (!posted.ok) throw Error('未能更新私人原圖清單（'+posted.status+'）。')
    const proof=await checked(originalsName)
    if (!proof.ok || await proof.text()!==serialized) throw Error('私人清單讀回未核對。')
    await forbiddenPublic(originalsName)
    progress(++done,requested.size+1)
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
      const addon = new URLSearchParams(location.search).get('upload') === 'originals'
      if (addon) {
        gate.querySelector('p').textContent = '只新增原圖到私人素材庫，唔會改現有底包或存檔。'
        gate.querySelector('input').accept = '.orpa'
        gate.querySelector('[data-act="retry"]').hidden = true
      }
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
            const found = await readPortraitAddon().catch(()=>null)
            note_.textContent = found ?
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
          const upload = addon ? uploadOriginals : portrait ? uploadPortrait : uploadPack
          await upload(file, (done, total) => {
            bar.value = total ? done / total : 1
            note_.textContent = '上傳緊 ' + done + ' / ' + total + ' 個檔…'
          })
          if (addon || portrait) {
            note_.textContent=addon ? '私人原圖已上傳並核對；原有素材同存檔冇改動。' : '曹鐵西大頭像已上傳並核對成功。其他素材同存檔冇改動。'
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
    const portrait=file.slice(base+part.o,base+part.o+part.n)
    progress(0,3)
    const response=await fetch(SUPABASE+'/storage/v1/object/'+BUCKET+'/'+PREFIX+portraitAddon,{method:'POST',
      headers:{apikey:KEY, Authorization:'Bearer '+await token(),'x-upsert':'true','Content-Type':'image/webp','cache-control':'no-cache'},
      body:portrait})
    if (!response.ok) throw new Error('未能更新私人素材（'+response.status+'）。')
    progress(2,3)
    const actual=await readPortraitAddon()
    const sameBytes=await Promise.all([portrait.arrayBuffer(),actual.arrayBuffer()]).then(([original,saved])=>{
      const bytes=new Uint8Array(saved)
      return original.byteLength===saved.byteLength && new Uint8Array(original).every((byte,i)=>byte===bytes[i])
    })
    if (!sameBytes) throw new Error('大頭像未核對成功，雲端讀返嘅內容唔相同。')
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
        originals = await readArtRecord(originalsName,true).then(validateOriginals).catch(()=>null)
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


  // Explicit owner-only QA: read the specific uploaded map without opening gameplay.
  async function checkMarket0Original() {
    const screen=document.createElement('main'),title=document.createElement('h1'),status=document.createElement('p')
    screen.style.cssText='box-sizing:border-box;width:100%;min-height:100dvh;height:100dvh;margin:auto;padding:12px;overflow:auto;display:grid;grid-template-rows:auto auto minmax(0,1fr);gap:8px;background:#15221c;color:#f2edd8;text-align:center'
    title.textContent='Map0 京畿原圖 · 私人檢查'
    title.style.fontSize='clamp(18px,4vw,25px)';status.setAttribute('role','status')
    screen.append(title,status);document.body.replaceChildren(screen)
    if (!enabled) {status.textContent='請從私人雲端原圖版本開啟本檢查。';return}
    if (typeof session?.access!=='string'||!session.access||!Number.isFinite(session.exp)||session.exp<=Date.now()) {
      status.textContent='請先在私人原圖版本登入，再重新開啟本頁。';return
    }
    const stamp=session.access, expected='7f8753d56f1178405dc64ce61cbbe80ffbdddd3a89b0158e0f10329fd60713cc',expectedWidth=180,expectedHeight=132
    let objectUrl
    try {
      status.textContent='正在核對私人原圖清單與圖檔。'
      const read=async name=>{
        if (session?.access!==stamp||session.exp<=Date.now()) throw Error()
        const response=await fetch(SUPABASE+'/storage/v1/object/authenticated/'+BUCKET+'/'+PREFIX+name+'?check='+Date.now(),
          {method:'GET',cache:'no-store',credentials:'omit',redirect:'error',headers:{apikey:KEY,Authorization:'Bearer '+stamp}})
        if (!response.ok) throw Error()
        return response
      }
      const registry=validateOriginals(await (await read(originalsName)).json())
      const atlas=registry?.atlases.gyeonggiMarketMap0Original
      if (atlas?.pages.length!==1||atlas.pages[0]!=='originals/'+expected+'.png') throw Error()
      const blob=await (await read(atlas.pages[0])).blob()
      if (!blob.size||blob.size>32_000_000) throw Error()
      const bytes=await blob.arrayBuffer()
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
      if (digest!==expected) throw Error()
      const image=document.createElement('img');image.alt='Map0 京畿原圖'
      image.style.cssText='display:block;width:100%;height:100%;min-height:0;object-fit:contain;margin:auto'
      objectUrl=URL.createObjectURL(new Blob([bytes],{type:'image/png'}))
      image.src=objectUrl;await image.decode()
      if (image.naturalWidth!==expectedWidth||image.naturalHeight!==expectedHeight) throw Error()
      screen.append(image);status.textContent='私人原圖核對完成 · '+expectedWidth+' × '+expectedHeight
      window.addEventListener('pagehide',()=>URL.revokeObjectURL(objectUrl),{once:true})
    } catch {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      status.textContent='無法核對指定原圖。未讀寫遊戲存檔。'
    }
  }

  if (new URLSearchParams(location.search).get('checkOriginal')==='market0') {void checkMarket0Original();return}

  window.CloudArt = {enabled, ready, url, hide, pullSave, pushSave, signOut: () => { keep(null); location.reload() },
    get originals() {return originals?.atlases ?? null},
    get email() { return session?.email ?? null }}
})()
