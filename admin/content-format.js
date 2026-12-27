// The shape of content.js: default values, checks before saving, and how the file is written.
// Used by the admin on the computer (server.mjs) and by the online admin (remote.js).
globalThis.ContentFormat = (() => {
const icon = { icon: "box", title: "", text: "" };

// In a list, the first element shows what each entry looks like.
const DEFAULTS = {
  name: "", pageTitle: "", description: "", cv: "", linkedin: "",
  school: { url: "", names: [""] },
  home: { label: [""], title: [""], subtitle: "", tags: [""], image: "", animated: true, car: { speed: 7, turn: 0.16, mouse: 0.35 }, highlights: [icon] },
  about: { label: "", title: [""], text: "", glanceTitle: "", glance: [icon], skillsTitle: "", skills: [{ icon: "box", name: "" }] },
  projects: {
    label: "", title: [""], text: "", image: "",
    items: [{ tag: "", title: "", text: "", image: "", photos: [{ image: "", text: "" }], details: "", files: [{ name: "", file: "" }], tools: [""], link: "" }],
  },
  experience: {
    label: "", title: [""], text: "", summary: [icon],
    groups: [{ title: "", items: [{ date: "", title: "", text: "", tag: "" }] }],
  },
  certifications: { label: "", title: [""], text: "", image: "", items: [{ issuer: "", title: "", text: "", date: "", verified: false, image: "", link: "" }] },
  contact: { label: "", title: [""], text: "", image: "", email: "", links: [{ icon: "linkedin", title: "", text: "", url: "" }], showForm: true, formTitle: "", formEndpoint: "" },
  sections: [{ id: "", menu: "", show: true }],
  theme: { main: "#0b3a7a", accent: "#1d4ea8", animations: true },
  buttons: {
    viewProjects: "View My Projects", downloadCv: "Download CV", contactMe: "Contact Me", viewProject: "View Project", openProject: "Open project",
    viewCertificate: "View Certificate", verifyOnline: "Verify online", verified: "Verified", email: "Email",
    formName: "Your Name", formEmail: "Your Email", formSubject: "Subject", formMessage: "Your Message", formSend: "Send Message",
  },
  photoCredits: [{ text: "", url: "" }],
};
const SECTIONS = ["home", "about", "projects", "experience", "certifications", "contact"];
const LINKS = new Set(["url", "link", "linkedin", "formEndpoint", "cv", "file", "image"]);

const fill = (value, model, where, strict) => {
  if (Array.isArray(model)) {
    if (value === undefined) return [];
    if (!Array.isArray(value)) throw new Error(`"${where}" should be a list.`);
    return value.map((v, i) => fill(v, model[0], `${where} ${i + 1}`, strict));
  }
  if (model && typeof model === "object") {
    if (value === undefined) value = {};
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`"${where}" is not valid.`);
    return Object.fromEntries(Object.keys(model).map(k => [k, fill(value[k], model[k], where ? `${where} > ${k}` : k, strict)]));
  }
  if (value === undefined) return model;
  if (typeof value !== typeof model || (typeof value === "number" && !Number.isFinite(value))) throw new Error(`"${where}" is not valid.`);
  if (strict && typeof value === "string" && LINKS.has(where.split(" > ").pop()) && /^\s*(javascript|data|vbscript):/i.test(value)) throw new Error(`"${where}" is not a valid address.`);
  return value;
};

// Adds what is missing. With strict, also refuses content that would break the site.
const complete = (value, strict = false) => {
  const c = fill(value, DEFAULTS, "", strict);
  const known = c.sections.filter((s, i, all) => SECTIONS.includes(s.id) && all.findIndex(x => x.id === s.id) === i);
  c.sections = [...known, ...SECTIONS.filter(id => !known.some(s => s.id === id)).map(id => ({ id, menu: id[0].toUpperCase() + id.slice(1), show: true }))];
  for (const k of ["main", "accent"]) if (!/^#[0-9a-f]{6}$/i.test(c.theme[k])) {
    if (strict) throw new Error("a colour is not valid.");
    c.theme[k] = DEFAULTS.theme[k];
  }
  return c;
};

const HEADER = `/* ============================================================
   ALL THE TEXT OF THE SITE IS IN THIS FILE.
   Easiest way to change it: double-click "Open Admin.bat".

   You can also edit it here: change the words between the quotes,
   save, refresh the page.
   - To add a project / job / certificate: copy one { ... } block,
     paste it below, keep the comma between blocks.
   - To remove one: delete its { ... } block.
   ============================================================ */

`;
const NOTES = {
  school: "These names become links to the school's website on Home and in About (longest name first).",
  "home.animated": "true: the moving 3D car. false: the picture above.",
  "projects.items": '"photos", "details", "files", "tools" and "link" appear in the window of each project.',
  "contact.showForm": "true: shows the message form.",
  "contact.formEndpoint": 'Empty: the visitor\'s email app opens. To receive messages directly, paste a formspree.io address.',
  sections: "Order, menu names and visibility of the sections.",
};
const key = k => /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
const write = (v, depth, where) => {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  const list = Array.isArray(v), pad = "  ".repeat(depth + 1), end = "  ".repeat(depth);
  const parts = list ? v.map(x => write(x, depth + 1, "")) : Object.keys(v).map(k => `${key(k)}: ${write(v[k], depth + 1, where ? `${where}.${k}` : k)}`);
  if (!parts.length) return list ? "[]" : "{}";
  const line = list ? `[${parts.join(", ")}]` : `{ ${parts.join(", ")} }`;
  const simple = Object.values(v).every(x => x === null || typeof x !== "object");
  if (depth && simple && line.length <= 130 && !line.includes("\n")) return line;
  const names = Object.keys(v);
  return `${list ? "[" : "{"}\n${parts.map((p, i) => {
    const note = !list && NOTES[where ? `${where}.${names[i]}` : names[i]];
    return `${note ? `${pad}// ${note}\n` : ""}${pad}${p},\n`;
  }).join("")}${end}${list ? "]" : "}"}`;
};
const toFile = content => `${HEADER}const CONTENT = ${write(content, 0, "")};\n`;

const escapeHtml = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// Search engines read the title and description from index.html itself
const withMeta = (html, content) => html
  .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(content.pageTitle)}</title>`)
  .replace(/(<meta name="description" content=")[^"]*(")/, (_, a, b) => a + escapeHtml(content.description) + b);

// The real type of a file, from its first bytes
const kindOf = bytes => {
  const t = String.fromCharCode(...bytes.subarray(0, 12));
  if (t.startsWith("\xff\xd8\xff")) return ".jpg";
  if (t.startsWith("\x89PNG")) return ".png";
  if (t.startsWith("GIF8")) return ".gif";
  if (t.startsWith("RIFF") && t.slice(8) === "WEBP") return ".webp";
  if (t.startsWith("%PDF")) return ".pdf";
  return "";
};
const freeName = (folder, name, type, taken) => {
  const base = String(name).split(/[\\/]/).pop().replace(/\.[^.]*$/, "").normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "file";
  let path = `${folder}/${base}${type}`;
  for (let n = 2; taken(path); n++) path = `${folder}/${base}-${n}${type}`;
  return path;
};
return { DEFAULTS, complete, toFile, withMeta, kindOf, freeName };
})();
