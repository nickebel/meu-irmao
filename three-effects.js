const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
const memory = Number(navigator.deviceMemory || 0);
const cores = Number(navigator.hardwareConcurrency || 0);
const saveData = Boolean(navigator.connection && navigator.connection.saveData);
const lowPowerDevice = saveData || (memory > 0 && memory <= 4) ||
  (coarsePointer && cores > 0 && cores <= 4);
const hasWebGL = (() => {
  try {
    const test = document.createElement("canvas");
    return Boolean(window.WebGLRenderingContext &&
      (test.getContext("webgl") || test.getContext("experimental-webgl")));
  } catch (_) {
    return false;
  }
})();
const useThree = !reducedMotion && !lowPowerDevice && hasWebGL;
if (!useThree) document.documentElement.classList.add("three-lite-mode");

let threePromise;
function getThree() {
  if (!threePromise) {
    threePromise = import(THREE_URL).catch((error) => {
      threePromise = null;
      throw error;
    });
  }
  return threePromise;
}

function makeRenderer(THREE, canvas, alpha = true) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha,
    antialias: false,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
  return renderer;
}

function fitCover(context, image, x, y, width, height, focusY = 0.2) {
  const targetRatio = width / height;
  const imageRatio = image.width / image.height;
  let sx = 0, sy = 0, sw = image.width, sh = image.height;
  if (imageRatio > targetRatio) {
    sw = image.height * targetRatio;
    sx = (image.width - sw) / 2;
  } else {
    sh = image.width / targetRatio;
    sy = (image.height - sh) * Math.max(0, Math.min(1, focusY));
  }
  context.drawImage(image, sx, sy, sw, sh, x, y, width, height);
}

function createMemoryTexture(THREE, photo, width = 512, height = 640) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.fillStyle = "#fbf9e4";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#dae3ec";
  context.fillRect(15, 15, width - 30, height - 102);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const image = new Image();
  image.decoding = "async";
  image.onload = () => {
    fitCover(context, image, 22, 22, width - 44, height - 125, photo.focusY ?? 0.18);
    context.fillStyle = "#122c4f";
    context.font = "700 17px 'DM Sans', Arial, sans-serif";
    context.textBaseline = "middle";
    context.fillText((photo.label || "UMA LEMBRANÇA").toUpperCase(), 23, height - 61, width - 46);
    context.fillStyle = "#253cf4";
    context.fillRect(23, height - 32, 38, 3);
    texture.needsUpdate = true;
  };
  image.onerror = () => {
    context.fillStyle = "#122c4f";
    context.font = "italic 38px Georgia, serif";
    context.textAlign = "center";
    context.fillText("uma lembrança", width / 2, height / 2);
    texture.needsUpdate = true;
  };
  image.src = photo.src;
  return texture;
}

function getPhotos() {
  return Array.from(document.querySelectorAll(".photo-tile")).map((button, index) => {
    const src = button.dataset.lightbox;
    const file = src.split("/").pop();
    const labels = {
      "01-ray-selfie.png": "um sorriso conhecido",
      "02-spfc.png": "do nosso jeito",
      "03-blue-shirt.png": "registros aleatórios",
      "04-sky-selfie.png": "simplesmente nós",
      "05-night-friends.png": "noite de lembranças",
      "06-event-selfie.png": "sempre tem uma foto",
      "07-gym.png": "mais uma memória",
      "08-formal.png": "uma amizade para a vida",
      "09-street-friends.png": "lado a lado",
      "10-event-shirts.png": "mais um capítulo"
    };
    const focus = {
      "02-spfc.png": 0.08,
      "03-blue-shirt.png": 0.07,
      "07-gym.png": 0.06,
      "08-formal.png": 0.08
    };
    return {
      src,
      alt: button.dataset.alt || "Fotografia da nossa história",
      label: labels[file] || `memória ${String(index + 1).padStart(2, "0")}`,
      focusY: focus[file] ?? 0.18
    };
  });
}

/* 1 — FOTOGRAFIAS COM PROFUNDIDADE --------------------------------------- */
function setupDepthGallery(THREE) {
  const gallery = document.querySelector("#lembrancas");
  const stage = document.querySelector("#depth-gallery-stage");
  const canvas = document.querySelector("#depth-gallery-canvas");
  if (!gallery || !stage || !canvas || gallery.classList.contains("depth-ready")) return;

  const photos = getPhotos();
  if (!photos.length) return;

  stage.hidden = false;
  stage.style.display = "block";

  let renderer;
  try {
    renderer = makeRenderer(THREE, canvas, false);
  } catch (_) {
    stage.hidden = true;
    stage.style.display = "";
    return;
  }

  const rect = stage.getBoundingClientRect();
  if (!rect.width || !rect.height) {
    renderer.dispose();
    stage.hidden = true;
    stage.style.display = "";
    return;
  }

  renderer.setClearColor(0x102947, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, rect.width / rect.height, 0.1, 100);
  const mobile = window.matchMedia("(max-width: 640px)").matches;
  camera.position.set(0, 0, mobile ? 17 : 17.8);
  const photoGroup = new THREE.Group();
  scene.add(photoGroup);

  const cardGeometry = new THREE.PlaneGeometry(2.15, 2.66);
  const shadowGeometry = new THREE.PlaneGeometry(2.25, 2.78);
  const cardMeshes = [];
  const basePositions = [];

  photos.forEach((photo, index) => {
    const card = new THREE.Group();
    const shadow = new THREE.Mesh(
      shadowGeometry,
      new THREE.MeshBasicMaterial({ color: 0x030b18, transparent: true, opacity: 0.26 })
    );
    shadow.position.z = -0.07;
    card.add(shadow);

    const frame = new THREE.Mesh(
      new THREE.PlaneGeometry(2.22, 2.73),
      new THREE.MeshBasicMaterial({ color: 0xfbf9e4 })
    );
    frame.position.z = -0.035;
    card.add(frame);

    const photoMesh = new THREE.Mesh(
      cardGeometry,
      new THREE.MeshBasicMaterial({
        map: createMemoryTexture(THREE, photo),
        transparent: false,
        toneMapped: false
      })
    );
    photoMesh.userData.photo = photo;
    card.add(photoMesh);

    let x, y, z;
    if (mobile) {
      const col = index % 2;
      const row = Math.floor(index / 2);
      x = col === 0 ? -1.32 : 1.32;
      y = 4.9 - row * 2.48;
      z = ((index * 3) % 5 - 2) * 0.62;
      card.scale.setScalar(0.76);
    } else {
      const col = index % 4;
      const row = Math.floor(index / 4);
      x = (col - 1.5) * 3.2;
      y = 3.35 - row * 3.25;
      z = ((index * 7) % 5 - 2) * 0.72;
      card.scale.setScalar(1);
    }
    card.position.set(x, y, z);
    card.rotation.z = ((index % 5) - 2) * 0.035;
    card.rotation.y = ((index % 4) - 1.5) * 0.045;
    photoGroup.add(card);
    cardMeshes.push(photoMesh);
    basePositions.push({ x, y, z, rotationZ: card.rotation.z, rotationY: card.rotation.y, card, index });
  });

  const ambient = new THREE.PointLight(0x9bcaff, 2.5, 30);
  ambient.position.set(-5, 6, 8);
  scene.add(ambient);

  gallery.classList.add("depth-ready");
  stage.style.display = "";
  gallery.classList.add("depth-ready");

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const pointerTarget = new THREE.Vector2();
  let hovered = null;
  let pointerDown = null;
  let visible = true;
  let frame = 0;
  let last = 0;

  function setPointer(event) {
    const bounds = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -(((event.clientY - bounds.top) / bounds.height) * 2 - 1)
    );
  }

  canvas.addEventListener("pointermove", (event) => {
    const bounds = canvas.getBoundingClientRect();
    pointerTarget.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -(((event.clientY - bounds.top) / bounds.height) * 2 - 1)
    );
    setPointer(event);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(cardMeshes, false)[0]?.object || null;
    if (hovered !== hit) {
      hovered = hit;
      canvas.style.cursor = hit ? "pointer" : "grab";
    }
  });
  canvas.addEventListener("pointerleave", () => {
    pointerTarget.set(0, 0);
    hovered = null;
    canvas.style.cursor = "grab";
  });
  canvas.addEventListener("pointerdown", (event) => {
    pointerDown = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener("pointerup", (event) => {
    if (!pointerDown) return;
    const distance = Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y);
    pointerDown = null;
    if (distance > 8) return;
    setPointer(event);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(cardMeshes, false)[0]?.object;
    if (hit?.userData.photo) {
      window.dispatchEvent(new CustomEvent("memory:open", { detail: hit.userData.photo }));
    }
  });

  function resize() {
    const bounds = stage.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    camera.aspect = bounds.width / bounds.height;
    camera.updateProjectionMatrix();
    renderer.setSize(bounds.width, bounds.height, false);
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage);

  function animate(time) {
    frame = 0;
    if (!visible || document.hidden) return;
    const delta = last ? Math.min((time - last) / 1000, 0.05) : 0;
    last = time;
    camera.position.x += (pointerTarget.x * 0.9 - camera.position.x) * 0.035;
    camera.position.y += (pointerTarget.y * 0.6 - camera.position.y) * 0.035;
    camera.lookAt(0, 0, -0.4);

    const scrollAmount = Math.max(0, Math.min(1,
      (window.innerHeight - stage.getBoundingClientRect().top) /
      (window.innerHeight + stage.getBoundingClientRect().height)
    ));
    camera.position.z = (mobile ? 17 : 17.8) + scrollAmount * 0.45;

    basePositions.forEach((item) => {
      const wave = Math.sin(time * 0.00065 + item.index * 0.8);
      item.card.position.y = item.y + wave * 0.07;
      item.card.rotation.y = item.rotationY + pointerTarget.x * (0.055 + item.z * 0.006);
      item.card.rotation.x = pointerTarget.y * 0.045 + wave * 0.008;
      const targetScale = hovered && hovered.parent === item.card ? 1.045 : 1;
      const baseScale = mobile ? 0.76 : 1;
      item.card.scale.setScalar(baseScale * targetScale);
      item.card.position.z = item.z + Math.sin(time * 0.0005 + item.index) * 0.12;
    });

    renderer.render(scene, camera);
    frame = requestAnimationFrame(animate);
  }
  function begin() {
    if (visible && !document.hidden && !frame) frame = requestAnimationFrame(animate);
  }
  const observer = new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting);
    if (visible) { last = 0; begin(); }
    else if (frame) { cancelAnimationFrame(frame); frame = 0; }
  }, { threshold: 0.02 });
  observer.observe(stage);
  document.addEventListener("visibilitychange", begin);
  begin();

  window.addEventListener("pagehide", () => {
    if (frame) cancelAnimationFrame(frame);
    resizeObserver.disconnect();
    observer.disconnect();
    renderer.dispose();
    cardMeshes.forEach((mesh) => {
      mesh.material.map?.dispose();
      mesh.material.dispose();
    });
    photoGroup.traverse((object) => {
      if (object.geometry && object.geometry !== cardGeometry) object.geometry.dispose();
      if (object.material && !cardMeshes.includes(object)) object.material.dispose();
    });
    cardGeometry.dispose();
    shadowGeometry.dispose();
  }, { once: true });
}

/* 7 — CONSTELAÇÃO DA AMIZADE --------------------------------------------- */
function setupConstellation(THREE) {
  const section = document.querySelector("#nossa-historia");
  const canvas = document.querySelector("#constellation-canvas");
  if (!section || !canvas || section.classList.contains("constellation-ready")) return;

  let renderer;
  try {
    renderer = makeRenderer(THREE, canvas, true);
  } catch (_) {
    return;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-8, 8, 5, -5, 0.1, 50);
  camera.position.z = 20;
  const constellation = new THREE.Group();
  scene.add(constellation);

  const starsCount = 92;
  const starPositions = new Float32Array(starsCount * 3);
  for (let i = 0; i < starsCount; i += 1) {
    starPositions[i * 3] = (Math.random() - 0.5) * 18;
    starPositions[i * 3 + 1] = (Math.random() - 0.5) * 9;
    starPositions[i * 3 + 2] = (Math.random() - 0.5) * 2;
  }
  const starsGeometry = new THREE.BufferGeometry();
  starsGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
  const starsMaterial = new THREE.PointsMaterial({
    color: 0x9fc8ef, size: 0.035, transparent: true, opacity: 0.55
  });
  const stars = new THREE.Points(starsGeometry, starsMaterial);
  scene.add(stars);

  const nodes2D = [
    [-0.42,0.18],[-0.33,0.34],[-0.22,0.12],[-0.12,0.28],
    [0.00,0.05],[0.12,0.25],[0.24,0.10],[0.37,0.29],
    [0.43,-0.02],[0.27,-0.20],[0.09,-0.13],[-0.10,-0.29],
    [-0.28,-0.17],[-0.39,-0.02]
  ];
  const links = [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8],
    [8,9],[9,10],[10,11],[11,12],[12,13],[13,0],[2,4],[4,6],[6,9],[10,4],[12,2]];
  const nodesGeometry = new THREE.BufferGeometry();
  const lineCoordinates = [];
  const nodeCoordinates = [];
  nodes2D.forEach(([x,y]) => nodeCoordinates.push(x * 16, y * 8, 0.5));
  links.forEach(([a,b]) => {
    lineCoordinates.push(...nodeCoordinates.slice(a*3,a*3+3), ...nodeCoordinates.slice(b*3,b*3+3));
  });
  const linesGeometry = new THREE.BufferGeometry();
  linesGeometry.setAttribute("position", new THREE.Float32BufferAttribute(lineCoordinates,3));
  const lines = new THREE.LineSegments(
    linesGeometry,
    new THREE.LineBasicMaterial({ color:0x9fc8ef, transparent:true, opacity:0.28 })
  );
  constellation.add(lines);

  nodesGeometry.setAttribute("position", new THREE.Float32BufferAttribute(nodeCoordinates,3));
  const nodes = new THREE.Points(
    nodesGeometry,
    new THREE.PointsMaterial({ color:0xe2f2ff, size:0.09, transparent:true, opacity:0.95 })
  );
  constellation.add(nodes);

  const glowNodes = [];
  nodes2D.forEach(([x,y],index) => {
    const node = new THREE.Mesh(
      new THREE.SphereGeometry(index % 4 === 0 ? 0.075 : 0.045, 10, 10),
      new THREE.MeshBasicMaterial({ color: index % 4 === 0 ? 0xffffff : 0x83bce9 })
    );
    node.position.set(x*16,y*8,0.55);
    constellation.add(node);
    glowNodes.push(node);
  });

  let width=0,height=0,aspect=1;
  function resize() {
    const rect=section.getBoundingClientRect();
    if (!rect.width||!rect.height) return;
    width=rect.width;height=rect.height;aspect=width/height;
    camera.left=-5*aspect;camera.right=5*aspect;
    camera.top=5;camera.bottom=-5;
    camera.updateProjectionMatrix();
    constellation.scale.x=Math.min(1,(camera.right-camera.left)/16);
    renderer.setSize(width,height,false);
  }
  resize();
  const resizeObserver=new ResizeObserver(resize);
  resizeObserver.observe(section);
  section.classList.add("constellation-ready");

  const pointer={x:0,y:0};
  section.addEventListener("pointermove",(event)=>{
    const rect=section.getBoundingClientRect();
    pointer.x=((event.clientX-rect.left)/rect.width-.5)*2;
    pointer.y=-((event.clientY-rect.top)/rect.height-.5)*2;
  });
  let visible=true,frame=0,last=0;
  function animate(time) {
    frame=0;
    if(!visible||document.hidden)return;
    const t=time*0.001;
    constellation.position.x+=(pointer.x*0.22-constellation.position.x)*0.025;
    constellation.position.y+=(pointer.y*0.14-constellation.position.y)*0.025;
    stars.rotation.z=Math.sin(t*.12)*.015;
    starsMaterial.opacity=.42+Math.sin(t*1.3)*.08;
    glowNodes.forEach((node,i)=>{
      const pulse=.72+((Math.sin(t*1.5+i*.72)+1)/2)*.28;
      node.scale.setScalar(pulse);
    });
    renderer.render(scene,camera);
    frame=requestAnimationFrame(animate);
  }
  function begin(){if(visible&&!document.hidden&&!frame)frame=requestAnimationFrame(animate);}
  const observer=new IntersectionObserver((entries)=>{
    visible=entries.some(e=>e.isIntersecting);
    if(visible){last=0;begin();}else if(frame){cancelAnimationFrame(frame);frame=0;}
  },{threshold:.01});
  observer.observe(section);
  document.addEventListener("visibilitychange",begin);
  begin();

  window.addEventListener("pagehide",()=>{
    if(frame)cancelAnimationFrame(frame);
    resizeObserver.disconnect();observer.disconnect();renderer.dispose();
    starsGeometry.dispose();starsMaterial.dispose();linesGeometry.dispose();
    lines.material.dispose();nodesGeometry.dispose();nodes.material.dispose();
    glowNodes.forEach(node=>{node.geometry.dispose();node.material.dispose();});
  },{once:true});
}

/* 10 — PORTAL REAL: ARO, VÓRTICE, TÚNEL E FOTOGRAFIAS DO OUTRO LADO ----- */
const portal=document.querySelector("#letter-portal");
const portalCanvas=document.querySelector("#letter-portal-canvas");
const portalTrigger=document.querySelector("#letter-portal-trigger");
const portalClose=document.querySelector("#letter-portal-close");
const destination=document.querySelector("#nossa-historia");
let portalRenderer=null;
let portalScene=null;
let portalFrame=0;
let portalTimer=0;
let portalResize=null;
let portalOpening=false;
let portalRunId=0;

function cleanPortal() {
  if(portalFrame)cancelAnimationFrame(portalFrame);
  portalFrame=0;
  if(portalTimer)clearTimeout(portalTimer);
  portalTimer=0;
  if(portalResize){window.removeEventListener("resize",portalResize);portalResize=null;}
  if(portalScene){
    portalScene.traverse((object)=>{
      if(object.geometry)object.geometry.dispose();
      if(object.material){
        const materials=Array.isArray(object.material)?object.material:[object.material];
        materials.forEach((material)=>{
          if(material.map)material.map.dispose();
          material.dispose();
        });
      }
    });
    portalScene=null;
  }
  if(portalRenderer){portalRenderer.dispose();portalRenderer=null;}
}
function finishPortal(enterStory=true) {
  if(!portal||portal.hidden)return;
  portalRunId+=1;
  cleanPortal();
  portalOpening=false;
  document.body.classList.remove("locked");
  if(enterStory&&destination)destination.scrollIntoView({behavior:reducedMotion?"auto":"smooth",block:"start"});
  portal.classList.add("is-leaving");
  if(!enterStory)portalTrigger?.focus();
  window.setTimeout(()=>{
    portal.hidden=true;
    portal.classList.remove("is-leaving","is-static");
    portal.setAttribute("aria-hidden","true");
  },reducedMotion?0:820);
}
function showPortalStill(runId) {
  if(!portal||portal.hidden||runId!==portalRunId)return;
  portal.classList.add("is-static");
  portalTimer=window.setTimeout(()=>finishPortal(true),2200);
}

function loadPortalPhoto(THREE,photo) {
  const texture=createMemoryTexture(THREE,photo,384,480);
  return new THREE.Mesh(
    new THREE.PlaneGeometry(1.55,1.94),
    new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide})
  );
}

function createActualPortal(THREE,runId) {
  let renderer;
  try{renderer=makeRenderer(THREE,portalCanvas,false);}
  catch(_){showPortalStill(runId);return;}
  portalRenderer=renderer;
  const scene=new THREE.Scene();
  portalScene=scene;
  scene.background=new THREE.Color(0x050f20);
  const camera=new THREE.PerspectiveCamera(48,window.innerWidth/window.innerHeight,.1,100);
  camera.position.set(0,0,12.5);
  const gate=new THREE.Group();
  scene.add(gate);

  const outerRing=new THREE.Mesh(
    new THREE.TorusGeometry(2.18,.17,18,128),
    new THREE.MeshStandardMaterial({
      color:0x477dff,emissive:0x174bfa,emissiveIntensity:2.4,
      metalness:.35,roughness:.22
    })
  );
  gate.add(outerRing);
  const innerRing=new THREE.Mesh(
    new THREE.TorusGeometry(1.96,.035,10,128),
    new THREE.MeshBasicMaterial({color:0xb8efff})
  );
  innerRing.position.z=.08;
  gate.add(innerRing);
  const orbitalRing=new THREE.Mesh(
    new THREE.TorusGeometry(2.48,.012,6,160),
    new THREE.MeshBasicMaterial({color:0x568dff,transparent:true,opacity:.72})
  );
  orbitalRing.rotation.x=.24;
  gate.add(orbitalRing);

  const vortexMaterial=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{uTime:{value:0}},
    vertexShader:`
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
    `,
    fragmentShader:`
      uniform float uTime;
      varying vec2 vUv;
      void main(){
        vec2 p=vUv-0.5;
        p.y*=1.0;
        float r=length(p)*2.0;
        float a=atan(p.y,p.x);
        float twist=a+uTime*0.8+1.45/(r+0.18);
        float wave=sin(twist*5.0+r*39.0+sin(a*4.0-uTime)*1.6);
        float band=exp(-pow((r-0.54-0.035*wave)*18.0,2.0));
        float filaments=0.5+0.5*sin(twist*9.0-r*24.0);
        vec3 deep=vec3(0.025,0.09,0.24);
        vec3 blue=vec3(0.13,0.25,0.95);
        vec3 ice=vec3(0.38,0.83,1.0);
        vec3 color=mix(deep,blue,clamp(band*1.4+filaments*0.18,0.0,1.0));
        color=mix(color,ice,clamp(band*0.9,0.0,0.8));
        float rim=exp(-pow((r-0.84)*27.0,2.0));
        color+=ice*rim*0.65;
        float alpha=smoothstep(0.31,0.40,r)*(1.0-smoothstep(0.91,1.0,r));
        alpha*=0.42+band*0.52+rim*0.34;
        gl_FragColor=vec4(color,alpha);
      }
    `
  });
  const vortex=new THREE.Mesh(new THREE.PlaneGeometry(4.2,4.2),vortexMaterial);
  vortex.position.z=.02;
  gate.add(vortex);

  // O túnel é uma parede cilíndrica transparente; os aros mostram a distância sendo atravessada.
  const tunnel=new THREE.Mesh(
    new THREE.CylinderGeometry(1.95,1.72,10.5,64,1,true),
    new THREE.MeshBasicMaterial({
      color:0x3975cf,wireframe:true,transparent:true,opacity:.10,
      side:THREE.DoubleSide
    })
  );
  tunnel.rotation.x=Math.PI/2;
  tunnel.position.z=-4.9;
  scene.add(tunnel);

  const tunnelRings=[];
  for(let i=0;i<7;i++){
    const ring=new THREE.Mesh(
      new THREE.TorusGeometry(1.78-i*.035,.018,6,96),
      new THREE.MeshBasicMaterial({color:i%2?0x3d75e8:0x8bdfff,transparent:true,opacity:.22+i*.025})
    );
    ring.position.z=-.8-i*1.25;
    scene.add(ring);
    tunnelRings.push(ring);
  }

  const photoSet=getPhotos();
  const farMemories=new THREE.Group();
  scene.add(farMemories);
  photoSet.slice(0,8).forEach((photo,index)=>{
    const mesh=loadPortalPhoto(THREE,photo);
    const angle=index/8*Math.PI*2;
    mesh.position.set(Math.cos(angle)*3.15,Math.sin(angle)*2.2,-10.2-(index%3)*.65);
    mesh.lookAt(0,0,-14);
    farMemories.add(mesh);
  });

  const count=190;
  const starPositions=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    starPositions[i*3]=(Math.random()-.5)*16;
    starPositions[i*3+1]=(Math.random()-.5)*10;
    starPositions[i*3+2]=-13+Math.random()*24;
  }
  const starGeometry=new THREE.BufferGeometry();
  starGeometry.setAttribute("position",new THREE.BufferAttribute(starPositions,3));
  const starMaterial=new THREE.PointsMaterial({color:0xb7dfff,size:.035,transparent:true,opacity:.8});
  const stars=new THREE.Points(starGeometry,starMaterial);
  scene.add(stars);

  const resize=()=>{
    if(!portalRenderer)return;
    camera.aspect=window.innerWidth/window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth,window.innerHeight,false);
  };
  portalResize=resize;
  window.addEventListener("resize",resize);

  const started=performance.now();
  const duration=4700;
  function animate(now){
    if(!portalRenderer||portal.hidden||runId!==portalRunId)return;
    const progress=Math.min((now-started)/duration,1);
    const openEase=progress<.22?1-Math.pow(1-progress/.22,3):1;
    const travel=Math.max(0,Math.min(1,(progress-.12)/.88));
    const travelEase=travel*travel*(3-2*travel);
    gate.scale.setScalar(.22+openEase*.78);
    outerRing.rotation.z=progress*1.45;
    innerRing.rotation.z=-progress*2.1;
    orbitalRing.rotation.z=progress*1.8;
    vortexMaterial.uniforms.uTime.value=now*.001;
    tunnelRings.forEach((ring,index)=>{
      ring.rotation.z=progress*(index%2?-.18:.16);
      ring.material.opacity=.18+.12*Math.sin(now*.0015+index);
    });
    camera.position.z=12.5-travelEase*21.5;
    camera.position.x=Math.sin(travel*Math.PI*1.5)*.22;
    camera.position.y=Math.cos(travel*Math.PI*1.2)*.14;
    camera.rotation.z=Math.sin(travel*Math.PI)*.022;
    farMemories.rotation.z=travelEase*.08;
    stars.rotation.z=-travelEase*.05;
    renderer.render(scene,camera);

    if(progress<1)portalFrame=requestAnimationFrame(animate);
    else finishPortal(true);
  }
  portalFrame=requestAnimationFrame(animate);

  window.addEventListener("pagehide",()=>{
    if(portalRenderer!==renderer)return;
    cleanPortal();
    scene.traverse((object)=>{
      if(object.geometry)object.geometry.dispose();
      if(object.material){
        const materials=Array.isArray(object.material)?object.material:[object.material];
        materials.forEach((material)=>{
          if(material.map)material.map.dispose();
          material.dispose();
        });
      }
    });
  },{once:true});
}

async function openPortal() {
  if(!portal||portalOpening||!portal.hidden)return;
  portalOpening=true;
  portalRunId+=1;
  const thisRun=portalRunId;
  portal.hidden=false;
  portal.setAttribute("aria-hidden","false");
  portal.classList.remove("is-leaving","is-static");
  document.body.classList.add("locked");
  portalClose?.focus();

  if(!useThree){showPortalStill(thisRun);return;}
  try{
    const THREE=await getThree();
    if(portal.hidden||thisRun!==portalRunId)return;
    createActualPortal(THREE,thisRun);
  }catch(_){
    cleanPortal();
    showPortalStill(thisRun);
  }
}

portalTrigger?.addEventListener("click",openPortal);
portalClose?.addEventListener("click",()=>finishPortal(false));
document.addEventListener("keydown",(event)=>{
  if(event.key==="Escape"&&portal&&!portal.hidden)finishPortal(false);
});

/* Carrega Three.js somente quando cada cena está perto de entrar na tela. */
async function initializeOnView(selector,setup) {
  const element=document.querySelector(selector);
  if(!element||!useThree)return;
  const observer=new IntersectionObserver(async(entries)=>{
    if(!entries.some(entry=>entry.isIntersecting))return;
    observer.disconnect();
    try{
      const THREE=await getThree();
      setup(THREE);
    }catch(_){
      document.documentElement.classList.add("three-lite-mode");
    }
  },{rootMargin:"220px 0px",threshold:.01});
  observer.observe(element);
}

initializeOnView("#lembrancas",setupDepthGallery);
initializeOnView("#nossa-historia",setupConstellation);
