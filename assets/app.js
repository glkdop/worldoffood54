/* World of Food — логика сайта: темы, меню, фильтры, варианты, быстрая заявка, корзина, подбор меню */
(function () {
  "use strict";
  var S = window.SETTINGS || {};
  var M = window.MENU || { categories: [] };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var fmt = function (n) { return Math.round(n).toLocaleString("ru-RU"); };
  var plural = function (n, f) { n = Math.abs(n) % 100; var n1 = n % 10; if (n > 10 && n < 20) return f[2]; if (n1 > 1 && n1 < 5) return f[1]; if (n1 === 1) return f[0]; return f[2]; };
  var norm = function (s) { return String(s).toLowerCase().replace(/ё/g, "е").replace(/[«»"]/g, ""); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* хранилище недоступно */ } },
    sget: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    sset: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* нет */ } }
  };
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  var ICON = function (id, cls) { return '<svg class="ic' + (cls ? " " + cls : "") + '"><use href="#' + id + '"/></svg>'; };

  /* ================= Переключение темы (Светлая по умолчанию / Графит) ================= */
  function getTheme() {
    var attr = document.documentElement.getAttribute("data-theme");
    return attr === "dark" ? "dark" : "light";
  }
  function applyTheme(t, persist) {
    var theme = t === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", theme);
    if (persist) {
      try { localStorage.setItem("wof-theme", theme); } catch (e) { /* хранилище недоступно */ }
    }
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "light" ? "#FAF7F0" : "#161714");
    $$(".theme-logo").forEach(function (img) {
      var target = theme === "dark" ? (img.dataset.logoDark || "img/logo-light.svg") : (img.dataset.logoLight || "img/logo.svg");
      if (img.getAttribute("src") !== target) img.src = target;
    });
    $$("[data-theme-toggle]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
      btn.setAttribute("aria-label", theme === "dark" ? "Переключить оформление: сейчас графитовая тема" : "Переключить оформление: сейчас светлая тема");
    });
    $$("[data-theme-label]").forEach(function (el) {
      el.textContent = el.closest("#mnav")
        ? (theme === "dark" ? "Светлая тема" : "Графитовая тема")
        : (theme === "dark" ? "Светлая" : "Графит");
    });
  }
  function setupTheme() {
    applyTheme(getTheme(), false);
    document.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-theme-toggle]");
      if (!btn) return;
      applyTheme(getTheme() === "dark" ? "light" : "dark", true);
    });
  }

  /* ================= Индекс блюд ================= */
  var ITEMS = {}, CARDS = [], SETS = {}, BOXES = {};
  M.categories.forEach(function (cat) {
    cat.groups.forEach(function (g) {
      g.cards.forEach(function (card) {
        card.catRef = cat; card.groupRef = g;
        if (!card.placeholder) CARDS.push({ card: card, cat: cat, group: g });
        (card.variants || [card]).forEach(function (v) { v.card = card; v.cat = cat.id; v.groupTitle = g.title; ITEMS[v.id] = v; });
      });
    });
  });
  (S.sets || []).forEach(function (s) { SETS[s.id] = s; });
  (S.boxes || []).forEach(function (b) { BOXES[b.id] = b; });

  function imgSrc(img, big) { return img ? "img/menu/" + (big ? "lg/" : "") + img + ".webp" : null; }
  function unitLabel(it, q) { return it.unit === "бокс" ? plural(q, ["бокс", "бокса", "боксов"]) : it.unit; }
  function effectivePrice(it) {
    if (it && it.price) return it.price;
    if (it && BOXES[it.id] && BOXES[it.id].price) return { from: BOXES[it.id].price, to: null, per: "box", perCount: null };
    return null;
  }
  function priceParts(it) {
    var p = effectivePrice(it); if (!p) return null;
    var main = p.to ? fmt(p.from) + "–" + fmt(p.to) + " ₽" : "от " + fmt(p.from) + " ₽";
    var per = p.per === "pcs" ? "/шт" : p.per === "portion" ? "за " + p.perCount + " шт" : p.per === "box" ? "за бокс" : "";
    return { main: main, per: per };
  }
  function perPieceNote(it) {
    var p = effectivePrice(it);
    if (!p || it.unit !== "бокс" || !it.unitNote) return "";
    var m = String(it.unitNote).match(/(\d+)\s*шт/);
    if (!m) return "";
    var cnt = parseInt(m[1], 10);
    if (!cnt || cnt < 2) return "";
    return "≈ " + fmt(Math.round(p.from / cnt)) + " ₽/шт";
  }
  function priceText(it) { var p = priceParts(it); return p ? p.main + (p.per ? (p.per[0] === "/" ? p.per : " " + p.per) : "") : null; }
  function lineSum(it, q) { var p = effectivePrice(it); return p ? p.from * q : null; }
  function variantLabel(v) { return String(v.variant || "").replace(/^Food box\s*/i, ""); }
  function splitCompo(label) { var i = label.indexOf(" — "); return i > 0 ? [label.slice(0, i), label.slice(i + 3)] : [label, ""]; }
  function shortChipLabel(s) {
    return String(s || "")
      .replace(/\s+и\s+хрустящими\s+огурчиками$/i, "")
      .replace(/\s+и\s+соусом\s+«Цезарь»$/i, "")
      .trim();
  }
  function roundQty(it, x) { return Math.max(it.min, Math.ceil(x / it.step) * it.step); }

  /* ================= Теги фильтрации (проверено по составу) ================= */
  var VEG_IDS = {
    "funchoza": 1, "vitaminnyy": 1, "grecheskiy": 1,
    "kanape-grecheskiy": 1, "kanape-s-syrom-bri-i-klubnikoy": 1, "kanape-s-syrom-maasdam-i-pomidorami-cher": 1, "kanape-s-syrom-gauda-i-vinogradom": 1,
    "mini-brusketta-s-tvorozhnym-syrom-i-sham": 1, "mini-brusketta-s-yaichno-syrnym-mussom": 1, "mini-brusketta-s-kamamberom-i-grushey": 1,
    "mini-tartaletka-s-yaichnym-mussom": 1, "mini-tartaletka-s-hrustyaschim-baklazhan": 1, "mini-profitroli-s-gribnym-mussom": 1,
    "ruletiki-iz-baklazhanov-s-syrnym-mussom": 1,
    "zapechennye-kartofelnye-dolki": 1, "shampinony-farshirovannye": 1,
    "assorti-syrnoe": 1, "assorti-ovoschnoe": 1, "assorti-iz-sezonnyh-fruktov": 1,
    "medovoe-pirozhnoe": 1
  };
  function cardMatchesFilter(card, catId, tag) {
    if (tag === "all") return true;
    var vs = card.variants || [card];
    if (tag === "hit") return !!card.hit;
    if (tag === "veg") return vs.some(function (v) { return !!VEG_IDS[v.id]; });
    if (tag === "box") return vs.some(function (v) { return v.unit === "бокс"; });
    if (tag === "buffet") {
      return catId === "kanape" || catId === "tart" || catId === "assorti" ||
        (catId === "snacks" && !/крылышки|наггетсы/i.test(card.name));
    }
    if (tag === "hearty") {
      return catId === "hot" || catId === "snacks" ||
        (catId === "salads" && card.id !== "vitaminnyy" && card.id !== "grecheskiy") ||
        card.id === "assorti-myasnoe" || card.id === "assorti-k-vodochke";
    }
    return true;
  }

  /* ================= Ориентировочный вес на гостя (справочно) ================= */
  function estimateItemGrams(it) {
    if (!it) return { g: 0, exact: false };
    if (typeof it.weightG === "number" && it.weightG > 0) return { g: it.weightG, exact: true };
    if (it.unitNote) {
      var rm = String(it.unitNote).match(/(\d+)\s*[–-]\s*(\d+)\s*г/);
      if (rm) return { g: Math.round((+rm[1] + +rm[2]) / 2), exact: true };
      var sm = String(it.unitNote).match(/(\d+)\s*г/);
      if (sm) return { g: +sm[1], exact: true };
    }
    var n = norm(it.name || "");
    if (it.id && BOXES[it.id]) return { g: 2000, exact: false };
    if (it.cat === "assorti") return { g: 1000, exact: false };
    if (it.cat === "desserts") return { g: 80, exact: false };
    if (it.cat === "kanape") return { g: n.indexOf("брускетт") >= 0 ? 60 : 35, exact: false };
    if (it.cat === "tart") {
      if (it.unit === "бокс") {
        var bm = String(it.unitNote || "").match(/(\d+)\s*шт/);
        var cnt = bm ? +bm[1] : 49;
        return { g: cnt * (n.indexOf("профитрол") >= 0 ? 40 : 35), exact: false };
      }
      return { g: 38, exact: false };
    }
    if (it.cat === "snacks") {
      if (n.indexOf("рулетик") >= 0) return { g: 330, exact: false };
      if (n.indexOf("такос") >= 0 && it.unit === "бокс") return { g: 1100, exact: false };
      if (n.indexOf("круассан") >= 0) return { g: 85, exact: false };
      if (n.indexOf("сэндвич") >= 0) return { g: 70, exact: false };
      if (n.indexOf("бургер") >= 0) return { g: 95, exact: false };
      return { g: 65, exact: false };
    }
    if (it.cat === "hot") {
      if (n.indexOf("дольки") >= 0) return { g: 250, exact: false };
      if (n.indexOf("шампиньон") >= 0) return { g: 40, exact: false };
      return { g: 95, exact: false };
    }
    return { g: 0, exact: false };
  }
  function itemPiecesCount(it) {
    if (!it || it.cat === "salads" || it.cat === "assorti") return 0;
    if (it.unit === "шт") return 1;
    if (it.unit === "порц.") {
      var pm = String(it.unitNote || "").match(/(\d+)\s*шт/);
      return pm ? +pm[1] : 8;
    }
    if (it.unit === "бокс") {
      var bm = String(it.unitNote || "").match(/(\d+)\s*шт/);
      return bm ? +bm[1] : 0;
    }
    return 0;
  }
  function setWeightEstimate(sid) {
    var s = SETS[sid];
    if (s && typeof s.weight === "number" && s.weight > 0) return { g: s.weight, exact: true };
    if (sid === "salatov") return { g: 800, exact: false };
    if (sid === "goryachego") return { g: 1600, exact: false };
    if (sid === "zakusok") return { g: 1320, exact: false };
    return { g: 1200, exact: false };
  }

  /* ================= Корзина: состояние ================= */
  var cart = store.get("wof-cart", null) || { lines: {}, sets: {}, meta: {} };
  cart.lines = cart.lines || {}; cart.sets = cart.sets || {}; cart.meta = cart.meta || {};
  Object.keys(cart.lines).forEach(function (id) { if (!ITEMS[id]) delete cart.lines[id]; });
  Object.keys(cart.sets).forEach(function (id) { if (!SETS[id]) delete cart.sets[id]; });
  var listeners = [];
  function saveCart() { store.set("wof-cart", cart); listeners.forEach(function (fn) { fn(); }); }
  function qtyOf(id) { return cart.lines[id] || 0; }
  function setQty(id, q) { if (!ITEMS[id]) return; if (q <= 0) delete cart.lines[id]; else cart.lines[id] = q; saveCart(); }
  function inc(id, dir, fromEl) {
    var it = ITEMS[id], q = qtyOf(id);
    if (dir > 0) setQty(id, q ? q + it.step : it.min);
    else setQty(id, q - it.step < it.min ? 0 : q - it.step);
    if (dir > 0 && !q) { flyToCart(fromEl, it.img ? imgSrc(it.img) : null); showAdded(it); }
  }
  function totals() {
    var sum = 0, req = 0, count = 0;
    Object.keys(cart.lines).forEach(function (id) { var s = lineSum(ITEMS[id], cart.lines[id]); count++; if (s == null) req++; else sum += s; });
    Object.keys(cart.sets).forEach(function (sid) {
      count++;
      var sp = SETS[sid] && SETS[sid].price;
      if (sp) sum += sp; else req++;
    });
    return { sum: sum, req: req, count: count };
  }
  function bump() { $$(".cart-btn, .bb-cart, .order-pill").forEach(function (b) { b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); }); }

  /* ================= Полёт в корзину и «Добавлено» ================= */
  function cartTarget() {
    var cands = [$(".bottom-bar .bb-cart"), $("#orderPill:not([hidden])"), $(".site-header .cart-btn")];
    for (var i = 0; i < cands.length; i++) { var c = cands[i]; if (c && c.offsetParent !== null) { var r = c.getBoundingClientRect(); if (r.width && r.top >= 0 && r.top < innerHeight) return r; } }
    return null;
  }
  function flyToCart(fromEl, src) {
    bump();
    if (reduceMotion || !fromEl || !src || !fromEl.getBoundingClientRect || !document.body.animate) return;
    var from = fromEl.getBoundingClientRect(), to = cartTarget(); if (!to || !from.width) return;
    var f = document.createElement("img"); f.src = src; f.className = "flyer"; f.alt = "";
    var sx = from.left + from.width / 2 - 32, sy = from.top + from.height / 2 - 32, ex = to.left + to.width / 2 - 32, ey = to.top + to.height / 2 - 32;
    f.style.left = sx + "px"; f.style.top = sy + "px"; document.body.appendChild(f);
    var mx = (ex - sx) * 0.5, my = Math.min(ey - sy, 0) - 90;
    f.animate([
      { transform: "translate(0,0) scale(1)", opacity: 1 },
      { transform: "translate(" + mx + "px," + my + "px) scale(.7)", opacity: .9, offset: .45 },
      { transform: "translate(" + (ex - sx) + "px," + (ey - sy) + "px) scale(.24)", opacity: 0, offset: .82 },
      { transform: "translate(" + (ex - sx) + "px," + (ey - sy) + "px) scale(.15)", opacity: 0 }
    ], { duration: 480, easing: "cubic-bezier(.5,0,.3,1)" }).onfinish = function () { f.remove(); bump(); };
  }
  var addedTimer;
  function hideAdded() {
    var a = $("#added"); if (!a) return;
    a.hidden = true;
    document.body.classList.remove("has-added");
  }
  function showAdded(it, label) {
    var a = $("#added"); if (!a) return;
    var img = $("#addedImg");
    if (it && it.img) { img.src = imgSrc(it.img); img.hidden = false; } else if (it && it.imgSrc) { img.src = it.imgSrc; img.hidden = false; } else img.hidden = true;
    $("#addedName").textContent = label || it.name;
    var t = totals();
    $("#addedSum").textContent = "В заказе " + t.count + " " + plural(t.count, ["позиция", "позиции", "позиций"]) + (t.sum ? " · от " + fmt(t.sum) + " ₽" : "");
    document.body.classList.add("has-added");
    a.hidden = false; a.style.animation = "none"; void a.offsetWidth; a.style.animation = "";
    clearTimeout(addedTimer); addedTimer = setTimeout(hideAdded, 4200);
  }
  function setupAdded() {
    var a = $("#added"); if (!a) return;
    a.addEventListener("mouseenter", function () { clearTimeout(addedTimer); });
    a.addEventListener("mouseleave", function () { addedTimer = setTimeout(hideAdded, 1800); });
    $("#addedClose").addEventListener("click", hideAdded);
  }

  /* ================= Hero: переключатель сценариев ================= */
  var heroMode = "all";
  var HERO_MODES = {
    all: {
      lead: "Берём на себя весь стол — от фуршетных канапе, брускетт и салатов до горячих боксов. Блюда приезжают в крафт-боксах готовыми к подаче: вам остаётся только открыть коробки и встретить гостей.",
      main: "img/menu/lg/brusketta-s-krasnoy-ryboy.webp",
      mainSet: "img/menu/brusketta-s-krasnoy-ryboy.webp 600w, img/menu/lg/brusketta-s-krasnoy-ryboy.webp 1200w",
      mainAlt: "Мини-брускетты с красной рыбой World of Food",
      sub1: "img/menu/assorti-syrnoe.webp",
      sub1Alt: "Сырное ассорти с виноградом, орехами и мёдом",
      sub2: "img/menu/shashlychok-iz-krevetok-s-ananasom.webp",
      sub2Alt: "Горячие шашлычки из тигровых креветок World of Food"
    },
    corp: {
      lead: "Фуршет в офис, на переговоры или корпоратив — всё продумано без посуды и лишних хлопот. Привезём аккуратные канапе, брускетты и круассаны в крафт-боксах и поможем составить смету.",
      main: "img/menu/lg/mini-kruassan-s-rostbifom.webp",
      mainSet: "img/menu/mini-kruassan-s-rostbifom.webp 600w, img/menu/lg/mini-kruassan-s-rostbifom.webp 1200w",
      mainAlt: "Мини-круассаны с ростбифом для офиса и фуршета",
      sub1: "img/menu/kanape-s-syrom-bri-i-klubnikoy.webp",
      sub1Alt: "Канапе с сыром Бри и клубникой",
      sub2: "img/menu/mini-tartaletka-s-krasnoy-ikroy.webp",
      sub2Alt: "Мини-тарталетка с красной икрой для фуршета"
    },
    home: {
      lead: "Праздничный стол без часов у плиты — домашние и авторские салаты, закуски и горячие боксы уже готовы к подаче. Доставим по городу или подготовим самовывоз в Ленинском районе.",
      main: "img/menu/lg/olive-s-govyadinoy.webp",
      mainSet: "img/menu/olive-s-govyadinoy.webp 600w, img/menu/lg/olive-s-govyadinoy.webp 1200w",
      mainAlt: "Салат Оливье с говядиной для домашнего стола",
      sub1: "img/menu/mini-profitroli-s-ikroy.webp",
      sub1Alt: "Мини-профитроли с икрой",
      sub2: "img/menu/ruletiki-iz-baklazhanov-s-syrnym-mussom.webp",
      sub2Alt: "Рулетики из баклажанов с сырным муссом"
    }
  };
  function setupHeroSwitch() {
    var btns = $$("[data-hero-mode]"); if (!btns.length) return;
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        heroMode = b.dataset.heroMode || "all";
        btns.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        var m = HERO_MODES[heroMode] || HERO_MODES.all;
        var lead = $("#heroLead"), im1 = $("#heroImgMain"), im2 = $("#heroImgSub1"), im3 = $("#heroImgSub2");
        if (lead) lead.textContent = m.lead;
        if (im1) { im1.src = m.main; im1.srcset = m.mainSet; im1.alt = m.mainAlt; }
        if (im2) { im2.src = m.sub1; im2.alt = m.sub1Alt; }
        if (im3) { im3.src = m.sub2; im3.alt = m.sub2Alt; }
        var reqBtn = $("#heroReqBtn");
        if (reqBtn) reqBtn.dataset.openRequest = heroMode === "all" ? "" : heroMode;
      });
    });
  }

  /* ================= Карточка блюда ================= */
  var cardUpdaters = [];
  function badgesHTML(card) {
    return '<span class="badges">' + (card.hit ? '<span class="badge badge-hit">Хит</span>' : "") + "</span>";
  }
  function renderCard(card, preselect) {
    var el = document.createElement("article");
    el.className = "card";
    var isVar = !!card.variants;
    var cur = isVar ? (preselect || card.variants[0]) : card;
    var media = (card.placeholder || !cur.img)
      ? '<button class="card-media" type="button" aria-label="Подробнее: ' + esc(card.name) + '"><span class="placeholder">' + ICON("i-box") + "Фото скоро</span></button>"
      : '<button class="card-media" type="button" aria-label="Подробнее: ' + esc(card.name) + '"><img loading="lazy" decoding="async" width="600" height="600" alt="' + esc(cur.name) + '" src="' + imgSrc(cur.img) + '">' + badgesHTML(card) + '<span class="card-peek">Подробнее</span></button>';

    var chipsHTML = "";
    if (isVar) {
      var distinctImg = card.variants.some(function (v) { return v.img && v.img !== card.variants[0].img; });
      chipsHTML = '<div class="variant-chips" role="radiogroup" aria-label="Начинка: ' + esc(card.name) + '">' +
        card.variants.map(function (v) {
          var lbl = shortChipLabel(splitCompo(variantLabel(v))[0]);
          var cls = "vchip" + (distinctImg && v.img ? "" : " no-img");
          return '<button type="button" class="' + cls + '" role="radio" aria-checked="' + (v === cur ? "true" : "false") + '" data-vid="' + esc(v.id) + '">' +
            (distinctImg && v.img ? '<img src="' + imgSrc(v.img) + '" alt="" width="24" height="24" loading="lazy">' : "") +
            '<span>' + esc(lbl) + "</span></button>";
        }).join("") + "</div>";
    }

    el.innerHTML = media + '<div class="card-body"><h4 class="card-name"><button class="card-link" type="button">' + esc(card.name) + "</button></h4>" + chipsHTML +
      '<p class="card-compo" hidden></p><p class="card-meta"></p><div class="card-foot"><div class="card-price-wrap"><p class="card-price"></p><p class="card-per-pcs" hidden></p></div><div class="card-ctrl"></div></div></div>';
    var img = $(".card-media img", el), ctrl = $(".card-ctrl", el);

    function update() {
      var it = cur, q = qtyOf(it.id);
      var fullLbl = isVar ? variantLabel(it) : "", parts = splitCompo(fullLbl), shortLbl = shortChipLabel(parts[0]);
      var compo = isVar ? (parts[1] || (shortLbl !== parts[0] ? fullLbl : "")) : "";
      var cp = $(".card-compo", el); cp.textContent = compo; cp.hidden = !compo;
      var meta = $(".card-meta", el); meta.textContent = it.unitNote || ""; meta.hidden = !it.unitNote;
      var pp = priceParts(it), pr = $(".card-price", el), perPcs = $(".card-per-pcs", el);
      pr.innerHTML = pp ? esc(pp.main) + (pp.per ? "<small>" + esc(pp.per) + "</small>" : "") : "Цена уточняется";
      pr.classList.toggle("req", !pp);
      var pNote = perPieceNote(it);
      perPcs.textContent = pNote; perPcs.hidden = !pNote;
      if (img && it.img && img.getAttribute("src") !== imgSrc(it.img)) { img.src = imgSrc(it.img); img.alt = it.name; }
      $$(".vchip", el).forEach(function (b) { b.setAttribute("aria-checked", b.dataset.vid === it.id ? "true" : "false"); });
      var html = q ? '<div class="stepper"><button type="button" data-d="-1" aria-label="Меньше">' + ICON("i-minus") + '</button><span class="q" aria-live="polite">' + q + " " + unitLabel(it, q) + '</span><button type="button" data-d="1" aria-label="Больше">' + ICON("i-plus") + "</button></div>"
        : '<button class="plus-btn" type="button" aria-label="Добавить в заказ: ' + esc(it.name) + '">' + ICON("i-plus") + "</button>";
      if (ctrl.dataset.state !== (q ? "s" : "p")) { ctrl.innerHTML = html; ctrl.dataset.state = q ? "s" : "p"; }
      else if (q) $(".q", ctrl).textContent = q + " " + unitLabel(it, q);
    }

    ctrl.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.classList.contains("plus-btn")) inc(cur.id, 1, img || $(".card-media", el)); else inc(cur.id, +b.dataset.d);
    });
    if (isVar) {
      $(".variant-chips", el).addEventListener("click", function (e) {
        var b = e.target.closest("[data-vid]"); if (!b) return;
        var next = ITEMS[b.dataset.vid]; if (!next) return;
        cur = next; ctrl.dataset.state = ""; update();
      });
    }
    var open = function () { openQV(card, cur); };
    $(".card-media", el).addEventListener("click", open);
    $(".card-link", el).addEventListener("click", open);
    update(); cardUpdaters.push(update);
    return el;
  }

  /* ================= Набор на компанию — карточкой в меню ================= */
  function setsFor(catId) { return (S.sets || []).filter(function (s) { return s.menuCat === catId; }); }
  function renderSetCard(s) {
    var guests = S.setGuests || [], chosen = cart.sets[s.id] || guests[1] || guests[0], src = "img/sets/" + s.img + ".webp";
    var el = document.createElement("article");
    el.className = "card card-set";
    var priceHtml = s.price ? esc("от " + fmt(s.price) + " ₽") : "Цена уточняется";
    el.innerHTML = '<div class="card-media"><img loading="lazy" decoding="async" width="600" height="600" alt="' + esc(s.title) + '" src="' + src + '"><span class="badges"><span class="badge badge-set">Набор</span></span></div>' +
      '<div class="card-body"><h4 class="card-name">' + esc(s.title) + '</h4><select class="variant-select" aria-label="Сколько гостей: ' + esc(s.title) + '">' +
      guests.map(function (g) { return '<option value="' + esc(g) + '">' + esc(g) + " гостей</option>"; }).join("") + "</select>" +
      '<p class="card-compo">' + esc(s.text) + '</p><div class="card-foot"><div class="card-price-wrap"><p class="card-price' + (s.price ? "" : " req") + '">' + priceHtml + '</p></div><div class="card-ctrl"></div></div></div>';
    var sel = $("select", el), ctrl = $(".card-ctrl", el), img = $(".card-media img", el);
    function upd() {
      if (cart.sets[s.id]) chosen = cart.sets[s.id];
      sel.value = chosen;
      var on = !!cart.sets[s.id];
      ctrl.innerHTML = '<button class="plus-btn' + (on ? " is-on" : "") + '" type="button" aria-pressed="' + on + '" aria-label="' + (on ? "Убрать из заказа: " : "Добавить в заказ: ") + esc(s.title) + '">' + ICON(on ? "i-check" : "i-plus") + "</button>";
    }
    sel.addEventListener("change", function () { chosen = sel.value; if (cart.sets[s.id]) { cart.sets[s.id] = chosen; saveCart(); } });
    ctrl.addEventListener("click", function (e) {
      if (!e.target.closest("button")) return;
      if (cart.sets[s.id]) { delete cart.sets[s.id]; saveCart(); }
      else { cart.sets[s.id] = chosen; saveCart(); flyToCart(img, src); showAdded({ imgSrc: src, name: s.title }, s.title + " · " + chosen + " гостей"); }
    });
    listeners.push(upd); upd();
    return el;
  }

  /* ================= Меню: единая навигация, липкий док, фильтры, поиск ================= */
  var activeCat = null, activeFilter = "all";
  function catCount(cat) {
    var n = setsFor(cat.id).length;
    cat.groups.forEach(function (g) { n += g.cards.filter(function (c) { return !c.placeholder; }).length; });
    return n;
  }
  function catThumb(cat) {
    for (var i = 0; i < cat.groups.length; i++) {
      var cards = cat.groups[i].cards;
      for (var j = 0; j < cards.length; j++) {
        var c = cards[j];
        if (c.placeholder) continue;
        if (c.img) return imgSrc(c.img);
        if (c.variants && c.variants[0] && c.variants[0].img) return imgSrc(c.variants[0].img);
      }
    }
    return null;
  }
  function renderCatTiles() {
    var box = $("#catTiles"), pills = $("#catPills");
    if (box) box.innerHTML = "";
    if (pills) pills.innerHTML = "";
    M.categories.forEach(function (cat) {
      var n = catCount(cat), thumb = catThumb(cat);
      if (box) {
        var btn = document.createElement("button");
        btn.type = "button"; btn.className = "cat-tile"; btn.id = "tab-" + cat.id;
        btn.setAttribute("role", "tab"); btn.dataset.catTile = cat.id; btn.setAttribute("aria-selected", "false");
        btn.innerHTML = (thumb ? '<img src="' + thumb + '" alt="" width="80" height="80" loading="lazy">' : "") +
          '<span class="cat-tile-txt"><b>' + esc(cat.title) + "</b><span>" + n + " <em>" + plural(n, ["позиция", "позиции", "позиций"]) + "</em></span></span>";
        btn.addEventListener("click", function () { setFilter("all"); showCat(cat.id, true); });
        box.appendChild(btn);
      }
      if (pills) {
        var pb = document.createElement("button");
        pb.type = "button"; pb.className = "cat-pill";
        pb.setAttribute("role", "tab"); pb.dataset.catPill = cat.id; pb.setAttribute("aria-selected", "false");
        pb.innerHTML = "<b>" + esc(cat.title) + "</b><span>" + n + "</span>";
        pb.addEventListener("click", function () { setFilter("all"); showCat(cat.id, true); });
        pills.appendChild(pb);
      }
    });
    if (box && $("#sets")) {
      var a = document.createElement("a");
      a.className = "cat-tile cat-tile-sol"; a.href = "#sets";
      a.innerHTML = '<img src="img/sets/nabor-tartaletok.webp" alt="" width="80" height="80" loading="lazy">' +
        '<span class="cat-tile-txt"><b>Наборы под гостей</b><span>4 решения ↓</span></span>';
      box.appendChild(a);
    }
  }
  function renderMenu() {
    var body = $("#menuBody"); if (!body) return;
    renderCatTiles();
    M.categories.forEach(function (cat) {
      var n = catCount(cat);
      var sec = document.createElement("section");
      sec.className = "cat"; sec.id = "cat-" + cat.id; sec.setAttribute("role", "tabpanel"); sec.setAttribute("aria-labelledby", "tab-" + cat.id);
      sec.innerHTML = '<h3 class="cat-title">' + esc(cat.title) + "<small>" + n + " " + plural(n, ["блюдо", "блюда", "блюд"]) + "</small></h3>";
      var extra = setsFor(cat.id);
      cat.groups.forEach(function (g) {
        var cards = g.cards.filter(function (c) { return !c.placeholder; }); if (!cards.length) return;
        if (g.title) { var gt = document.createElement("p"); gt.className = "group-title"; gt.textContent = g.title; sec.appendChild(gt); }
        var grid = document.createElement("div"); grid.className = "grid";
        extra.forEach(function (s) { grid.appendChild(renderSetCard(s)); }); extra = [];
        cards.forEach(function (c) { grid.appendChild(renderCard(c)); });
        sec.appendChild(grid);
      });
      body.appendChild(sec);
    });
    showCat(M.categories[0] && M.categories[0].id, false);
  }
  function syncCatTilesUI() {
    var pills = $("#catPills");
    $$("[data-cat-tile]").forEach(function (b) {
      var on = activeFilter === "all" && b.dataset.catTile === activeCat;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    $$("[data-cat-pill]").forEach(function (b) {
      var on = activeFilter === "all" && b.dataset.catPill === activeCat;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
      if (on && pills && pills.scrollWidth > pills.clientWidth) {
        pills.scrollTo({ left: b.getBoundingClientRect().left - pills.getBoundingClientRect().left + pills.scrollLeft - 12, behavior: reduceMotion ? "auto" : "smooth" });
      }
    });
  }
  function showCat(id, scroll) {
    activeCat = id;
    $$(".cat").forEach(function (s) { s.classList.toggle("active", s.id === "cat-" + id); });
    $$("#mnavCats button").forEach(function (b) { b.classList.toggle("active", b.dataset.cat === id); });
    syncCatTilesUI();
    var input = $("#menuSearch"), clr = $("#menuSearchClear");
    if (input && input.value) { input.value = ""; if (clr) clr.hidden = true; $("#searchResults").hidden = true; }
    syncMenuView();
    if (scroll) {
      var slot = $("#menuDockSlot") || $("#menu");
      if (slot) {
        var top = slot.getBoundingClientRect().top;
        if (top < headerOffset() - 10 || top > innerHeight * 0.65) {
          window.scrollTo({ top: Math.max(0, scrollY + top - headerOffset() - 6), behavior: reduceMotion ? "auto" : "smooth" });
        }
      }
    }
  }
  function setupMenuDockSticky() {
    var slot = $("#menuDockSlot"), dock = $("#menuDock"), bridge = $("#menuBridge"), menu = $("#menu"), header = $(".site-header");
    if (!slot || !dock || !menu) return;
    var stuck = false, restH = dock.offsetHeight || 0;
    function measure() {
      if (stuck) {
        dock.classList.remove("is-stuck");
        restH = dock.offsetHeight || restH;
        slot.style.height = restH + "px";
        dock.classList.add("is-stuck");
      } else {
        slot.style.height = "";
        restH = dock.offsetHeight || restH;
      }
    }
    function upd() {
      var hh = header ? Math.round(header.getBoundingClientRect().bottom) : 60;
      var slotTop = slot.getBoundingClientRect().top;
      var endRef = bridge ? bridge.getBoundingClientRect().top : menu.getBoundingClientRect().bottom;
      var inZone = endRef > hh + 135;
      var next = stuck ? (slotTop <= hh + 12 && inZone) : (slotTop <= hh && inZone);
      if (next !== stuck) {
        if (next) {
          restH = dock.offsetHeight || restH;
          if (restH) slot.style.height = restH + "px";
          dock.style.top = hh + "px";
          dock.classList.add("is-stuck");
          stuck = true;
          syncCatTilesUI();
        } else {
          dock.classList.remove("is-stuck");
          dock.style.top = "";
          slot.style.height = "";
          stuck = false;
        }
      } else if (stuck) {
        dock.style.top = hh + "px";
      }
    }
    window.addEventListener("scroll", upd, { passive: true });
    window.addEventListener("resize", function () { measure(); upd(); }, { passive: true });
    if (header) header.addEventListener("transitionend", upd);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { measure(); upd(); });
    }
    upd();
  }
  function syncMenuView() {
    var searchVal = ($("#menuSearch") && $("#menuSearch").value.trim()) || "";
    if (norm(searchVal).length >= 2) {
      $("#searchResults").hidden = false; $("#filterResults").hidden = true; $("#menuBody").hidden = true;
      return;
    }
    $("#searchResults").hidden = true;
    if (activeFilter === "all") {
      $("#filterResults").hidden = true; $("#menuBody").hidden = false;
    } else {
      $("#filterResults").hidden = false; $("#menuBody").hidden = true;
    }
  }
  function setFilter(tag) {
    activeFilter = tag;
    $$(".fchip").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.filter === tag ? "true" : "false"); });
    syncCatTilesUI();
    var out = $("#filterResults");
    if (tag === "all") { out.innerHTML = ""; syncMenuView(); return; }
    var matched = CARDS.filter(function (e) { return cardMatchesFilter(e.card, e.cat.id, tag); });
    var boxesMatched = (S.boxes || []).filter(function (b) {
      if (!ITEMS[b.id]) return false;
      if (tag === "box") return true;
      if (tag === "veg") return b.id === "food-box-3-ovoschi-gril";
      if (tag === "hearty") return b.id !== "food-box-3-ovoschi-gril";
      return false;
    });
    var labels = { hit: "Хиты продаж", buffet: "Фуршетные закуски", hearty: "Сытные блюда", veg: "Блюда без мяса", box: "В боксах" };
    var total = matched.length + boxesMatched.length;
    out.innerHTML = '<p class="group-title">' + esc(labels[tag] || tag) + ": " + total + "</p>";
    if (!total) {
      out.innerHTML += '<p class="search-empty">По этому фильтру блюд пока нет.</p>';
    } else {
      var grid = document.createElement("div"); grid.className = "grid";
      boxesMatched.forEach(function (b) { grid.appendChild(renderBoxSearchCard(b)); });
      matched.forEach(function (e) {
        var pre = tag === "hit" && e.card.variants ? e.card.variants.filter(function (v) { return v.hit; })[0] : null;
        grid.appendChild(renderCard(e.card, pre));
      });
      out.appendChild(grid);
    }
    var input = $("#menuSearch"), clr = $("#menuSearchClear");
    if (input && input.value) { input.value = ""; if (clr) clr.hidden = true; }
    syncMenuView();
  }
  function setupFilters() {
    var box = $("#menuFilters"); if (!box) return;
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-filter]"); if (!b) return;
      setFilter(b.dataset.filter);
    });
    document.addEventListener("click", function (e) {
      var j = e.target.closest("[data-jump-cat]"); if (!j) return;
      e.preventDefault();
      setFilter("all");
      showCat(j.dataset.jumpCat, false);
      scrollToId("menu");
    });
  }

  function renderBoxSearchCard(b) {
    var photo = b.photos && b.photos[0] ? imgSrc(b.photos[0]) : null;
    var el = document.createElement("article");
    el.className = "card";
    var media = photo
      ? '<a class="card-media" href="#boxes" aria-label="Перейти к ' + esc(b.title) + '"><img loading="lazy" decoding="async" width="600" height="600" alt="' + esc(b.title) + '" src="' + photo + '"><span class="badges"><span class="badge badge-set">Food box</span></span><span class="card-peek">К боксам</span></a>'
      : '<a class="card-media" href="#boxes" aria-label="Перейти к ' + esc(b.title) + '"><span class="placeholder">' + ICON("i-box") + "Food box</span></a>";
    var pp = effectivePrice(ITEMS[b.id]);
    var priceHtml = pp ? "от " + fmt(pp.from) + " ₽ <small>за бокс</small>" : "Цена уточняется";
    el.innerHTML = media + '<div class="card-body"><h4 class="card-name"><a class="card-link" href="#boxes">' + esc(b.title + (b.tagline ? " — " + b.tagline : "")) + '</a></h4>' +
      '<p class="card-compo">' + esc((b.items || []).join(", ")) + '</p><div class="card-foot"><div class="card-price-wrap"><p class="card-price' + (pp ? "" : " req") + '">' + priceHtml + '</p></div><div class="card-ctrl"></div></div></div>';
    var ctrl = $(".card-ctrl", el), img = $(".card-media img", el);
    function upd() {
      var q = qtyOf(b.id);
      var html = q ? '<div class="stepper"><button type="button" data-d="-1" aria-label="Меньше">' + ICON("i-minus") + '</button><span class="q" aria-live="polite">' + q + " " + plural(q, ["бокс", "бокса", "боксов"]) + '</span><button type="button" data-d="1" aria-label="Больше">' + ICON("i-plus") + "</button></div>"
        : '<button class="plus-btn" type="button" aria-label="Добавить в заказ: ' + esc(b.title) + '">' + ICON("i-plus") + "</button>";
      if (ctrl.dataset.state !== (q ? "s" : "p")) { ctrl.innerHTML = html; ctrl.dataset.state = q ? "s" : "p"; }
      else if (q) $(".q", ctrl).textContent = q + " " + plural(q, ["бокс", "бокса", "боксов"]);
    }
    ctrl.addEventListener("click", function (e) {
      var btn = e.target.closest("button"); if (!btn) return;
      if (btn.classList.contains("plus-btn")) { setQty(b.id, 1); flyToCart(img || el, photo); showAdded({ imgSrc: photo, name: b.title }, b.title + (b.tagline ? " · " + b.tagline : "")); }
      else setQty(b.id, Math.max(0, qtyOf(b.id) + (+btn.dataset.d)));
    });
    upd(); cardUpdaters.push(upd);
    return el;
  }
  function setupSearch() {
    var input = $("#menuSearch"), out = $("#searchResults"), clr = $("#menuSearchClear"), timer, label = input && input.closest(".search");
    if (!input) return;
    function runSearch() {
      if (clr) clr.hidden = !input.value;
      var q = norm(input.value.trim());
      if (q.length < 2) { out.innerHTML = ""; syncMenuView(); return; }
      var words = q.split(/\s+/);
      var found = CARDS.filter(function (e) {
        var txt = e.card.name + " " + (e.card.variants ? e.card.variants.map(function (v) { return v.name; }).join(" ") : "") + " " + e.cat.title + " " + (e.group.title || "");
        return words.every(function (w) { return norm(txt).indexOf(w) >= 0; });
      });
      var foundSets = (S.sets || []).filter(function (s) {
        return words.every(function (w) { return norm(s.title + " " + s.text + " набор на компанию").indexOf(w) >= 0; });
      });
      var foundBoxes = (S.boxes || []).filter(function (b) {
        if (!ITEMS[b.id]) return false;
        var txt = b.title + " " + (b.tagline || "") + " " + (b.items || []).join(" ") + " food box бокс горячее";
        return words.every(function (w) { return norm(txt).indexOf(w) >= 0; });
      });
      var totalFound = found.length + foundSets.length + foundBoxes.length;
      out.innerHTML = '<p class="group-title">Найдено: ' + totalFound + "</p>";
      if (!totalFound) out.innerHTML += '<p class="search-empty">Ничего не нашли. Попробуйте другое слово или оставьте быструю заявку — Ирина подберёт блюда.</p>';
      var grid = document.createElement("div"); grid.className = "grid";
      foundBoxes.forEach(function (b) { grid.appendChild(renderBoxSearchCard(b)); });
      foundSets.forEach(function (s) { grid.appendChild(renderSetCard(s)); });
      found.forEach(function (e) { grid.appendChild(renderCard(e.card)); });
      out.appendChild(grid);
      syncMenuView();
    }
    label.addEventListener("click", function (e) { if (e.target.closest("#menuSearchClear")) return; label.classList.add("open"); input.focus(); });
    input.addEventListener("blur", function () { if (!input.value) label.classList.remove("open"); });
    input.addEventListener("input", function () {
      if (clr) clr.hidden = !input.value;
      clearTimeout(timer);
      timer = setTimeout(runSearch, 150);
    });
    if (clr) clr.addEventListener("click", function (e) { e.stopPropagation(); input.value = ""; clr.hidden = true; out.innerHTML = ""; syncMenuView(); label.classList.remove("open"); });
  }

  function bindCarouselScroll(grid, attr) {
    if (!grid) return;
    $$("[" + attr + "]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var dir = +(btn.getAttribute(attr)) || 1;
        grid.scrollBy({ left: dir * 280, behavior: reduceMotion ? "auto" : "smooth" });
      });
    });
  }

  /* ================= Готовые наборы ================= */
  function renderSets() {
    var grid = $("#setsGrid"); if (!grid) return;
    (S.sets || []).forEach(function (s, i) {
      var el = document.createElement("article");
      el.className = "set-card reveal"; el.style.setProperty("--rd", (i * 0.08) + "s");
      var chosen = cart.sets[s.id] || (S.setGuests || [])[1] || (S.setGuests || [])[0];
      var priceTextSet = s.price ? "от " + fmt(s.price) + " ₽" : "Цена уточняется";
      el.innerHTML = '<div class="set-media"><img class="set-img" loading="lazy" src="img/sets/' + s.img + '.webp" alt="' + esc(s.title) + '" width="600" height="600"></div>' +
        '<div class="set-body"><h4>' + esc(s.title) + "</h4><p>" + esc(s.text) + '</p>' +
        '<p class="field-label">Гостей</p><div class="set-guests" role="group" aria-label="Сколько гостей"></div>' +
        '<div class="set-foot"><div class="set-price-row"><span class="set-price' + (s.price ? " is-fixed" : "") + '">' + esc(priceTextSet) + '</span>' +
        (s.guestsHint ? '<small class="card-meta">' + esc(s.guestsHint) + "</small>" : "") + '</div>' +
        '<div class="set-btns"><button class="btn btn-sm" type="button" data-set-add></button><button class="btn btn-link" type="button" data-open-request data-req-item="' + esc(s.title) + '">Запрос</button></div></div></div>';
      var gBox = $(".set-guests", el), btn = $("[data-set-add]", el);
      (S.setGuests || []).forEach(function (g) {
        var b = document.createElement("button"); b.type = "button"; b.textContent = g; b.dataset.g = g;
        b.addEventListener("click", function () { chosen = g; if (cart.sets[s.id]) { cart.sets[s.id] = g; saveCart(); } upd(); });
        gBox.appendChild(b);
      });
      function upd() {
        if (cart.sets[s.id]) chosen = cart.sets[s.id];
        $$("button", gBox).forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.g === chosen ? "true" : "false"); });
        var inCart = !!cart.sets[s.id];
        btn.innerHTML = inCart ? ICON("i-check") + " В заказе" : ICON("i-plus") + " В корзину";
        btn.className = "btn btn-sm " + (inCart ? "btn-ghost-dark" : "btn-primary btn-shine");
      }
      btn.addEventListener("click", function () {
        if (cart.sets[s.id]) { delete cart.sets[s.id]; saveCart(); }
        else { cart.sets[s.id] = chosen; saveCart(); flyToCart($(".set-img", el), "img/sets/" + s.img + ".webp"); showAdded({ imgSrc: "img/sets/" + s.img + ".webp", name: s.title }, s.title + " · " + chosen + " гостей"); }
      });
      listeners.push(upd); upd();
      grid.appendChild(el);
    });
    bindCarouselScroll(grid, "data-sets-scroll");
  }

  /* ================= Food box (1 горизонтальная линия до меню) ================= */
  function renderBoxes() {
    var grid = $("#boxesGrid"), sec = $("#boxes"); if (!grid) return;
    var list = (S.boxes || []).filter(function (b) { return ITEMS[b.id]; });
    if (!list.length) { if (sec) sec.hidden = true; return; }
    list.forEach(function (b, i) {
      var it = ITEMS[b.id], photos = (b.photos || []).slice(0, 4);
      var cells = photos.map(function (p) { return '<span class="box-cell"><img loading="lazy" decoding="async" src="' + imgSrc(p) + '" alt="" width="600" height="600"></span>'; });
      var pp = effectivePrice(it);
      var el = document.createElement("article");
      el.className = "box-card reveal"; el.style.setProperty("--rd", (i * 0.08) + "s");
      el.innerHTML = '<div class="box-media"><div class="box-tray n' + cells.length + '">' + cells.join("") + '</div><span class="box-num">' + esc(b.title.replace(/^Food box\s*/, "")) + "</span></div>" +
        '<div class="box-body"><div class="box-title-row"><div><p class="box-kicker">' + esc(b.title) + "</p><h4>" + esc(b.tagline || "") + "</h4></div></div>" +
        '<ul class="box-list">' + (b.items || []).map(function (x) { return "<li>" + ICON("i-check") + "<span>" + esc(x) + "</span></li>"; }).join("") + "</ul>" +
        '<div class="box-foot-bar"><div class="box-price' + (pp ? "" : " is-req") + '"><b>' + (pp ? "от " + fmt(pp.from) + " ₽" : "Цена уточняется") + "</b><span>" + (b.guestsHint ? esc(b.guestsHint) : "под число гостей") + '</span></div>' +
        '<div class="box-actions"><div class="box-ctrl"></div><button class="btn btn-link" type="button" data-open-request data-req-item="' + esc(b.title + (b.tagline ? " (" + b.tagline + ")" : "")) + '">Запрос</button></div></div></div>';
      var ctrl = $(".box-ctrl", el), firstImg = $(".box-cell img", el), photoSrc = photos.length ? imgSrc(photos[0]) : null;
      function upd() {
        var q = qtyOf(b.id);
        ctrl.innerHTML = q
          ? '<div class="stepper" role="group" aria-label="Количество боксов"><button type="button" data-d="-1" aria-label="Меньше">' + ICON("i-minus") + '</button><span class="q">' + q + " " + plural(q, ["бокс", "бокса", "боксов"]) + '</span><button type="button" data-d="1" aria-label="Больше">' + ICON("i-plus") + "</button></div>"
          : '<button class="btn btn-primary btn-sm btn-shine" type="button" data-add>' + ICON("i-plus") + " В корзину</button>";
      }
      ctrl.addEventListener("click", function (e) {
        var t = e.target.closest("button"); if (!t) return;
        if (t.hasAttribute("data-add")) { setQty(b.id, 1); flyToCart(firstImg || el, photoSrc); showAdded({ imgSrc: photoSrc, name: b.title }, b.title + " · " + (b.tagline || "")); }
        else { var q = qtyOf(b.id) + (+t.dataset.d); setQty(b.id, Math.max(0, q)); }
      });
      cardUpdaters.push(upd); upd();
      grid.appendChild(el);
    });
    bindCarouselScroll(grid, "data-boxes-scroll");
  }

  /* ================= Быстрый просмотр ================= */
  var qv = { card: null, item: null, qty: 1 };
  function openDialog(d) {
    if (!d || typeof d.showModal !== "function") return false;
    closeNav(); hideAdded();
    if (!d.open) { d.showModal(); document.documentElement.style.overflow = "hidden"; ovOpen(d.id, function () { d.close(); }); }
    return true;
  }
  function openQV(card, item) {
    var d = $("#qv"); qv.card = card; qv.item = item || (card.variants ? card.variants[0] : card);
    qv.qty = qtyOf(qv.item.id) || qv.item.min;
    fillQV();
    if (!openDialog(d)) { if (!qtyOf(qv.item.id)) inc(qv.item.id, 1); }
  }
  function fillQV() {
    var card = qv.card, it = qv.item, isVar = !!card.variants;
    var img = $("#qvImg"), ph = $("#qvPh");
    if (it.img && !card.placeholder) { img.hidden = false; ph.hidden = true; img.src = imgSrc(it.img, true); img.alt = it.name; img.onerror = function () { img.onerror = null; img.src = imgSrc(it.img); }; }
    else { img.hidden = true; ph.hidden = false; }
    $("#qvBadges").innerHTML = $(".badges", (function () { var t = document.createElement("div"); t.innerHTML = badgesHTML(card); return t; })()).innerHTML;
    $("#qvGroup").textContent = [card.catRef.title, card.groupRef.title].filter(Boolean).join(" · ");
    $("#qvName").textContent = isVar ? card.name : it.name;
    var vb = $("#qvVariants"); vb.innerHTML = ""; vb.hidden = !isVar;
    if (isVar) card.variants.forEach(function (v) {
      var b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", v === it ? "true" : "false");
      b.className = v.img ? "" : "no-img";
      b.innerHTML = (v.img ? '<img src="' + imgSrc(v.img) + '" alt="">' : "") + esc(splitCompo(variantLabel(v))[0]);
      b.addEventListener("click", function () { qv.item = v; qv.qty = qtyOf(v.id) || v.min; fillQV(); });
      vb.appendChild(b);
    });
    $("#qvCompo").textContent = isVar ? splitCompo(variantLabel(it))[1] : "";
    $("#qvPortion").textContent = it.unitNote || "—";
    var pStr = priceText(it), pPer = perPieceNote(it);
    $("#qvPrice").textContent = pStr ? pStr + (pPer ? " (" + pPer + ")" : "") : "уточняется";
    updQVBuy();
    var more = CARDS.filter(function (e) { return e.cat === card.catRef && e.card !== card && !e.card.placeholder; })
      .sort(function (a, b) { return (b.card.hit ? 1 : 0) - (a.card.hit ? 1 : 0); }).slice(0, 4);
    if (more.length < 4) more = more.concat(CARDS.filter(function (e) { return e.card.hit && e.card !== card && more.indexOf(e) < 0; }).slice(0, 4 - more.length));
    var row = $("#qvMore"); row.innerHTML = "";
    more.forEach(function (e) {
      var c = e.card, v = c.variants ? c.variants[0] : c;
      var b = document.createElement("button"); b.type = "button";
      b.innerHTML = '<img src="' + imgSrc(v.img) + '" alt="" loading="lazy">' + esc(c.name);
      b.addEventListener("click", function () { qv.card = c; qv.item = v; qv.qty = qtyOf(v.id) || v.min; fillQV(); $(".qv-body").scrollTop = 0; });
      row.appendChild(b);
    });
    $("#qvMoreWrap").hidden = !more.length;
  }
  function updQVBuy() {
    var it = qv.item, inCart = qtyOf(it.id);
    $("#qvQty").textContent = qv.qty + " " + unitLabel(it, qv.qty);
    var s = lineSum(it, qv.qty);
    $("#qvAdd").textContent = (inCart ? (inCart === qv.qty ? "В заказе ✓" : "Обновить заказ") : "В заказ") + (s != null ? " · от " + fmt(s) + " ₽" : "");
  }
  function setupQV() {
    var d = $("#qv"); if (!d) return;
    $("#qvMinus").addEventListener("click", function () { qv.qty = Math.max(qv.item.min, qv.qty - qv.item.step); updQVBuy(); });
    $("#qvPlus").addEventListener("click", function () { qv.qty += qv.item.step; updQVBuy(); });
    $("#qvAdd").addEventListener("click", function () {
      var had = qtyOf(qv.item.id); setQty(qv.item.id, qv.qty);
      var img = $("#qvImg"); var r = img.hidden ? null : img;
      d.close();
      if (!had) { flyToCart(r, qv.item.img ? imgSrc(qv.item.img) : null); } else bump();
      showAdded(qv.item);
    });
  }

  /* ================= Подбор меню (квиз) ================= */
  var quiz = { step: 1, occ: null, guests: 10, fmt: null, offset: 0, result: [] };
  var OCC = [{ id: "ny", t: "Новый год дома", i: "i-gift" }, { id: "corp", t: "Офис и корпоратив", i: "i-brief" }, { id: "bday", t: "День рождения", i: "i-spark" }, { id: "other", t: "Другой праздник", i: "i-chef" }];
  var FMT = [{ id: "buffet", t: "Фуршет", s: "Канапе, брускетты, тарталетки — удобно есть стоя" }, { id: "table", t: "Застолье", s: "Салаты и горячее за общим столом" }, { id: "mix", t: "Всего понемногу", s: "Салаты, закуски и ассорти" }];
  function pool(filter) {
    var list = Object.keys(ITEMS).map(function (k) { return ITEMS[k]; }).filter(function (it) { return it.img && !it.card.placeholder && filter(it); });
    var ny = quiz.occ === "ny";
    return list.sort(function (a, b) { return ((ny && b.ny) - (ny && a.ny)) || (b.hit - a.hit); });
  }
  function mixGroups(list) {
    var by = {}, order = [];
    list.forEach(function (it) { var g = it.groupTitle || it.cat; if (!by[g]) { by[g] = []; order.push(g); } by[g].push(it); });
    var out = [], more = true;
    for (var r = 0; more; r++) { more = false; order.forEach(function (g) { if (by[g][r]) { out.push(by[g][r]); more = true; } }); }
    return out;
  }
  function take(list, n) { if (!list.length) return []; var out = [], k = quiz.offset % list.length; for (var i = 0; i < Math.min(n, list.length); i++) out.push(list[(k + i) % list.length]); return out; }
  function buildQuiz() {
    var g = quiz.guests, res = [];
    var salads = pool(function (it) { return it.cat === "salads" && it.price; });
    var pcs = mixGroups(pool(function (it) { return (it.cat === "kanape" || it.cat === "snacks") && it.unit === "шт" && it.min >= 4 && it.price; }));
    var boxes = mixGroups(pool(function (it) { return it.cat === "tart" && it.unit === "бокс" && it.price; }));
    var hot = pool(function (it) { return it.cat === "hot" && it.price; });
    if (!hot.length) hot = pool(function (it) { return it.groupTitle === "Горячие мини-закуски" && it.price; });
    var assorti = pool(function (it) { return it.cat === "assorti" && it.price; });
    function add(it, q) { res.push({ it: it, q: q }); }
    if (quiz.fmt === "buffet") {
      var kinds = clamp(Math.round(g / 4) + 3, 5, 9);
      if (g >= 15 && boxes.length) { take(boxes, 1).forEach(function (it) { add(it, 1); }); kinds--; }
      take(pcs, kinds).forEach(function (it) { add(it, roundQty(it, g * 1.5)); });
      if (g >= 8) take(assorti, 1).forEach(function (it) { add(it, 1); });
    } else if (quiz.fmt === "table") {
      take(salads, clamp(Math.ceil(g / 4), 2, 8)).forEach(function (it) { add(it, 1); });
      var hk = clamp(Math.ceil(g / 12) + 1, 1, 3);
      take(hot, hk).forEach(function (it) { add(it, roundQty(it, Math.ceil(g / hk))); });
      take(pcs, 1).forEach(function (it) { add(it, roundQty(it, g)); });
      if (g >= 6) take(assorti.slice().reverse(), 1).forEach(function (it) { add(it, 1); });
    } else {
      take(salads, clamp(Math.ceil(g / 6), 1, 5)).forEach(function (it) { add(it, 1); });
      take(pcs, clamp(Math.ceil(g / 5) + 1, 2, 6)).forEach(function (it) { add(it, roundQty(it, g)); });
      if (g >= 6) take(hot, 1).forEach(function (it) { add(it, roundQty(it, g)); });
      if (g >= 10) take(assorti, 1).forEach(function (it) { add(it, 1); });
    }
    quiz.result = res;
    var ul = $("#qResult"); ul.innerHTML = "";
    var sum = 0, req = 0;
    res.forEach(function (r, i) {
      var s = lineSum(r.it, r.q); if (s == null) req++; else sum += s;
      var li = document.createElement("li"); li.style.setProperty("--i", i);
      li.innerHTML = '<img src="' + imgSrc(r.it.img) + '" alt=""><div><p class="nm">' + esc(r.it.name) + '</p><p class="sub">' + r.q + " " + unitLabel(r.it, r.q) + (r.it.unitNote && r.it.unit === "шт" && r.it.cat === "salads" ? " · " + esc(r.it.unitNote) : "") + '</p></div><span class="sm">' + (s == null ? "уточняется" : "от " + fmt(s) + " ₽") + "</span>";
      ul.appendChild(li);
    });
    var occ = OCC.filter(function (o) { return o.id === quiz.occ; })[0];
    $("#qResTitle").textContent = (occ ? occ.t + ", " : "") + g + " " + plural(g, ["гость", "гостя", "гостей"]) + " — примерный набор";
    $("#qTotal").innerHTML = "<span>Предварительно" + (req ? "<small>+ " + req + " поз. по запросу</small>" : "") + "</span><b>" + (sum ? "от " + fmt(sum) + " ₽" : "—") + "</b>";
  }
  function quizStep(n) {
    quiz.step = n;
    $$(".quiz-step").forEach(function (s) { s.hidden = +s.dataset.step !== n; });
    $("#quizBar").style.width = (n * 25) + "%";
    if (n === 4) buildQuiz();
  }
  function openQuiz(opts) {
    opts = opts || {};
    if (opts.guests) quiz.guests = opts.guests;
    else if (cart.meta.guests) quiz.guests = +cart.meta.guests || quiz.guests;
    $("#qgOut").textContent = quiz.guests; $("#qgRange").value = quiz.guests;
    quiz.offset = 0;
    if (opts.occ) { quiz.occ = opts.occ; quizStep(2); } else quizStep(1);
    closeCart(true);
    if (!openDialog($("#quiz"))) location.hash = "#menu";
  }
  function setupQuiz() {
    var d = $("#quiz"); if (!d) return;
    var occBox = $("#qOcc"), fmtBox = $("#qFmt");
    OCC.forEach(function (o) {
      var b = document.createElement("button"); b.type = "button"; b.innerHTML = ICON(o.i) + esc(o.t);
      b.addEventListener("click", function () { quiz.occ = o.id; quizStep(2); }); occBox.appendChild(b);
    });
    FMT.forEach(function (f) {
      var b = document.createElement("button"); b.type = "button"; b.innerHTML = "<span><b>" + esc(f.t) + "</b><small>" + esc(f.s) + "</small></span>";
      b.addEventListener("click", function () { quiz.fmt = f.id; quizStep(4); }); fmtBox.appendChild(b);
    });
    var setG = function (v) { quiz.guests = clamp(v, 2, 100); $("#qgOut").textContent = quiz.guests; $("#qgRange").value = quiz.guests; };
    $("#qgMinus").addEventListener("click", function () { setG(quiz.guests - 1); });
    $("#qgPlus").addEventListener("click", function () { setG(quiz.guests + 1); });
    $("#qgRange").addEventListener("input", function (e) { setG(+e.target.value); });
    $$("[data-q-next]", d).forEach(function (b) { b.addEventListener("click", function () { quizStep(quiz.step + 1); }); });
    $$("[data-q-back]", d).forEach(function (b) { b.addEventListener("click", function () { quizStep(Math.max(1, quiz.step - 1)); }); });
    $("#qShuffle").addEventListener("click", function () { quiz.offset += 2; buildQuiz(); });
    $("#qAddAll").addEventListener("click", function () {
      quiz.result.forEach(function (r) { cart.lines[r.it.id] = (cart.lines[r.it.id] || 0) + r.q; });
      cart.meta.guests = String(quiz.guests);
      var occ = OCC.filter(function (o) { return o.id === quiz.occ; })[0];
      if (occ) cart.meta.occasion = occ.id === "corp" ? "Офис / корпоратив" : occ.id === "ny" ? "Домашний праздник / Новый год" : "День рождения / другое";
      saveCart(); d.close(); bump(); toast("Набор добавлен — проверьте количество в корзине");
      setTimeout(openCart, 200);
    });
    document.addEventListener("click", function (e) { var b = e.target.closest("[data-open-quiz]"); if (b) { e.preventDefault(); openQuiz(); } });
  }

  /* ================= Даты ================= */
  function iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function parseISO(s) { var p = String(s || "").split("-"); return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]) : null; }
  function human(s) { var d = parseISO(s); return d ? d.getDate() + " " + MONTHS[d.getMonth()] : ""; }
  function mmdd(d) { return String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function inHoliday(d) { var k = mmdd(d); return (S.holidayPeriods || []).some(function (p) { return p[0] <= p[1] ? (k >= p[0] && k <= p[1]) : (k >= p[0] || k <= p[1]); }); }
  function minDate() { var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + Math.ceil((S.leadTimeHours || 24) / 24)); return d; }
  function daysToDeadline() { var dl = parseISO(S.newYearDeadline); if (!dl) return -1; var t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((dl - t) / 864e5) + 1; }
  function dateWarningFor(dateStr) {
    var d = parseISO(dateStr), msg = "", today = new Date(); today.setHours(0, 0, 0, 0);
    if (d) {
      var days = Math.round((d - today) / 864e5);
      if (d < minDate()) msg = "Обычно заказ оформляют за " + (S.leadTimeHours || 24) + " часа. Ирина уточнит, получится ли раньше.";
      else if (inHoliday(d) && days < (S.holidayLeadDays || 3)) msg = "В праздники заказ оформляют за " + S.holidayLeadDays + " дня — Ирина уточнит, успеем ли.";
      var dl = parseISO(S.newYearDeadline);
      if (dl && S.season === "newyear" && today > dl && (mmdd(d) >= "12-28" || mmdd(d) <= "01-08")) msg = "Новогодние заказы принимали до " + human(S.newYearDeadline) + ". Напишите Ирине — уточним возможность.";
    }
    return msg;
  }

  /* ================= Умная допродажа в корзине ================= */
  function pickUpsellItems() {
    var hasAssorti = false, hasDessert = false, hasSet = Object.keys(cart.sets).length > 0;
    Object.keys(cart.lines).forEach(function (id) {
      var it = ITEMS[id]; if (!it) return;
      if (it.cat === "assorti") hasAssorti = true;
      if (it.cat === "desserts") hasDessert = true;
    });
    var picks = [];
    function pushItem(id, note) {
      var it = ITEMS[id];
      if (!it || qtyOf(id)) return;
      picks.push({ type: "item", it: it, note: note || priceText(it) || "уточняется" });
    }
    if (!hasAssorti) pushItem("assorti-syrnoe", "от 2 700 ₽ · бокс");
    if (!hasDessert) pushItem("medovoe-pirozhnoe", "от 180 ₽/шт");
    if (!hasSet && !cart.sets.zakusok) {
      var sz = SETS.zakusok;
      if (sz) picks.push({ type: "set", set: sz, note: sz.price ? "от " + fmt(sz.price) + " ₽" : "на компанию" });
    }
    if (picks.length < 3) pushItem("ruletiki-iz-baklazhanov-s-syrnym-mussom", "Хит · 865 ₽/8 шт");
    if (picks.length < 3) pushItem("kanape-s-seledochkoy-na-borodinskom", "Хит · от 85 ₽/шт");
    if (picks.length < 3) pushItem("assorti-myasnoe", "от 2 800 ₽ · бокс");
    return picks.slice(0, 3);
  }
  function renderUpsell() {
    var box = $("#cartUpsell"); if (!box) return;
    if (!totals().count) { box.hidden = true; box.innerHTML = ""; return; }
    var picks = pickUpsellItems();
    if (!picks.length) { box.hidden = true; box.innerHTML = ""; return; }
    box.hidden = false;
    box.innerHTML = '<p class="upsell-title">Часто добавляют к заказу</p><div class="upsell-row">' +
      picks.map(function (p, idx) {
        if (p.type === "set") {
          return '<div class="upsell-item"><img src="img/sets/' + p.set.img + '.webp" alt=""><b>' + esc(p.set.title) + '</b><span>' + esc(p.note) + '</span><button type="button" data-up="' + idx + '">+ Добавить</button></div>';
        }
        return '<div class="upsell-item"><img src="' + imgSrc(p.it.img) + '" alt=""><b>' + esc(p.it.name) + '</b><span>' + esc(p.note) + '</span><button type="button" data-up="' + idx + '">+ Добавить</button></div>';
      }).join("") + "</div>";
    $$("[data-up]", box).forEach(function (b) {
      b.addEventListener("click", function () {
        var p = picks[+b.dataset.up]; if (!p) return;
        if (p.type === "set") {
          var g = +cart.meta.guests || 10;
          var br = g <= 10 ? "5–10" : g <= 20 ? "10–20" : g <= 40 ? "20–40" : "больше 40";
          cart.sets[p.set.id] = br; saveCart(); bump();
        } else {
          inc(p.it.id, 1, b);
        }
      });
    });
  }

  /* ================= Корзина: отрисовка и вес на гостя ================= */
  function renderCart() {
    var t = totals();
    $$("[data-cart-count]").forEach(function (e) { e.textContent = t.count; });
    $$("[data-cart-sum]").forEach(function (e) { e.textContent = t.count && t.sum ? "от " + fmt(t.sum) + " ₽" : ""; });
    $$("[data-cart-short]").forEach(function (e) { e.textContent = t.count ? (t.sum ? fmt(t.sum) + " ₽" : t.count + " поз.") : "Корзина"; });
    $$(".bb-cart").forEach(function (b) { b.classList.toggle("has-items", !!t.count); });
    cardUpdaters.forEach(function (fn) { fn(); });
    var pill = $("#orderPill");
    if (pill) {
      pill.hidden = !t.count || $("#cart").classList.contains("open") || !pastHero;
      $("#opText").textContent = t.count + " " + plural(t.count, ["позиция", "позиции", "позиций"]) + (t.sum ? " · от " + fmt(t.sum) + " ₽" : "");
      document.body.classList.toggle("has-pill", !pill.hidden);
    }
    var lines = $("#cartLines"); if (!lines) return;
    var empty = !t.count;
    $("#cartEmpty").hidden = !empty; $("#orderForm").hidden = empty; $("#cartSummary").hidden = empty;
    lines.innerHTML = "";
    var totalGrams = 0, totalPieces = 0, anyApprox = false;

    Object.keys(cart.lines).forEach(function (id) {
      var it = ITEMS[id], q = cart.lines[id], s = lineSum(it, q);
      var eg = estimateItemGrams(it);
      totalGrams += eg.g * q;
      if (!eg.exact && eg.g > 0) anyApprox = true;
      totalPieces += itemPiecesCount(it) * q;

      var li = document.createElement("li"); li.className = "cart-line";
      var thumb = (it.img ? imgSrc(it.img) : (BOXES[id] && BOXES[id].photos && BOXES[id].photos[0] ? imgSrc(BOXES[id].photos[0]) : null));
      li.innerHTML = (thumb ? '<img src="' + thumb + '" alt="">' : '<span class="ph" aria-hidden="true"></span>') +
        '<div><p class="nm">' + esc(it.name) + '</p><p class="sub">' + esc(priceText(it) || "цена уточняется") + "</p></div>" +
        '<div class="ctrl"><div class="mini-stepper"><button type="button" data-d="-1" aria-label="Меньше">' + ICON("i-minus") + "</button><span>" + q + " " + unitLabel(it, q) + '</span><button type="button" data-d="1" aria-label="Больше">' + ICON("i-plus") + "</button></div>" +
        '<span class="line-sum">' + (s == null ? "уточняется" : "от " + fmt(s) + " ₽") + "</span></div>";
      li.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) inc(id, +b.dataset.d); });
      lines.appendChild(li);
    });
    Object.keys(cart.sets).forEach(function (sid) {
      var s = SETS[sid], li = document.createElement("li"); li.className = "cart-line";
      var sg = setWeightEstimate(sid);
      totalGrams += sg.g;
      if (!sg.exact) anyApprox = true;
      li.innerHTML = '<img src="img/sets/' + s.img + '.webp" alt=""><div><p class="nm">' + esc(s.title) + '</p><p class="sub">' + esc(cart.sets[sid]) + ' гостей' + (s.price ? ' · от ' + fmt(s.price) + ' ₽' : ' · состав подберёт Ирина') + '</p></div><div class="ctrl"><button class="btn-link" type="button">Убрать</button><span class="line-sum">' + (s.price ? "от " + fmt(s.price) + " ₽" : "уточняется") + "</span></div>";
      $("button", li).addEventListener("click", function () { delete cart.sets[sid]; saveCart(); });
      lines.appendChild(li);
    });

    renderUpsell();

    var html = '<div class="sum-row"><span>Предварительно</span><span class="sum-total">' + (t.sum ? "от " + fmt(t.sum) + " ₽" : "—") + "</span></div>";
    var gNum = parseInt(cart.meta.guests, 10);
    if (gNum > 0 && totalGrams > 0) {
      var perG = Math.round(totalGrams / gNum);
      var pcsG = totalPieces > 0 ? Math.round((totalPieces / gNum) * 10) / 10 : 0;
      var statusHint = perG < 300 ? "Маловато для застолья (норма 350–550 г/чел)" : perG <= 700 ? "Оптимально по нормам кейтеринга (350–550 г/чел)" : "Сытный объём с хорошим запасом";
      html += '<div class="guest-weight-box"><b>На 1 гостя (' + gNum + ' ' + plural(gNum, ["чел.", "чел.", "чел."]) + '): ~' + fmt(perG) + ' г' + (pcsG ? " · ≈ " + pcsG + " шт" : "") + "</b>" +
        "<span>" + esc(statusHint) + ". " + (anyApprox ? "Салаты посчитаны по 600–850 г, закуски — ориентировочно; точный выход уточнит Ирина." : "Расчёт по данным меню.") + "</span></div>";
    }
    if (t.req) html += '<p class="sum-note">+ ' + t.req + " " + plural(t.req, ["позиция", "позиции", "позиций"]) + " с уточнением цены</p>";
    if (S.minOrder && t.sum < S.minOrder) {
      html += t.req
        ? '<p class="warn">Сумма по фиксированным позициям меньше ' + fmt(S.minOrder) + " ₽ — итоговую стоимость с учётом позиций по запросу уточнит Ирина.</p>"
        : '<p class="warn">Минимальный заказ — ' + fmt(S.minOrder) + " ₽. Добавьте ещё на " + fmt(S.minOrder - t.sum) + " ₽.</p>";
    }
    if (S.freeDeliveryFrom) {
      var pct = clamp(t.sum / S.freeDeliveryFrom * 100, 0, 100);
      html += t.sum >= S.freeDeliveryFrom ? '<p class="ok">' + ICON("i-truck") + " Доставка бесплатная</p>" :
        '<p class="sum-note">До бесплатной доставки — ' + fmt(S.freeDeliveryFrom - t.sum) + ' ₽</p><div class="meter"><span style="width:' + pct + '%"></span></div>';
    }
    $("#cartSummary").innerHTML = html;
    var sf = $("#cartStickyFoot");
    if (sf) {
      sf.hidden = empty;
      if (!empty) {
        $("#cartStickySum").textContent = t.sum ? "от " + fmt(t.sum) + " ₽" : "по запросу";
        var note = t.count + " " + plural(t.count, ["позиция", "позиции", "позиций"]);
        if (S.minOrder && t.sum < S.minOrder) note += t.req ? " · мин. " + fmt(S.minOrder) + " ₽" : " · ещё +" + fmt(S.minOrder - t.sum) + " ₽";
        else if (S.freeDeliveryFrom && t.sum < S.freeDeliveryFrom) note += " · беспл. доставка от " + fmt(S.freeDeliveryFrom) + " ₽";
        $("#cartStickyNote").textContent = note;
      }
    }
  }
  listeners.push(renderCart);

  function renderZonesInto(box, radioName, currentVal) {
    if (!box) return;
    box.innerHTML = "";
    (S.zones || []).forEach(function (z) {
      var l = document.createElement("label"); l.className = "zone";
      l.innerHTML = '<input type="radio" name="' + esc(radioName) + '" value="' + esc(z.id) + '"' + ((currentVal || "nsk") === z.id ? " checked" : "") + "><b>" + esc(z.title) + "</b><small>" + esc(z.note) + "</small>";
      box.appendChild(l);
    });
  }
  function checkDate() {
    var msg = dateWarningFor($("#fDate").value);
    var w = $("#dateWarn"); w.textContent = msg; w.hidden = !msg;
  }

  /* ================= Заказ: текст, номер, ссылка и Яндекс Форма ================= */
  function orderData() {
    var zone = (S.zones || []).filter(function (z) { return z.id === cart.meta.zone; })[0];
    return { id: cart.meta.orderId, date: cart.meta.date, time: cart.meta.time, guests: cart.meta.guests, occasion: cart.meta.occasion, zone: zone ? zone.title : "", total: totals() };
  }
  function siteBase() { return /^https?:$/.test(location.protocol) ? location.href.split(/[?#]/)[0].replace(/[^\/]*$/, "") : (S.siteUrl || "").replace(/\/$/, "") + "/"; }
  function orderLink() {
    var parts = Object.keys(cart.lines).map(function (id) { return id + "*" + cart.lines[id]; });
    Object.keys(cart.sets).forEach(function (sid) { parts.push("set-" + sid + "*" + (S.setGuests || []).indexOf(cart.sets[sid])); });
    var q = "o=" + encodeURIComponent(parts.join(",")) + "&d=" + encodeURIComponent(cart.meta.date || "") + "&t=" + encodeURIComponent(cart.meta.time || "") +
      "&g=" + encodeURIComponent(cart.meta.guests || "") + "&z=" + encodeURIComponent(cart.meta.zone || "") + "&n=" + encodeURIComponent(cart.meta.orderId || "");
    return siteBase() + "zakaz.html#" + q;
  }
  function orderLines() {
    var out = Object.keys(cart.lines).map(function (id) {
      var it = ITEMS[id], q = cart.lines[id], s = lineSum(it, q);
      return "• " + it.name + " — " + q + " " + unitLabel(it, q) + " — " + (s == null ? "цена уточняется" : "от " + fmt(s) + " ₽");
    });
    Object.keys(cart.sets).forEach(function (sid) {
      var st = SETS[sid];
      out.push("• " + st.title + " — " + cart.sets[sid] + " гостей — " + (st.price ? "от " + fmt(st.price) + " ₽" : "уточняется"));
    });
    return out;
  }
  function orderText(limit) {
    var o = orderData(), lines = orderLines(), head = "Заказ № " + o.id, tail = [];
    tail.push("Предварительно: " + (o.total.sum ? "от " + fmt(o.total.sum) + " ₽" : "—") + (o.total.req ? " + " + o.total.req + " поз. по запросу" : ""));
    var when = [o.date ? human(o.date) : "", o.time ? "к " + o.time : ""].filter(Boolean).join(", ");
    tail.push([when && "Когда: " + when, o.guests && "Гостей: " + o.guests, o.zone && "Доставка: " + o.zone, o.occasion && "Формат: " + o.occasion].filter(Boolean).join(" · "));
    if (limit) {
      var body = [], len = head.length + tail.join("\n").length + 60, i;
      for (i = 0; i < lines.length; i++) { if (len + lines[i].length > limit) break; body.push(lines[i]); len += lines[i].length + 1; }
      if (i < lines.length) body.push("…и ещё " + (lines.length - i) + " поз. — полный заказ по ссылке");
      lines = body;
    }
    var txt = [head].concat(lines, tail).join("\n");
    if (!limit) txt += "\nПолный заказ: " + orderLink();
    return txt;
  }
  function newOrderId(dateStr) { var d = parseISO(dateStr) || new Date(); return String(d.getDate()).padStart(2, "0") + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(Math.floor(10 + Math.random() * 90)); }
  function showStep(n) {
    $("#cartStep1").hidden = n !== 1; $("#cartStep2").hidden = n !== 2;
    $("#stepTab1").classList.toggle("is-active", n === 1); $("#stepTab2").classList.toggle("is-active", n === 2);
    var b = $("#cart .drawer-body:not([hidden])"); if (b) b.scrollTop = 0;
  }

  function mountYandexForm(host, payload, fallbackNote) {
    var f = S.yandexForm || {};
    if (f.url) {
      var fl = f.fields || {}, p = [];
      var add = function (k, v) { if (fl[k] && v != null && v !== "") p.push(encodeURIComponent(fl[k]) + "=" + encodeURIComponent(v)); };
      add("order", payload.order); add("total", payload.total); add("id", payload.id); add("link", payload.link);
      add("date", payload.date); add("guests", payload.guests); add("zone", payload.zone);
      var base = f.url + (f.url.indexOf("?") >= 0 ? "&" : "?"), direct = base + p.join("&"), src = base + "iframe=1&" + p.join("&");
      var title = '<p class="alt-title">Контакты для подтверждения — данные заказа уже переданы</p>';
      var openBtn = '<a class="btn btn-primary btn-wide" href="' + esc(direct) + '" target="_blank" rel="noopener">Открыть форму заявки ' + ICON("i-arrow") + "</a>";
      var note = '<p class="sum-note">После отправки Ирина свяжется с вами ' + esc(S.replyTime || "") + " (" + esc(S.hours || "") + ").</p>";
      if (location.protocol === "file:") {
        host.innerHTML = title + '<div class="form-missing">' + esc(fallbackNote || "На локальном диске форма открывается на отдельной странице — параметры уже заполнены.") + openBtn + "</div>" + note;
      } else {
        host.innerHTML = title + '<iframe class="form-frame" title="Форма заявки" src="' + esc(src) + '" width="100%" height="' + (f.height || 820) + '" frameborder="0"></iframe>' +
          '<div class="form-fallback" hidden><p>Форма не загрузилась внутри окна. Откройте её на отдельной странице — все данные уже подставлены.</p>' + openBtn + "</div>" + note;
        var fr = $("iframe.form-frame", host);
        setTimeout(function () { if (fr.isConnected && !fr.dataset.ok) { fr.hidden = true; $(".form-fallback", host).hidden = false; } }, 7000);
      }
    } else {
      host.innerHTML = '<div class="form-missing">Скопируйте готовый текст ниже и отправьте Ирине в ВК или продиктуйте по телефону.</div>';
    }
  }

  function goContacts() {
    var o = orderData();
    $("#orderRecap").innerHTML = "<b>Заказ № " + esc(o.id) + "</b><span>Предварительно " + (o.total.sum ? "от " + fmt(o.total.sum) + " ₽" : "—") +
      (o.total.req ? " + " + o.total.req + " поз. по запросу" : "") + "</span><span>" + esc([human(o.date), o.time && "к " + o.time, o.guests && o.guests + " " + plural(+o.guests, ["гость", "гостя", "гостей"]), o.occasion, o.zone].filter(Boolean).join(" · ")) + "</span>";
    $("#orderText").value = orderText();
    mountYandexForm($("#formHost"), {
      order: orderText(900),
      total: o.total.sum ? "от " + fmt(o.total.sum) + " ₽" + (o.total.req ? " + по запросу" : "") : "по запросу",
      id: o.id,
      link: orderLink(),
      date: [human(o.date), o.time].filter(Boolean).join(", "),
      guests: o.guests,
      zone: o.zone
    });
    showStep(2);
  }

  function setupFormHeight() {
    window.addEventListener("message", function (e) {
      if (!/(^|\.)yandex\.(ru|com|net)$/.test((e.origin || "").replace(/^https?:\/\//, ""))) return;
      var fr = $$("iframe.form-frame").filter(function (x) { return x.contentWindow === e.source; })[0]; if (!fr) return;
      if (!fr.dataset.ok) { fr.dataset.ok = "1"; fr.hidden = false; var fb = fr.parentNode.querySelector(".form-fallback"); if (fb) fb.hidden = true; }
      var d = e.data; if (typeof d === "string") { try { d = JSON.parse(d); } catch (err) { return; } }
      var h = d && (d["iframe-height"] || d.height); if (!h || isNaN(h)) return;
      fr.style.height = Math.max(300, Math.round(+h)) + "px";
    });
    if ((S.yandexForm || {}).url && location.protocol !== "file:") {
      var sc = document.createElement("script"); sc.src = "https://forms.yandex.ru/_static/embed.js"; sc.async = true; document.head.appendChild(sc);
    }
  }
  function copyText(text, taEl, toastMsg) {
    var done = function () { toast(toastMsg || "Скопировано — вставьте в сообщения ВК"); };
    var fallback = function () { if (taEl) { taEl.value = text; taEl.closest("details").open = true; taEl.focus(); taEl.select(); } try { document.execCommand("copy"); done(); } catch (e) { toast("Выделите текст и скопируйте его"); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
  }

  var lastFocus = null, pastHero = false;
  function openCart() {
    var drawer = $("#cart"), back = $("#drawerBackdrop");
    closeNav(); hideAdded();
    lastFocus = document.activeElement; showStep(1); back.hidden = false; drawer.classList.add("open"); drawer.setAttribute("aria-hidden", "false");
    ovOpen("cart", function () { closeCart(true); });
    document.documentElement.style.overflow = "hidden"; renderCart();
    setTimeout(function () { drawer.focus(); }, 40);
  }
  function closeCart(silent) {
    var drawer = $("#cart"); if (!drawer.classList.contains("open")) return;
    drawer.classList.remove("open"); drawer.setAttribute("aria-hidden", "true"); $("#drawerBackdrop").hidden = true; document.documentElement.style.overflow = "";
    renderCart(); ovClose("cart"); if (!silent && lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function setupCart() {
    var drawer = $("#cart");
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-open-cart]")) { e.preventDefault(); $$("dialog[open]").forEach(function (d) { d.close(); }); openCart(); }
      else if (e.target.closest("[data-close-cart]")) closeCart();
    });
    $("#drawerBackdrop").addEventListener("click", function () { closeCart(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && drawer.classList.contains("open")) closeCart(); });
    var fDate = $("#fDate"), fTime = $("#fTime"), fGuests = $("#fGuests"), fOcc = $("#fOccasion");
    fDate.min = iso(new Date());
    if (cart.meta.date) fDate.value = cart.meta.date;
    if (cart.meta.time) fTime.value = cart.meta.time;
    if (cart.meta.guests) fGuests.value = cart.meta.guests;
    if (cart.meta.occasion && fOcc) fOcc.value = cart.meta.occasion;
    listeners.push(function () {
      if (cart.meta.guests && !fGuests.value) fGuests.value = cart.meta.guests;
      if (cart.meta.occasion && fOcc && !fOcc.value) fOcc.value = cart.meta.occasion;
    });
    renderZonesInto($("#fZones"), "zone", cart.meta.zone);
    var saveMeta = function () {
      var prevG = cart.meta.guests;
      cart.meta.date = fDate.value; cart.meta.time = fTime.value; cart.meta.guests = fGuests.value;
      if (fOcc) cart.meta.occasion = fOcc.value;
      var z = $('input[name="zone"]:checked'); cart.meta.zone = z ? z.value : "nsk";
      store.set("wof-cart", cart); checkDate();
      if (prevG !== cart.meta.guests) renderCart();
    };
    ["change", "input"].forEach(function (ev) { $("#orderForm").addEventListener(ev, saveMeta); });
    $("#orderForm").addEventListener("submit", function (e) {
      e.preventDefault(); saveMeta();
      if (!totals().count) return;
      if (!fDate.value) { fDate.focus(); toast("Укажите дату праздника"); return; }
      cart.meta.orderId = newOrderId(cart.meta.date); store.set("wof-cart", cart); goContacts();
    });
    $("#backToStep1").addEventListener("click", function () { showStep(1); });
    var sfGo = $("#cartStickyGo");
    if (sfGo) sfGo.addEventListener("click", function () {
      var form = $("#orderForm");
      if (form) form.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      if (fDate && !fDate.value) setTimeout(function () { fDate.focus(); }, 220);
    });
    $("#copyToVk").addEventListener("click", function () { copyText(orderText(), $("#orderText")); try { window.open(S.vkMessage || S.vk, "_blank", "noopener"); } catch (e) { /* ссылка */ } });
    $("#clearCart").addEventListener("click", function () { cart = { lines: {}, sets: {}, meta: { zone: cart.meta.zone } }; saveCart(); closeCart(); toast("Корзина очищена. Спасибо за заказ!"); });
    checkDate();
  }

  /* ================= Быстрая заявка на расчёт (без корзины) ================= */
  var qrLastPayloadText = "";
  function openQuickRequest(opts) {
    opts = opts || {};
    var d = $("#quickRequest"); if (!d) return;
    closeCart(true); closeNav(); hideAdded();
    $("#qrStep1").hidden = false; $("#qrStep2").hidden = true;
    var qDate = $("#qrDate"), qGuests = $("#qrGuests"), qBudget = $("#qrBudget"), qContact = $("#qrContact");
    qDate.min = iso(new Date());
    if (!qDate.value && cart.meta.date) qDate.value = cart.meta.date;
    if (opts.guests) qGuests.value = String(opts.guests);
    else if (!qGuests.value && cart.meta.guests) qGuests.value = cart.meta.guests;
    renderZonesInto($("#qrZones"), "qrZone", cart.meta.zone);

    var mode = opts.mode || (heroMode !== "all" ? heroMode : "");
    if (mode === "corp") $('input[name="qrFmt"][value="Офис / корпоратив"]', d).checked = true;
    else if (mode === "home") $('input[name="qrFmt"][value="Домашний праздник / Новый год"]', d).checked = true;

    if (opts.item && qBudget.value.indexOf(opts.item) < 0) {
      qBudget.value = (opts.item + (qBudget.value ? " · " + qBudget.value : "")).trim();
    }
    var w = $("#qrDateWarn"); w.textContent = dateWarningFor(qDate.value); w.hidden = !w.textContent;
    if (!openDialog(d)) location.hash = "#contacts";
  }
  function setupQuickRequest() {
    var d = $("#quickRequest"); if (!d) return;
    renderZonesInto($("#qrZones"), "qrZone", cart.meta.zone);
    var qDate = $("#qrDate"), qGuests = $("#qrGuests"), qBudget = $("#qrBudget"), qContact = $("#qrContact"), w = $("#qrDateWarn");
    qDate.addEventListener("change", function () {
      var msg = dateWarningFor(qDate.value); w.textContent = msg; w.hidden = !msg;
    });
    $("#qrForm").addEventListener("submit", function (e) {
      e.preventDefault();
      if (!qDate.value) { qDate.focus(); toast("Укажите дату события"); return; }
      if (!qGuests.value || +qGuests.value < 1) { qGuests.focus(); toast("Укажите количество гостей"); return; }
      var fmtEl = $('input[name="qrFmt"]:checked', d);
      var zoneEl = $('input[name="qrZone"]:checked', d);
      var fmtVal = fmtEl ? fmtEl.value : "Не указан";
      var zObj = (S.zones || []).filter(function (x) { return x.id === (zoneEl ? zoneEl.value : "nsk"); })[0];
      var zTitle = zObj ? zObj.title : "Новосибирск";
      var reqId = "Р-" + newOrderId(qDate.value);
      var budget = qBudget.value.trim();
      var contact = qContact.value.trim();

      cart.meta.date = qDate.value; cart.meta.guests = qGuests.value; if (zObj) cart.meta.zone = zObj.id;
      store.set("wof-cart", cart);

      var summaryLines = [
        "Быстрая заявка на расчёт № " + reqId,
        "Формат: " + fmtVal,
        "Дата: " + human(qDate.value),
        "Гостей: " + qGuests.value,
        "Район / выдача: " + zTitle
      ];
      if (budget) summaryLines.push("Бюджет и пожелания: " + budget);
      if (contact) summaryLines.push("Контакт: " + contact);
      qrLastPayloadText = summaryLines.join("\n");

      $("#qrRecap").innerHTML = "<b>Заявка № " + esc(reqId) + "</b><span>" + esc(fmtVal) + " · " + esc(human(qDate.value)) + " · " + esc(qGuests.value) + " " + plural(+qGuests.value, ["гость", "гостя", "гостей"]) + " · " + esc(zTitle) + "</span>" +
        (budget ? "<span>Пожелания: " + esc(budget) + "</span>" : "");
      $("#qrText").value = qrLastPayloadText;

      mountYandexForm($("#qrFormHost"), {
        order: qrLastPayloadText,
        total: "расчёт сметы по запросу",
        id: reqId,
        link: "",
        date: human(qDate.value),
        guests: qGuests.value,
        zone: zTitle
      }, "Форма откроется на отдельной странице — дата, гости и пожелания уже переданы.");

      $("#qrStep1").hidden = true; $("#qrStep2").hidden = false;
      $(".quiz-inner", d).scrollTop = 0;
    });
    $("#qrBack").addEventListener("click", function () { $("#qrStep2").hidden = true; $("#qrStep1").hidden = false; });
    $("#qrCopyToVk").addEventListener("click", function () {
      copyText(qrLastPayloadText, $("#qrText"), "Заявка скопирована — вставьте в сообщения ВК");
      try { window.open(S.vkMessage || S.vk, "_blank", "noopener"); } catch (e) { /* ссылка */ }
    });
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-open-request]"); if (!b) return;
      e.preventDefault();
      openQuickRequest({ mode: b.dataset.openRequest || "", item: b.dataset.reqItem || "" });
    });
  }

  /* ================= Диалоги: общее ================= */
  function setupDialogs() {
    $$("dialog").forEach(function (d) {
      d.addEventListener("click", function (e) { if (e.target === d) d.close(); });
      d.addEventListener("close", function () { if (!$("#cart").classList.contains("open") && !$("#mnav").classList.contains("open")) document.documentElement.style.overflow = ""; ovClose(d.id); });
      $$("[data-close-dialog]", d).forEach(function (b) { b.addEventListener("click", function () { d.close(); }); });
    });
  }

  /* ================= Калькулятор ================= */
  function countTo(el, text) {
    if (reduceMotion || el.dataset.v === text) { el.textContent = text; el.dataset.v = text; return; }
    el.dataset.v = text; el.animate([{ opacity: .2, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "ease-out" }); el.textContent = text;
  }
  function setupCalc() {
    var g = $("#calcGuests"), out = $("#calcGuestsOut"), seg = $("#calcDur"), res = $("#calcResult"); if (!g) return;
    var cur = (S.calc || [])[1] || (S.calc || [])[0];
    (S.calc || []).forEach(function (c) { var b = document.createElement("button"); b.type = "button"; b.textContent = c.title; b.dataset.id = c.id; b.addEventListener("click", function () { cur = c; upd(); }); seg.appendChild(b); });
    res.innerHTML = '<div><b data-k="kg"></b><span>кг еды на всех</span></div><div><b data-k="g"></b><span>г на гостя</span></div><div><b data-k="p"></b><span>разных блюд</span></div>';
    function kg(x) { return (Math.round(x / 100) / 10).toLocaleString("ru-RU"); }
    function upd() {
      var n = +g.value; out.textContent = n; $("#calcGuestsBtn").textContent = n + (n % 10 === 1 && n % 100 !== 11 ? " гостя" : " гостей");
      $$("button", seg).forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.id === cur.id ? "true" : "false"); });
      countTo($('[data-k="kg"]', res), kg(n * cur.gFrom) + "–" + kg(n * cur.gTo));
      countTo($('[data-k="g"]', res), cur.gFrom + "–" + cur.gTo);
      countTo($('[data-k="p"]', res), cur.pFrom + "–" + cur.pTo);
    }
    g.addEventListener("input", upd); upd();
    $("#calcToQuiz").addEventListener("click", function () { openQuiz({ guests: +g.value }); });
    var req = $("#calcToRequest");
    if (req) req.addEventListener("click", function () { openQuickRequest({ guests: +g.value }); });
  }

  /* ================= Toast ================= */
  var toastTimer;
  function toast(msg) { var t = $("#toast"); if (!t) return; t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 2800); }

  /* ================= Новогоднее меню (сезонная секция) ================= */
  function renderNYSection() {
    var sec = $("#newyear"), grid = $("#nyGrid");
    if (!sec || !grid || S.season !== "newyear") return;
    var badge = $("#nyDeadlineBadge"), left = daysToDeadline();
    if (badge) {
      if (left > 0) badge.textContent = "До " + human(S.newYearDeadline) + " · осталось " + left + " " + plural(left, ["день", "дня", "дней"]);
      else if (left === 0) badge.textContent = "Последний день приёма заказов";
      else badge.textContent = "Приём до " + human(S.newYearDeadline);
    }
    var hits = [];
    M.categories.forEach(function (cat) {
      cat.groups.forEach(function (g) {
        g.cards.forEach(function (c) {
          if (c.placeholder) return;
          var v0 = c.variants ? c.variants[0] : c;
          var hasNy = c.ny || (c.variants && c.variants.some(function (v) { return v.ny; }));
          if (hasNy && effectivePrice(v0)) hits.push(c);
        });
      });
    });
    grid.innerHTML = "";
    hits.slice(0, 6).forEach(function (c) { grid.appendChild(renderCard(c)); });
    var btn = $("#nyQuizBtn");
    if (btn) btn.addEventListener("click", function () { openQuiz({ occ: "ny" }); });
  }

  /* ================= Плавающая кнопка связи ================= */
  function setupFab() {
    var fab = $("#fab"), btn = $("#fabBtn"), menu = $("#fabMenu"); if (!fab) return;
    function set(open) { fab.classList.toggle("open", open); menu.hidden = !open; btn.setAttribute("aria-expanded", open ? "true" : "false"); }
    btn.addEventListener("click", function (e) { e.stopPropagation(); set(menu.hidden); });
    document.addEventListener("click", function (e) { if (!fab.contains(e.target)) set(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") set(false); });
    menu.addEventListener("click", function (e) { if (e.target.closest("a,button")) setTimeout(function () { set(false); }, 50); });
  }

  /* ================= Навигация: меню разделов, якоря, кнопка «Назад» ================= */
  var OV = [], ovArmed = false, ovSkip = 0, ovTimer = null;
  try { if ("scrollRestoration" in history) history.scrollRestoration = "manual"; if (history.state && history.state.wofOverlay) history.replaceState(null, ""); } catch (e) { /* нет истории */ }
  function ovOpen(name, close) {
    OV = OV.filter(function (o) { return o.name !== name; }); OV.push({ name: name, close: close });
    clearTimeout(ovTimer);
    if (!ovArmed) { try { history.pushState({ wofOverlay: 1 }, ""); ovArmed = true; } catch (e) { /* нет */ } }
  }
  function ovClose(name) {
    var had = OV.length; OV = OV.filter(function (o) { return o.name !== name; });
    if (had === OV.length || OV.length || !ovArmed) return;
    clearTimeout(ovTimer);
    ovTimer = setTimeout(function () { if (!OV.length && ovArmed) { ovArmed = false; ovSkip++; setTimeout(function () { ovSkip = 0; }, 900); history.back(); } }, 60);
  }
  window.addEventListener("popstate", function () {
    if (ovSkip) { ovSkip--; return; }
    if (!ovArmed) return;
    ovArmed = false;
    var o = OV.pop(); if (o) o.close();
    if (OV.length) { try { history.pushState({ wofOverlay: 1 }, ""); ovArmed = true; } catch (e) { /* нет */ } }
  });
  function headerOffset() { var h = $(".site-header"); return (h ? h.offsetHeight : 60) + 8; }
  function scrollToId(id) {
    var smooth = reduceMotion ? "auto" : "smooth";
    if (!id || id === "top") { window.scrollTo({ top: 0, behavior: smooth }); return; }
    var el = document.getElementById(id); if (!el) return;
    window.scrollTo({ top: scrollY + el.getBoundingClientRect().top - headerOffset(), behavior: smooth });
  }
  function setHash(id) { try { history.replaceState(history.state, "", id && id !== "top" ? "#" + id : location.pathname + location.search); } catch (e) { /* локально */ } }
  function setupAnchors() {
    document.addEventListener("click", function (e) {
      var a = e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey) return;
      var id = a.getAttribute("href").slice(1);
      if (id && id !== "top" && !document.getElementById(id)) return;
      e.preventDefault();
      if (a.closest("#mnav")) { closeNav(); setTimeout(function () { scrollToId(id); setHash(id); }, 160); }
      else { scrollToId(id); setHash(id); }
    });
  }
  function openNav() {
    var n = $("#mnav"); if (!n || n.classList.contains("open")) return;
    $$("dialog[open]").forEach(function (d) { d.close(); });
    if ($("#cart").classList.contains("open")) closeCart(true);
    hideAdded();
    n.classList.add("open"); n.setAttribute("aria-hidden", "false"); $("#mnavBackdrop").hidden = false;
    document.documentElement.style.overflow = "hidden";
    $$("[data-open-nav]").forEach(function (b) { b.setAttribute("aria-expanded", "true"); });
    ovOpen("nav", closeNav);
    setTimeout(function () { n.focus(); }, 40);
  }
  function closeNav() {
    var n = $("#mnav"); if (!n || !n.classList.contains("open")) return;
    n.classList.remove("open"); n.setAttribute("aria-hidden", "true"); $("#mnavBackdrop").hidden = true;
    if (!$("#cart").classList.contains("open") && !$$("dialog[open]").length) document.documentElement.style.overflow = "";
    $$("[data-open-nav]").forEach(function (b) { b.setAttribute("aria-expanded", "false"); });
    ovClose("nav");
  }
  function setupNav() {
    var n = $("#mnav"); if (!n) return;
    var cats = $("#mnavCats");
    M.categories.forEach(function (cat) {
      var cnt = catCount(cat);
      var b = document.createElement("button"); b.type = "button"; b.dataset.cat = cat.id;
      b.innerHTML = "<span>" + esc(cat.title) + '</span><span class="n">' + cnt + "</span>";
      b.addEventListener("click", function () {
        closeNav();
        setTimeout(function () { setFilter("all"); showCat(cat.id, true); setHash("menu"); }, 160);
      });
      cats.appendChild(b);
    });
    $$("#mnavCats button").forEach(function (b) { b.classList.toggle("active", b.dataset.cat === activeCat); });
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-open-nav]")) { e.preventDefault(); openNav(); }
      else if (e.target.closest("[data-close-nav]")) closeNav();
    });
    $("#mnavBackdrop").addEventListener("click", closeNav);
    n.addEventListener("click", function (e) { if (e.target.closest("[data-open-quiz],[data-open-request]")) closeNav(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && n.classList.contains("open")) closeNav(); });
  }

  /* ================= Шапка, появление, FAQ ================= */
  function setupHeader() {
    var h = $(".site-header"), on = false, hero = $("#hero"), toTop = $("#toTop");
    if (toTop) toTop.addEventListener("click", function () { scrollToId("top"); });
    function upd() {
      var s = scrollY > 12; if (s !== on) { on = s; h.classList.toggle("scrolled", s); }
      var ph = scrollY > (hero ? hero.offsetHeight * 0.75 : 400); if (ph !== pastHero) { pastHero = ph; renderCart(); }
      if (toTop) { var tt = scrollY < innerHeight * 1.4; if (toTop.hidden !== tt) toTop.hidden = tt; }
    }
    window.addEventListener("scroll", upd, { passive: true }); upd();
    if (!("IntersectionObserver" in window)) return;
    var links = $$('.nav a, .mnav-list a, .bb-item[href^="#"]'), io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) links.forEach(function (a) { a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id); }); });
    }, { rootMargin: "-45% 0px -50% 0px" });
    links.forEach(function (a) { var s = $(a.getAttribute("href")); if (s) io.observe(s); });
  }
  function setupReveal() {
    var els = $$(".reveal");
    if (reduceMotion || !("IntersectionObserver" in window)) { els.forEach(function (e) { e.classList.add("in"); }); return; }
    els.forEach(function (e) {
      if (!e.style.getPropertyValue("--rd")) { var sib = Array.prototype.indexOf.call(e.parentNode.children, e); e.style.setProperty("--rd", Math.min(sib, 5) * 0.06 + "s"); }
    });
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -6% 0px", threshold: .04 });
    els.forEach(function (e) { io.observe(e); });
  }
  function setupFaq() {
    if (reduceMotion) return;
    $$(".faq-list details").forEach(function (d) {
      var a = $(".faq-a", d);
      $("summary", d).addEventListener("click", function (e) {
        e.preventDefault();
        if (d.open) { var h = a.offsetHeight; a.animate([{ height: h + "px", opacity: 1 }, { height: "0px", opacity: 0 }], { duration: 240, easing: "ease-in" }).onfinish = function () { d.open = false; }; }
        else { d.open = true; var h2 = a.offsetHeight; a.animate([{ height: "0px", opacity: 0 }, { height: h2 + "px", opacity: 1 }], { duration: 300, easing: "cubic-bezier(.2,.8,.2,1)" }); }
      });
    });
  }

  /* ================= Настройки, аналитика и 152-ФЗ точки подключения ================= */
  function applySettings() {
    document.body.className = document.body.className.replace(/season-\S+/g, "").trim() + " season-" + (S.season || "none");
    $$("[data-phone]").forEach(function (a) { a.href = "tel:" + S.phoneRaw; });
    $$("[data-phone-text]").forEach(function (e) { e.textContent = S.phone; });
    $$("[data-vk]").forEach(function (a) { a.href = S.vk; });
    $$("[data-vk-msg]").forEach(function (a) { a.href = S.vkMessage || S.vk; });
    $$("[data-hours]").forEach(function (e) { e.textContent = S.hours; });
    $$("[data-reply]").forEach(function (e) { e.textContent = S.replyTime; });
    if ($("#brandSub")) $("#brandSub").textContent = S.brandSub || "";
    if ($("#year")) $("#year").textContent = new Date().getFullYear();

    var extra = "", fx = "";
    if (S.telegram) { extra += '<a class="btn btn-ghost-dark btn-sm" href="' + esc(S.telegram) + '" target="_blank" rel="noopener">Telegram</a>'; fx += '<a class="fab-item" href="' + esc(S.telegram) + '" target="_blank" rel="noopener">' + ICON("i-chat") + "<span><b>Telegram</b><small>написать</small></span></a>"; }
    if (S.max) { extra += '<a class="btn btn-ghost-dark btn-sm" href="' + esc(S.max) + '" target="_blank" rel="noopener">MAX</a>'; fx += '<a class="fab-item" href="' + esc(S.max) + '" target="_blank" rel="noopener">' + ICON("i-chat") + "<span><b>MAX</b><small>написать</small></span></a>"; }
    if ($("#contactExtra")) $("#contactExtra").innerHTML = extra;
    if ($("#fabExtra")) $("#fabExtra").innerHTML = fx;

    var leg = S.legal || {}, links = [];
    if (leg.privacyUrl) links.push('<a href="' + esc(leg.privacyUrl) + '">Политика конфиденциальности</a>');
    if (leg.consentUrl) links.push('<a href="' + esc(leg.consentUrl) + '">Согласие на обработку ПДн</a>');
    if (leg.operatorNote) links.push("<span>" + esc(leg.operatorNote) + "</span>");
    var fl = $("#footerLegal");
    if (fl && links.length) { fl.innerHTML = links.join(""); fl.hidden = false; }
    var cl = $("#cartLegalHook");
    if (cl && (leg.privacyUrl || leg.consentUrl)) {
      cl.innerHTML = "Документы: " + [leg.privacyUrl ? '<a href="' + esc(leg.privacyUrl) + '" target="_blank" rel="noopener">Политика</a>' : "", leg.consentUrl ? '<a href="' + esc(leg.consentUrl) + '" target="_blank" rel="noopener">Согласие</a>' : ""].filter(Boolean).join(" · ");
      cl.hidden = false;
    }

    if (S.metrikaId) {
      (function (m, e, t, r, i, k, a) { m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); }; m[i].l = 1 * new Date(); k = e.createElement(t); a = e.getElementsByTagName(t)[0]; k.async = 1; k.src = r; a.parentNode.insertBefore(k, a); })(window, document, "script", "https://mc.yandex.ru/metrika/tag.js", "ym");
      window.ym(S.metrikaId, "init", { clickmap: true, trackLinks: true, accurateTrackBounce: true });
    }
  }

  setupTheme();
  applySettings();
  setupHeroSwitch();
  renderSets();
  renderBoxes();
  renderMenu();
  setupMenuDockSticky();
  setupFilters();
  setupSearch();
  setupCart();
  setupQuickRequest();
  setupAdded();
  setupDialogs();
  setupQV();
  setupQuiz();
  setupCalc();
  renderNYSection();
  setupFab();
  setupNav();
  setupAnchors();
  setupFormHeight();
  setupHeader();
  setupReveal();
  setupFaq();
  renderCart();
  window.WOF = { cart: function () { return cart; }, ITEMS: ITEMS, orderText: orderText, orderLink: orderLink, openQuiz: openQuiz, openQV: openQV, openQuickRequest: openQuickRequest, setFilter: setFilter, CARDS: CARDS, setTheme: function (t) { applyTheme(t, true); } };
})();
