// Scroll effects. Scrolling itself is left to the browser. Runs after main.js has built the page.
(() => {
  const main = document.getElementById("main");

  // The contact section and the footer share the last screen.
  const footer = document.getElementById("footer");
  const fit = () => document.documentElement.style.setProperty("--footer-h", footer.offsetHeight + "px");
  addEventListener("resize", fit);
  document.fonts.ready.then(fit);
  fit();

  // Visitors who ask their system for less motion get a still page.
  if (CONTENT.theme?.animations === false || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // Content rises in once, the first time it comes on screen.
  const seen = new IntersectionObserver(list => list.forEach(({ target, isIntersecting }) => {
    if (!isIntersecting) return;
    target.classList.add("seen");
    seen.unobserve(target);
  }));
  main.querySelectorAll(`.hero-text > *, .highlights > li, .about > div:first-child > *, .glance, .skills-title,
    #about .skills > li, .head > *, .grid > *, .exp > div:first-child > *, .group-title, .timeline > li, .contact > div > *, #form`).forEach(el => {
    el.classList.add("reveal");
    el.style.setProperty("--i", Math.min([...el.parentNode.children].indexOf(el), 6));
    seen.observe(el);
  });
  main.querySelectorAll(".timeline").forEach(line => {
    line.classList.add("draw");
    seen.observe(line);
  });

  // Slanted photos drift slower than the page.
  const photos = [...main.querySelectorAll(".slant img")];
  let queued = false;
  const drift = () => {
    queued = false;
    photos.forEach(img => {
      const r = img.parentNode.getBoundingClientRect();
      const t = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
      img.parentNode.style.setProperty("--shift", Math.max(-7.5, Math.min(7.5, t * -9)) + "%");
    });
  };
  addEventListener("scroll", () => {
    if (!queued) { queued = true; requestAnimationFrame(drift); }
  }, { passive: true });
  drift();
})();
