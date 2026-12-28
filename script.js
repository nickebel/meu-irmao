const letterButton = document.querySelector("#open-letter");
const letterMessage = document.querySelector("#letter-message");

letterButton?.addEventListener("click", () => {
  const isOpen = letterButton.getAttribute("aria-expanded") === "true";
  letterButton.setAttribute("aria-expanded", String(!isOpen));
  letterMessage.hidden = isOpen;
  letterButton.innerHTML = isOpen
    ? 'ABRIR MINHA CARTA <span aria-hidden="true">↗</span>'
    : 'FECHAR MINHA CARTA <span aria-hidden="true">↙</span>';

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
closeLightboxButton?.addEventListener("click", closeLightbox);
lightbox?.addEventListener("click", (event) => {
  if (event.target === lightbox) closeLightbox();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && lightbox && !lightbox.hidden) closeLightbox();
});

const revealItems = document.querySelectorAll(".story-card, .blue-photo-strip, .photo-tile, .thank-you-copy");
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries, currentObserver) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        currentObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  revealItems.forEach((item) => {
    item.classList.add("reveal");
    observer.observe(item);
  });
} else {
  revealItems.forEach((item) => item.classList.add("visible"));
}
