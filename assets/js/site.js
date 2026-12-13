(function () {
  "use strict";

  var NY = "America/New_York";
  var SECTIONS = ["welcome", "hookah", "drinks", "reserve", "private", "playlist", "cigars", "events", "faq"];
  var MAX_FLAVORS = 4;
  var bowl = [];
  var catalog = [];
  var activeGroup = "all";
  var lastFocus = null;
  var scrollLock = false;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function pad(n) { return String(n).padStart(2, "0"); }

  function nyParts(date) {
    var fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: NY,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    });
    var parts = {};
    fmt.formatToParts(date || new Date()).forEach(function (p) { parts[p.type] = p.value; });
    return {
      year: Number(parts.year),
      month: Number(parts.month),
      day: Number(parts.day),
      hour: Number(parts.hour),
      minute: Number(parts.minute)
    };
  }

  function todayIso() {
    var p = nyParts();
    return p.year + "-" + pad(p.month) + "-" + pad(p.day);
  }

  function formatIso(iso) {
    var bits = iso.split("-").map(Number);
    var dt = new Date(Date.UTC(bits[0], bits[1] - 1, bits[2]));
    return new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC"
    }).format(dt);
  }

  function setCurrent(id) {
    $all(".nav a").forEach(function (a) {
      var href = a.getAttribute("href") || "";
      var on = href === "#" + id;
      if (on) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  }

  function closeNav() {
    var nav = $("#site-nav");
    var toggle = $("#nav-toggle");
    if (!nav || !toggle) return;
    nav.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
  }

  function initNav() {
    var toggle = $("#nav-toggle");
    var nav = $("#site-nav");
    if (!toggle || !nav) return;
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    $all(".nav a").forEach(function (a) {
      a.addEventListener("click", function () {
        scrollLock = true;
        closeNav();
        window.setTimeout(function () { scrollLock = false; }, 700);
      });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        closeNav();
        toggle.focus();
      }
    });
  }

  function initSpy() {
    function spy() {
      if (scrollLock) return;
      var current = SECTIONS[0];
      SECTIONS.forEach(function (id) {
        var el = document.getElementById(id);
        if (!el) return;
        if (el.getBoundingClientRect().top - 150 <= 0) current = id;
      });
      setCurrent(current);
    }
    document.addEventListener("scroll", spy, { passive: true });
    spy();
  }

  function scrollToId(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function setView(name) {
    $all(".view-tab[data-view]").forEach(function (tab) {
      var on = tab.getAttribute("data-view") === name;
      tab.setAttribute("aria-selected", on ? "true" : "false");
      tab.tabIndex = on ? 0 : -1;
    });
    $all(".view-panel[data-view]").forEach(function (panel) {
      var on = panel.getAttribute("data-view") === name;
      panel.hidden = !on;
    });
  }

  /* Sub-tabs inside "Build Your Own Hookah": Build Your Own vs. Choose your
     Manufacturer. Same tablist/tabpanel a11y pattern as the top-level
     Hookah views (aria-selected, roving tabindex, arrow-key nav). */
  function setSubView(name) {
    $all(".view-tab[data-subview]").forEach(function (tab) {
      var on = tab.getAttribute("data-subview") === name;
      tab.setAttribute("aria-selected", on ? "true" : "false");
      tab.tabIndex = on ? 0 : -1;
    });
    $all(".view-panel[data-subview]").forEach(function (panel) {
      var on = panel.getAttribute("data-subview") === name;
      panel.hidden = !on;
    });
  }

  function initTabGroup(tabs, onSelect) {
    tabs.forEach(function (tab, index) {
      tab.addEventListener("click", function () { onSelect(tab); });
      tab.addEventListener("keydown", function (e) {
        var next = index;
        if (e.key === "ArrowRight") next = (index + 1) % tabs.length;
        else if (e.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = tabs.length - 1;
        else return;
        e.preventDefault();
        tabs[next].focus();
        tabs[next].click();
      });
    });
  }

  function initViews() {
    initTabGroup($all(".view-tab[data-view]"), function (tab) {
      var view = tab.getAttribute("data-view");
      var hash = view === "build" ? "#hookah-build" : "#hookah";
      if (location.hash === hash) setView(view);
      else location.hash = hash;
    });
    initTabGroup($all(".view-tab[data-subview]"), function (tab) {
      var sub = tab.getAttribute("data-subview");
      var hash = sub === "makers" ? "#hookah-makers" : "#hookah-build";
      if (location.hash === hash) setSubView(sub);
      else location.hash = hash;
    });
  }

  function applyHash() {
    var raw = decodeURIComponent((location.hash || "#welcome").replace(/^#/, ""));
    closeNav();
    if (raw === "build" || raw.indexOf("hookah-build") === 0) {
      setView("build");
      setSubView("builder");
      applyMixFromHash(raw);
      scrollToId("hookah");
      setCurrent("hookah");
      return;
    }
    if (raw === "hookah-makers") {
      setView("build");
      setSubView("makers");
      scrollToId("hookah");
      setCurrent("hookah");
      return;
    }
    if (raw === "hookah" || raw === "hookah-featured") {
      setView("featured");
      scrollToId("hookah");
      setCurrent("hookah");
      return;
    }
    if (document.getElementById(raw)) {
      scrollToId(raw);
      if (SECTIONS.indexOf(raw) !== -1) setCurrent(raw);
    }
  }

  function readCatalog() {
    var seen = {};
    catalog = [];
    $all("[data-catalog-item]").forEach(function (el) {
      var name = el.getAttribute("data-name");
      if (!name || seen[name]) return;
      seen[name] = true;
      catalog.push({
        name: name,
        maker: el.getAttribute("data-maker") || "",
        tier: el.getAttribute("data-tier") || "standard",
        group: el.getAttribute("data-group") || "all"
      });
    });
  }

  function populateReserveHookahSelect() {
    var select = document.getElementById("reserve-hookah");
    if (!select) return;
    catalog.forEach(function (item) {
      var opt = document.createElement("option");
      opt.value = item.name;
      opt.textContent = item.maker ? item.name + " \u2014 " + item.maker : item.name;
      select.appendChild(opt);
    });
  }

  function estimate(items) {
    if (!items.length) return null;
    var specialty = items.some(function (i) { return i.tier === "specialty"; });
    var classic46 = items.some(function (i) { return i.tier === "classic46"; });
    if (specialty) {
      return {
        price: 48,
        name: "Specialty bowl",
        detail: "Darkside, MustHave, or Tangiers is included, so the estimate follows the 48 specialty listing."
      };
    }
    if (classic46) {
      return {
        price: 46,
        name: "Classic bowl",
        detail: "Blue Mist or Strawberry Margarita is included, so the estimate follows the 46 classic listing."
      };
    }
    return {
      price: 40,
      name: "Standard bowl",
      detail: "Estimated from the 40 signature and classic listings. Your server confirms the bowl."
    };
  }

  function mixText() {
    var est = estimate(bowl);
    var lines = [
      "Cleopatra Hookah Lounge — hookah mix",
      "7733 Turkey Lake Rd, Dr. Phillips, Orlando",
      ""
    ];
    bowl.forEach(function (item, i) {
      lines.push((i + 1) + ". " + item.name + " — " + item.maker);
    });
    lines.push("");
    if (est) lines.push("Estimated bowl: " + est.price + " (" + est.name + ")");
    if (est) lines.push(est.detail);
    lines.push("Repack, if you are already seated: 25 standard / 30 specialty.");
    lines.push("Your server confirms the bowl. 21+ with valid ID.");
    return lines.join("\n");
  }

  function setMessage(text, limit) {
    var el = $("#bowl-message");
    if (!el) return;
    el.textContent = text;
    el.classList.toggle("is-limit", !!limit);
  }

  function renderBowl() {
    var list = $("#bowl-slots");
    if (!list) return;
    list.replaceChildren();
    for (var i = 0; i < MAX_FLAVORS; i += 1) {
      var item = bowl[i];
      var li = document.createElement("li");
      li.className = "slot" + (item ? "" : " is-empty");
      var index = document.createElement("span");
      index.className = "slot-index";
      index.textContent = String(i + 1);
      var text = document.createElement("span");
      var name = document.createElement("span");
      name.className = "slot-name";
      name.textContent = item ? item.name : "Open";
      text.appendChild(name);
      if (item) {
        var maker = document.createElement("span");
        maker.className = "slot-maker";
        maker.textContent = item.maker;
        text.appendChild(maker);
      }
      li.appendChild(index);
      li.appendChild(text);
      if (item) {
        var remove = document.createElement("button");
        remove.type = "button";
        remove.className = "slot-remove";
        remove.textContent = "Remove";
        remove.setAttribute("aria-label", "Remove " + item.name);
        remove.addEventListener("click", (function (flavor) {
          return function () { removeFlavor(flavor); };
        })(item.name));
        li.appendChild(remove);
      }
      list.appendChild(li);
    }

    var count = $("#bowl-count");
    if (count) count.textContent = bowl.length + " of " + MAX_FLAVORS + " flavors";
    var price = $("#bowl-price");
    var detail = $("#bowl-detail");
    var est = estimate(bowl);
    if (price) {
      price.innerHTML = "";
      var small = document.createElement("small");
      small.textContent = est ? est.name : "Bowl estimate";
      price.appendChild(small);
      price.appendChild(document.createTextNode(est ? String(est.price) : "—"));
    }
    if (detail) {
      detail.textContent = est
        ? est.detail + " Repack, if you are already seated: 25 standard / 30 specialty."
        : "Add up to four flavors. A standard mix estimates at 40. Darkside, MustHave, or Tangiers moves the bowl to 48.";
    }
    $all(".flavor-btn").forEach(function (btn) {
      var on = bowl.some(function (item) { return item.name === btn.getAttribute("data-name"); });
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function addFlavor(item) {
    if (bowl.some(function (f) { return f.name === item.name; })) {
      setMessage(item.name + " is already in the bowl.");
      return;
    }
    if (bowl.length >= MAX_FLAVORS) {
      setMessage("This bowl holds four flavors. Remove one to add another.", true);
      return;
    }
    bowl.push(item);
    renderBowl();
    syncMixHash();
    setMessage("Added " + item.name + " (" + item.maker + "). " + bowl.length + " of 4.");
  }

  function removeFlavor(name) {
    bowl = bowl.filter(function (item) { return item.name !== name; });
    renderBowl();
    syncMixHash();
    setMessage("Removed " + name + ". " + bowl.length + " of 4.");
  }

  /* Shareable mix link: the current bowl is reflected in the URL hash
     (e.g. #hookah-build:LadyKiller,Blue%20Mist) via history.replaceState,
     so copying the address bar link restores the same selection on load.
     This is in addition to the existing "Copy My Mix" clipboard text feature. */
  function encodeMixHash() {
    if (!bowl.length) return "hookah-build";
    return "hookah-build:" + encodeURIComponent(bowl.map(function (i) { return i.name; }).join(","));
  }

  function syncMixHash() {
    if (!history.replaceState) return;
    var hash = "#" + encodeMixHash();
    if (location.hash !== hash) history.replaceState(null, "", hash);
  }

  function applyMixFromHash(raw) {
    var colon = raw.indexOf(":");
    if (colon === -1) return;
    var payload = raw.slice(colon + 1);
    if (!payload) return;
    payload.split(",").forEach(function (name) {
      name = name.trim();
      if (!name || bowl.length >= MAX_FLAVORS) return;
      if (bowl.some(function (f) { return f.name === name; })) return;
      var match = catalog.filter(function (c) { return c.name === name; })[0];
      if (match) bowl.push(match);
    });
    renderBowl();
    renderFlavorButtons();
  }

  function renderFlavorButtons() {
    var grid = $("#flavor-grid");
    var empty = $("#flavor-empty");
    if (!grid || !empty) return;
    var q = ($("#flavor-search") && $("#flavor-search").value || "").trim().toLowerCase();
    grid.replaceChildren();
    var shown = catalog.filter(function (item) {
      var groupOk = activeGroup === "all" || item.group === activeGroup;
      var blob = (item.name + " " + item.maker).toLowerCase();
      return groupOk && (!q || blob.indexOf(q) !== -1);
    });
    if (activeGroup === "starbuzz") {
      empty.hidden = false;
      empty.textContent = "Starbuzz is carried at the lounge. Individual flavors were not published, so they cannot be added here. Ask your server which tin is open, then build the rest of the mix.";
      return;
    }
    if (!shown.length) {
      empty.hidden = false;
      empty.textContent = "No published flavor matches that filter.";
      return;
    }
    empty.hidden = true;
    shown.forEach(function (item) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "flavor-btn";
      btn.setAttribute("data-name", item.name);
      btn.setAttribute("aria-pressed", bowl.some(function (f) { return f.name === item.name; }) ? "true" : "false");
      var name = document.createElement("span");
      name.className = "flavor-name";
      name.textContent = item.name;
      var maker = document.createElement("span");
      maker.className = "flavor-maker";
      maker.textContent = item.maker;
      btn.appendChild(name);
      btn.appendChild(maker);
      btn.addEventListener("click", function () { addFlavor(item); });
      grid.appendChild(btn);
    });
  }

  function initBuilder() {
    readCatalog();
    $all(".filter-chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        activeGroup = chip.getAttribute("data-group");
        $all(".filter-chip").forEach(function (c) {
          c.setAttribute("aria-pressed", c === chip ? "true" : "false");
        });
        renderFlavorButtons();
      });
    });
    var search = $("#flavor-search");
    if (search) search.addEventListener("input", renderFlavorButtons);
    var clear = $("#bowl-clear");
    if (clear) {
      clear.addEventListener("click", function () {
        if (!bowl.length) {
          setMessage("The bowl is already empty.");
          return;
        }
        bowl = [];
        renderBowl();
        syncMixHash();
        setMessage("Bowl cleared.");
      });
    }
    var copy = $("#bowl-copy");
    if (copy) {
      copy.addEventListener("click", function () {
        if (!bowl.length) {
          setMessage("Add at least one flavor, then copy the mix for your server.");
          return;
        }
        var text = mixText();
        var fallback = $("#mix-fallback");
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            if (fallback) fallback.hidden = true;
            setMessage("Mix copied. Show it to your server.");
          }).catch(function () {
            if (!fallback) return;
            fallback.hidden = false;
            fallback.value = text;
            fallback.focus();
            fallback.select();
            setMessage("Clipboard is unavailable. The mix is selected below — copy it from there.");
          });
        } else if (fallback) {
          fallback.hidden = false;
          fallback.value = text;
          fallback.focus();
          fallback.select();
          setMessage("The mix is selected below. Copy it and show your server.");
        }
      });
    }
    renderFlavorButtons();
    renderBowl();
  }

  function fieldError(id, message) {
    var field = document.getElementById(id);
    if (!field) return;
    var wrap = field.closest(".field, .check, .choice-row");
    if (wrap) wrap.classList.toggle("invalid", !!message);
    var err = document.getElementById(id + "-error");
    if (err) err.textContent = message || "";
  }

  function clearErrors(form) {
    $all(".field, .check, .choice-row", form).forEach(function (el) { el.classList.remove("invalid"); });
    $all(".error", form).forEach(function (el) { el.textContent = ""; });
  }

  function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }

  function validPhone(v) {
    var digits = v.replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 15;
  }

  function showSummary(formId, summaryId, rows, headingFocus) {
    var form = document.getElementById(formId);
    var summary = document.getElementById(summaryId);
    var dl = summary.querySelector("dl");
    dl.replaceChildren();
    rows.forEach(function (row) {
      var dt = document.createElement("dt");
      dt.textContent = row[0];
      var dd = document.createElement("dd");
      dd.textContent = row[1];
      dl.appendChild(dt);
      dl.appendChild(dd);
    });
    form.hidden = true;
    summary.hidden = false;
    var h = summary.querySelector("h3");
    if (h) {
      if (!h.hasAttribute("tabindex")) h.setAttribute("tabindex", "-1");
      h.focus();
    }
  }

  function initReserve() {
    var form = $("#reserve-form");
    if (!form) return;
    var date = $("#reserve-date");
    if (date) date.min = todayIso();
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      clearErrors(form);
      var data = {
        date: $("#reserve-date").value,
        time: $("#reserve-time").value,
        party: $("#reserve-party").value,
        zone: $("#reserve-zone").value,
        name: $("#reserve-name").value.trim(),
        phone: $("#reserve-phone").value.trim(),
        email: $("#reserve-email").value.trim(),
        notes: $("#reserve-notes").value.trim(),
        age: $("#reserve-age").checked
      };
      var ok = true;
      if (!data.date) { fieldError("reserve-date", "Choose a date."); ok = false; }
      else if (data.date < todayIso()) { fieldError("reserve-date", "Choose today or a future date in Orlando."); ok = false; }
      if (!data.time) { fieldError("reserve-time", "Choose an arrival time between 5:00 PM and 1:30 AM."); ok = false; }
      else if (data.date === todayIso()) {
        var now = nyParts();
        var hm = pad(now.hour) + ":" + pad(now.minute);
        if (data.time <= hm) {
          fieldError("reserve-time", "That time has already passed in Orlando.");
          ok = false;
        }
      }
      if (!data.party) { fieldError("reserve-party", "Choose a party size."); ok = false; }
      if (!data.zone) { fieldError("reserve-zone", "Choose a seating preference."); ok = false; }
      if (data.name.length < 2) { fieldError("reserve-name", "Enter the name for the table."); ok = false; }
      if (!validPhone(data.phone)) { fieldError("reserve-phone", "Enter a phone number with at least 10 digits."); ok = false; }
      if (!validEmail(data.email)) { fieldError("reserve-email", "Enter a valid email address."); ok = false; }
      if (!data.age) { fieldError("reserve-age", "Confirm that every guest is 21 or older and will bring a valid ID."); ok = false; }
      if (!ok) {
        var first = form.querySelector(".invalid input, .invalid select, .invalid textarea");
        if (first) first.focus();
        return;
      }
      var timeLabel = $("#reserve-time").selectedOptions[0].textContent;
      var zoneLabel = $("#reserve-zone").selectedOptions[0].textContent;
      var ref = "CL-" + data.date.replace(/-/g, "").slice(2) + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
      showSummary("reserve-form", "reserve-summary", [
        ["Status", "Draft request only. Nothing was sent. No table is held."],
        ["Draft reference", ref + " (this page only — refreshing clears it)"],
        ["Date", formatIso(data.date)],
        ["Arrival", timeLabel],
        ["Party", data.party],
        ["Seating preference", zoneLabel],
        ["Name", data.name],
        ["Phone", data.phone],
        ["Email", data.email],
        ["Notes", data.notes || "None"],
        ["21+ ID", "Confirmed for this draft"]
      ]);
    });
    var revise = $("#reserve-revise");
    if (revise) {
      revise.addEventListener("click", function () {
        $("#reserve-summary").hidden = true;
        form.hidden = false;
        $("#reserve-name").focus();
      });
    }
    var reset = $("#reserve-reset");
    if (reset) {
      reset.addEventListener("click", function () {
        form.reset();
        if (date) date.min = todayIso();
        clearErrors(form);
        $("#reserve-summary").hidden = true;
        form.hidden = false;
      });
    }
  }

  function initCatering() {
    var form = $("#catering-form");
    if (!form) return;
    var date = $("#cater-date");
    if (date) date.min = todayIso();
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      clearErrors(form);
      var place = form.querySelector('input[name="place"]:checked');
      var data = {
        date: $("#cater-date").value,
        guests: $("#cater-guests").value.trim(),
        place: place ? place.value : "",
        hookahs: $("#cater-hookahs").value.trim(),
        flavors: $("#cater-flavors").value.trim(),
        service: $("#cater-service").value.trim(),
        name: $("#cater-name").value.trim(),
        phone: $("#cater-phone").value.trim(),
        email: $("#cater-email").value.trim(),
        age: $("#cater-age").checked
      };
      var ok = true;
      if (!data.date) { fieldError("cater-date", "Choose an event date."); ok = false; }
      else if (data.date < todayIso()) { fieldError("cater-date", "Choose today or a future date."); ok = false; }
      var guests = Number(data.guests);
      if (!data.guests || !Number.isInteger(guests) || guests < 1 || guests > 300) {
        fieldError("cater-guests", "Enter a guest count from 1 to 300.");
        ok = false;
      }
      if (!data.place) { fieldError("cater-place", "Choose in-lounge or off-site."); ok = false; }
      var hookahs = Number(data.hookahs);
      if (data.hookahs === "" || !Number.isInteger(hookahs) || hookahs < 0 || hookahs > 200) {
        fieldError("cater-hookahs", "Enter a hookah count from 0 to 200.");
        ok = false;
      }
      if (data.flavors.length < 3) { fieldError("cater-flavors", "Describe the flavors, or write that the host may choose."); ok = false; }
      if (data.service.length < 3) { fieldError("cater-service", "Describe beverage or catering needs, or write none."); ok = false; }
      if (data.name.length < 2) { fieldError("cater-name", "Enter a contact name."); ok = false; }
      if (!validPhone(data.phone)) { fieldError("cater-phone", "Enter a phone number with at least 10 digits."); ok = false; }
      if (!validEmail(data.email)) { fieldError("cater-email", "Enter a valid email address."); ok = false; }
      if (!data.age) { fieldError("cater-age", "Acknowledge the 21+ policy, including any private-event exception."); ok = false; }
      if (!ok) {
        var first = form.querySelector(".invalid input, .invalid select, .invalid textarea");
        if (first) first.focus();
        return;
      }
      var placeLabel = place.parentElement.querySelector("span").textContent.trim();
      var ref = "EV-" + data.date.replace(/-/g, "").slice(2) + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
      showSummary("catering-form", "catering-summary", [
        ["Status", "Draft inquiry only. Nothing was sent. No event is booked."],
        ["Draft reference", ref + " (this page only — refreshing clears it)"],
        ["Event date", formatIso(data.date)],
        ["Guests", String(guests)],
        ["Location", placeLabel],
        ["Hookah count", String(hookahs)],
        ["Flavors", data.flavors],
        ["Beverage and catering", data.service],
        ["Contact", data.name],
        ["Phone", data.phone],
        ["Email", data.email],
        ["Age policy", "Acknowledged for this draft"]
      ]);
    });
    var revise = $("#catering-revise");
    if (revise) {
      revise.addEventListener("click", function () {
        $("#catering-summary").hidden = true;
        form.hidden = false;
        $("#cater-name").focus();
      });
    }
  }

  var moods = [
    {
      title: "Threshold",
      chapter: "Arrival",
      text: "Low light and the first coal. Conversation can still find a seat. This is a draft mood for the house playlist, not a published track."
    },
    {
      title: "Lotus Hour",
      chapter: "The room",
      text: "A mid-evening pace for tables that are staying. Draft atmosphere only — swap in the real playlist when management has one."
    },
    {
      title: "Second Coal",
      chapter: "Later",
      text: "The bowl is repacked and the room settles. A visual preview of tempo, with no audio file loaded on this page."
    },
    {
      title: "Cartouche",
      chapter: "Close",
      text: "Late seating toward the 2:00 AM close. A closing mood for the draft sequence, ready to be replaced by the house playlist."
    }
  ];
  var moodIndex = 0;
  var playing = false;

  function renderMood() {
    var mood = moods[moodIndex];
    $("#mood-chapter").textContent = mood.chapter;
    $("#mood-title").textContent = mood.title;
    $("#mood-text").textContent = mood.text;
    $all(".mood-btn").forEach(function (btn, i) {
      btn.setAttribute("aria-pressed", i === moodIndex ? "true" : "false");
    });
  }

  function initPlaylist() {
    var list = $("#mood-list");
    if (!list) return;
    moods.forEach(function (mood, i) {
      var li = document.createElement("li");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mood-btn";
      btn.setAttribute("aria-pressed", i === 0 ? "true" : "false");
      btn.appendChild(document.createTextNode(mood.chapter + " — " + mood.title));
      var span = document.createElement("span");
      span.textContent = mood.text;
      btn.appendChild(span);
      btn.addEventListener("click", function () {
        moodIndex = i;
        renderMood();
      });
      li.appendChild(btn);
      list.appendChild(li);
    });
    renderMood();
    var play = $("#mood-play");
    var now = $("#now-playing");
    play.addEventListener("click", function () {
      playing = !playing;
      now.classList.toggle("is-playing", playing);
      play.setAttribute("aria-pressed", playing ? "true" : "false");
      play.textContent = playing ? "Pause visual preview" : "Play visual preview";
    });
    $("#mood-prev").addEventListener("click", function () {
      moodIndex = (moodIndex - 1 + moods.length) % moods.length;
      renderMood();
    });
    $("#mood-next").addEventListener("click", function () {
      moodIndex = (moodIndex + 1) % moods.length;
      renderMood();
    });

    var snippets = {
      spotify: '<iframe style="border-radius:12px" src="PASTE_SPOTIFY_EMBED_URL" width="100%" height="152" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" title="Cleopatra Hookah Lounge on Spotify"></iframe>',
      apple: '<iframe allow="autoplay *; encrypted-media *;" frameborder="0" height="175" style="width:100%;overflow:hidden;border-radius:12px;" src="PASTE_APPLE_MUSIC_EMBED_URL" title="Cleopatra Hookah Lounge on Apple Music"></iframe>'
    };
    $all("[data-copy-embed]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-copy-embed");
        var text = snippets[key];
        var note = $("#embed-note");
        function done(msg) { if (note) note.textContent = msg; }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            done("Copied the " + key + " embed snippet. Replace PASTE_… with the live playlist URL before publishing.");
          }).catch(function () {
            done(text);
          });
        } else {
          done(text);
        }
      });
    });
  }

  var calYear = 0;
  var calMonth = 0;

  function eventCards() { return $all(".event-card"); }

  function renderCalendar() {
    var label = $("#cal-label");
    var grid = $("#cal-grid");
    if (!label || !grid) return;
    var title = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(new Date(calYear, calMonth, 1));
    label.textContent = title;
    grid.replaceChildren();
    ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach(function (d) {
      var el = document.createElement("div");
      el.className = "dow";
      el.textContent = d;
      grid.appendChild(el);
    });
    var first = new Date(calYear, calMonth, 1).getDay();
    var days = new Date(calYear, calMonth + 1, 0).getDate();
    var today = todayIso();
    for (var i = 0; i < first; i += 1) {
      var blank = document.createElement("span");
      blank.className = "cal-day is-muted";
      blank.setAttribute("aria-hidden", "true");
      grid.appendChild(blank);
    }
    for (var day = 1; day <= days; day += 1) {
      var iso = calYear + "-" + pad(calMonth + 1) + "-" + pad(day);
      var matches = eventCards().filter(function (card) { return card.getAttribute("data-date") === iso; });
      var cell;
      if (matches.length) {
        cell = document.createElement("button");
        cell.type = "button";
        cell.className = "cal-day is-event";
        var names = matches.map(function (card) { return card.getAttribute("data-title"); }).join(", ");
        cell.setAttribute("aria-label", formatIso(iso) + ", " + names + ", draft template");
        cell.addEventListener("click", (function (card) {
          return function () { openModal(card); };
        })(matches[0]));
      } else {
        cell = document.createElement("span");
        cell.className = "cal-day";
      }
      if (iso === today) cell.classList.add("is-today");
      cell.textContent = String(day);
      grid.appendChild(cell);
    }
  }

  function shiftMonth(delta) {
    calMonth += delta;
    if (calMonth < 0) { calMonth = 11; calYear -= 1; }
    if (calMonth > 11) { calMonth = 0; calYear += 1; }
    renderCalendar();
  }

  function setInert(on) {
    ["site-header", "welcome", "hookah", "drinks", "reserve", "private", "playlist", "cigars", "events", "faq", "site-footer"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.inert = on;
    });
  }

  function focusable(root) {
    return $all("a[href], button:not([disabled]), textarea, input, select, [tabindex]", root).filter(function (el) {
      return !el.hasAttribute("disabled") && el.getAttribute("tabindex") !== "-1" && el.offsetParent !== null;
    });
  }

  function openModal(card) {
    var modal = $("#event-modal");
    var flyerHost = $("#modal-flyer");
    var copyHost = $("#modal-copy");
    if (!modal || !card) return;
    lastFocus = document.activeElement;
    var accent = card.getAttribute("data-accent") || "gold";
    flyerHost.replaceChildren();
    var flyer = document.createElement("div");
    flyer.className = "flyer";
    flyer.setAttribute("data-accent", accent);
    flyer.innerHTML =
      '<svg class="flyer-frame" viewBox="0 0 320 520" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="M160 16 C160 16 28 120 28 230 V490 H292 V230 C292 120 160 16 160 16 Z" fill="none" stroke="#E8D5A3" stroke-width="1.4"/>' +
      '<path d="M160 36 C160 36 44 132 44 232 V474 H276 V232 C276 132 160 36 160 36 Z" fill="none" stroke="#6C9CB2" stroke-width="0.7"/>' +
      '<path d="M160 78 C152 96 148 112 160 128 C172 112 168 96 160 78 Z" fill="none" stroke="#E8D5A3" stroke-width="1"/>' +
      '<path d="M160 128 C140 112 124 100 128 86" fill="none" stroke="#E8D5A3" stroke-width="0.8"/>' +
      '<path d="M160 128 C180 112 196 100 192 86" fill="none" stroke="#E8D5A3" stroke-width="0.8"/>' +
      "</svg>";
    var inner = document.createElement("div");
    inner.className = "flyer-inner";
    function line(tag, className, text) {
      var el = document.createElement(tag);
      el.className = className;
      el.textContent = text;
      return el;
    }
    var titleText = card.getAttribute("data-title") || "Event";
    var dialogTitle = $("#modal-title");
    if (dialogTitle) dialogTitle.textContent = titleText;
    inner.appendChild(line("p", "flyer-kicker", "Draft template"));
    inner.appendChild(line("p", "flyer-brand", "Cleopatra Hookah Lounge"));
    inner.appendChild(line("p", "flyer-title", titleText));
    inner.appendChild(line("p", "flyer-when", card.getAttribute("data-date-label") || ""));
    inner.appendChild(line("p", "flyer-when", card.getAttribute("data-time") || ""));
    inner.appendChild(line("p", "flyer-dress", "21+ · Valid ID"));
    inner.appendChild(line("p", "flyer-dress", "Tasteful lounge attire"));
    inner.appendChild(line("p", "flyer-place", "7733 Turkey Lake Rd"));
    inner.appendChild(line("p", "flyer-place", "Dr. Phillips · Orlando"));
    flyer.appendChild(inner);
    flyerHost.appendChild(flyer);

    copyHost.replaceChildren();
    var source = card.querySelector(".event-copy");
    if (source) {
      var clone = source.cloneNode(true);
      $all("[id]", clone).forEach(function (n) { n.removeAttribute("id"); });
      copyHost.appendChild(clone);
    }
    modal.hidden = false;
    document.body.classList.add("modal-open");
    setInert(true);
    var close = $("#modal-close");
    if (close) close.focus();
  }

  function closeModal() {
    var modal = $("#event-modal");
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove("modal-open");
    setInert(false);
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
  }

  function initCalendar() {
    var now = nyParts();
    calYear = now.year;
    calMonth = now.month - 1;
    renderCalendar();
    $("#cal-prev").addEventListener("click", function () { shiftMonth(-1); });
    $("#cal-next").addEventListener("click", function () { shiftMonth(1); });
    $all(".event-open").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openModal(btn.closest(".event-card"));
      });
    });
    var modal = $("#event-modal");
    modal.addEventListener("click", function (e) {
      if (e.target === modal) closeModal();
    });
    $("#modal-close").addEventListener("click", closeModal);
    document.addEventListener("keydown", function (e) {
      if (modal.hidden) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeModal();
        return;
      }
      if (e.key !== "Tab") return;
      var items = focusable(modal);
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
  }

  /* Add-to-calendar: client-side .ics download, no backend. */
  function parseClockToMinutes(str) {
    var m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec((str || "").trim());
    if (!m) return null;
    var h = Number(m[1]) % 12;
    if (/pm/i.test(m[3])) h += 12;
    return h * 60 + Number(m[2]);
  }

  function icsLocalStamp(dateIso, minutes, dayOffset) {
    var bits = dateIso.split("-").map(Number);
    var d = new Date(bits[0], bits[1] - 1, bits[2] + (dayOffset || 0));
    var hh = Math.floor(minutes / 60);
    var mm = minutes % 60;
    return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "T" + pad(hh) + pad(mm) + "00";
  }

  function downloadIcsForCard(card) {
    var dateIso = card.getAttribute("data-date");
    var timeRange = card.getAttribute("data-time") || "";
    var title = card.getAttribute("data-title") || "Cleopatra Hookah Lounge event";
    if (!dateIso) return;
    var parts = timeRange.split(/[\u2013-]/).map(function (s) { return s.trim(); }).filter(Boolean);
    var startMin = parseClockToMinutes(parts[0]);
    var endMin = parts.length > 1 ? parseClockToMinutes(parts[1]) : null;
    if (startMin == null) startMin = 21 * 60;
    var endDayOffset = (endMin != null && endMin <= startMin) ? 1 : 0;
    var dtStart = icsLocalStamp(dateIso, startMin, 0);
    var dtEnd = endMin != null ? icsLocalStamp(dateIso, endMin, endDayOffset) : icsLocalStamp(dateIso, startMin + 120, 0);
    var dtStamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    var uid = "cleopatra-" + dateIso + "-" + title.replace(/\W+/g, "-").toLowerCase() + "@draft.local";
    function esc(text) { return String(text).replace(/([,;])/g, "\\$1"); }
    var lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Cleopatra Hookah Lounge//Draft Site//EN",
      "BEGIN:VEVENT",
      "UID:" + uid,
      "DTSTAMP:" + dtStamp,
      "DTSTART:" + dtStart,
      "DTEND:" + dtEnd,
      "SUMMARY:" + esc(title) + " (draft, not a confirmed event)",
      "DESCRIPTION:" + esc("Draft flyer template from Cleopatra Hookah Lounge's draft website. Not a confirmed lounge event. 21+ with valid ID."),
      "LOCATION:" + esc("7733 Turkey Lake Rd #7733C, Orlando, FL 32819"),
      "END:VEVENT",
      "END:VCALENDAR"
    ];
    var ics = lines.join("\r\n");
    var blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "cleopatra-hookah-" + dateIso + ".ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function initIcs() {
    $all("[data-ics]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var card = btn.closest(".event-card");
        if (card) downloadIcsForCard(card);
      });
    });
  }

  /* Subtle scroll-reveal; fully disabled under prefers-reduced-motion.
     threshold must stay 0 (not a fraction like 0.12): several targets here
     (cocktail-grid, beer-grid, package-grid, cigar-grid, event-list, faq) are
     full card grids that stack into a single tall column on narrow mobile
     widths, well over 7000px tall in some cases. A percentage threshold
     requires that fraction of the TARGET's own height to be on screen at
     once, and a target taller than viewportHeight / threshold can never
     reach that ratio (max visible ratio while scrolling through the middle
     of a too-tall element is just viewportHeight / targetHeight), so it
     would stay opacity:0 forever, which is exactly the permanent blank
     section the owner reported under Specialty Cocktails. threshold:0 fires
     as soon as any part of the target enters the (rootMargin-adjusted)
     viewport, which works regardless of how tall the target is. */
  function initReveal() {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) return;
    var targets = $all(".section-head, .stat-grid, .blend-grid, .brand-grid, .cocktail-grid, .package-grid, .cigar-grid, .beer-grid, .event-list, .faq, .builder");
    if (!targets.length) return;
    targets.forEach(function (el) { el.classList.add("reveal"); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0, rootMargin: "0px 0px -8% 0px" });
    targets.forEach(function (el) { io.observe(el); });
  }

  /* 21+ age gate, sessionStorage so it does not reshow every page in the session. */
  function initAgeGate() {
    var gate = $("#age-gate");
    if (!gate) return;
    var KEY = "cleopatra_age_gate_ok";
    var already = false;
    try { already = sessionStorage.getItem(KEY) === "yes"; } catch (err) { already = false; }
    if (already) return;
    var yes = $("#age-gate-yes");
    var no = $("#age-gate-no");
    var blocked = $("#age-gate-blocked");
    gate.hidden = false;
    document.body.classList.add("age-gate-open");
    if (yes) yes.focus();
    function trap(e) {
      if (e.key !== "Tab") return;
      var items = focusable(gate);
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", trap);
    if (yes) {
      yes.addEventListener("click", function () {
        try { sessionStorage.setItem(KEY, "yes"); } catch (err) { /* private mode: gate reshows next load */ }
        gate.hidden = true;
        document.body.classList.remove("age-gate-open");
        document.removeEventListener("keydown", trap);
      });
    }
    if (no) {
      no.addEventListener("click", function () {
        no.hidden = true;
        if (yes) yes.hidden = true;
        if (blocked) blocked.hidden = false;
      });
    }
  }

  function initFaq() {
    $all(".faq-q").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var expanded = btn.getAttribute("aria-expanded") === "true";
        $all(".faq-q").forEach(function (other) {
          other.setAttribute("aria-expanded", "false");
          var panel = document.getElementById(other.getAttribute("aria-controls"));
          if (panel) panel.hidden = true;
        });
        if (!expanded) {
          btn.setAttribute("aria-expanded", "true");
          var open = document.getElementById(btn.getAttribute("aria-controls"));
          if (open) open.hidden = false;
        }
      });
    });
  }

  function init() {
    initAgeGate();
    initNav();
    initSpy();
    initViews();
    initBuilder();
    populateReserveHookahSelect();
    initReserve();
    initCatering();
    initPlaylist();
    initCalendar();
    initIcs();
    initFaq();
    initReveal();
    window.addEventListener("hashchange", applyHash);
    if (location.hash) applyHash();
    else setCurrent("welcome");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
