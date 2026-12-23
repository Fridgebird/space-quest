const $ = (id) => document.getElementById(id);
const LOGGED_ON_KEY = "quest-logged-on:" + GAME_ID;
const RESET_KEY = "quest-reset:" + GAME_ID;
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  remove(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let cleared = {};
let raised = {}; // standby alerts that have been raised
let warped = false;
let firstLoad = true;
let openAlert = null;
let stopTyping = null;

// Status lights in the header: they change slowly and never strobe.
const leds = Array.from({ length: 16 }, () => $("blinks").appendChild(document.createElement("i")));
const shuffleLed = (l) => { const r = Math.random(); l.className = r < .35 ? "a" : r < .55 ? "g" : ""; };
leds.forEach(shuffleLed);
if (!reducedMotion) setInterval(() => shuffleLed(leds[Math.floor(Math.random() * leds.length)]), 1400);

// Static screens
$("endTitle").textContent = ENDING.title;
$("endBody").textContent = ENDING.text;

const make = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

// The party photo for the final screen. It's kept on this tablet only (never uploaded):
// open the game with ?photo on the end of the address to choose or remove it.
const PHOTO_KEY = "quest-photo:" + GAME_ID;
function showEndPhoto() {
  const src = store.get(PHOTO_KEY) || ENDING.photo || "";
  const photo = $("endPhoto");
  photo.hidden = !src;
  if (src) photo.src = src; else photo.removeAttribute("src");
  $("endFinal").classList.toggle("has-photo", !!src);
}
showEndPhoto();
if (new URLSearchParams(location.search).has("photo")) {
  const panel = make("div", "photo-setup");
  panel.append(make("h2", null, "Party photo"),
    make("p", null, "Shown on the final screen after the warp. It stays on this tablet only and is never uploaded."));
  const preview = make("img");
  const pick = make("input");
  pick.type = "file"; pick.accept = "image/*";
  const msg = make("p", "photo-msg");
  const remove = make("button", "key", "Remove photo");
  const done = make("button", "btn", "Done");
  const refresh = () => {
    const src = store.get(PHOTO_KEY);
    preview.hidden = !src;
    if (src) preview.src = src;
    remove.hidden = !src;
    showEndPhoto();
  };
  // Shrink the picture so it fits in the tablet's storage.
  pick.addEventListener("change", () => {
    const file = pick.files && pick.files[0];
    if (!file) return;
    msg.textContent = "Saving…";
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      try {
        localStorage.setItem(PHOTO_KEY, c.toDataURL("image/jpeg", .85));
        msg.textContent = "✓ Saved on this tablet.";
      } catch (e) {
        msg.textContent = "⚠ Too big to save. Try a smaller photo.";
      }
      refresh();
    };
    img.onerror = () => { msg.textContent = "⚠ Couldn't read that picture."; };
    img.src = URL.createObjectURL(file);
  });
  remove.addEventListener("click", () => { store.remove(PHOTO_KEY); msg.textContent = "Photo removed."; refresh(); });
  done.addEventListener("click", () => { location.href = location.pathname; });
  const row = make("div", "photo-actions");
  row.append(remove, done);
  panel.append(preview, pick, msg, row);
  document.body.appendChild(panel);
  refresh();
}

// Ship and crew names come from Mission Control (state.names); until then the
// placeholders in config.js are shown.
let namesShown = null;
function renderNames(names, enlisted, candidate) {
  const key = JSON.stringify([names || null, !!enlisted, candidate || ""]);
  if (key === namesShown) return;
  namesShown = key;
  const n = names || {};
  const ship = n.ship || SHIP.name;
  const shortName = (SHIP.shortPrefix ? SHIP.shortPrefix + " " : "") + ship;
  $("logonShip").textContent = shortName;
  $("headerShip").textContent = shortName;

  // Crew Manifest: a personnel file for each rank, listed alphabetically by name.
  // Optional ranks only appear when ticked as playing; the stowaway only once they've
  // passed the Star Corps exam.
  const files = $("crewFiles");
  files.innerHTML = "";
  const listed = CREW.filter((c) => (!c.optional || n.science) && (!c.stowaway || enlisted));
  // Crew take the pods in CREW order, skipping the one the stowaway used. The droid has none.
  let pod = 0;
  const entries = listed.map((c) => {
    if (!c.droid && !c.stowaway && ++pod === EMPTY_POD) pod++;
    const saved = (n.crew && n.crew[c.id]) || {};
    return { c, name: (c.stowaway && candidate) || saved.name || "", pod: c.stowaway ? EMPTY_POD : pod };
  });
  // Unnamed posts go last, in CREW order.
  entries.sort((a, b) => (!a.name - !b.name) || a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  entries.forEach(({ c, name, pod }) => {
    const file = make("article", "file" + (c.droid ? " droid" : ""));
    const rec = make("div", "rec");
    rec.append(
      make("span", null, "NAME: " + (name || "[Name]").toUpperCase()),
      make("span", null, "DUTY: " + c.role.toUpperCase()),
      make("span", "dim", "RANK: " + c.rank.toUpperCase()),
      make("span", "dim", "EMPLOYEE NO. " + c.staff),
      make("span", "dim", c.droid ? "STASIS POD: NONE" : "STASIS POD " + pod),
      make("span", "ok", c.droid ? "STATUS: ACTIVE" : c.stowaway ? "STATUS: ENLISTED" : "STATUS: REVIVED")
    );
    file.append(rec);
    files.appendChild(file);
  });

  // About the Ship: the ship's record, listed on the monitor like an old DOS screen.
  const humans = listed.filter((c) => !c.droid && !c.stowaway).length;
  const rows = [["Class", SHIP.type]].concat(SHIP.details, [
    ["Cargo", n.cargo || SHIP.cargo],
    ["Crew", humans + " in stasis + 1 service droid"]
  ]);
  const screen = make("div", "crt dos");
  screen.append(
    make("div", "dos-cmd", "C:\\JMC> TYPE SHIPREC.TXT"),
    make("div", "dos-owner", SHIP.owner || ""),
    make("div", "dos-name", ((SHIP.prefix ? SHIP.prefix + " " : "") + ship).toUpperCase())
  );
  const dl = make("dl", "dos-rows");
  rows.forEach(([label, value]) => dl.append(make("dt", null, String(label).toUpperCase()), make("dd", null, String(value).toUpperCase())));
  screen.append(dl, make("div", "dos-cmd caret", "C:\\JMC>"));
  const holder = $("shipPlate");
  holder.innerHTML = "";
  holder.appendChild(screen);
  if (SHIP.plateNote) {
    const note = make("div", "plate-note-row");
    note.appendChild(make("span", "plate-note", SHIP.plateNote));
    holder.appendChild(note);
  }
}
renderNames(null);

// Messages. Pass typeFirst to type out the first message.
function renderMessages(typeFirst) {
  if (stopTyping) stopTyping();
  const list = $("messageList");
  list.innerHTML = "";
  MESSAGES.forEach((m, i) => {
    const card = document.createElement("article");
    card.className = "card";
    const head = document.createElement("div");
    head.className = "msg-head";
    head.textContent = "From: " + m.from;
    const subject = document.createElement("div");
    subject.className = "msg-subject";
    subject.textContent = m.subject;
    const body = document.createElement("div");
    body.className = "msg-body";
    const paras = m.body.map((text) => {
      const p = document.createElement("p");
      p.textContent = text;
      body.appendChild(p);
      return p;
    });
    card.append(head, subject, body);
    if (i === 0) {
      const actions = document.createElement("div");
      actions.className = "msg-actions";
      const toAlerts = document.createElement("button");
      toAlerts.className = "key";
      toAlerts.textContent = "View alerts";
      toAlerts.addEventListener("click", () => showView("alerts"));
      actions.appendChild(toAlerts);
      if (typeFirst && !reducedMotion) typeOut(m.body, paras, actions);
      card.appendChild(actions);
    }
    list.appendChild(card);
  });
}

function typeOut(texts, paras, actions) {
  paras.forEach((p) => { p.textContent = ""; });
  const skip = document.createElement("button");
  skip.className = "key";
  skip.textContent = "Skip";
  actions.prepend(skip);
  let pi = 0, ci = 0;
  const finish = () => {
    clearInterval(timer);
    paras.forEach((p, i) => { p.textContent = texts[i]; p.classList.remove("caret"); });
    skip.remove();
    stopTyping = null;
  };
  const timer = setInterval(() => {
    if (pi >= paras.length) return finish();
    ci++;
    paras[pi].textContent = texts[pi].slice(0, ci);
    paras[pi].classList.add("caret");
    if (ci >= texts[pi].length) {
      paras[pi].classList.remove("caret");
      pi++; ci = 0;
    }
  }, 28);
  skip.addEventListener("click", finish);
  stopTyping = finish;
}

// Navigation
const navButtons = document.querySelectorAll("nav button");
navButtons.forEach((b) => b.addEventListener("click", () => { Sfx.click(); showView(b.dataset.view); }));
function showView(view) {
  const navView = view === "checklist" || view === "biosensors" || view === "bioscan" ? "alerts" : view;
  navButtons.forEach((b) => b.classList.toggle("active", b.dataset.view === navView));
  // A screen can be missing for a few minutes after an update, while the browser still has the old page.
  ["messages", "crew", "ship", "log", "corps", "alerts", "checklist", "biosensors", "bioscan"].forEach((v) => { if ($("view-" + v)) $("view-" + v).hidden = v !== view; });
  document.body.classList.toggle("wide-view", view === "checklist" || view === "biosensors");
  if (view === "biosensors") BioSensors.fit();
  window.scrollTo(0, 0);
}

function showConsole(firstTime) {
  $("logon").hidden = true;
  $("console").hidden = false;
  renderMessages(firstTime);
  showView("messages");
}
function showLogon() {
  clearDiag();
  if (stopTyping) stopTyping();
  $("console").hidden = true;
  $("logon").hidden = false;
}
if (store.get(LOGGED_ON_KEY)) showConsole(false);
$("logonBtn").addEventListener("click", () => {
  store.set(LOGGED_ON_KEY, "1");
  Sfx.init();
  Sfx.clunk();
  showConsole(true);
});

// Alerts: a board of lit status panels. Each alert is red until it's cleared; the other
// ship systems are always green, just for show. The rubber button beside a light shows
// its details on the monitor underneath.
const isAlert = (item) => ALERTS.indexOf(item) >= 0;
// A standby alert is an unlit light until it's raised (or you clear it anyway).
const onStandby = (a) => !!(a && a.standby && !raised[a.id] && !cleared[a.id]);
// An alert the crew have overridden stays on the board in amber, but no longer holds up the warp drive.
let overrides = {}, askOverride = false;
const isOverridden = (a) => !!(a && a.override && overrides[a.id] && !onStandby(a) && !cleared[a.id]);
const isActive = (a) => isAlert(a) && !onStandby(a) && !cleared[a.id] && !isOverridden(a);
// About to be raised automatically, a few seconds after the alert that sets it off is cleared.
const isPending = (a) => !!(a.raisedBy && cleared[a.raisedBy] && onStandby(a));
// The alert to decide on, if it's the only thing holding up the warp drive.
function overridable() {
  const active = ALERTS.filter(isActive);
  return active.length === 1 && active[0].override && !ALERTS.some(isPending) ? active[0] : null;
}
const titleOf = (item) => (onStandby(item) && item.standbyTitle) || (isAlert(item) && cleared[item.id] && item.clearedTitle) || item.title;
const boardItems = SYSTEMS.map((s) => (s.alert ? ALERTS.find((a) => a.id === s.alert) : s)).filter(Boolean);
ALERTS.forEach((a) => { if (boardItems.indexOf(a) < 0) boardItems.push(a); });
// The masking-tape note stuck on the board (ALERTS_NOTE in config.js).
if (window.ALERTS_NOTE) {
  const note = make("div", "board-note");
  note.appendChild(make("span", "plate-note", ALERTS_NOTE));
  document.querySelector("#view-alerts .board").prepend(note);
}
const lightEls = new Map();
let selected = null; // the light whose details are on the monitor
boardItems.forEach((item) => {
  const row = make("div", "light-row");
  const light = make("div", "ann", item.title);
  const btn = make("button", "w-rubber-btn");
  btn.type = "button";
  btn.setAttribute("aria-label", item.title + ": show details");
  btn.addEventListener("click", () => { Sfx.click(); selectItem(item); });
  row.append(light, btn);
  $("lights").appendChild(row);
  lightEls.set(item, { row, light });
});

function selectItem(item) {
  selected = item;
  // Pressing the button beside a klaxon alert silences it.
  if (item && item.klaxon) { store.set(ACK_KEY + item.id, "1"); updateKlaxon(); }
  openAlert = item && isAlert(item) ? item : null;
  lightEls.forEach((els, it) => els.row.classList.toggle("sel", it === item));
  $("codeError").textContent = "";
  $("codeInput").value = "";
  wireSelected = null;
  askOverride = false;
  renderDiag(true);
  // Bring the monitor into view if it's below the bottom of the screen.
  const box = $("diagScreen").getBoundingClientRect();
  if (item && box.bottom > innerHeight) window.scrollBy({ top: Math.min(box.bottom - innerHeight + 16, box.top - 8), behavior: reducedMotion ? "auto" : "smooth" });
}
const clearDiag = () => selectItem(null);

// The monitor: a DOS-style readout that types itself out when it changes.
const paras = (x) => (Array.isArray(x) ? x : x ? [x] : []);
let diagShown = null, diagTimer = null;
function renderDiag(fresh) {
  const item = selected, a = openAlert;
  const isCleared = a ? !!cleared[a.id] || onStandby(a) : true;
  const held = isOverridden(a), offer = !!a && overridable() === a;
  if (!offer) askOverride = false;
  let lines;
  if (!item) {
    const active = ALERTS.filter(isActive).length, over = ALERTS.filter(isOverridden).length;
    lines = [["dos-cmd", "C:\\JMC> STATUS"],
      ["", active ? active + (active === 1 ? " ALERT" : " ALERTS") + " ACTIVE. WARP DRIVE " + (coreDown() ? "OFFLINE." : "ON HOLD.")
        : ALERTS.some(isPending) ? "SCANNING SHIP. PLEASE WAIT."
        : over ? over + (over === 1 ? " ALERT" : " ALERTS") + " OVERRIDDEN. WARP DRIVE READY." : "ALL SYSTEMS NOMINAL. WARP DRIVE READY."],
      ["", "Press the button beside a light for details."]];
  } else if (onStandby(a)) {
    lines = [["dos-cmd", "C:\\JMC> DIAG " + titleOf(item).toUpperCase()], ["diag-status", "STATUS: STANDBY"]]
      .concat(paras(a.standbyText).map((t) => ["", t]));
  } else if (held) {
    lines = [["dos-cmd", "C:\\JMC> DIAG " + titleOf(item).toUpperCase()], ["diag-status", "STATUS: OVERRIDDEN"]]
      .concat(paras(a.override.doneText).map((t) => ["", t]));
  } else if (askOverride) {
    lines = [["dos-cmd", "C:\\JMC> OVERRIDE /FORCE"]]
      .concat(paras(a.override.warning).map((t, i) => [i === 1 ? "diag-status bad" : "", t]));
  } else {
    lines = [["dos-cmd", "C:\\JMC> DIAG " + titleOf(item).toUpperCase()],
      ["diag-status" + (a && !isCleared ? " bad" : ""), "STATUS: " + (a && !isCleared ? "*** ALERT ***" : "NOMINAL")]]
      .concat((a ? (isCleared ? paras(a.clearedText) : paras(a.instructions || a.description)) : paras(item.text)).map((t) => ["", t]));
    if (offer) lines.push(["", a.override.offer]);
  }
  const key = JSON.stringify(lines);
  if (fresh || key !== diagShown) showLines(lines, diagShown !== null && !reducedMotion);
  diagShown = key;
  // The bio-scan stays available after the cure, so they can check the patient.
  $("openControls").hidden = !(a && ((a.checklist || a.biosensors) && !isCleared || a.bioscan && !onStandby(a)));
  if (a) $("openControls").textContent = a.bioscan ? "Run bio-scan" : a.biosensors ? "Run diagnostic" : "Open warp core controls";
  $("codeForm").hidden = !(a && a.code && !isCleared);
  $("overridePanel").hidden = !(offer || held);
  if (offer || held) {
    $("overrideBtn").textContent = held ? a.override.withdraw : askOverride ? a.override.confirm : a.override.button;
    $("overrideBtn").className = held ? "key" : askOverride ? "btn danger" : "btn";
    $("overrideBack").hidden = !askOverride;
  }
  renderWiring(a, isCleared);
}
function showLines(lines, type) {
  clearInterval(diagTimer);
  const screen = $("diagScreen");
  screen.innerHTML = "";
  const nodes = lines.map(([cls, text]) => screen.appendChild(make("p", cls || null, type ? "" : text)));
  const prompt = screen.appendChild(make("p", "dos-cmd caret", "C:\\JMC>"));
  if (!type) return;
  prompt.hidden = true;
  let li = 0, ci = 0;
  diagTimer = setInterval(() => {
    for (let k = 0; k < 3; k++) {
      if (li >= lines.length) { clearInterval(diagTimer); prompt.hidden = false; return; }
      ci++;
      nodes[li].textContent = lines[li][1].slice(0, ci);
      if (ci >= lines[li][1].length) { li++; ci = 0; }
    }
  }, 16);
}

// The warp core start-up checklist has its own screen of controls.
const checklistAlert = ALERTS.find((a) => a.checklist);
if (checklistAlert) {
  $("checklistTitle").textContent = window.CONTROLS_TITLE || checklistAlert.title;
  Checklist.mount($("checklistRoot"), () => {
    GameState.setCleared(checklistAlert.id, true).catch(() => {
      $("status").textContent = "⚠ Could not reach the database";
    });
  });
}
$("openControls").addEventListener("click", () => {
  Sfx.click();
  showView(!openAlert ? "checklist" : openAlert.bioscan ? "bioscan" : openAlert.biosensors ? "biosensors" : "checklist");
});

// Overriding an alert takes two presses: the first shows the warning, the second does it.
$("overrideBtn").addEventListener("click", () => {
  const a = openAlert, held = isOverridden(a);
  if (!held && overridable() !== a) return;
  if (!held && !askOverride) { Sfx.buzz(); askOverride = true; renderDiag(true); return; }
  Sfx.clunk();
  askOverride = false;
  GameState.setOverride(a.id, !held).catch(() => { $("status").textContent = "⚠ Could not reach the database"; });
});
$("overrideBack").addEventListener("click", () => { Sfx.click(); askOverride = false; renderDiag(true); });

// The medical bio-scan, for the pathogen alert.
const scanAlert = $("scanRoot") ? ALERTS.find((a) => a.bioscan) : null;
if (scanAlert) BioScan.mount($("scanRoot"));
if ($("scanBack")) $("scanBack").addEventListener("click", () => showView("alerts"));

// The bio sensors diagnostic has its own screen: a stereogram core dump and a command line.
const bioAlert = $("bioRoot") ? ALERTS.find((a) => a.biosensors) : null;
if (bioAlert) {
  BioSensors.mount($("bioRoot"), () => {
    GameState.setCleared(bioAlert.id, true).catch(() => {
      $("status").textContent = "⚠ Could not reach the database";
    });
  });
}
if ($("bioBack")) $("bioBack").addEventListener("click", () => showView("alerts"));
$("checklistBack").addEventListener("click", () => showView("alerts"));

// Star Corps terminal. Passing the exam clears the stowaway alert, and the stowaway joins
// the crew manifest.
if ($("corpsRoot")) {
  StarCorps.mount($("corpsRoot"), () => {
    GameState.setExamPassed(true)
      .then(() => EXAM.clears && GameState.setCleared(EXAM.clears, true))
      .catch(() => { $("status").textContent = "⚠ Could not reach the database"; });
  });
}

// The Ship's Log, locked with the Klatchian cipher until the crew solve it.
Cipher.mount($("logRoot"), () => {
  GameState.setUnlocked("log", true).catch(() => {
    $("status").textContent = "⚠ Could not reach the database";
  });
});

// Wiring puzzle: plugs round a dial, like a clock face. Tap a plug, then another, to run a
// wire between them; tap a connected plug to unplug its wire (and pick that end up).
const wiring = {}; // alertId -> { plug: otherPlug }, both ways round
let wireSelected = null;
// One colour per plug: a wire takes the colour of its lower-numbered plug, so adding or
// moving one wire never recolours the others.
const WIRE_COLOURS = ["#ff5d73", "#ffd166", "#4be3a0", "#5ee7ff", "#b89cff", "#ff9f43", "#f78fb3", "#a3e635", "#ffffff", "#e879f9", "#38bdf8", "#facc15"];
const C = 200, RING = 150;
const plugAt = (n, total, r) => {
  const ang = (n / total) * 2 * Math.PI - Math.PI / 2; // plug `total` sits at the top
  return [C + r * Math.cos(ang), C + r * Math.sin(ang)];
};
const unplug = (links, p) => { const q = links[p]; if (q != null) { delete links[q]; delete links[p]; } };

function renderWiring(a, isCleared) {
  $("wirePanel").hidden = !(a && a.wiring);
  if (!a || !a.wiring) return;
  $("wirePanel").classList.toggle("done", isCleared);
  const w = a.wiring, N = w.plugs;
  let links = wiring[a.id] = wiring[a.id] || {};
  if (isCleared) { links = {}; w.solution.forEach(([p, q]) => { links[p] = q; links[q] = p; }); }
  let svg = '<defs><radialGradient id="coreGlow"><stop offset="0" stop-color="#eaffef"/><stop offset=".45" stop-color="#5cff8a"/>' +
    '<stop offset="1" stop-color="#0d4d22" stop-opacity="0"/></radialGradient></defs>' +
    '<circle class="dial" cx="' + C + '" cy="' + C + '" r="' + (RING + 34) + '"/>' +
    '<circle class="dial-in" cx="' + C + '" cy="' + C + '" r="' + (RING - 26) + '"/>';
  // Once restored: the middle of the dial lights up and current flows along every wire.
  const core = !isCleared ? "" : '<g class="core"><circle class="core-ring" cx="' + C + '" cy="' + C + '" r="50"/>' +
    '<circle class="core-glow" cx="' + C + '" cy="' + C + '" r="68" fill="url(#coreGlow)"/>' +
    '<text x="' + C + '" y="' + (C - 10) + '">POWER</text><text x="' + C + '" y="' + (C + 12) + '">ONLINE</text></g>';
  let current = "";
  // Wires: each pair once, curving in towards the middle of the dial.
  for (let p = 1; p <= N; p++) {
    const q = links[p];
    if (q == null || q < p) continue;
    const [x1, y1] = plugAt(p, N, RING), [x2, y2] = plugAt(q, N, RING);
    const cx = C + ((x1 + x2) / 2 - C) * 0.35, cy = C + ((y1 + y2) / 2 - C) * 0.35;
    svg += '<path class="wire' + (isCleared ? " powered" : "") + '" style="color:' + WIRE_COLOURS[(p - 1) % WIRE_COLOURS.length] +
      '" d="M' + x1 + " " + y1 + " Q " + cx + " " + cy + ", " + x2 + " " + y2 + '"/>';
    if (isCleared) current += '<path class="current" d="M' + x1 + " " + y1 + " Q " + cx + " " + cy + ", " + x2 + " " + y2 + '"/>';
  }
  svg += current + core;
  for (let p = 1; p <= N; p++) {
    const [x, y] = plugAt(p, N, RING), [tx, ty] = plugAt(p, N, RING + 30);
    svg += '<g class="term' + (wireSelected === p ? " sel" : "") + '" data-plug="' + p + '">' +
      '<circle class="hit" cx="' + x + '" cy="' + y + '" r="30"/>' +
      '<circle class="post" cx="' + x + '" cy="' + y + '" r="14"/>' +
      '<text x="' + tx + '" y="' + ty + '" text-anchor="middle">' + p + "</text></g>";
  }
  $("wireSvg").setAttribute("viewBox", "0 0 400 400");
  $("wireSvg").innerHTML = svg;
  $("wireActions").hidden = isCleared;
}

$("wireSvg").addEventListener("click", (e) => {
  const g = e.target.closest(".term");
  const a = openAlert;
  if (!g || !a || !a.wiring || cleared[a.id]) return;
  const links = wiring[a.id];
  const p = Number(g.dataset.plug);
  Sfx.click();
  if (wireSelected === p) wireSelected = null;
  else if (wireSelected == null) {
    unplug(links, p);          // tapping a wired plug picks its wire up
    wireSelected = p;
  } else {
    unplug(links, p);          // a plug takes one wire
    links[wireSelected] = p; links[p] = wireSelected;
    wireSelected = null;
  }
  $("codeError").textContent = "";
  renderWiring(a, false);
});
$("wireReset").addEventListener("click", () => {
  if (!openAlert) return;
  wiring[openAlert.id] = {};
  wireSelected = null;
  $("codeError").textContent = "";
  renderWiring(openAlert, false);
});
$("wirePower").addEventListener("click", () => {
  const a = openAlert;
  if (!a || !a.wiring) return;
  const links = wiring[a.id] || {};
  for (let p = 1; p <= a.wiring.plugs; p++) if (links[p] == null) {
    $("codeError").textContent = "Connect every plug first.";
    return;
  }
  if (a.wiring.solution.every(([p, q]) => links[p] === q)) {
    GameState.setCleared(a.id, true).catch(() => {
      $("codeError").textContent = "Transmission failed. Try again.";
    });
  } else {
    $("codeError").textContent = "CIRCUIT FAULT: POWER FAILED";
    Sfx.buzz();
    const p = $("wirePanel");
    p.classList.remove("shake"); void p.offsetWidth; p.classList.add("shake");
  }
});

const normaliseCode = (s) => String(s).replace(/\s+/g, "").toUpperCase();
$("codeForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const a = openAlert;
  if (!a) return;
  if (normaliseCode($("codeInput").value) === normaliseCode(a.code)) {
    GameState.setCleared(a.id, true).catch(() => {
      $("codeError").textContent = "Transmission failed. Try again.";
    });
  } else {
    $("codeError").textContent = "INVALID CODE";
    Sfx.buzz();
    const form = $("codeForm");
    form.classList.remove("shake"); void form.offsetWidth; form.classList.add("shake");
  }
});

// The ship's own systems (warp core, fuel, wiring, course, sensors) are the alerts that don't start on standby.
const coreDown = () => ALERTS.some((a) => !a.standby && isActive(a));

function render(newlyCleared) {
  let active = 0;
  lightEls.forEach((els, item) => {
    const bad = isActive(item);
    if (bad) active++;
    // Start each newly lit alert part-way through the flash, so they all flash together.
    if (bad && !els.light.classList.contains("bad")) els.light.style.animationDelay = -(Date.now() % 1200) + "ms";
    els.light.classList.toggle("bad", bad);
    els.light.classList.toggle("ok", !bad && !onStandby(item) && !isOverridden(item));
    els.light.classList.toggle("held", isOverridden(item));
    if (els.light.textContent !== titleOf(item)) els.light.textContent = titleOf(item);
    if (isAlert(item) && newlyCleared.includes(item.id)) {
      els.light.classList.remove("just"); void els.light.offsetWidth; els.light.classList.add("just");
    }
  });
  $("badge").textContent = active;
  $("badge").hidden = active === 0;
  const decide = overridable(), scanning = !active && ALERTS.some(isPending);
  $("warpBtn").disabled = !decide && (active > 0 || scanning);
  $("warpBtn").classList.toggle("hold", !!decide);
  $("warpBtn").textContent = decide ? decide.override.holdTitle
    : active > 0 ? "WARP " + (coreDown() ? "OFFLINE: " : "ON HOLD: ") + active + (active === 1 ? " ALERT ACTIVE" : " ALERTS ACTIVE")
    : scanning ? "SCANNING SHIP..."
    : "ENGAGE WARP DRIVE";
}

$("warpBtn").addEventListener("click", () => {
  // On hold for a decision: show the alert, rather than engaging.
  const decide = overridable();
  if (decide) { Sfx.buzz(); selectItem(decide); return; }
  if (ALERTS.some((a) => isActive(a) || isPending(a))) return;
  GameState.setWarped().catch(() => {
    $("status").textContent = "⚠ Could not reach the database";
  });
});

// A standby alert with `raisedBy` is raised a few seconds after that other alert is cleared
// (the stowaway turns up once the bio sensors have scanned the ship).
const raiseTimers = {};

// Alerts with `klaxon: true` sound the alarm every few seconds until someone presses the button
// beside their light. This tablet remembers that until the alert goes back on standby (Reset).
const ACK_KEY = "quest-acked:" + GAME_ID + ":";
let klaxonTimer = null;
const klaxonDue = () => ALERTS.some((a) => a.klaxon && isActive(a) && !store.get(ACK_KEY + a.id));
function updateKlaxon() {
  ALERTS.forEach((a) => { if (a.klaxon && onStandby(a)) store.remove(ACK_KEY + a.id); });
  const due = klaxonDue();
  if (due && !klaxonTimer) {
    Sfx.alarm();
    klaxonTimer = setInterval(() => { if (klaxonDue()) Sfx.alarm(); }, 3000);
  }
  if (!due && klaxonTimer) { clearInterval(klaxonTimer); klaxonTimer = null; }
}
function autoRaise() {
  ALERTS.forEach((a) => {
    const due = a.raisedBy && cleared[a.raisedBy] && onStandby(a);
    if (due && !raiseTimers[a.id]) {
      raiseTimers[a.id] = setTimeout(() => {
        raiseTimers[a.id] = null;
        if (onStandby(a) && cleared[a.raisedBy]) GameState.setRaised(a.id, true).catch(() => {});
      }, 5000);
    }
    if (!due && raiseTimers[a.id]) { clearTimeout(raiseTimers[a.id]); raiseTimers[a.id] = null; }
  });
}

// Ending: warp streaks, a flash, Earth grows as the ship flies home, then Earth sinks to the
// bottom of the screen while the story of what happened next scrolls up (EndingStory, with
// Mission Control's choices), and finally the welcome-home screen, with fireworks.
const WARP_END = 3.6, ARRIVAL = 5.5, CRAWL_AT = WARP_END + ARRIVAL + 1.5, SINK = 3;
let warpFrame = null, crawlAnim = null, lastState = null;

// ----- Earth: a texture made once from noise, wrapped onto a lit, spinning sphere. -----
const Earth = (function () {
  const TW = 512, TH = 256, D = 512;
  let land = null, cloud = null, city = null, disc = null, img = null, cv = null, cx2 = null;

  // Smooth 3D value noise, so the map has no seam where the edges meet.
  function hash(x, y, z, seed) {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ Math.imul(seed, 1597334677);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function noise(x, y, z, seed) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const s = (t) => t * t * (3 - 2 * t);
    const fx = s(x - xi), fy = s(y - yi), fz = s(z - zi);
    const L = (a, b, t) => a + (b - a) * t;
    const c = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz, seed);
    return L(L(L(c(0, 0, 0), c(1, 0, 0), fx), L(c(0, 1, 0), c(1, 1, 0), fx), fy),
             L(L(c(0, 0, 1), c(1, 0, 1), fx), L(c(0, 1, 1), c(1, 1, 1), fx), fy), fz);
  }
  function fbm(x, y, z, seed, oct) {
    let sum = 0, amp = .5, f = 1;
    for (let o = 0; o < oct; o++) { sum += amp * noise(x * f, y * f, z * f, seed + o); amp *= .5; f *= 2; }
    return sum;
  }

  function build() {
    if (land) return;
    const N = TW * TH, height = new Float32Array(N), detail = new Float32Array(N), cl = new Float32Array(N), lats = new Float32Array(N);
    for (let j = 0; j < TH; j++) {
      const lat = (.5 - (j + .5) / TH) * Math.PI;
      for (let i = 0; i < TW; i++) {
        const lon = (i + .5) / TW * Math.PI * 2, k = j * TW + i;
        const x = Math.cos(lat) * Math.cos(lon), y = Math.sin(lat), z = Math.cos(lat) * Math.sin(lon);
        height[k] = fbm(x * 1.7 + 5, y * 1.7, z * 1.7, 11, 6);
        detail[k] = fbm(x * 6, y * 6, z * 6, 41, 3);
        cl[k] = fbm(x * 2.6, y * 5.2, z * 2.6, 77, 5);
        lats[k] = Math.abs(lat) * 180 / Math.PI;
      }
    }
    // About 30% land.
    const sorted = Array.from(height).sort((a, b) => a - b), sea = sorted[Math.floor(N * .7)], top = sorted[N - 1];
    land = new Uint8ClampedArray(N * 3); cloud = new Uint8ClampedArray(N); city = new Uint8ClampedArray(N);
    for (let k = 0; k < N; k++) {
      const h = height[k], lat = lats[k], d = detail[k], up = (h - sea) / (top - sea);
      let r, g, b;
      if (h < sea) {
        const depth = Math.min((sea - h) / .12, 1);                       // shallow near the coast
        r = 20 + 30 * (1 - depth); g = 70 + 70 * (1 - depth); b = 150 + 60 * (1 - depth);
      } else {
        const dry = lat > 12 && lat < 35 && d > .48;                       // deserts in the subtropics
        if (dry) { r = 196; g = 168; b = 112; }
        else if (up > .55) { r = 120; g = 108; b = 86; }                   // mountains
        else { r = 52 + 40 * d; g = 110 + 30 * d; b = 50; }                // forest and grass
        if (Math.random() < .035 && lat < 60) city[k] = 1;                 // city lights for the night side
      }
      const ice = lat > 72 + 8 * (d - .5) * 2 || (lat > 62 && h > sea && up > .45);
      if (ice) { r = 236; g = 244; b = 250; }
      land[k * 3] = r; land[k * 3 + 1] = g; land[k * 3 + 2] = b;
      cloud[k] = Math.max(0, Math.min(255, (cl[k] - .52) / .2 * 255));
    }

    // The sphere: for each pixel, where it lands on the map and how much sunlight it gets.
    const tilt = -14 * Math.PI / 180, ct = Math.cos(tilt), st = Math.sin(tilt);
    const Lx = -.55, Ly = .42, Lz = .72, Ll = Math.hypot(Lx, Ly, Lz);
    const idx = [], row = [], col = [], light = [], rim = [], edge = [];
    for (let py = 0; py < D; py++) for (let px = 0; px < D; px++) {
      const nx = (px + .5 - D / 2) / (D / 2), ny = -(py + .5 - D / 2) / (D / 2), rr = nx * nx + ny * ny;
      if (rr > 1) continue;
      const nz = Math.sqrt(1 - rr);
      const y = ny * ct + nz * st, z = -ny * st + nz * ct;
      const lat = Math.asin(Math.max(-1, Math.min(1, y))), lon = Math.atan2(z, nx);
      idx.push(py * D + px);
      row.push(Math.min(TH - 1, Math.floor((.5 - lat / Math.PI) * TH)));
      col.push(((lon / (Math.PI * 2)) + 1) % 1 * TW);
      light.push((nx * Lx + ny * Ly + nz * Lz) / Ll);
      rim.push(1 - nz);
      edge.push(Math.min(1, (1 - Math.sqrt(rr)) * D / 2));
    }
    disc = { idx: Int32Array.from(idx), row: Int16Array.from(row), col: Float32Array.from(col),
      light: Float32Array.from(light), rim: Float32Array.from(rim), edge: Float32Array.from(edge) };
    cv = document.createElement("canvas"); cv.width = cv.height = D;
    cx2 = cv.getContext("2d");
    img = cx2.createImageData(D, D);
  }

  // Draws Earth at (x, y) with radius r. `spin` is in turns.
  function draw(ctx, x, y, r, spin) {
    build();
    const data = img.data, { idx, row, col, light, rim, edge } = disc, n = idx.length;
    const s1 = (spin % 1) * TW, s2 = ((spin * 1.3) % 1) * TW;
    for (let k = 0; k < n; k++) {
      const rowBase = row[k] * TW;
      const c1 = rowBase + (((col[k] + s1) | 0) % TW), c2 = rowBase + (((col[k] + s2) | 0) % TW);
      let R = land[c1 * 3], G = land[c1 * 3 + 1], B = land[c1 * 3 + 2];
      const a = cloud[c2] / 255 * .85;
      R += (245 - R) * a; G += (248 - G) * a; B += (252 - B) * a;
      const l = light[k], day = Math.max(0, Math.min(1, (l + .12) / .5));
      const shade = .06 + .94 * day * (.55 + .45 * Math.max(0, l));
      R *= shade; G *= shade; B *= shade;
      if (day < .25 && city[c1] && a < .3) { const glow = (1 - day / .25) * 200; R += glow; G += glow * .75; B += glow * .35; }
      const halo = Math.pow(rim[k], 3) * (.25 + .75 * day);              // blue haze round the edge
      R += (110 - R) * halo * .6; G += (175 - G) * halo * .6; B += (255 - B) * halo * .7;
      const p = idx[k] * 4;
      data[p] = R; data[p + 1] = G; data[p + 2] = B; data[p + 3] = 255 * edge[k];
    }
    cx2.putImageData(img, 0, 0);
    const glow = ctx.createRadialGradient(x, y, r * .95, x, y, r * 1.18);
    glow.addColorStop(0, "rgba(110,180,255,.45)");
    glow.addColorStop(1, "rgba(110,180,255,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, r * 1.18, 0, Math.PI * 2); ctx.fill();
    ctx.drawImage(cv, x - r, y - r, r * 2, r * 2);
  }
  return { build, draw };
})();
// ----- The ship: a JMC cargo hauler seen from behind and above, flying away from us. -----
// Painted once onto its own canvas, then only scaled each frame, to go easy on slow tablets.
const Ship = (function () {
  const W = 400, H = 480;
  let hull = null, glow = null;

  function build() {
    if (hull) return;
    hull = document.createElement("canvas"); hull.width = W; hull.height = H;
    const c = hull.getContext("2d");
    // x runs from -1 (left) to 1 (right), v from 0 (nose) to 1 (stern). The nose is further away, so narrower.
    const P = (x, v) => [W / 2 + x * 185 * (.55 + .45 * v), 24 + 356 * Math.pow(v, 1.15)];
    const poly = (pts, fill, line) => {
      c.beginPath();
      pts.forEach((p, i) => { const q = P(p[0], p[1]); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); });
      c.closePath(); c.fillStyle = fill; c.fill();
      if (line) { c.strokeStyle = line; c.lineWidth = 2; c.stroke(); }
    };
    const quad = (x1, x2, v1, v2, fill, line) => poly([[x1, v1], [x2, v1], [x2, v2], [x1, v2]], fill, line);

    // Spine and cross-beams
    quad(-.1, .1, .16, .82, "#59646b", "#262d31");
    [.25, .43, .61, .77].forEach((v) => quad(-.66, .66, v - .012, v + .012, "#444d53"));
    // Six cargo containers, ribbed, with a lit edge on the left and a shaded one on the right
    const colours = [["#b5532f", "#2f7f86"], ["#d09a34", "#a8452f"], ["#35727a", "#c78f2d"]];
    colours.forEach((pair, r) => pair.forEach((col, s) => {
      const x1 = s ? .13 : -.67, x2 = x1 + .54, v1 = .255 + r * .18, v2 = v1 + .158;
      quad(x1, x2, v1, v2, col, "#1d2326");
      for (let i = 1; i < 9; i++) quad(x1 + .06 * i, x1 + .06 * i + .018, v1 + .008, v2 - .008, "rgba(0,0,0,.2)");
      quad(x1, x1 + .035, v1, v2, "rgba(255,255,255,.35)");
      quad(x2 - .05, x2, v1, v2, "rgba(0,0,0,.35)");
    }));
    // Command module at the nose, with a lit cabin window and an aerial
    c.strokeStyle = "#aab6bb"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(...P(.13, .06)); c.lineTo(...P(.3, -.0)); c.stroke();
    poly([[-.13, 0], [.13, 0], [.3, .08], [.3, .2], [.18, .235], [-.18, .235], [-.3, .2], [-.3, .08]], "#d5dcdc", "#30393e");
    poly([[0, 0], [.13, 0], [.3, .08], [.3, .2], [.18, .235], [0, .235]], "rgba(20,35,45,.25)");
    poly([[-.12, .035], [.12, .035], [.19, .085], [-.19, .085]], "#ffe08a", "#30393e");
    quad(-.2, .2, .14, .165, "#c8472b");
    // Engine block: top deck, hazard stripes, then the stern facing us
    poly([[-.5, .79], [.5, .79], [.78, .85], [.78, .97], [-.78, .97], [-.78, .85]], "#8b979c", "#262d31");
    poly([[0, .79], [.5, .79], [.78, .85], [.78, .97], [0, .97]], "rgba(15,25,32,.2)");
    for (let i = 0; i < 13; i++) quad(-.78 + i * .12, -.78 + i * .12 + .06, .945, .97, i % 2 ? "#1d2326" : "#e0b43a");
    c.fillStyle = "#1d2b2f"; c.font = "bold 30px 'Arial Black', Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("JMC", W / 2, P(0, .895)[1]);
    const L = P(-.78, .97), R = P(.78, .97);
    c.fillStyle = "#3c464c"; c.strokeStyle = "#171c1f"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(L[0], L[1]); c.lineTo(R[0], R[1]); c.lineTo(R[0] - 14, R[1] + 66); c.lineTo(L[0] + 14, L[1] + 66); c.closePath(); c.fill(); c.stroke();
    // Three engines
    ENGINES.forEach(([x, y, r]) => {
      c.fillStyle = "#14191c"; c.beginPath(); c.arc(x, y, r + 5, 0, Math.PI * 2); c.fill();
      const g = c.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, "#ffffff"); g.addColorStop(.45, "#a9ecff"); g.addColorStop(1, "#2a86d8");
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    });

    glow = document.createElement("canvas"); glow.width = glow.height = 128;
    const gc = glow.getContext("2d"), gg = gc.createRadialGradient(64, 64, 4, 64, 64, 64);
    gg.addColorStop(0, "rgba(190,240,255,.95)"); gg.addColorStop(.35, "rgba(80,170,255,.45)"); gg.addColorStop(1, "rgba(40,110,255,0)");
    gc.fillStyle = gg; gc.fillRect(0, 0, 128, 128);
  }
  const ENGINES = [[106, 400, 21], [200, 402, 25], [294, 400, 21]];

  // Draws the ship centred on (x, y), `width` pixels across. t makes the engines flicker.
  function draw(ctx, x, y, width, t) {
    build();
    const k = width / W;
    ctx.save();
    ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2);
    ctx.drawImage(hull, 0, 0);
    ctx.globalCompositeOperation = "lighter";
    ENGINES.forEach(([ex, ey, r], i) => {
      const g = r * (3.1 + .35 * Math.sin(t * 31 + i * 2));
      ctx.drawImage(glow, ex - g, ey - g, g * 2, g * 2);
    });
    // Wing-tip lights: red to port, green to starboard
    if (t % 1 < .5) [[64, "#ff4030"], [336, "#40ff70"]].forEach(([lx, col]) => {
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(lx, 334, 7, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }
  return { build, draw };
})();

// Make the map while the crew are still playing, so the warp doesn't stutter later.
setTimeout(() => { try { Earth.build(); Ship.build(); Music.prepare(); } catch (e) { /* drawn later instead */ } }, 4000);

// ----- Fireworks over the final screen -----
const sparks = [];
let nextBurst = 0;
function fireworks(ctx, w, h, t, dt, loud) {
  if (t > nextBurst) {
    if (loud) Sfx.firework();
    nextBurst = t + .7 + Math.random() * 1.1;
    const x = w * (.12 + Math.random() * .76), y = h * (.1 + Math.random() * .35);
    const hue = Math.floor(Math.random() * 360), count = 64;
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2, v = 110 + Math.random() * 110;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.4 + Math.random() * .6, age: 0, hue });
    }
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.age += dt;
    if (s.age > s.life) { sparks.splice(i, 1); continue; }
    s.vy += 60 * dt; s.vx *= .985; s.vy *= .985;
    s.x += s.vx * dt; s.y += s.vy * dt;
    ctx.fillStyle = "hsla(" + s.hue + ",100%," + (60 + 30 * (1 - s.age / s.life)) + "%," + (1 - s.age / s.life) + ")";
    ctx.beginPath(); ctx.arc(s.x, s.y, 3, 0, Math.PI * 2); ctx.fill();
  }
}

// ----- The scrolling story -----
function buildCrawl(state) {
  const st = EndingStory.story(state);
  const box = $("crawlText");
  box.innerHTML = "";
  if (st.episode) box.appendChild(make("p", "crawl-episode", st.episode));
  if (st.heading) box.appendChild(make("h3", "crawl-heading", st.heading));
  st.paras.forEach((p) => box.appendChild(make("p", null, p)));
  if (st.credits.length) {
    if (st.creditsTitle) box.appendChild(make("h4", "crawl-credits-title", st.creditsTitle));
    const dl = make("dl", "crawl-credits");
    st.credits.forEach(([duty, name]) => dl.append(make("dt", null, duty), make("dd", null, name)));
    box.appendChild(dl);
  }
}
function startCrawl(onDone) {
  buildCrawl(lastState || { names: null, exam: {}, ending: {} });
  const crawl = $("crawl"), text = $("crawlText"), tilt = crawl.firstElementChild;
  crawl.classList.add("show");
  // Scroll from just below the bottom until the last line has gone over the horizon.
  const dist = text.offsetHeight + tilt.offsetHeight;
  const pxPerSec = Math.max(22, tilt.offsetHeight * .03) * (ENDING.crawlSpeed || 1);
  crawlAnim = text.animate([{ transform: "translateY(0)" }, { transform: "translateY(" + (-dist) + "px)" }],
    { duration: dist / pxPerSec * 1000, easing: "linear", fill: "forwards" });
  crawlAnim.onfinish = onDone;
}

function playEnding(skipToEnd) {
  clearDiag();
  if (warpFrame) cancelAnimationFrame(warpFrame);
  if (crawlAnim) { crawlAnim.cancel(); crawlAnim = null; }
  $("ending").hidden = false;
  $("crawl").classList.remove("show");
  const canvas = $("warpCanvas");
  const ctx = canvas.getContext("2d");
  const size = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
  size();
  window.onresize = size;
  const stars = Array.from({ length: 320 }, () => ({
    x: (Math.random() - .5) * 2000, y: (Math.random() - .5) * 2000, z: Math.random() * 1000 + 1
  }));
  const skip = skipToEnd || reducedMotion;
  const start = performance.now();
  let last = performance.now(), phase = skip ? "final" : "warp", finalAt = 0, sinkFrom = 0;
  $("engaging").classList.toggle("show", !skip);
  $("endFinal").classList.toggle("show", skip);
  Music.stop();
  nextBurst = 0;
  if (!skip) Sfx.warp();
  else if (!skipToEnd) Music.play("finale");
  let fanfared = skip;

  const showFinal = (t) => {
    if (phase === "final") return;
    phase = "final"; finalAt = t;
    if (crawlAnim) { crawlAnim.cancel(); crawlAnim = null; }
    $("crawl").classList.remove("show");
    $("endFinal").classList.add("show");
    Music.change("finale");
  };
  // Tap the screen during the story to skip to the end.
  $("ending").onclick = () => { if (phase === "crawl") showFinal((performance.now() - start) / 1000); };

  function frame(now) {
    const t = (now - start) / 1000;
    const dt = Math.min((now - last) / 1000, .05);
    last = now;
    const w = canvas.width, h = canvas.height, cx = w / 2, cy = h * .42;
    const warping = phase === "warp" && t < WARP_END;
    const speed = warping ? 60 + Math.pow(t / WARP_END, 3) * 2600 : 18;
    const streak = warping ? Math.min(speed * .05, 160) : 1;
    ctx.fillStyle = "#02030c";
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = "round";
    stars.forEach((s) => {
      s.z -= speed * dt;
      if (s.z < 1) { s.z = 1000; s.x = (Math.random() - .5) * 2000; s.y = (Math.random() - .5) * 2000; }
      const sx = cx + s.x / s.z * 300, sy = cy + s.y / s.z * 300;
      const px = cx + s.x / (s.z + streak) * 300, py = cy + s.y / (s.z + streak) * 300;
      ctx.strokeStyle = warping ? "#bfefff" : "#ffffff";
      ctx.lineWidth = warping ? 1.6 : 1.3;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(sx + .1, sy); ctx.stroke();
    });
    if (t >= WARP_END - .4 && $("engaging").classList.contains("show")) $("engaging").classList.remove("show");

    if (!fanfared && t >= WARP_END) { fanfared = true; Music.play("fanfare"); }

    // Where Earth is: growing in the middle, then sunk to the bottom as a horizon.
    const m = Math.min(w, h), rMid = m * .32, rLow = m * .62, yLow = h + rLow * .58;
    let ex = cx, ey = cy, er = 0;
    if (phase === "warp" && t >= WARP_END) {
      const e = Math.min((t - WARP_END) / ARRIVAL, 1);
      er = m * (.02 + .3 * (1 - Math.pow(1 - e, 3)));
      if (t >= CRAWL_AT) {
        phase = "crawl"; sinkFrom = t;
        Music.play("theme");
        startCrawl(() => showFinal((performance.now() - start) / 1000));
      }
    }
    if (phase === "crawl" || phase === "final") {
      const e = skip ? 1 : Math.min((t - sinkFrom) / SINK, 1), k = e * e * (3 - 2 * e);
      ey = cy + (yLow - cy) * k; er = rMid + (rLow - rMid) * k;
    }
    if (er > 0) {
      Earth.draw(ctx, ex, ey, er, t * .006 + .3);
      // Dim Earth under the scrolling story, so the words stay readable.
      const dim = phase === "crawl" ? Math.min((t - sinkFrom) / SINK, 1) * .5 : phase === "final" ? .35 : 0;
      if (dim > 0) {
        ctx.fillStyle = "rgba(2,3,12," + dim + ")";
        ctx.beginPath(); ctx.arc(ex, ey, er * 1.2, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (phase === "warp" && t >= WARP_END) {
      const e = Math.min((t - WARP_END) / ARRIVAL, 1);
      // Starts big and close, and shrinks quickly at first, as something flying away does.
      if (e < 1) {
        const near = Math.pow(1 - e, 2.2), wide = m * .46 * near + 4;
        ctx.globalAlpha = Math.min(1, (1 - e) * 8);
        Ship.draw(ctx, cx + Math.sin(e * Math.PI) * m * .07, cy + (h * .8 - cy) * near, wide, t);
        ctx.globalAlpha = 1;
      }
    }
    // The bangs stop after a minute, so people can talk over the final screen.
    if (phase === "final") fireworks(ctx, w, h, t, dt, !skipToEnd && t - finalAt < 60);

    const flash = 1 - Math.abs(t - WARP_END) / .35;
    if (!skip && flash > 0) {
      ctx.fillStyle = "rgba(255,255,255," + flash + ")";
      ctx.fillRect(0, 0, w, h);
    }
    warpFrame = requestAnimationFrame(frame);
  }
  warpFrame = requestAnimationFrame(frame);
}

function hideEnding() {
  if (warpFrame) cancelAnimationFrame(warpFrame);
  warpFrame = null;
  if (crawlAnim) { crawlAnim.cancel(); crawlAnim = null; }
  $("crawl").classList.remove("show");
  $("endFinal").classList.remove("show");
  $("ending").onclick = null;
  Music.stop();
  window.onresize = null;
  $("ending").hidden = true;
}

GameState.subscribe((state) => {
  lastState = state; // the end story reads the latest names, exam and ending choices
  const fresh = Object.keys(state.cleared).filter((id) => state.cleared[id] && !cleared[id]);
  const freshRaised = Object.keys(state.raised).filter((id) => state.raised[id] && !raised[id] && !state.cleared[id]);
  cleared = state.cleared;
  raised = state.raised;
  overrides = state.overrides;
  renderNames(state.names, state.exam.passed, state.exam.candidate);
  if ($("corpsRoot")) {
    const crew = (state.names && state.names.crew) || {};
    StarCorps.setCrewNames(CREW.filter((c) => !c.stowaway && crew[c.id]).map((c) => crew[c.id].name));
    StarCorps.setMotto(state.names && state.names.motto);
    StarCorps.setExam(state.exam);
  }
  if (!firstLoad && state.unlocked.log && !Cipher.isUnlocked()) Sfx.chime();
  Cipher.setUnlocked(state.unlocked.log);
  if (bioAlert) BioSensors.setCleared(state.cleared[bioAlert.id]);
  if (bioAlert) BioSensors.setFound(ALERTS.some((a) => a.raisedBy === bioAlert.id && (raised[a.id] || cleared[a.id])));
  if (scanAlert) {
    const crew = (state.names && state.names.crew) || {}, names = {};
    Object.keys(crew).forEach((id) => { if (crew[id] && crew[id].name) names[id] = crew[id].name; });
    const stowAlert = ALERTS.find((a) => a.id === EXAM.clears);
    BioScan.setState({
      crew: names, science: !!(state.names && state.names.science), enlisted: !!state.exam.passed, candidate: state.exam.candidate || "",
      stowawayFound: !!(stowAlert && (raised[stowAlert.id] || cleared[stowAlert.id])),
      infected: state.pathogen.infected || null, active: isActive(scanAlert), cured: !!cleared[scanAlert.id]
    });
  }
  render(firstLoad ? [] : fresh);
  renderDiag(false);
  if (!firstLoad && fresh.length) Sfx.chime();
  if (!firstLoad && freshRaised.length && !klaxonDue()) Sfx.alarm();
  updateKlaxon();
  autoRaise();

  // Mission Control pressed Reset: go back to the log-on screen.
  const resetAt = state.resetAt ? String(state.resetAt) : "";
  if (resetAt !== (store.get(RESET_KEY) || "")) {
    store.set(RESET_KEY, resetAt);
    store.remove(LOGGED_ON_KEY);
    Checklist.reset();
    if ($("corpsRoot")) StarCorps.reset();
    if (scanAlert) BioScan.reset();
    showLogon();
  }

  if (state.warped && !warped) playEnding(firstLoad);
  if (!state.warped && warped) hideEnding();
  warped = !!state.warped;
  firstLoad = false;
}, (connected) => {
  $("status").textContent = (GameState.isDemo ? "Demo mode · " : "") + (connected ? "● Live" : "○ Reconnecting…");
}).catch((err) => {
  $("status").textContent = "⚠ " + err.message;
});
