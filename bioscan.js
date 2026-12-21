// Medical bio-scan, for the pathogen alert. The medical officer taps a crew member to scan
// them (after "scanning" them with the real temperature gun). The infected one, chosen in
// Mission Control, shows a fever and the Andromeda strain; everyone else gets a clean bill
// of health and a silly finding. Results are the same every time for the same person.
window.BioScan = (function () {
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  // A steady number from 0 to 1 for each crew id, so readings don't change between scans.
  const hash = (s, salt) => {
    let h = 2166136261;
    for (const ch of salt + s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return ((h >>> 0) % 10000) / 10000;
  };

  let root = null, state = null, stateKey = null, scanning = null, shown = null, timer = null;

  // Who can be scanned: the manifest, plus the stowaway once the bio sensors have found them.
  function subjects() {
    const s = state;
    const listed = CREW.filter((c) => (!c.optional || s.science) && (!c.stowaway || s.enlisted));
    const list = listed.map((c) => {
      const name = (c.stowaway && s.candidate) || s.crew[c.id] || "";
      return { c, name: name || c.role, role: name ? c.role : "" };
    });
    const stow = CREW.find((c) => c.stowaway);
    if (stow && !s.enlisted && s.stowawayFound) list.push({ c: stow, name: "UNREGISTERED LIFE-FORM", role: "Unknown", stranger: true });
    return list;
  }

  function results(sub) {
    const c = sub.c, s = state;
    const rows = [["SUBJECT", sub.name.toUpperCase() + (sub.role && !sub.stranger ? " (" + sub.role.toUpperCase() + ")" : "")]];
    if (c.droid) {
      rows.push(["CORE TEMPERATURE", "21.0°C (ROOM TEMPERATURE)"], ["HEART RATE", "NONE"], ["ANDROMEDA STRAIN", "NOT APPLICABLE"],
        ["FINDINGS", BIOSCAN.droid], ["RECOMMENDATION", "Return to cleaning duties."]);
      return { rows, bad: false };
    }
    const infected = s.infected === c.id && s.active;
    const cured = s.infected === c.id && s.cured;
    // Each crew post has its own finding, so no two people get the same one.
    const findings = BIOSCAN.findings;
    const own = findings[CREW.indexOf(c) % findings.length];
    const finding = sub.stranger ? BIOSCAN.stranger + " " + own : own;
    if (infected) {
      rows.push(["CORE TEMPERATURE", (39.2 + hash(c.id, "t") * .6).toFixed(1) + "°C (FEVER)"],
        ["HEART RATE", Math.round(112 + hash(c.id, "h") * 16) + " BPM (RAISED)"],
        ["ANDROMEDA STRAIN", "*** DETECTED ***"],
        ["FINDINGS", finding],
        ["RECOMMENDATION", "Isolate in Quarantine immediately and administer the antidote. Consult the Star Corps medical handbook for further instructions."]);
      return { rows, bad: true };
    }
    rows.push(["CORE TEMPERATURE", (36.4 + hash(c.id, "t") * .7).toFixed(1) + "°C (NORMAL)"],
      ["HEART RATE", Math.round(62 + hash(c.id, "h") * 22) + " BPM"],
      ["ANDROMEDA STRAIN", cured ? "CLEARED. ANTIBODIES PRESENT." : "NOT DETECTED"],
      ["FINDINGS", finding],
      ["RECOMMENDATION", cured ? "Fit for duty. Drink plenty of fluids." : sub.stranger ? "Report to the captain." : "Fit for duty."]);
    return { rows, bad: false };
  }

  function render() {
    if (!root || !state) return;
    clearInterval(timer);
    root.innerHTML = "";
    const screen = el("div", "crt scan-screen");
    screen.appendChild(el("p", "dos-cmd", "C:\\JMC> BIOSCAN.EXE"));
    root.appendChild(screen);
    const list = subjects();

    if (scanning) {
      // A short scan with a progress bar, then the full results.
      screen.appendChild(el("p", null, "SCANNING " + scanning.name.toUpperCase() + "..."));
      const bar = el("p", "scan-bar");
      screen.appendChild(bar);
      let step = 0;
      const STEPS = 20;
      const tick = () => {
        bar.textContent = "[" + "█".repeat(step) + "░".repeat(STEPS - step) + "] " + Math.round(step / STEPS * 100) + "%";
        if (step % 2 === 0) Sfx.tick();
        if (step++ >= STEPS) { clearInterval(timer); shown = scanning; scanning = null; Sfx.beep(); render(); }
      };
      tick();
      timer = setInterval(tick, 110);
      return;
    }

    if (shown) {
      const r = results(shown);
      const dl = el("dl", "scan-rows");
      r.rows.forEach(([k, v]) => {
        const hot = r.bad && (k === "ANDROMEDA STRAIN" || k === "CORE TEMPERATURE" || k === "RECOMMENDATION");
        dl.append(el("dt", null, k), el("dd", hot ? "scan-bad" : null, v));
      });
      screen.append(el("p", "scan-title", "BIO-SCAN RESULTS"), dl, el("p", "dos-cmd caret", "C:\\JMC>"));
      const back = el("button", "key", "← Scan someone else");
      back.type = "button";
      back.addEventListener("click", () => { Sfx.click(); shown = null; render(); });
      root.appendChild(back);
      return;
    }

    screen.append(el("p", "scan-title", "MEDICAL BIO-SCAN"),
      el("p", null, "Scan the subject with the hand-held thermometer, then select them for full results."));
    const grid = el("div", "scan-list");
    list.forEach((sub) => {
      const b = el("button", "scan-who");
      b.type = "button";
      b.append(el("span", "scan-name", sub.name), el("span", "scan-role", sub.stranger ? "Not on manifest" : sub.role || " "));
      b.addEventListener("click", () => { Sfx.clunk(); scanning = sub; render(); });
      grid.appendChild(b);
    });
    screen.appendChild(grid);
  }

  return {
    mount(container) { root = container; },
    // s: { crew: { id: name }, science, enlisted, candidate, stowawayFound, infected, active, cured }
    setState(s) {
      const key = JSON.stringify(s);
      if (key === stateKey) return;
      stateKey = key;
      state = s;
      if (shown) shown = subjects().find((x) => x.c === shown.c && !!x.stranger === !!shown.stranger) || null;
      if (!scanning) render();
    },
    reset() { scanning = null; shown = null; render(); }
  };
})();
