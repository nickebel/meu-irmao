const letterButton = document.querySelector("#open-letter");
const letterMessage = document.querySelector("#letter-message");

const openIcon = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';
const closeIcon = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 7 7 17m0-9v9h9"/></svg>';

letterButton?.addEventListener("click", () => {
  const isOpen = letterButton.getAttribute("aria-expanded") === "true";
  letterButton.setAttribute("aria-expanded", String(!isOpen));
  letterMessage.hidden = isOpen;
  letterButton.innerHTML = isOpen
    ? `ABRIR MINHA CARTA ${openIcon}`
    : `FECHAR MINHA CARTA ${closeIcon}`;

  if (!isOpen) {
    window.setTimeout(() => letterMessage.scrollIntoView({ behavior: "smooth", block: "nearest" }), 80);
  }
});

const lightbox = document.querySelector("#lightbox");
const lightboxImage = document.querySelector("#lightbox-image");
const closeLightboxButton = document.querySelector("#close-lightbox");
let previouslyFocusedElement = null;

function openLightbox(button) {
  previouslyFocusedElement = document.activeElement;
  lightboxImage.src = button.dataset.lightbox;
  lightboxImage.alt = button.dataset.alt || "Foto da galeria";
  lightbox.hidden = false;
  document.body.classList.add("locked");
  closeLightboxButton.focus();
}

function closeLightbox() {
  lightbox.hidden = true;
  lightboxImage.src = "";
  document.body.classList.remove("locked");
  previouslyFocusedElement?.focus();
}

document.querySelectorAll("[data-lightbox]").forEach((button) => {
  button.addEventListener("click", () => openLightbox(button));
});
document.addEventListener("memory:open", (event) => {
  const photo = event.detail;
  if (!photo || !photo.src || !lightbox || !lightboxImage) return;
  previouslyFocusedElement = document.querySelector("#depth-gallery-stage") || document.activeElement;
  lightboxImage.src = photo.src;
  lightboxImage.alt = photo.alt || "Fotografia da nossa história";
  lightbox.hidden = false;
  document.body.classList.add("locked");
  closeLightboxButton?.focus();
});
closeLightboxButton?.addEventListener("click", closeLightbox);
lightbox?.addEventListener("click", (event) => {
  if (event.target === lightbox) closeLightbox();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && lightbox && !lightbox.hidden) closeLightbox();
});

const revealItems = document.querySelectorAll(".section-heading, .gallery-heading, .blue-intro-grid, .blue-photo-strip, .story-card, .thank-you h2, .thank-you-copy, .photo-tile, .letter-label, .letter-content, .footer");
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries, currentObserver) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        currentObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  revealItems.forEach((item, index) => {
    item.style.setProperty("--reveal-delay", `${(index % 4) * 75}ms`);
    item.classList.add("reveal");
    observer.observe(item);
  });
} else {
  revealItems.forEach((item) => item.classList.add("visible"));
}
