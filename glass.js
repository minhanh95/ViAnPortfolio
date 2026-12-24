// Build a radial sampling map once per lens size. The middle keeps the
// normal zoom. Near the rim the rays bend outward and RGB separate slightly.
function createGlassRenderer(canvas) {
  const output = canvas.getContext("2d");
  const patch = document.createElement("canvas");
  const input = patch.getContext("2d", { willReadFrequently: true });
  const curvature = .64;
  const dispersion = .075;
  let pixels, offsets;
  let canRead = true;

  function resize(size) {
    canvas.width = canvas.height = size;
    const side = 2 * Math.ceil(size / 2 * (1 + curvature + dispersion));
    patch.width = patch.height = side;
    pixels = output.createImageData(size, size);
    offsets = new Uint32Array(size * size * 3);
    const radius = size / 2;
    let k = 0;
    for (let y = .5 - radius; y < radius; y++) {
      for (let x = .5 - radius; x < radius; x++) {
        const r2 = (x * x + y * y) / (radius * radius);
        if (r2 > 1) { k += 3; continue; }
        const bend = r2 ** 4;
        for (let channel = -1; channel <= 1; channel++) {
          const scale = 1 + (curvature + channel * dispersion) * bend;
          const u = Math.floor(side / 2 + x * scale);
          const v = Math.floor(side / 2 + y * scale);
          offsets[k++] = (v * side + u) * 4;
        }
      }
    }
  }

  return (image, sx, sy, crop, size) => {
    if (!pixels || size !== canvas.width) resize(size);
    const side = patch.width;
    const span = crop * side / size;
    input.clearRect(0, 0, side, side);
    input.drawImage(image, sx - span / 2, sy - span / 2, span, span, 0, 0, side, side);
    // Local file previews and browsers with canvas privacy protection may
    // allow drawing an image while blocking pixel readback.
    let src;
    if (canRead) {
      try {
        src = input.getImageData(0, 0, side, side).data;
      } catch (error) {
        if (error.name !== "SecurityError") throw error;
        canRead = false;
      }
    }
    if (!canRead) {
      output.clearRect(0, 0, size, size);
      output.drawImage(patch, (size - side) / 2, (size - side) / 2);
      return;
    }
    const dest = pixels.data;
    for (let i = 0, k = 0; i < dest.length; i += 4, k += 3) {
      const green = offsets[k + 1];
      if (!green) continue;
      dest[i] = src[offsets[k]];
      dest[i + 1] = src[green + 1];
      dest[i + 2] = src[offsets[k + 2] + 2];
      dest[i + 3] = src[green + 3];
    }
    output.putImageData(pixels, 0, 0);
  };
}

function initGlass(list, selected, openProject, onSelect) {
  const items = [...list.children];
  const covers = items.map(item => item.querySelector(".gallery-media"));
  const originals = [...list.querySelectorAll("button")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const prev = document.getElementById("galleryPrev");
  const next = document.getElementById("galleryNext");
  list.insertAdjacentHTML("afterend", `
    <button class="glass-open" type="button" aria-live="polite"></button>
    <span class="glass-hint"></span>
    <div class="loupe" aria-hidden="true">
      <canvas></canvas>
      <svg class="loupe-rim" viewBox="0 0 200 200">
        <defs><path id="loupe-arc" d="M10 100a90 90 0 0 0 180 0"/></defs>
        <text><textPath href="#loupe-arc" startOffset="50%"></textPath></text>
      </svg>
    </div>`);
  const open = list.parentElement.querySelector(".glass-open");
  const lens = list.parentElement.querySelector(".loupe");
  const canvas = lens.querySelector("canvas");
  const action = lens.querySelector("textPath");
  const render = createGlassRenderer(canvas);
  const magnification = 1.9;
  let active = items.indexOf(originals.find(item => item.dataset.slug === selected) || originals[0]);
  let step, drag, snapTimer, pointer, zoomed, press, frame;
  let settled = false;

  function updateLabels() {
    const vi = document.documentElement.lang === "vi";
    prev.setAttribute("aria-label", vi ? "Dự án trước" : "Previous project");
    next.setAttribute("aria-label", vi ? "Scroll – Dự án tiếp theo" : "Scroll to next project");
    const touch = matchMedia("(hover: none)").matches;
    list.parentElement.querySelector(".glass-hint").textContent =
      vi ? "Nhấn giữ và rê để phóng to" : "Hold and drag to zoom";
    action.textContent = touch
      ? (vi ? "Chạm để xem" : "Tap to view")
      : (vi ? "Bấm để xem" : "Click to view");
  }

  function hideLens() {
    cancelAnimationFrame(frame);
    frame = 0;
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
    const diameter = lens.offsetWidth;
    const crop = diameter / (magnification * scale);
    render(image, sx, sy, crop, Math.min(520, diameter * 2));
    // Keep the sampled detail visible above the fingertip.
    const top = press?.held ? Math.max(diameter / 2 + 6, pointer.y - diameter / 2 - 30) : pointer.y;
    lens.style.translate = `calc(${pointer.x}px - 50%) calc(${top}px - 50%)`;
    lens.classList.add("is-visible");
    cover.classList.add("is-zoomed");
    zoomed = cover;
  }

  function moveLens(x, y) {
    pointer = { x, y };
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0;
      magnify();
    });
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

  function leave() {
    clearTimeout(press?.timer);
    press = null;
    pointer = null;
    hideLens();
  }
  // Reserve a stationary hold for inspecting the cover. Until it activates,
  // leave taps, horizontal swipes and multi-touch gestures to the browser.
  list.addEventListener("touchstart", event => {
    leave();
    if (event.touches.length !== 1 || !settled || !covers[active].contains(event.target)) return;
    const { clientX: x, clientY: y } = event.touches[0];
    press = { x, y, timer: setTimeout(() => {
      if (!settled || !covers[active].contains(event.target)) return leave();
      press.held = true;
      moveLens(x, y);
    }, 280) };
  }, { passive: true });
  list.addEventListener("touchmove", event => {
    if (!press) return;
    if (event.touches.length !== 1 || !event.cancelable) return leave();
    const { clientX: x, clientY: y } = event.touches[0];
    if (!press.held) {
      if (Math.hypot(x - press.x, y - press.y) > 8) leave();
      return;
    }
    event.preventDefault();
    moveLens(x, y);
  }, { passive: false });
  list.addEventListener("touchend", event => {
    if (press?.held && event.cancelable) event.preventDefault();
    leave();
  }, { passive: false });
  list.addEventListener("touchcancel", leave);
  list.addEventListener("contextmenu", event => {
    if (press) event.preventDefault();
  });
  list.addEventListener("pointerleave", event => {
    if (event.pointerType !== "touch") leave();
  });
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
    moveLens(event.clientX, event.clientY);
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
