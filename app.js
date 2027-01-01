(() => {
  'use strict';

  const rail = document.getElementById('examples-rail');
  const dotsHost = document.querySelector('.carousel-dots');
  const prevButtons = Array.from(document.querySelectorAll('.carousel-arrow--prev'));
  const nextButtons = Array.from(document.querySelectorAll('.carousel-arrow--next'));
  const stage = document.querySelector('.examples__stage');
  if (!rail || !dotsHost) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const compactCarousel = window.matchMedia('(max-width: 480px)');
  const imageSizes = {
    'assets/receipt-photo.jpg': [720, 956],
    'assets/voice.png': [429, 77],
    'assets/sleep-chart.png': [720, 520]
  };
  const cameraIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="5" width="17" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="8.5" cy="10" r="1.5" fill="currentColor"/><path d="m5.5 17 4.2-4.2 3.1 3.1 2.2-2.2 3.5 3.3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  let cards = [];
  let dots = [];
  let activeIndex = 0;
  let activeFrame = 0;
  let heightFrame = 0;
  let resizeObserver = null;

  function create(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function displayText(text) {
    if (typeof text !== 'string') return '';
    // Инструкция для Аси — служебный текст, на промо-странице её не показываем.
    return text.replace(/\n+Инструкция для Аси:\n[^\n]*/, '');
  }

  function imageDimensions(src) {
    return imageSizes[src] || null;
  }

  function createImage(src, alt, className) {
    if (!src) return null;
    const img = create('img', className);
    img.src = src;
    img.alt = alt || '';
    const size = imageDimensions(src);
    if (size) {
      img.width = size[0];
      img.height = size[1];
      if (className === 'msg__photo' && size[0] > size[1]) {
        img.classList.add('msg__photo--wide');
      }
    }
    img.loading = 'lazy';
    img.decoding = 'async';
    return img;
  }

  function createTimeSeparator(when) {
    const row = create('p', 'dialog__time');
    row.append(create('span', '', when));
    return row;
  }

  function createAttachment(image) {
    const attachment = create('div', 'attachment');
    attachment.innerHTML = cameraIcon;
    attachment.append(create('span', '', image.placeholder));
    return attachment;
  }

  function createButtons(labels) {
    const group = create('div', 'chat-buttons');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Кнопки в сообщении');
    labels.forEach((label) => group.append(create('span', 'chat-button', label)));
    return group;
  }

  function createMessage(message) {
    const nodes = [];
    if (!message || typeof message !== 'object') return nodes;
    if (message.when) nodes.push(createTimeSeparator(message.when));

    if (message.role === 'action') {
      nodes.push(create('p', 'dialog__action', message.text || ''));
      return nodes;
    }

    const isUser = message.role === 'user';
    if (message.voice) {
      const wrapper = create('div', 'voice-message');
      const box = create('div', 'msg msg--user msg--voice');
      box.append(create('span', 'visually-hidden', 'Вы:'));
      const voiceImage = createImage(message.voice.image, 'Голосовое сообщение', 'msg__voice');
      if (voiceImage) box.append(voiceImage);
      wrapper.append(box);
      if (message.voice.transcript) {
        const transcript = create('p', 'msg__transcript');
        transcript.append(create('span', 'msg__transcript-label', 'Расшифровка'));
        transcript.append(document.createTextNode(displayText(message.voice.transcript)));
        wrapper.append(transcript);
      }
      if (message.text) {
        wrapper.append(create('p', 'msg__transcript', displayText(message.text)));
      }
      nodes.push(wrapper);
      return nodes;
    }

    const box = create('div', isUser ? 'msg msg--user' : 'msg msg--asya');
    box.append(create('span', 'visually-hidden', isUser ? 'Вы:' : 'Ася:'));

    if (message.image) {
      if (message.image.src) {
        const image = createImage(message.image.src, message.image.alt, 'msg__photo');
        if (image) box.append(image);
      } else if (message.image.placeholder) {
        box.append(createAttachment(message.image));
      }
    }

    if (message.text) box.append(create('p', '', displayText(message.text)));

    if (Array.isArray(message.buttons) && message.buttons.length > 0) {
      box.append(createButtons(message.buttons));
    }

    nodes.push(box);
    return nodes;
  }

  function titleId(card) {
    const slug = String(card.id || 'card')
      .replace(/[^a-z0-9_-]+/gi, '-')
      .replace(/^-+|-+$/g, '') || 'card';
    return `example-${slug}-title`;
  }

  function renderCard(card, index) {
    const article = create('article', 'example');
    const headingId = titleId(card);
    article.setAttribute('aria-labelledby', headingId);

    const header = create('header', 'example__head');
    const number = create('span', 'example__num', String(index + 1).padStart(2, '0'));
    number.setAttribute('aria-hidden', 'true');
    const title = create('h3', 'example__title', card.title || '');
    title.id = headingId;
    header.append(number, title);

    const cardBox = create('div', 'example__card');
    const dialog = create('div', 'dialog');
    dialog.setAttribute('role', 'group');
    dialog.setAttribute('aria-label', `Пример диалога: ${card.title || ''}`);
    (card.messages || []).forEach((message) => {
      createMessage(message).forEach((node) => dialog.append(node));
    });
    cardBox.append(dialog);

    if (card.extra && Array.isArray(card.extra.messages)) {
      const details = create('details', 'example__extra');
      details.append(create('summary', '', card.extra.summary || 'Ещё вариант'));
      const extraDialog = create('div', 'dialog dialog--compact');
      extraDialog.setAttribute('role', 'group');
      extraDialog.setAttribute(
        'aria-label',
        `Вариант диалога: ${card.extra.label || card.title || ''}`
      );
      card.extra.messages.forEach((message) => {
        createMessage(message).forEach((node) => extraDialog.append(node));
      });
      details.append(extraDialog);
      cardBox.append(details);
    }

    article.append(header, cardBox);
    return article;
  }

  function renderDot(card, index) {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'carousel-dot';
    dot.setAttribute('aria-controls', 'examples-rail');
    dot.setAttribute('aria-label', `Пример ${index + 1}: ${card.title || ''}`);
    return dot;
  }

  function setActive(index) {
    activeIndex = index;
    dots.forEach((dot, dotIndex) => {
      const active = dotIndex === index;
      dot.classList.toggle('is-active', active);
      if (active) {
        dot.setAttribute('aria-current', 'true');
      } else {
        dot.removeAttribute('aria-current');
      }
    });
  }

  function updateControls() {
    const canPrev = rail.scrollLeft > 1;
    let canNext = false;
    const lastCard = cards[cards.length - 1];
    if (lastCard) {
      const railRect = rail.getBoundingClientRect();
      const lastCardRect = lastCard.getBoundingClientRect();
      canNext = lastCardRect.right > railRect.right - 1;
    }

    prevButtons.forEach((button) => {
      button.disabled = !canPrev;
    });
    nextButtons.forEach((button) => {
      button.disabled = !canNext;
    });

    if (stage) {
      stage.classList.toggle('has-prev', canPrev);
      stage.classList.toggle('has-next', canNext);
    }
  }

  function updateActive() {
    activeFrame = 0;
    if (cards.length > 0) {
      const railRect = rail.getBoundingClientRect();
      const railStyle = getComputedStyle(rail);
      const paddingLeft = parseFloat(railStyle.paddingLeft) || 0;
      const anchor = railRect.left + paddingLeft;
      let nearestIndex = 0;
      let smallestDistance = Infinity;

      cards.forEach((card, index) => {
        const distance = Math.abs(card.getBoundingClientRect().left - anchor);
        if (distance < smallestDistance) {
          smallestDistance = distance;
          nearestIndex = index;
        }
      });

      setActive(nearestIndex);
    }
    updateControls();
  }

  // На узких экранах высота ленты постоянная — по самой высокой карточке.
  // При раскрытии details она пересчитывается, при листании не меняется.
  function updateHeight() {
    heightFrame = 0;

    if (!compactCarousel.matches) {
      rail.style.height = '';
      return;
    }

    const railStyle = getComputedStyle(rail);
    const paddingTop = parseFloat(railStyle.paddingTop) || 0;
    const paddingBottom = parseFloat(railStyle.paddingBottom) || 0;
    const tallestCard = cards.reduce(
      (tallest, card) => Math.max(tallest, card.getBoundingClientRect().height),
      0
    );
    const nextHeight = `${Math.ceil(tallestCard + paddingTop + paddingBottom)}px`;

    if (rail.style.height !== nextHeight) {
      rail.style.height = nextHeight;
    }
  }

  function scheduleActiveUpdate() {
    if (activeFrame) return;
    activeFrame = window.requestAnimationFrame(updateActive);
  }

  function scheduleHeightUpdate() {
    if (heightFrame) return;
    heightFrame = window.requestAnimationFrame(updateHeight);
  }

  function scheduleUpdate() {
    scheduleActiveUpdate();
    scheduleHeightUpdate();
  }

  function observeCards() {
    if (!resizeObserver) return;
    resizeObserver.disconnect();
    cards.forEach((card) => resizeObserver.observe(card));
  }

  function useDomCards() {
    cards = Array.from(rail.querySelectorAll('.example'));
    dots = Array.from(dotsHost.querySelectorAll('.carousel-dot'));
    observeCards();
  }

  function renderAll(list) {
    const articles = list.map(renderCard);
    const dotButtons = list.map(renderDot);
    rail.replaceChildren(...articles);
    dotsHost.replaceChildren(...dotButtons);
    cards = articles;
    dots = dotButtons;
    observeCards();
    rail.scrollTo({ left: 0, behavior: 'auto' });
    setActive(0);
    scheduleUpdate();
  }

  function cardOrder(card, index) {
    return Number.isFinite(card && card.order) ? card.order : index + 1;
  }

  function mergeCards(realCards, placeholderCards) {
    const real = (Array.isArray(realCards) ? realCards : []).map((card, index) => ({
      card,
      index,
      order: cardOrder(card, index)
    }));
    const realOrders = new Set(real.map((item) => item.order));
    const realIds = new Set(real.map((item) => item.card.id).filter(Boolean));
    const placeholders = (Array.isArray(placeholderCards) ? placeholderCards : [])
      .map((card, index) => ({ card, index, order: cardOrder(card, index) }))
      .filter((item) => !realOrders.has(item.order) && !realIds.has(item.card.id));

    return [...real, ...placeholders]
      .sort((a, b) => a.order - b.order || a.index - b.index)
      .map((item) => item.card);
  }

  function scrollToCard(index) {
    const card = cards[index];
    if (!card) return;

    const railRect = rail.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const paddingLeft = parseFloat(getComputedStyle(rail).paddingLeft) || 0;
    const targetLeft = rail.scrollLeft + cardRect.left - railRect.left - paddingLeft;

    rail.scrollTo({
      left: targetLeft,
      behavior: reduceMotion.matches ? 'auto' : 'smooth'
    });
  }

  function stepCard(direction) {
    const target = activeIndex + direction;
    if (target < 0 || target >= cards.length) return;
    scrollToCard(target);
  }

  async function fetchJson(url) {
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    return response.json();
  }

  async function loadPromoCards() {
    if (typeof window.fetch !== 'function') return;
    try {
      const [promoCards, placeholders] = await Promise.all([
        fetchJson('cards.json'),
        fetchJson('placeholders.json').catch(() => ({ cards: [] }))
      ]);
      const merged = mergeCards(
        promoCards && promoCards.cards,
        placeholders && placeholders.cards
      );
      if (merged.length > 0) renderAll(merged);
    } catch (error) {
      // Если JSON недоступен, остаётся статическая разметка карточек.
    }
  }

  rail.addEventListener('scroll', scheduleActiveUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  if (compactCarousel.addEventListener) {
    compactCarousel.addEventListener('change', scheduleUpdate);
  } else {
    compactCarousel.addListener(scheduleUpdate);
  }

  dotsHost.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const dot = target.closest('.carousel-dot');
    if (!dot) return;
    const index = dots.indexOf(dot);
    if (index >= 0) scrollToCard(index);
  });

  prevButtons.forEach((button) => {
    button.addEventListener('click', () => stepCard(-1));
  });
  nextButtons.forEach((button) => {
    button.addEventListener('click', () => stepCard(1));
  });

  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(scheduleHeightUpdate);
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleHeightUpdate);
  }

  useDomCards();
  updateActive();
  updateHeight();
  document.documentElement.classList.add('js');
  loadPromoCards();
})();
