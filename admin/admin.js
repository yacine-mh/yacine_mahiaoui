(() => {
  const $ = s => document.querySelector(s);
  const token = $("meta[name=admin-token]").content;
  const form = $("#form");
  // Started by "Open Admin.bat": the program on this computer does the work. Anywhere else: GitHub does.
  const online = token === "__TOKEN__" ? window.RemoteAdmin : null;
  const link = path => online ? online.link(path) : `../${path}`;

  /* ---------- Helpers ---------- */
  // Text always goes in as text, never as HTML
  const h = (tag, props = {}, ...children) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (["value", "checked", "disabled", "hidden"].includes(k)) e[k] = v;
      else e.setAttribute(k, v === true ? "" : v);
    }
    e.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
    return e;
  };
  const MORE = {
    up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
    bin: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  };
  const icon = name => {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("class", "icon");
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = MORE[name] || ICONS[name] || ICONS.box;      // both are our own drawings
    return s;
  };
  const clone = v => JSON.parse(JSON.stringify(v));
  const api = async (action, data, raw) => {
    if (online) return online.api(action, data);
    let r;
    try {
      r = await fetch(`/api/${action}`, { method: data === undefined ? "GET" : "POST", headers: { "X-Admin-Token": token }, body: data === undefined ? undefined : raw ? data : JSON.stringify(data) });
    } catch { throw new Error("The admin program is not running. Double-click \"Open Admin.bat\", then reload this page."); }
    const answer = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(answer.error || "Something went wrong.");
    return answer;
  };
  let toastTimer;
  const toast = (message, { bad, action, run } = {}) => {
    const t = $("#toast");
    clearTimeout(toastTimer);
    t.className = bad ? "toast bad" : "toast";
    t.replaceChildren(h("span", {}, message));
    if (action) t.append(h("button", { onclick: () => { t.hidden = true; run(); } }, action));
    t.hidden = false;
    toastTimer = setTimeout(() => { t.hidden = true; }, bad ? 12000 : 7000);
  };
  const guard = f => async (...a) => { try { return await f(...a); } catch (e) { toast(e.message, { bad: true }); } };

  /* ---------- State ---------- */
  let content, saved, version, files, git, defaults, page = location.hash.slice(1) || "home";
  const opened = new WeakSet();
  const dirty = () => JSON.stringify(content) !== saved;
  const status = () => {
    const d = dirty(), waiting = git.ready && (git.changes.length || git.ahead);
    $("#state").className = d || (online && waiting) ? "dirty" : "";
    $("#save").hidden = !!online;
    $("#state").textContent = d || (online && waiting) ? (online ? "Changes not published yet" : "Unsaved changes") : waiting ? "Saved on this computer, not published yet" : git.ready ? (online ? "Everything is published" : "Everything is saved and published") : "Saved";
    $("#save").disabled = $("#discard").disabled = !d;
    $("#publish").disabled = !git.ready || !(d || waiting);
    $("#publish").title = git.ready ? "" : git.reason;
  };
  // Online, unfinished work is kept in this browser until it is published
  const KEEP = "portfolio-admin-draft";
  const keep = () => {
    if (!online) return;
    try { if (dirty()) localStorage.setItem(KEEP, JSON.stringify({ version, content })); else localStorage.removeItem(KEEP); } catch { /* private browsing */ }
  };
  let draftTimer;
  const changed = () => {
    status();
    keep();
    clearTimeout(draftTimer);
    draftTimer = setTimeout(guard(refreshPreview), 500);
  };

  /* ---------- Dialogs ---------- */
  const dialog = $("#dialog");
  const show = (title, small, ...inside) => {
    dialog.className = small ? "small" : "";
    dialog.replaceChildren(h("h2", { id: "dialog-title" }, title), ...inside);
    if (!dialog.open) dialog.showModal();
  };
  dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });
  const closeButton = (text = "Close") => h("button", { class: "btn", onclick: () => dialog.close() }, text);
  const ask = (title, text, yes, danger) => new Promise(done => {
    show(title, true, h("p", {}, text), h("div", { class: "end" }, closeButton("Cancel"), h("button", { class: `btn ${danger ? "danger" : "primary"}`, onclick: () => { done(true); dialog.close(); } }, yes)));
    dialog.addEventListener("close", () => done(false), { once: true });
  });

  /* ---------- Files ---------- */
  const size = n => n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} kB`;
  const nameOf = p => p.split("/").pop();
  // Very large pictures are made smaller, so the site stays fast
  const shrink = async file => {
    if (file.type === "image/gif" || !file.type.startsWith("image/")) return file;
    const picture = await createImageBitmap(file).catch(() => null);
    if (!picture) return file;
    const scale = Math.min(1, 2400 / Math.max(picture.width, picture.height));
    if (scale === 1) return file;
    const c = new OffscreenCanvas(Math.round(picture.width * scale), Math.round(picture.height * scale));
    c.getContext("2d").drawImage(picture, 0, 0, c.width, c.height);
    return c.convertToBlob({ type: "image/webp", quality: 0.9 });
  };
  const choose = (kind, many) => new Promise(done => {
    const input = h("input", { type: "file", accept: kind === "image" ? "image/jpeg,image/png,image/webp,image/gif" : "application/pdf", multiple: many });
    input.onchange = () => done([...input.files]);
    input.oncancel = () => done([]);
    input.click();
  });
  const send = async (kind, many) => {
    const paths = [];
    for (const f of await choose(kind, many)) {
      toast(`Adding ${f.name}…`);
      const answer = await api(`upload?kind=${kind}&name=${encodeURIComponent(f.name)}`, kind === "image" ? await shrink(f) : f, true);
      files = answer.files;
      paths.push(answer.path);
    }
    if (paths.length) {
      git = await api("git");
      status();
      toast(paths.length > 1 ? `${paths.length} files added.` : `${nameOf(paths[0])} added.`);
    }
    return paths;
  };
  const pick = (kind, value, done) => {
    const list = kind === "image" ? files.images : files.documents;
    const use = p => { done(p); dialog.close(); };
    show(kind === "image" ? "Choose a picture" : "Choose a document", false,
      h("div", { class: "row" },
        h("button", { class: "btn primary", onclick: guard(async () => { const [p] = await send(kind); if (p) use(p); }) }, "Add from computer"),
        h("button", { class: "btn", onclick: () => use("") }, kind === "image" ? "No picture" : "No document"),
        closeButton("Cancel")),
      h("div", { class: "files" }, list.map(f => h("button", { class: "file", "aria-pressed": String(f.path === value), onclick: () => use(f.path) },
        kind === "image" && h("img", { src: link(f.path), alt: "", loading: "lazy" }), h("div", {}, nameOf(f.path))))));
  };
  const pickIcon = (value, done) => show("Choose an icon", false, h("div", { class: "icons" },
    Object.keys(ICONS).filter(n => !["x", "menu", "check", "arrow-right", "arrow-up-right"].includes(n)).map(n =>
      h("button", { "aria-pressed": String(n === value), onclick: () => { done(n); dialog.close(); } }, icon(n), n.replace(/-/g, " ")))),
  h("div", { class: "end" }, closeButton("Cancel")));

  /* ---------- Fields ---------- */
  let ids = 0;
  const addressProblem = v => !v || /^(https?:\/\/[^\s.]+\.[^\s]+|mailto:\S+@\S+|assets\/\S+|#\S*)$/i.test(v) ? "" : "Write the full address, starting with https://";
  const emailProblem = v => !v || /^\S+@\S+\.\S+$/.test(v) ? "" : "This email address is not complete.";
  const field = (f, o) => {
    const id = `f${++ids}`, hint = f.hint && h("p", { class: "hint", id: `${id}h` }, f.hint);
    const set = v => { o[f.key] = v; changed(); };
    const wrap = (...inside) => h("div", { class: "field" }, h("label", { for: id }, f.name), ...inside, hint);
    const about = f.hint ? `${id}h` : undefined;
    const kinds = {
      text: () => wrap(h("input", { id, value: o[f.key], "aria-describedby": about, oninput: e => set(e.target.value) })),
      area: () => wrap(h("textarea", { id, rows: f.rows || 4, value: o[f.key], "aria-describedby": about, oninput: e => set(e.target.value) })),
      lines: () => wrap(h("textarea", { id, rows: Math.max(2, o[f.key].length), value: o[f.key].join("\n"), "aria-describedby": about, oninput: e => set(e.target.value.split("\n").map(x => x.trim()).filter(Boolean)) })),
      address: () => checked(f.key === "email" ? emailProblem : addressProblem),
      toggle: () => h("div", { class: "field" }, h("label", { class: "toggle" }, h("input", { type: "checkbox", role: "switch", checked: o[f.key], "aria-describedby": about, onchange: e => set(e.target.checked) }), f.name), hint),
      range: () => {
        const out = h("output", {}, String(o[f.key]));
        return wrap(h("div", { class: "range" }, h("input", { id, type: "range", min: f.min, max: f.max, step: f.step, value: o[f.key], "aria-describedby": about, oninput: e => { out.textContent = e.target.value; set(Number(e.target.value)); } }), out));
      },
      colour: () => {
        const text = h("input", { "aria-label": `${f.name}, colour code`, value: o[f.key], oninput: e => { const v = e.target.value.trim(); if (/^#[0-9a-f]{6}$/i.test(v)) { box.value = v; set(v); } } });
        const box = h("input", { id, type: "color", value: o[f.key], "aria-describedby": about, oninput: e => { text.value = e.target.value; set(e.target.value); } });
        return wrap(h("div", { class: "colour" }, box, text));
      },
      icon: () => {
        const b = h("button", { class: "btn", type: "button", id, onclick: () => pickIcon(o[f.key], v => { set(v); draw(); }) });
        const draw = () => b.replaceChildren(icon(o[f.key]), "Change icon");
        draw();
        return wrap(b);
      },
      image: () => chosen("image"), document: () => chosen("document"),
      list: () => list(f, o),
    };
    const checked = problem => {
      const error = h("p", { class: "error", id: `${id}e`, hidden: true });
      const box = wrap(h("input", { id, value: o[f.key], inputmode: "url", "aria-describedby": `${id}e ${about || ""}`.trim(), oninput: e => { set(e.target.value.trim()); check(); } }), error);
      const check = () => { const p = problem(o[f.key]); error.textContent = p; error.hidden = !p; box.classList.toggle("bad", !!p); };
      check();
      return box;
    };
    const chosen = kind => {
      const shot = h("div", { class: "shot" }), label = h("span");
      const draw = () => {
        const v = o[f.key];
        shot.replaceChildren(v && kind === "image" ? h("img", { src: link(v), alt: "" }) : v ? "PDF" : "None");
        label.textContent = v ? nameOf(v) : kind === "image" ? "No picture" : "No document";
      };
      draw();
      return h("div", { class: "field" }, h("p", { class: "name" }, f.name), h("div", { class: "picked" }, shot, h("div", { class: "what" }, label,
        h("button", { class: "btn", "aria-label": `Change: ${f.name}`, onclick: () => pick(kind, o[f.key], v => { set(v); draw(); }) }, "Change"))), hint);
    };
    return kinds[f.kind || "text"]();
  };
  const fields = (all, o) => h("div", { class: "fields" }, all.map(f => Array.isArray(f) ? h("div", { class: "pair" }, f.map(x => field(x, o))) : field(f, o)));

  const list = (f, o) => {
    const box = h("div", { class: "field list" });
    const items = o[f.key];
    const draw = focus => {
      const title = x => (f.title ? f.title(x) : x.title || x.name || x.text) || `New ${f.one}`;
      const move = (i, by) => { items.splice(i + by, 0, ...items.splice(i, 1)); changed(); draw([i + by, by < 0 ? "up" : "down"]); };
      box.replaceChildren(h("p", { class: "name" }, f.name), f.hint ? h("p", { class: "hint none" }, f.hint) : "", ...items.map((x, i) => {
        const inside = h("div", { hidden: !opened.has(x) }), name = h("span", {}, title(x));
        const open = h("button", { class: "open", "aria-expanded": String(opened.has(x)), onclick: () => {
          if (opened.has(x)) opened.delete(x); else opened.add(x);
          fill();
        } }, name);
        const fill = () => {
          const on = opened.has(x);
          open.setAttribute("aria-expanded", String(on));
          inside.hidden = !on;
          inside.className = on ? "fields" : "";
          if (on && !inside.firstChild) inside.append(...f.fields.map(y => Array.isArray(y) ? h("div", { class: "pair" }, y.map(z => field(z, x))) : field(y, x)));
        };
        fill();
        inside.addEventListener("input", () => { name.textContent = title(x); });
        const tool = (what, label, run, off) => h("button", { class: `tool ${what === "bin" ? "del" : ""}`, "data-tool": what, "aria-label": `${label}: ${title(x)}`, title: label, disabled: off, onclick: run }, icon(what));
        return h("div", { class: "item" }, h("div", { class: "head" }, open,
          tool("up", "Move up", () => move(i, -1), i === 0), tool("down", "Move down", () => move(i, 1), i === items.length - 1),
          tool("copy", "Duplicate", () => { const c = clone(x); items.splice(i + 1, 0, c); opened.add(c); changed(); draw([i + 1]); }),
          tool("bin", "Remove", () => {
            items.splice(i, 1);
            changed();
            draw();
            toast(`Removed: ${title(x)}`, { action: "Undo", run: () => { items.splice(i, 0, x); changed(); draw(); } });
          })), inside);
      }), items.length ? "" : h("p", { class: "none" }, `No ${f.one} yet.`), h("button", { class: "btn", onclick: () => {
        const n = clone(f.model);
        items.push(n);
        opened.add(n);
        changed();
        draw([items.length - 1]);
      } }, `Add ${f.one}`));
      if (focus) {
        const it = box.querySelectorAll(":scope > .item")[focus[0]];
        const b = it.querySelector(`:scope > .head [data-tool=${focus[1] || "none"}]:not(:disabled)`) || it.querySelector(".open");
        b.focus();
        if (!focus[1]) it.scrollIntoView({ block: "nearest" });
      }
    };
    draw();
    return box;
  };

  /* ---------- What each page contains ---------- */
  const pagesOf = d => {
    const heading = [{ key: "label", name: "Small text above the title" }, { key: "title", kind: "lines", name: "Title", hint: "Each line here is a line on the site." }];
    const rows = (key, name, one) => ({ key, kind: "list", name, one, model: { icon: "box", title: "", text: "" }, fields: [{ key: "title", name: "Title" }, { key: "text", name: "Text" }, { key: "icon", kind: "icon", name: "Icon" }] });
    const side = { key: "image", kind: "image", name: "Picture beside the title", hint: "Optional." };
    return {
      home: { title: "Home", section: "home", intro: "The first screen visitors see.", at: "home", fields: [
        { key: "label", kind: "lines", name: "Small text above the title", hint: "One per line." }, heading[1], { key: "subtitle", name: "Text under the title" },
        { key: "tags", kind: "lines", name: "Keywords", hint: "One per line." },
        { key: "animated", kind: "toggle", name: "Show the moving 3D car", hint: "Turn it off to show your own picture." },
        { key: "image", kind: "image", name: "Picture", hint: "Shown when the 3D car is off, or on devices that cannot display it." },
        rows("highlights", "Highlights at the bottom", "highlight")] },
      about: { title: "About", section: "about", at: "about", fields: [...heading, { key: "text", kind: "area", rows: 6, name: "Text" },
        { key: "glanceTitle", name: "Title of the box" }, rows("glance", "Lines of the box", "line"), { key: "skillsTitle", name: "Title of the skills" },
        { key: "skills", kind: "list", name: "Skills", one: "skill", model: d.about.skills[0], fields: [{ key: "name", name: "Name" }, { key: "icon", kind: "icon", name: "Icon" }] }] },
      projects: { title: "Projects", section: "projects", at: "projects", fields: [...heading, { key: "text", kind: "area", rows: 2, name: "Text" },
        { key: "items", kind: "list", name: "Projects", one: "project", model: { tag: "", title: "", text: "", image: "", photos: [], details: "", files: [], tools: [], link: "" }, fields: [
          [{ key: "title", name: "Title" }, { key: "tag", name: "Label on the picture" }], { key: "text", kind: "area", rows: 2, name: "Short text on the card" },
          { key: "image", kind: "image", name: "Cover picture" },
          { key: "photos", kind: "list", name: "Photos in the project window", one: "photo", title: x => x.text || nameOf(x.image), model: { image: "", text: "" }, fields: [{ key: "image", kind: "image", name: "Picture" }, { key: "text", name: "Caption" }] },
          { key: "details", kind: "area", rows: 6, name: "Description in the project window" },
          { key: "files", kind: "list", name: "Documents", one: "document", model: { name: "", file: "" }, fields: [{ key: "name", name: "Text of the button" }, { key: "file", kind: "document", name: "PDF" }] },
          { key: "tools", kind: "lines", name: "Tools used", hint: "One per line." }, { key: "link", kind: "address", name: "Link", hint: "Optional, for example a video or a web page." }] }, side] },
      experience: { title: "Experience", section: "experience", at: "experience", fields: [...heading, { key: "text", kind: "area", rows: 3, name: "Text" },
        { key: "groups", kind: "list", name: "Groups", one: "group", hint: "For example internships, then team experience.", model: { title: "", items: [] }, fields: [{ key: "title", name: "Title of the group" },
          { key: "items", kind: "list", name: "Entries", one: "entry", model: { date: "", title: "", text: "", tag: "" }, fields: [{ key: "title", name: "Company or team" }, { key: "text", name: "Role" }, [{ key: "date", name: "Dates" }, { key: "tag", name: "Label" }]] }] },
        rows("summary", "Summary on the left", "line")] },
      certifications: { title: "Certifications", section: "certifications", at: "certifications", fields: [...heading, { key: "text", kind: "area", rows: 2, name: "Text" },
        { key: "items", kind: "list", name: "Certificates", one: "certificate", model: d.certifications.items[0], fields: [[{ key: "title", name: "Title" }, { key: "issuer", name: "Issued by" }], [{ key: "text", name: "Full name" }, { key: "date", name: "Date" }],
          { key: "image", kind: "image", name: "Picture of the certificate" }, { key: "link", kind: "address", name: "Verification page" }, { key: "verified", kind: "toggle", name: "Show the green \"Verified\" label" }] }, side] },
      contact: { title: "Contact", section: "contact", at: "contact", fields: [...heading, { key: "text", kind: "area", rows: 3, name: "Text" }, { key: "email", kind: "address", name: "Email address" },
        { key: "links", kind: "list", name: "Other links", one: "link", model: d.contact.links[0], fields: [{ key: "title", name: "Name" }, { key: "text", name: "Text shown" }, { key: "url", kind: "address", name: "Address" }, { key: "icon", kind: "icon", name: "Icon" }] },
        { key: "showForm", kind: "toggle", name: "Show the message form", hint: "The two settings below are only used when it is shown." }, { key: "formTitle", name: "Title of the message form" }, { key: "formEndpoint", kind: "address", name: "Address that receives the messages", hint: "Empty: the visitor's email app opens. To receive messages directly, create a free form on formspree.io and paste its address here." },
        { key: "image", kind: "image", name: "Picture in the corner" }] },
      general: { title: "General", intro: "Your name, CV and the information search engines show.", at: "home", build: () => [
        fields([{ key: "name", name: "Your name" }, { key: "cv", kind: "document", name: "CV", hint: "The file behind the \"Download CV\" buttons." }, { key: "linkedin", kind: "address", name: "LinkedIn (button in the menu)" },
          { key: "pageTitle", name: "Title in the browser tab and in search results" }, { key: "description", kind: "area", rows: 3, name: "Description in search results" }], content),
        h("h2", { style: "margin:28px 0 12px" }, "School"),
        fields([{ key: "url", kind: "address", name: "Website of the school" }, { key: "names", kind: "lines", name: "Names that link to it", hint: "One per line, longest first. They become links on Home and in About." }], content.school),
        h("div", { style: "margin-top:28px" }, field({ key: "photoCredits", kind: "list", name: "Photo credits in the footer", one: "credit", hint: "Only for photos whose licence asks for it.", model: { text: "", url: "" }, fields: [{ key: "text", name: "Name" }, { key: "url", kind: "address", name: "Address" }] }, content))] },
      sections: { title: "Menu and sections", intro: "Rename, hide or reorder the sections. Home always stays first.", at: "home", build: sectionsPage },
      buttons: { title: "Button texts", intro: "Handy if you want the site in another language.", at: "contact", build: () => [fields([
        [{ key: "viewProjects", name: "Home: go to the projects" }, { key: "downloadCv", name: "Download the CV" }], [{ key: "contactMe", name: "About: go to contact" }, { key: "viewProject", name: "Project card" }],
        [{ key: "openProject", name: "Project window: link" }, { key: "viewCertificate", name: "Certificate card" }], [{ key: "verifyOnline", name: "Certificate window" }, { key: "verified", name: "Green label" }],
        [{ key: "formName", name: "Form: name" }, { key: "formEmail", name: "Form: email" }], [{ key: "formSubject", name: "Form: subject" }, { key: "formMessage", name: "Form: message" }], [{ key: "formSend", name: "Form: send" }, { key: "email", name: "Contact: title of the email line" }]], content.buttons)] },
      design: { title: "Design", at: "home", build: () => [fields([{ key: "main", kind: "colour", name: "Main colour", hint: "Buttons, menu, lines. Choose a dark colour, the text on it is white." }, { key: "accent", kind: "colour", name: "Second colour", hint: "Dots, icons, labels." },
        { key: "animations", kind: "toggle", name: "Content appears with a movement when scrolling", hint: "Not shown in this preview." }], content.theme),
      h("div", { class: "row", style: "margin-top:16px" }, h("button", { class: "btn", onclick: () => { Object.assign(content.theme, { main: defaults.theme.main, accent: defaults.theme.accent }); changed(); render(); } }, "Back to the original colours")),
      h("h2", { style: "margin:28px 0 12px" }, "3D car"),
      fields([{ key: "speed", kind: "range", min: 0, max: 14, step: 0.5, name: "Driving speed" }, { key: "turn", kind: "range", min: 0, max: 0.6, step: 0.02, name: "Movement of the camera" }, { key: "mouse", kind: "range", min: 0, max: 1, step: 0.05, name: "How much it follows the mouse" }], content.home.car)] },
      files: { title: "Files", intro: "Pictures and documents of the site. A file in use must be removed from its page before you can delete it.", build: filesPage },
      access: { title: "Password", intro: "Change the password of this page. Old versions of the site keep the old password's lock, so a new GitHub key is needed at the same time: create one, then delete the old one on GitHub.", build: accessPage },
      history: { title: "History", intro: online ? "Every published version of the texts and settings (the last 50). Pictures are not part of it." : "Each save keeps the previous version of the texts and settings (the last 50). Pictures are not part of it.", build: historyPage },
    };
  };
  const MENU = [["Content", ["home", "about", "projects", "experience", "certifications", "contact"]], ["Site", ["general", "sections", "buttons", "design"]], ["Tools", online ? ["files", "history", "access"] : ["files", "history"]]];
  let PAGES;

  const sectionsPage = () => {
    const box = h("div");
    const draw = focus => {
      const s = content.sections;
      box.replaceChildren(...s.map((x, i) => {
        const name = PAGES[x.id].title, fixed = x.id === "home";
        const move = by => { s.splice(i + by, 0, ...s.splice(i, 1)); changed(); draw([i + by, by < 0 ? "up" : "down"]); };
        return h("div", { class: "section-row" }, h("span", {}, name),
          h("input", { value: x.menu, "aria-label": `Name of ${name} in the menu`, oninput: e => { x.menu = e.target.value; changed(); } }),
          h("label", { class: "toggle" }, h("input", { type: "checkbox", role: "switch", checked: x.show || fixed, disabled: fixed, "aria-label": `Show ${name}`, onchange: e => { x.show = e.target.checked; changed(); menu(); } }), "Show"),
          h("div", { class: "row", style: "flex-wrap:nowrap;gap:0" },
            h("button", { class: "tool", "data-tool": "up", title: "Move up", "aria-label": `Move up: ${name}`, disabled: fixed || i <= 1, onclick: () => move(-1) }, icon("up")),
            h("button", { class: "tool", "data-tool": "down", title: "Move down", "aria-label": `Move down: ${name}`, disabled: fixed || i === s.length - 1, onclick: () => move(1) }, icon("down"))));
      }));
      if (focus) (box.children[focus[0]].querySelector(`[data-tool=${focus[1]}]:not(:disabled)`) || box.children[focus[0]].querySelector("input")).focus();
    };
    // Home first, whatever the file says
    const at = content.sections.findIndex(x => x.id === "home");
    if (at > 0) content.sections.unshift(...content.sections.splice(at, 1));
    draw();
    return [box];
  };
  const filesPage = () => {
    const used = JSON.stringify(content) + saved;
    const block = (title, kind, list) => [h("h2", {}, title), h("div", { class: "row", style: "margin-top:10px" }, h("button", { class: "btn", onclick: guard(async () => { if ((await send(kind, true)).length) render(); }) }, kind === "image" ? "Add pictures" : "Add documents")),
      h("div", { class: "files" }, list.map(f => h("div", { class: "file" }, kind === "image" && h("img", { src: link(f.path), alt: "", loading: "lazy" }), h("div", {}, h("strong", {}, nameOf(f.path)), h("br"), `${size(f.size)}, ${used.includes(f.path) ? "in use" : "not used"}`),
        h("div", { class: "row" }, h("a", { class: "btn", href: link(f.path), target: "_blank", rel: "noopener", "aria-label": `Open ${nameOf(f.path)}` }, "Open"),
          !used.includes(f.path) && h("button", { class: "btn danger", "aria-label": `Delete ${nameOf(f.path)}`, onclick: guard(async () => {
            if (!await ask("Delete this file?", `${nameOf(f.path)} ${online ? "will be deleted from the site when you publish." : "will be taken off the site. A copy stays in admin/trash on this computer."}`, "Delete", true)) return;
            files = (await api("remove", { path: f.path })).files;
            git = await api("git");
            status();
            render();
          }) }, "Delete")))))];
    return [...block("Pictures", "image", files.images), ...block("Documents", "document", files.documents)];
  };
  const historyPage = () => {
    const box = h("div", {}, "Loading…");
    guard(async () => {
      const all = await api("history");
      box.replaceChildren(all.length ? h("ul", { class: "lines" }, all.map(({ id, date, before, note }) => {
        const when = new Date(date).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
        return h("li", {}, h("span", {}, before ? `Version before ${when}` : `${when}: ${note}`), h("button", { class: "btn", "aria-label": `Bring back the version of ${when}`, onclick: guard(async () => {
          content = (await api("backup", { id })).content;
          changed();
          menu();
          toast(`Old version loaded. Check the preview, then press ${online ? "Publish" : "Save"} to keep it.`);
        }) }, "Bring back"));
      })) : "Nothing here yet. The first version appears after your first save.");
    })();
    return [box];
  };

  const NEW_KEY = "https://github.com/settings/personal-access-tokens/new";
  const accessPage = () => {
    const a = h("input", { id: "np", type: "password", autocomplete: "new-password" }), b = h("input", { id: "nk", type: "password", autocomplete: "off" });
    const button = h("button", { class: "btn primary", onclick: guard(async () => {
      if (a.value.length < 8) throw new Error("Use at least 8 characters.");
      if (!b.value.trim()) throw new Error("Paste a new GitHub key.");
      button.disabled = true;
      try { await online.changeAccess(a.value, b.value.trim()); a.value = b.value = ""; toast("Password changed. Now delete the old key on GitHub."); } finally { button.disabled = false; }
    }) }, "Change password");
    return [h("div", { class: "fields" }, h("div", { class: "field" }, h("label", { for: "np" }, "New password"), a), h("div", { class: "field" }, h("label", { for: "nk" }, "New GitHub key"), b,
      h("p", { class: "hint" }, h("a", { href: NEW_KEY, target: "_blank", rel: "noopener" }, "Create a key on GitHub"), ` for the repository ${online.repo} only, with "Contents: Read and write".`)), h("div", {}, button))];
  };

  /* ---------- Page and preview ---------- */
  const menu = () => $("#pages").replaceChildren(...MENU.flatMap(([title, all]) => [h("h2", {}, title), ...all.map(id => {
    const s = content.sections.find(x => x.id === id), off = s && !s.show && id !== "home";
    return h("button", { "aria-current": id === page ? "page" : undefined, onclick: () => go(id) }, PAGES[id].title, off && h("small", {}, "hidden"));
  })]));
  const render = () => {
    const p = PAGES[page], top = form.scrollTop;
    form.replaceChildren(h("h1", {}, p.title), h("p", { class: "intro" }, p.intro || ""), ...(p.build ? p.build() : [fields(p.fields, content[p.section])]));
    form.scrollTop = top;
  };
  const go = id => {
    page = PAGES[id] ? id : "home";
    history.replaceState(null, "", `#${page}`);
    menu();
    render();
    form.scrollTop = 0;
    if (PAGES[page].at) refreshPreview(true);
  };
  let width = 1366, frame = null, shown = "";
  const screen = $("#screen");
  const fit = f => {
    if (!f) return;
    const k = Math.min(1, screen.clientWidth / width);
    Object.assign(f.style, { width: `${width}px`, height: `${screen.clientHeight / k}px`, transform: `scale(${k})`, left: `${Math.max(0, (screen.clientWidth - width * k) / 2)}px` });
  };
  let run = 0;
  const refreshPreview = async jump => {
    if (!screen.clientWidth) return;
    const mine = ++run, visible = content.sections.find(s => s.id === PAGES[page].at);
    const at = PAGES[page].at && (visible.show || visible.id === "home") ? PAGES[page].at : shown || "home";
    await api("draft", content);
    if (mine !== run) return;
    const next = h("iframe", { class: "next", title: "Preview of the site", ...(online ? { srcdoc: online.preview() } : { src: `/preview/?${mine}#${at}` }) });
    // The new page is prepared behind the old one, so the preview does not flash
    next.onload = () => {
      if (mine !== run) return next.remove();
      const w = next.contentWindow;
      if (online) w.document.getElementById(at)?.scrollIntoView({ behavior: "instant" });
      if (jump !== true && shown === at && frame) w.scrollTo({ top: frame.contentWindow.scrollY, behavior: "instant" });
      frame?.remove();
      next.className = "";
      frame = next;
      shown = at;
    };
    screen.append(next);
    fit(next);
  };
  addEventListener("resize", () => { fit(frame); });
  const setWidth = v => {
    width = v;
    document.querySelectorAll("[data-width]").forEach(x => x.setAttribute("aria-pressed", String(Number(x.dataset.width) === v)));
  };
  // On small screens the preview takes the place of the form
  $("#see").onclick = () => {
    const on = document.body.classList.toggle("see");
    $("#see").setAttribute("aria-pressed", String(on));
    $("#see").textContent = on ? "Edit" : "Preview";
    if (on) { if (innerWidth < 700) setWidth(390); guard(refreshPreview)(true); }
  };
  document.querySelectorAll("[data-width]").forEach(b => b.addEventListener("click", () => {
    setWidth(Number(b.dataset.width));
    guard(refreshPreview)(true);
  }));

  /* ---------- Save and publish ---------- */
  const save = async () => {
    const sent = JSON.stringify(content);
    const answer = await api("save", { content, version });
    version = answer.version;
    saved = sent;
    if (sent !== JSON.stringify(answer.content)) saved = JSON.stringify(content);
    git = await api("git");
    status();
    if (online) try { localStorage.setItem(KEEP, JSON.stringify({ version, content })); } catch { /* private browsing */ }
  };
  let busy = false;
  const saveNow = guard(async () => {
    if (online) return;
    if (busy || !dirty()) return;
    busy = true;
    try { await save(); toast("Saved on this computer."); if (page === "history") render(); } finally { busy = false; }
  });
  $("#save").onclick = saveNow;
  addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); saveNow(); } });
  $("#discard").onclick = guard(async () => {
    if (!await ask("Discard your changes?", "The texts and settings go back to the last saved version.", "Discard", true)) return;
    content = JSON.parse(saved);
    changed();
    menu();
    render();
  });
  $("#publish").onclick = guard(async () => {
    if (dirty()) await save();
    const message = h("input", { id: "message", value: "Update website content" });
    const button = h("button", { class: "btn primary", onclick: guard(async () => {
      button.disabled = true;
      button.textContent = "Publishing…";
      try {
        const answer = await api("publish", { message: message.value });
        git = answer.git;
        dialog.close();
        keep();
        toast(answer.nothing ? "Everything was already published." : online ? "Published. The site is updated in a minute or two." : "Published to GitHub.");
      } catch (e) {
        git = await api("git").catch(() => git);
        dialog.close();
        throw e;
      } finally { status(); }
    }) }, "Publish now");
    show("Publish to GitHub", true, h("p", {}, `Your changes will be sent to ${git.remote}`),
      git.changes.length ? h("ul", { class: "lines", style: "margin-top:10px;max-height:220px;overflow:auto" }, git.changes.map(c => h("li", {}, h("span", {}, c.file), c.type.includes("D") ? "deleted" : c.type === "??" || c.type.includes("A") ? "new" : "changed"))) : "",
      h("div", { class: "field", style: "margin-top:16px" }, h("label", { for: "message" }, "What did you change?"), message), h("div", { class: "end" }, closeButton("Cancel"), button));
  });
  addEventListener("beforeunload", e => { if (content && (dirty() || (online && git.changes.length))) e.preventDefault(); });

  /* ---------- Start ---------- */
  const start = async () => {
    const s = await api("state");
    ({ version, files, git, defaults } = s);
    content = s.content;
    saved = JSON.stringify(content);
    PAGES = pagesOf(defaults);
    status();
    go(page);
    if (!online) return;
    let old = null;
    try { old = JSON.parse(localStorage.getItem(KEEP)); } catch { /* nothing kept */ }
    if (old?.version === version && JSON.stringify(old.content) !== saved) {
      content = ContentFormat.complete(old.content);
      changed();
      menu();
      render();
      toast("Your unfinished changes are back. Pictures that were not published must be added again.");
    } else keep();
  };
  const login = () => {
    document.body.classList.add("locked");
    const box = h("div", { class: "login" });
    document.body.append(box);
    // One question at a time: the password, then (first time only) the GitHub key
    const step = (title, intro, name, id, yes, run) => {
      const input = h("input", { id, type: "password", autocomplete: id === "pw" ? "current-password" : "off", required: true });
      const error = h("p", { class: "error", role: "alert" }), button = h("button", { class: "btn primary" }, yes);
      box.replaceChildren(h("h1", {}, title), ...intro, h("form", { onsubmit: async e => {
        e.preventDefault();
        button.disabled = true;
        button.textContent = "Checking…";
        error.textContent = "";
        try { await run(input.value.trim()); } catch (x) { error.textContent = x.message; button.disabled = false; button.textContent = yes; input.select(); }
      } }, h("div", { class: "field" }, h("label", { for: id }, name), input, error), button));
      input.focus();
    };
    const inside = async () => { await start(); document.body.classList.remove("locked"); box.remove(); fit(frame); guard(refreshPreview)(true); };
    const askKey = expired => step(expired ? "The GitHub key must be renewed" : "One last step", [h("p", {}, "This page needs a key to save your changes on GitHub. You do this once: the key is then stored encrypted with your password, for all your devices."),
      h("ol", {}, h("li", {}, h("a", { href: NEW_KEY, target: "_blank", rel: "noopener" }, "Create a key on GitHub"), "."), h("li", {}, `Repository access: Only select repositories, then ${online.repo.split("/")[1]}.`), h("li", {}, "Permissions: Contents, Read and write."), h("li", {}, "Generate the key, copy it and paste it here."))],
    "GitHub key", "gk", "Save the key", async v => { await online.useToken(v); await inside(); });
    step("Portfolio admin", [], "Password", "pw", "Enter", async v => {
      const r = await online.enter(v);
      if (r === "in") await inside(); else askKey(r === "expired");
    });
  };
  if (online) login();
  else guard(start)().then(() => { if (!content) form.textContent = "The content could not be loaded. If you edited content.js by hand, check the quotes and commas."; });
})();
