const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
const memory = Number(navigator.deviceMemory || 0);
const cores = Number(navigator.hardwareConcurrency || 0);
const saveData = Boolean(navigator.connection && navigator.connection.saveData);
const lowPowerDevice = saveData || (memory > 0 && memory <= 4 && cores > 0 && cores <= 4) ||
  (coarsePointer && cores > 0 && cores <= 4 && memory === 0);
const webglAvailable = (() => {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(window.WebGLRenderingContext &&
      (canvas.getContext("webgl") || canvas.getContext("experimental-webgl")));
  } catch (_) {
    return false;
  }
})();
const canAnimateInThree = !reducedMotion && !lowPowerDevice && webglAvailable;
if (!canAnimateInThree) document.documentElement.classList.add("three-lite-mode");

let threePromise;
function loadThree() {
  if (!threePromise) {
    threePromise = import(THREE_URL).catch((error) => {
      threePromise = null;
      throw error;
    });
  }
  return threePromise;
}

/* GALERIA EM ESPIRAL ------------------------------------------------------- */
function createCardTexture(THREE, photo, onReady) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 640;
  const context = canvas.getContext("2d");

  context.fillStyle = "#fbf9e4";
  context.fillRect(0, 0, 512, 640);
  context.fillStyle = "#d9e1e8";
  context.fillRect(18, 18, 476, 532);

  const image = new Image();
  image.decoding = "async";
  image.onload = () => {
    const box = { x: 22, y: 22, width: 468, height: 524 };
    const scale = Math.max(box.width / image.width, box.height / image.height);
    const sourceWidth = box.width / scale;
    const sourceHeight = box.height / scale;
    const sourceX = (image.width - sourceWidth) / 2;
    const sourceY = (image.height - sourceHeight) / 2;
    context.drawImage(
      image,
      sourceX, sourceY, sourceWidth, sourceHeight,
      box.x, box.y, box.width, box.height
    );
    context.fillStyle = "#122c4f";
    context.font = "700 18px 'DM Sans', Arial, sans-serif";
    context.textBaseline = "middle";
    context.fillText(photo.label.toUpperCase(), 22, 588, 440);
    context.fillStyle = "#5b88b2";
    context.fillRect(22, 615, 35, 3);
    texture.needsUpdate = true;
    if (onReady) onReady();
  };
  image.onerror = () => {
    context.fillStyle = "#122c4f";
    context.font = "italic 46px Georgia, serif";
    context.textAlign = "center";
    context.fillText("uma lembrança", 256, 300);
    texture.needsUpdate = true;
    if (onReady) onReady();
  };
  image.src = photo.src;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function setupSpiralGallery(THREE) {
  const gallery = document.querySelector("#lembrancas");
  const stage = document.querySelector("#spiral-stage");
  const canvas = document.querySelector("#spiral-canvas");
  if (!gallery || !stage || !canvas || gallery.classList.contains("spiral-ready")) return;

  const photoButtons = Array.from(document.querySelectorAll(".photo-tile"));
  if (!photoButtons.length) return;

  stage.hidden = false;
  stage.style.display = "block";
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      powerPreference: "high-performance"
    });
  } catch (_) {
    stage.hidden = true;
    stage.style.display = "";
    return;
  }

  const bounds = stage.getBoundingClientRect();
  if (!bounds.width || !bounds.height) {
    stage.hidden = true;
    stage.style.display = "";
    renderer.dispose();
    return;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, bounds.width / bounds.height, 0.1, 80);
  camera.position.set(0, 0, 10.8);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(bounds.width, bounds.height, false);
  renderer.setClearColor(0x0b1d34, 0);

  const orbit = new THREE.Group();
  orbit.rotation.y = -0.5;
  scene.add(orbit);

  const ringMaterial = new THREE.MeshBasicMaterial({
    color: 0x779ec5,
    transparent: true,
    opacity: 0.2,
    depthWrite: false
  });
  [-1.75, 0, 1.75].forEach((height) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.009, 5, 112), ringMaterial);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = height;
    scene.add(ring);
  });

  const starCount = 100;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    starPositions[i * 3] = (Math.random() - 0.5) * 12;
    starPositions[i * 3 + 1] = (Math.random() - 0.5) * 7;
    starPositions[i * 3 + 2] = (Math.random() - 0.5) * 8;
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(
    starGeometry,
    new THREE.PointsMaterial({ color: 0xa8c6e3, size: 0.025, transparent: true, opacity: 0.55 })
  );
  scene.add(stars);

  const cardGeometry = new THREE.PlaneGeometry(1.38, 1.73);
  const cardMeshes = [];
  photoButtons.forEach((button, index) => {
    const photo = {
      src: button.dataset.lightbox,
      alt: button.dataset.alt || "Fotografia da nossa história",
      label: (button.querySelector("span")?.textContent || (String(index + 1))).trim()
    };
    const material = new THREE.MeshBasicMaterial({
      map: createCardTexture(THREE, photo),
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const card = new THREE.Mesh(cardGeometry, material);
    const angle = index * 0.76;
    const radius = 3.05;
    card.position.set(
      Math.sin(angle) * radius,
      (index - (photoButtons.length - 1) / 2) * 0.59,
      Math.cos(angle) * radius
    );
    card.rotation.y = angle;
    card.userData.photo = photo;
    orbit.add(card);
    cardMeshes.push(card);
  });

  gallery.classList.add("spiral-ready");
  stage.style.display = "";
  stage.setAttribute("aria-label", "Galeria tridimensional. Arraste para girar as fotografias ou use as setas do teclado. Clique em uma fotografia para ampliá-la.");

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let dragging = false;
  let pointerId = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let moved = false;
  let velocity = 0;
  let visible = true;
  let animationFrame = 0;
  let previousTime = 0;

  function updatePointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function openCardAt(event) {
    updatePointer(event);
    raycaster.setFromCamera(pointer, camera);
    const intersections = raycaster.intersectObjects(cardMeshes, false);
    if (!intersections.length) return;
    const photo = intersections[0].object.userData.photo;
    window.dispatchEvent(new CustomEvent("memory:open", { detail: photo }));
  }

  stage.addEventListener("pointerdown", (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    dragging = true;
    pointerId = event.pointerId;
    moved = false;
    startX = lastX = event.clientX;
    startY = lastY = event.clientY;
    velocity = 0;
    if (stage.setPointerCapture) stage.setPointerCapture(pointerId);
  });

  stage.addEventListener("pointermove", (event) => {
    if (!dragging || event.pointerId !== pointerId) return;
    const deltaX = event.clientX - lastX;
    const deltaY = event.clientY - lastY;
    if (Math.abs(event.clientX - startX) + Math.abs(event.clientY - startY) > 6) moved = true;
    orbit.rotation.y += deltaX * 0.008;
    orbit.rotation.x = THREE.MathUtils.clamp(orbit.rotation.x + deltaY * 0.002, -0.24, 0.24);
    velocity = deltaX * 0.00018;
    lastX = event.clientX;
    lastY = event.clientY;
  });

  function finishDrag(event) {
    if (!dragging || (event && event.pointerId !== pointerId)) return;
    dragging = false;
    if (stage.hasPointerCapture && stage.hasPointerCapture(pointerId)) {
      stage.releasePointerCapture(pointerId);
    }
    if (!moved && event) openCardAt(event);
    pointerId = null;
  }
  stage.addEventListener("pointerup", finishDrag);
  stage.addEventListener("pointercancel", finishDrag);
  stage.addEventListener("lostpointercapture", () => {
    dragging = false;
    pointerId = null;
  });

  stage.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      orbit.rotation.y -= 0.28;
      event.preventDefault();
    } else if (event.key === "ArrowRight") {
      orbit.rotation.y += 0.28;
      event.preventDefault();
    }
  });

  function resize() {
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
    renderer.setSize(rect.width, rect.height, false);
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage);

  function animate(time) {
    animationFrame = 0;
    if (!visible || document.hidden) return;
    const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.05) : 0;
    previousTime = time;
    if (!dragging) {
      orbit.rotation.y += delta * 0.025 + velocity;
      velocity *= 0.94;
      orbit.rotation.x *= 0.985;
    }
    stars.rotation.y += delta * 0.008;
    renderer.render(scene, camera);
    animationFrame = requestAnimationFrame(animate);
  }
  function startAnimation() {
    if (visible && !document.hidden && !animationFrame) {
      animationFrame = requestAnimationFrame(animate);
    }
  }

  const visibilityObserver = new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting);
    if (visible) {
      previousTime = 0;
      startAnimation();
    } else if (animationFrame) {
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    }
  }, { threshold: 0.02 });
  visibilityObserver.observe(stage);
  document.addEventListener("visibilitychange", startAnimation);
  startAnimation();

  window.addEventListener("pagehide", () => {
    if (animationFrame) cancelAnimationFrame(animationFrame);
    resizeObserver.disconnect();
    visibilityObserver.disconnect();
    renderer.dispose();
    cardGeometry.dispose();
    ringMaterial.dispose();
    starGeometry.dispose();
    stars.material.dispose();
    cardMeshes.forEach((card) => card.material.map?.dispose());
  }, { once: true });
}

/* PORTAL DA LETRA F -------------------------------------------------------- */
const portal = document.querySelector("#letter-portal");
const portalCanvas = document.querySelector("#letter-portal-canvas");
const portalTrigger = document.querySelector("#letter-portal-trigger");
const portalClose = document.querySelector("#letter-portal-close");
const destination = document.querySelector("#nossa-historia");
let portalFrame = 0;
let portalRenderer = null;
let portalResizeHandler = null;
let portalFinished = false;
let portalTimer = 0;

function disposePortalScene() {
  if (portalFrame) cancelAnimationFrame(portalFrame);
  portalFrame = 0;
  if (portalTimer) window.clearTimeout(portalTimer);
  portalTimer = 0;
  if (portalRenderer) {
    portalRenderer.dispose();
    portalRenderer = null;
  }
}

function closePortal(enterStory) {
  if (!portal || portal.hidden) return;
  portalFinished = true;
  disposePortalScene();
  document.body.classList.remove("locked");
  if (enterStory && destination) {
    destination.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  portal.classList.add("is-leaving");
  if (!enterStory) portalTrigger?.focus();
  window.setTimeout(() => {
    portal.hidden = true;
    portal.classList.remove("is-leaving", "is-static");
    portal.setAttribute("aria-hidden", "true");
  }, 760);
}

function showStillPortal() {
  if (!portal || portal.hidden) return;
  portal.classList.add("is-static");
  portalTimer = window.setTimeout(() => closePortal(true), 1250);
}

function createLetterPortalScene(THREE) {
  const renderer = new THREE.WebGLRenderer({
    canvas: portalCanvas,
    alpha: false,
    antialias: false,
    powerPreference: "high-performance"
  });
  portalRenderer = renderer;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(0x07192f, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    43,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  );
  camera.position.set(0, 0, 15);

  const glyphCanvas = document.createElement("canvas");
  glyphCanvas.width = 1024;
  glyphCanvas.height = 1024;
  const glyphContext = glyphCanvas.getContext("2d");
  glyphContext.clearRect(0, 0, 1024, 1024);
  glyphContext.textAlign = "center";
  glyphContext.textBaseline = "middle";
  glyphContext.font = 'italic 800 860px "Playfair Display", Georgia, serif';
  glyphContext.shadowColor = "#8fb8df";
  glyphContext.shadowBlur = 52;
  const gradient = glyphContext.createLinearGradient(270, 170, 750, 850);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.56, "#c7e1fa");
  gradient.addColorStop(1, "#759fca");
  glyphContext.fillStyle = gradient;
  glyphContext.fillText("f", 512, 500);

  const glyphTexture = new THREE.CanvasTexture(glyphCanvas);
  glyphTexture.colorSpace = THREE.SRGBColorSpace;
  const glyph = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 8.2),
    new THREE.MeshBasicMaterial({
      map: glyphTexture,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  scene.add(glyph);

  const rings = [];
  [2.8, 3.9, 5.05].forEach((radius, index) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, index === 0 ? 0.026 : 0.012, 6, 144),
      new THREE.MeshBasicMaterial({
        color: index === 0 ? 0x8fb8df : 0x436f9d,
        transparent: true,
        opacity: index === 0 ? 0.78 : 0.42
      })
    );
    ring.position.z = -2.6 - index * 0.72;
    scene.add(ring);
    rings.push(ring);
  });

  const count = 150;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 15;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 10;
    positions[i * 3 + 2] = -9 + Math.random() * 18;
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const starMaterial = new THREE.PointsMaterial({
    color: 0xb4d2f0,
    size: 0.035,
    transparent: true,
    opacity: 0.8
  });
  const stars = new THREE.Points(starGeometry, starMaterial);
  scene.add(stars);

  const resize = () => {
    if (!portalRenderer) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  };
  portalResizeHandler = resize;
  window.addEventListener("resize", portalResizeHandler);

  const started = performance.now();
  const duration = 2450;
  portalFinished = false;

  function animate(now) {
    if (!portalRenderer || portal.hidden || portalFinished) return;
    const progress = Math.min((now - started) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    camera.position.z = 15 - eased * 17.4;
    camera.position.x = Math.sin(progress * Math.PI) * 0.22;
    camera.rotation.z = progress * 0.055;
    glyph.rotation.z = Math.sin(progress * Math.PI * 1.2) * 0.025;
    glyph.rotation.y = Math.sin(progress * Math.PI) * 0.06;
    rings.forEach((ring, index) => {
      ring.rotation.z += 0.0018 * (index % 2 === 0 ? 1 : -1);
    });
    stars.rotation.z -= 0.0007;
    renderer.render(scene, camera);

    if (progress < 1) {
      portalFrame = requestAnimationFrame(animate);
    } else {
      portalFinished = true;
      closePortal(true);
      glyph.geometry.dispose();
      glyph.material.map.dispose();
      glyph.material.dispose();
      rings.forEach((ring) => {
        ring.geometry.dispose();
        ring.material.dispose();
      });
      starGeometry.dispose();
      starMaterial.dispose();
    }
  }
  portalFrame = requestAnimationFrame(animate);
}

async function startLetterPortal() {
  if (!portal || portal.hidden === false) return;
  portal.hidden = false;
  portal.setAttribute("aria-hidden", "false");
  portal.classList.remove("is-leaving");
  portal.classList.add("is-static");
  document.body.classList.add("locked");
  portalFinished = false;
  portalClose?.focus();

  if (!canAnimateInThree) {
    showStillPortal();
    return;
  }

  try {
    await document.fonts.ready;
    const THREE = await loadThree();
    if (portal.hidden || portalFinished) return;
    portal.classList.remove("is-static");
    createLetterPortalScene(THREE);
  } catch (_) {
    disposePortalScene();
    showStillPortal();
  }
}

portalTrigger?.addEventListener("click", startLetterPortal);
portalClose?.addEventListener("click", () => closePortal(false));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && portal && !portal.hidden) closePortal(false);
});

/* O Three.js só é baixado quando a galeria está prestes a aparecer. */
if (canAnimateInThree) {
  const gallery = document.querySelector("#lembrancas");
  if (gallery && "IntersectionObserver" in window) {
    const lazyObserver = new IntersectionObserver(async (entries, observer) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      try {
        const THREE = await loadThree();
        setupSpiralGallery(THREE);
        if (!gallery.classList.contains("spiral-ready")) document.documentElement.classList.add("three-lite-mode");
      } catch (_) {
        document.documentElement.classList.add("three-lite-mode");
        /* O mosaico fotográfico original continua visível como fallback. */
      }
    }, { rootMargin: "240px 0px" });
    lazyObserver.observe(gallery);
  } else if (gallery) {
    loadThree().then(setupSpiralGallery).catch(() => document.documentElement.classList.add("three-lite-mode"));
  }
}
