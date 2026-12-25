const i18n = {
  vi: {
    pageTitle: "VAN.LAB Portfolio",
    viewGallery: "Feature",
    viewIndex: "Danh mục",
    navMeet: "Giới thiệu",
    navContact: "Liên hệ",
    thYear: "Năm",
    thIndustry: "Ngành hàng",
    thType: "Loại dự án",
    thPosition: "Vị trí",
    indexTitle: "Dự án",
    indexSearch: "Tìm dự án",
    indexFilters: "Bộ lọc",
    indexReset: "Xóa bộ lọc",
    indexEmpty: "Không tìm thấy dự án phù hợp.",
    indexCount: "dự án",
    servicesLabel: "Dịch vụ",
    previewViewDetail: "Xem chi tiết",
    themeToggleLabel: "Đổi giao diện",
  },
  en: {
    pageTitle: "VAN.LAB Portfolio",
    viewGallery: "Feature",
    viewIndex: "Index",
    navMeet: "About",
    navContact: "Contact",
    thYear: "Year",
    thIndustry: "Industry",
    thType: "Type",
    thPosition: "Position",
    indexTitle: "Project(s)",
    indexSearch: "Search projects",
    indexFilters: "Filter",
    indexReset: "Clear all",
    indexEmpty: "No projects match your search or filters.",
    indexCount: "projects",
    servicesLabel: "Service",
    previewViewDetail: "View detail",
    themeToggleLabel: "Switch theme",
  },
};

const HIDDEN_PROJECT_SLUGS = new Set(["ps-iris"]);
const projects = Array.isArray(window.VANLAB_PROJECTS)
  ? window.VANLAB_PROJECTS.filter((project) => !HIDDEN_PROJECT_SLUGS.has(project.slug))
  : [];
const FEATURED_PROJECT_SLUGS = [
  "kfc-2025",
  "vina-design-storexmoidien",
  "no-one-magazine",
  "downy-luxe",
  "vinamilk-green-farm",
  "invisible-space-studio",
  "lofficiel-beauty-award",
  "one-plus",
  "x3d-robot",
];
const initialQuery = new URLSearchParams(window.location.search);
const initialViewMode = document.querySelector(".view-panel").dataset.view;
const glassMode = typeof initGlass === "function";
const initialScrollParam = initialQuery.has("scroll") ? Number(initialQuery.get("scroll")) : NaN;
const initialScrollY = Number.isFinite(initialScrollParam) && initialScrollParam >= 0 ? initialScrollParam : null;
const initialSelectedParam = initialQuery.get("selected");

const sortedProjects = [...projects].sort((a, b) => b.year - a.year);
const featuredProjects = FEATURED_PROJECT_SLUGS.map((slug) =>
  sortedProjects.find((project) => project.slug === slug),
).filter(Boolean);
const defaultLanguage = "en";
const LANGUAGE_STORAGE_KEY = "vanlab-language";

function getStoredLanguage() {
  try {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return stored === "vi" || stored === "en" ? stored : "";
  } catch {
    return "";
  }
}

function getInitialLanguage() {
  const queryLang = initialQuery.get("lang");
  if (queryLang === "vi" || queryLang === "en") return queryLang;
  return getStoredLanguage() || defaultLanguage;
}

const state = {
  language: getInitialLanguage(),
  viewMode: initialViewMode,
  items: sortedProjects,
};
let gallerySlug = initialViewMode === "feature" && featuredProjects.some(project => project.slug === initialSelectedParam)
  ? initialSelectedParam : featuredProjects[0]?.slug;
let lenisInstance;
let refreshGlassLabels;
const els = {
  siteHeader: document.getElementById("siteHeader"),
  brandHomeLink: document.getElementById("brandHomeLink"),
  langToggleBtn: document.getElementById("langToggleBtn"),
  themeToggleBtn: document.getElementById("themeToggleBtn"),
  viewGalleryBtn: document.getElementById("viewGalleryBtn"),
  viewIndexBtn: document.getElementById("viewIndexBtn"),
  navMeet: document.getElementById("navMeet"),
  navContact: document.getElementById("navContact"),
};
const links = { feature: els.viewGalleryBtn, index: els.viewIndexBtn, about: els.navMeet };
const panels = {};
const pendingPanels = new Map();
let indexQuery = indexParams(initialQuery);

function updateThemeToggleUi() {
  if (!els.themeToggleBtn || !window.VANLAB_THEME) return;
  els.themeToggleBtn.textContent = "";
  els.themeToggleBtn.setAttribute("aria-label", t("themeToggleLabel"));
  els.themeToggleBtn.title = t("themeToggleLabel");
}

function getCurrentTheme() {
  return window.VANLAB_THEME?.get() || (document.documentElement.dataset.theme === "light" ? "light" : "dark");
}

function t(key) {
  return i18n[state.language][key];
}

function getLocalizedValue(value) {
  if (value && typeof value === "object") return value[state.language] || value.en || "";
  return value ?? "";
}

function getProjectPrimaryCover(project) {
  if (!project) return "";
  const webp = String(project.coverWebpPath || "").trim();
  return webp || project.coverPath;
}

function getProjectCoverSources(project) {
  if (!project) return { avif: "", webp: "", fallback: "" };
  return {
    avif: String(project.coverAvifPath || "").trim(),
    webp: String(project.coverWebpPath || "").trim(),
    fallback: project.coverPath || "",
  };
}

function escapeHtmlAttr(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

function getCompactRole(project) {
  const roles = getLocalizedValue(project.role).split(/,\s*/);
  if (roles.length <= 2) return roles.join(", ");
  return `${roles.slice(0, 2).join(", ")} +${roles.length - 2}`;
}

// Keep native horizontal gestures and map a vertical mouse wheel to the filmstrip.
function wireFeatureScroll() {
  const list = els.galleryList;
  if (!list || !featuredProjects.length) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  let previous = 0;
  let remaining = 0;
  let velocity = 0;
  let position = 0;
  let period = 0;
  let origin = 0;
  let halfViewport = 0;

  // Measure the whole sequence, including the gap between the last and first
  // covers. Fractional widths matter at non-integer browser zoom levels.
  function measure() {
    const first = list.querySelector("button");
    const repeat = list.querySelector("button:last-of-type").nextElementSibling;
    const width = repeat.getBoundingClientRect().left - first.getBoundingClientRect().left;
    if (!width) return;
    halfViewport = list.clientWidth / 2;
    if (width === period) return;
    stop();
    const progress = period ? (list.scrollLeft - origin) / period : 0;
    period = width;
    origin = first.getBoundingClientRect().left - list.firstElementChild.getBoundingClientRect().left;
    list.scrollLeft = wrap(origin + progress * width);
  }

  function wrap(x) {
    // Keep the cover at the viewport center in the real, focusable set.
    return period ? x - Math.floor((x + halfViewport - origin) / period) * period : x;
  }

  measure();
  new ResizeObserver(measure).observe(list);

  // Keep native swipe inertia intact. Only rebase a gesture in progress if
  // the user has nearly exhausted the spare copies on either side.
  function recenter() {
    if (frame || !period) return;
    const x = list.scrollLeft;
    const center = x + halfViewport - origin;
    // Leave a small tolerance so fractional pixel rounding at the seam
    // cannot trigger alternating scrollend events.
    if (center < -2 || center > period + 2) list.scrollLeft = wrap(x);
  }
  list.addEventListener("scroll", () => {
    if (!frame && Math.abs(list.scrollLeft - origin) > 1.5 * period) recenter();
  }, { passive: true });
  list.addEventListener("scrollend", recenter);

  function stop() {
    cancelAnimationFrame(frame);
    frame = remaining = velocity = 0;
  }

  function advance(time) {
    const dt = Math.min(40, Math.max(0, time - previous));
    previous = time;
    // Exact critically damped spring step. New wheel input extends the distance
    // without restarting the easing curve on each tick.
    const rate = 1 / 46;
    const decay = Math.exp(-rate * dt);
    const slope = rate * remaining - velocity;
    const next = (remaining + slope * dt) * decay;
    velocity = (velocity + rate * slope * dt) * decay;
    const done = Math.abs(next) < 0.25;
    // Accumulate in CSS pixels, independent of scrollLeft rounding at any zoom.
    position = wrap(position + remaining - (done ? 0 : next));
    remaining = next;
    list.scrollLeft = position;
    if (done) stop();
    else frame = requestAnimationFrame(advance);
  }

  window.addEventListener("wheel", event => {
    if (state.viewMode !== "feature" || event.defaultPrevented || event.ctrlKey || event.metaKey || document.querySelector("dialog[open]")) return;
    if (event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY) ||
        !event.cancelable) {
      stop();
      return;
    }
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? list.clientWidth : 1;
    // A typical 100px mouse-wheel notch moves one cover in the snapping gallery.
    const delta = event.deltaY * unit * (glassMode ? period / featuredProjects.length / 100 : 1);
    event.preventDefault();
    if (reduced.matches) {
      list.scrollLeft = wrap(list.scrollLeft + delta);
      return;
    }
    if (remaining * delta < 0) stop();
    if (!frame) position = list.scrollLeft;
    remaining += delta;
    if (!frame && remaining) {
      previous = performance.now();
      frame = requestAnimationFrame(advance);
    }
  }, { passive: false });

  window.addEventListener("pointerdown", stop, { passive: true });
  window.addEventListener("keydown", stop);
  window.addEventListener("resize", stop);
  window.addEventListener("pagehide", stop);
  document.addEventListener("visibilitychange", stop);
  reduced.addEventListener("change", stop);
  list.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    const items = Array.from(list.querySelectorAll("button"));
    const index = items.indexOf(event.target);
    if (index < 0) return;
    event.preventDefault();
    const step = event.key === "ArrowLeft" ? -1 : 1;
    const next = items[(index + step + items.length) % items.length];
    next.focus({ preventScroll: true });
    const rect = next.getBoundingClientRect();
    const center = rect.left + rect.width / 2 - list.getBoundingClientRect().left;
    list.scrollLeft = wrap(list.scrollLeft + center - list.clientWidth / 2);
  });
}

function renderGallery() {
  if (!els.galleryList) return;
  // Language changes only affect the captions. Keep the same scroll offset,
  // decoded images and keyboard focus when switching between EN and VI.
  if (els.galleryList.childElementCount) {
    for (const item of els.galleryList.children) {
      const project = featuredProjects.find(p => p.slug === item.dataset.slug);
      item.querySelector(".gallery-caption span").textContent = project.year + " · " + getCompactRole(project);
    }
    return;
  }
  const originals = document.createDocumentFragment();
  featuredProjects.forEach((project, itemIndex) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "gallery-item";
    item.dataset.slug = project.slug;
    item.classList.toggle("loop-end", itemIndex === featuredProjects.length - 1);
    const eagerCover = project.slug === gallerySlug;
    const coverSources = getProjectCoverSources(project);
    const coverPath = coverSources.fallback;
    const ratio = project.frameRatios?.[coverPath.split("/").pop()] || "1600 / 1000";
    const [width, height] = ratio.split("/").map(Number);
    item.classList.toggle("landscape", width > height);
    item.style.aspectRatio = ratio;
    const coverSourceAttr = eagerCover ? "srcset" : "data-srcset";
    const coverAttrs = eagerCover
      ? `src="${coverPath}" loading="eager" fetchpriority="high"`
      : `data-src="${coverPath}" loading="lazy"`;
    item.innerHTML = `
      <span class="gallery-media media-skeleton">
        <picture class="gallery-picture">
          ${window.vanlabMobileSource(project, coverPath, "(max-width: 520px) 100vw, 50vw", coverSourceAttr)}
          ${coverSources.avif ? `<source type="image/avif" ${coverSourceAttr}="${coverSources.avif}" />` : ""}
          ${coverSources.webp ? `<source type="image/webp" ${coverSourceAttr}="${coverSources.webp}" />` : ""}
          <img ${coverAttrs} width="${width}" height="${height}" alt="" decoding="async" />
        </picture>
        <span class="gallery-caption">
          <strong>${escapeHtmlAttr(project.name)}</strong>
          <span>${escapeHtmlAttr(project.year)} · ${escapeHtmlAttr(getCompactRole(project))}</span>
        </span>
      </span>
    `;
    originals.appendChild(item);
  });
  // Copies are visual only. Keep a single set of buttons in the tab order
  // and accessibility tree, while handling clicks on any visible copy.
  const copies = document.createDocumentFragment();
  for (const item of originals.children) {
    const copy = document.createElement("div");
    copy.className = item.className;
    copy.dataset.slug = item.dataset.slug;
    copy.style.aspectRatio = item.style.aspectRatio;
    copy.setAttribute("aria-hidden", "true");
    copy.append(item.firstElementChild.cloneNode(true));
    copies.appendChild(copy);
  }
  els.galleryList.append(copies.cloneNode(true), copies.cloneNode(true), originals, copies.cloneNode(true), copies);
  if (!glassMode) els.galleryList.addEventListener("click", event => {
    const item = event.target.closest(".gallery-item");
    if (!item) return;
    openCaseStudy(item.dataset.slug);
  });
  wireGalleryLazyLoad();
}

function wireGalleryLazyLoad() {
  const allImages = Array.from(els.galleryList.querySelectorAll(".gallery-media img"));
  if (!allImages.length) return;
  const markLoaded = (image) => {
    image.classList.add("is-loaded");
    image.closest(".gallery-media")?.classList.add("is-loaded");
  };
  const markError = (image) => {
    image.classList.add("is-loaded", "is-error");
    image.closest(".gallery-media")?.classList.add("is-loaded", "is-error");
  };
  allImages.forEach((image) => {
    if (image.complete && image.naturalWidth > 0) {
      markLoaded(image);
      return;
    }
    if (image.complete && image.getAttribute("src") && image.naturalWidth === 0) {
      markError(image);
      return;
    }
    image.addEventListener("load", () => markLoaded(image), { once: true });
    image.addEventListener("error", () => {
      if (!window.vanlabRetryImage(image)) markError(image);
    });
  });
  const lazyImages = allImages.filter((image) => image.dataset.src);
  if (!lazyImages.length) return;
  // When a cover approaches the viewport, prime the same image in each
  // repetition so switching between copies never exposes an empty placeholder.
  const pending = new Map();
  for (const image of lazyImages) {
    const path = image.dataset.src;
    if (!pending.has(path)) pending.set(path, []);
    pending.get(path).push(image);
  }
  const galleryLazyObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const source = entry.target.dataset.src;
        for (const image of pending.get(source) || []) {
          image.closest("picture").querySelectorAll("source[data-srcset]").forEach((sourceNode) => {
            sourceNode.srcset = sourceNode.dataset.srcset;
            sourceNode.removeAttribute("data-srcset");
          });
          image.loading = "eager";
          image.src = source;
          image.removeAttribute("data-src");
          observer.unobserve(image);
        }
        pending.delete(source);
      });
    },
    { root: els.galleryList, rootMargin: "0px 480px", threshold: 0.01 },
  );
  lazyImages.forEach((image) => galleryLazyObserver.observe(image));
}

const indexFields = [
  ["category", "thType"],
  ["service", "servicesLabel"],
  ["industry", "thIndustry"],
  ["role", "thPosition"],
];

function indexSearchText(value) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function indexValues(value) {
  return String(value?.en ?? value ?? "").split(/,\s*/).filter(Boolean);
}

function renderIndexList() {
  if (!els.projectList) return;
  const filters = document.getElementById("indexFilters");
  const toggle = document.getElementById("toggleFilters");
  document.getElementById("indexTitle").textContent = t("indexTitle");
  toggle.querySelector("span").textContent = t("indexFilters");
  function setFilterMenu(open) {
    toggle.setAttribute("aria-expanded", String(open));
    filters.hidden = !open;
  }
  toggle.onclick = () => {
    setFilterMenu(filters.hidden);
    const url = new URL(window.location.href);
    if (!filters.hidden) url.searchParams.set("filtersOpen", "1");
    else url.searchParams.delete("filtersOpen");
    indexQuery = indexParams(url.searchParams);
    links.index.href = viewUrl("index");
    history.replaceState(history.state, "", url);
  };

  const search = document.getElementById("projectSearch");
  const reset = document.getElementById("resetFilters");
  const active = document.getElementById("activeFilters");
  const empty = document.getElementById("indexEmpty");
  const query = indexQuery;
  setFilterMenu(query.get("filtersOpen") === "1");
  const selected = new Set(query.getAll("filter"));
  search.value = query.get("q") || "";
  search.placeholder = t("indexSearch");
  search.setAttribute("aria-label", t("indexSearch"));
  reset.textContent = t("indexReset");
  empty.textContent = t("indexEmpty");

  // Use the English values as stable keys and reuse translations across projects.
  const translations = {
    "Brand Communication": "Truyền thông thương hiệu",
    "Ads Management": "Quản lý quảng cáo",
    Designer: "Nhà thiết kế",
  };
  // Keep year filters in older shared links. Year is searchable in the new layout.
  const fields = [...indexFields];
  if ([...selected].some(value => value.startsWith("year:"))) fields.push(["year", "thYear"]);
  const groups = fields.map(([field, title]) => {
    const keys = new Set();
    for (const project of state.items) {
      const translated = indexValues(project[field]?.vi);
      indexValues(project[field]).forEach((key, i) => {
        keys.add(key);
        if (translated[i]) translations[key] = translated[i];
      });
    }
    const labels = new Map([...keys].map(key => [key, state.language === "vi" ? translations[key] || key : key]));
    return { field, title: t(title), labels };
  });
  filters.innerHTML = groups.map(({ field, title, labels }) => {
    const options = [...labels].map(([key, label]) => {
      const value = field + ":" + key;
      return `<label><input type="checkbox" value="${escapeHtmlAttr(value)}" ${selected.has(value) ? "checked" : ""} />
        <span>${escapeHtmlAttr(label)}</span></label>`;
    }).join("");
    return `<div data-field="${field}">
      <button type="button" aria-controls="options-${field}" aria-expanded="false">${escapeHtmlAttr(title)}</button>
      <div class="filter-options" id="options-${field}" role="group" aria-label="${escapeHtmlAttr(title)}" hidden>${options}</div>
    </div>`;
  }).join("");

  function showOptions(group) {
    for (const item of filters.children) {
      item.querySelector("button").setAttribute("aria-expanded", String(item === group));
      item.querySelector(".filter-options").hidden = item !== group;
    }
  }
  for (const group of filters.children) {
    const button = group.querySelector("button");
    button.onclick = () => showOptions(group);
    button.onpointerenter = event => {
      if (event.pointerType === "mouse" && !filters.querySelector("input:focus-visible")) showOptions(group);
    };
  }
  showOptions(filters.querySelector("input:checked")?.closest("[data-field]") || filters.firstElementChild);

  const records = state.items.map(project => {
    const keywords = [project.name, project.client, project.agency, getLocalizedValue(project.concept), project.year];
    const tags = [];
    for (const { field, labels } of groups) {
      const values = indexValues(project[field]);
      for (const key of values) {
        keywords.push(key, translations[key]);
        if (["industry", "category", "service"].includes(field)) {
          tags.push(labels.get(key));
        }
      }
    }
    const row = createIndexRow(project, [...new Set(tags)]);
    return { project, row, text: indexSearchText(keywords.join(" ")) };
  });

  function applyFilters(syncUrl = true) {
    hideIndexPreview();
    const terms = indexSearchText(search.value).split(" ").filter(Boolean);
    const selectedGroups = [...filters.children].map(group => ({
      field: group.dataset.field,
      checked: [...group.querySelectorAll("input:checked")],
    })).filter(group => group.checked.length);
    const checked = selectedGroups.flatMap(group => group.checked);
    active.replaceChildren();
    for (const input of checked) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = input.parentElement.textContent.trim() + " ×";
      button.onclick = () => {
        input.checked = false;
        applyFilters();
        search.focus();
      };
      active.append(button);
    }
    const matches = records.filter(({ project, text }) =>
      terms.every(term => text.includes(term)) && selectedGroups.every(({field, checked}) =>
        indexValues(project[field]).some(value => checked.some(input => input.value === field + ":" + value))
      )
    );
    els.projectList.replaceChildren(...matches.map(record => record.row));
    const count = matches.length;
    const unit = state.language === "en" && count === 1 ? "project" : t("indexCount");
    document.getElementById("resultCount").textContent = count + " " + unit;
    empty.hidden = count !== 0;
    reset.hidden = !checked.length && !search.value;
    if (syncUrl) {
      const url = new URL(window.location.href);
      url.searchParams.delete("filter");
      for (const input of checked) url.searchParams.append("filter", input.value);
      if (search.value.trim()) url.searchParams.set("q", search.value.trim());
      else url.searchParams.delete("q");
      indexQuery = indexParams(url.searchParams);
      links.index.href = viewUrl("index");
      history.replaceState(history.state, "", url);
    }
  }
  search.oninput = () => applyFilters();
  filters.onchange = () => applyFilters();
  reset.onclick = () => {
    search.value = "";
    filters.querySelectorAll("input:checked").forEach(input => { input.checked = false; });
    applyFilters();
    search.focus();
  };
  applyFilters(false);
}

function createIndexRow(project, tags) {
  const row = document.createElement("li");
  row.className = "index-row";
  row.dataset.slug = project.slug;
  row.innerHTML = `
    <button type="button" class="index-project">
      <time class="index-year">${escapeHtmlAttr(project.year)}</time>
      <span class="index-info">
        <span class="index-project-name">${escapeHtmlAttr(project.name)}</span>
        <span class="index-tags">${tags.map(label => `<span>${escapeHtmlAttr(label)}</span>`).join("")}</span>
      </span>
      <span class="index-preview">
        <span class="index-preview-link">${t("previewViewDetail")} ↗</span>
      </span>
    </button>`;

  const expand = () => showIndexPreview(row, project);

  // Only deliberate pointer movement should switch rows as the layout expands.
  row.onpointermove = event => {
    if (event.pointerType === "mouse" && state.viewMode === "index" && !panels.index.getAnimations().length) expand();
  };
  const button = row.querySelector("button");
  button.onfocus = () => {
    if (button.matches(":focus-visible")) expand();
  };
  button.onclick = event => {
    if (event.detail && !row.classList.contains("is-current") &&
        (event.pointerType === "touch" || matchMedia("(hover: none)").matches)) {
      expand();
      return;
    }
    openCaseStudy(project.slug);
  };
  return row;
}

function showIndexPreview(row, project) {
  if (row.classList.contains("is-current")) return;
  hideIndexPreview();
  const preview = row.querySelector(".index-preview");
  if (!preview.querySelector("img")) {
    const image = new Image();
    image.alt = "";
    image.decoding = "async";
    image.src = getProjectPrimaryCover(project);
    preview.prepend(image);
  }
  row.classList.add("is-current");
}

function hideIndexPreview() {
  els.projectList.querySelector(".is-current")?.classList.remove("is-current");
}

function wireIndexPreview() {
  const list = els.projectList;
  if (!list) return;
  list.addEventListener("pointerleave", event => {
    if (event.pointerType === "mouse") hideIndexPreview();
  });
  list.addEventListener("focusout", event => {
    if (!list.contains(event.relatedTarget)) hideIndexPreview();
  });
  document.addEventListener("pointerdown", event => {
    if (!list.contains(event.target)) hideIndexPreview();
  });
  document.addEventListener("keydown", event => {
    if (state.viewMode !== "index" || event.key !== "Escape" || document.querySelector("dialog[open]")) return;
    hideIndexPreview();
    const toggle = document.getElementById("toggleFilters");
    if (toggle.getAttribute("aria-expanded") === "true") {
      toggle.click();
      toggle.focus();
    }
  });
}

function openCaseStudy(slug) {
  const scroll = String(Math.round(panels[state.viewMode].scrollTop));
  const currentUrl = new URL(window.location.href);
  currentUrl.searchParams.set("lang", state.language);
  currentUrl.searchParams.set("theme", getCurrentTheme());
  currentUrl.searchParams.set("view", state.viewMode);
  currentUrl.searchParams.set("scroll", scroll);
  currentUrl.searchParams.set("selected", slug);
  window.history.replaceState(window.history.state, "", currentUrl.toString());

  const url = new URL("./project.html", window.location.href);
  url.searchParams.set("slug", slug);
  url.searchParams.set("lang", state.language);
  url.searchParams.set("theme", getCurrentTheme());
  url.searchParams.set("fromView", state.viewMode);
  if (state.viewMode === "index") {
    for (const filter of currentUrl.searchParams.getAll("filter")) url.searchParams.append("filter", filter);
    if (currentUrl.searchParams.has("q")) url.searchParams.set("q", currentUrl.searchParams.get("q"));
    if (currentUrl.searchParams.get("filtersOpen") === "1") url.searchParams.set("filtersOpen", "1");
  }
  url.searchParams.set("fromScroll", scroll);
  url.searchParams.set("selected", slug);
  window.location.href = url.toString();
}

function restoreListPosition() {
  if (state.viewMode !== "index") return;
  const target = initialSelectedParam && els.projectList.querySelector(`[data-slug="${CSS.escape(initialSelectedParam)}"]`);
  // Restore the full row before measuring scroll or capturing the return frame.
  if (target) {
    showIndexPreview(target, projects.find(project => project.slug === initialSelectedParam));
    lenisInstance?.resize();
  }
  if (initialScrollY !== null) {
    if (lenisInstance) lenisInstance.scrollTo(initialScrollY, { immediate: true });
    else panels.index.scrollTop = initialScrollY;
  }
  if (!target) return;
  // After a rotation, the saved offset can point to a different row.
  const rect = target.getBoundingClientRect();
  if (initialScrollY !== null && rect.bottom > els.siteHeader.offsetHeight && rect.top < innerHeight) return;
  target.scrollIntoView({ block: "center", behavior: "auto" });
}

function initLenisSmoothScroll() {
  lenisInstance = null;
  window.__vanlabLenis = null;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (typeof window.Lenis !== "function") return;
  const isTouchDevice = window.matchMedia("(hover: none), (pointer: coarse)").matches;
  if (isTouchDevice) return;

  // Lenis 1.1.14 routes both wheel input and programmatic jumps through scrollTo.
  class OnDemandLenis extends window.Lenis {
    frame = null;

    destroy() {
      cancelAnimationFrame(this.frame);
      super.destroy();
    }

    scrollTo(target, options) {
      // Reset the elapsed time while idle so the first wheel step cannot skip the easing.
      if (this.frame === null) this.raf(performance.now());
      super.scrollTo(target, options);
      if (this.frame === null && this.isScrolling === "smooth") {
        this.frame = requestAnimationFrame(this.tick);
      }
    }

    tick = (time) => {
      // Input can arrive after the browser timestamp for this frame.
      this.raf(Math.max(time, this.time));
      this.frame = this.isScrolling === "smooth" ? requestAnimationFrame(this.tick) : null;
    };
  }

  lenisInstance = new OnDemandLenis({
    wrapper: panels.index,
    content: panels.index.querySelector(".main-layout"),
    duration: 1.2,
    smoothWheel: true,
    smoothTouch: false,
    wheelMultiplier: 0.92,
    touchMultiplier: 1,
    easing: (value) => Math.min(1, 1.001 - 2 ** (-10 * value)),
  });
}

// Keep one live instance of each screen. Only filters belong to the Index URL.
const pageNames = { feature: "feature", index: "projects", about: "about" };
const paths = Object.fromEntries(Object.entries(links).map(([mode, link]) => [mode, link.href]));

function indexParams(query) {
  return new URLSearchParams([...query].filter(([key]) => ["filter", "q", "filtersOpen"].includes(key)));
}

function viewUrl(mode) {
  const url = new URL(paths[mode]);
  url.searchParams.set("lang", state.language);
  url.searchParams.set("theme", getCurrentTheme());
  if (mode !== "about") url.searchParams.set("view", mode);
  if (mode === "feature" && gallerySlug) url.searchParams.set("selected", gallerySlug);
  if (mode === "index") indexQuery.forEach((value, key) => url.searchParams.append(key, value));
  return url.href;
}

function syncLinks() {
  for (const mode of Object.keys(links)) links[mode].href = viewUrl(mode);
  els.brandHomeLink.href = links.feature.href;
}

function syncPreferences() {
  syncLinks();
  const url = new URL(location.href);
  url.searchParams.set("lang", state.language);
  url.searchParams.set("theme", getCurrentTheme());
  if (state.viewMode !== "about") url.searchParams.set("view", state.viewMode);
  url.searchParams.delete("scroll");
  if (state.viewMode === "feature" && gallerySlug) url.searchParams.set("selected", gallerySlug);
  history.replaceState(history.state, "", url);
}

function updateTitle() {
  document.title = state.viewMode === "about" ? aboutI18n[state.language].pageTitle : t("pageTitle");
}

function renderLanguage() {
  document.documentElement.lang = state.language;
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, state.language);
  } catch { /* The URL also stores the language when storage is blocked. */ }
  els.langToggleBtn.textContent = state.language.toUpperCase();
  els.viewGalleryBtn.textContent = t("viewGallery");
  els.viewIndexBtn.textContent = t("viewIndex");
  els.navMeet.textContent = t("navMeet");
  els.navContact.textContent = t("navContact");
  updateTitle();
  updateThemeToggleUi();
  if (panels.feature) {
    renderGallery();
    refreshGlassLabels?.();
    updateTagline();
  }
  if (panels.index) renderIndexList();
  if (panels.about) renderAbout(state.language);
  window.VANLAB_REFRESH_FOOTER_BAR();
}

function updateTagline() {
  panels.feature.querySelector(".site-footer__brandtext").textContent =
    state.language === "vi" ? "Nơi những khám phá thành hình." : "Where exploration takes form.";
}

function measureBrand() {
  const brand = els.brandHomeLink;
  brand.classList.add("measured");
  const compact = parseFloat(getComputedStyle(brand).fontSize);
  const full = parseFloat(getComputedStyle(brand.querySelector(".brand-logo")).fontSize);
  brand.style.setProperty("--compact-scale", compact / full);
}

function mountPanel(panel) {
  const mode = panel.dataset.view;
  panel.inert = mode !== state.viewMode;
  if (!panel.isConnected) document.body.append(panel);
  panels[mode] = panel;
  if (mode === "feature") {
    els.galleryList = panel.querySelector("#galleryList");
    renderGallery();
    updateTagline();
    wireFeatureScroll();
    if (glassMode && featuredProjects.length) {
      refreshGlassLabels = initGlass(els.galleryList, gallerySlug, openCaseStudy, slug => {
        if (gallerySlug === slug) return;
        gallerySlug = slug;
        if (state.viewMode === "feature") syncPreferences();
        else syncLinks();
      });
    }
    return;
  }
  if (mode === "index") {
    els.projectList = panel.querySelector("#projectList");
    renderIndexList();
    wireIndexPreview();
    initLenisSmoothScroll();
  } else {
    syncAboutHeroPhotoToTheme();
    renderAbout(state.language);
  }
  initSiteFooterYear();
  window.VANLAB_REFRESH_FOOTER_BAR();
  let previous = 0;
  panel.addEventListener("scroll", () => {
    const y = panel.scrollTop;
    if (!panel.inert) {
      els.siteHeader.classList.toggle("scrolled", y > 12);
      els.siteHeader.classList.toggle("is-hidden", y > 110 && y > previous);
    }
    previous = y;
  }, { passive: true });
}

// Each URL also works as a standalone entry. Import only its content, never
// its scripts or header. A click during preloading shares the pending request.
async function loadPanel(mode) {
  const response = await fetch(paths[mode]);
  if (!response.ok) throw new Error("Unable to load " + mode);
  const template = document.createElement("template");
  template.innerHTML = await response.text();
  const panel = template.content.querySelector('.view-panel[data-view="' + mode + '"]');
  if (!panel) throw new Error("Missing portfolio panel " + mode);
  mountPanel(panel);
  // Commit the initial offscreen transform even for a click during loading.
  panel.getBoundingClientRect();
}

function preparePanel(mode) {
  if (!pendingPanels.has(mode)) {
    pendingPanels.set(mode, loadPanel(mode).finally(() => pendingPanels.delete(mode)));
  }
  return pendingPanels.get(mode);
}

function showPanel(mode) {
  state.viewMode = mode;
  const y = panels[mode].scrollTop;
  for (const [key, panel] of Object.entries(panels)) panel.inert = key !== mode;
  document.body.dataset.page = pageNames[mode];
  els.siteHeader.classList.remove("is-hidden");
  els.siteHeader.classList.toggle("scrolled", y > 12);
  window.__vanlabLenis = mode === "index" ? lenisInstance : null;
  for (const [key, link] of Object.entries(links)) {
    link.classList.toggle("active", key === mode);
    if (key === mode) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
    if (link.role === "tab") link.setAttribute("aria-selected", String(key === mode));
  }
  updateTitle();
}

let navigationId = 0;
async function navigate(mode, fromHistory = false) {
  const id = ++navigationId;
  if (!panels[mode]) {
    try {
      await preparePanel(mode);
    } catch {
      if (id === navigationId) location.assign(fromHistory ? location.href : viewUrl(mode));
      return;
    }
  }
  if (id !== navigationId) return;
  if (fromHistory && mode === "index") {
    const params = indexParams(new URLSearchParams(location.search));
    if (params.toString() !== indexQuery.toString()) {
      indexQuery = params;
      renderIndexList();
    }
  }
  if (!fromHistory && mode !== state.viewMode) history.pushState(null, "", viewUrl(mode));
  showPanel(mode);
  if (fromHistory) syncPreferences();
}

for (const [mode, link] of [...Object.entries(links), ["feature", els.brandHomeLink]]) {
  link.addEventListener("click", event => {
    if (event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
        event.defaultPrevented || location.protocol === "file:") return;
    event.preventDefault();
    navigate(mode);
  });
}
window.addEventListener("popstate", () => {
  document.querySelector("#contactCard[open]")?.close();
  const mode = Object.keys(paths).find(key => new URL(paths[key]).pathname === location.pathname);
  navigate(mode || "feature", true);
});
els.langToggleBtn.addEventListener("click", () => {
  state.language = state.language === "vi" ? "en" : "vi";
  syncPreferences();
  renderLanguage();
});
els.themeToggleBtn.addEventListener("click", () => window.VANLAB_THEME.toggle());
window.addEventListener("vanlab-themechange", () => {
  syncPreferences();
  syncAboutHeroPhotoToTheme();
});

history.scrollRestoration = "manual";
syncPreferences();
renderLanguage();
mountPanel(document.querySelector(".view-panel"));
restoreListPosition();
showPanel(initialViewMode);
measureBrand();
window.addEventListener("resize", measureBrand);
requestAnimationFrame(() => document.body.classList.add("motion-ready"));
if (location.protocol !== "file:" && !navigator.connection?.saveData) {
  for (const mode of Object.keys(links)) {
    if (mode !== initialViewMode) preparePanel(mode).catch(() => {}); // Retry on click.
  }
}

