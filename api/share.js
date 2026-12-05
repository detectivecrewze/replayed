const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const idPattern = /^replay-[a-f0-9]{16}$/;

export async function GET(request) {
  const url = new URL(request.url);
  const id = url.searchParams.get('id');
  if (!idPattern.test(id || '')) return new Response('Gift tidak ditemukan.', { status: 404 });
  const api = (process.env.US_REPLAYED_API_ORIGIN || 'https://api-us.for-you-always.my.id').replace(/\/$/, '');
  let gift;
  try {
    const response = await fetch(`${api}/public/${id}`, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return new Response('Gift belum diterbitkan.', { status: 404 });
    gift = await response.json();
  } catch { return new Response('Gift sementara belum dapat dibuka.', { status: 503 }); }
  const title = `${gift.to || 'For you'} — Us, Replayed`;
  const description = `A little replay from ${gift.from || 'someone special'}, made just for ${gift.to || 'you'}.`;
  const image = new URL(gift.cover, `${url.origin}/`).href;
  const shareUrl = `${url.origin}/${id}`;
  const destination = `/?gift=${encodeURIComponent(id)}`;
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title><meta name="description" content="${escape(description)}"><meta property="og:type" content="website"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}"><meta property="og:image" content="${escape(image)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:url" content="${escape(shareUrl)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${escape(title)}"><meta name="twitter:image" content="${escape(image)}"><meta http-equiv="refresh" content="0;url=${escape(destination)}"><script>location.replace(${JSON.stringify(destination)})</script></head><body><a href="${escape(destination)}">Buka gift</a></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60' } });
}
