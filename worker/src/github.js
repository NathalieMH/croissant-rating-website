// Reads and writes the repository with the Git Data API. Each change, with its photos and any
// deleted photos, is exactly one commit. If the branch moved meanwhile, re-read, re-apply, retry.
import { validateDoc } from '../../assets/js/shared/model.js';
import { HttpError } from './util.js';

/** Commits are public: without this, GitHub would sign them with the token owner's name and e-mail. */
const SIGNATURE = { name: 'NathalieMH', email: '25570965+NathalieMH@users.noreply.github.com' };
const ENTRIES = 'data/entries.json';
const MAX_ATTEMPTS = 3;

async function gh(env, path, init = {}) {
  const base = env.GITHUB_API || 'https://api.github.com';
  const res = await fetch(`${base}/repos/${env.GITHUB_REPO}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: init.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'bic-gatekeeper',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  return res;
}

async function ghJson(env, path, init) {
  const res = await gh(env, path, init);
  if (!res.ok) {
    console.error(`GitHub ${init?.method || 'GET'} ${path.split('?')[0]}: HTTP ${res.status}`);
    throw new HttpError(502, 'github_error', { githubStatus: res.status });
  }
  return res.json();
}

async function head(env) {
  if (!env.GITHUB_TOKEN) throw new HttpError(500, 'github_token_missing');
  const ref = await ghJson(env, `/git/ref/heads/${env.GITHUB_BRANCH}`);
  const commit = await ghJson(env, `/git/commits/${ref.object.sha}`);
  return { commitSha: ref.object.sha, treeSha: commit.tree.sha };
}

async function readDoc(env, commitSha) {
  const res = await gh(env, `/contents/${ENTRIES}?ref=${commitSha}`, { raw: true });
  if (!res.ok) throw new HttpError(502, 'github_error', { githubStatus: res.status });
  const { doc, warnings } = validateDoc(JSON.parse(await res.text()));
  for (const w of warnings) console.warn(`entries.json: ${w}`);
  return doc;
}

export async function readLatest(env) {
  const { commitSha } = await head(env);
  return readDoc(env, commitSha);
}

/**
 * Applies change(doc) → { doc, files, message } on top of the branch head and commits it.
 * Returns the change result (with the new document).
 */
export async function commitChange(env, change) {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const { commitSha, treeSha } = await head(env);
    const result = change(await readDoc(env, commitSha));
    const tree = [{ path: ENTRIES, mode: '100644', type: 'blob', content: `${JSON.stringify(result.doc, null, 2)}\n` }];
    for (const f of result.files) {
      if (f.base64 === null) {
        tree.push({ path: f.path, mode: '100644', type: 'blob', sha: null });
      } else {
        const blob = await ghJson(env, '/git/blobs', { method: 'POST', body: JSON.stringify({ content: f.base64, encoding: 'base64' }) });
        tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
      }
    }
    const newTree = await ghJson(env, '/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: treeSha, tree }) });
    const commit = await ghJson(env, '/git/commits', { method: 'POST', body: JSON.stringify({ message: result.message, tree: newTree.sha, parents: [commitSha], author: SIGNATURE, committer: SIGNATURE }) });
    const res = await gh(env, `/git/refs/heads/${env.GITHUB_BRANCH}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha, force: false }) });
    if (res.ok) return { ...result, commit: commit.sha };
    if (res.status !== 422 && res.status !== 409) throw new HttpError(502, 'github_error', { githubStatus: res.status });
    // The branch moved since we read it: start over from the new head.
  }
  throw new HttpError(409, 'conflict');
}
