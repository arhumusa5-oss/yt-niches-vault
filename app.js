// YT Tools Store — Niches Vault App
const STORAGE_KEYS = {
  NICHES: 'yt_vault_niches_v2',
  CATEGORIES: 'yt_vault_categories_v2',
  API_KEY: 'yt_vault_yt_api_key',
  SOUND: 'yt_vault_sound_on',
  SUPA_URL: 'yt_vault_supa_url',
  SUPA_KEY: 'yt_vault_supa_key'
};

const DEFAULT_CATEGORIES = [];

const DEFAULT_NICHES = [];

let state = {
  categories: [],
  niches: [],
  activeFilter: 'all', // 'all' | 'pinned' | 'done' | categoryId
  searchQuery: '',
  sortBy: 'newest',
  selectedNewCatColor: 'yellow',
  soundOn: true,
  apiKey: '',
  supabaseUrl: '',
  supabaseKey: '',
  cloudConfigured: false
};

// --- Helpers ---
function formatTodayDate() {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const d = new Date();
  const day = String(d.getDate()).padStart(2, '0');
  const mon = months[d.getMonth()];
  const yr = String(d.getFullYear()).slice(-2);
  return `${day} - ${mon} - ${yr}`;
}

function formatCompactNumber(numStr) {
  const n = Number(numStr);
  if (isNaN(n)) return numStr || '--';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(2).replace(/\.00$/, '') + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(n);
}

function formatChannelCreatedDate(isoStr) {
  if (!isoStr) return '--';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return isoStr;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

let sharedAudioCtx = null;

function playSound(type = 'click') {
  if (!state.soundOn) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    const now = sharedAudioCtx.currentTime;
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);

    if (type === 'tab') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.06);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (type === 'success') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.setValueAtTime(880, now + 0.07);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (type === 'delete') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.09);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.1);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      gain.gain.setValueAtTime(0.025, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.start(now);
      osc.stop(now + 0.045);
    }
  } catch {
    // Ignore audio context restrictions
  }
}

function confirmDelete(title, message) {
  return new Promise(resolve => {
    playSound('click');
    const modal = document.getElementById('modalConfirm');
    document.getElementById('confirmTitle').textContent = title || 'Confirm Delete';
    document.getElementById('confirmMessage').textContent = message;
    modal.classList.remove('hidden');

    const btnYes = document.getElementById('btnConfirmYes');
    const btnCancel = document.getElementById('btnConfirmCancel');

    const cleanup = result => {
      modal.classList.add('hidden');
      btnYes.removeEventListener('click', onYes);
      btnCancel.removeEventListener('click', onCancel);
      modal.removeEventListener('click', onBackdrop);
      resolve(result);
    };

    const onYes = () => {
      playSound('delete');
      cleanup(true);
    };
    const onCancel = () => {
      playSound('click');
      cleanup(false);
    };
    const onBackdrop = e => {
      if (e.target === modal) onCancel();
    };

    btnYes.addEventListener('click', onYes);
    btnCancel.addEventListener('click', onCancel);
    modal.addEventListener('click', onBackdrop);
  });
}

let toastTimer;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
}

const IS_HTTP = window.location.protocol.startsWith('http');

async function supabaseFetchVault(url, key) {
  const cleanUrl = url.replace(/\/+$/, '');
  const res = await fetch(`${cleanUrl}/rest/v1/niches_vault?id=eq.default&select=data`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` }
  });
  if (!res.ok) throw new Error('Supabase fetch failed');
  const rows = await res.json();
  return rows?.[0]?.data || null;
}

async function supabaseSaveVault(url, key, payload) {
  const cleanUrl = url.replace(/\/+$/, '');
  const res = await fetch(`${cleanUrl}/rest/v1/niches_vault`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates'
    },
    body: JSON.stringify({ id: 'default', data: payload, updated_at: new Date().toISOString() })
  });
  if (!res.ok) throw new Error('Supabase save failed');
}

async function saveState() {
  localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(state.categories));
  localStorage.setItem(STORAGE_KEYS.NICHES, JSON.stringify(state.niches));
  const payload = { categories: state.categories, niches: state.niches };

  if (state.supabaseUrl && state.supabaseKey) {
    try {
      await supabaseSaveVault(state.supabaseUrl, state.supabaseKey, payload);
      state.cloudConfigured = true;
      return;
    } catch {
      // Keep localStorage copy
    }
  }

  if (IS_HTTP) {
    try {
      await fetch('/api/vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch {
      // Fallback already saved in localStorage
    }
  }
}

async function loadState() {
  state.supabaseUrl = localStorage.getItem(STORAGE_KEYS.SUPA_URL) || '';
  state.supabaseKey = localStorage.getItem(STORAGE_KEYS.SUPA_KEY) || '';

  if (state.supabaseUrl && state.supabaseKey) {
    try {
      const remote = await supabaseFetchVault(state.supabaseUrl, state.supabaseKey);
      state.cloudConfigured = true;
      if (remote) {
        state.categories = remote.categories || [...DEFAULT_CATEGORIES];
        state.niches = remote.niches || [...DEFAULT_NICHES];
      }
    } catch {
      state.cloudConfigured = false;
    }
  }

  if (!state.cloudConfigured && IS_HTTP) {
    try {
      const res = await fetch('/api/vault');
      if (res.ok) {
        const data = await res.json();
        if (data.configured !== false) {
          state.cloudConfigured = Boolean(data.configured);
          state.categories = data.categories || [...DEFAULT_CATEGORIES];
          state.niches = data.niches || [...DEFAULT_NICHES];
        }
      }
    } catch {
      // Fallback to localStorage below
    }
  }

  if (!state.categories.length && !state.niches.length) {
    const rawCats = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
    const rawNiches = localStorage.getItem(STORAGE_KEYS.NICHES);
    state.categories = rawCats ? JSON.parse(rawCats) : [...DEFAULT_CATEGORIES];
    state.niches = rawNiches ? JSON.parse(rawNiches) : [...DEFAULT_NICHES];
    // Auto-migrate existing localStorage data up to Cloud if Cloud was empty
    if (state.cloudConfigured && (state.categories.length || state.niches.length)) {
      await saveState();
    }
  }
  state.apiKey = localStorage.getItem(STORAGE_KEYS.API_KEY) || '';
  const soundPref = localStorage.getItem(STORAGE_KEYS.SOUND);
  state.soundOn = soundPref === null ? true : soundPref === 'true';
}

function getCategoryById(id) {
  return state.categories.find(c => c.id === id) || { id: 'uncategorized', name: 'General', color: 'yellow' };
}

function shortenUrl(url) {
  try {
    const u = new URL(url);
    return (u.hostname.replace(/^www\./, '') + u.pathname + u.search).slice(0, 46);
  } catch {
    return url.slice(0, 46);
  }
}

function normalizeLink(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  try {
    const u = new URL(trimmed);
    let host = u.hostname.toLowerCase().replace(/^(www\.|m\.)/, '');
    let path = u.pathname.replace(/\/+$/, '');
    if (host === 'youtu.be' && path.length > 1) {
      return `youtube.com/watch?v=${path.slice(1).split('/')[0]}`;
    }
    if (host === 'youtube.com') {
      const v = u.searchParams.get('v');
      if (v) return `youtube.com/watch?v=${v}`;
      if (path.startsWith('/@')) path = path.toLowerCase();
      return `${host}${path}`;
    }
    return `${host}${path}${u.search}`.toLowerCase();
  } catch {
    return trimmed.toLowerCase().replace(/\/+$/, '');
  }
}

function findDuplicateNiche(rawUrl, excludeId = null) {
  const target = normalizeLink(rawUrl);
  if (!target) return null;
  return state.niches.find(n => n.id !== excludeId && normalizeLink(n.link) === target) || null;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// --- YouTube Auto-Fetch (Local Server or YouTube Data API v3) ---
async function fetchYouTubeChannelStats(rawUrl, apiKey) {
  if (IS_HTTP) {
    const res = await fetch('/api/fetch-channel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: rawUrl.trim(), apiKey: apiKey || '' })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch channel stats');
    return data;
  }

  if (!apiKey) {
    throw new Error('Run server.js or set your YouTube Data API v3 key in "Auto-Fetch API" first.');
  }

  let url;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new Error('Please enter a valid YouTube URL.');
  }

  let channelId = null;
  let handle = null;
  let username = null;
  let videoId = null;

  const path = url.pathname;
  if (url.hostname.includes('youtu.be')) {
    videoId = path.replace('/', '').split('/')[0];
  } else if (url.searchParams.get('v')) {
    videoId = url.searchParams.get('v');
  } else if (path.startsWith('/shorts/')) {
    videoId = path.split('/')[2];
  } else if (path.startsWith('/channel/')) {
    channelId = path.split('/')[2];
  } else if (path.startsWith('/@')) {
    handle = path.split('/')[1];
  } else if (path.startsWith('/user/')) {
    username = path.split('/')[2];
  } else if (path.startsWith('/c/')) {
    handle = '@' + path.split('/')[2];
  }

  // If it's a video URL, resolve the channelId from videos endpoint
  if (videoId && !channelId) {
    const vRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${encodeURIComponent(videoId)}&key=${encodeURIComponent(apiKey)}`
    );
    const vData = await vRes.json();
    if (vData.error) throw new Error(vData.error.message);
    if (!vData.items || !vData.items.length) throw new Error('Video not found.');
    channelId = vData.items[0].snippet.channelId;
  }

  let queryParam = '';
  if (channelId) queryParam = `id=${encodeURIComponent(channelId)}`;
  else if (handle) queryParam = `forHandle=${encodeURIComponent(handle)}`;
  else if (username) queryParam = `forUsername=${encodeURIComponent(username)}`;
  else throw new Error('Could not detect channel @handle, channel ID, or video ID from URL.');

  const cRes = await fetch(
    `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&${queryParam}&key=${encodeURIComponent(apiKey)}`
  );
  const cData = await cRes.json();
  if (cData.error) throw new Error(cData.error.message);
  if (!cData.items || !cData.items.length) throw new Error('Channel not found via YouTube API.');

  const ch = cData.items[0];
  return {
    title: ch.snippet.title,
    subs: formatCompactNumber(ch.statistics.subscriberCount),
    videos: formatCompactNumber(ch.statistics.videoCount),
    created: formatChannelCreatedDate(ch.snippet.publishedAt)
  };
}

// --- Rendering ---
function renderCategorySelects() {
  const selects = [document.getElementById('inputCategory'), document.getElementById('editCategory')];
  selects.forEach(sel => {
    const prev = sel.value;
    if (state.categories.length === 0) {
      sel.innerHTML = `<option value="" disabled selected>Create a category first (+)</option>`;
      return;
    }
    sel.innerHTML = state.categories
      .map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`)
      .join('');
    if (prev && state.categories.some(c => c.id === prev)) {
      sel.value = prev;
    }
  });
}

function renderKPIs() {
  document.getElementById('statTotal').textContent = state.niches.length;
  document.getElementById('statCategories').textContent = state.categories.length;
  document.getElementById('statPinned').textContent = state.niches.filter(n => n.pinned).length;
}

function renderFilterPills() {
  const container = document.getElementById('categoryPills');
  const total = state.niches.length;
  const pinnedCount = state.niches.filter(n => n.pinned).length;
  const doneCount = state.niches.filter(n => n.done).length;

  let html = `
    <button class="filter-pill ${state.activeFilter === 'all' ? 'active' : ''}" data-filter="all">
      All <span class="pill-count">${total}</span>
    </button>
    <button class="filter-pill ${state.activeFilter === 'pinned' ? 'active' : ''}" data-filter="pinned">
      Pinned <span class="pill-count">${pinnedCount}</span>
    </button>
    <button class="filter-pill ${state.activeFilter === 'done' ? 'active' : ''}" data-filter="done">
      Done <span class="pill-count">${doneCount}</span>
    </button>
  `;

  state.categories.forEach(cat => {
    const count = state.niches.filter(n => n.categoryId === cat.id).length;
    html += `
      <button class="filter-pill ${state.activeFilter === cat.id ? 'active' : ''}" data-filter="${escapeHtml(cat.id)}">
        ${escapeHtml(cat.name)} <span class="pill-count">${count}</span>
      </button>
    `;
  });

  html += `<button class="filter-pill new-cat-pill" id="pillCreateCat">+ New Category</button>`;
  container.innerHTML = html;

  container.querySelectorAll('.filter-pill[data-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      playSound('tab');
      state.activeFilter = btn.dataset.filter;
      renderAll();
    });
  });

  document.getElementById('pillCreateCat').addEventListener('click', () => {
    playSound('click');
    openModal('modalCategory');
  });
}

function renderCategoryBanner(filteredCount) {
  const banner = document.getElementById('categoryBanner');
  const cat = state.categories.find(c => c.id === state.activeFilter);
  if (!cat) {
    banner.classList.add('hidden');
    return;
  }

  banner.classList.remove('hidden');
  document.getElementById('bannerTitle').textContent = cat.name;
  document.getElementById('bannerCount').textContent = `${filteredCount} niche${filteredCount === 1 ? '' : 's'}`;
  const dot = document.getElementById('bannerDot');
  dot.style.background = `var(--${cat.color || 'yellow'})`;

  const delBtn = document.getElementById('btnDeleteCategory');
  if (state.categories.length > 1) {
    delBtn.classList.remove('hidden');
  } else {
    delBtn.classList.add('hidden');
  }
}

function renderCards() {
  const grid = document.getElementById('nichesGrid');
  const empty = document.getElementById('emptyState');
  const q = state.searchQuery.trim().toLowerCase();

  let list = state.niches.filter(n => {
    if (state.activeFilter === 'pinned' && !n.pinned) return false;
    if (state.activeFilter === 'done' && !n.done) return false;
    if (!['all', 'pinned', 'done'].includes(state.activeFilter) && n.categoryId !== state.activeFilter) {
      return false;
    }
    if (!q) return true;
    const cat = getCategoryById(n.categoryId);
    return (
      (n.title || '').toLowerCase().includes(q) ||
      (n.link || '').toLowerCase().includes(q) ||
      (n.notes || '').toLowerCase().includes(q) ||
      (n.language || '').toLowerCase().includes(q) ||
      cat.name.toLowerCase().includes(q)
    );
  });

function parseCompactMetric(str) {
  if (!str || str === '--') return -1;
  const clean = String(str).replace(/,/g, '').trim().toUpperCase();
  const num = parseFloat(clean);
  if (isNaN(num)) return -1;
  if (clean.endsWith('B')) return num * 1_000_000_000;
  if (clean.endsWith('M')) return num * 1_000_000;
  if (clean.endsWith('K')) return num * 1_000;
  return num;
}

function parseChannelDateMs(str) {
  if (!str || str === '--') return Number.MAX_SAFE_INTEGER;
  const t = Date.parse(str);
  return isNaN(t) ? Number.MAX_SAFE_INTEGER : t;
}

  // Sort pinned first, then by selected sortBy
  list.sort((a, b) => {
    const pinDiff = Number(b.pinned) - Number(a.pinned);
    if (pinDiff !== 0) return pinDiff;
    if (state.sortBy === 'subs') return parseCompactMetric(b.subs) - parseCompactMetric(a.subs);
    if (state.sortBy === 'videos') return parseCompactMetric(b.videos) - parseCompactMetric(a.videos);
    if (state.sortBy === 'oldest') return parseChannelDateMs(a.created) - parseChannelDateMs(b.created);
    return 0; // newest (insertion order)
  });

  renderCategoryBanner(list.length);

  if (list.length === 0) {
    grid.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }

  empty.classList.add('hidden');
  grid.innerHTML = list
    .map((niche, idx) => {
      const cat = getCategoryById(niche.categoryId);
      const themeClass = `theme-${cat.color || 'yellow'}`;
      const displayTitle = niche.title || shortenUrl(niche.link);
      const initial = displayTitle.replace(/^@/, '').charAt(0).toUpperCase() || 'Y';
      const monStatus = niche.monetized && niche.monetized !== '--' ? niche.monetized : '';
      const isMon = monStatus === 'Monetized';
      return `
      <article class="niche-card ${themeClass} ${niche.done ? 'is-done' : ''}" data-id="${escapeHtml(niche.id)}" style="animation-delay: ${Math.min(idx * 35, 280)}ms">
        <div class="card-top">
          <div class="card-badges">
            <span class="cat-badge ${themeClass}">${escapeHtml(cat.name)}</span>
            ${niche.language ? `<span class="lang-badge">${escapeHtml(niche.language)}</span>` : ''}
          </div>
          <button class="pin-btn ${niche.pinned ? 'pinned' : ''}" data-action="pin" title="Pin niche">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="${niche.pinned ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>
          </button>
        </div>

        <div class="card-channel-header">
          ${niche.avatar
            ? `<img class="channel-avatar" src="${escapeHtml(niche.avatar)}" alt="" loading="lazy" />`
            : `<div class="channel-avatar-fallback">${escapeHtml(initial)}</div>`}
          <div class="channel-header-info">
            ${niche.title ? `<h3 class="card-title">${escapeHtml(niche.title)}</h3>` : `<h3 class="card-title">${escapeHtml(shortenUrl(niche.link))}</h3>`}
            <div class="channel-meta-badges">
              <button type="button" class="monetized-badge clickable-mon ${isMon ? 'yes' : 'no'}" data-action="toggle-monetized" title="Click to toggle Monetized / Not Monetized">${isMon ? '$ Monetized' : (monStatus ? escapeHtml(monStatus) : 'Monetization: ?')}</button>
              ${niche.country && niche.country !== '--' ? `<span class="country-badge">${escapeHtml(niche.country)}</span>` : ''}
            </div>
          </div>
        </div>

        <div class="link-bar">
          <div class="link-bar-left">
            <span class="link-tag">LINK</span>
            <a class="clickable-link" href="${escapeHtml(niche.link)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(niche.link)}">
              ${escapeHtml(shortenUrl(niche.link))}
            </a>
          </div>
          <a class="link-open-icon" href="${escapeHtml(niche.link)}" target="_blank" rel="noopener noreferrer" title="Open Link">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
          </a>
        </div>

        ${niche.notes ? `<p class="card-notes">${escapeHtml(niche.notes)}</p>` : ''}

        <div class="channel-stats-strip">
          <div class="stat-cell">
            <span class="stat-cell-label">SUBS</span>
            <span class="stat-cell-val">${escapeHtml(niche.subs || '--')}</span>
          </div>
          <div class="stat-cell">
            <span class="stat-cell-label">VIDEOS</span>
            <span class="stat-cell-val">${escapeHtml(niche.videos || '--')}</span>
          </div>
          <div class="stat-cell">
            <span class="stat-cell-label">LATEST</span>
            <span class="stat-cell-val">${escapeHtml(niche.latestViews || '--')}</span>
          </div>
          <div class="stat-cell">
            <span class="stat-cell-label">CREATED</span>
            <span class="stat-cell-val">${escapeHtml(niche.created || '--')}</span>
          </div>
        </div>

        <div class="card-footer">
          <div class="footer-left">
            <button class="done-toggle ${niche.done ? 'done' : ''}" data-action="done">
              <span>${niche.done ? '✓ Done' : '○ Mark Done'}</span>
            </button>
            <span class="card-date">${escapeHtml(niche.addedDate)}</span>
          </div>
          <div class="card-actions">
            <button class="action-icon-btn" data-action="refresh" title="Auto-Fetch Channel Stats">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
            </button>
            <button class="action-icon-btn" data-action="copy" title="Copy Link">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            </button>
            <button class="action-icon-btn" data-action="edit" title="Edit Niche">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </button>
            <button class="action-icon-btn delete" data-action="delete" title="Delete Niche">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        </div>
      </article>
      `;
    })
    .join('');
}

function updateTopbarIndicators() {
  const dot = document.getElementById('apiDot');
  dot.classList.toggle('connected', IS_HTTP || Boolean(state.apiKey));

  const cloudDot = document.getElementById('cloudDot');
  const cloudLabel = document.getElementById('cloudLabel');
  const isCloud = Boolean(state.cloudConfigured || (state.supabaseUrl && state.supabaseKey));
  cloudDot.classList.toggle('connected', isCloud);
  cloudLabel.textContent = isCloud ? 'Cloud Synced' : 'Cloud Sync';

  const soundBtn = document.getElementById('btnSoundToggle');
  const soundLabel = document.getElementById('soundLabel');
  soundBtn.classList.toggle('active', state.soundOn);
  soundLabel.textContent = state.soundOn ? 'Sound ON' : 'Sound OFF';
}

function renderAll() {
  renderCategorySelects();
  renderKPIs();
  renderFilterPills();
  renderCards();
  updateTopbarIndicators();
}

// --- Modals ---
function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
}

function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

// --- Event Listeners ---
document.addEventListener('DOMContentLoaded', async () => {
  await loadState();
  document.getElementById('inputDate').value = formatTodayDate();
  renderAll();

  // Enter key submits the niche form (Shift+Enter adds newline in Notes)
  const nicheFormEl = document.getElementById('nicheForm');
  nicheFormEl.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
        e.preventDefault();
        nicheFormEl.requestSubmit();
      }
    }
  });

  // Save new niche
  nicheFormEl.addEventListener('submit', e => {
    e.preventDefault();
    if (!document.getElementById('inputCategory').value) {
      showToast('Create a category first (+)');
      openModal('modalCategory');
      return;
    }

    const linkInput = document.getElementById('inputLink');
    const rawLink = linkInput.value.trim();
    const duplicate = findDuplicateNiche(rawLink);
    if (duplicate) {
      playSound('delete');
      const dupCat = getCategoryById(duplicate.categoryId).name;
      showToast(`Duplicate link! Already saved in "${dupCat}"`);
      linkInput.focus();
      linkInput.select();
      return;
    }

    playSound('success');

    const langSel = document.getElementById('inputLanguage').value;
    const langCustom = document.getElementById('inputLanguageCustom').value.trim();
    const resolvedLang = langSel === '__custom__' ? (langCustom || 'Eng') : (langSel || 'Eng');

    const newNiche = {
      id: 'niche-' + Date.now(),
      link: document.getElementById('inputLink').value.trim(),
      categoryId: document.getElementById('inputCategory').value,
      language: resolvedLang,
      title: document.getElementById('inputTitle').value.trim(),
      avatar: document.getElementById('inputAvatar').value.trim(),
      addedDate: formatTodayDate(),
      subs: document.getElementById('inputSubs').value.trim() || '--',
      videos: document.getElementById('inputVideos').value.trim() || '--',
      created: document.getElementById('inputCreated').value.trim() || '--',
      latestViews: document.getElementById('inputLatestViews').value.trim() || '--',
      country: document.getElementById('inputCountry').value.trim() || '--',
      monetized: document.getElementById('inputMonetized').value || '--',
      notes: document.getElementById('inputNotes').value.trim(),
      pinned: false,
      done: false
    };

    state.niches.unshift(newNiche);
    saveState();

    // Reset form fields while keeping selected category & today's date
    const activeCat = document.getElementById('inputCategory').value;
    e.target.reset();
    document.getElementById('inputAvatar').value = '';
    document.getElementById('inputCategory').value = activeCat;
    document.getElementById('inputLanguage').value = 'Eng';
    document.getElementById('inputLanguageCustom').classList.add('hidden');
    document.getElementById('liveDupWarning').classList.add('hidden');
    document.getElementById('inputDate').value = formatTodayDate();

    renderAll();
    showToast('Niche saved to vault!');
  });

  // Live duplicate warning on paste/input
  const checkLiveDuplicate = () => {
    const val = document.getElementById('inputLink').value.trim();
    const warnEl = document.getElementById('liveDupWarning');
    if (!val) {
      warnEl.classList.add('hidden');
      return;
    }
    const dup = findDuplicateNiche(val);
    if (dup) {
      const catName = getCategoryById(dup.categoryId).name;
      warnEl.textContent = `⚠ Already saved in "${catName}"`;
      warnEl.classList.remove('hidden');
    } else {
      warnEl.classList.add('hidden');
    }
  };
  document.getElementById('inputLink').addEventListener('input', checkLiveDuplicate);
  document.getElementById('inputLink').addEventListener('paste', () => setTimeout(checkLiveDuplicate, 10));

  // Sort dropdown
  document.getElementById('sortSelect').addEventListener('change', e => {
    playSound('tab');
    state.sortBy = e.target.value;
    renderCards();
  });

  // Custom language toggle
  document.getElementById('inputLanguage').addEventListener('change', e => {
    const customInput = document.getElementById('inputLanguageCustom');
    if (e.target.value === '__custom__') {
      customInput.classList.remove('hidden');
      customInput.focus();
    } else {
      customInput.classList.add('hidden');
    }
  });

  // Auto-fetch preview in form
  document.getElementById('btnFetchPreview').addEventListener('click', async () => {
    const url = document.getElementById('inputLink').value.trim();
    if (!url) {
      showToast('Paste a YouTube link first.');
      return;
    }
    const btn = document.getElementById('btnFetchPreview');
    btn.classList.add('loading');
    try {
      const stats = await fetchYouTubeChannelStats(url, state.apiKey);
      if (!document.getElementById('inputTitle').value.trim()) {
        document.getElementById('inputTitle').value = stats.title;
      }
      document.getElementById('inputAvatar').value = stats.avatar || '';
      document.getElementById('inputSubs').value = stats.subs || '--';
      document.getElementById('inputVideos').value = stats.videos || '--';
      document.getElementById('inputCreated').value = stats.created || '--';
      document.getElementById('inputLatestViews').value = stats.latestViews || '--';
      document.getElementById('inputCountry').value = stats.country && stats.country !== '--' ? stats.country : '';
      if (stats.monetized && ['Monetized', 'No Ads', 'Not Monetized'].includes(stats.monetized)) {
        document.getElementById('inputMonetized').value = stats.monetized;
      }
      playSound('success');
      showToast(`Fetched stats for ${stats.title}`);
    } catch (err) {
      showToast(err.message);
    } finally {
      btn.classList.remove('loading');
    }
  });

  // Search
  document.getElementById('searchInput').addEventListener('input', e => {
    state.searchQuery = e.target.value;
    renderCards();
  });

  // Card actions delegation
  document.getElementById('nichesGrid').addEventListener('click', async e => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const card = btn.closest('.niche-card');
    const id = card.dataset.id;
    const niche = state.niches.find(n => n.id === id);
    if (!niche) return;

    const action = btn.dataset.action;

    if (action === 'pin') {
      playSound('click');
      niche.pinned = !niche.pinned;
      saveState();
      renderAll();
    } else if (action === 'toggle-monetized') {
      const order = ['--', 'Monetized', 'Not Monetized'];
      const cur = order.includes(niche.monetized) ? niche.monetized : '--';
      const next = order[(order.indexOf(cur) + 1) % order.length];
      niche.monetized = next;
      playSound(next === 'Monetized' ? 'success' : 'click');
      saveState();
      renderAll();
      showToast(next === '--' ? 'Monetization cleared' : `Marked as ${next}`);
    } else if (action === 'done') {
      playSound(niche.done ? 'click' : 'success');
      niche.done = !niche.done;
      saveState();
      renderAll();
    } else if (action === 'copy') {
      playSound('click');
      navigator.clipboard.writeText(niche.link);
      showToast('Link copied to clipboard');
    } else if (action === 'delete') {
      const label = niche.title || shortenUrl(niche.link);
      const ok = await confirmDelete('Delete Niche?', `Remove "${label}" from your Niches Vault? This cannot be undone.`);
      if (!ok) return;
      state.niches = state.niches.filter(n => n.id !== id);
      saveState();
      renderAll();
      showToast('Niche deleted');
    } else if (action === 'edit') {
      playSound('click');
      document.getElementById('editId').value = niche.id;
      document.getElementById('editLink').value = niche.link;
      document.getElementById('editTitle').value = niche.title || '';
      document.getElementById('editCategory').value = niche.categoryId;
      document.getElementById('editLanguage').value = niche.language || '';
      document.getElementById('editSubs').value = niche.subs === '--' ? '' : niche.subs;
      document.getElementById('editVideos').value = niche.videos === '--' ? '' : niche.videos;
      document.getElementById('editCreated').value = niche.created === '--' ? '' : niche.created;
      document.getElementById('editLatestViews').value = !niche.latestViews || niche.latestViews === '--' ? '' : niche.latestViews;
      document.getElementById('editCountry').value = !niche.country || niche.country === '--' ? '' : niche.country;
      document.getElementById('editMonetized').value = niche.monetized || '--';
      document.getElementById('editNotes').value = niche.notes || '';
      openModal('modalEdit');
    } else if (action === 'refresh') {
      try {
        const stats = await fetchYouTubeChannelStats(niche.link, state.apiKey);
        if (!niche.title) niche.title = stats.title;
        if (stats.avatar) niche.avatar = stats.avatar;
        niche.subs = stats.subs || '--';
        niche.videos = stats.videos || '--';
        niche.created = stats.created || '--';
        niche.latestViews = stats.latestViews || '--';
        niche.country = stats.country || '--';
        niche.monetized = stats.monetized || '--';
        saveState();
        renderAll();
        playSound('success');
        showToast(`Updated stats for ${stats.title}`);
      } catch (err) {
        showToast(err.message);
      }
    }
  });

  // Edit form submit
  document.getElementById('editForm').addEventListener('submit', e => {
    e.preventDefault();
    const id = document.getElementById('editId').value;
    const niche = state.niches.find(n => n.id === id);
    if (!niche) return;

    const newLink = document.getElementById('editLink').value.trim();
    const duplicate = findDuplicateNiche(newLink, id);
    if (duplicate) {
      playSound('delete');
      const dupCat = getCategoryById(duplicate.categoryId).name;
      showToast(`Duplicate link! Already saved in "${dupCat}"`);
      document.getElementById('editLink').focus();
      return;
    }

    niche.link = newLink;
    niche.title = document.getElementById('editTitle').value.trim();
    niche.categoryId = document.getElementById('editCategory').value;
    niche.language = document.getElementById('editLanguage').value.trim() || 'Eng';
    niche.subs = document.getElementById('editSubs').value.trim() || '--';
    niche.videos = document.getElementById('editVideos').value.trim() || '--';
    niche.created = document.getElementById('editCreated').value.trim() || '--';
    niche.latestViews = document.getElementById('editLatestViews').value.trim() || '--';
    niche.country = document.getElementById('editCountry').value.trim() || '--';
    niche.monetized = document.getElementById('editMonetized').value || '--';
    niche.notes = document.getElementById('editNotes').value.trim();

    saveState();
    closeModal('modalEdit');
    renderAll();
    playSound('success');
    showToast('Changes saved');
  });

  // Quick New Category button
  document.getElementById('btnQuickNewCat').addEventListener('click', () => {
    playSound('click');
    openModal('modalCategory');
  });

  // Color swatches in New Category Modal
  document.getElementById('colorPickerRow').addEventListener('click', e => {
    const swatch = e.target.closest('.color-swatch');
    if (!swatch) return;
    document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('selected'));
    swatch.classList.add('selected');
    state.selectedNewCatColor = swatch.dataset.color;
  });

  // Create New Category Submit
  document.getElementById('categoryForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('newCatName').value.trim();
    if (!name) return;

    const newCat = {
      id: 'cat-' + Date.now(),
      name,
      color: state.selectedNewCatColor
    };
    state.categories.push(newCat);
    saveState();
    renderAll();

    document.getElementById('inputCategory').value = newCat.id;
    e.target.reset();
    closeModal('modalCategory');
    playSound('success');
    showToast(`Category "${name}" created!`);
  });

  // Add to this Category button in Category Banner
  document.getElementById('btnAddToThisCat').addEventListener('click', () => {
    document.getElementById('inputCategory').value = state.activeFilter;
    document.getElementById('inputLink').focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Delete Category
  document.getElementById('btnDeleteCategory').addEventListener('click', async () => {
    const catId = state.activeFilter;
    const cat = getCategoryById(catId);
    const hasItems = state.niches.some(n => n.categoryId === catId);
    const fallback = state.categories.find(c => c.id !== catId);
    if (!fallback) return;

    const ok = await confirmDelete(
      'Delete Category?',
      hasItems
        ? `Delete "${cat.name}"? Its niches will be moved to "${fallback.name}".`
        : `Delete empty category "${cat.name}"?`
    );
    if (!ok) return;

    if (hasItems) {
      state.niches.forEach(n => {
        if (n.categoryId === catId) n.categoryId = fallback.id;
      });
    }
    state.categories = state.categories.filter(c => c.id !== catId);
    state.activeFilter = 'all';
    saveState();
    renderAll();
    showToast(`Deleted "${cat.name}"`);
  });

  // API Settings Modal
  document.getElementById('btnApiSettings').addEventListener('click', () => {
    document.getElementById('apiKeyInput').value = state.apiKey;
    openModal('modalApi');
  });

  document.getElementById('apiForm').addEventListener('submit', e => {
    e.preventDefault();
    state.apiKey = document.getElementById('apiKeyInput').value.trim();
    localStorage.setItem(STORAGE_KEYS.API_KEY, state.apiKey);
    closeModal('modalApi');
    updateTopbarIndicators();
    showToast(state.apiKey ? 'YouTube API key saved!' : 'API key cleared');
  });

  document.getElementById('btnClearApi').addEventListener('click', () => {
    state.apiKey = '';
    document.getElementById('apiKeyInput').value = '';
    localStorage.removeItem(STORAGE_KEYS.API_KEY);
    closeModal('modalApi');
    updateTopbarIndicators();
    showToast('API key removed');
  });

  // Sound toggle
  document.getElementById('btnSoundToggle').addEventListener('click', () => {
    state.soundOn = !state.soundOn;
    localStorage.setItem(STORAGE_KEYS.SOUND, String(state.soundOn));
    updateTopbarIndicators();
    if (state.soundOn) playSound('click');
  });

  // Refresh All Cards (Avatar, Monetization, Views, Subs)
  document.getElementById('btnRefreshAll').addEventListener('click', async () => {
    if (!state.niches.length) {
      showToast('No niches to refresh');
      return;
    }
    const btn = document.getElementById('btnRefreshAll');
    btn.disabled = true;
    showToast(`Refreshing ${state.niches.length} channels...`);
    let updated = 0;
    for (const niche of state.niches) {
      try {
        const stats = await fetchYouTubeChannelStats(niche.link, state.apiKey);
        if (!niche.title) niche.title = stats.title;
        if (stats.avatar) niche.avatar = stats.avatar;
        niche.subs = stats.subs || niche.subs || '--';
        niche.videos = stats.videos || niche.videos || '--';
        niche.created = stats.created || niche.created || '--';
        niche.latestViews = stats.latestViews || niche.latestViews || '--';
        niche.country = stats.country || niche.country || '--';
        niche.monetized = stats.monetized || niche.monetized || '--';
        updated++;
      } catch {
        // Skip failed channel and continue
      }
    }
    await saveState();
    renderAll();
    btn.disabled = false;
    playSound('success');
    showToast(`Updated ${updated} of ${state.niches.length} channels!`);
  });

  // Cloud Sync Modal
  document.getElementById('btnCloudSync').addEventListener('click', () => {
    playSound('click');
    document.getElementById('supabaseUrlInput').value = state.supabaseUrl;
    document.getElementById('supabaseKeyInput').value = state.supabaseKey;
    openModal('modalCloud');
  });

  document.getElementById('btnCopySql').addEventListener('click', () => {
    playSound('click');
    navigator.clipboard.writeText(document.getElementById('sqlSnippet').textContent);
    showToast('SQL copied! Paste in Supabase SQL Editor.');
  });

  document.getElementById('cloudForm').addEventListener('submit', async e => {
    e.preventDefault();
    const url = document.getElementById('supabaseUrlInput').value.trim();
    const key = document.getElementById('supabaseKeyInput').value.trim();
    if (!url || !key) return;
    try {
      const remote = await supabaseFetchVault(url, key);
      state.supabaseUrl = url;
      state.supabaseKey = key;
      state.cloudConfigured = true;
      localStorage.setItem(STORAGE_KEYS.SUPA_URL, url);
      localStorage.setItem(STORAGE_KEYS.SUPA_KEY, key);

      if (remote && (remote.categories?.length || remote.niches?.length) && !state.niches.length && !state.categories.length) {
        state.categories = remote.categories || [];
        state.niches = remote.niches || [];
      } else {
        await supabaseSaveVault(url, key, { categories: state.categories, niches: state.niches });
      }
      saveState();
      closeModal('modalCloud');
      renderAll();
      playSound('success');
      showToast('Cloud Sync connected & synced!');
    } catch (err) {
      playSound('delete');
      showToast('Could not connect: ' + err.message);
    }
  });

  document.getElementById('btnDisconnectCloud').addEventListener('click', () => {
    state.supabaseUrl = '';
    state.supabaseKey = '';
    state.cloudConfigured = false;
    localStorage.removeItem(STORAGE_KEYS.SUPA_URL);
    localStorage.removeItem(STORAGE_KEYS.SUPA_KEY);
    closeModal('modalCloud');
    updateTopbarIndicators();
    showToast('Cloud Sync disconnected');
  });

  // Export CSV (Google Sheets compatible)
  document.getElementById('btnExportCsv').addEventListener('click', () => {
    const headers = ['Link', 'Title', 'Category', 'Language', 'Notes', 'Added Date', 'Subscribers', 'Total Videos', 'Latest Views', 'Channel Created', 'Country', 'Monetized'];
    const rows = state.niches.map(n => [
      n.link,
      n.title || '',
      getCategoryById(n.categoryId).name,
      n.language || '',
      n.notes || '',
      n.addedDate || '',
      n.subs || '',
      n.videos || '',
      n.latestViews || '',
      n.created || '',
      n.country || '',
      n.monetized || ''
    ]);
    const csv = [headers, ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `niches-vault-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    showToast('Exported CSV for Google Sheets!');
  });

  // Modal close buttons
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });
  document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) backdrop.classList.add('hidden');
    });
  });
});
