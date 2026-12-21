(() => {
  // [project, still number, backing colour]. Zero selects the project cover.
  const selection = [
    ["kfc-2025", 4, "#9e0c08"],
    ["naomi-cover", 2, "#101726"],
    ["ep-phe", 2, "#c4e14f"],
    ["vina-design-storexmoidien", 10, "#e3ac55"],
    ["vinamilk-green-farm", 9, "#c9cddd"],
    ["invisible-space-studio", 12, "#eadcd2"],
    ["downy-luxe", 2, "#523164"],
    ["one-plus", 8, "#e26c22"],
    ["x3d-robot", 0, "#14191d"],
    ["cs-en-runway", 4, "#093054"],
    ["no-one-magazine", 0, "#ffc927"],
    ["lofficiel-beauty-award", 2, "#c5c9cd"],
  ];
  const projects = selection.map(([slug, still, color]) => {
    const project = window.VANLAB_PROJECTS.find(item => item.slug === slug);
    return { ...project, image: still ? project.detailImages[still - 1] : project.coverPath, color };
  });
  const count = projects.length;
  const $ = id => document.getElementById(id);
  const deck = $("deck");
  const star = document.querySelector(".star");
  const letters = [];
  for (const word of document.querySelectorAll(".billboard h1 > span")) {
    const glyphs = Array.from(word.textContent, char => {
      const glyph = document.createElement("span");
      glyph.className = "glyph";
      const ink = document.createElement("span");
      ink.textContent = char;
      glyph.append(ink);
      letters.push(ink);
      return glyph;
    });
    word.replaceChildren(...glyphs);
  }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const query = new URLSearchParams(location.search);
  const start = Math.max(0, projects.findIndex(p => p.slug === query.get("selected")));
  let stored;
  try { stored = localStorage.getItem("vanlab-language"); } catch {}
  let lang = (query.get("lang") || stored) === "vi" ? "vi" : "en";
  const wrap = n => ((n % count) + count) % count;
  const relative = n => wrap(n + count / 2) - count / 2;
  const pad = n => String(n).padStart(2, "0");
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  let position = start;
  let target = start;
  let selected = start;
  let saved = start;
  let drag = null;
  let audio = null;
  let sound = false;

  function tick() {
    if (!sound || !audio) return;
    const at = audio.currentTime;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.setValueAtTime(880, at);
    oscillator.frequency.exponentialRampToValueAtTime(185, at + .045);
    gain.gain.setValueAtTime(.08, at);
    gain.gain.exponentialRampToValueAtTime(.0001, at + .055);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(at);
    oscillator.stop(at + .06);
  }

  function updateSound() {
    const label = lang === "vi" ? (sound ? "Âm thanh bật" : "Âm thanh tắt") : (sound ? "Sound on" : "Sound off");
    $("sound").setAttribute("aria-pressed", String(sound));
    $("sound").setAttribute("aria-label", label);
    $("soundLabel").textContent = label;
  }
  if (!window.AudioContext) $("sound").style.display = "none";
  $("sound").onclick = () => {
    audio ||= new AudioContext();
    if (audio.state === "suspended") audio.resume();
    sound = !sound;
    updateSound();
    tick();
  };

  function preferences() {
    return new URLSearchParams({ lang, theme: window.VANLAB_THEME.get() });
  }
  function updateLinks() {
    const params = preferences();
    $("viewGalleryBtn").href = $("brandHomeLink").href = "./index.html?" + params;
    $("viewIndexBtn").href = "./projects.html?" + params;
    $("navMeet").href = "./about.html?" + params;
    params.set("slug", projects[selected].slug);
    params.set("fromView", "feature");
    $("openProject").href = "./project.html?" + params;
  }

  const prints = projects.map((project, index) => {
    const card = document.createElement("button");
    card.type = "button";
    card.tabIndex = -1;
    card.className = "print";
    card.style.setProperty("--paper", project.color);
    card.setAttribute("aria-label", project.name);
    const mark = document.createElement("button");
    mark.type = "button";
    mark.title = project.name;
    mark.setAttribute("aria-label", project.name);
    mark.onclick = () => focusCard(index);
    $("ticks").append(mark);
    card.onclick = event => {
      if (ignoreClick && event.detail) return;
      if (index === selected) $("openProject").click();
      else focusCard(index);
    };
    deck.append(card);
    return { card, mark, project };
  });

  function loadStill({ card, project }, front) {
    const picture = document.createElement("picture");
    const img = document.createElement("img");
    const file = project.image;
    const sizes = "(max-width: 760px) 62vw, 29vw";
    picture.innerHTML = window.vanlabMobileSource(project, file, sizes) +
      '<source type="image/avif" srcset="' + file.replace(/\.jpg$/, ".avif") + '">';
    // Desktop prints are smaller than full-bleed case study images.
    picture.querySelector("source[media]")?.removeAttribute("media");
    img.alt = "";
    img.draggable = false;
    img.decoding = "async";
    if (front) img.fetchPriority = "high";
    img.onerror = () => {
      if (!window.vanlabRetryImage(img) && img.getAttribute("src") !== project.coverPath) img.src = project.coverPath;
    };
    picture.append(img);
    img.src = file;
    card.append(picture);
  }

  function caption(index, animate = false) {
    selected = index;
    const project = projects[index];
    $("current").textContent = pad(index + 1);
    $("total").textContent = pad(count);
    $("projectName").textContent = project.name;
    $("details").textContent = (project.role[lang] || project.role.en) + "  ·  " + project.year;
    prints.forEach(({ mark, card }, i) => {
      if (i === index) mark.setAttribute("aria-current", "true");
      else mark.removeAttribute("aria-current");
      card.classList.toggle("front", i === index);
    });
    updateLinks();
    if (!animate) return;
    tick();
    if (!reduced.matches) {
      document.querySelector(".caption").animate(
        [{ transform: "translateY(8px)", opacity: .35 }, { transform: "none", opacity: 1 }],
        { duration: 300, easing: "cubic-bezier(.2,.7,.1,1)" }
      );
    }
  }

  function localize() {
    const vi = lang === "vi";
    document.documentElement.lang = lang;
    try { localStorage.setItem("vanlab-language", lang); } catch {}
    $("langToggleBtn").textContent = lang.toUpperCase();
    $("langToggleBtn").title = $("langToggleBtn").ariaLabel = vi ? "Switch to English" : "Chuyển sang tiếng Việt";
    $("themeToggleBtn").title = $("themeToggleBtn").ariaLabel = vi ? "Đổi giao diện" : "Switch theme";
    $("viewGalleryBtn").textContent = vi ? "Nổi bật" : "Work";
    $("viewIndexBtn").textContent = vi ? "Danh mục" : "Index";
    $("navMeet").textContent = vi ? "Giới thiệu" : "About";
    $("navContact").textContent = vi ? "Liên hệ" : "Contact";
    $("selectedLabel").textContent = vi ? "Dự án nổi bật" : "Selected work";
    $("shuffle").title = $("shuffle").ariaLabel = vi ? "Chọn dự án ngẫu nhiên" : "Surprise me";
    $("viewHint").textContent = vi ? "Xem ↗" : "View ↗";
    $("roles").textContent = vi ? "Chỉ đạo nghệ thuật / Sáng tạo / Thiết kế" : "Art Director / Creative Planner / Designer";
    $("hintLabel").textContent = matchMedia("(pointer: coarse)").matches
      ? (vi ? "Vuốt để xem" : "Swipe to browse")
      : (vi ? "Kéo hoặc cuộn" : "Drag or scroll");
    $("prev").ariaLabel = vi ? "Dự án trước" : "Previous project";
    $("next").ariaLabel = vi ? "Dự án tiếp" : "Next project";
    deck.ariaLabel = $("selectedLabel").textContent;
    updateSound();
    caption(selected);
  }

  function saveLocation() {
    saved = selected;
    const url = new URL(location.href);
    preferences().forEach((value, key) => url.searchParams.set(key, value));
    url.searchParams.set("selected", projects[selected].slug);
    history.replaceState(history.state, "", url);
  }
  $("langToggleBtn").onclick = () => {
    lang = lang === "en" ? "vi" : "en";
    localize();
    saveLocation();
  };
  $("themeToggleBtn").onclick = () => {
    const toggle = () => window.VANLAB_THEME.toggle();
    if (!reduced.matches && document.startViewTransition) document.startViewTransition(toggle);
    else toggle();
  };
  window.addEventListener("vanlab-themechange", () => { updateLinks(); saveLocation(); });
  $("openProject").addEventListener("click", saveLocation);
  localize();

  // Keep a continuous position across the wrap. At a half step the two
  // leading prints separate laterally before they exchange stacking order.
  let spread, width, height, limit;
  let lastTime = 0;
  let frame = 0;
  let entrance = reduced.matches || query.has("selected") ? 1 : 0;
  let pointerX = 0, pointerY = 0, tiltX = 0, tiltY = 0;
  function measure() {
    if (!CSS.supports("transform", "scaleY(calc(1px / 1px))")) {
      const scale = deck.parentElement.clientHeight / innerWidth;
      deck.parentElement.style.setProperty("--title-scale", clamp(1.895 * scale, .6, 1.55));
    }
    const sample = prints.find(({ card }) => !card.hidden).card;
    width = sample.offsetWidth;
    height = sample.offsetHeight;
    spread = clamp((deck.clientWidth * .89 - width * 1.03) / 6, width * .445, width * .715);
    limit = deck.clientWidth < width * 2.7 ? 2 : 3;
    render();
  }
  function render() {
    const open = 1 - (1 - entrance) ** 4;
    const pass = Math.sin(position * Math.PI) ** 4;
    star.style.rotate = (position - start) * 45 + "deg";
    prints.forEach((print, i) => {
      const { card } = print;
      const d = relative(i - position);
      const distance = Math.abs(d);
      const visible = distance < limit + .97;
      card.hidden = !visible;
      if (!visible) return;
      if (!card.firstChild) loadStill(print, distance < .5);
      const scale = 1 - .105 * distance;
      const side = Math.sign(d);
      const cross = side * width * .27 * pass * Math.max(0, 1 - Math.abs(distance - .5));
      const x = (d * spread + cross) * open + tiltX * width * .024 * distance;
      const y = height * (.009 * distance ** 2 + (1 - open) * .14 + tiltY * distance * .009);
      const angle = d * (limit === 2 ? 12 : 9) * open;
      const lift = Math.max(0, 1 - distance);
      card.style.transform = `translate(-50%,-50%) translate3d(${x}px,${y}px,0)
        rotate(${angle}deg) scale(${scale}) rotateY(${tiltX * lift * 7}deg) rotateX(${-tiltY * lift * 7}deg)`;
      card.style.setProperty("--lean", -side * 2 + "deg");
      card.style.zIndex = Math.round(500 - distance * 100);
      card.style.opacity = clamp((limit + .94 - distance) * 1.4, 0, 1);
    });
  }
  function run() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  function settle(value, goal, rate) {
    return reduced.matches || Math.abs(goal - value) < .001 ? goal : value + (goal - value) * rate;
  }
  function update(time) {
    frame = 0;
    const dt = clamp(time - lastTime, 1, 34);
    lastTime = time;
    entrance = reduced.matches ? 1 : Math.min(1, entrance + dt / 760);
    position = settle(position, target, 1 - Math.exp(-dt / (drag ? 32 : 103)));
    tiltX = settle(tiltX, pointerX, 1 - Math.exp(-dt / 100));
    tiltY = settle(tiltY, pointerY, 1 - Math.exp(-dt / 100));
    const index = wrap(Math.round(position));
    if (index !== selected) caption(index, true);
    render();
    if (position !== target || entrance < 1 || tiltX !== pointerX || tiltY !== pointerY) run();
    else if (!drag && saved !== selected) saveLocation();
  }
  function move(steps) {
    target = Math.round(target) + steps;
    run();
  }
  function focusCard(index) {
    target = Math.round(position + relative(index - position));
    run();
  }
  $("shuffle").onclick = () => {
    const surprise = wrap(selected + 2 + Math.floor(Math.random() * (count - 3)));
    // Deal a new hand from the middle, keeping the chosen photograph on top.
    target = position = surprise;
    entrance = reduced.matches ? 1 : 0;
    caption(surprise, true);
    if (!reduced.matches) {
      star.animate([{ transform: "rotate(-373deg)" }, { transform: "rotate(-13deg)" }],
        { duration: 740, easing: "cubic-bezier(.22,1,.36,1)" });
      letters.forEach((letter, index) => letter.animate(
        [{ transform: "none" }, { transform: "scaleY(.66)", offset: .24 },
          { transform: "scaleY(1.06)", offset: .62 }, { transform: "none" }],
        { duration: 480, delay: 40 * Math.abs(index - 3.5), easing: "ease-out" }
      ));
    }
    run();
  };
  measure();
  new ResizeObserver(measure).observe(deck);
  run();

  let ignoreClick = false;
  deck.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    ignoreClick = false;
    pointerX = pointerY = 0;
    drag = { id: event.pointerId, x: event.clientX, start: position, last: event.clientX, time: event.timeStamp, velocity: 0 };
    run();
  });
  deck.addEventListener("pointermove", event => {
    if (!event.isPrimary) return;
    if (!drag) {
      if (event.pointerType !== "mouse" || reduced.matches) return;
      $("viewHint").style.translate = (event.clientX + 14) + "px " + (event.clientY + 14) + "px";
      const rect = deck.getBoundingClientRect();
      pointerX = clamp((event.clientX - rect.width / 2) / width, -1, 1);
      pointerY = clamp((event.clientY - rect.top) / height * 2 - 1, -1, 1);
      run();
      return;
    }
    const delta = drag.x - event.clientX;
    if (!ignoreClick && Math.abs(delta) < 6) return;
    if (!ignoreClick) {
      deck.setPointerCapture(drag.id);
      deck.classList.add("dragging");
      ignoreClick = true;
    }
    drag.velocity = (drag.last - event.clientX) / Math.max(8, event.timeStamp - drag.time);
    drag.last = event.clientX;
    drag.time = event.timeStamp;
    target = drag.start + delta / spread;
    run();
  });
  function release(event) {
    if (!drag || drag.id !== event.pointerId) return;
    if (ignoreClick) {
      const flick = event.timeStamp - drag.time < 90 ? clamp(drag.velocity * 95 / spread, -1.4, 1.4) : 0;
      target = Math.round(target + flick);
    }
    drag = null;
    deck.classList.remove("dragging");
    run();
  }
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  deck.addEventListener("pointerleave", () => { pointerX = pointerY = 0; run(); });
  $("prev").onclick = () => move(-1);
  $("next").onclick = () => move(1);
  window.addEventListener("keydown", event => {
    if (document.querySelector("dialog[open]") || event.metaKey || event.altKey || event.ctrlKey) return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      move(event.key === "ArrowRight" ? 1 : -1);
    }
  });
  let accumulated = 0, lastWheel = -Infinity, lastStep = -Infinity;
  window.addEventListener("wheel", event => {
    if (event.ctrlKey || drag || document.querySelector("dialog[open]")) return;
    if (document.body.offsetHeight > innerHeight && !deck.contains(event.target)) return;
    event.preventDefault();
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (event.timeStamp - lastWheel > 160 || accumulated * delta < 0) accumulated = 0;
    lastWheel = event.timeStamp;
    if (event.timeStamp - lastStep < 260) return;
    accumulated += delta * (event.deltaMode ? 30 : 1);
    if (Math.abs(accumulated) >= 45) {
      move(Math.sign(accumulated));
      accumulated = 0;
      lastStep = event.timeStamp;
    }
  }, { passive: false });
})();
