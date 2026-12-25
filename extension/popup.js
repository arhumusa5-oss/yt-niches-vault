const API_BASE = 'https://yt-niches-vault.vercel.app';

let vaultData = { categories: [], niches: [] };
let selectedMon = 'Monetized';
let isNewCatMode = false;

function formatTodayDate() {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')} - ${months[d.getMonth()]} - ${String(d.getFullYear()).slice(-2)}`;
}

function normalizeLink(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  try {
    const u = new URL(trimmed);
    let host = u.hostname.toLowerCase().replace(/^(www\.|m\.)/, '');
    let path = u.pathname.replace(/\/+$/, '');
    if (host === 'youtu.be' && path.length > 1) return `youtube.com/watch?v=${path.slice(1).split('/')[0]}`;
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

function checkDuplicate() {
  const val = document.getElementById('ytUrl').value.trim();
  const warn = document.getElementById('dupWarn');
  if (!val) {
    warn.classList.add('hidden');
    return null;
  }
  const target = normalizeLink(val);
  const dup = vaultData.niches.find(n => normalizeLink(n.link) === target);
  if (dup) {
    const cat = vaultData.categories.find(c => c.id === dup.categoryId)?.name || 'Vault';
    warn.textContent = `⚠ Already saved in "${cat}"`;
    warn.classList.remove('hidden');
    return dup;
  }
  warn.classList.add('hidden');
  return null;
}

function showStatus(msg, ok = true) {
  const el = document.getElementById('statusMsg');
  el.textContent = msg;
  el.className = `status-msg ${ok ? 'ok' : 'err'}`;
}

document.addEventListener('DOMContentLoaded', async () => {
  // 1. Grab active YouTube tab URL
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.url && tab.url.includes('youtube.com')) {
      document.getElementById('ytUrl').value = tab.url;
    }
  } catch {}

  // 2. Load categories & niches from Vercel/Supabase
  try {
    const res = await fetch(`${API_BASE}/api/vault`);
    if (res.ok) {
      const data = await res.json();
      vaultData.categories = data.categories || [];
      vaultData.niches = data.niches || [];
    }
  } catch {}

  const sel = document.getElementById('catSelect');
  if (vaultData.categories.length) {
    sel.innerHTML = vaultData.categories
      .map(c => `<option value="${c.id}">${c.name}</option>`)
      .join('');
  } else {
    isNewCatMode = true;
    sel.classList.add('hidden');
    document.getElementById('newCatInput').classList.remove('hidden');
    document.getElementById('btnToggleNewCat').textContent = 'Select Existing';
  }

  checkDuplicate();

  document.getElementById('ytUrl').addEventListener('input', checkDuplicate);

  // Toggle New Category vs Existing
  document.getElementById('btnToggleNewCat').addEventListener('click', () => {
    isNewCatMode = !isNewCatMode;
    const newInput = document.getElementById('newCatInput');
    const toggleBtn = document.getElementById('btnToggleNewCat');
    if (isNewCatMode) {
      sel.classList.add('hidden');
      newInput.classList.remove('hidden');
      newInput.focus();
      toggleBtn.textContent = 'Select Existing';
    } else {
      newInput.classList.add('hidden');
      sel.classList.remove('hidden');
      toggleBtn.textContent = '+ New Category';
    }
  });

  // 2-option Monetized / Not Monetized toggle
  document.querySelectorAll('.mon-opt').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mon-opt').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedMon = btn.dataset.val;
    });
  });

  // Enter submits from select or any input
  const form = document.getElementById('quickForm');
  form.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.tagName === 'SELECT') {
      e.preventDefault();
      form.requestSubmit();
    }
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const url = document.getElementById('ytUrl').value.trim();
    if (!url) return;

    if (checkDuplicate()) {
      showStatus('Duplicate link! Already saved in your vault.', false);
      return;
    }

    let categoryId = sel.value;
    if (isNewCatMode) {
      const catName = document.getElementById('newCatInput').value.trim();
      if (!catName) {
        showStatus('Please enter a category name.', false);
        return;
      }
      const existing = vaultData.categories.find(c => c.name.toLowerCase() === catName.toLowerCase());
      if (existing) {
        categoryId = existing.id;
      } else {
        const newCat = { id: 'cat-' + Date.now(), name: catName, color: 'yellow' };
        vaultData.categories.push(newCat);
        categoryId = newCat.id;
      }
    }

    const btnSave = document.getElementById('btnSave');
    const saveText = document.getElementById('saveText');
    btnSave.disabled = true;
    saveText.textContent = 'Auto-fetching & saving...';

    try {
      // 1. Auto-fetch channel stats from Vercel
      let stats = {};
      try {
        const fRes = await fetch(`${API_BASE}/api/fetch-channel`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url })
        });
        if (fRes.ok) stats = await fRes.json();
      } catch {}

      // 2. Build niche object using user's Monetized / Not Monetized choice
      const newNiche = {
        id: 'niche-' + Date.now(),
        link: url,
        categoryId,
        language: document.getElementById('langSelect').value || 'Eng',
        title: stats.title || '',
        avatar: stats.avatar || '',
        addedDate: formatTodayDate(),
        subs: stats.subs || '--',
        videos: stats.videos || '--',
        created: stats.created || '--',
        latestViews: stats.latestViews || '--',
        country: stats.country || '--',
        monetized: selectedMon,
        notes: document.getElementById('notesInput').value.trim(),
        pinned: false,
        done: false
      };

      vaultData.niches.unshift(newNiche);

      // 3. Save to Vercel / Supabase Cloud
      const sRes = await fetch(`${API_BASE}/api/vault`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categories: vaultData.categories, niches: vaultData.niches })
      });
      if (!sRes.ok) throw new Error('Failed to save to Vercel Vault');

      showStatus(`Saved "${newNiche.title || 'Channel'}" (${selectedMon})!`);
      saveText.textContent = '✓ Saved to Vault!';
      setTimeout(() => window.close(), 1100);
    } catch (err) {
      showStatus(err.message, false);
      btnSave.disabled = false;
      saveText.textContent = '✦ Auto-Fetch & Save (Enter)';
    }
  });
});
