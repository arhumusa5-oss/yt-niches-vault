(() => {
  if (document.getElementById('niches-vault-ext-host')) return;

  const API_BASE = 'https://yt-niches-vault.vercel.app';
  const host = document.createElement('div');
  host.id = 'niches-vault-ext-host';
  document.documentElement.appendChild(host);

  const shadow = host.attachShadow({ mode: 'open' });

  shadow.innerHTML = `
    <style>
      :host { all: initial; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
      .fab {
        position: fixed;
        bottom: 22px;
        right: 22px;
        z-index: 2147483640;
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 10px 18px;
        border-radius: 9999px;
        border: none;
        background: linear-gradient(135deg, #fff04d 0%, #ffe600 55%, #e0ca00 100%);
        color: #000000;
        font-size: 13px;
        font-weight: 800;
        cursor: pointer;
        box-shadow: 0 10px 28px rgba(255, 230, 0, 0.38), 0 4px 12px rgba(0, 0, 0, 0.6);
        transition: transform 0.16s ease, box-shadow 0.16s ease;
      }
      .fab:hover { transform: translateY(-2px); box-shadow: 0 14px 34px rgba(255, 230, 0, 0.5); }
      .fab:active { transform: scale(0.95); }

      .panel {
        position: fixed;
        bottom: 74px;
        right: 22px;
        width: 340px;
        z-index: 2147483641;
        background: rgba(14, 14, 14, 0.96);
        backdrop-filter: blur(20px);
        border: 1px solid rgba(255, 230, 0, 0.35);
        border-radius: 18px;
        padding: 16px;
        color: #f0f0f0;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.85);
        animation: popIn 0.18s cubic-bezier(0.16, 1, 0.3, 1) both;
      }
      @keyframes popIn {
        from { opacity: 0; transform: translateY(10px) scale(0.96); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      .hidden { display: none !important; }
      .head {
        display: flex; align-items: center; justify-content: space-between;
        padding-bottom: 10px; margin-bottom: 12px;
        border-bottom: 1px solid rgba(255,255,255,0.1);
      }
      .title { font-weight: 800; font-size: 14px; display: flex; align-items: center; gap: 6px; }
      .spark { color: #ffe600; }
      .close-btn {
        background: none; border: none; color: #888; font-size: 20px; cursor: pointer; line-height: 1;
      }
      .close-btn:hover { color: #fff; }
      .field { display: flex; flex-direction: column; gap: 5px; margin-bottom: 10px; }
      .label-row { display: flex; justify-content: space-between; align-items: center; }
      label { font-size: 10px; font-weight: 700; letter-spacing: 0.07em; color: #888; }
      .link-btn {
        background: none; border: none; color: #ffe600; font-size: 11px; font-weight: 700; cursor: pointer;
      }
      input, select {
        width: 100%; box-sizing: border-box;
        background: #1a1a1a; border: 1px solid rgba(255,255,255,0.12);
        border-radius: 9px; padding: 8px 10px; color: #f0f0f0;
        font-size: 12.5px; outline: none; font-family: inherit;
      }
      input:focus, select:focus { border-color: #ffe600; }
      .mon-group { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
      .mon-btn {
        padding: 8px; border-radius: 9px; background: #1a1a1a;
        border: 1px solid rgba(255,255,255,0.12); color: #a1a1aa;
        font-size: 12px; font-weight: 700; cursor: pointer; font-family: inherit;
      }
      .mon-btn.active[data-val="Monetized"] {
        background: rgba(16, 185, 129, 0.16); border-color: rgba(16, 185, 129, 0.55); color: #10b981;
      }
      .mon-btn.active[data-val="Not Monetized"] {
        background: rgba(244, 63, 94, 0.15); border-color: rgba(244, 63, 94, 0.45); color: #fda4af;
      }
      .save-btn {
        width: 100%; margin-top: 4px; padding: 10px; border-radius: 9999px; border: none;
        background: linear-gradient(135deg, #fff04d 0%, #ffe600 55%, #e0ca00 100%);
        color: #000; font-size: 12.5px; font-weight: 800; cursor: pointer; font-family: inherit;
      }
      .save-btn:disabled { opacity: 0.6; cursor: wait; }
      .dup-warn {
        padding: 5px 8px; border-radius: 7px; background: rgba(244,63,94,0.15);
        border: 1px solid rgba(244,63,94,0.4); color: #fda4af; font-size: 11px; font-weight: 600;
      }
      .msg {
        margin-top: 8px; padding: 7px 10px; border-radius: 8px; font-size: 11.5px; font-weight: 600; text-align: center;
      }
      .msg.ok { background: rgba(16,185,129,0.15); border: 1px solid rgba(16,185,129,0.4); color: #34d399; }
      .msg.err { background: rgba(244,63,94,0.15); border: 1px solid rgba(244,63,94,0.4); color: #fda4af; }
    </style>

    <button id="fab" class="fab" title="Save this channel to Niches Vault">
      <span>✦</span><span>Add to Vault</span>
    </button>

    <div id="panel" class="panel hidden">
      <div class="head">
        <div class="title"><span class="spark">✦</span><span>Niches Vault</span></div>
        <button id="closeBtn" class="close-btn">&times;</button>
      </div>
      <form id="form">
        <div class="field">
          <label>CHANNEL / VIDEO LINK</label>
          <input type="url" id="urlInput" required />
          <div id="dupWarn" class="dup-warn hidden"></div>
        </div>
        <div class="field">
          <div class="label-row">
            <label>CATEGORY</label>
            <button type="button" id="toggleCat" class="link-btn">+ New Category</button>
          </div>
          <select id="catSelect"></select>
          <input type="text" id="newCatInput" class="hidden" placeholder="Type new category name..." />
        </div>
        <div class="field">
          <label>MONETIZATION</label>
          <div class="mon-group">
            <button type="button" class="mon-btn active" data-val="Monetized">$ Monetized</button>
            <button type="button" class="mon-btn" data-val="Not Monetized">Not Monetized</button>
          </div>
        </div>
        <div class="field">
          <label>NOTES (OPTIONAL)</label>
          <input type="text" id="notesInput" placeholder="Quick note..." />
        </div>
        <button type="submit" id="saveBtn" class="save-btn">✦ Auto-Fetch &amp; Save (Enter)</button>
        <div id="msgBox" class="msg hidden"></div>
      </form>
    </div>
  `;

  const fab = shadow.getElementById('fab');
  const panel = shadow.getElementById('panel');
  const form = shadow.getElementById('form');
  const urlInput = shadow.getElementById('urlInput');
  const catSelect = shadow.getElementById('catSelect');
  const newCatInput = shadow.getElementById('newCatInput');
  const toggleCat = shadow.getElementById('toggleCat');
  const dupWarn = shadow.getElementById('dupWarn');
  const saveBtn = shadow.getElementById('saveBtn');
  const msgBox = shadow.getElementById('msgBox');

  let vaultData = { categories: [], niches: [] };
  let selectedMon = 'Monetized';
  let isNewCat = false;

  function formatToday() {
    const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const d = new Date();
    return `${String(d.getDate()).padStart(2, '0')} - ${m[d.getMonth()]} - ${String(d.getFullYear()).slice(-2)}`;
  }

  function norm(u) {
    try {
      const p = new URL(u.trim());
      let h = p.hostname.toLowerCase().replace(/^(www\.|m\.)/, '');
      let path = p.pathname.replace(/\/+$/, '');
      if (h === 'youtu.be' && path.length > 1) return `youtube.com/watch?v=${path.slice(1).split('/')[0]}`;
      if (h === 'youtube.com') {
        const v = p.searchParams.get('v');
        if (v) return `youtube.com/watch?v=${v}`;
        if (path.startsWith('/@')) path = path.toLowerCase();
        return `${h}${path}`;
      }
      return `${h}${path}${p.search}`.toLowerCase();
    } catch { return String(u || '').trim().toLowerCase(); }
  }

  function checkDup() {
    const t = norm(urlInput.value);
    const d = vaultData.niches.find(n => norm(n.link) === t);
    if (d) {
      const cat = vaultData.categories.find(c => c.id === d.categoryId)?.name || 'Vault';
      dupWarn.textContent = `⚠ Already saved in "${cat}"`;
      dupWarn.classList.remove('hidden');
      return d;
    }
    dupWarn.classList.add('hidden');
    return null;
  }

  function showMsg(txt, ok = true) {
    msgBox.textContent = txt;
    msgBox.className = `msg ${ok ? 'ok' : 'err'}`;
  }

  async function openPanel() {
    panel.classList.remove('hidden');
    msgBox.classList.add('hidden');
    saveBtn.disabled = false;
    saveBtn.textContent = '✦ Auto-Fetch & Save (Enter)';
    urlInput.value = window.location.href;

    try {
      const r = await fetch(`${API_BASE}/api/vault`);
      if (r.ok) {
        const data = await r.json();
        vaultData.categories = data.categories || [];
        vaultData.niches = data.niches || [];
      }
    } catch {}

    if (vaultData.categories.length) {
      isNewCat = false;
      catSelect.innerHTML = vaultData.categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
      catSelect.classList.remove('hidden');
      newCatInput.classList.add('hidden');
      toggleCat.textContent = '+ New Category';
      catSelect.focus();
    } else {
      isNewCat = true;
      catSelect.classList.add('hidden');
      newCatInput.classList.remove('hidden');
      toggleCat.textContent = 'Select Existing';
      newCatInput.focus();
    }
    checkDup();
  }

  fab.addEventListener('click', () => {
    if (panel.classList.contains('hidden')) openPanel();
    else panel.classList.add('hidden');
  });

  shadow.getElementById('closeBtn').addEventListener('click', () => panel.classList.add('hidden'));
  urlInput.addEventListener('input', checkDup);

  toggleCat.addEventListener('click', () => {
    isNewCat = !isNewCat;
    if (isNewCat) {
      catSelect.classList.add('hidden');
      newCatInput.classList.remove('hidden');
      newCatInput.focus();
      toggleCat.textContent = 'Select Existing';
    } else {
      newCatInput.classList.add('hidden');
      catSelect.classList.remove('hidden');
      toggleCat.textContent = '+ New Category';
    }
  });

  shadow.querySelectorAll('.mon-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      shadow.querySelectorAll('.mon-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedMon = btn.dataset.val;
    });
  });

  form.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.tagName === 'SELECT') {
      e.preventDefault();
      form.requestSubmit();
    }
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const url = urlInput.value.trim();
    if (!url) return;
    if (checkDup()) {
      showMsg('Duplicate link! Already in your vault.', false);
      return;
    }

    let categoryId = catSelect.value;
    if (isNewCat) {
      const name = newCatInput.value.trim();
      if (!name) return showMsg('Enter a category name.', false);
      const ex = vaultData.categories.find(c => c.name.toLowerCase() === name.toLowerCase());
      if (ex) categoryId = ex.id;
      else {
        const nc = { id: 'cat-' + Date.now(), name, color: 'yellow' };
        vaultData.categories.push(nc);
        categoryId = nc.id;
      }
    }

    saveBtn.disabled = true;
    saveBtn.textContent = 'Auto-fetching & saving...';

    try {
      let stats = {};
      try {
        const f = await fetch(`${API_BASE}/api/fetch-channel`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url })
        });
        if (f.ok) stats = await f.json();
      } catch {}

      vaultData.niches.unshift({
        id: 'niche-' + Date.now(),
        link: url,
        categoryId,
        language: 'Eng',
        title: stats.title || '',
        avatar: stats.avatar || '',
        addedDate: formatToday(),
        subs: stats.subs || '--',
        videos: stats.videos || '--',
        created: stats.created || '--',
        latestViews: stats.latestViews || '--',
        country: stats.country || '--',
        monetized: selectedMon,
        notes: shadow.getElementById('notesInput').value.trim(),
        pinned: false,
        done: false
      });

      const s = await fetch(`${API_BASE}/api/vault`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categories: vaultData.categories, niches: vaultData.niches })
      });
      if (!s.ok) throw new Error('Save failed');

      showMsg(`Saved "${stats.title || 'Channel'}" (${selectedMon})!`);
      saveBtn.textContent = '✓ Saved!';
      setTimeout(() => panel.classList.add('hidden'), 1100);
    } catch (err) {
      showMsg(err.message, false);
      saveBtn.disabled = false;
      saveBtn.textContent = '✦ Auto-Fetch & Save (Enter)';
    }
  });
})();
