const app = document.getElementById("app");
const key = new URLSearchParams(location.search).get("key");

if (key !== ADMIN_KEY) {
  app.innerHTML = '<p class="denied">Nothing to see here 👽</p>';
} else {
  app.innerHTML =
    "<h1>🛰️ Mission Control</h1>" +
    '<div class="sub"><span id="count"></span> · <span class="status" id="status">Connecting…</span></div>' +
    '<details class="names" id="names"><summary>Name the ship &amp; crew</summary><form id="namesForm" autocomplete="off"></form></details>' +
    '<div id="list"></div>' +
    '<div class="row" id="logRow"><div class="info"><div class="t">Ship&#39;s Log</div><div class="r" id="logInfo"></div></div><button class="toggle" id="logBtn"></button></div>' +
    '<div class="row" id="examRow"><div class="info"><div class="t">Star Corps exam</div><div class="r" id="examInfo"></div></div><button class="toggle" id="examBtn"></button></div>' +
    '<div class="ending" id="endingBox"><div class="t">The ending</div><div class="r">How the end story goes. Set these before the crew engage the warp drive.</div></div>' +
    '<div class="warp" id="warp"></div>' +
    '<button class="reset" id="reset">Reset game (raise all alerts, standby alerts back on standby, lock the log, wipe the exam and ending choices, back to log-on)</button>';

  let cleared = {}, raised = {}, overrides = {};
  const rows = {};
  // A standby alert is an unlit light until it's raised (or cleared anyway).
  const onStandby = (a) => !!(a.standby && !raised[a.id] && !cleared[a.id]);

  ALERTS.forEach((a) => {
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML =
      '<div class="info"><div class="t"></div><div class="r"></div></div>' +
      '<button class="toggle"></button>';
    row.querySelector(".t").textContent = a.title;
    const how =
      a.code ? "Crew enter code: " + a.code
      : a.wiring ? "Crew wire: " + a.wiring.solution.map(([p, q]) => p + "–" + q).join(", ")
      : a.checklist ? "Crew complete the checklist on the tablet"
      : a.biosensors ? "Crew enter the command: " + BIO_SENSORS.command.join(" ")
      : "You clear this one" + (a.override ? ", or the crew can override it once every other alert is cleared" : "");
    const parent = a.raisedBy && ALERTS.find((x) => x.id === a.raisedBy);
    row.querySelector(".r").textContent = !a.standby ? how
      : (parent ? "Raised automatically when \"" + parent.title + "\" is cleared, or raise it now. " : "On standby until you raise it. ") + how;
    // The pathogen alert: choose who is infected before raising it.
    if (a.bioscan) {
      const label = document.createElement("label");
      label.className = "infected";
      label.textContent = "Infected: ";
      const pick = document.createElement("select");
      pick.id = "infectedPick";
      label.appendChild(pick);
      row.querySelector(".info").appendChild(label);
      pick.addEventListener("change", () => GameState.setInfected(pick.value || null));
    }
    const btn = row.querySelector(".toggle");
    btn.addEventListener("click", () => {
      if (a.bioscan && onStandby(a) && !document.getElementById("infectedPick").value) {
        alert("Choose who is infected first.");
        return;
      }
      if (onStandby(a)) {
        if (confirm("Raise \"" + a.title + "\" on the tablet now?")) GameState.setRaised(a.id, true);
        return;
      }
      const clear = !cleared[a.id];
      if (!clear && !confirm("Raise \"" + a.title + "\" again?")) return;
      if (!clear && a.standby) GameState.setRaised(a.id, true);
      if (!clear && overrides[a.id]) GameState.setOverride(a.id, false);
      GameState.setCleared(a.id, clear);
    });
    rows[a.id] = { row, btn };
    document.getElementById("list").appendChild(row);
  });

  // The Ship's Log: the crew unlock it with the cipher; you can unlock or lock it here.
  // The Star Corps exam: you see the score; the crew see PASS or FAIL and the number right.
  let examPassed = false;
  document.getElementById("examBtn").addEventListener("click", () => {
    if (examPassed) {
      if (confirm("Mark the exam as not passed? (The stowaway leaves the manifest.)")) GameState.setExamPassed(false);
    } else if (confirm("Pass the exam now? This clears the stowaway alert and adds them to the manifest.")) {
      GameState.setExamPassed(true).then(() => EXAM.clears && GameState.setCleared(EXAM.clears, true));
    }
  });

  let logUnlocked = false;
  document.getElementById("logInfo").textContent = "Crew unlock it with the cipher: " +
    SHIP_LOG.cipher.marks.map((m) => m.colour + " = " + GLYPH_NAMES[m.answer]).join(", ");
  document.getElementById("logBtn").addEventListener("click", () => {
    if (logUnlocked && !confirm("Lock the Ship's Log again?")) return;
    GameState.setUnlocked("log", !logUnlocked);
  });

  // ---------- Name the ship & crew (after the warm-up) ----------
  const form = document.getElementById("namesForm");
  const field = (label, id) => {
    const wrap = document.createElement("label");
    wrap.className = "field";
    wrap.innerHTML = "<span></span><input type=\"text\">";
    wrap.querySelector("span").textContent = label;
    const input = wrap.querySelector("input");
    input.id = id;
    form.appendChild(wrap);
    return input;
  };
  const shipInput = field("Ship name", "nShip");
  const cargoInput = field("Cargo", "nCargo");
  const mottoInput = field("Star Corps motto (from the pre-game exercise; the exam's right answer)", "nMotto");
  let dirty = false, filled = false;
  const markDirty = () => { dirty = true; saved.textContent = "Not sent yet"; saved.className = "saved pending"; };

  const crewRows = CREW.map((c) => {
    const row = document.createElement("div");
    row.className = "crew";
    row.innerHTML =
      '<div class="who"><div class="rank"></div><input type="text"></div>';
    row.querySelector(".rank").textContent = c.stowaway ? c.role + " (secret: shown only once they pass the exam; the name they type at the exam replaces this one)" : c.role;
    const input = row.querySelector("input");
    input.setAttribute("aria-label", c.role + " name");
    input.placeholder = "Name";
    const r = { c, row, input, playing: null };
    if (c.optional) {
      const lab = document.createElement("label");
      lab.className = "playing";
      lab.innerHTML = '<input type="checkbox"> Playing today';
      r.playing = lab.querySelector("input");
      r.playing.addEventListener("change", () => { refreshRow(r); markDirty(); });
      row.querySelector(".rank").appendChild(lab);
    }
    input.addEventListener("input", markDirty);
    form.appendChild(row);
    return r;
  });
  function refreshRow(r) {
    const on = !r.playing || r.playing.checked;
    r.row.classList.toggle("off", !on);
    r.input.disabled = !on;
  }
  crewRows.forEach(refreshRow);
  shipInput.addEventListener("input", markDirty);
  cargoInput.addEventListener("input", markDirty);
  mottoInput.addEventListener("input", markDirty);

  const send = Object.assign(document.createElement("button"), { type: "submit", className: "send", textContent: "Send to ship" });
  const saved = Object.assign(document.createElement("div"), { className: "saved" });
  form.append(send, saved);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const crew = {};
    crewRows.forEach((r) => { crew[r.c.id] = { name: r.input.value.trim() }; });
    const extra = crewRows.find((r) => r.playing);
    const names = { ship: shipInput.value.trim(), cargo: cargoInput.value.trim(), motto: mottoInput.value.trim(), crew, extra: extra ? extra.playing.checked : false };
    saved.textContent = "Sending…"; saved.className = "saved pending";
    GameState.setNames(names).then(() => {
      dirty = false;
      saved.textContent = "✓ Sent to the ship"; saved.className = "saved ok";
    }).catch(() => { saved.textContent = "⚠ Couldn't send. Try again."; saved.className = "saved bad"; });
  });

  // Fills the form from what's saved, unless you're part-way through editing it.
  function fillNames(n) {
    if (dirty) return;
    n = n || {};
    shipInput.value = n.ship || "";
    cargoInput.value = n.cargo || "";
    mottoInput.value = n.motto || "";
    crewRows.forEach((r) => {
      const saved = (n.crew && n.crew[r.c.id]) || {};
      r.input.value = saved.name || "";
      if (r.playing) r.playing.checked = !!n.extra;
      refreshRow(r);
    });
    // Open the section until the ship has a name.
    if (!filled) document.getElementById("names").open = !n.ship;
    filled = true;
  }

  // The ending: one row of buttons per question in ENDING.outcomes. Tap the chosen answer
  // again to go back to automatic.
  const endingRows = ENDING.outcomes.map((o) => {
    const q = document.createElement("div");
    q.className = "q";
    const label = document.createElement("div");
    label.textContent = o.question;
    const opts = document.createElement("div");
    opts.className = "opts";
    const btns = o.options.map((opt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = opt.label;
      b.addEventListener("click", () => GameState.setEnding(o.key, b.classList.contains("set") ? null : opt.value));
      opts.appendChild(b);
      return { b, opt };
    });
    q.append(label, opts);
    document.getElementById("endingBox").appendChild(q);
    return { o, btns };
  });
  function renderEnding(state) {
    endingRows.forEach(({ o, btns }) => {
      const chosen = state.ending[o.key] || null;
      const value = EndingStory.outcome(o, state);
      btns.forEach(({ b, opt }) => {
        b.classList.toggle("on", opt.value === value);
        b.classList.toggle("set", opt.value === chosen);
        b.title = opt.value === value && !chosen ? "Automatic" : "";
      });
    });
  }

  document.getElementById("reset").addEventListener("click", () => {
    if (confirm("Reset the whole game, lock the Ship's Log, wipe the exam and send the tablet back to the log-on screen? (Names are kept.)")) GameState.reset();
  });

  GameState.subscribe((state) => {
    fillNames(state.names);
    renderEnding(state);
    // Fill the infected list from the crew names (the stowaway by the name they gave at the exam).
    const pick = document.getElementById("infectedPick");
    if (pick) {
      const crew = (state.names && state.names.crew) || {};
      const opts = [["", "Choose…"]].concat(CREW.filter((c) => !c.droid && (!c.optional || (state.names && state.names.extra) || state.pathogen.infected === c.id)).map((c) => [c.id,
        ((c.stowaway && state.exam.candidate) || (crew[c.id] && crew[c.id].name) || "(no name)") + " (" + (c.stowaway ? "Stowaway" : c.role) + ")"]));
      const key = JSON.stringify(opts);
      if (pick.dataset.key !== key) {
        pick.dataset.key = key;
        pick.innerHTML = "";
        opts.forEach(([v, t]) => { const o = document.createElement("option"); o.value = v; o.textContent = t; pick.appendChild(o); });
      }
      pick.value = state.pathogen.infected || "";
    }
    examPassed = !!state.exam.passed;
    const ans = state.exam.answers || {};
    document.getElementById("examInfo").textContent = (examPassed ? "Passed. " : "") +
      (state.exam.candidate ? "Candidate: " + state.exam.candidate + ". " : "No candidate yet. ") + "Answered " + ExamMarking.answered(ans) + "/" + EXAM.questions.length +
      ", right " + ExamMarking.score(ans) + "/" + EXAM.questions.length + " (pass mark " + EXAM.passMark + ")";
    document.getElementById("examRow").classList.toggle("done", examPassed);
    document.getElementById("examBtn").classList.toggle("on", examPassed);
    document.getElementById("examBtn").textContent = examPassed ? "Passed" : "Pass now";
    logUnlocked = !!state.unlocked.log;
    document.getElementById("logRow").classList.toggle("done", logUnlocked);
    document.getElementById("logBtn").classList.toggle("on", logUnlocked);
    document.getElementById("logBtn").textContent = logUnlocked ? "Unlocked" : "Unlock";
    cleared = state.cleared;
    raised = state.raised;
    // Alerts on standby don't count: the warp drive only waits for live ones.
    overrides = state.overrides;
    let n = 0, live = 0, over = 0, decide = 0, pending = 0;
    ALERTS.forEach((a) => {
      const on = !!cleared[a.id], standby = onStandby(a);
      if (!standby) live++;
      if (on) n++;
      const held = !!(a.override && overrides[a.id] && !on && !standby);
      if (held) over++;
      if (a.override && !on && !standby && !held) decide++;
      if (standby && a.raisedBy && cleared[a.raisedBy]) pending++;
      rows[a.id].row.classList.toggle("held", held);
      rows[a.id].row.classList.toggle("done", on);
      rows[a.id].row.classList.toggle("standby", standby);
      rows[a.id].btn.classList.toggle("on", on);
      rows[a.id].btn.textContent = standby ? "Raise" : on ? "Cleared" : "Clear";
    });
    const ready = n + over === live && !pending;
    document.getElementById("count").textContent = n + "/" + live + " alerts cleared" + (live < ALERTS.length ? " (" + (ALERTS.length - live) + " on standby)" : "") + (over ? ", " + over + " overridden by the crew" : "");
    const warp = document.getElementById("warp");
    warp.classList.toggle("on", state.warped || ready);
    warp.textContent = state.warped ? "🚀 Warp engaged: game complete"
      : ready ? "Warp button is live on the tablet"
      : decide && n + over + decide === live ? "Warp on hold: the crew must deal with the life-form or override the alert"
      : "Warp offline until all alerts are cleared";
  }, (connected) => {
    document.getElementById("status").textContent = (GameState.isDemo ? "Demo mode · " : "") + (connected ? "● Live" : "○ Reconnecting…");
  }).catch((err) => {
    document.getElementById("status").textContent = "⚠ " + err.message;
  });
}
