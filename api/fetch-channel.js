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

async function fetchPublicYouTubeStats(rawUrl) {
  let targetUrl = rawUrl.trim();
  const parsed = new URL(targetUrl);

  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    'Accept-Language': 'en-US,en;q=0.9',
    'Cookie': 'CONSENT=YES+cb.20210328-17-p0.en+FX+417'
  };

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

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    const { url, apiKey } = req.body || {};
    if (!url) return res.status(400).json({ error: 'URL is required' });
    const stats = apiKey
      ? await fetchViaYouTubeApi(url, apiKey)
      : await fetchPublicYouTubeStats(url);
    return res.status(200).json(stats);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
};
