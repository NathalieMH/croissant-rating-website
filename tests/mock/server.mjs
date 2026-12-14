// Mock GitHub (Git Data API subset) and Google Places (New) for tests. Never talks to the real services.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const PORT = Number(process.env.MOCK_PORT || 8790);
const ROOT = new URL('../../', import.meta.url);
let git;
let raceNext = false;
const google = { autocomplete: 0, details: 0, lastHeaders: null };

const sha = (s) => createHash('sha1').update(s).digest('hex');

function reset() {
  const blobs = new Map();
  const put = (buf) => {
    const s = sha(buf);
    blobs.set(s, buf);
    return s;
  };
  const files = new Map([['data/entries.json', put(readFileSync(new URL('data/entries.json', ROOT)))], ['index.html', put(Buffer.from('<!DOCTYPE html>'))]]);
  const trees = new Map();
  const treeSha = sha(JSON.stringify([...files]));
  trees.set(treeSha, files);
  const commitSha = sha(`init${treeSha}`);
  git = { blobs, trees, commits: new Map([[commitSha, { tree: treeSha, parents: [], message: 'init' }]]), head: commitSha, log: [] };
  google.autocomplete = 0;
  google.details = 0;
}
reset();

function body(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}));
  });
}

function send(res, status, data, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': type });
  res.end(type === 'application/json' ? JSON.stringify(data) : data);
}

function commitFiles(commitSha) {
  return git.trees.get(git.commits.get(commitSha).tree);
}

const SUGGESTIONS = [
  { placeId: 'ChIJkojiBakeryTokyo0001', main: 'Kōji Bakery', secondary: '2-14-5 Jingumae, Shibuya, Tokyo', distance: 80, location: { latitude: 35.6695, longitude: 139.7071 }, address: '2-14-5 Jingumae, Shibuya City, Tokyo 150-0001, Japan' },
  { placeId: 'ChIJkojiGinzaTokyo00002', main: 'Kōji Bakery Ginza', secondary: 'Ginza, Chūō, Tokyo', distance: 4100, location: { latitude: 35.6717, longitude: 139.765 }, address: 'Ginza, Chuo City, Tokyo, Japan' },
  { placeId: 'ChIJnoOsmMatchTokyo0003', main: 'Pan Ya Hidden', secondary: 'Meguro, Tokyo', distance: 3300, location: { latitude: 35.6333, longitude: 139.7156 }, address: 'Meguro, Tokyo, Japan' },
];

async function handleGithub(req, res, path) {
  const m = /^\/github\/repos\/[^/]+\/[^/]+(\/.*)$/.exec(path);
  if (!m) return send(res, 404, { message: 'Not Found' });
  if (req.headers.authorization !== 'Bearer test-token') return send(res, 401, { message: 'Bad credentials' });
  const p = m[1];
  const url = new URL(req.url, 'http://x');
  if (req.method === 'GET' && p === '/git/ref/heads/main') return send(res, 200, { object: { sha: git.head } });
  let mm = /^\/git\/commits\/(\w+)$/.exec(p);
  if (req.method === 'GET' && mm) return send(res, 200, { sha: mm[1], tree: { sha: git.commits.get(mm[1]).tree } });
  mm = /^\/contents\/(.+)$/.exec(p);
  if (req.method === 'GET' && mm) {
    const files = commitFiles(url.searchParams.get('ref') || git.head);
    const s = files.get(decodeURIComponent(mm[1]));
    return s ? send(res, 200, git.blobs.get(s), 'application/octet-stream') : send(res, 404, { message: 'Not Found' });
  }
  if (req.method === 'POST' && p === '/git/blobs') {
    const b = await body(req);
    const buf = Buffer.from(b.content, b.encoding === 'base64' ? 'base64' : 'utf8');
    const s = sha(buf);
    git.blobs.set(s, buf);
    return send(res, 201, { sha: s });
  }
  if (req.method === 'POST' && p === '/git/trees') {
    const b = await body(req);
    const files = new Map(git.trees.get(b.base_tree));
    for (const e of b.tree) {
      if (e.sha === null) {
        if (!files.has(e.path)) return send(res, 422, { message: `path ${e.path} does not exist` });
        files.delete(e.path);
      } else if (e.content !== undefined) {
        const buf = Buffer.from(e.content, 'utf8');
        const s = sha(buf);
        git.blobs.set(s, buf);
        files.set(e.path, s);
      } else files.set(e.path, e.sha);
    }
    const s = sha(JSON.stringify([...files]) + Math.random());
    git.trees.set(s, files);
    return send(res, 201, { sha: s });
  }
  if (req.method === 'POST' && p === '/git/commits') {
    const b = await body(req);
    const s = sha(JSON.stringify(b) + Math.random());
    git.commits.set(s, { tree: b.tree, parents: b.parents, message: b.message });
    return send(res, 201, { sha: s });
  }
  if (req.method === 'PATCH' && p === '/git/refs/heads/main') {
    const b = await body(req);
    if (raceNext) {
      // Simulate another commit landing first (e.g. from a second device).
      raceNext = false;
      const t = git.commits.get(git.head).tree;
      const s = sha(`race${Math.random()}`);
      git.commits.set(s, { tree: t, parents: [git.head], message: 'concurrent change' });
      git.head = s;
      git.log.push({ message: 'concurrent change', added: [], removed: [], changed: [] });
    }
    const c = git.commits.get(b.sha);
    if (!c || c.parents[0] !== git.head) return send(res, 422, { message: 'Update is not a fast forward' });
    const before = commitFiles(git.head);
    const after = git.trees.get(c.tree);
    git.log.push({
      message: c.message,
      added: [...after.keys()].filter((k) => !before.has(k)),
      removed: [...before.keys()].filter((k) => !after.has(k)),
      changed: [...after.keys()].filter((k) => before.has(k) && before.get(k) !== after.get(k)),
    });
    git.head = b.sha;
    return send(res, 200, { object: { sha: b.sha } });
  }
  return send(res, 404, { message: 'Not Found' });
}

async function handleGoogle(req, res, path) {
  google.lastHeaders = { key: req.headers['x-goog-api-key'], fieldMask: req.headers['x-goog-fieldmask'] };
  if (req.headers['x-goog-api-key'] !== 'test-google-key') return send(res, 403, { error: { message: 'bad key' } });
  if (req.method === 'POST' && path === '/google/v1/places:autocomplete') {
    google.autocomplete++;
    const b = await body(req);
    const q = b.input.toLowerCase();
    const hits = SUGGESTIONS.filter((s) => s.main.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').includes(q.normalize('NFKD').replace(/[̀-ͯ]/g, '')) || q.includes('pan'));
    return send(res, 200, { suggestions: hits.map((s) => ({ placePrediction: { placeId: s.placeId, distanceMeters: b.origin ? s.distance : undefined, structuredFormat: { mainText: { text: s.main }, secondaryText: { text: s.secondary } } } })) });
  }
  const m = /^\/google\/v1\/places\/(\w+)$/.exec(path);
  if (req.method === 'GET' && m) {
    google.details++;
    const s = SUGGESTIONS.find((x) => x.placeId === m[1]);
    if (!s) return send(res, 404, { error: { message: 'not found' } });
    return send(res, 200, { id: s.placeId, displayName: { text: s.main }, formattedAddress: s.address, location: s.location });
  }
  return send(res, 404, {});
}

createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path === '/__reset') {
    reset();
    return send(res, 200, { ok: true });
  }
  if (path === '/__race') {
    raceNext = true;
    return send(res, 200, { ok: true });
  }
  if (path === '/__state') {
    const files = commitFiles(git.head);
    return send(res, 200, {
      files: [...files.keys()],
      entries: JSON.parse(git.blobs.get(files.get('data/entries.json')).toString('utf8')),
      log: git.log,
      google: { autocomplete: google.autocomplete, details: google.details, lastHeaders: google.lastHeaders },
    });
  }
  if (path.startsWith('/__file/')) {
    const files = commitFiles(git.head);
    const s = files.get(path.slice('/__file/'.length));
    return s ? send(res, 200, git.blobs.get(s), 'application/octet-stream') : send(res, 404, {});
  }
  if (path.startsWith('/github/')) return handleGithub(req, res, path);
  if (path.startsWith('/google/')) return handleGoogle(req, res, path);
  send(res, 404, {});
}).listen(PORT, () => console.log(`mock on ${PORT}`));
