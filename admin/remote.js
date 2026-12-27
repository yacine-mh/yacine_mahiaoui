// Online admin: works from any device and saves straight to GitHub.
// key.js holds a hash of the password. What you type is hashed the same way and compared with it.
// The same password also unlocks the GitHub key, which is stored encrypted.
window.RemoteAdmin = (() => {
  const F = ContentFormat;
  // On GitHub Pages the address says which repository this is, so renaming it does not break the admin
  const here = () => {
    const owner = location.hostname.match(/^([\w-]+)\.github\.io$/i)?.[1];
    if (!owner) return {};
    const folder = location.pathname.split("/admin/")[0].split("/").filter(Boolean)[0];
    return { repo: `${owner}/${folder || location.hostname}` };
  };
  let cfg = { ...window.ADMIN_KEY, ...here() }, token = "", keyBits = null;
  let head = "", tree = [], source = "", index = "", content = null, staged = null, draft = null;
  const added = new Map(), removed = new Set();      // files waiting to be published
  const links = new Map();                           // file path -> address of its data in this browser
  const API = cfg.api || "https://api.github.com";

  /* ---------- Password ---------- */
  const text = new TextEncoder();
  const to64 = b => { let s = ""; b = new Uint8Array(b); for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
  const from64 = s => Uint8Array.from(atob(s.replace(/\s/g, "")), c => c.charCodeAt(0));
  const read64 = s => new TextDecoder().decode(from64(s));
  // 64 bytes: the first half is the hash that is compared, the second half (never stored) opens the GitHub key
  const derive = async (password, salt, rounds) => {
    const base = await crypto.subtle.importKey("raw", text.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-512", salt: from64(salt), iterations: rounds }, base, 512));
    return { hash: to64(bits.slice(0, 32)), key: bits.slice(32) };
  };
  const aes = key => crypto.subtle.importKey("raw", key, "AES-GCM", false, ["encrypt", "decrypt"]);
  const lock = async (value, key) => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return { iv: to64(iv), data: to64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aes(key), text.encode(value))) };
  };
  const unlock = async (box, key) => new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: from64(box.iv) }, await aes(key), from64(box.data)));

  /* ---------- GitHub ---------- */
  const problem = (message, status) => Object.assign(new Error(message), { status });
  const gh = async (path, { method = "GET", body, anonymous } = {}) => {
    let r;
    try {
      r = await fetch(`${API}/repos/${cfg.repo}${path}`, {
        method, cache: "no-store", body: body && JSON.stringify(body),
        headers: { Accept: "application/vnd.github+json", ...(anonymous ? {} : { Authorization: `Bearer ${token}` }) },
      });
    } catch { throw problem("GitHub cannot be reached. Check your internet connection."); }
    if (r.ok) return r.json();
    if (r.status === 401) throw problem("GitHub no longer accepts the key. It may have expired.", 401);
    if (r.status === 404) throw problem("The key does not give access to this repository.", 404);
    if (r.status === 403) throw problem(r.headers.get("x-ratelimit-remaining") === "0" ? "Too many requests. Wait a few minutes." : "The key may not change this repository. It needs \"Contents: Read and write\".", 403);
    throw problem((await r.json().catch(() => ({}))).message || `GitHub answered ${r.status}.`, r.status);
  };
  const readBlob = async sha => (await gh(`/git/blobs/${sha}`)).content;
  const parse = s => F.complete(JSON.parse(JSON.stringify(new Function(`${s}\n;return CONTENT;`)())));
  const shaOf = path => tree.find(f => f.path === path)?.sha;
  const load = async () => {
    head = (await gh(`/git/ref/heads/${cfg.branch}`)).object.sha;
    tree = (await gh(`/git/trees/${head}?recursive=1`)).tree.filter(f => f.type === "blob");
    [source, index] = (await Promise.all([readBlob(shaOf("content.js")), readBlob(shaOf("index.html"))])).map(read64);
    content = parse(source);
  };
  // files: [{ path, base64 }] or [{ path, base64: null }] to delete
  const commit = async (files, message) => {
    const now = (await gh(`/git/ref/heads/${cfg.branch}`)).object.sha;
    if (now !== head) {
      const other = (await gh(`/git/trees/${now}?recursive=1`)).tree;
      if (files.some(f => other.find(x => x.path === f.path)?.sha !== shaOf(f.path))) throw problem("The site was changed from another device in the meantime. Reload this page to get that version, then make your change again.", 409);
    }
    const entries = [];
    for (const f of files) entries.push({ path: f.path, mode: "100644", type: "blob", sha: f.base64 === null ? null : (await gh("/git/blobs", { method: "POST", body: { content: f.base64, encoding: "base64" } })).sha });
    const base = (await gh(`/git/commits/${now}`)).tree.sha;
    const newTree = (await gh("/git/trees", { method: "POST", body: { base_tree: base, tree: entries } })).sha;
    const made = (await gh("/git/commits", { method: "POST", body: { message, tree: newTree, parents: [now] } })).sha;
    await gh(`/git/refs/heads/${cfg.branch}`, { method: "PATCH", body: { sha: made, force: false } });
    await load();
  };
  const keyFile = () => ({ path: "admin/key.js", base64: to64(text.encode(`// Access to the online admin: password hash and encrypted GitHub key. Neither can be read back.\nwindow.ADMIN_KEY = ${JSON.stringify(cfg, null, 2)};\n`)) });

  /* ---------- Entering ---------- */
  // The newest key.js, in case the browser kept an old copy (works once the repository is public)
  const refresh = async () => {
    try {
      const answer = await gh("/contents/admin/key.js", { anonymous: true });
      const found = JSON.parse(read64(answer.content).match(/ADMIN_KEY = (\{[\s\S]*\});/)[1]);
      if (found.hash && found.salt && found.rounds) cfg = { ...found, api: cfg.api, ...here() };
    } catch { /* the copy that came with the page is used */ }
  };
  const enter = async password => {
    await refresh();
    const { hash, key } = await derive(password, cfg.salt, cfg.rounds);
    if (hash !== cfg.hash) throw problem("Wrong password.", 1);
    keyBits = key;
    if (!cfg.token) return "key";
    token = await unlock(cfg.token, key);
    try { await load(); } catch (e) { if ([401, 403, 404].includes(e.status)) return "expired"; throw e; }
    return "in";
  };
  const useToken = async value => {
    token = value;
    await load();
    const before = cfg;
    cfg = { ...cfg, token: await lock(value, keyBits) };
    try { await commit([keyFile()], "Update admin access"); } catch (e) { cfg = before; throw e; }
  };
  const changeAccess = async (password, value) => {
    const oldToken = token, before = cfg, salt = to64(crypto.getRandomValues(new Uint8Array(16)));
    const { hash, key } = await derive(password, salt, before.rounds);
    try {
      token = value;
      cfg = { ...before, salt, hash, token: await lock(value, key) };
      await commit([keyFile()], "Update admin access");
      keyBits = key;
    } catch (e) { token = oldToken; cfg = before; throw e; }
  };

  /* ---------- The same actions as the admin on the computer ---------- */
  const files = () => {
    const all = new Map(tree.filter(f => !removed.has(f.path)).map(f => [f.path, { path: f.path, size: f.size }]));
    for (const [path, f] of added) { all.delete(path); all.set(path, { path, size: f.size }); }
    const list = [...all.values()].reverse();
    return {
      images: list.filter(f => /^assets\/img\/[^/]+\.(jpe?g|png|webp|gif|svg)$/i.test(f.path)),
      documents: list.filter(f => f.path === "assets/cv.pdf" || /^assets\/docs\/[^/]+\.pdf$/i.test(f.path)),
    };
  };
  const waiting = () => {
    const changes = [];
    if (staged) changes.push({ file: "content.js", type: "M" });
    for (const path of added.keys()) changes.push({ file: path, type: shaOf(path) ? "M" : "A" });
    for (const path of removed) changes.push({ file: path, type: "D" });
    return { ready: true, remote: `github.com/${cfg.repo}`, ahead: 0, changes };
  };
  const text_ = () => JSON.stringify(staged || content) + JSON.stringify(draft || "");
  const actions = {
    state: async () => ({ content: staged || content, version: shaOf("content.js"), defaults: F.DEFAULTS, files: files(), git: waiting() }),
    git: async () => waiting(),
    draft: async c => { draft = F.complete(c); return {}; },
    save: async ({ content: c }) => {
      let checked;
      try { checked = F.complete(c, true); } catch (e) { throw problem(`Not saved: ${e.message}`); }
      staged = F.toFile(checked) === F.toFile(content) ? null : checked;
      return { content: checked, version: shaOf("content.js") };
    },
    upload: async (blob, query) => {
      const kind = query.get("kind"), bytes = new Uint8Array(await blob.arrayBuffer()), type = F.kindOf(bytes);
      if (bytes.length > 25e6) throw problem("The file is larger than 25 MB.");
      if (kind === "image" ? !type || type === ".pdf" : type !== ".pdf") throw problem(kind === "image" ? "Use a JPG, PNG, WebP or GIF picture." : "This is not a PDF file.");
      const taken = p => added.has(p) || !!shaOf(p);
      const path = kind === "cv" ? "assets/cv.pdf" : F.freeName(kind === "image" ? "assets/img" : "assets/docs", query.get("name") || kind, type, taken);
      added.set(path, { base64: to64(bytes), size: bytes.length });
      removed.delete(path);
      links.set(path, URL.createObjectURL(new Blob([bytes], { type: { ".pdf": "application/pdf", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" }[type] || "image/jpeg" })));
      return { path, files: files() };
    },
    remove: async ({ path }) => {
      if (!/^assets\/(img|docs)\/[^/]+$|^assets\/cv\.pdf$/.test(path)) throw problem("File not found.");
      if (text_().includes(path)) throw problem("This file is used on the site. Remove it from the page first.");
      added.delete(path);
      if (shaOf(path)) removed.add(path);
      return { files: files() };
    },
    history: async () => (await gh(`/commits?path=content.js&sha=${cfg.branch}&per_page=50`)).map(c => ({ id: c.sha, date: c.commit.committer.date, note: c.commit.message.split("\n")[0] })),
    backup: async ({ id }) => {
      const old = (await gh(`/git/trees/${id}`)).tree.find(f => f.path === "content.js");
      return { content: parse(read64(await readBlob(old.sha))) };
    },
    publish: async ({ message }) => {
      const list = [...[...added].map(([path, f]) => ({ path, base64: f.base64 })), ...[...removed].map(path => ({ path, base64: null }))];
      if (staged) {
        list.push({ path: "content.js", base64: to64(text.encode(F.toFile(staged))) });
        const html = F.withMeta(index, staged);
        if (html !== index) list.push({ path: "index.html", base64: to64(text.encode(html)) });
      }
      if (!list.length) return { nothing: true, git: waiting() };
      await commit(list, String(message || "").trim().slice(0, 200) || "Update website content");
      staged = null;
      added.clear();
      removed.clear();
      return { git: waiting() };
    },
  };
  const api = async (action, data) => {
    const [name, query] = action.split("?");
    return actions[name](data, new URLSearchParams(query));
  };

  /* ---------- Preview ---------- */
  const withLinks = v => typeof v === "string" ? links.get(v) || v : Array.isArray(v) ? v.map(withLinks) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, withLinks(x)])) : v;
  const preview = () => {
    const c = withLinks({ ...draft, theme: { ...draft.theme, animations: false } });
    const base = new URL("../", location.href).href.replace(/"/g, "%22");
    // "<" is written as a code, so no text can end the script early
    return F.withMeta(index, draft)
      .replace("<head>", () => `<head><base href="${base}">`)
      .replace(/<script src="content\.js"><\/script>/, () => `<script>${F.toFile(c).replace(/</g, "\\u003c")}</script><script>addEventListener("click",e=>{const a=e.target.closest('a[href^="#"]');if(a){e.preventDefault();document.getElementById(a.hash.slice(1))?.scrollIntoView()}},true)</script>`);
  };
  return { api, enter, useToken, changeAccess, preview, link: path => links.get(path) || `../${path}`, get repo() { return cfg.repo; } };
})();
