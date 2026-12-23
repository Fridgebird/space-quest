// Shared game state. Uses Firebase Realtime Database when configured,
// otherwise localStorage (demo mode: syncs between tabs in one browser only).
//
// State shape: { cleared: { "<alertId>": true, ... }, warped: true, resetAt: <timestamp>,
//   names: { ship, cargo, motto, science: true, crew: { "<crewId>": { name } } },
//   unlocked: { log: true }, raised: { "<alertId>": true },
//   exam: { candidate: "name", answers: { q0: 1, q9: 3 }, passed: true },
//   overrides: { "<alertId>": true },  (alerts the crew chose to override instead of clearing)
//   pathogen: { infected: "<crewId>" },
//   ending: { droid: "caught", stowaway: "enlisted", kibbles: "solved" } }  (Mission Control's choices for the end crawl)

window.GameState = (function () {
  // Firebase 8 is built for older browsers too (the tablet's Chrome can't read Firebase 10).
  const FB_VERSION = "8.10.1";
  const isDemo = !window.FIREBASE_CONFIG;
  const demoKey = "quest-game:" + window.GAME_ID;
  let ref = null;
  let ready = null;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error("Could not load " + src));
      document.head.appendChild(s);
    });
  }

  function init() {
    if (ready) return ready;
    if (isDemo) {
      ready = Promise.resolve();
    } else {
      const base = "https://www.gstatic.com/firebasejs/" + FB_VERSION;
      ready = loadScript(base + "/firebase-app.js")
        .then(() => loadScript(base + "/firebase-database.js"))
        .then(() => {
          firebase.initializeApp(window.FIREBASE_CONFIG);
          ref = firebase.database().ref("games/" + window.GAME_ID);
        });
    }
    return ready;
  }

  function readDemo() {
    try { return JSON.parse(localStorage.getItem(demoKey)) || {}; } catch (e) { return {}; }
  }
  function writeDemo(state) {
    localStorage.setItem(demoKey, JSON.stringify(state));
    window.dispatchEvent(new Event("quest-demo-change"));
  }

  return {
    isDemo,

    // Calls cb(state) now and on every change. Optional onConn(bool) reports connection status.
    subscribe(cb, onConn) {
      return init().then(() => {
        const normalise = (s) => Object.assign({ cleared: {}, warped: false, resetAt: null, names: null, unlocked: {}, raised: {}, exam: {}, pathogen: {}, ending: {}, overrides: {} }, s);
        if (isDemo) {
          const fire = () => cb(normalise(readDemo()));
          window.addEventListener("storage", (e) => { if (e.key === demoKey) fire(); });
          window.addEventListener("quest-demo-change", fire);
          fire();
          if (onConn) onConn(true);
        } else {
          ref.on("value", (snap) => cb(normalise(snap.val())));
          if (onConn) {
            firebase.database().ref(".info/connected").on("value", (s) => onConn(!!s.val()));
          }
        }
      });
    },

    setCleared(id, cleared) {
      return init().then(() => {
        if (isDemo) {
          const s = readDemo();
          s.cleared = s.cleared || {};
          if (cleared) s.cleared[id] = true; else delete s.cleared[id];
          writeDemo(s);
        } else {
          return ref.child("cleared/" + id).set(cleared ? true : null);
        }
      });
    },

    // Unlocks (or locks again) a locked screen, e.g. "log" for the Ship's Log.
    setUnlocked(id, unlocked) {
      return init().then(() => {
        if (isDemo) {
          const s = readDemo();
          s.unlocked = s.unlocked || {};
          if (unlocked) s.unlocked[id] = true; else delete s.unlocked[id];
          writeDemo(s);
        } else {
          return ref.child("unlocked/" + id).set(unlocked ? true : null);
        }
      });
    },

    // Raises (or stands down) an alert that starts on standby, e.g. the stowaway.
    setRaised(id, raised) {
      return init().then(() => {
        if (isDemo) {
          const s = readDemo();
          s.raised = s.raised || {};
          if (raised) s.raised[id] = true; else delete s.raised[id];
          writeDemo(s);
        } else {
          return ref.child("raised/" + id).set(raised ? true : null);
        }
      });
    },

    // The crew override an alert (or withdraw it), so it no longer holds up the warp drive.
    setOverride(id, on) {
      return init().then(() => {
        if (isDemo) {
          const s = readDemo();
          s.overrides = s.overrides || {};
          if (on) s.overrides[id] = true; else delete s.overrides[id];
          writeDemo(s);
        } else {
          return ref.child("overrides/" + id).set(on ? true : null);
        }
      });
    },

    // Saves one exam answer (question number counts from 0; null removes it).
    setExamAnswer(i, value) {
      return init().then(() => {
        if (isDemo) {
          const s = readDemo();
          s.exam = s.exam || {};
          s.exam.answers = s.exam.answers || {};
          if (value == null) delete s.exam.answers["q" + i]; else s.exam.answers["q" + i] = value;
          writeDemo(s);
        } else {
          return ref.child("exam/answers/q" + i).set(value == null ? null : value);
        }
      });
    },

    // The name entered at the start of the exam.
    setExamCandidate(name) {
      return init().then(() => {
        if (isDemo) {
          const s = readDemo();
          s.exam = s.exam || {};
          s.exam.candidate = name || undefined;
          writeDemo(s);
        } else {
          return ref.child("exam/candidate").set(name || null);
        }
      });
    },

    setExamPassed(passed) {
      return init().then(() => {
        if (isDemo) {
          const s = readDemo();
          s.exam = s.exam || {};
          if (passed) s.exam.passed = true; else delete s.exam.passed;
          writeDemo(s);
        } else {
          return ref.child("exam/passed").set(passed ? true : null);
        }
      });
    },

    // Which crew member has the pathogen (a crew id from CREW, or null).
    setInfected(id) {
      return init().then(() => {
        if (isDemo) {
          const s = readDemo();
          s.pathogen = id ? { infected: id } : {};
          writeDemo(s);
        } else {
          return ref.child("pathogen/infected").set(id || null);
        }
      });
    },

    // Mission Control's answer to one of the ending questions (ENDING.outcomes in config.js).
    setEnding(key, value) {
      return init().then(() => {
        if (isDemo) {
          const s = readDemo();
          s.ending = Object.assign({}, s.ending, { [key]: value || null });
          writeDemo(s);
        } else {
          return ref.child("ending/" + key).set(value || null);
        }
      });
    },

    setWarped() {
      return init().then(() => {
        if (isDemo) {
          const s = readDemo();
          s.warped = true;
          writeDemo(s);
        } else {
          return ref.child("warped").set(true);
        }
      });
    },

    // Saves the ship and crew names from Mission Control.
    setNames(names) {
      return init().then(() => {
        if (isDemo) {
          const s = readDemo();
          s.names = names;
          writeDemo(s);
        } else {
          return ref.child("names").set(names);
        }
      });
    },

    // Raises every alert again, puts the standby alerts back on standby, locks the Ship's Log,
    // wipes the exam and the ending choices, and sends the tablet back to the log-on screen. The ship and crew names are kept.
    reset() {
      const resetAt = Date.now();
      return init().then(() => {
        if (isDemo) return writeDemo({ resetAt, names: readDemo().names || null });
        return ref.update({ cleared: null, warped: null, unlocked: null, raised: null, exam: null, pathogen: null, ending: null, overrides: null, resetAt });
      });
    }
  };
})();
