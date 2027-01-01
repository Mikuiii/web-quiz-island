const origin = 'https://mikuiii.github.io';
const limits = {web:260, network:100, os:100, marx:100, java:100};
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const HOUR = 3600000;
const hourOf = ms => Math.floor(ms / HOUR);
const midnight = h => h - (h + 8) % 24;

function json(data, status = 200) {
  return Response.json(data, {status, headers:{
    'Access-Control-Allow-Origin':origin,
    'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers':'content-type',
    'Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff'
  }});
}

function valid(e) {
  return e && typeof e.id === 'string' && /^\d{13}-/.test(e.id) && uuid.test(e.id.slice(14))
    && typeof e.course === 'string' && Object.hasOwn(limits, e.course)
    && Number.isInteger(e.count) && e.count > 0 && e.count <= limits[e.course];
}

function record(db, now, hour, day, {visitor, events}) {
  const receipts = [];
  for (const {id, course, count} of events) {
    const at = Number(id.slice(0, 13));
    if (at >= now - 48 * HOUR && at <= now + 5 * 60000) {
      receipts.push({id, course, count, hour: Math.min(hourOf(at), hour)});
    }
  }

  if (!receipts.length) {
    return db.prepare(`INSERT INTO visitors(id, seen) VALUES (?, ?)
      ON CONFLICT(id) DO UPDATE SET seen = excluded.seen`).bind(visitor, now);
  }

  // Submit the entire batch in one statement. The DB counts only fresh IDs.
  return db.prepare(`INSERT INTO receipts(event, visitor, seen, hour, day, course, answers)
    SELECT value ->> 'id', ?, ?, value ->> 'hour', ?, value ->> 'course', value ->> 'count'
    FROM json_each(?) WHERE true
    ON CONFLICT(event) DO NOTHING`).bind(visitor, now, day, JSON.stringify(receipts));
}

async function stats(db, now, data) {
  const hour = hourOf(now), day = midnight(hour);
  const batch = [];
  if (data) batch.push(record(db, now, hour, day, data));
  batch.push(db.prepare(`SELECT
    (SELECT count(*) FROM visitors WHERE seen >= ?) AS online,
    (SELECT count(*) FROM learners WHERE day = ?) AS learned,
    (SELECT json_group_array(json_array(hour, course, answers)) FROM buckets
      WHERE hour = -1 OR hour BETWEEN ? AND ?) AS counts`)
    .bind(now - 35000, day, hour - 23, hour));

  const results = await db.batch(batch);
  const {online, learned, counts} = results.at(-1).results[0];
  const courses = Object.fromEntries(Object.keys(limits).map(key => [key, {total: 0, today: 0}]));
  const hours = Array(24).fill(0);
  for (const [bucket, course, answers] of JSON.parse(counts)) {
    if (bucket === -1) courses[course].total = answers;
    else {
      hours[bucket - hour + 23] += answers;
      if (bucket >= day) courses[course].today += answers;
    }
  }
  return {now, online, learned, courses, hours};
}

export default {
  async fetch(request, env) {
    if (!['/v1', '/web-quiz-island/v1'].includes(new URL(request.url).pathname)) return json({error:'path'},404);
    if (request.method === 'OPTIONS') return json({});
    let data = null;
    if (request.method === 'POST') {
      if (request.headers.get('Origin') !== origin) return json({error:'origin'},403);
      if (Number(request.headers.get('Content-Length')) > 4096) return json({error:'size'},413);
      try {
        const body = await request.text();
        if (body.length > 4096) return json({error:'size'},413);
        data = JSON.parse(body);
      } catch {}
      if (!data || typeof data.visitor !== 'string' || !uuid.test(data.visitor) ||
          !Array.isArray(data.events) || data.events.length > 12 || !data.events.every(valid)) {
        return json({error:'request'},400);
      }
    } else if (request.method !== 'GET') return json({error:'method'},405);
    try {
      return json(await stats(env.DB, Date.now(), data));
    } catch (error) {
      console.error('Cannot update island counts', error.message);
      return json({error:'unavailable'},503);
    }
  }
};
