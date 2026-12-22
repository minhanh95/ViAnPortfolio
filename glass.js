function initGlass(list, selected, openProject) {
  const arrow = '<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M2 8h20M9 1 2 8l7 7"/></svg>';
  const zoomLevels = [1, 1.5, 2, 2.5];
  const view = list.parentElement;
  const items = [...list.children];
  const originals = [...list.querySelectorAll("button")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  list.insertAdjacentHTML("beforebegin", `
    <div class="glass-info">
      <button class="glass-step" type="button">${arrow}</button>
      <span class="glass-number"></span>
      <button class="glass-step" type="button">${arrow}</button>
    </div>`);
  list.insertAdjacentHTML("afterend", `
    <div class="loupe" role="slider" tabindex="0" aria-valuemin="1" aria-valuemax="2.5">
      <canvas aria-hidden="true"></canvas>
      <svg viewBox="0 0 300 300" fill="none" stroke="currentColor">
        <circle cx="150" cy="150" r="144" pathLength="720" stroke-dasharray=".7 5.3" stroke-width="4"/>
        <circle cx="150" cy="150" r="144" pathLength="720" stroke-dasharray="1 29" stroke-width="8"/>
        <path d="M150 0v12" stroke="var(--lab-accent)" stroke-width="3"/>
        <circle class="zoom-ring" cx="150" cy="150" r="144" stroke="transparent"
          vector-effect="non-scaling-stroke"/>
      </svg>
    </div>
    <button class="glass-open" type="button" aria-live="polite">
      <strong></strong><span></span>
    </button>
    <div class="glass-tools">
      <button type="button" aria-pressed="true">
        <svg viewBox="0 0 18 18" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <path d="M2 3v12m3.5-12v12"/><path opacity=".65" d="M9 3v12"/><path opacity=".4" d="M12.5 3v12"/><path opacity=".2" d="M16 3v12"/>
        </svg><span></span>
      </button>
      <button type="button">
        <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
          <circle cx="7.5" cy="7.5" r="5.5"/><path d="m12 12 4.5 4.5M5 7.5h5M7.5 5v5"/>
        </svg><span></span>
      </button>
    </div>`);
  const [frost, zoom] = view.querySelectorAll(".glass-tools button");
  const [prev, next] = view.querySelectorAll(".glass-step");
  const open = view.querySelector(".glass-open");
  const numberLabel = view.querySelector(".glass-number");
  const canvas = view.querySelector("canvas");
  const lens = view.querySelector(".loupe");
  const ring = lens.querySelector(".zoom-ring");
  const context = canvas.getContext("2d");
  let magnification = 1;
  let step, active, drag, snapTimer;
  let panX = 0, panY = 0;

  function updateCaption() {
    const caption = items[active].querySelector(".gallery-caption");
    const number = n => String(n).padStart(2, "0");
    const count = number(active % originals.length + 1) + " / " + number(originals.length);
    open.firstElementChild.textContent = caption.firstElementChild.textContent;
    numberLabel.textContent = "FIG. " + count;
    open.lastElementChild.textContent = caption.lastElementChild.textContent;
  }

  function updateLabels() {
    const vi = document.documentElement.lang === "vi";
    frost.lastElementChild.textContent = vi ? "Kính mờ" : "Frost";
    lens.title = vi ? "Xoay vành kính để thu phóng" : "Turn the ring to zoom";
    lens.setAttribute("aria-label", lens.title);
    zoom.title = vi ? "Đổi độ phóng đại" : "Change magnification";
    updateZoom();
    prev.setAttribute("aria-label", vi ? "Dự án trước" : "Previous project");
    next.setAttribute("aria-label", vi ? "Dự án tiếp theo" : "Next project");
    updateCaption();
  }

  // Project the same decoded covers into the lens, without the strip's
  // perspective or frost. Two adjoining crops meet while the strip moves.
  function draw() {
    const position = (list.scrollLeft + list.clientWidth / 2) / step - .5;
    const nearest = Math.max(0, Math.min(items.length - 1, Math.round(position)));
    if (active !== nearest) {
      active = nearest;
      updateCaption();
    }
    const size = canvas.width;
    context.clearRect(0, 0, size, size);
    for (let i = Math.floor(position); i <= Math.ceil(position); i++) {
      const image = items[i]?.querySelector("img");
      if (!image?.naturalWidth) continue;
      const w = image.naturalWidth, h = image.naturalHeight;
      const crop = Math.min(w, h) / magnification;
      const x = (w - crop) * (.5 + panX);
      const y = (h - crop) * (.5 + panY);
      context.drawImage(image, x, y, crop, crop, Math.round((i - position) * size), 0, size, size);
    }
  }

  function center(index, animate = true) {
    clearTimeout(snapTimer);
    const left = (index + .5) * step - list.clientWidth / 2;
    if (Math.abs(list.scrollLeft - left) < 1) return;
    list.scrollTo({ left, behavior: animate && !reduced.matches ? "smooth" : "instant" });
  }

  function measure() {
    step = items[0].getBoundingClientRect().width;
    const size = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2));
    canvas.width = canvas.height = size;
    center(active, false);
    draw();
  }

  active = items.indexOf(originals.find(item => item.dataset.slug === selected) || originals[0]);
  measure();
  updateLabels();
  new ResizeObserver(measure).observe(list);
  list.addEventListener("load", draw, true);
  list.addEventListener("scroll", () => {
    draw();
    clearTimeout(snapTimer);
    if (!drag) snapTimer = setTimeout(() => center(active), 120);
  }, { passive: true });

  frost.onclick = () => {
    const clear = view.classList.toggle("glass-clear");
    frost.setAttribute("aria-pressed", String(!clear));
  };
  function updateZoom() {
    const label = magnification.toFixed(2).replace(/0$/, "") + "×";
    lens.style.setProperty("--dial-angle", (magnification - 1) * 90 + "deg");
    lens.setAttribute("aria-valuenow", magnification);
    lens.setAttribute("aria-valuetext", label);
    zoom.lastElementChild.textContent = label;
    zoom.setAttribute("aria-label", zoom.title + " · " + label);
  }
  function setZoom(value) {
    magnification = Math.max(1, Math.min(2.5, value));
    updateZoom();
    draw();
  }
  zoom.onclick = () => setZoom(zoomLevels.find(n => n > magnification + .005) || 1);
  lens.addEventListener("keydown", event => {
    const keys = { ArrowLeft: -.1, ArrowDown: -.1, ArrowRight: .1, ArrowUp: .1 };
    if (event.key === "Home") setZoom(1);
    else if (event.key === "End") setZoom(2.5);
    else if (Object.hasOwn(keys, event.key)) setZoom(magnification + keys[event.key]);
    else return;
    event.preventDefault();
  });

  // Only the rim captures rotation. Swipes across the picture move the filmstrip.
  let turn;
  function pointerAngle(event) {
    const box = lens.getBoundingClientRect();
    return Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2);
  }
  ring.addEventListener("pointerdown", event => {
    if (turn || event.button !== 0) return;
    event.preventDefault();
    ring.setPointerCapture(event.pointerId);
    turn = { id: event.pointerId, angle: pointerAngle(event) };
    lens.classList.add("turning");
    panX = panY = 0;
    draw();
  });
  ring.addEventListener("pointermove", event => {
    if (turn?.id !== event.pointerId) return;
    const angle = pointerAngle(event);
    const delta = angle - turn.angle;
    turn.angle = angle;
    // Use the shorter arc when crossing the -π / π boundary.
    setZoom(magnification + Math.atan2(Math.sin(delta), Math.cos(delta)) * 2 / Math.PI);
  });
  ring.addEventListener("lostpointercapture", () => {
    turn = null;
    lens.classList.remove("turning");
  });
  ring.addEventListener("wheel", event => {
    if (event.ctrlKey || event.metaKey || !event.cancelable) return;
    event.preventDefault();
    setZoom(magnification - Math.sign(event.deltaY) * .1);
  }, { passive: false });
  prev.onclick = () => center(active - 1);
  next.onclick = () => center(active + 1);
  open.onclick = () => openProject(items[active].dataset.slug);
  list.addEventListener("focusin", event => {
    if (event.target.matches(".gallery-item:focus-visible")) center(items.indexOf(event.target), false);
  });

  // Leave touch swipes to the native scroller. Capture a mouse drag only
  // once it clears the click threshold, even if it ends outside the strip.
  list.addEventListener("pointerdown", event => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    event.preventDefault();
    clearTimeout(snapTimer);
    drag = { x: event.clientX, left: list.scrollLeft };
  });
  list.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse") return;
    if (drag) {
      const delta = event.clientX - drag.x;
      if (!drag.moved && Math.abs(delta) < 5) return;
      if (!drag.moved) {
        drag.moved = true;
        list.setPointerCapture(event.pointerId);
        panX = panY = 0;
      }
      list.scrollLeft = drag.left - delta;
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - .5;
    const y = (event.clientY - rect.top) / rect.height - .5;
    // Fade the displacement outside the rim so the crop never jumps.
    const weight = Math.max(0, Math.min(1, 3 - 4 * Math.hypot(x, y)));
    if (!weight && !panX && !panY) return;
    panX = x * weight;
    panY = y * weight;
    draw();
  });
  function release() {
    if (drag?.moved) {
      draw();
      center(active);
    }
    drag = null;
  }
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  window.addEventListener("blur", release);
  list.addEventListener("click", event => {
    const item = event.target.closest(".gallery-item");
    if (!item) return;
    const index = items.indexOf(item);
    const rect = canvas.getBoundingClientRect();
    const distance = Math.hypot(event.clientX - rect.left - rect.width / 2,
                                event.clientY - rect.top - rect.height / 2);
    if (!event.detail) openProject(item.dataset.slug);
    else if (index === active || distance < canvas.parentElement.offsetWidth / 2) openProject(items[active].dataset.slug);
    else center(index);
  });
  return updateLabels;
}
