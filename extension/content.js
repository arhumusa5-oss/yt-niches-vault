(() => {
  const API_BASE = 'https://yt-niches-vault.vercel.app';

  // Ensure single modal host exists
  let modalHost = document.getElementById('niches-vault-modal-host');
  if (!modalHost) {
    modalHost = document.createElement('div');
    modalHost.id = 'niches-vault-modal-host';
    document.documentElement.appendChild(modalHost);
  }

  const shadow = modalHost.shadowRoot || modalHost.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>
      :host { all: initial; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
      .hidden { display: none !important; }

      .backdrop {
        position: fixed;
        inset: 0;
        z-index: 2147483645;
        background: rgba(0, 0, 0, 0.65);
        backdrop-filter: blur(6px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }

      .panel {
        width: 460px;
        max-width: 95vw;
        background: rgba(14, 14, 14, 0.98);
        backdrop-filter: blur(22px);
        border: 1px solid rgba(255, 230, 0, 0.42);
        border-radius: 22px;
        padding: 24px;
        color: #f0f0f0;
        box-shadow: 0 30px 80px rgba(0, 0, 0, 0.9), 0 0 35px rgba(255, 230, 0, 0.14);
        animation: popIn 0.2s cubic-bezier(0.16, 1, 0.3, 1) both;
      }

      @keyframes popIn {
        from { opacity: 0; transform: scale(0.95) translateY(8px); }
        to { opacity: 1; transform: scale(1) translateY(0); }
      }

      .head {
        display: flex; align-items: center; justify-content: space-between;
        padding-bottom: 14px; margin-bottom: 16px;
        border-bottom: 1px solid rgba(255,255,255,0.1);
      }
      .title { font-weight: 800; font-size: 17px; display: flex; align-items: center; gap: 8px; }
      .spark { color: #ffe600; font-size: 18px; }
      .close-btn {
        background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1);
        color: #ccc; width: 32px; height: 32px; border-radius: 50%;
        font-size: 20px; cursor: pointer; line-height: 1; display: inline-flex; align-items: center; justify-content: center;
      }
      .close-btn:hover { color: #fff; background: rgba(255,255,255,0.12); }

      .field { display: flex; flex-direction: column; gap: 7px; margin-bottom: 14px; }
      .label-row { display: flex; justify-content: space-between; align-items: center; }
      label { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; color: #999; }
      .link-btn {
        background: none; border: none; color: #ffe600; font-size: 12px; font-weight: 700; cursor: pointer;
      }
      .link-btn:hover { text-decoration: underline; }

      input, select {
        width: 100%; box-sizing: border-box;
        background: #1a1a1a; border: 1px solid rgba(255,255,255,0.14);
        border-radius: 11px; padding: 11px 14px; color: #f0f0f0;
        font-size: 14px; outline: none; font-family: inherit;
      }
      input:focus, select:focus { border-color: #ffe600; box-shadow: 0 0 0 3px rgba(255, 230, 0, 0.14); }

      .mon-group { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
      .mon-btn {
        padding: 11px 12px; border-radius: 11px; background: #1a1a1a;
        border: 1px solid rgba(255,255,255,0.14); color: #a1a1aa;
        font-size: 13.5px; font-weight: 700; cursor: pointer; font-family: inherit;
        transition: all 0.15s ease;
      }
      .mon-btn.active[data-val="Monetized"] {
        background: rgba(16, 185, 129, 0.18); border-color: rgba(16, 185, 129, 0.6); color: #10b981;
      }
      .mon-btn.active[data-val="Not Monetized"] {
        background: rgba(244, 63, 94, 0.16); border-color: rgba(244, 63, 94, 0.5); color: #fda4af;
      }

      .save-btn {
        width: 100%; margin-top: 6px; padding: 13px 18px; border-radius: 9999px; border: none;
        background: linear-gradient(135deg, #fff04d 0%, #ffe600 55%, #e0ca00 100%);
        color: #000; font-size: 14px; font-weight: 800; cursor: pointer; font-family: inherit;
        box-shadow: 0 10px 26px -4px rgba(255, 230, 0, 0.4);
      }
      .save-btn:hover { filter: brightness(1.06); }
      .save-btn:disabled { opacity: 0.6; cursor: wait; }

      .dup-warn {
        padding: 7px 10px; border-radius: 8px; background: rgba(244,63,94,0.15);
        border: 1px solid rgba(244,63,94,0.4); color: #fda4af; font-size: 12px; font-weight: 600;
      }
      .msg {
        margin-top: 12px; padding: 9px 12px; border-radius: 10px; font-size: 12.5px; font-weight: 600; text-align: center;
      }
      .msg.ok { background: rgba(16,185,129,0.15); border: 1px solid rgba(16,185,129,0.4); color: #34d399; }
      .msg.err { background: rgba(244,63,94,0.15); border: 1px solid rgba(244,63,94,0.4); color: #fda4af; }

      .fab-fallback {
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
        box-shadow: 0 10px 28px rgba(255, 230, 0, 0.38);
      }
    </style>

    <button id="fabFallback" class="fab-fallback hidden" title="Save to Niches Vault">
      <span>✦</span><span>Add to Vault</span>
    </button>

    <div id="backdrop" class="backdrop hidden">
      <div class="panel">
        <div class="head">
          <div class="title"><span class="spark">✦</span><span>Niches Vault — Quick Add</span></div>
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
    </div>
  `;

  const backdrop = shadow.getElementById('backdrop');
  const fabFallback = shadow.getElementById('fabFallback');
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
    backdrop.classList.remove('hidden');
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

  // Inject inline button inside YouTube Channel Header (yt-flexible-actions-view-model)
  function ensureHeaderButton() {
    const actionsHost = document.querySelector('yt-flexible-actions-view-model.ytPageHeaderViewModelFlexibleActions');
    if (actionsHost) {
      fabFallback.classList.add('hidden');
      if (!actionsHost.querySelector('#niches-vault-inline-btn')) {
        const wrap = document.createElement('div');
        wrap.className = 'ytFlexibleActionsViewModelAction';
        wrap.id = 'niches-vault-inline-wrap';

        const btn = document.createElement('button');
        btn.id = 'niches-vault-inline-btn';
        btn.type = 'button';
        btn.innerHTML = '<span style="font-size:13px;">✦</span><span>Add to Vault</span>';
        btn.style.cssText = [
          'display:inline-flex',
          'align-items:center',
          'justify-content:center',
          'gap:6px',
          'height:36px',
          'padding:0 16px',
          'border-radius:9999px',
          'border:none',
          'background:linear-gradient(135deg,#fff04d 0%,#ffe600 55%,#e0ca00 100%)',
          'color:#000000',
          'font-family:inherit',
          'font-size:13px',
          'font-weight:800',
          'white-space:nowrap',
          'cursor:pointer',
          'box-shadow:0 4px 16px rgba(255,230,0,0.32)',
          'transition:transform 0.15s ease, filter 0.15s ease'
        ].join(';');
        btn.addEventListener('mouseenter', () => { btn.style.filter = 'brightness(1.06)'; });
        btn.addEventListener('mouseleave', () => { btn.style.filter = ''; });
        btn.addEventListener('click', openPanel);

        wrap.appendChild(btn);
        actionsHost.appendChild(wrap);
      }
    } else {
      fabFallback.classList.remove('hidden');
    }
  }

  ensureHeaderButton();
  const observer = new MutationObserver(ensureHeaderButton);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('yt-navigate-finish', () => setTimeout(ensureHeaderButton, 300));

  fabFallback.addEventListener('click', openPanel);
  shadow.getElementById('closeBtn').addEventListener('click', () => backdrop.classList.add('hidden'));
  backdrop.addEventListener('click', e => { if (e.target === backdrop) backdrop.classList.add('hidden'); });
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
      setTimeout(() => backdrop.classList.add('hidden'), 1000);
    } catch (err) {
      showMsg(err.message, false);
      saveBtn.disabled = false;
      saveBtn.textContent = '✦ Auto-Fetch & Save (Enter)';
    }
  });
})();
