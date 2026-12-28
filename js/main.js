// SPEL site — shared behaviors

// Menu behind the button (phones, upright tablets). It opens with its groups folded: a tap on a group shows its pages and folds the others.
// It closes on a link, on Esc, on a tap outside the header, when keyboard focus leaves it, and when the window gets wide enough for the link row.
const toggle = document.querySelector(".nav-toggle");
const nav = document.querySelector(".nav");
if (toggle && nav) {
  const groups = [...nav.querySelectorAll(".nav-item > a.top-link")];
  const unfold = (group) => groups.forEach((g) => {
    g.parentElement.classList.toggle("open", g === group);
    g.setAttribute("aria-expanded", String(g === group));
  });
  const setOpen = (open) => {
    nav.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    unfold(null);
    nav.scrollTop = 0;
    groups.forEach((g) => { // links in the row, buttons in the menu
      if (open) { g.setAttribute("role", "button"); return; }
      g.removeAttribute("role");
      g.removeAttribute("aria-expanded");
    });
  };
  setOpen(false);
  toggle.addEventListener("click", () => setOpen(!nav.classList.contains("open")));
  let last = { at: -Infinity }; // the latest tap on a group
  nav.addEventListener("click", (e) => {
    const link = e.target.closest("a");
    if (!link) return;
    const open = nav.classList.contains("open");
    // folding a group moves the rows below it: the second tap of a quick double tap must not open what has moved under the finger
    const second = e.detail && e.timeStamp - last.at < 400 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 30;
    if (open && second && link !== last.link) { e.preventDefault(); return; }
    if (!open || !groups.includes(link)) { setOpen(false); return; }
    e.preventDefault();
    last = { link, at: e.timeStamp, x: e.clientX, y: e.clientY };
    const item = link.parentElement;
    unfold(item.classList.contains("open") ? null : link);
    // a menu taller than the screen scrolls: keep the group and its pages in view
    nav.scrollTop = Math.min(Math.max(nav.scrollTop, item.offsetTop + item.offsetHeight - nav.clientHeight), item.offsetTop);
  });
  nav.addEventListener("keydown", (e) => {
    if (e.key !== " " || e.target.getAttribute("role") !== "button") return;
    e.preventDefault();
    if (!e.repeat) e.target.click();
  });
  window.addEventListener("resize", () => {
    if (!nav.classList.contains("open") || getComputedStyle(toggle).display !== "none") return;
    setOpen(false);
    document.activeElement.blur(); // in the link row, a focused group shows its list
  });
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest(".site-header")) setOpen(false);
  });
  const header = toggle.closest(".site-header");
  header.addEventListener("focusout", (e) => {
    if (e.relatedTarget && !header.contains(e.relatedTarget)) setOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("open")) {
      setOpen(false);
      toggle.focus();
    }
  });
}

// Link row: Research has another page in its list (Facilities). Touch screens have no hover, so there the first tap opens the list and the second opens Research.
document.querySelectorAll(".nav-item > a.top-link").forEach((link) => {
  const list = link.nextElementSibling;
  if (![...list.querySelectorAll("a")].some((a) => a.pathname !== link.pathname)) return;
  let closed = false;
  link.addEventListener("pointerdown", (e) => {
    closed = e.pointerType === "touch" && !nav.classList.contains("open") && getComputedStyle(list).display === "none";
  });
  link.addEventListener("pointercancel", () => { closed = false; }); // the finger moved on to scroll the page
  link.addEventListener("click", (e) => {
    if (closed) { e.preventDefault(); link.focus(); }
    closed = false;
  });
});

// Scroll reveal (falls back to always-visible if IntersectionObserver is unavailable)
const revealEls = document.querySelectorAll(".reveal");
// The class "js" hides the parts that fade in (see .js .reveal in CSS). It is set only here: if anything above fails, everything stays visible.
document.documentElement.classList.add("js");
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          observer.unobserve(e.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  revealEls.forEach((el) => observer.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add("in"));
}

// Computers: fetch the remaining pictures once the page is open. Printed or saved as PDF without scrolling first, they would be missing.
if (matchMedia("(pointer: fine)").matches) {
  window.addEventListener("load", () =>
    document.querySelectorAll('img[loading="lazy"]').forEach((img) => { img.loading = "eager"; }));
}

// Mark active top-level nav link by filename
const here = location.pathname.split("/").pop() || "index.html";
document.querySelectorAll(".nav a.top-link").forEach((a) => {
  if (a.getAttribute("href") === here) a.classList.add("active");
});

// A page opened at a section (board.html#gallery): fonts that arrive late move the text, so line the section up once more.
// Not after a reload or the back button, and not once the reader has started to scroll.
const section = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
const visit = performance.getEntriesByType("navigation")[0];
if (section && document.fonts && visit && visit.type === "navigate") {
  let reading = false;
  ["wheel", "touchstart", "pointerdown", "keydown"].forEach((type) =>
    window.addEventListener(type, () => { reading = true; }, { once: true, passive: true }));
  window.addEventListener("load", () => document.fonts.ready.then(() => requestAnimationFrame(() => {
    if (!reading) section.scrollIntoView({ behavior: "instant" });
  })));
}

// Drag-to-scroll for horizontal cover strips (mouse only; touch already scrolls natively)
document.querySelectorAll(".cover-strip").forEach((strip) => {
  let down = false, moved = false, startX = 0, startLeft = 0;
  const THRESHOLD = 6; // px of movement before a press counts as a drag

  const onMove = (e) => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (!moved && Math.abs(dx) > THRESHOLD) { moved = true; strip.classList.add("dragging"); }
    if (moved) strip.scrollLeft = startLeft - dx;
  };
  const onUp = () => {
    down = false;
    strip.classList.remove("dragging");
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    setTimeout(() => { moved = false; }, 0); // after the click that ends a drag, so that Enter and taps open covers again
  };

  strip.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    if (e.target.closest("figcaption")) return; // let text be selected instead of panning
    down = true; moved = false;
    startX = e.clientX; startLeft = strip.scrollLeft;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  });

  // A drag must not open the cover's link; a plain click still does
  strip.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
  // Suppress the browser's native image ghost-drag
  strip.addEventListener("dragstart", (e) => e.preventDefault());
});
