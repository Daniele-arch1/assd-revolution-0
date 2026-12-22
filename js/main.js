/* =========================================================
   A.S.D. Revolution Sport — script condiviso
   Nav mobile, header sticky, stato orari, filtro macchinari,
   carosello recensioni.
   ========================================================= */
(function () {
  "use strict";

  /* ---------- Swipe touch (usato da carosello hero e recensioni) ---------- */
  var addSwipeSupport = function (el, onSwipeLeft, onSwipeRight) {
    if (!el) return;
    var startX = 0;
    var startY = 0;
    var tracking = false;

    el.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      tracking = true;
    }, { passive: true });

    el.addEventListener("touchend", function (e) {
      if (!tracking) return;
      tracking = false;
      var deltaX = e.changedTouches[0].clientX - startX;
      var deltaY = e.changedTouches[0].clientY - startY;
      if (Math.abs(deltaX) < 40 || Math.abs(deltaX) < Math.abs(deltaY)) return;
      if (deltaX < 0) onSwipeLeft(); else onSwipeRight();
    }, { passive: true });
  };

  /* ---------- Logo: sigla "RS" se l'immagine non si carica ----------
     Era un onerror="" nell'HTML, vietato dalla Content Security Policy. */
  document.querySelectorAll(".brand-logo-img").forEach(function (img) {
    var useFallback = function () {
      var badge = document.createElement("span");
      badge.className = "brand-logo";
      badge.textContent = "RS";
      img.replaceWith(badge);
    };
    // lo script è in fondo alla pagina: l'errore potrebbe essere già avvenuto
    if (img.complete && img.naturalWidth === 0) useFallback();
    else img.addEventListener("error", useFallback);
  });

  /* ---------- Accordion "vedi tutti" (servizi/abbonamenti, solo mobile) ---------- */
  var mobileAccordions = document.querySelectorAll(".mobile-accordion");
  if (mobileAccordions.length) {
    var updateAccordionLabel = function (el) {
      var summary = el.querySelector(".mobile-accordion-summary");
      var label = summary ? summary.querySelector(".mobile-accordion-label") : null;
      if (!summary || !label) return;
      label.textContent = el.open ? summary.dataset.labelOpen : summary.dataset.labelClosed;
    };

    mobileAccordions.forEach(function (el) {
      el.addEventListener("toggle", function () {
        el.dataset.userToggled = "1";
        updateAccordionLabel(el);
      });
    });

    var applyAccordionState = function () {
      var isMobile = window.innerWidth <= 760;
      mobileAccordions.forEach(function (el) {
        if (isMobile) {
          if (!el.dataset.userToggled) el.open = false;
        } else {
          el.open = true;
        }
        updateAccordionLabel(el);
      });
    };

    applyAccordionState();
    window.addEventListener("resize", applyAccordionState);
  }

  /* ---------- Riga servizi a scorrimento continuo (abbonati.html) ---------- */
  var scrollRow = document.querySelector("[data-scroll-row]");
  if (scrollRow) {
    var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var originals = Array.prototype.slice.call(scrollRow.children);
    // una seconda copia delle card rende il giro senza fine
    originals.forEach(function (card) {
      var copy = card.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      scrollRow.appendChild(copy);
    });

    var SPEED = 35; // pixel al secondo
    var position = 0;
    var lastTime = null;
    var hovering = false;
    var touching = false;
    var dragging = false;
    var resumeAt = 0;
    var dragX = 0;

    var loopWidth = function () {
      return scrollRow.children[originals.length].offsetLeft - originals[0].offsetLeft;
    };
    var holdFor = function (ms) { resumeAt = performance.now() + ms; };

    /* Pulsanti avanti/indietro: saltano tante schede quante se ne vedono
       (3 su desktop, 2 su tablet, 1 su telefono, come deciso dal CSS) */
    var animating = false;
    var targetLeft = 0;
    var frame = null;

    var cardStep = function () {
      return originals[1].offsetLeft - originals[0].offsetLeft;
    };

    var stopAnimation = function () {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      animating = false;
    };

    var move = function (direction) {
      var unit = cardStep();
      var width = loopWidth();
      var gap = unit - originals[0].offsetWidth;
      var visible = Math.max(1, Math.round((scrollRow.clientWidth + gap) / unit));
      var from = scrollRow.scrollLeft;
      // con clic ravvicinati si riparte dalla destinazione precedente
      var base = animating ? targetLeft : from;
      stopAnimation();

      // prima si rientra nel primo giro, poi si calcola la destinazione
      if (from >= width) { from -= width; base -= width; }
      var target = (Math.round(base / unit) + direction * visible) * unit;
      if (target < 0) { from += width; target += width; }

      targetLeft = target;
      animating = true;
      holdFor(6000);
      scrollRow.scrollLeft = from;

      var start = null;
      var glide = function (now) {
        if (start === null) start = now;
        var progress = reducedMotion ? 1 : Math.min((now - start) / 450, 1);
        var eased = 1 - Math.pow(1 - progress, 3);
        scrollRow.scrollLeft = from + (target - from) * eased;
        if (progress < 1) {
          frame = requestAnimationFrame(glide);
          return;
        }
        frame = null;
        animating = false;
        if (scrollRow.scrollLeft >= width) scrollRow.scrollLeft -= width;
      };
      frame = requestAnimationFrame(glide);
    };

    var controls = document.createElement("div");
    controls.className = "services-controls";
    [[-1, "\u2039", "Servizi precedenti"], [1, "\u203a", "Servizi successivi"]].forEach(function (def) {
      var button = document.createElement("button");
      button.type = "button";
      button.textContent = def[1];
      button.setAttribute("aria-label", def[2]);
      button.addEventListener("click", function () { move(def[0]); });
      controls.appendChild(button);
    });
    scrollRow.insertAdjacentElement("afterend", controls);
    scrollRow.classList.add("has-controls");

    var tick = function (now) {
      var elapsed = lastTime === null ? 0 : Math.min(now - lastTime, 100);
      lastTime = now;
      var paused = animating || hovering || touching || dragging || now < resumeAt ||
        scrollRow.matches(":focus-visible");
      if (paused) {
        position = scrollRow.scrollLeft;
      } else {
        // la posizione si accumula a parte: scrollLeft arrotonda i decimali
        position = (position + SPEED * elapsed / 1000) % loopWidth();
        scrollRow.scrollLeft = position;
      }
      requestAnimationFrame(tick);
    };

    // scorrendo a mano oltre un giro (in avanti o all'indietro) si rientra senza stacchi
    scrollRow.addEventListener("scroll", function () {
      if (animating) return;
      var width = loopWidth();
      var byHand = touching || dragging || performance.now() < resumeAt;
      if (scrollRow.scrollLeft >= width) scrollRow.scrollLeft -= width;
      else if (scrollRow.scrollLeft <= 0 && byHand) scrollRow.scrollLeft += width;
    }, { passive: true });

    scrollRow.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") hovering = true; });
    scrollRow.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") hovering = false; });
    scrollRow.addEventListener("wheel", function () { holdFor(2000); }, { passive: true });

    scrollRow.addEventListener("touchstart", function () { stopAnimation(); touching = true; }, { passive: true });
    var endTouch = function () { touching = false; holdFor(2000); };
    scrollRow.addEventListener("touchend", endTouch, { passive: true });
    scrollRow.addEventListener("touchcancel", endTouch, { passive: true });

    // trascinamento con il mouse (il dito usa lo scorrimento nativo)
    scrollRow.addEventListener("mousedown", function (e) {
      if (e.button !== 0) return;
      e.preventDefault();
      stopAnimation();
      dragging = true;
      dragX = e.clientX;
      scrollRow.classList.add("is-dragging");
    });
    window.addEventListener("mousemove", function (e) {
      if (!dragging) return;
      var delta = dragX - e.clientX;
      dragX = e.clientX;
      if (scrollRow.scrollLeft + delta <= 0) delta += loopWidth();
      scrollRow.scrollLeft += delta;
    });
    window.addEventListener("mouseup", function () {
      if (!dragging) return;
      dragging = false;
      scrollRow.classList.remove("is-dragging");
      holdFor(2000);
    });

    // chi ha ridotto le animazioni usa solo i pulsanti o lo scorrimento a mano
    if (!reducedMotion) requestAnimationFrame(tick);
  }

  /* ---------- Hero slider (scorrimento immagini) ---------- */
  var heroSlides = document.querySelectorAll(".hero-slide");
  if (heroSlides.length > 1) {
    var heroIndex = 0;
    var heroDotsWrap = document.getElementById("heroDots");
    var heroPrevBtn = document.getElementById("heroPrev");
    var heroNextBtn = document.getElementById("heroNext");
    var heroTimer;

    if (heroDotsWrap) {
      heroSlides.forEach(function (_, i) {
        var dot = document.createElement("button");
        dot.type = "button";
        dot.setAttribute("aria-label", "Vai alla foto " + (i + 1));
        dot.addEventListener("click", function () {
          goToHeroSlide(i);
          resetHeroTimer();
        });
        heroDotsWrap.appendChild(dot);
      });
    }

    var renderHero = function () {
      heroSlides.forEach(function (slide, i) {
        slide.classList.toggle("is-active", i === heroIndex);
      });
      if (heroDotsWrap) {
        heroDotsWrap.querySelectorAll("button").forEach(function (dot, i) {
          dot.classList.toggle("is-active", i === heroIndex);
        });
      }
    };

    var goToHeroSlide = function (i) {
      heroIndex = (i + heroSlides.length) % heroSlides.length;
      renderHero();
    };

    var resetHeroTimer = function () {
      clearInterval(heroTimer);
      heroTimer = setInterval(function () {
        goToHeroSlide(heroIndex + 1);
      }, 5000);
    };

    if (heroPrevBtn) heroPrevBtn.addEventListener("click", function () {
      goToHeroSlide(heroIndex - 1);
      resetHeroTimer();
    });
    if (heroNextBtn) heroNextBtn.addEventListener("click", function () {
      goToHeroSlide(heroIndex + 1);
      resetHeroTimer();
    });

    addSwipeSupport(document.querySelector(".hero"), function () {
      goToHeroSlide(heroIndex + 1);
      resetHeroTimer();
    }, function () {
      goToHeroSlide(heroIndex - 1);
      resetHeroTimer();
    });

    renderHero();
    resetHeroTimer();
  }

  /* ---------- Nav mobile ---------- */
  var navToggle = document.getElementById("navToggle");
  var mainNav = document.getElementById("mainNav");

  if (navToggle && mainNav) {
    navToggle.addEventListener("click", function () {
      var isOpen = mainNav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });
    mainNav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        mainNav.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      });
    });
    document.addEventListener("click", function (e) {
      if (!mainNav.classList.contains("is-open")) return;
      if (mainNav.contains(e.target) || navToggle.contains(e.target)) return;
      mainNav.classList.remove("is-open");
      navToggle.setAttribute("aria-expanded", "false");
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && mainNav.classList.contains("is-open")) {
        mainNav.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ---------- Orari palestra ----------
     Modifica questi orari con quelli reali della palestra.
     Formato 24h "HH:MM". null = giorno di chiusura. */
  var WEEK_LABELS = ["Domenica", "Lunedi", "Martedi", "Mercoledi", "Giovedi", "Venerdi", "Sabato"];
  var HOURS = [
    null,                    // Domenica: chiuso
    ["09:00", "21:00"],      // Lunedi
    ["09:00", "21:00"],      // Martedi
    ["09:00", "21:00"],      // Mercoledi
    ["09:00", "21:00"],      // Giovedi
    ["09:00", "21:00"],      // Venerdi
    ["09:00", "13:00"]       // Sabato
  ];

  /* Orari speciali per data (feste, chiusure): hanno la precedenza su HOURS.
     null = chiuso tutto il giorno. Le date passate si possono lasciare: non
     vengono più usate. Tenere allineata la sezione #orari-feste in index.html. */
  var SPECIAL_HOURS = {
    "2026-12-24": ["09:00", "13:00"],
    "2026-12-25": null,
    "2026-12-26": null,
    "2026-12-27": null,
    "2026-12-31": ["09:00", "13:00"],
    "2027-01-01": null,
    "2027-01-02": null,
    "2027-01-03": null
  };

  function dateKey(date) {
    var m = date.getMonth() + 1, d = date.getDate();
    return date.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (d < 10 ? "0" : "") + d;
  }

  // Orario di un giorno preciso: prima gli orari speciali, poi quelli settimanali
  function slotFor(date) {
    var key = dateKey(date);
    if (Object.prototype.hasOwnProperty.call(SPECIAL_HOURS, key)) return SPECIAL_HOURS[key];
    return HOURS[date.getDay()];
  }

  function isSpecialDay(date) {
    return Object.prototype.hasOwnProperty.call(SPECIAL_HOURS, dateKey(date));
  }

  // Avviso "Orari delle feste": nascosto dopo la data in data-hide-after
  var holidayBox = document.getElementById("orari-feste");
  if (holidayBox) {
    var hideAfter = holidayBox.getAttribute("data-hide-after");
    if (hideAfter && dateKey(new Date()) > hideAfter) holidayBox.hidden = true;
  }

  function toMinutes(hhmm) {
    var parts = hhmm.split(":");
    return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
  }

  function computeStatus() {
    var now = new Date();
    var day = now.getDay();
    var nowMin = now.getHours() * 60 + now.getMinutes();
    var today = slotFor(now);

    if (today && nowMin >= toMinutes(today[0]) && nowMin < toMinutes(today[1])) {
      return { open: true, text: "Aperto ora · Chiude alle " + today[1] };
    }

    // trova la prossima apertura, scorrendo i prossimi 7 giorni
    // scorre i giorni successivi (14, per superare anche più giorni di chiusura di fila)
    for (var i = 0; i <= 14; i++) {
      var date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      var d = date.getDay();
      var slot = slotFor(date);
      if (!slot) continue;
      if (i === 0 && nowMin >= toMinutes(slot[1])) continue;
      var label = i === 0 ? "oggi" : (i === 1 ? "domani" : WEEK_LABELS[d].toLowerCase() + (i > 6 ? " " + date.getDate() : ""));
      return { open: false, text: "Chiuso · Apre " + label + " alle " + slot[0] };
    }
    return { open: false, text: "Orari non disponibili" };
  }

  var statusEl = document.getElementById("gymStatus");
  if (statusEl) {
    var status = computeStatus();
    statusEl.classList.toggle("is-closed", !status.open);
    var label = statusEl.querySelector(".label");
    if (label) label.textContent = status.text;
  }

  var todayIndex = new Date().getDay();
  var todayText = document.getElementById("hoursToday");
  if (todayText) {
    var todaySlot = slotFor(new Date());
    todayText.textContent = WEEK_LABELS[todayIndex] + " · " + (todaySlot ? todaySlot[0] + " – " + todaySlot[1] : "Chiuso") +
      (isSpecialDay(new Date()) ? " (orario delle feste)" : "");
  }

  var hoursBody = document.getElementById("hoursTableBody");
  if (hoursBody) {
    var rows = "";
    for (var d = 1; d <= 6; d++) {
      appendRow(d);
    }
    appendRow(0);
    hoursBody.innerHTML = rows;

    function appendRow(dayIndex) {
      var slot = HOURS[dayIndex];
      var isToday = dayIndex === todayIndex;
      rows += '<tr class="' + (isToday ? "is-today" : "") + '">' +
        "<td>" + WEEK_LABELS[dayIndex] + "</td>" +
        "<td>" + (slot ? slot[0] + " – " + slot[1] : "Chiuso") + "</td>" +
        "</tr>";
    }
  }

  /* ---------- Elenco macchinari a categorie (macchinari.html) ---------- */
  var catalog = document.getElementById("machineCatalog");
  var machineGrid = document.getElementById("machineGrid");
  if (catalog && machineGrid) {
    var CATEGORIES = [
      ["tutti", "Tutti i macchinari"],
      ["braccia", "Braccia"],
      ["gambe", "Gambe"],
      ["petto", "Petto"],
      ["schiena", "Schiena"],
      ["addominali", "Addominali"],
      ["cardio", "Cardio"],
      ["corpo-libero", "Corpo libero"]
    ];
    var machineCards = Array.prototype.slice.call(machineGrid.querySelectorAll(".machine-card"));

    var make = function (tag, className, text) {
      var el = document.createElement(tag);
      if (className) el.className = className;
      if (text) el.textContent = text;
      return el;
    };

    var machineItem = function (card) {
      var item = make("details", "machine-item");
      item.appendChild(make("summary", "", card.querySelector("h3").textContent));
      var body = make("div", "machine-detail");
      // tutti i paragrafi della scheda: descrizione, muscoli coinvolti, come si usa
      card.querySelectorAll("p").forEach(function (p) { body.appendChild(p.cloneNode(true)); });
      body.appendChild(make("span", "cat-tag", card.querySelector(".cat-tag").textContent));
      item.appendChild(body);
      return item;
    };

    CATEGORIES.forEach(function (category) {
      var matches = machineCards.filter(function (card) {
        return category[0] === "tutti" ||
          (card.getAttribute("data-category") || "").split(" ").indexOf(category[0]) !== -1;
      });
      if (!matches.length) return;
      if (category[0] === "tutti") {
        matches.sort(function (a, b) {
          return a.querySelector("h3").textContent.localeCompare(b.querySelector("h3").textContent, "it");
        });
      }

      var group = make("details", "machine-category");
      var summary = make("summary", "");
      summary.appendChild(make("span", "machine-category-name", category[1]));
      group.appendChild(summary);

      var list = make("div", "machine-list");
      matches.forEach(function (card) { list.appendChild(machineItem(card)); });
      group.appendChild(list);
      catalog.appendChild(group);
    });

    // senza JavaScript restano visibili le schede; con JavaScript le sostituisce l'elenco
    machineGrid.hidden = true;
  }

  /* ---------- Carosello recensioni ----------
     Recensioni reali fornite dal titolare. Per aggiungerne altre,
     aggiungi un nuovo oggetto {name, rating, date, text} alla lista. */
  var REVIEWS = [
    { name: "Fabio", rating: 5, date: "Recensione Google", text: "La migliore palestra di Gorizia. Divisa su tre livelli: appena entri trovi la prima sala pesi, al piano inferiore un'altra sala pesi e al piano superiore la sala cardio. Locale climatizzato, personale simpatico e disponibile. Spogliatoi con armadietti muniti di lucchetto per chi ne avesse bisogno." },
    { name: "Pierpaolo", rating: 5, date: "Recensione Google", text: "Fantastica palestra in via Brigata Casale a Gorizia. Sviluppata su tre piani, offre ogni tipo di attività: dai programmi cardio fitness, alla ginnastica, al bodybuilding e molto altro. Vivace e dinamica anche grazie ai molti iscritti, offre un clima giovane ed empatico. I titolari sono gentili, preparati e molto legati alla propria clientela. La palestra offre molte convenzioni. Consigliatissima." },
    { name: "Mauro", rating: 5, date: "Recensione Google", text: "Peccato aver avuto qualche difficoltà quando ho scoperto questa palestra a Gorizia, ma spero di poterci tornare un giorno. Le persone che ci lavorano sono cordiali, buone panche per allenarsi. Sulle attrezzature farei forse scelte diverse, ma niente che renda impossibile l'allenamento: anzi, è un'ottima palestra in generale, con gli spazi divisi in stanze diverse, per me un punto molto positivo. Preferibile rispetto ad allenarsi in una grande catena: anche se i prezzi sono più bassi, preferisco comunque pagare qualcosa in più per un'ASD." },
    { name: "Giulio", rating: 5, date: "Recensione Google", text: "Ottimo ambiente, palestra con tutto quello che serve. Staff simpatico." },
    { name: "Giuseppe", rating: 5, date: "Recensione Google", text: "Ottima palestra, consiglio a tutti." }
  ].sort(function (a, b) { return b.rating - a.rating; });

  var reviewTrack = document.getElementById("reviewTrack");
  if (reviewTrack) {
    var dotsWrap = document.getElementById("reviewDots");
    var prevBtn = document.getElementById("reviewPrev");
    var nextBtn = document.getElementById("reviewNext");
    var current = 0;

    function initials(name) {
      return name.split(" ").map(function (p) { return p.charAt(0); }).join("").slice(0, 2).toUpperCase();
    }

    REVIEWS.forEach(function (r, i) {
      var card = document.createElement("div");
      card.className = "review-card" + (i === 0 ? " is-active" : "");
      card.innerHTML =
        '<div class="review-stars">' + "★".repeat(r.rating) + "☆".repeat(5 - r.rating) + "</div>" +
        '<p class="review-text">“' + r.text + '”</p>' +
        '<div class="review-author">' +
        '<span class="review-avatar">' + initials(r.name) + "</span>" +
        "<span><strong>" + r.name + "</strong><span>" + r.date + "</span></span>" +
        "</div>";
      reviewTrack.appendChild(card);
    });

    var reviewCards = reviewTrack.querySelectorAll(".review-card");

    /* Lo scroll interno si attiva solo sulle card che ne hanno davvero bisogno (testo più
       lungo dello spazio fisso): altrimenti su mobile un dito che parte sopra una card "vuota"
       ma comunque scrollabile rischia di restare intrappolato lì invece di continuare a scorrere
       la pagina fino al footer. */
    var updateReviewScrollability = function () {
      reviewCards.forEach(function (card) {
        // Se sfora meno del padding inferiore si taglia solo spazio vuoto: niente scroll interno.
        var eccedenza = card.scrollHeight - card.clientHeight;
        var paddingBasso = parseFloat(getComputedStyle(card).paddingBottom) || 0;
        card.style.overflowY = eccedenza > paddingBasso ? "auto" : "hidden";
      });
    };
    updateReviewScrollability();
    window.addEventListener("resize", updateReviewScrollability);

    /* Transizione con scorrimento direzionale (avanti/indietro), stessa tecnica del carosello hero
       ma con offset laterale così le card sembrano scorrere invece di apparire di scatto. */
    var goToReview = function (index) {
      var next = (index + REVIEWS.length) % REVIEWS.length;
      if (next === current) return;

      var distanceForward = (next - current + REVIEWS.length) % REVIEWS.length;
      var forward = distanceForward <= REVIEWS.length / 2;

      var oldCard = reviewCards[current];
      var newCard = reviewCards[next];

      newCard.style.transition = "none";
      newCard.style.transform = "translateX(" + (forward ? "26px" : "-26px") + ")";
      newCard.getBoundingClientRect();
      newCard.style.transition = "";

      oldCard.classList.remove("is-active");
      oldCard.style.transform = "translateX(" + (forward ? "-26px" : "26px") + ")";

      newCard.classList.add("is-active");
      newCard.style.transform = "translateX(0)";
      newCard.scrollTop = 0;

      current = next;

      if (dotsWrap) {
        dotsWrap.querySelectorAll("button").forEach(function (dot, i) {
          dot.classList.toggle("is-active", i === current);
        });
      }
    };

    if (dotsWrap) {
      REVIEWS.forEach(function (_, i) {
        var dot = document.createElement("button");
        dot.type = "button";
        dot.setAttribute("aria-label", "Vai alla recensione " + (i + 1));
        if (i === 0) dot.classList.add("is-active");
        dot.addEventListener("click", function () { goToReview(i); });
        dotsWrap.appendChild(dot);
      });
    }

    if (prevBtn) prevBtn.addEventListener("click", function () { goToReview(current - 1); });
    if (nextBtn) nextBtn.addEventListener("click", function () { goToReview(current + 1); });

    addSwipeSupport(document.querySelector(".review-carousel"), function () {
      goToReview(current + 1);
    }, function () {
      goToReview(current - 1);
    });
  }

  /* ---------- Lightbox foto ---------- */
  var lightbox = document.getElementById("lightbox");
  if (lightbox) {
    var lightboxImg = document.getElementById("lightboxImg");
    var lightboxClose = document.getElementById("lightboxClose");

    var openLightbox = function (src, alt) {
      lightboxImg.src = src;
      lightboxImg.alt = alt || "";
      lightbox.classList.add("is-open");
      lightbox.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
    };

    var closeLightbox = function () {
      lightbox.classList.remove("is-open");
      lightbox.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
    };

    document.querySelectorAll(".photo-item img").forEach(function (img) {
      img.addEventListener("click", function () {
        // Su mobile la foto ingrandita avrebbe la stessa dimensione della copertina: nessun beneficio, si disattiva.
        if (window.innerWidth <= 760) return;
        openLightbox(img.src, img.alt);
      });
    });

    document.querySelectorAll(".event-thumb img").forEach(function (img) {
      img.addEventListener("click", function () {
        openLightbox(img.src, img.alt);
      });
    });

    lightbox.addEventListener("click", function (e) {
      if (e.target === lightbox) closeLightbox();
    });
    if (lightboxImg) lightboxImg.addEventListener("click", closeLightbox);
    if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && lightbox.classList.contains("is-open")) closeLightbox();
    });
  }

  var COOKIE_CONSENT_KEY = "revolutionSportCookieConsent";

  /* ---------- Mappa caricata solo su consenso ----------
     L'iframe di Google non è nell'HTML: viene creato qui. Finché non c'è un
     consenso, al suo posto resta un riquadro con un pulsante. Così "Rifiuta"
     sul banner ha un effetto concreto (nessuna chiamata ai server di Google). */
  var loadGymMap = function () {};
  var unloadGymMap = function () {};
  var mapFrame = document.getElementById("mapFrame");
  if (mapFrame) {
    var mapConsentBox = document.getElementById("mapConsent");
    var isMapLoaded = false;

    loadGymMap = function () {
      if (isMapLoaded) return;
      isMapLoaded = true;

      var iframe = document.createElement("iframe");
      // sandbox prima di src: la mappa non può navigare la nostra pagina né aprire moduli;
      // i popup restano consentiti per il link "Apri in Google Maps".
      iframe.setAttribute("sandbox", "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox");
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      iframe.src = mapFrame.getAttribute("data-map-src");
      iframe.loading = "lazy";
      iframe.title = "Mappa A.S.D. Revolution Sport";
      iframe.setAttribute("aria-label", "Mappa della posizione della palestra in Via Brigata Casale 32, Gorizia");
      mapFrame.appendChild(iframe);

      if (mapConsentBox) mapConsentBox.remove();
    };

    // Se l'utente revoca il consenso dopo aver caricato la mappa, la spegne subito.
    unloadGymMap = function () {
      if (!isMapLoaded) return;
      isMapLoaded = false;
      var iframe = mapFrame.querySelector("iframe");
      if (iframe) iframe.remove();
      if (mapConsentBox) mapFrame.appendChild(mapConsentBox);
    };

    var storedMapConsent = null;
    try {
      storedMapConsent = localStorage.getItem(COOKIE_CONSENT_KEY);
    } catch (e) {}
    if (storedMapConsent === "accepted") loadGymMap();

    var mapLoadBtn = document.getElementById("mapLoadBtn");
    // Caricamento manuale: vale solo per questa visita, non cambia la preferenza salvata.
    if (mapLoadBtn) mapLoadBtn.addEventListener("click", loadGymMap);
  }

  /* ---------- Banner cookie ---------- */
  var cookieBanner = document.getElementById("cookieBanner");
  if (cookieBanner) {
    var storedConsent = null;
    try {
      storedConsent = localStorage.getItem(COOKIE_CONSENT_KEY);
    } catch (e) {}

    if (!storedConsent) {
      setTimeout(function () {
        cookieBanner.classList.add("is-visible");
      }, 400);
    }

    var setCookieConsent = function (value) {
      try {
        localStorage.setItem(COOKIE_CONSENT_KEY, value);
      } catch (e) {}
      cookieBanner.classList.remove("is-visible");
    };

    var cookieAcceptBtn = document.getElementById("cookieAccept");
    var cookieRejectBtn = document.getElementById("cookieReject");
    if (cookieAcceptBtn) cookieAcceptBtn.addEventListener("click", function () {
      setCookieConsent("accepted");
      loadGymMap();
    });
    if (cookieRejectBtn) cookieRejectBtn.addEventListener("click", function () {
      setCookieConsent("rejected");
      unloadGymMap();
    });

    // "Gestisci cookie" nel footer: riapre il banner per cambiare la scelta.
    document.querySelectorAll("[data-cookie-settings]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        cookieBanner.classList.add("is-visible");
        if (cookieAcceptBtn) cookieAcceptBtn.focus();
      });
    });
  }
})();
