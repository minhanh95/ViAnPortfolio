function initGlass(list, selected, openProject, onSelect) {
  const items = [...list.children];
  const covers = items.map(item => item.querySelector(".gallery-media"));
  const originals = [...list.querySelectorAll("button")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const prev = document.getElementById("galleryPrev");
  const next = document.getElementById("galleryNext");
  list.insertAdjacentHTML("afterend", `
    <button class="glass-open" type="button" aria-live="polite"></button>
    <div class="loupe" aria-hidden="true"><canvas></canvas></div>`);
  const open = list.parentElement.querySelector(".glass-open");
  const lens = list.parentElement.querySelector(".loupe");
  const canvas = lens.querySelector("canvas");
  const context = canvas.getContext("2d");
  const magnification = 1.9;
  let active = items.indexOf(originals.find(item => item.dataset.slug === selected) || originals[0]);
  let step, drag, snapTimer, pointer, zoomed;
  let settled = false;

  function updateLabels() {
    const vi = document.documentElement.lang === "vi";
    prev.setAttribute("aria-label", vi ? "Dự án trước" : "Previous project");
    next.setAttribute("aria-label", vi ? "Dự án tiếp theo" : "Next project");
    const touch = matchMedia("(hover: none)").matches;
    next.firstElementChild.textContent = touch
      ? (vi ? "Vuốt để xem" : "Swipe to explore")
      : (vi ? "Cuộn để xem" : "Scroll to explore");
  }

  function hideLens() {
    zoomed?.classList.remove("is-zoomed");
    zoomed = null;
    lens.classList.remove("is-visible");
  }

  function magnify() {
    if (!settled || !pointer || drag) return hideLens();
    const cover = covers[active];
    const image = cover.querySelector("img");
    const rect = cover.getBoundingClientRect();
    const x = pointer.x - rect.left;
    const y = pointer.y - rect.top;
    if (!image.naturalWidth || x < 0 || x >= rect.width || y < 0 || y >= rect.height) {
      return hideLens();
    }

    // Undo object-fit: cover, including the centred crop of landscape photos.
    const scale = Math.max(rect.width / image.naturalWidth, rect.height / image.naturalHeight);
    const sx = image.naturalWidth / 2 + (x - rect.width / 2) / scale;
    const sy = image.naturalHeight / 2 + (y - rect.height / 2) / scale;
    const crop = lens.offsetWidth / (magnification * scale);
    const size = canvas.width;
    context.clearRect(0, 0, size, size);
    context.drawImage(image, sx - crop / 2, sy - crop / 2, crop, crop, 0, 0, size, size);
    lens.style.translate = `calc(${pointer.x}px - 50%) calc(${pointer.y}px - 50%)`;
    lens.classList.add("is-visible");
    cover.classList.add("is-zoomed");
    zoomed = cover;
  }

  function layout() {
    const position = (list.scrollLeft + list.clientWidth / 2) / step - .5;
    active = Math.max(0, Math.min(items.length - 1, Math.round(position)));
    settled = Math.abs(active - position) * step < 1;
    // Only the two covers crossing the centre change size. The other
    // transforms stay constant as the native scroll container moves.
    covers.forEach((cover, index) => {
      const distance = index - position;
      const offset = settled ? Math.sign(index - active) : Math.max(-1, Math.min(1, distance));
      if (cover.dataset.offset === String(offset)) return;
      cover.dataset.offset = offset;
      cover.style.setProperty("--tilt", Math.abs(offset));
      cover.style.setProperty("--shift", offset * 24 + "%");
    });
    const title = covers[active].querySelector("strong").textContent;
    if (open.textContent !== title) open.textContent = title;
    if (settled) onSelect(items[active].dataset.slug);
    magnify();
  }

  function center(index, animate = true) {
    clearTimeout(snapTimer);
    const left = (index + .5) * step - list.clientWidth / 2;
    if (Math.abs(list.scrollLeft - left) < 1) return;
    list.scrollTo({ left, behavior: animate && !reduced.matches ? "smooth" : "instant" });
  }

  function measure() {
    step = items[0].getBoundingClientRect().width;
    if (!step) return;
    canvas.width = canvas.height = Math.round(lens.offsetWidth * Math.min(devicePixelRatio, 2));
    center(active, false);
    layout();
  }

  updateLabels();
  measure();
  new ResizeObserver(measure).observe(list);
  list.addEventListener("load", event => {
    if (covers[active].contains(event.target)) magnify();
  }, true);
  list.addEventListener("scroll", () => {
    layout();
    clearTimeout(snapTimer);
    if (!drag && !settled) snapTimer = setTimeout(() => center(active), 120);
  }, { passive: true });

  prev.onclick = () => center(active - 1);
  next.onclick = () => center(active + 1);
  open.onclick = () => openProject(items[active].dataset.slug);
  list.addEventListener("focusin", event => {
    if (event.target.matches(".gallery-item:focus-visible")) center(items.indexOf(event.target), false);
  });

  // Native touch scrolling and taps stay available across the entire cover.
  function leave() {
    pointer = null;
    hideLens();
  }
  list.addEventListener("pointerleave", leave);
  list.addEventListener("pointerdown", event => {
    leave();
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    event.preventDefault();
    clearTimeout(snapTimer);
    drag = { x: event.clientX, left: list.scrollLeft };
  });
  list.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return;
    if (drag) {
      const delta = event.clientX - drag.x;
      if (!drag.moved && Math.abs(delta) < 5) return;
      if (!drag.moved) {
        drag.moved = true;
        list.setPointerCapture(event.pointerId);
      }
      list.scrollLeft = drag.left - delta;
      return;
    }
    pointer = { x: event.clientX, y: event.clientY };
    magnify();
  });
  function release() {
    if (drag?.moved) {
      layout();
      center(active);
    }
    drag = null;
  }
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  window.addEventListener("blur", () => { leave(); release(); });
  window.addEventListener("pagehide", leave);
  list.addEventListener("click", event => {
    const item = event.target.closest(".gallery-item");
    if (!item) return;
    const index = items.indexOf(item);
    if (!event.detail || index === active) openProject(item.dataset.slug);
    else center(index);
  });
  return updateLabels;
}
