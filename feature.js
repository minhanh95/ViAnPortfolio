(() => {
  // Clockwise from twelve o'clock. Still 0 uses the cover image.
  const selection = [
    ["one-plus", 3, 1.51, 1.06, -9],
    ["lofficiel-beauty-award", 2, 0.8, 0.78, 15],
    ["ep-phe", 2, 0.8, 0.94, 17],
    ["kfc-2025", 4, 0.79, 1.36, -10],
    ["vina-design-storexmoidien", 10, 0.81, 0.76, 13],
    ["downy-luxe", 2, 0.78, 0.91, -14],
    ["no-one-magazine", 0, 1.17, 1.16, 7],
    ["invisible-space-studio", 12, 0.83, 0.75, -16],
    ["vinamilk-green-farm", 9, 0.79, 0.9, 13],
    ["naomi-cover", 2, 0.81, 1.34, -14],
    ["nimai", 1, 0.81, 1.06, 15],
    ["cs-en-runway", 4, 0.8, 0.8, -9],
  ];
  const $ = (id) => document.getElementById(id);
  const root = $("universe");
  const hint = $("viewHint");
  const identity = root.querySelector(".identity");
  const query = new URLSearchParams(location.search);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const tau = 2 * Math.PI;
  const step = tau / selection.length;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (x) => x * x * (3 - 2 * x);
  let lang = query.get("lang");
  try {
    lang ||= localStorage.getItem("vanlab-language");
  } catch {}
  lang = lang === "vi" ? "vi" : "en";

  let grid = query.get("layout") === "grid";
  let helix = query.get("layout") === "helix";
  const distance = (a, b) => {
    const n = selection.length;
    return ((((a - b + n / 2) % n) + n) % n) - n / 2;
  };
  const requested = selection.findIndex(([slug]) => slug === query.get("selected"));
  const initial = query.has("slide") ? Number(query.get("slide")) : 3;
  let slide = requested >= 0 ? requested : Number.isInteger(initial) ? initial % selection.length : 3;
  let goal = slide,
    twist = +helix,
    current = -1,
    lastWheel = -Infinity;
  let paused = reduced.matches || query.get("still") === "1";
  let phase = Number(query.get("turn")) % tau || 0;
  let mode = +grid,
    clock = 0,
    velocity = 0,
    spin = 0;
  let frame = 0,
    previous = 0,
    renderer;
  let width, height, lens, mobile, layout;
  let hover = -1,
    focus = -1,
    drag = null,
    moved = false;
  let cursor = [0, 0],
    tilt = [0, 0];
  let audio,
    sound = false;
  let lastClick = -Infinity;
  let arrival = paused || helix || grid || query.has("turn") ? 1 : 0;
  let settleAt = 0;
  const prints = selection.map(([slug, still, ratio, scale, roll], i) => {
    const project = window.VANLAB_PROJECTS.find((item) => item.slug === slug);
    const link = document.createElement("a");
    link.className = "satellite";
    link.ariaLabel = project.name;
    link.draggable = false;
    const label = document.createElement("span");
    const title = document.createElement("b");
    title.textContent = project.name;
    label.append(title);
    const picture = document.createElement("picture");
    const image = new Image();
    const path = still ? project.detailImages[still - 1] : project.coverPath;
    picture.innerHTML =
      window.vanlabMobileSource(project, path, "(max-width: 680px) 64vw, 30vw") +
      '<source type="image/avif" srcset="' +
      path.replace(/\.jpg$/, ".avif") +
      '">';
    picture.querySelector("[media]")?.removeAttribute("media");
    image.alt = "";
    image.draggable = false;
    image.decoding = "async";
    image.onerror = () => {
      if (!window.vanlabRetryImage(image) && image.getAttribute("src") !== project.coverPath)
        image.src = project.coverPath;
    };
    picture.append(image);
    image.src = path;
    link.append(picture, label);
    $("works").append(link);
    link.addEventListener("click", (event) => {
      if (moved && event.detail) return event.preventDefault();
      if (helix && current !== i && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        goal = Math.round(slide + distance(i, slide));
        run();
        return;
      }
      saveLocation();
      syncProjectLink(link, slug);
    });
    link.onfocus = () => {
      if (link.matches(":focus-visible")) {
        focus = i;
        run();
      }
    };
    link.onblur = () => {
      focus = -1;
      run();
    };
    return { link, image, project, ratio, scale, roll: (roll * Math.PI) / 180, hover: 0 };
  });

  function makeSky() {
    const sky = document.createElement("div");
    sky.className = "sky";
    sky.ariaHidden = "true";
    let seed = 12;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 145; i++) {
      const star = document.createElement("i");
      const x = random(),
        y = random();
      if (Math.abs(x - 0.5) < 0.28 && Math.abs(y - 0.5) < 0.15) continue;
      const size = i % 15 ? random() * 1.6 + 0.6 : random() * 7 + 5;
      if (size > 3) star.className = "flare";
      Object.assign(star.style, {
        left: x * 100 + "%",
        top: y * 100 + "%",
        width: size + "px",
        height: size + "px",
        opacity: random() * 0.5 + 0.19,
      });
      sky.append(star);
    }
    root.prepend(sky);
    return sky;
  }
  const sky = makeSky();
  function preferences() {
    const params = new URLSearchParams({ lang, theme: window.VANLAB_THEME.get() });
    if (grid) params.set("layout", "grid");
    if (helix) {
      params.set("layout", "helix");
      params.set("slide", String(Math.round(slide) % selection.length));
    }
    if (paused) params.set("still", "1");
    return params;
  }
  function syncProjectLink(link, slug) {
    const params = preferences();
    params.set("turn", (phase % tau).toFixed(4));
    params.set("slug", slug);
    params.set("fromView", "feature");
    link.href = "./project.html?" + params;
  }
  function saveLocation() {
    const params = preferences();
    params.set("turn", (phase % tau).toFixed(4));
    history.replaceState(history.state, "", "?" + params);
  }
  function updateLinks() {
    const params = new URLSearchParams({ lang, theme: window.VANLAB_THEME.get() });
    $("viewGalleryBtn").href = $("brandHomeLink").href = "./index.html?" + params;
    $("archiveLink").href = $("viewIndexBtn").href = "./projects.html?" + params;
    $("navMeet").href = "./about.html?" + params;
    prints.forEach(({ link, project }) => syncProjectLink(link, project.slug));
    if (current >= 0) syncProjectLink($("featured"), prints[current].project.slug);
  }
  function tick(note = 520) {
    if (!sound || !audio || audio.currentTime - lastClick < 0.06) return;
    const at = (lastClick = audio.currentTime);
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(note, at);
    oscillator.frequency.exponentialRampToValueAtTime(note * 0.42, at + 0.09);
    gain.gain.setValueAtTime(0.055, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.14);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.16);
  }

  function localize() {
    const vi = lang === "vi";
    document.documentElement.lang = lang;
    try {
      localStorage.setItem("vanlab-language", lang);
    } catch {}
    $("langToggleBtn").textContent = lang.toUpperCase();
    $("viewGalleryBtn").textContent = vi ? "Nổi bật" : "Work";
    $("viewIndexBtn").textContent = vi ? "Danh mục" : "Index";
    $("navMeet").textContent = vi ? "Giới thiệu" : "About";
    $("navContact").textContent = vi ? "Liên hệ" : "Contact";
    $("roles").innerHTML = (
      vi ? ["Chỉ đạo nghệ thuật", "Sáng tạo", "Thiết kế"] : ["Art Director", "Creative Planner", "Designer"]
    )
      .map((role) => "<span>" + role + "</span>")
      .join('<i aria-hidden="true">✳</i>');
    $("selectedLabel").textContent = $("works").ariaLabel = vi ? "Dự án nổi bật" : "Selected work";
    $("total").textContent = "(" + prints.length + ")";
    $("soundLabel").textContent = vi
      ? sound
        ? "Âm thanh bật"
        : "Âm thanh tắt"
      : sound
        ? "Sound on"
        : "Sound off";
    $("sound").ariaPressed = String(sound);
    $("orbit").querySelector("span").textContent = vi ? "Quỹ đạo" : "Orbit";
    $("helix").querySelector("span").textContent = vi ? "Xoắn ốc" : "Helix";
    $("grid").querySelector("span").textContent = vi ? "Lưới" : "Grid";
    $("orbit").ariaPressed = String(!grid && !helix);
    $("helix").ariaPressed = String(helix);
    $("grid").ariaPressed = String(grid);
    $("play").ariaPressed = String(paused);
    $("hintLabel").textContent = helix
      ? vi
        ? "Cuộn để xem"
        : "Scroll to explore"
      : vi
        ? "Kéo để xoay"
        : "Drag to rotate";
    if (helix) updateReadout(true);
    const labels = {
      langToggleBtn: vi ? "Switch to English" : "Chuyển sang tiếng Việt",
      themeToggleBtn: vi ? "Đổi giao diện" : "Switch theme",
      shuffle: vi ? "Xáo trộn" : "Shuffle",
      prev: vi ? "Dự án trước" : "Previous project",
      next: vi ? "Dự án sau" : "Next project",
      sound: $("soundLabel").textContent,
      play: paused ? (vi ? "Tiếp tục chuyển động" : "Resume motion") : vi ? "Dừng chuyển động" : "Pause motion",
    };
    for (const [id, label] of Object.entries(labels)) $(id).title = $(id).ariaLabel = label;
    updateLinks();
  }

  // Pixel-space ellipse with an inclined depth axis. The CSS proxy uses exactly
  // the same projection as WebGL, so links keep tracking the photographs.
  function measure() {
    width = root.clientWidth;
    height = root.clientHeight;
    lens = Math.max(width, height) * 1.08;
    mobile = innerWidth / innerHeight <= 0.8;
    const columns = mobile ? 3 : width / height > 1.6 ? 6 : 4;
    const rows = prints.length / columns;
    const cellW = (width * (mobile ? 0.94 : 0.88)) / columns;
    const cellH = (height * 0.96) / rows;
    layout = { columns, rows, cellW, cellH };
    $("works").style.perspective = lens + "px";
    run();
  }

  function orbit(angle) {
    const x = Math.sin(angle),
      y = -Math.cos(angle);
    return [x * width * (mobile ? 0.37 : 0.382), (y * (mobile ? 0.369 : 0.341) - x * 0.052) * height];
  }

  // Two tails wind behind the centre print. Collapse the seam at the rear
  // so the carousel can turn in either direction indefinitely.
  function wind(p, i, amount) {
    const d = distance(i, slide),
      a = Math.abs(d),
      side = Math.sign(d);
    const angle = d * 0.5236;
    const z = lens * (0.205 - 0.226 * a);
    const scale = (1 - z / lens) * clamp(5 - a, 0.0001, 1);
    const h = Math.min(height * 0.625, width * (mobile ? 0.76 : 0.47)) * Math.exp(-0.32 * a) * scale;
    const bob = Math.sin(clock + i) * height * 0.007;
    const bend = Math.sin(angle) * 0.36;
    const pose = {
      x: Math.sin(angle) * width * (mobile ? 0.395 : 0.393) + tilt[0] * a * width * 0.005,
      y: height * (-0.052 - side * (mobile ? 0.315 : 0.254) * Math.sin(Math.min(1, a / 4) * 1.57)) + bob,
      z,
      w: h * 0.8,
      h,
      rx: tilt[1] * 0.11 + Math.sin(d) * 0.14,
      ry: -bend * 2.3 + tilt[0] * 0.12,
      rz: -bend * 0.54 + Math.sin(clock * 0.47 + i) * 0.024,
      flex: -0.26 * Math.abs(bend) + clamp(goal - slide, -1, 1) * 0.48,
    };
    for (const key in pose) p[key] = mix(p[key], pose[key], amount);
  }

  function updateReadout(force = false) {
    const index = ((Math.round(slide) % prints.length) + prints.length) % prints.length;
    if (current === index && !force) return;
    if (current >= 0 && helix && !force) tick(620);
    current = index;
    const { project } = prints[current];
    const link = $("featured");
    link.querySelector("span").textContent = project.name;
    link.querySelector("small").textContent = project.role[lang] + " · " + project.year;
    syncProjectLink(link, project.slug);
  }
  function photo(item, i, blend, delta) {
    const { columns, rows, cellW, cellH } = layout;
    const intro = (1 - arrival) ** 3;
    const angle = phase + step * i - intro * 0.71;
    const [ox, oy] = orbit(angle);
    const depth = Math.sin(angle * 3 + 0.8) * 0.083 + Math.cos(angle * 2 + 2.9) * 0.046;
    const hot = !drag && (focus === i || hover === i);
    item.hover = mix(item.hover, +hot, reduced.matches ? 1 : 1 - Math.exp(-delta * 13));
    if (Math.abs(item.hover - Number(hot)) < 0.002) item.hover = +hot;
    const emphasis = item.hover * (1 - blend);
    const z = (depth + emphasis * 0.135) * lens * (1 - blend);
    const base = mobile ? Math.min(width * 0.205, height * 0.126) : Math.min(width * 0.109, height * 0.211);
    const sideScale = mobile ? 0.9 - 0.14 * Math.sin(angle) ** 4 : 1;
    const size = base * item.scale * (1 - intro * 0.68) * sideScale;
    const drift = Math.sin(clock * 0.88 + i * 1.83);
    const spread = 1 + Math.abs(velocity) * 0.017 - intro * 0.48;
    const px = ox * spread + depth * tilt[0] * width * 0.15 + drift * base * 0.018;
    const py = oy * spread + depth * tilt[1] * height * 0.2 + drift * base * 0.036;
    const gx = ((i % columns) - (columns - 1) / 2) * cellW;
    const captionSpace = innerHeight <= 550 && innerWidth >= innerHeight ? 4 : mobile ? 36 : 44;
    const gy = (Math.floor(i / columns) - (rows - 1) / 2) * cellH - captionSpace / 3;
    const gw = Math.min(cellW * 0.9, cellH * (mobile ? 0.94 : 1.38));
    const gh = Math.min(cellH * 0.81, cellH - captionSpace, gw * 1.22);
    const rx = (0.17 * Math.sin(angle * 2 + i) + tilt[1] * 0.1 + drift * 0.04) * (1 - blend) * (1 - emphasis);
    const ry =
      (0.38 * Math.sin(angle * 2 + i * 0.54) + tilt[0] * 0.14 + 0.05 * drift - velocity * 0.113 + intro * 0.8) *
      (1 - blend) *
      (1 - emphasis);
    const rz =
      (item.roll + drift * 0.055 + 0.08 * Math.sin(phase) + velocity * 0.085) *
      (1 - blend) *
      (1 - emphasis * 0.78);
    const boost = 1 + emphasis * 0.19;
    const w = mix(size * Math.sqrt(item.ratio) * boost, gw, blend);
    const h = mix((size / Math.sqrt(item.ratio)) * boost, gh, blend);
    const scale = 1 - z / lens;
    const inset = (0.6 * Math.max(h, w)) / scale;
    const x = mix(clamp(px, inset - width / 2, width / 2 - inset), gx, blend);
    const y = mix(clamp(py, inset - height / 2, height / 2 - inset), gy, blend);
    const speed = reduced.matches ? 0 : clamp(velocity + spin * 3 + intro * 2, -2, 2);
    const p = {
      kind: "photo",
      x,
      y,
      z,
      w,
      h,
      rx,
      ry,
      rz,
      hover: item.hover,
      flex: (0.16 * drift + 0.29 * speed) * (1 - blend),
    };
    if (twist) wind(p, i, ease(twist));
    const style = item.link.style;
    style.width = p.w + "px";
    style.height = p.h + "px";
    const perspective = 1 - p.z / lens;
    style.transform = `translate(-50%, -50%) translate3d(${p.x * perspective}px,${p.y * perspective}px,${p.z}px) rotateZ(${p.rz}rad) rotateY(${p.ry}rad) rotateX(${p.rx}rad)`;
    return p;
  }

  // Angles fall between the prints. A separate depth band allows these objects
  // to pass through the foreground as the orbit turns.
  const sculptures = [
    ["knot", 1.52, 0.44, 1.01, 0],
    ["spark", 3.54, 0.53, 0.86, 0],
    ["ball", 4.58, 0.18, 1.09, 1],
    ["star", 6.56, 0.59, 0.94, 0],
    ["ball", 7.47, 0.15, 0.87, 0],
    ["knot", 8.32, 0.5, 1.095, 0],
    ["ball", 9.5, 0.21, 0.86, 1],
    ["spark", 10.51, 0.58, 1.03, 0],
    ["ball", 11.5, 0.13, 0.87, 0],
    ["ball", 2.39, 0.12, 1.2, 0],
  ];
  function objects(blend) {
    if (blend >= 1) return [];
    return sculptures.map(([kind, slot, scale, radius, orange], i) => {
      const intro = (1 - arrival) ** 3;
      const angle = phase + step * slot - intro * 0.71;
      const [ox, oy] = orbit(angle);
      const amplitude = Math.min(width * 0.122, height * 0.218);
      const t = i * 1.7 + clock * 0.42 + phase;
      const w = amplitude * scale * (1 - blend) * (1 - intro);
      const x = ox * radius + amplitude * (tilt[0] * 0.105 + Math.sin(t) * 0.045);
      const y = oy * radius + amplitude * (tilt[1] * 0.11 + Math.cos(t) * 0.044);
      return {
        kind,
        x,
        y,
        z: lens * 0.135,
        w,
        h: w,
        rx: 0.54 * Math.sin(t),
        ry: 0.6 * Math.cos(t),
        rz: t,
        orange,
      };
    });
  }

  function run() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(render);
  }
  function render(time) {
    frame = 0;
    if (!width || !height) return;
    const delta = Math.min(0.05, (time - previous) / 1000);
    previous = time;
    const active = !paused && !grid && focus < 0 && !document.querySelector("dialog[open]");
    if (active && !drag) {
      clock += delta;
      if (!helix && hover < 0 && !spin && !velocity && time > settleAt) phase += delta * 0.029;
    }
    arrival = reduced.matches || paused ? 1 : Math.min(1, arrival + delta);
    const before = phase;
    if (!drag) {
      const increment = reduced.matches ? spin : spin * (1 - Math.exp(-delta * 5.2));
      spin -= increment;
      phase += velocity * delta + increment;
      velocity *= Math.exp(-delta * 4.5);
      if (Math.abs(velocity) < 0.002) velocity = 0;
      if (Math.abs(spin) < 0.001) spin = 0;
    }
    if (Math.floor(phase / step) !== Math.floor(before / step)) tick();
    tilt = tilt.map((n, i) => mix(n, cursor[i], 1 - Math.exp(-delta * 6)));
    mode = reduced.matches ? +grid : clamp(mode + (grid ? 1 : -1) * delta * 1.58, 0, 1);
    twist = reduced.matches ? +helix : clamp(twist + (helix ? 1 : -1) * delta * 1.35, 0, 1);
    if (!drag)
      slide =
        reduced.matches || Math.abs(slide - goal) < 0.001 ? goal : mix(slide, goal, 1 - Math.exp(-delta * 8));
    document.querySelector(".readout").hidden = twist < 0.95;
    if (helix) updateReadout();
    const blend = ease(mode);
    const hide = Math.max(blend, ease(twist));
    const photos = prints.map((item, i) => photo(item, i, blend, delta));
    const light = window.VANLAB_THEME.get() === "light";
    const ready = renderer?.render({ width, height, lens, light, time: clock, photos, objects: objects(hide) });
    root.classList.toggle("webgl", !!ready);
    root.classList.toggle("is-grid", blend > 0.97);
    identity.style.opacity = clamp(1 - hide * 2.9, 0, 1);
    identity.style.transform = `translate(${-tilt[0] * 6}px,calc(-50% - ${tilt[1] * 5}px)) scale(${1 - hide * 0.36})`;
    root.querySelector(".rings").style.opacity = 0.2 * (1 - hide);
    sky.style.opacity = 1 - blend * 0.88;
    sky.style.transform = `translate(${tilt[0] * 6}px,${tilt[1] * 6}px)`;
    if (
      active ||
      arrival < 1 ||
      velocity ||
      spin ||
      mode !== +grid ||
      twist !== +helix ||
      (!drag && slide !== goal) ||
      prints.some((p) => p.hover > 0 && p.hover < 1) ||
      tilt.some((n, i) => Math.abs(n - cursor[i]) > 0.001)
    )
      run();
  }

  function setMode(value) {
    grid = value === "grid";
    helix = value === "helix";
    arrival = 1;
    for (const { link } of prints) link.tabIndex = helix ? -1 : 0;
    velocity = spin = 0;
    hover = -1;
    hint.textContent = "";
    localize();
    saveLocation();
    tick(740);
    run();
  }
  function rotate(amount) {
    if (grid) return;
    settleAt = performance.now() + 1600;
    if (helix) goal += Math.round(amount / step);
    else spin += amount;
    run();
  }

  for (const id of ["grid", "orbit", "helix"]) $(id).onclick = () => setMode(id);
  $("prev").onclick = () => rotate(-step);
  $("next").onclick = () => rotate(step);
  $("featured").onclick = () => {
    saveLocation();
    syncProjectLink($("featured"), prints[current].project.slug);
  };
  $("shuffle").onclick = () => rotate(step * (3 + Math.floor(Math.random() * 6)));
  $("play").onclick = () => {
    paused = !paused;
    velocity = spin = 0;
    localize();
    saveLocation();
    run();
  };
  $("langToggleBtn").onclick = () => {
    lang = lang === "vi" ? "en" : "vi";
    localize();
    saveLocation();
  };
  $("themeToggleBtn").onclick = () => window.VANLAB_THEME.toggle();
  window.addEventListener("vanlab-themechange", () => {
    updateLinks();
    saveLocation();
    run();
  });
  if (!window.AudioContext) $("sound").hidden = true;
  $("sound").onclick = () => {
    audio ||= new AudioContext();
    if (audio.state === "suspended") audio.resume();
    sound = !sound;
    localize();
    tick(760);
  };
  reduced.addEventListener("change", () => {
    paused = reduced.matches;
    localize();
    run();
  });
  document.addEventListener("visibilitychange", run);
  document.querySelector("dialog").addEventListener("close", run);
  window.addEventListener("keydown", (event) => {
    if (document.querySelector("dialog[open]") || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      rotate(event.key === "ArrowLeft" ? -step : step);
    }
  });
  root.addEventListener(
    "wheel",
    (event) => {
      if (grid || event.ctrlKey || drag) return;
      event.preventDefault();
      const delta = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      if (helix) {
        if (event.timeStamp - lastWheel < 300 || Math.abs(delta) < 2) return;
        lastWheel = event.timeStamp;
        rotate(Math.sign(delta) * step);
      } else rotate(clamp(delta * (event.deltaMode ? 0.13 : 0.0036), -0.55, 0.55));
    },
    { passive: false },
  );

  function clearPointer() {
    hover = -1;
    hint.textContent = "";
    cursor = [0, 0];
    run();
  }
  root.addEventListener("pointerleave", clearPointer);
  root.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    moved = false;
    if (grid || event.target.closest(".readout")) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp };
    velocity = spin = 0;
    clearPointer();
  });
  root.addEventListener("pointermove", (event) => {
    if (!event.isPrimary) return;
    if (drag) {
      const dx = event.clientX - drag.x,
        dy = event.clientY - drag.y;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      if (!moved) {
        moved = true;
        root.setPointerCapture(drag.id);
        root.classList.add("is-dragging");
      }
      const rect = root.getBoundingClientRect();
      const x = (drag.x - rect.left) / width - 0.5,
        y = (drag.y - rect.top) / height - 0.5;
      const turn =
        Math.hypot(x, y) < 0.16
          ? (dx / width) * 4
          : ((x * dy) / height - (y * dx) / width) / Math.max(0.09, x * x + y * y);
      if (helix) {
        slide += (dy - dx) / Math.min(width * 0.32, height * 0.4);
        goal = Math.round(slide);
      } else {
        phase += turn;
        velocity = reduced.matches
          ? 0
          : clamp((turn * 1000) / Math.max(10, event.timeStamp - drag.time), -2.5, 2.5);
      }
      Object.assign(drag, { x: event.clientX, y: event.clientY, time: event.timeStamp });
    } else if (event.pointerType === "mouse") {
      if (!paused) cursor = [(event.clientX / innerWidth) * 2 - 1, (event.clientY / innerHeight) * 2 - 1];
      const hit = event.target.closest(".satellite");
      const index = prints.findIndex((item) => item.link === hit);
      if (index !== hover && index >= 0) tick(450 + 28 * index);
      hover = index;
      hint.textContent = hover < 0 || grid || (helix && current !== hover) ? "" : prints[hover].project.name;
      hint.style.translate =
        Math.min(event.clientX + 16, innerWidth - hint.offsetWidth - 12) + "px " + (event.clientY + 16) + "px";
    }
    run();
  });
  function release(event) {
    if (!drag || drag.id !== event.pointerId) return;
    if (event.timeStamp - drag.time > 80 || paused) velocity = 0;
    drag = null;
    settleAt = performance.now() + 1800;
    root.classList.remove("is-dragging");
    run();
  }
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  if (helix) for (const { link } of prints) link.tabIndex = -1;
  localize();
  measure();
  new ResizeObserver(measure).observe(root);
  try {
    renderer = window.createOrbitRenderer(
      $("space"),
      prints.map((p) => p.image),
      run,
    );
  } catch (error) {
    console.warn("Using HTML gallery", error);
  }
})();
