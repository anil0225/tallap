/**
 * Personal Landing Page Interactions
 * Lightweight vanilla JS — zero dependencies.
 */

document.addEventListener("DOMContentLoaded", () => {
  initLiveClock();
  initYear();
  initCursorGlow();
  initCardSpotlights();
  initScrollReveal();
  initMobileNav();
  initCopyEmail();
});

/* 1. Live Local Clock in Hero Meta Bar */
function initLiveClock() {
  const clockEl = document.getElementById("liveClock");
  if (!clockEl) return;

  const formatter = new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const update = () => {
    clockEl.textContent = formatter.format(new Date());
  };

  update();
  setInterval(update, 1000);
}

/* 2. Auto-updating Copyright Year */
function initYear() {
  const yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }
}

/* 3. Ambient Cursor Glow (Desktop pointer devices only) */
function initCursorGlow() {
  const glow = document.getElementById("cursorGlow");
  if (!glow || window.matchMedia("(pointer: coarse)").matches) return;

  let rafId = null;
  let mouseX = 0;
  let mouseY = 0;

  window.addEventListener("mousemove", (event) => {
    mouseX = event.clientX;
    mouseY = event.clientY;
    glow.style.opacity = "1";

    if (!rafId) {
      rafId = requestAnimationFrame(() => {
        glow.style.left = `${mouseX}px`;
        glow.style.top = `${mouseY}px`;
        rafId = null;
      });
    }
  });

  document.addEventListener("mouseleave", () => {
    glow.style.opacity = "0";
  });
}

/* 4. Interactive Spotlight Follow inside Bento & Project Cards */
function initCardSpotlights() {
  const cards = document.querySelectorAll(".spotlight-card");
  if (!cards.length) return;

  cards.forEach((card) => {
    card.addEventListener("mousemove", (event) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mouse-x", `${event.clientX - rect.left}px`);
      card.style.setProperty("--mouse-y", `${event.clientY - rect.top}px`);
    });
  });
}

/* 5. Smooth Scroll Reveal via IntersectionObserver */
function initScrollReveal() {
  const items = document.querySelectorAll(".reveal");
  if (!items.length) return;

  if (!("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
  );

  items.forEach((el) => observer.observe(el));
}

/* 6. Mobile Navigation Drawer */
function initMobileNav() {
  const toggle = document.getElementById("menuToggle");
  const menu = document.getElementById("mobileMenu");
  if (!toggle || !menu) return;

  const setOpen = (open) => {
    toggle.setAttribute("aria-expanded", String(open));
    menu.hidden = !open;
  };

  toggle.addEventListener("click", () => {
    const isOpen = toggle.getAttribute("aria-expanded") === "true";
    setOpen(!isOpen);
  });

  menu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });
}

/* 7. One-Click Copy Email + Toast Notification */
function initCopyEmail() {
  const btn = document.getElementById("copyEmailBtn");
  const label = document.getElementById("copyEmailLabel");
  const toast = document.getElementById("toast");
  if (!btn || !label || !toast) return;

  let toastTimer = null;

  const showToast = (message) => {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
  };

  btn.addEventListener("click", async () => {
    const email = btn.dataset.email || label.textContent.trim();
    const originalText = label.textContent;

    try {
      await navigator.clipboard.writeText(email);
      label.textContent = "Copied!";
      showToast(`Copied ${email} to clipboard`);
      setTimeout(() => {
        label.textContent = originalText;
      }, 1600);
    } catch {
      window.location.href = `mailto:${email}`;
    }
  });
}
