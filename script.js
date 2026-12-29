// =========================================================
// CARTA, LIGHTBOX E REVEAL (SEU CÓDIGO ORIGINAL)
// =========================================================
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

closeLightboxButton?.addEventListener("click", closeLightbox);
lightbox?.addEventListener("click", (event) => {
  if (event.target === lightbox) closeLightbox();
});
document.addEventListener("keydown", (event) => {
  if (!lightbox || lightbox.hidden) return;

  if (event.key === "Escape") {
    closeLightbox();
  } else if (event.key === "Tab") {
    // O botão de fechar é o único controle do diálogo.
    event.preventDefault();
    closeLightboxButton?.focus();
  }
});

const currentYear = document.getElementById("current-year");
if (currentYear) currentYear.textContent = String(new Date().getFullYear());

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

// =========================================================
// EFEITOS THREE.JS (9: ESPIRAL + 10: PORTAL "RAY")
// =========================================================
function canRunSmooth3D() {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion) return false;

  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (conn && (conn.saveData || conn.effectiveType === "2g" || conn.effectiveType === "slow-2g")) {
    return false;
  }

  const isMobile = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 820;
  const lowCores = typeof navigator.hardwareConcurrency === "number" && navigator.hardwareConcurrency <= 4;
  const lowMemory = typeof navigator.deviceMemory === "number" && navigator.deviceMemory <= 3;

  if (isMobile && (lowCores || lowMemory)) return false;

  try {
    const testCanvas = document.createElement("canvas");
    const gl = testCanvas.getContext("webgl2") || testCanvas.getContext("webgl");
    if (!gl) return false;
  } catch {
    return false;
  }

  return true;
}

async function init3DEffects() {
  if (!canRunSmooth3D()) {
    document.documentElement.classList.add("is-static-fallback");
    return;
  }

  let THREE;
  try {
    THREE = await import("https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js");
  } catch (error) {
    console.warn("Os efeitos 3D não puderam ser carregados. A versão estática continuará disponível.", error);
    document.documentElement.classList.add("is-static-fallback");
    return;
  }

  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // A página continua funcional mesmo se as fontes externas falharem.
    }
  }

  try {
    initRayPortal(THREE);
  } catch (error) {
    console.warn("O portal 3D não pôde ser iniciado. A fotografia estática será exibida.", error);
    document.documentElement.classList.add("is-static-fallback");
  }

  try {
    initSpiralGallery(THREE);
  } catch (error) {
    console.warn("A galeria 3D não pôde ser iniciada. A grade de fotos continuará disponível.", error);
  }
}

// EFEITO 10: PORTAL NA LETRA ("RAY")
function initRayPortal(THREE) {
  const section = document.getElementById("portal-ray");
  const canvas = document.getElementById("ray-portal-canvas");
  if (!section || !canvas) return;

  const ui = section.querySelector(".ray-portal-ui");

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#071326");

  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 50);
  camera.position.set(0, 0, 5.2);

  const textureLoader = new THREE.TextureLoader();
  const bgMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), bgMat);
  bgMesh.position.z = -1.8;
  scene.add(bgMesh);

  let photoAspect = 4 / 3;
  textureLoader.load("assets/08-formal.png", (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    photoAspect = tex.image.width / tex.image.height;
    bgMat.map = tex;
    bgMat.needsUpdate = true;
    fitBackground();
  });

  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = 2048;
  maskCanvas.height = 1024;
  const ctx = maskCanvas.getContext("2d");

  ctx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#071326";
  ctx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);

  ctx.globalCompositeOperation = "destination-out";
  ctx.font = '700 690px "Space Grotesk", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("RAY", maskCanvas.width / 2, maskCanvas.height / 2 + 24);

  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = "rgba(197, 219, 238, 0.35)";
  ctx.lineWidth = 4;
  ctx.strokeText("RAY", maskCanvas.width / 2, maskCanvas.height / 2 + 24);

  const maskTex = new THREE.CanvasTexture(maskCanvas);
  maskTex.colorSpace = THREE.SRGBColorSpace;
  maskTex.anisotropy = 4;

  const maskMat = new THREE.MeshBasicMaterial({
    map: maskTex,
    transparent: true,
    opacity: 1,
    depthWrite: false,
  });
  const maskMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 4.2), maskMat);
  maskMesh.position.z = 0;
  scene.add(maskMesh);

  const pCount = 180;
  const pPositions = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPositions[i * 3] = (Math.random() - 0.5) * 7;
    pPositions[i * 3 + 1] = (Math.random() - 0.5) * 4.5;
    pPositions[i * 3 + 2] = -1.6 + Math.random() * 5.2;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xc5dbee,
    size: 0.025,
    transparent: true,
    opacity: 0.45,
  });
  const particles = new THREE.Points(pGeo, pMat);
  scene.add(particles);

  function fitBackground() {
    const dist = camera.position.z - bgMesh.position.z;
    const vH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
    const vW = vH * camera.aspect;
    const scale = Math.max(vW / photoAspect, vH) * 1.18;
    bgMesh.scale.set(scale * photoAspect, scale, 1);
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    const maskScale = camera.aspect < 1 ? camera.aspect * 1.25 : 1.08;
    maskMesh.scale.setScalar(maskScale);
    fitBackground();
  }

  let targetProgress = 0;
  let currentProgress = 0;
  let mouseX = 0;
  let mouseY = 0;
  let isVisible = true;
  let rafId = null;

  function updateScrollProgress() {
    const rect = section.getBoundingClientRect();
    const scrollable = Math.max(1, section.offsetHeight - window.innerHeight);
    targetProgress = THREE.MathUtils.clamp(-rect.top / scrollable, 0, 1);
  }

  window.addEventListener("scroll", updateScrollProgress, { passive: true });
  window.addEventListener("resize", resize);
  window.addEventListener(
    "pointermove",
    (e) => {
      mouseX = (e.clientX / window.innerWidth - 0.5) * 0.16;
      mouseY = (e.clientY / window.innerHeight - 0.5) * 0.1;
    },
    { passive: true }
  );

  function animate() {
    if (!isVisible) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(animate);

    currentProgress += (targetProgress - currentProgress) * 0.09;
    const eased = currentProgress * currentProgress * (3 - 2 * currentProgress);

    camera.position.z = THREE.MathUtils.lerp(5.2, 0.25, eased);
    camera.position.x += (mouseX * (1 - eased) - camera.position.x) * 0.06;
    camera.position.y += (-mouseY * (1 - eased) - camera.position.y) * 0.06;
    camera.lookAt(0, 0, -1.8);

    const fadeStart = 0.68;
    maskMat.opacity = eased < fadeStart ? 1 : THREE.MathUtils.clamp(1 - (eased - fadeStart) / (1 - fadeStart), 0, 1);
    particles.rotation.z = eased * 0.25;

    if (ui) {
      ui.style.opacity = eased > 0.8 ? "0" : "1";
    }

    renderer.render(scene, camera);
  }

  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = entries[0].isIntersecting;
      if (isVisible && !rafId) animate();
    },
    { threshold: 0.01 }
  );
  observer.observe(section);

  resize();
  updateScrollProgress();
  section.classList.add("webgl-active");
  animate();
}

// EFEITO 9: GALERIA EM ESPIRAL ARRASTÁVEL
function initSpiralGallery(THREE) {
  const gallerySection = document.getElementById("lembrancas");
  const stage = document.getElementById("spiral-stage");
  const canvas = document.getElementById("spiral-canvas");
  const captionEl = document.getElementById("spiral-caption");
  const prevBtn = document.getElementById("spiral-prev");
  const nextBtn = document.getElementById("spiral-next");

  if (!gallerySection || !stage || !canvas) return;

  const tiles = Array.from(gallerySection.querySelectorAll(".photo-grid .photo-tile"));
  if (!tiles.length) return;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
  camera.position.set(0, 0, 7.6);

  const spiralGroup = new THREE.Group();
  scene.add(spiralGroup);

  const loader = new THREE.TextureLoader();
  const cards = [];
  const total = tiles.length;
  const angleStep = 0.64;
  const yStep = 0.62;
  const radius = 3.15;

  tiles.forEach((tile, index) => {
    const src = tile.dataset.lightbox || tile.querySelector("img")?.src;
    const label = tile.querySelector("span")?.textContent?.trim() || `Foto ${index + 1}`;

    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 2.15), mat);

    const angle = index * angleStep;
    mesh.position.set(
      Math.sin(angle) * radius,
      -index * yStep,
      Math.cos(angle) * radius
    );
    mesh.rotation.y = angle;
    mesh.userData = { index, label, tile };

    loader.load(src, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      mat.map = tex;
      mat.needsUpdate = true;

      const aspect = tex.image.width / tex.image.height;
      const maxH = 2.15;
      const maxW = 2.35;
      let w = maxH * aspect;
      let h = maxH;
      if (w > maxW) {
        w = maxW;
        h = maxW / aspect;
      }
      mesh.geometry.dispose();
      mesh.geometry = new THREE.PlaneGeometry(w, h);
    });

    spiralGroup.add(mesh);
    cards.push(mesh);
  });

  let targetIndex = 0;
  let currentIndex = 0;
  let isDragging = false;
  let startX = 0;
  let dragDistance = 0;
  let lastCaptionIndex = -1;

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function clampIndex(val) {
    return THREE.MathUtils.clamp(val, 0, total - 1);
  }

  canvas.addEventListener("pointerdown", (e) => {
    isDragging = true;
    startX = e.clientX;
    dragDistance = 0;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    const dx = e.clientX - startX;
    startX = e.clientX;
    dragDistance += Math.abs(dx);
    targetIndex = clampIndex(targetIndex - dx * 0.0085);
  });

  function endDrag(e) {
    if (!isDragging) return;
    isDragging = false;

    if (dragDistance < 8) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(cards);
      if (hits.length > 0) {
        const hitCard = hits[0].object;
        const idx = hitCard.userData.index;
        if (Math.abs(idx - Math.round(currentIndex)) <= 0.4) {
          openLightbox(hitCard.userData.tile);
        } else {
          targetIndex = idx;
        }
      }
    } else {
      targetIndex = Math.round(targetIndex);
    }
  }

  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", () => {
    isDragging = false;
  });

  prevBtn?.addEventListener("click", () => {
    targetIndex = clampIndex(Math.round(targetIndex) - 1);
  });

  nextBtn?.addEventListener("click", () => {
    targetIndex = clampIndex(Math.round(targetIndex) + 1);
  });

  function resize() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w < 640 ? 9.2 : 7.6;
    camera.updateProjectionMatrix();
  }

  let isVisible = false;
  let rafId = null;

  function animate() {
    if (!isVisible) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(animate);

    currentIndex += (targetIndex - currentIndex) * 0.085;

    spiralGroup.rotation.y = -currentIndex * angleStep;
    spiralGroup.position.y = currentIndex * yStep;

    cards.forEach((card, i) => {
      const dist = Math.abs(i - currentIndex);
      const scale = THREE.MathUtils.lerp(1.06, 0.86, Math.min(dist, 1.5) / 1.5);
      card.scale.setScalar(scale);
    });

    const activeIdx = Math.round(clampIndex(currentIndex));
    if (activeIdx !== lastCaptionIndex && captionEl) {
      lastCaptionIndex = activeIdx;
      captionEl.textContent = cards[activeIdx].userData.label;
    }

    renderer.render(scene, camera);
  }

  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = entries[0].isIntersecting;
      if (isVisible && !rafId) animate();
    },
    { threshold: 0.05 }
  );
  observer.observe(stage);

  window.addEventListener("resize", resize);
  stage.hidden = false;
  gallerySection.classList.add("spiral-active");
  resize();
}

init3DEffects();
