function parseSubsCount(str) {
  if (!str || str === '--') return -1;
  const clean = String(str).replace(/,/g, '').trim().toUpperCase();
  const num = parseFloat(clean);
  if (isNaN(num)) return -1;
  if (clean.endsWith('B')) return num * 1_000_000_000;
  if (clean.endsWith('M')) return num * 1_000_000;
  if (clean.endsWith('K')) return num * 1_000;
  return num;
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
    avatar: ch.snippet.thumbnails?.default?.url || ch.snippet.thumbnails?.medium?.url || '',
    country: ch.snippet.country || '--',
    latestViews: '--',
    monetized: '--',
    source: 'YouTube Data API v3'
  };
}

async function fetchPublicYouTubeStats(rawUrl) {
  let baseChannelUrl = rawUrl.trim();
  const parsed = new URL(baseChannelUrl);

  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    'Accept-Language': 'en-US,en;q=0.9',
    'Cookie': 'CONSENT=YES+cb.20210328-17-p0.en+FX+417'
  };

  let initialVideoId = null;

  if (
    parsed.hostname.includes('youtu.be') ||
    parsed.searchParams.get('v') ||
    parsed.pathname.startsWith('/shorts/')
  ) {
    initialVideoId = parsed.hostname.includes('youtu.be')
      ? parsed.pathname.replace('/', '').split('/')[0]
      : parsed.searchParams.get('v') || parsed.pathname.split('/')[2];
    const vHtml = await (await fetch(baseChannelUrl, { headers })).text();
    const channelMatch = vHtml.match(/"channelId":"(UC[\w-]+)"/);
    if (channelMatch) {
      baseChannelUrl = `https://www.youtube.com/channel/${channelMatch[1]}`;
    }
  } else {
    const cleanPath = parsed.pathname.replace(/\/(videos|shorts|streams|playlists|community|about)\/?$/, '');
    baseChannelUrl = `${parsed.origin}${cleanPath}`;
  }

  // Fetch /about and /videos in parallel
  const [aboutRes, videosRes] = await Promise.all([
    fetch(`${baseChannelUrl}/about`, { headers }),
    fetch(`${baseChannelUrl}/videos`, { headers }).catch(() => null)
  ]);

  if (!aboutRes.ok) throw new Error(`YouTube returned status ${aboutRes.status}`);
  const html = await aboutRes.text();

  const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/s);
  if (!match) {
    throw new Error('Could not parse channel page.');
  }

  const data = JSON.parse(match[1]);
  const meta = data?.metadata?.channelMetadataRenderer || deepFindKey(data, 'channelMetadataRenderer') || {};
  const title = meta.title || '';
  const avatarMatch = html.match(/"avatar":\{"thumbnails":\[\{"url":"([^"]+)"/);
  const avatar = meta.avatar?.thumbnails?.[0]?.url || avatarMatch?.[1] || '';

  const aboutModel = deepFindKey(data, 'aboutChannelViewModel');
  let subs = '--';
  let videos = '--';
  let created = '--';
  let country = '--';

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
    if (aboutModel.country) {
      country = aboutModel.country;
    }
  }

  if (subs === '--') {
    const subText = html.match(/"subscriberCountText":\{"simpleText":"([^"]+)"/);
    if (subText) subs = subText[1].replace(/\s*subscribers?/i, '').trim();
  }
  if (country === '--') {
    const cMatch = html.match(/"country":"([^"]+)"/);
    if (cMatch) country = cMatch[1];
  }

  // Extract latest video views & ID for monetization check
  let latestViews = '--';
  let latestVideoId = initialVideoId;
  if (videosRes && videosRes.ok) {
    const vHtml = await videosRes.text();
    const vidMatch = vHtml.match(/"videoId":"([\w-]{11})"/);
    if (!latestVideoId && vidMatch) latestVideoId = vidMatch[1];
    const viewsMatch =
      vHtml.match(/"viewCountText":\{"simpleText":"([^"]+)"/) ||
      vHtml.match(/"shortViewCountText":\{[\s\S]{0,200}?"simpleText":"([^"]+)"/);
    if (viewsMatch) {
      latestViews = viewsMatch[1].replace(/\s*views?/i, '').trim();
    }
  }

  // Reliable RSS fallback for latestVideoId & latestViews (works on Vercel/AWS IPs)
  if (!latestVideoId || latestViews === '--') {
    const cidMatch =
      baseChannelUrl.match(/\/channel\/(UC[\w-]+)/) ||
      html.match(/"externalId":"(UC[\w-]+)"/) ||
      html.match(/"channelId":"(UC[\w-]+)"/);
    if (cidMatch) {
      try {
        const rssRes = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${cidMatch[1]}`);
        if (rssRes.ok) {
          const xml = await rssRes.text();
          if (!latestVideoId) {
            const rssVid = xml.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/);
            if (rssVid) latestVideoId = rssVid[1];
          }
          if (latestViews === '--') {
            const rssViews = xml.match(/<media:statistics views="(\d+)"/);
            if (rssViews) latestViews = formatCompactNumber(rssViews[1]);
          }
        }
      } catch {
        // Ignore RSS errors
      }
    }
  }

  // Check monetization signals & viewCount on latest video watch page
  let monetized = '--';
  const subsNumeric = parseSubsCount(subs);
  if (subsNumeric >= 0 && subsNumeric < 1000) {
    monetized = 'Not Monetized';
  }
  if (latestVideoId) {
    try {
      const wHtml = await (await fetch(`https://www.youtube.com/watch?v=${latestVideoId}`, { headers })).text();
      if (latestViews === '--') {
        const vcMatch = wHtml.match(/"viewCount":"(\d+)"/);
        if (vcMatch) latestViews = formatCompactNumber(vcMatch[1]);
      }
      if (monetized !== 'Not Monetized') {
        const monFlag =
          wHtml.match(/"is_monetization_enabled","value":"(true|false)"/) ||
          wHtml.match(/"key":"is_monetization_enabled","value":"(true|false)"/);
        const ytAdMatch = wHtml.match(/"key":"yt_ad","value":"(0|1)"/);

        if (monFlag) {
          monetized = monFlag[1] === 'true' ? 'Monetized' : 'Not Monetized';
        } else if (ytAdMatch?.[1] === '1' || wHtml.includes('"adPlacements"') || wHtml.includes('"playerAds"') || wHtml.includes('"adSlots"')) {
          monetized = 'Monetized';
        } else if (ytAdMatch?.[1] === '0') {
          monetized = 'No Ads';
        } else {
          monetized = '--';
        }
      }
    } catch {
      if (monetized !== 'Not Monetized') monetized = '--';
    }
  }

  return {
    title: title || 'YouTube Channel',
    subs,
    videos,
    created,
    avatar,
    country,
    latestViews,
    monetized,
    source: 'Public YouTube Page'
  };
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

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
