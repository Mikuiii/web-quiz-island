const site = 'https://mikuiii.github.io';
const stats = 'https://quiz-island-live.openaphid16384.chatgpt.site/v1';
const headers = {
  'Access-Control-Allow-Origin': site,
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff'
};

function error(status) {
  return Response.json({error: status}, {status, headers});
}

export default {
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path !== '/v1' && path !== '/web-quiz-island/v1') return error(404);
    const {method} = request;
    if (method === 'OPTIONS') return new Response(null, {status: 204, headers});
    if (method !== 'GET' && method !== 'POST') return error(405);

    // The original service owns validation, receipts and counters for both routes.
    // Keep the original event IDs and never forward browser headers or query strings.
    const options = {method, redirect: 'error'};
    if (method === 'POST') {
      const origin = request.headers.get('Origin');
      if (origin !== site) return error(403);
      if (Number(request.headers.get('Content-Length')) > 4096) return error(413);
      try {
        const body = await request.text();
        if (body.length > 4096) return error(413);
        const {visitor, events} = JSON.parse(body);
        if (!Array.isArray(events) || events.length > 12) return error(400);
        options.headers = {Origin: origin, 'Content-Type': 'text/plain;charset=UTF-8'};
        options.body = JSON.stringify({
          visitor,
          events: events.map(({id, course, count}) => ({id, course, count}))
        });
      } catch {
        return error(400);
      }
    }

    try {
      const response = await fetch(stats, options);
      if (!response.ok) return error(response.status >= 500 ? 503 : response.status);
      return Response.json(await response.json(), {headers});
    } catch {
      return error(502);
    }
  }
};
