// Admin server for the portfolio. Start it with "Open Admin.bat".
// It answers only to this computer (127.0.0.1) and needs nothing installed except Node.js.
import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";
import { execFile, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import "./content-format.js";

const { DEFAULTS, complete, toFile, withMeta, kindOf, freeName } = globalThis.ContentFormat;

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.SITE_ROOT ? path.resolve(process.env.SITE_ROOT) : path.dirname(HERE);
const CONTENT = path.join(ROOT, "content.js");
const BACKUPS = path.join(ROOT, "admin", "backups");
const TRASH = path.join(ROOT, "admin", "trash");
const TOKEN = crypto.randomBytes(24).toString("hex");
const PUBLISHED = ["index.html", "admin.html", "content.js", "css", "js", "assets", "admin", "Open Admin.bat", ".gitignore"];
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".pdf": "application/pdf", ".woff2": "font/woff2" };
const LIMIT = 40 * 1024 * 1024;
let port = Number(process.env.PORT) || 4321;
let draft = null;

class Problem extends Error { constructor(message, status = 400) { super(message); this.status = status; } }

/* ---------- Content ---------- */
const read = source => {
  const box = {};
  vm.runInNewContext(source + "\n;result = JSON.stringify(CONTENT);", box, { timeout: 1000 });
  return JSON.parse(box.result);
};
const versionOf = source => crypto.createHash("sha1").update(source).digest("hex");
const current = async () => {
  const source = await fsp.readFile(CONTENT, "utf8");
  return { content: complete(read(source)), version: versionOf(source), source };
};
const writeSafely = async (file, data) => {
  const temporary = `${file}.${process.pid}.tmp`;
  await fsp.writeFile(temporary, data);
  await fsp.rename(temporary, file);
};
const stamp = () => new Date().toISOString().replace(/[:.]/g, "-");
const backup = async source => {
  await fsp.mkdir(BACKUPS, { recursive: true });
  await fsp.writeFile(path.join(BACKUPS, `${stamp()}.js`), source);
  const old = (await fsp.readdir(BACKUPS)).filter(f => f.endsWith(".js")).sort().slice(0, -50);
  await Promise.all(old.map(f => fsp.unlink(path.join(BACKUPS, f))));
};
const save = async (input, version) => {
  const before = await current();
  if (version && version !== before.version) throw new Problem("content.js was changed outside this page. Reload the page to get the new version, then make your change again.", 409);
  let content;
  try { content = complete(input, true); } catch (e) { throw new Problem(`Not saved: ${e.message}`); }
  const source = toFile(content);
  if (JSON.stringify(read(source)) !== JSON.stringify(content)) throw new Problem("Not saved: the content could not be written correctly.", 500);
  const index = path.join(ROOT, "index.html"), html = await fsp.readFile(index, "utf8");
  if (source !== before.source) {
    await backup(before.source);
    await writeSafely(CONTENT, source);
  }
  const newHtml = withMeta(html, content);
  if (newHtml !== html) await writeSafely(index, newHtml);
  draft = null;
  return { content, version: versionOf(source) };
};

/* ---------- Files ---------- */
const list = async folder => {
  const names = await fsp.readdir(path.join(ROOT, folder)).catch(() => []);
  const found = await Promise.all(names.map(async name => {
    const s = await fsp.stat(path.join(ROOT, folder, name));
    return s.isFile() ? { path: `${folder}/${name}`, size: s.size, changed: s.mtimeMs } : null;
  }));
  return found.filter(Boolean).sort((a, b) => b.changed - a.changed);
};
const files = async () => ({
  images: (await list("assets/img")).filter(f => /\.(jpe?g|png|webp|gif|svg)$/i.test(f.path)),
  documents: [...(await list("assets")).filter(f => f.path === "assets/cv.pdf"), ...(await list("assets/docs")).filter(f => /\.pdf$/i.test(f.path))],
});
const toTrash = async relative => {
  await fsp.mkdir(TRASH, { recursive: true });
  await fsp.rename(path.join(ROOT, relative), path.join(TRASH, `${stamp()}-${path.basename(relative)}`));
};
const upload = async (kind, name, data) => {
  const type = kindOf(data);
  if (kind === "cv" || kind === "document") {
    if (type !== ".pdf") throw new Problem("This is not a PDF file.");
  } else if (kind !== "image" || !type || type === ".pdf") throw new Problem("Use a JPG, PNG, WebP or GIF picture.");
  if (kind === "cv") {
    if (fs.existsSync(path.join(ROOT, "assets/cv.pdf"))) await toTrash("assets/cv.pdf");
    await writeSafely(path.join(ROOT, "assets/cv.pdf"), data);
    return "assets/cv.pdf";
  }
  const folder = kind === "image" ? "assets/img" : "assets/docs";
  await fsp.mkdir(path.join(ROOT, folder), { recursive: true });
  const relative = freeName(folder, name || kind, type, p => fs.existsSync(path.join(ROOT, p)));
  await writeSafely(path.join(ROOT, relative), data);
  return relative;
};
const remove = async relative => {
  const known = await files();
  if (![...known.images, ...known.documents].some(f => f.path === relative)) throw new Problem("File not found.", 404);
  const { source } = await current();
  if (source.includes(relative) || (draft && JSON.stringify(draft).includes(relative))) throw new Problem("This file is used on the site. Remove it from the page first, then save.");
  await toTrash(relative);
};

/* ---------- Publishing ---------- */
const git = (args, timeout = 20000) => new Promise((resolve, reject) => {
  execFile("git", args, { cwd: ROOT, timeout, windowsHide: true, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } }, (error, out, err) => {
    if (error) reject(Object.assign(new Error((err || out || error.message).trim()), { missing: error.code === "ENOENT" }));
    else resolve(out.trimEnd());
  });
});
const present = () => PUBLISHED.filter(p => fs.existsSync(path.join(ROOT, p)));
const gitState = async () => {
  try {
    const top = await git(["rev-parse", "--show-toplevel"]);
    if (path.resolve(top).toLowerCase() !== path.resolve(ROOT).toLowerCase()) throw new Error("not a repository");
    const remote = (await git(["remote", "get-url", "origin"])).replace(/\/\/[^@/]+@/, "//").replace(/\.git$/, "");
    const status = await git(["-c", "core.quotepath=off", "status", "--porcelain", "--untracked-files=all", "--", ...PUBLISHED]);
    const ahead = Number(await git(["rev-list", "--count", "@{u}..HEAD"]).catch(() => "0"));
    return { ready: true, remote, ahead, changes: status ? status.split("\n").map(l => ({ type: l.slice(0, 2).trim(), file: l.slice(3).replace(/^"|"$/g, "") })) : [] };
  } catch (e) {
    return { ready: false, reason: e.missing ? "Git is not installed on this computer." : "This folder is not connected to a GitHub repository.", changes: [], ahead: 0 };
  }
};
let publishing = false;
const publish = async message => {
  if (publishing) throw new Problem("Already publishing. Wait a moment.");
  publishing = true;
  try {
    const state = await gitState();
    if (!state.ready) throw new Problem(state.reason);
    if (!state.changes.length && !state.ahead) return { nothing: true, remote: state.remote };
    if (state.changes.length) {
      await git(["add", "-A", "--", ...present()]);
      // files deleted from the site folder are recorded too
      await git(["commit", "-m", String(message || "").trim().slice(0, 200) || "Update website content", "--", ...new Set(state.changes.map(c => c.file.split(" -> ").pop()))]);
    }
    try {
      await git(["push", "origin", "HEAD"], 120000);
    } catch (e) {
      if (/rejected|fetch first|non-fast-forward/i.test(e.message)) throw new Problem("GitHub has changes that are not on this computer. Your work is saved here; get those changes first (git pull), then publish again.");
      throw new Problem(`Your work is saved on this computer, but GitHub did not accept it: ${e.message.split("\n").slice(-2).join(" ")}`);
    }
    return { remote: state.remote };
  } catch (e) {
    throw e instanceof Problem ? e : new Problem(e.message);
  } finally { publishing = false; }
};

/* ---------- Requests ---------- */
const body = request => new Promise((resolve, reject) => {
  const parts = [];
  let size = 0;
  request.on("data", d => {
    size += d.length;
    if (size > LIMIT) { reject(new Problem("The file is larger than 40 MB.", 413)); request.destroy(); } else parts.push(d);
  });
  request.on("end", () => resolve(Buffer.concat(parts)));
  request.on("error", reject);
});
const json = async request => { try { return JSON.parse((await body(request)).toString("utf8")); } catch { throw new Problem("Bad request."); } };
const send = (response, status, data, type = "application/json; charset=utf-8") => {
  response.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "SAMEORIGIN", "Referrer-Policy": "no-referrer" });
  response.end(Buffer.isBuffer(data) || typeof data === "string" ? data : JSON.stringify(data));
};
const allowed = relative => /^(index\.html|content\.js|(css|js|assets)\/.+)$/.test(relative) && !relative.split("/").some(p => p.startsWith("."));
const file = async (response, base, relative) => {
  const full = path.resolve(base, relative);
  if (!full.startsWith(path.resolve(base) + path.sep)) return send(response, 404, "Not found", "text/plain");
  const data = await fsp.readFile(full).catch(() => null);
  if (!data) return send(response, 404, "Not found", "text/plain");
  send(response, 200, data, TYPES[path.extname(full).toLowerCase()] || "application/octet-stream");
};

const api = {
  "GET state": async () => { const { content, version } = await current(); return { content, version, defaults: DEFAULTS, files: await files(), git: await gitState() }; },
  "GET files": files,
  "GET git": gitState,
  "GET history": async () => (await fsp.readdir(BACKUPS).catch(() => [])).filter(f => /^[\dTZ-]+\.js$/.test(f)).sort().reverse()
    .map(id => ({ id, date: id.replace(/T(\d\d)-(\d\d)-(\d\d)-(\d+)Z\.js$/, "T$1:$2:$3.$4Z"), before: true })),
  "POST draft": async r => { draft = complete(await json(r)); return {}; },
  "POST save": async r => { const { content, version } = await json(r); return save(content, version); },
  "POST backup": async r => {
    const { id } = await json(r);
    if (!/^[\dTZ-]+\.js$/.test(id)) throw new Problem("Unknown version.", 404);
    return { content: complete(read(await fsp.readFile(path.join(BACKUPS, id), "utf8"))) };
  },
  "POST upload": async (r, url) => ({ path: await upload(url.searchParams.get("kind"), url.searchParams.get("name") || "", await body(r)), files: await files() }),
  "POST remove": async r => { await remove((await json(r)).path); return { files: await files() }; },
  "POST publish": async r => ({ ...(await publish((await json(r)).message)), git: await gitState() }),
};

const server = http.createServer(async (request, response) => {
  try {
    // Only pages opened from this computer, under this address, may talk to the server
    if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(request.headers.host)) return send(response, 403, "Forbidden", "text/plain");
    const url = new URL(request.url, `http://${request.headers.host}`), where = decodeURIComponent(url.pathname);
    if (where === "/api/ping") return send(response, 200, { portfolioAdmin: ROOT });
    if (where.startsWith("/api/")) {
      if (request.headers["x-admin-token"] !== TOKEN) return send(response, 403, { error: "This page is out of date. Reload it." });
      const action = api[`${request.method} ${where.slice(5)}`];
      if (!action) return send(response, 404, { error: "Unknown request." });
      return send(response, 200, await action(request, url));
    }
    if (request.method !== "GET") return send(response, 405, "Not allowed", "text/plain");
    if (where === "/" || where === "/admin") { response.writeHead(302, { Location: "/admin/" }); return response.end(); }
    if (where === "/admin/") return send(response, 200, (await fsp.readFile(path.join(HERE, "index.html"), "utf8")).replace("__TOKEN__", TOKEN), TYPES[".html"]);
    if (/^\/admin\/(admin\.js|admin\.css|remote\.js|key\.js|content-format\.js)$/.test(where)) return file(response, HERE, where.slice(7));
    if (where.startsWith("/preview/")) {
      const relative = where.slice(9) || "index.html", content = draft || (await current()).content;
      // Everything is visible at once in the preview, without the rise-in effect
      if (relative === "content.js") return send(response, 200, toFile({ ...content, theme: { ...content.theme, animations: false } }), TYPES[".js"]);
      if (relative === "index.html") return send(response, 200, withMeta(await fsp.readFile(path.join(ROOT, "index.html"), "utf8"), content), TYPES[".html"]);
      return allowed(relative) ? file(response, ROOT, relative) : send(response, 404, "Not found", "text/plain");
    }
    const relative = where.replace(/^\/site\//, "/").slice(1) || "index.html";
    return allowed(relative) ? file(response, ROOT, relative) : send(response, 404, "Not found", "text/plain");
  } catch (e) {
    if (!(e instanceof Problem)) console.error(e);
    if (!response.headersSent) send(response, e.status || 500, { error: e instanceof Problem ? e.message : `Something went wrong: ${e.message}` });
  }
});

const open = () => {
  const address = `http://127.0.0.1:${port}/admin/`;
  console.log(`\n  Portfolio admin: ${address}\n\n  Keep this window open while you work. Close it when you are done.\n`);
  if (process.env.NO_OPEN) return;
  if (process.platform === "win32") spawn("cmd", ["/c", "start", "", address], { detached: true, stdio: "ignore", windowsHide: true }).unref();
  else spawn(process.platform === "darwin" ? "open" : "xdg-open", [address], { detached: true, stdio: "ignore" }).unref();
};
server.on("error", async e => {
  if (e.code !== "EADDRINUSE") throw e;
  const other = await fetch(`http://127.0.0.1:${port}/api/ping`, { signal: AbortSignal.timeout(1500) }).then(r => r.json()).catch(() => null);
  if (other?.portfolioAdmin === ROOT) { console.log("The admin is already open."); open(); setTimeout(() => process.exit(0), 1500); return; }
  port++;
  if (port > 4340) throw new Error("No free port between 4321 and 4340.");
  server.listen(port, "127.0.0.1");
});
// Changes published from another device are fetched first, when this can be done without touching unsaved work here
const sync = async () => {
  try {
    await git(["fetch", "--quiet", "origin"], 15000);
    if (Number(await git(["rev-list", "--count", "HEAD..@{u}"]))) { await git(["merge", "--ff-only", "--quiet", "@{u}"]); console.log("  The newest version was fetched from GitHub."); }
  } catch { console.log("  Working with the version on this computer (GitHub was not read)."); }
};
server.on("listening", async () => { await sync(); open(); });
server.listen(port, "127.0.0.1");
