const API = 'https://api.github.com';

export const toBase64 = (bytes) => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};
const encodeText = (text) => toBase64(new TextEncoder().encode(text));
const decodeText = (base64) => new TextDecoder().decode(Uint8Array.from(atob(base64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

export function createClient(repo, token) {
  async function call(path, options = {}) {
    const response = await fetch(`${API}/repos/${repo}${path}`, {
      ...options,
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' },
    });
    if (!response.ok) {
      const reasons = {
        401: 'The token was rejected. Sign in again.',
        403: 'The token lacks permission for this.',
        404: 'Not found. Check the repository name and token access.',
        409: 'This changed on GitHub since you opened it. Reopen it and save again.',
        422: 'GitHub rejected the save. If you are creating something, that name may already exist.',
      };
      const error = new Error(reasons[response.status] ?? `GitHub error ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return response.status === 204 ? null : response.json();
  }

  const contents = (path) => `/contents/${path.split('/').map(encodeURIComponent).join('/')}`;

  return {
    info: () => call(''),
    async list(path) {
      try {
        return await call(contents(path));
      } catch (error) {
        if (error.status === 404) return [];
        throw error;
      }
    },
    async read(path) {
      const file = await call(contents(path));
      return { text: decodeText(file.content), sha: file.sha };
    },
    write: (path, text, sha) =>
      call(contents(path), { method: 'PUT', body: JSON.stringify({ message: `Update ${path}`, content: encodeText(text), sha }) }),
    upload: (path, bytes, sha) =>
      call(contents(path), { method: 'PUT', body: JSON.stringify({ message: `Upload ${path}`, content: toBase64(bytes), sha }) }),
    remove: (path, sha) => call(contents(path), { method: 'DELETE', body: JSON.stringify({ message: `Delete ${path}`, sha }) }),
    runs: async () => (await call('/actions/workflows/publish.yml/runs?event=workflow_dispatch&per_page=10')).workflow_runs,
    jobs: async (id) => (await call(`/actions/runs/${id}/jobs`)).jobs,
    run: (action, branch) =>
      call('/actions/workflows/publish.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: branch, inputs: { action } }) }),
  };
}
