import axios from 'axios';

const BASE = 'https://www.pinterest.com';
const UA =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36 Edg/133.0.0.0';

let cookieCache = { value: null, at: 0 };
const COOKIE_TTL = 10 * 60 * 1000;

async function getCookies() {
    if (cookieCache.value && Date.now() - cookieCache.at < COOKIE_TTL) return cookieCache.value;
    try {
        const res = await axios.get(`${BASE}/csrf_error/`, {
            timeout: 10000,
            headers: { 'User-Agent': UA },
            validateStatus: () => true,
        });
        const set = res.headers['set-cookie'];
        if (set && set.length) {
            const value = set.map((c) => c.split(';')[0].trim()).join('; ');
            cookieCache = { value, at: Date.now() };
            return value;
        }
    } catch (e) {
        console.error('[pinterest] gagal ambil cookie:', e.message);
    }
    return null;
}

const clip = (s, n) => {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
};

async function searchPinterest(query, limit = 10) {
    query = String(query || '').trim();
    if (!query) throw new Error('Kata kunci Pinterest kosong');
    limit = Math.min(Math.max(parseInt(limit) || 10, 1), 10);

    const cookie = await getCookies();
    const headers = {
        accept: 'application/json, text/javascript, */*, q=0.01',
        'accept-language': 'en-US,en;q=0.9',
        dnt: '1',
        referer: `${BASE}/`,
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'same-origin',
        'user-agent': UA,
        'x-app-version': 'c056fb7',
        'x-pinterest-appstate': 'active',
        'x-pinterest-pws-handler': 'www/[username]/[slug].js',
        'x-pinterest-source-url': '/hargr003/cat-pictures/',
        'x-requested-with': 'XMLHttpRequest',
    };
    if (cookie) headers.cookie = cookie;

    const params = {
        source_url: `/search/pins/?q=${encodeURIComponent(query)}`,
        data: JSON.stringify({
            options: { isPrefetch: false, query, scope: 'pins', no_fetch_context_on_resource: false },
            context: {},
        }),
        _: Date.now(),
    };

    let data;
    try {
        ({ data } = await axios.get(`${BASE}/resource/BaseSearchResource/get/`, { headers, params, timeout: 20000 }));
    } catch (e) {
        const status = e.response?.status;
        throw new Error(`Pinterest tidak bisa diakses${status ? ` (HTTP ${status})` : ''}: ${e.message}`);
    }

    const raw = data?.resource_response?.data?.results;
    if (!Array.isArray(raw)) throw new Error('Format respons Pinterest berubah / tidak dikenali');

    const seen = new Set();
    const out = [];
    for (const r of raw) {
        const orig = r?.images?.orig?.url;
        if (!orig || r.is_promoted || r.promoter || seen.has(orig)) continue;
        seen.add(orig);
        out.push({
            title: clip(r.grid_title || r.title || r.description || query, 80),
            author: r.pinner?.full_name || r.pinner?.username || '',
            image: orig,
            thumb: r.images['736x']?.url || r.images['474x']?.url || orig,
            source: `https://id.pinterest.com/pin/${r.id}`,
        });
        if (out.length >= limit) break;
    }
    return out;
}

const UA_BING = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36';

const decode = (s) =>
    String(s)
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');

const clipBing = (s, n) => {
    s = String(s || '').replace(/[]/g, '').replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
};

function parseBingImages(html, query, limit) {
    const out = [];
    const seen = new Set();
    const re = /class="iusc"[^>]*?\sm="([^"]+)"/g;
    let m;
    while ((m = re.exec(String(html || '')))) {
        let j;
        try {
            j = JSON.parse(decode(m[1]));
        } catch {
            continue;
        }
        const image = j.murl;
        if (!image || !/^https?:\/\//i.test(image) || seen.has(image)) continue;
        seen.add(image);
        out.push({
            title: clipBing(j.t || j.desc || query, 80),
            author: '',
            image,
            thumb: /^https?:\/\//i.test(j.turl || '') ? j.turl : image,
            source: /^https?:\/\//i.test(j.purl || '') ? j.purl : image,
        });
        if (out.length >= limit) break;
    }
    return out;
}

async function searchBing(query, limit) {
    let res;
    try {
        res = await axios.get('https://www.bing.com/images/async', {
            params: { q: query, first: 0, count: Math.min(limit * 3, 35), mmasync: 1, adlt: 'strict' },
            headers: { 'User-Agent': UA_BING, 'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8', Cookie: 'SRCHHPGUSR=ADLT=STRICT' },
            timeout: 20000,
            validateStatus: () => true,
        });
    } catch (e) {
        throw new Error(`Bing tidak bisa diakses: ${e.message}`);
    }
    if (res.status >= 400) throw new Error(`Bing HTTP ${res.status}`);
    return parseBingImages(res.data, query, limit);
}

async function searchImages(query, limit = 10) {
    let pinErr = '';
    try {
        const r = await searchPinterest(query, limit);
        if (r.length) return { provider: 'pinterest', results: r };
        pinErr = 'Pinterest tidak mengembalikan hasil';
    } catch (e) {
        pinErr = e.message;
    }
    console.log(`[IMG] Pinterest gagal (${pinErr}), mencoba Bing`);
    try {
        const r = await searchBing(query, limit);
        if (r.length) return { provider: 'bing', results: r };
        throw new Error('Bing tidak mengembalikan hasil');
    } catch (e) {
        throw new Error(`Pencarian gambar gagal. Pinterest: ${pinErr}. Bing: ${e.message}`);
    }
}

const UA_BROWSER_PIN =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

const decodeEntitiesPin = (s) =>
    s
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#0?39;|&#x27;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>');

const MAX_IMAGE_BYTES_PIN = 12 * 1024 * 1024;

async function getOgImagePin(pageUrl) {
    const res = await axios.get(pageUrl, {
        headers: { 'User-Agent': UA_BROWSER_PIN },
        timeout: 10000,
        maxRedirects: 5,
        maxContentLength: 2 * 1024 * 1024,
        validateStatus: () => true,
        responseType: 'text',
    });
    if (res.status >= 400) throw new Error(`halaman membalas ${res.status}`);
    const html = String(res.data);
    const a = html.match(/<meta[^>]+(?:property|name)=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i);
    const b = html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:image["']/i);
    const found = (a || b || [])[1];
    if (!found) throw new Error('gambar (og:image) tidak ditemukan di halaman');
    return new URL(decodeEntitiesPin(found), pageUrl).href;
}

function sniffImagePin(buf) {
    if (buf.length > 8 && buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
    if (buf.length > 8 && buf.slice(1, 4).toString() === 'PNG') return 'image/png';
    if (buf.length > 12 && buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'image/webp';
    if (buf.length > 6 && buf.slice(0, 3).toString() === 'GIF') return 'image/gif';
    return null;
}

async function fetchImage(rawUrl) {
    const url = String(rawUrl || '').trim();
    if (!/^https?:\/\//i.test(url)) throw new Error('URL gambar tidak valid');
    const get = (u) =>
        axios.get(u, {
            headers: { 'User-Agent': UA_BROWSER_PIN, Referer: new URL(u).origin + '/' },
            timeout: 20000,
            maxRedirects: 5,
            maxContentLength: MAX_IMAGE_BYTES_PIN,
            responseType: 'arraybuffer',
            validateStatus: () => true,
        });

    let res = await get(url);
    let ctype = String(res.headers['content-type'] || '');
    if (res.status < 400 && /text\/html/i.test(ctype)) {
        const imgUrl = await getOgImagePin(url);
        res = await get(imgUrl);
        ctype = String(res.headers['content-type'] || '');
    }
    if (res.status >= 400) throw new Error(`gagal mengunduh gambar (${res.status})`);
    const buffer = Buffer.from(res.data);
    const mime = ctype.split(';')[0].trim() || sniffImagePin(buffer);
    if (!/^image\//i.test(mime || '') && !sniffImagePin(buffer)) throw new Error('URL itu bukan gambar');
    return { buffer, mime: sniffImagePin(buffer) || mime };
}

export { searchPinterest, searchImages, fetchImage };
