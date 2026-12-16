const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3456;
const ROOT_DIR = __dirname;
const DATA_FILE = path.join(ROOT_DIR, 'data.json');

const DEFAULT_DATA = {
  categories: [
    { id: 'cat-japan-invention', name: 'Japan Invention', color: 'gold' },
    { id: 'cat-elon-space', name: 'Elon Musk / Space', color: 'cyan' },
    { id: 'cat-ai-tech', name: 'AI & Future Tech', color: 'emerald' }
  ],
  niches: [
    {
      id: 'niche-seed-1',
      link: 'https://www.youtube.com/@JapanInventionLab',
      title: 'Japan Invention Niche',
      categoryId: 'cat-japan-invention',
      language: 'Eng',
      notes: 'eng to spanish — high retention visual inventions & gadgets',
      addedDate: '16 - Dec - 26',
      subs: '--',
      videos: '--',
      created: '--',
      pinned: true,
      done: false
    },
    {
      id: 'niche-seed-2',
      link: 'https://www.youtube.com/@SpaceXTech',
      title: 'Elon Musk & Space Updates',
      categoryId: 'cat-elon-space',
      language: 'Eng',
      notes: 'eng to spanish — space engineering & Elon Musk news',
      addedDate: '16 - Dec - 26',
      subs: '--',
      videos: '--',
      created: '--',
      pinned: false,
      done: false
    }
  ]
};

function readData() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(DEFAULT_DATA, null, 2), 'utf8');
    return DEFAULT_DATA;
  }
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return DEFAULT_DATA;
  }
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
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

async function fetchViaYouTubeApi(rawUrl, apiKey) {
  const url = new URL(rawUrl.trim());
  const p = url.pathname;
  let channelId = null;
  let handle = null;
  let username = null;
  let videoId = null;

  if (url.hostname.includes('youtu.be')) {
    videoId = p.replace('/', '').split('/')[0];
  } else if (url.searchParams.get('v')) {
    videoId = url.searchParams.get('v');
  } else if (p.startsWith('/shorts/')) {
    videoId = p.split('/')[2];
  } else if (p.startsWith('/channel/')) {
    channelId = p.split('/')[2];
  } else if (p.startsWith('/@')) {
    handle = p.split('/')[1];
  } else if (p.startsWith('/user/')) {
    username = p.split('/')[2];
  } else if (p.startsWith('/c/')) {
    handle = '@' + p.split('/')[2];
  }

  if (videoId && !channelId) {
    const vRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${encodeURIComponent(videoId)}&key=${encodeURIComponent(apiKey)}`
    );
    const vData = await vRes.json();
    if (vData.error) throw new Error(vData.error.message);
    if (!vData.items?.length) throw new Error('Video not found.');
    channelId = vData.items[0].snippet.channelId;
  }

  let queryParam = '';
  if (channelId) queryParam = `id=${encodeURIComponent(channelId)}`;
  else if (handle) queryParam = `forHandle=${encodeURIComponent(handle)}`;
  else if (username) queryParam = `forUsername=${encodeURIComponent(username)}`;
  else throw new Error('Could not detect channel or video ID from URL.');

  const cRes = await fetch(
    `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&${queryParam}&key=${encodeURIComponent(apiKey)}`
  );
  const cData = await cRes.json();
  if (cData.error) throw new Error(cData.error.message);
  if (!cData.items?.length) throw new Error('Channel not found via YouTube API.');

  const ch = cData.items[0];
  return {
    title: ch.snippet.title,
    subs: formatCompactNumber(ch.statistics.subscriberCount),
    videos: formatCompactNumber(ch.statistics.videoCount),
    created: formatChannelCreatedDate(ch.snippet.publishedAt),
    source: 'YouTube Data API v3'
  };
}

function deepFindKey(obj, targetKey) {
  if (!obj || typeof obj !== 'object') return null;
  if (Object.prototype.hasOwnProperty.call(obj, targetKey) && obj[targetKey] != null) {
    return obj[targetKey];
  }
  for (const key of Object.keys(obj)) {
    const res = deepFindKey(obj[key], targetKey);
    if (res !== null) return res;
  }
  return null;
}

async function fetchPublicYouTubeStats(rawUrl) {
  let targetUrl = rawUrl.trim();
  const parsed = new URL(targetUrl);

  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    'Accept-Language': 'en-US,en;q=0.9',
    'Cookie': 'CONSENT=YES+cb.20210328-17-p0.en+FX+417'
  };

  // If it's a video/shorts URL, resolve the channel URL first
  if (
    parsed.hostname.includes('youtu.be') ||
    parsed.searchParams.get('v') ||
    parsed.pathname.startsWith('/shorts/')
  ) {
    const vHtml = await (await fetch(targetUrl, { headers })).text();
    const channelMatch = vHtml.match(/"channelId":"(UC[\w-]+)"/);
    if (channelMatch) {
      targetUrl = `https://www.youtube.com/channel/${channelMatch[1]}/about`;
    }
  } else {
    const cleanPath = parsed.pathname.replace(/\/(videos|shorts|streams|playlists|community|about)\/?$/, '');
    targetUrl = `${parsed.origin}${cleanPath}/about`;
  }

  const res = await fetch(targetUrl, { headers });
  if (!res.ok) throw new Error(`YouTube returned status ${res.status}`);
  const html = await res.text();

  const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/s);
  if (!match) {
    throw new Error('Could not parse channel page. Add a YouTube API key for reliable fetching.');
  }

  const data = JSON.parse(match[1]);

  const title =
    data?.metadata?.channelMetadataRenderer?.title ||
    deepFindKey(data, 'channelMetadataRenderer')?.title ||
    '';

  const aboutModel = deepFindKey(data, 'aboutChannelViewModel');
  let subs = '--';
  let videos = '--';
  let created = '--';

  if (aboutModel) {
    if (aboutModel.subscriberCountText) {
      subs = aboutModel.subscriberCountText.replace(/\s*subscribers?/i, '').trim();
    }
    if (aboutModel.videoCountText) {
      videos = aboutModel.videoCountText.replace(/\s*videos?/i, '').trim();
    }
    if (aboutModel.joinedDateText?.content) {
      created = aboutModel.joinedDateText.content.replace(/^Joined\s+/i, '').trim();
    }
  }

  if (subs === '--') {
    const subText = html.match(/"subscriberCountText":\{"simpleText":"([^"]+)"/);
    if (subText) subs = subText[1].replace(/\s*subscribers?/i, '').trim();
  }

  return {
    title: title || 'YouTube Channel',
    subs,
    videos,
    created,
    source: 'Public YouTube Page'
  };
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 5_000_000) reject(new Error('Payload too large'));
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
  });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://localhost:${PORT}`);

  if (reqUrl.pathname === '/api/vault' && req.method === 'GET') {
    return sendJson(res, 200, readData());
  }

  if (reqUrl.pathname === '/api/vault' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      writeData({
        categories: Array.isArray(body.categories) ? body.categories : DEFAULT_DATA.categories,
        niches: Array.isArray(body.niches) ? body.niches : []
      });
      return sendJson(res, 200, { ok: true });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (reqUrl.pathname === '/api/fetch-channel' && req.method === 'POST') {
    try {
      const { url, apiKey } = await readBody(req);
      if (!url) return sendJson(res, 400, { error: 'URL is required' });
      const stats = apiKey
        ? await fetchViaYouTubeApi(url, apiKey)
        : await fetchPublicYouTubeStats(url);
      return sendJson(res, 200, stats);
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  // Static file serving
  let filePath = reqUrl.pathname === '/' ? '/index.html' : reqUrl.pathname;
  const fullPath = path.join(ROOT_DIR, path.normalize(filePath));
  if (!fullPath.startsWith(ROOT_DIR) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404);
    return res.end('Not found');
  }

  const ext = path.extname(fullPath);
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
});

server.listen(PORT, () => {
  console.log(`YT Niches Vault running at http://localhost:${PORT}`);
});
