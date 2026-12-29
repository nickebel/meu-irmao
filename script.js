(() => {
  'use strict';

  const root = document.documentElement;
  root.classList.add('js-enabled');

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const progressBar = document.getElementById('scroll-progress-bar');
  const year = document.getElementById('current-year');
  const menuToggle = document.getElementById('menu-toggle');
  const mainNav = document.getElementById('main-nav');

  if (year) year.textContent = String(new Date().getFullYear());

  // Compartilhamento nativo no celular e cópia do endereço nos demais navegadores.
  const shareButton = document.getElementById('share-page');
  const shareFeedback = document.getElementById('share-feedback');

  shareButton?.addEventListener('click', async () => {
    const shareData = {
      title: document.title,
      text: 'Uma história de amizade, cuidado e família.',
      url: window.location.href
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        if (shareFeedback) shareFeedback.textContent = 'OBRIGADO POR COMPARTILHAR.';
      } catch (error) {
        if (error?.name !== 'AbortError' && shareFeedback) {
          shareFeedback.textContent = 'NÃO FOI POSSÍVEL ABRIR O COMPARTILHAMENTO.';
        }
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(shareData.url);
      if (shareFeedback) shareFeedback.textContent = 'LINK COPIADO PARA A ÁREA DE TRANSFERÊNCIA.';
    } catch {
      if (shareFeedback) shareFeedback.textContent = 'COPIE O ENDEREÇO DIRETAMENTE DO NAVEGADOR.';
    }
  });

  // Barra de progresso: acompanha a leitura sem depender de bibliotecas.
  let scrollTicking = false;
  const updateScrollProgress = () => {
    if (!progressBar) return;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const progress = maxScroll > 0 ? (window.scrollY / maxScroll) * 100 : 0;
    progressBar.style.width = Math.min(100, Math.max(0, progress)) + '%';
    scrollTicking = false;
  };

  window.addEventListener('scroll', () => {
    if (!scrollTicking) {
      window.requestAnimationFrame(updateScrollProgress);
      scrollTicking = true;
    }
  }, { passive: true });
  updateScrollProgress();

  // Menu compacto para telas menores.
  const closeMenu = () => {
    if (!menuToggle || !mainNav) return;
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Abrir menu');
    mainNav.classList.remove('is-open');
  };

  menuToggle?.addEventListener('click', () => {
    const expanded = menuToggle.getAttribute('aria-expanded') === 'true';
    menuToggle.setAttribute('aria-expanded', String(!expanded));
    menuToggle.setAttribute('aria-label', expanded ? 'Abrir menu' : 'Fechar menu');
    mainNav?.classList.toggle('is-open', !expanded);
  });

  mainNav?.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', closeMenu);
  });

  document.addEventListener('click', (event) => {
    if (mainNav?.classList.contains('is-open') &&
        !mainNav.contains(event.target) &&
        !menuToggle?.contains(event.target)) {
      closeMenu();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menuToggle?.getAttribute('aria-expanded') === 'true') {
      closeMenu();
      menuToggle.focus();
    }
  });

  // Navegação acompanha o capítulo que está no campo de leitura.
  const navLinks = Array.from(mainNav?.querySelectorAll('a[href^="#"]') || []);
  const navSections = navLinks
    .map((link) => ({ link, section: document.getElementById(decodeURIComponent(link.getAttribute('href').slice(1))) }))
    .filter((item) => item.section);

  if ('IntersectionObserver' in window && navSections.length) {
    const navObserver = new IntersectionObserver((entries) => {
      const visibleEntry = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visibleEntry) return;

      navSections.forEach(({ link, section }) => {
        if (section === visibleEntry.target) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }, { rootMargin: '-22% 0px -62% 0px', threshold: [0, .1, .25, .5] });

    navSections.forEach(({ section }) => navObserver.observe(section));
  }

  // Revelação suave conforme cada capítulo entra na tela.
  const revealItems = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -35px 0px' });

    revealItems.forEach((item, index) => {
      item.style.transitionDelay = (index % 4) * 65 + 'ms';
      revealObserver.observe(item);
    });
  } else {
    revealItems.forEach((item) => item.classList.add('is-visible'));
  }

  // Pequena constelação em canvas. A animação pausa fora da tela e com a aba inativa.
  const sky = document.getElementById('memory-sky');
  if (sky) {
    const context = sky.getContext('2d');
    if (context) {
      let width = 0;
      let height = 0;
      let stars = [];
      let frameId = null;
      let inViewport = true;

      const canAnimateSky = () => !reduceMotion && inViewport && !document.hidden;

      const resizeSky = () => {
        const bounds = sky.getBoundingClientRect();
        const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
        width = bounds.width;
        height = bounds.height;
        sky.width = Math.round(width * ratio);
        sky.height = Math.round(height * ratio);
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        const count = Math.min(90, Math.max(28, Math.round(width * height / 14500)));
        stars = Array.from({ length: count }, () => ({
          x: Math.random() * width,
          y: Math.random() * height,
          size: .4 + Math.random() * 1.15,
          alpha: .18 + Math.random() * .55,
          speed: .0006 + Math.random() * .0018,
          phase: Math.random() * Math.PI * 2
        }));
      };

      const drawSky = (time) => {
        frameId = null;
        context.clearRect(0, 0, width, height);
        stars.forEach((star) => {
          const pulse = reduceMotion ? 1 : .72 + Math.sin(time * star.speed + star.phase) * .28;
          context.beginPath();
          context.arc(star.x, star.y, star.size, 0, Math.PI * 2);
          context.fillStyle = 'rgba(213,235,250,' + (star.alpha * pulse) + ')';
          context.fill();
        });
        if (canAnimateSky()) frameId = window.requestAnimationFrame(drawSky);
      };

      const stopSky = () => {
        if (frameId !== null) {
          window.cancelAnimationFrame(frameId);
          frameId = null;
        }
      };

      const startSky = () => {
        if (reduceMotion) {
          drawSky(0);
          return;
        }
        if (canAnimateSky() && frameId === null) frameId = window.requestAnimationFrame(drawSky);
      };

      resizeSky();
      drawSky(0);

      if ('IntersectionObserver' in window && !reduceMotion) {
        const skyObserver = new IntersectionObserver((entries) => {
          inViewport = entries[0].isIntersecting;
          if (inViewport) startSky();
          else stopSky();
        }, { rootMargin: '120px 0px' });
        skyObserver.observe(sky);
      }

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) stopSky();
        else startSky();
      });

      window.addEventListener('resize', () => {
        resizeSky();
        if (reduceMotion) drawSky(0);
      }, { passive: true });
    }
  }

  // Movimento delicado na fotografia de capa, apenas com ponteiro preciso.
  const tiltCard = document.querySelector('[data-tilt]');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (tiltCard && finePointer && !reduceMotion) {
    tiltCard.addEventListener('pointermove', (event) => {
      const rect = tiltCard.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      tiltCard.style.transform = 'rotateX(' + (-y * 4) + 'deg) rotateY(' + (x * 5) + 'deg) rotate(1deg)';
    });
    tiltCard.addEventListener('pointerleave', () => {
      tiltCard.style.transform = '';
    });
  }

  // Carta expansível.
  const letterButton = document.getElementById('open-letter');
  const letterMessage = document.getElementById('letter-message');
  const letterObject = document.getElementById('letter-object');

  letterButton?.addEventListener('click', () => {
    const isOpen = letterButton.getAttribute('aria-expanded') === 'true';
    letterButton.setAttribute('aria-expanded', String(!isOpen));
    letterMessage.hidden = isOpen;
    letterObject?.classList.toggle('is-open', !isOpen);

    const label = letterButton.querySelector('.button-label');
    const arrow = letterButton.querySelector('.button-arrow');
    if (label) label.textContent = isOpen ? 'ABRIR MINHA CARTA' : 'FECHAR MINHA CARTA';
    if (arrow) arrow.textContent = isOpen ? '↗' : '×';

    if (!isOpen) {
      window.setTimeout(() => letterMessage.scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        block: 'nearest'
      }), 90);
    }
  });

  // Galeria com navegação por teclado, botões e toque.
  const photoButtons = Array.from(document.querySelectorAll('[data-gallery-photo]'));
  const lightbox = document.getElementById('lightbox');
  const lightboxImage = document.getElementById('lightbox-image');
  const lightboxTitle = document.getElementById('lightbox-title');
  const lightboxCount = document.getElementById('lightbox-count');
  const closeLightboxButton = document.getElementById('lightbox-close');
  const previousButton = document.getElementById('lightbox-prev');
  const nextButton = document.getElementById('lightbox-next');
  let activePhoto = 0;
  let lastFocused = null;
  let touchStartX = 0;

  const renderPhoto = (index) => {
    if (!photoButtons.length) return;
    activePhoto = (index + photoButtons.length) % photoButtons.length;
    const button = photoButtons[activePhoto];
    lightboxImage.classList.add('is-loading');
    lightboxImage.onload = () => lightboxImage.classList.remove('is-loading');
    lightboxImage.onerror = () => lightboxImage.classList.remove('is-loading');
    lightboxImage.src = button.dataset.image;

    // Pré-carrega a próxima fotografia para a navegação ficar imediata.
    const nextPhoto = photoButtons[(activePhoto + 1) % photoButtons.length];
    if (nextPhoto?.dataset.image) {
      const preload = new Image();
      preload.src = nextPhoto.dataset.image;
    }
    lightboxImage.alt = button.querySelector('img')?.alt || button.dataset.title || 'Fotografia da galeria';
    lightboxTitle.textContent = button.dataset.title || 'Uma lembrança nossa';
    lightboxCount.textContent = String(activePhoto + 1).padStart(2, '0') + ' / ' + String(photoButtons.length).padStart(2, '0');
  };

  const openLightbox = (index) => {
    if (!lightbox || !photoButtons.length) return;
    lastFocused = document.activeElement;
    renderPhoto(index);
    lightbox.hidden = false;
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-locked');
    closeLightboxButton?.focus();
  };

  const closeLightbox = () => {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    lightbox.setAttribute('aria-hidden', 'true');
    lightboxImage.removeAttribute('src');
    document.body.classList.remove('is-locked');
    lastFocused?.focus?.();
  };

  photoButtons.forEach((button) => {
    button.addEventListener('click', () => openLightbox(Number(button.dataset.index) || 0));
  });
  closeLightboxButton?.addEventListener('click', closeLightbox);
  previousButton?.addEventListener('click', () => renderPhoto(activePhoto - 1));
  nextButton?.addEventListener('click', () => renderPhoto(activePhoto + 1));

  lightbox?.addEventListener('click', (event) => {
    if (event.target === lightbox) closeLightbox();
  });

  lightbox?.addEventListener('pointerdown', (event) => {
    touchStartX = event.clientX;
  }, { passive: true });

  lightbox?.addEventListener('pointerup', (event) => {
    const delta = event.clientX - touchStartX;
    if (Math.abs(delta) > 65) renderPhoto(activePhoto + (delta < 0 ? 1 : -1));
  }, { passive: true });

  document.addEventListener('keydown', (event) => {
    if (!lightbox || lightbox.hidden) return;
    if (event.key === 'Escape') closeLightbox();
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      renderPhoto(activePhoto + 1);
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      renderPhoto(activePhoto - 1);
    }
    if (event.key === 'Tab') {
      const focusable = [closeLightboxButton, previousButton, nextButton].filter(Boolean);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  // Fallback visual: caso alguma imagem falhe, não deixa um bloco quebrado.
  document.querySelectorAll('img').forEach((image) => {
    image.addEventListener('error', () => {
      image.classList.add('image-missing');
      image.alt = image.alt || 'Imagem indisponível';
    }, { once: true });
  });
})();
