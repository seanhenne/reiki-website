// Reiki by Sean Henne: Cloudflare Pages advanced-mode worker (_worker.js).
// In production the deploy script inlines the site files (FILES), image list (MEDIA), headers (H) and
// redirects (REDIRECTS). Here they're stubbed so the logic is readable. MEDIA_KEY comes from a private file
// at build time and is never committed.
const FILES = {};
const MEDIA = new Set();
const H = {};
const REDIRECTS = {};
const MEDIA_ORIGIN = "https://reiki-media.seanjhenne.workers.dev";
const MEDIA_KEY = "REDACTED_SET_AT_BUILD_TIME";
const PROD = true;

function bytes(b64){const s=atob(b64);const u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;}
async function media(request, p, ctx) {
  const cache = caches.default; const ck = new Request(new URL(p, "https://media.cache.reikibyseanhenne.com").toString());
  let r = await cache.match(ck);
  if (!r) {
    const o = await fetch(MEDIA_ORIGIN + p, {headers: {"x-reiki-media": MEDIA_KEY}});
    if (!o.ok) return new Response("Not found", {status: 404, headers: {...H, "Content-Type": "text/plain"}});
    r = new Response(o.body, {status: 200, headers: {"Content-Type": o.headers.get("Content-Type"), "Cache-Control": "public, max-age=14400"}});
    ctx.waitUntil(cache.put(ck, r.clone()));
  }
  const h = new Headers(r.headers); for (const k in H) h.set(k, H[k]); h.set("Cache-Control", PROD ? "public, max-age=14400" : "no-store");
  return new Response(request.method === "HEAD" ? null : r.body, {status: 200, headers: h});
}
async function travelSuggest(request, env, ctx) {
  const headers = {...H, "Content-Type": "application/json", "Cache-Control": "no-store"};
  if (request.method !== "GET") return new Response(JSON.stringify({error:"method"}), {status:405, headers});
  const ip = request.headers.get("CF-Connecting-IP") || request.headers.get("CF-Connecting-IPv6") || "unknown";
  const now = Date.now();
  if (!globalThis.__travelSuggestHits) globalThis.__travelSuggestHits = new Map();
  const hits = globalThis.__travelSuggestHits;
  let rec = hits.get(ip);
  if (!rec || now - rec.start > 60000) rec = {start: now, n: 0};
  rec.n++;
  hits.set(ip, rec);
  if (hits.size > 4000) {
    for (const [k, v] of hits) { if (now - v.start > 60000) hits.delete(k); }
  }
  if (rec.n > 30) return new Response(JSON.stringify({error:"rate", suggestions:[]}), {status:429, headers});
  const u = new URL(request.url);
  const q = (u.searchParams.get("q") || "").trim();
  if (q.length < 3) return new Response(JSON.stringify({suggestions:[]}), {status:200, headers});
  const norm = q.toLowerCase();
  const cacheKey = new Request("https://travel-suggest.internal/?v=2&q=" + encodeURIComponent(norm));
  const cache = caches.default;
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  // Public SWFL bias (downtown Sarasota area), not a private address.
  const biasLat = 27.3364, biasLon = -82.5307;
  let pq = q.split(".").join(" ");
  while (pq.indexOf("  ") >= 0) pq = pq.replace("  ", " ");
  pq = pq.trim();
  if (pq.toLowerCase().indexOf("florida") < 0) pq = pq + ", Florida";
  const photon = "https://photon.komoot.io/api/?limit=6&lang=en&lat=" + biasLat + "&lon=" + biasLon + "&q=" + encodeURIComponent(pq);
  const pr = await fetch(photon, {headers: {"Accept":"application/json","User-Agent":"ReikiBySeanHenneTravel/1.0 (reikibyseanhenne@gmail.com)"}});
  if (!pr.ok) return new Response(JSON.stringify({suggestions:[]}), {status:200, headers});
  const pd = await pr.json();
  const features = (pd && pd.features) || [];
  const suggestions = [];
  for (const f of features) {
    const c = f.geometry && f.geometry.coordinates;
    const props = f.properties || {};
    if (!c || c.length < 2) continue;
    const lon = parseFloat(c[0]), lat = parseFloat(c[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const parts = [];
    if (props.housenumber && props.street) parts.push(props.housenumber + " " + props.street);
    else if (props.name) parts.push(props.name);
    else if (props.street) parts.push(props.street);
    const city = props.city || props.town || props.village || props.county;
    const loc = [city, props.state, props.postcode].filter(Boolean);
    const label = parts.concat(loc).join(", ");
    if (!label) continue;
    suggestions.push({label, lat, lon});
  }
  const body = JSON.stringify({suggestions});
  const respHeaders = {...headers, "Cache-Control": suggestions.length ? "public, max-age=3600" : "no-store"};
  const resp = new Response(body, {status:200, headers: respHeaders});
  if (suggestions.length) {
    if (ctx && ctx.waitUntil) ctx.waitUntil(cache.put(cacheKey, resp.clone()));
    else await cache.put(cacheKey, resp.clone());
  }
  return new Response(body, {status:200, headers: respHeaders});
}

async function travelLookup(request, env) {
  const headers = {...H, "Content-Type": "application/json", "Cache-Control": "no-store"};
  const fallback = (reason) => new Response(JSON.stringify({fallback:true, reason}), {status:200, headers});
  try {
    const raw = env && env.HOME_ORIGIN;
    if (!raw || typeof raw !== "string") return fallback(!env ? "no-env" : (raw ? "origin-type" : "no-origin"));
    const parts = raw.split(",").map(s => parseFloat(String(s).trim()));
    if (parts.length !== 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) return fallback("bad-origin");
    const olat = parts[0], olon = parts[1];
    let body = {};
    if (request.method === "POST") {
      const text = await request.text();
      if (text) body = JSON.parse(text);
    } else if (request.method === "GET") {
      const u = new URL(request.url);
      body = { q: u.searchParams.get("q") || undefined, lat: u.searchParams.get("lat"), lon: u.searchParams.get("lon") };
    } else return new Response(JSON.stringify({error:"method"}), {status:405, headers});
    let lat = body.lat == null || body.lat === "" ? NaN : parseFloat(body.lat);
    let lon = body.lon == null || body.lon === "" ? NaN : parseFloat(body.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      const q = (body.q || "").trim();
      if (!q) return fallback("no-dest");
      const query = q.toLowerCase().includes("florida") ? q : q + ", Florida";
      let found = null;
      const ph = await fetch("https://photon.komoot.io/api/?limit=1&lang=en&lat=27.3364&lon=-82.5307&q=" + encodeURIComponent(query), {headers: {"Accept":"application/json","User-Agent":"ReikiBySeanHenneTravel/1.0 (reikibyseanhenne@gmail.com)"}});
      if (ph.ok) {
        const pd = await ph.json();
        const c = pd && pd.features && pd.features[0] && pd.features[0].geometry && pd.features[0].geometry.coordinates;
        if (c && c.length >= 2) found = {lon: parseFloat(c[0]), lat: parseFloat(c[1])};
      }
      if (!found || !Number.isFinite(found.lat) || !Number.isFinite(found.lon)) return fallback("geocode");
      lat = found.lat; lon = found.lon;
    }
    const path = olon + "," + olat + ";" + lon + "," + lat + "?overview=false";
    const ua = {"User-Agent":"ReikiBySeanHenneTravel/1.0 (reikibyseanhenne@gmail.com)","Accept":"application/json"};
    const osrmUrls = [
      "https://router.project-osrm.org/route/v1/driving/" + path,
      "https://routing.openstreetmap.de/routed-car/route/v1/driving/" + path
    ];
    let osrm = null, lastStatus = 0;
    for (const ou of osrmUrls) {
      osrm = await fetch(ou, {headers: ua});
      lastStatus = osrm.status;
      if (osrm.ok) break;
    }
    if (!osrm || !osrm.ok) return fallback("osrm-http-" + lastStatus);
    const od = await osrm.json();
    const sec = od && od.routes && od.routes[0] && od.routes[0].duration;
    if (typeof sec !== "number") return fallback("osrm");
    const minutes = Math.round(sec / 60);
    const tier = sec <= 45 * 60 ? "near" : "far";
    return new Response(JSON.stringify({minutes, tier}), {status:200, headers});
  } catch (e) {
    return fallback("error");
  }
}
export default { async fetch(request, env, ctx) {
  const url = new URL(request.url);
  if (PROD && url.hostname === "www.reikibyseanhenne.com") { url.hostname = "reikibyseanhenne.com"; return Response.redirect(url.toString(), 301); }
  let p = decodeURIComponent(url.pathname);
  if (p === "/api/travel/suggest" || p === "/api/travel/suggest/") return travelSuggest(request, env, ctx);
  if (p === "/api/travel" || p === "/api/travel/") return travelLookup(request, env);
  if (REDIRECTS[p]) return new Response(null,{status:REDIRECTS[p][1],headers:{...H,Location:REDIRECTS[p][0]}});
  if (p === "/index.html") return new Response(null,{status:301,headers:{...H,Location:"/"}});
  if (MEDIA.has(p)) return media(request, p, ctx);
  if (p.endsWith("/")) p += "index.html";
  if (!FILES[p] && FILES[p + "/index.html"]) return new Response(null,{status:301,headers:{...H,Location:url.pathname+"/"}});
  const f = FILES[p];
  if (!f) return new Response("Not found",{status:404,headers:{...H,"Content-Type":"text/plain"}});
  const hashed = /\.[a-f0-9]{8}\.(css|js)$/.test(p);
  const cc = PROD ? (f.ct.startsWith("image/") || hashed ? "public, max-age=31536000, immutable" : "public, max-age=0, must-revalidate") : "no-store";
  if (f.gz) return new Response(new Response(bytes(f.gz)).body.pipeThrough(new DecompressionStream("gzip")),{status:200,headers:{...H,"Content-Type":f.ct,"Cache-Control":cc}});
  return new Response(bytes(f.b64),{status:200,headers:{...H,"Content-Type":f.ct,"Cache-Control":cc}});
} };
