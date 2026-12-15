"""Zero-dependency PWA assets: PNG icons, Web App Manifest, and Service Worker."""

import json
import struct
import zlib


# Only for importing pre-rename data on an existing origin and retiring its caches.
LEGACY_PREFIX = "ordered-quran-"
APP_PREFIX = "quran-chrono-"


def storage_migration_script() -> str:
    """Copy old preferences once, before language, fonts and progress are read."""
    return (
        "(function(){try{var s=localStorage,"
        f"old='{LEGACY_PREFIX}',prefix='{APP_PREFIX}',"
        "done=prefix+'migration-v1';"
        "if(s.getItem(done))return;"
        "var keys=Object.keys(s).filter(function(k){return k.startsWith(old);});"
        "if(!keys.length)return;"
        "keys.forEach(function(k){var next=prefix+k.slice(old.length);"
        "if(s.getItem(next)===null)s.setItem(next,s.getItem(k));});"
        "s.setItem(done,'1');}catch(_){}})();"
    )


def _png_chunk(kind: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(kind + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", crc)


def render_app_icon_png(size: int, maskable: bool = False) -> bytes:
    """Render a crisp القرآن المرتّب emblem (green badge + open book) as an RGBA PNG."""
    bg = (0x23, 0x4A, 0x3A, 255)
    paper = (0xFF, 0xFD, 0xF5, 255)
    line = (0x23, 0x4A, 0x3A, 255)
    clear = (0, 0, 0, 0)

    radius = 0.0 if maskable else size * 0.22
    pad = 0.24 if maskable else 0.17
    left = size * pad
    right = size * (1.0 - pad)
    top = size * (pad + 0.04)
    bottom = size * (1.0 - pad - 0.04)
    mid = size * 0.50
    spine_half = max(1.0, size * 0.020)
    stroke_half = max(1.0, size * 0.016)
    book_h = bottom - top
    bar_ys = (top + book_h * 0.27, top + book_h * 0.50, top + book_h * 0.73)
    inner_margin = (right - left) * 0.11

    rows = []
    for y in range(size):
        row = bytearray([0])  # filter type 0
        py = y + 0.5
        for x in range(size):
            px = x + 0.5
            if radius > 0.0:
                dx = max(0.0, max(radius - px, px - (size - radius)))
                dy = max(0.0, max(radius - py, py - (size - radius)))
                if dx * dx + dy * dy > radius * radius:
                    row.extend(clear)
                    continue

            if left <= px <= right and top <= py <= bottom:
                if abs(px - mid) <= spine_half:
                    row.extend(line)
                elif any(abs(py - by) <= stroke_half for by in bar_ys) and (
                    (left + inner_margin <= px <= mid - inner_margin * 0.85)
                    or (mid + inner_margin * 0.85 <= px <= right - inner_margin)
                ):
                    row.extend(line)
                else:
                    row.extend(paper)
            else:
                row.extend(bg)
        rows.append(bytes(row))

    raw = b"".join(rows)
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + _png_chunk(b"IHDR", ihdr)
        + _png_chunk(b"IDAT", zlib.compress(raw, level=9))
        + _png_chunk(b"IEND", b"")
    )


def render_andalus_ornaments() -> dict:
    """Return lightweight pure-SVG calligraphic ayah parenthesis (mirrored via CSS ::before/::after)."""
    palettes = {
        "": {
            "green": "#234a3a",
            "gold": "#a68236",
        },
        "-dark": {
            "green": "#7eaef5",
            "gold": "#c9b27a",
        },
    }
    assets = {}
    for suffix, p in palettes.items():
        # Single right-side calligraphic bracket curving outward to the right; CSS mirrors it on ::after
        # so 1-, 2-, and 3-digit verse numbers never stretch or overlap the ornament.
        ayah_svg = (
            '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="36" viewBox="0 0 14 36">'
            f'<path d="M2 3.5 C10.6 10.5 10.6 25.5 2 32.5 C6.3 25.5 6.6 10.5 2 3.5 Z" '
            f'fill="{p["green"]}" fill-opacity="0.9"/>'
            f'<path d="M4.4 6.8 C12.1 12.2 12.1 23.8 4.4 29.2" fill="none" '
            f'stroke="{p["gold"]}" stroke-width="1.25" stroke-linecap="round"/>'
            f'<circle cx="11.8" cy="18" r="1.4" fill="{p["gold"]}"/>'
            "</svg>\n"
        )
        assets[f"ornament-ayah{suffix}.svg"] = ayah_svg.encode("utf-8")
    return assets


def build_manifest(book_title: str) -> bytes:
    payload = {
        "name": book_title,
        "short_name": book_title,
        "description": "قراءة القرآن في القرآن المرتّب وفق ترتيب النزول بالصفحات أو بالتمرير المتواصل دون اتصال.",
        "lang": "ar",
        "dir": "rtl",
        "start_url": "./index.html",
        "scope": "./",
        "display": "standalone",
        "background_color": "#ecefe9",
        "theme_color": "#234a3a",
        "icons": [
            {"src": "assets/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
            {"src": "assets/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
            {"src": "assets/icon-512-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
            {"src": "assets/favicon.svg", "sizes": "any", "type": "image/svg+xml"},
        ],
    }
    return (json.dumps(payload, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def build_service_worker(cache_name: str, precache_urls: list, offline_urls: list) -> bytes:
    precache_json = json.dumps(precache_urls, ensure_ascii=False)
    offline_json = json.dumps(offline_urls, ensure_ascii=False)
    sw = f'''/* القرآن المرتّب Offline Service Worker */
const CACHE_NAME = {json.dumps(cache_name)};
const PRECACHE_URLS = {precache_json};
const OFFLINE_URLS = {offline_json};

self.addEventListener("install", event => {{
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
}});

self.addEventListener("activate", event => {{
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => (key.startsWith("{APP_PREFIX}") || key.startsWith("{LEGACY_PREFIX}")) && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
}});

self.addEventListener("fetch", event => {{
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isImmutable = url.pathname.includes("/assets/") || url.pathname.includes("/data/");
  if (isImmutable) {{
    event.respondWith(
      caches.match(req).then(cached => {{
        if (cached) return cached;
        return fetch(req).then(response => {{
          if (response.ok) {{
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
          }}
          return response;
        }});
      }})
    );
    return;
  }}

  event.respondWith(
    fetch(req)
      .then(response => {{
        if (response.ok) {{
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
        }}
        return response;
      }})
      .catch(async () => {{
        // Reader query options (view, order, riwaya) use the same static HTML.
        const cached = await caches.match(req, {{ ignoreSearch: true }});
        if (cached) return cached;
        // Offline fallback for uncached static page: route seamlessly to virtualized scroll at that Thomon.
        const pageMatch = /\\/pages\\/(\\d+)\\.html$/.exec(url.pathname);
        if (pageMatch) {{
          const target = new URL(`scroll.html#thomon-${{pageMatch[1]}}`, self.registration.scope);
          if (url.searchParams.get("riwaya") === "warsh") target.searchParams.set("riwaya", "warsh");
          return Response.redirect(target.href, 302);
        }}
        return caches.match("./index.html");
      }})
  );
}});

self.addEventListener("message", event => {{
  if (event.data?.type !== "CACHE_OFFLINE") return;
  const clientId = event.source?.id;
  event.waitUntil((async () => {{
    const cache = await caches.open(CACHE_NAME);
    const total = OFFLINE_URLS.length;
    let done = 0;
    const notify = async payload => {{
      const client = clientId ? await self.clients.get(clientId) : null;
      if (client) client.postMessage(payload);
    }};
    try {{
      const batchSize = 6;
      for (let i = 0; i < total; i += batchSize) {{
        const batch = OFFLINE_URLS.slice(i, i + batchSize);
        await Promise.all(batch.map(async url => {{
          const hit = await cache.match(url);
          if (!hit) {{
            const res = await fetch(url);
            if (!res.ok) throw new Error(`HTTP ${{res.status}}`);
            await cache.put(url, res);
          }}
          done += 1;
        }}));
        await notify({{ type: "OFFLINE_PROGRESS", done, total }});
      }}
      await notify({{ type: "OFFLINE_DONE", total }});
    }} catch (err) {{
      await notify({{ type: "OFFLINE_ERROR", message: String(err) }});
    }}
  }})());
}});
'''
    return sw.encode("utf-8")
