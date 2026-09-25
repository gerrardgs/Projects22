// Sitemap reader tolerant of the non-standard lenteratoday.com layout, where child sitemaps
// are listed as <url><loc>...xml</loc></url> inside a <urlset> instead of a <sitemapindex>.

export function extractLocs(xml) {
  const locs = [];
  const re = /<loc>\s*([^<\s]+)\s*<\/loc>/g;
  let m;
  while ((m = re.exec(xml))) locs.push(decodeXml(m[1]));
  return locs;
}

function decodeXml(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

export function isSitemapUrl(url) {
  return /\.xml(\.gz)?$/i.test(new URL(url).pathname);
}

// Walks the sitemap tree breadth-first. Returns deduplicated page URLs in discovery order.
export async function collectUrls(rootUrl, { fetchText, onSitemap = () => {}, maxSitemaps = 5000 }) {
  const pages = new Set();
  const seenSitemaps = new Set();
  const queue = [rootUrl];
  while (queue.length) {
    const sm = queue.shift();
    if (seenSitemaps.has(sm)) continue;
    if (seenSitemaps.size >= maxSitemaps) throw new Error(`more than ${maxSitemaps} sitemaps`);
    seenSitemaps.add(sm);
    const xml = await fetchText(sm);
    onSitemap(sm, seenSitemaps.size);
    for (const loc of extractLocs(xml)) {
      if (isSitemapUrl(loc)) queue.push(loc);
      else pages.add(loc);
    }
  }
  return { pages: [...pages], sitemaps: [...seenSitemaps] };
}
