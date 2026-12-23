// The end story: turns ENDING (config.js) and the game state into the scrolling text.
// Shared by the tablet (which shows it) and Mission Control (which picks the outcomes).
window.EndingStory = (function () {
  // The answer used for one question: Mission Control's choice, or the automatic one.
  function outcome(o, state) {
    const chosen = state.ending && state.ending[o.key];
    if (chosen && o.options.some((opt) => opt.value === chosen)) return chosen;
    if (o.auto === "exam" && state.exam && state.exam.passed && o.options.some((opt) => opt.value === "enlisted")) return "enlisted";
    if (o.auto === "exam" && state.overrides && state.overrides[EXAM.clears] && !(state.cleared && state.cleared[EXAM.clears])
      && o.options.some((opt) => opt.value === "ignored")) return "ignored";
    return o.options[0].value;
  }

  function nameOf(state, id) {
    const crew = (state.names && state.names.crew) || {};
    return (crew[id] && crew[id].name) || "";
  }

  // Fills in {ship}, {cargo}, {captain} and {stowaway}, and capitalises the first letter.
  function fill(text, state) {
    const n = state.names || {};
    const stowaway = (state.exam && state.exam.candidate) || nameOf(state, "stowaway") || "the stowaway";
    const out = String(text)
      .replace(/\{ship\}/g, n.ship || SHIP.name)
      .replace(/\{cargo\}/g, n.cargo || "")
      .replace(/\{captain\}/g, nameOf(state, "captain") || "")
      .replace(/\{stowaway\}/g, stowaway)
      .replace(/ {2,}/g, " ")
      .replace(/ ([,.])/g, "$1");
    return out.charAt(0).toUpperCase() + out.slice(1);
  }

  // Everything the scroll shows, in order.
  function story(state) {
    const n = state.names || {};
    const paras = [].concat(ENDING.intro || []);
    if (ENDING.cargo && n.cargo) paras.push(ENDING.cargo);
    (ENDING.outcomes || []).forEach((o) => {
      const value = outcome(o, state);
      const opt = o.options.find((x) => x.value === value);
      if (opt && opt.text) paras.push(opt.text);
    });
    paras.push.apply(paras, ENDING.outro || []);

    // The crew list: everyone with a name, in manifest order. The stowaway only if enlisted.
    const credits = [];
    CREW.forEach((c) => {
      if (c.optional && !n.science) return;
      if (c.stowaway) {
        if (state.exam && state.exam.passed) credits.push([c.role, state.exam.candidate || nameOf(state, c.id)]);
        return;
      }
      if (c.droid) { const droid = nameOf(state, c.id); credits.push([c.role, "Unit #ZX29B" + (droid ? " (" + droid + ")" : "")]); return; }
      const name = nameOf(state, c.id);
      if (name) credits.push([c.role, name]);
    });

    return {
      episode: ENDING.episode || "",
      heading: ENDING.heading || "",
      paras: paras.map((p) => fill(p, state)),
      creditsTitle: ENDING.creditsTitle ? fill(ENDING.creditsTitle, state) : "",
      credits: credits.filter(([, name]) => name)
    };
  }

  return { outcome, story, fill };
})();
