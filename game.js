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
const isActive = (a) => isAlert(a) && !onStandby(a) && !cleared[a.id];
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
  let lines;
  if (!item) {
    const active = ALERTS.filter(isActive).length;
    lines = [["dos-cmd", "C:\\JMC> STATUS"],
      ["", active ? active + (active === 1 ? " ALERT" : " ALERTS") + " ACTIVE. WARP DRIVE OFFLINE." : "ALL SYSTEMS NOMINAL. WARP DRIVE READY."],
      ["", "Press the button beside a light for details."]];
  } else if (onStandby(a)) {
    lines = [["dos-cmd", "C:\\JMC> DIAG " + titleOf(item).toUpperCase()], ["diag-status", "STATUS: STANDBY"]]
      .concat(paras(a.standbyText).map((t) => ["", t]));
  } else {
    lines = [["dos-cmd", "C:\\JMC> DIAG " + titleOf(item).toUpperCase()],
      ["diag-status" + (a && !isCleared ? " bad" : ""), "STATUS: " + (a && !isCleared ? "*** ALERT ***" : "NOMINAL")]]
      .concat((a ? (isCleared ? paras(a.clearedText) : paras(a.instructions || a.description)) : paras(item.text)).map((t) => ["", t]));
  }
  const key = JSON.stringify(lines);
  if (fresh || key !== diagShown) showLines(lines, diagShown !== null && !reducedMotion);
  diagShown = key;
  // The bio-scan stays available after the cure, so they can check the patient.
  $("openControls").hidden = !(a && ((a.checklist || a.biosensors) && !isCleared || a.bioscan && !onStandby(a)));
  if (a) $("openControls").textContent = a.bioscan ? "Run bio-scan" : a.biosensors ? "Run diagnostic" : "Open warp core controls";
  $("codeForm").hidden = !(a && a.code && !isCleared);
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

function render(newlyCleared) {
  let active = 0;
  lightEls.forEach((els, item) => {
    const bad = isActive(item);
    if (bad) active++;
    // Start each newly lit alert part-way through the flash, so they all flash together.
    if (bad && !els.light.classList.contains("bad")) els.light.style.animationDelay = -(Date.now() % 1200) + "ms";
    els.light.classList.toggle("bad", bad);
    els.light.classList.toggle("ok", !bad && !onStandby(item));
    if (els.light.textContent !== titleOf(item)) els.light.textContent = titleOf(item);
    if (isAlert(item) && newlyCleared.includes(item.id)) {
      els.light.classList.remove("just"); void els.light.offsetWidth; els.light.classList.add("just");
    }
  });
  $("badge").textContent = active;
  $("badge").hidden = active === 0;
  $("warpBtn").disabled = active > 0;
  $("warpBtn").textContent = active > 0
    ? "WARP OFFLINE: " + active + (active === 1 ? " ALERT ACTIVE" : " ALERTS ACTIVE")
    : "ENGAGE WARP DRIVE";
}

$("warpBtn").addEventListener("click", () => {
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

// Ending: warp streaks, then Earth grows as the ship flies home.
const WARP_END = 3.6, ARRIVAL = 5.5;
let warpFrame = null;

function playEnding(skipToEnd) {
  clearDiag();
  if (warpFrame) cancelAnimationFrame(warpFrame);
  $("ending").hidden = false;
  const canvas = $("warpCanvas");
  const ctx = canvas.getContext("2d");
  const size = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
  size();
  window.onresize = size;
  const stars = Array.from({ length: 320 }, () => ({
    x: (Math.random() - .5) * 2000, y: (Math.random() - .5) * 2000, z: Math.random() * 1000 + 1
  }));
  const skip = skipToEnd || reducedMotion;
  const start = performance.now() - (skip ? (WARP_END + ARRIVAL + 1) * 1000 : 0);
  let last = performance.now();
  $("engaging").classList.toggle("show", !skip);
  $("endFinal").classList.toggle("show", skip);
  if (!skip) Sfx.warp();

  function frame(now) {
    const t = (now - start) / 1000;
    const dt = Math.min((now - last) / 1000, .05);
    last = now;
    const w = canvas.width, h = canvas.height, cx = w / 2, cy = h * .42;
    const speed = t < WARP_END ? 60 + Math.pow(t / WARP_END, 3) * 2600 : 40;
    const streak = t < WARP_END ? Math.min(speed * .05, 160) : 1;
    ctx.fillStyle = "#02030c";
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = "round";
    stars.forEach((s) => {
      s.z -= speed * dt;
      if (s.z < 1) { s.z = 1000; s.x = (Math.random() - .5) * 2000; s.y = (Math.random() - .5) * 2000; }
      const sx = cx + s.x / s.z * 300, sy = cy + s.y / s.z * 300;
      const px = cx + s.x / (s.z + streak) * 300, py = cy + s.y / (s.z + streak) * 300;
      ctx.strokeStyle = t < WARP_END ? "#bfefff" : "#ffffff";
      ctx.lineWidth = t < WARP_END ? 1.6 : 1.3;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(sx + .1, sy); ctx.stroke();
    });
    if (t >= WARP_END - .4 && $("engaging").classList.contains("show")) $("engaging").classList.remove("show");
    if (t >= WARP_END) {
      const e = Math.min((t - WARP_END) / ARRIVAL, 1);
      drawEarth(ctx, cx, cy, Math.min(w, h) * (.02 + .3 * (1 - Math.pow(1 - e, 3))));
      if (e < 1) drawShip(ctx, cx, h * .95 + (cy - h * .95) * e, 70 * (1 - e) + 3);
      if (e >= 1) $("endFinal").classList.add("show");
    }
    const flash = 1 - Math.abs(t - WARP_END) / .35;
    if (flash > 0) {
      ctx.fillStyle = "rgba(255,255,255," + flash + ")";
      ctx.fillRect(0, 0, w, h);
    }
    warpFrame = requestAnimationFrame(frame);
  }
  warpFrame = requestAnimationFrame(frame);
}

function drawEarth(ctx, x, y, r) {
  const glow = ctx.createRadialGradient(x, y, r * .9, x, y, r * 1.3);
  glow.addColorStop(0, "rgba(94,190,255,.55)");
  glow.addColorStop(1, "rgba(94,190,255,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, r * 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  const sea = ctx.createRadialGradient(x - r * .35, y - r * .35, r * .1, x, y, r);
  sea.addColorStop(0, "#4aa8ff");
  sea.addColorStop(1, "#0b3a8c");
  ctx.fillStyle = sea;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.fillStyle = "#3fa35c";
  [[-.35, -.3, .4, .28], [.3, .1, .32, .42], [-.3, .4, .28, .2], [.45, -.5, .22, .14]].forEach(([dx, dy, rx, ry]) => {
    ctx.beginPath(); ctx.ellipse(x + dx * r, y + dy * r, rx * r, ry * r, .5, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = "#f4fbff";
  ctx.beginPath(); ctx.ellipse(x, y - r * .97, r * .5, r * .13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawShip(ctx, x, y, size) {
  ctx.fillStyle = "#ffb347";
  ctx.beginPath(); ctx.ellipse(x, y + size * .62, size * .14, size * .34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#dfe7ff";
  ctx.beginPath();
  ctx.moveTo(x, y - size * .6);
  ctx.lineTo(x + size * .42, y + size * .5);
  ctx.lineTo(x, y + size * .3);
  ctx.lineTo(x - size * .42, y + size * .5);
  ctx.closePath(); ctx.fill();
}

function hideEnding() {
  if (warpFrame) cancelAnimationFrame(warpFrame);
  warpFrame = null;
  window.onresize = null;
  $("ending").hidden = true;
}

GameState.subscribe((state) => {
  const fresh = Object.keys(state.cleared).filter((id) => state.cleared[id] && !cleared[id]);
  const freshRaised = Object.keys(state.raised).filter((id) => state.raised[id] && !raised[id] && !state.cleared[id]);
  cleared = state.cleared;
  raised = state.raised;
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
