(() => {
  const C = CONTENT;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const icon = n => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ICONS.box}</svg>`;
  const ext = 'target="_blank" rel="noopener"';

  const title = (lines, tag = "h2") =>
    `<${tag} class="title">${lines.map(esc).join("<br>")}<span class="dot">.</span></${tag}>`;
  const label = t => `<p class="label">${[].concat(t).map(x => `<span>${esc(x)}</span>`).join('<i>·</i>')}</p>`;
  const mark = `<svg class="mark" viewBox="0 0 30 24" aria-hidden="true"><path d="M10 1h6L6 23H0zM23 1h6L19 23h-6z"/></svg>`;
  const photo = src => src ? `<div class="slant"><img src="${esc(src)}" alt=""></div>` : "";
  // Escapes the text, then links the first mention of the school to its website
  const text = s => {
    const name = C.school?.url && C.school.names.find(n => s.includes(n));
    if (!name) return esc(s);
    const i = s.indexOf(name);
    return `${esc(s.slice(0, i))}<a class="link" href="${esc(C.school.url)}" ${ext}>${esc(name)}</a>${esc(s.slice(i + name.length))}`;
  };
  const row = (o, cls = "") =>
    `<li class="row ${cls}"><span class="row-icon">${icon(o.icon)}</span><div><strong>${esc(o.title)}</strong><span>${text(o.text)}</span></div></li>`;

  const pages = ["home", "about", "projects", "experience", "certifications", "contact"];
  const cap = s => s[0].toUpperCase() + s.slice(1);

  document.title = C.pageTitle;

  $("#nav").innerHTML = `<div class="wrap nav-in">
    <a class="brand" href="#home">${mark}<span>${esc(C.name)}</span></a>
    <nav id="menu" aria-label="Main">${pages.map(p => `<a href="#${p}">${cap(p)}</a>`).join("")}</nav>
    <a class="in" href="${esc(C.linkedin)}" ${ext} aria-label="LinkedIn profile"><b>in</b></a>
    <button class="burger" aria-expanded="false" aria-controls="menu" aria-label="Menu">${icon("menu")}</button>
  </div>`;

  const { home: h, about: a, projects: p, experience: e, certifications: c, contact: k } = C;

  $("#main").innerHTML = `
  <section id="home" class="hero has-slant">
    ${photo(h.image)}
    <div class="wrap hero-text">
      ${label(h.label)}${title(h.title, "h1")}
      <p class="sub">${text(h.subtitle)}</p>
      <p class="tags">${h.tags.map(t => `<span>${esc(t)}</span>`).join("")}</p>
      <div class="btns">
        <a class="btn primary" href="#projects">View My Projects ${icon("arrow-right")}</a>
        <a class="btn" href="${esc(C.cv)}" download>${icon("download")} Download CV</a>
      </div>
    </div>
    <ul class="wrap highlights">${h.highlights.map(o => row(o)).join("")}</ul>
  </section>

  <section id="about"><div class="wrap">
    <div class="about">
      <div>
        ${label(a.label)}${title(a.title)}
        <p class="lead">${text(a.text)}</p>
        <div class="btns">
          <a class="btn primary" href="${esc(C.cv)}" download>${icon("download")} Download CV</a>
          <a class="btn" href="#contact">${icon("mail")} Contact Me</a>
        </div>
      </div>
      <div class="card glance"><h3>${esc(a.glanceTitle)}</h3><ul>${a.glance.map(o => row(o, "boxed")).join("")}</ul></div>
    </div>
    <h3 class="skills-title">${mark}${esc(a.skillsTitle)}</h3>
    <ul class="skills">${a.skills.map(s => `<li>${icon(s.icon)}${esc(s.name)}</li>`).join("")}</ul>
  </div></section>

  <section id="projects" class="${p.image ? "has-slant" : ""}">
    ${photo(p.image)}
    <div class="wrap">
      <div class="head">${label(p.label)}${title(p.title)}<p class="lead">${esc(p.text)}</p></div>
      <div class="grid">${p.items.map((x, i) => `
        <article class="card project">
          <div class="thumb"><img src="${esc(x.image)}" alt="" loading="lazy"><span>${esc(x.tag)}</span></div>
          <div class="body"><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p>
          <button class="more" data-project="${i}" aria-label="View project: ${esc(x.title)}">View Project ${icon("arrow-right")}</button></div>
        </article>`).join("")}</div>
    </div>
  </section>

  <section id="experience"><div class="wrap exp">
    <div>
      ${label(e.label)}${title(e.title)}
      <p class="lead">${esc(e.text)}</p>
      <ul class="lines">${e.summary.map(o => row(o)).join("")}</ul>
    </div>
    <div class="groups">${e.groups.map(g => `<div class="group"><h3 class="group-title">${esc(g.title)}</h3><ol class="timeline">${g.items.map(x => `
      <li><div class="card"><div><time>${esc(x.date)}</time><h4>${esc(x.title)}</h4><p>${esc(x.text)}</p></div>${x.tag ? `<span class="pill">${esc(x.tag)}</span>` : ""}</div></li>`).join("")}</ol></div>`).join("")}</div>
  </div></section>

  <section id="certifications" class="${c.image ? "has-slant" : ""}">
    ${photo(c.image)}
    <div class="wrap">
      <div class="head">${label(c.label)}${title(c.title)}<p class="lead">${esc(c.text)}</p></div>
      <div class="grid">${c.items.map((x, i) => `
        <article class="card cert${x.image ? " with-image" : ""}">
          ${x.image ? `<div class="cert-image"><img src="${esc(x.image)}" alt="" loading="lazy"></div>` : ""}
          <div class="cert-body">
          <div class="cert-top"><span class="issuer">${esc(x.issuer)}</span>${x.verified ? `<span class="pill ok">${icon("check")} Verified</span>` : ""}</div>
          <h3>${esc(x.title)}</h3><p>${esc(x.text)}</p>
          <div class="cert-foot"><span>${icon("calendar")} ${esc(x.date)}</span>${x.image
            ? `<button class="btn small cover" data-certificate="${i}" aria-label="View certificate: ${esc(x.title)}">View Certificate ${icon("arrow-right")}</button>`
            : x.link
            ? `<a class="btn small" href="${esc(x.link)}" ${ext} aria-label="View credential: ${esc(x.title)}">View Credential ${icon("arrow-up-right")}</a>`
            : `<span class="btn small off" title="Link not added yet">View Credential ${icon("arrow-up-right")}</span>`}</div>
          </div>
        </article>`).join("")}</div>
    </div>
  </section>

  <section id="contact">
    <div class="corner"><img src="${esc(k.image)}" alt="" loading="lazy"></div>
    <div class="wrap contact">
      <div>
        ${label(k.label)}${title(k.title)}
        <p class="lead">${esc(k.text)}</p>
        <ul class="lines">${[{ icon: "mail", title: "Email", text: k.email, url: "mailto:" + k.email }, ...k.links].map(o =>
          `<li><a class="row" href="${esc(o.url)}" ${o.url.startsWith("http") ? ext : ""}><span class="row-icon">${icon(o.icon)}</span><div><strong>${esc(o.title)}</strong><span>${esc(o.text)}</span></div></a></li>`).join("")}</ul>
      </div>
      <form class="card" id="form">
        <h3>${esc(k.formTitle)}</h3>
        <label><span>Your Name *</span><input name="name" autocomplete="name" required></label>
        <label><span>Your Email *</span><input name="email" type="email" autocomplete="email" required></label>
        <label class="full"><span>Subject</span><input name="subject"></label>
        <label class="full"><span>Your Message *</span><textarea name="message" rows="5" required></textarea></label>
        <div class="full send"><button class="btn primary">Send Message ${icon("arrow-right")}</button><p id="status" role="status"></p></div>
      </form>
    </div>
  </section>`;

  $("#footer").innerHTML = `<div class="wrap"><span>© ${new Date().getFullYear()} ${esc(C.name)}</span>${C.photoCredits.length
    ? `<span>Photos: ${C.photoCredits.map(x => `<a href="${esc(x.url)}" ${ext}>${esc(x.text)}</a>`).join(", ")}</span>` : ""}</div>`;

  // Mobile menu
  const burger = $(".burger"), nav = $("#nav");
  const menu = open => {
    nav.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", open);
    burger.innerHTML = icon(open ? "x" : "menu");
  };
  burger.onclick = () => menu(!nav.classList.contains("open"));
  $("#menu").onclick = ev => ev.target.closest("a") && menu(false);
  addEventListener("keydown", ev => {
    if (ev.key === "Escape" && nav.classList.contains("open")) { menu(false); burger.focus(); }
  });

  // Highlight the section being read
  const links = $$("#menu a"), secs = pages.map(id => document.getElementById(id));
  let chosen = -1;   // section picked in the menu, until the visitor scrolls
  const spy = () => {
    const y = innerHeight * 0.35;
    let cur = 0;
    secs.forEach((s, i) => { if (s.getBoundingClientRect().top <= y) cur = i; });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = secs.length - 1;
    if (chosen >= 0) cur = chosen;
    links.forEach((l, i) => i === cur ? l.setAttribute("aria-current", "true") : l.removeAttribute("aria-current"));
  };
  addEventListener("scroll", spy, { passive: true });
  links.forEach((l, i) => l.addEventListener("click", () => { chosen = i; spy(); }));
  ["wheel", "touchmove", "keydown", "pointerdown"].forEach(t => addEventListener(t, () => { chosen = -1; }, { passive: true }));
  addEventListener("resize", spy);
  // The sections did not exist when the browser first looked for the #anchor.
  if (pages.includes(location.hash.slice(1))) document.getElementById(location.hash.slice(1)).scrollIntoView({ behavior: "instant" });
  spy();

  // Project window
  const modal = $("#modal");
  const gallery = photos => `<div class="gallery">
      <a class="stage" ${ext}><img alt=""></a>
      ${photos.length > 1 ? `<button class="step prev" aria-label="Previous photo">${icon("arrow-right")}</button>
      <button class="step next" aria-label="Next photo">${icon("arrow-right")}</button>` : ""}
      <p class="caption" aria-live="polite"></p>
      ${photos.length > 1 ? `<div class="thumbs">${photos.map(f => `<button aria-label="${esc(f.text)}"><img src="${esc(f.image)}" alt=""></button>`).join("")}</div>` : ""}
    </div>`;
  let step = null;   // moves the open gallery by +1 or -1
  const startGallery = photos => {
    let at = 0;
    const thumbs = $$(".thumbs button", modal);
    const show = i => {
      at = (i + photos.length) % photos.length;
      const f = photos[at], stage = $(".stage", modal);
      stage.href = f.image;
      stage.setAttribute("aria-label", `${f.text} (open full size)`);
      $("img", stage).src = f.image;
      $(".caption", modal).textContent = `${at + 1} / ${photos.length}  ${f.text}`;
      thumbs.forEach((t, n) => t.setAttribute("aria-current", n === at));
    };
    step = by => show(at + by);
    thumbs.forEach((t, n) => { t.onclick = () => show(n); });
    if (photos.length > 1) {
      $(".prev", modal).onclick = () => step(-1);
      $(".next", modal).onclick = () => step(1);
    }
    show(0);
  };
  modal.addEventListener("close", () => { step = null; });
  modal.addEventListener("keydown", ev => {
    if (step && (ev.key === "ArrowLeft" || ev.key === "ArrowRight")) { ev.preventDefault(); step(ev.key === "ArrowLeft" ? -1 : 1); }
  });
  $("#main").addEventListener("click", ev => {
    const b = ev.target.closest("[data-project]");
    if (!b) return;
    const x = p.items[b.dataset.project];
    modal.innerHTML = `<button class="close" aria-label="Close">${icon("x")}</button>
      ${x.photos?.length ? gallery(x.photos) : `<img src="${esc(x.image)}" alt="">`}
      <div class="modal-body"><span class="pill">${esc(x.tag)}</span><h2 id="modal-title">${esc(x.title)}</h2>
      <p>${esc(x.text)}</p>${x.details ? `<p>${esc(x.details)}</p>` : ""}
      ${x.tools?.length ? `<ul class="skills">${x.tools.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
      ${x.files?.length ? `<div class="btns">${x.files.map(f => `<a class="btn" href="${esc(f.file)}" ${ext}>${esc(f.name)} ${icon("arrow-up-right")}</a>`).join("")}</div>` : ""}
      ${x.link ? `<a class="btn primary" href="${esc(x.link)}" ${ext}>Open project ${icon("arrow-up-right")}</a>` : ""}</div>`;
    modal.className = x.photos?.length ? "modal wide" : "modal";
    if (x.photos?.length) startGallery(x.photos);
    modal.showModal();
    modal.scrollTop = 0;
  });
  // Certificate window
  $("#main").addEventListener("click", ev => {
    const b = ev.target.closest("[data-certificate]");
    if (!b) return;
    const x = c.items[b.dataset.certificate];
    modal.className = "modal certificate";
    modal.innerHTML = `<button class="close" aria-label="Close">${icon("x")}</button>
      <img src="${esc(x.image)}" alt="Certificate ${esc(x.title)}, ${esc(x.text)}, ${esc(x.date)}">
      <div class="cert-bar"><div><h2 id="modal-title">${esc(x.title)}</h2><p>${esc(x.text)} · ${esc(x.date)}</p></div>
      ${x.link ? `<a class="btn small" href="${esc(x.link)}" ${ext}>Verify online ${icon("arrow-up-right")}</a>` : ""}</div>`;
    modal.showModal();
    modal.scrollTop = 0;
  });
  modal.addEventListener("click", ev => {
    if (ev.target === modal || ev.target.closest(".close")) modal.close();
  });

  // Contact form
  $("#form").addEventListener("submit", async ev => {
    ev.preventDefault();
    const f = ev.target, d = new FormData(f), status = $("#status"), btn = $("button", f);
    if (!k.formEndpoint) {
      const body = `${d.get("message")}\n\n${d.get("name")}\n${d.get("email")}`;
      location.href = `mailto:${k.email}?subject=${encodeURIComponent(d.get("subject") || "Message from your portfolio")}&body=${encodeURIComponent(body)}`;
      status.textContent = `Your email app should open. If not, write to ${k.email}.`;
      return;
    }
    btn.disabled = true;
    status.textContent = "Sending…";
    try {
      const r = await fetch(k.formEndpoint, { method: "POST", body: d, headers: { Accept: "application/json" } });
      if (!r.ok) throw new Error(r.status);
      f.reset();
      status.textContent = "Message sent. Thank you!";
    } catch {
      status.textContent = `The message was not sent. Please write to ${k.email}.`;
    }
    btn.disabled = false;
  });
})();
