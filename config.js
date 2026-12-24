// ============================================================
//  GAME SETTINGS: edit this file to set up your game
// ============================================================

// 1) Your Firebase config (see SETUP.md).
//    If this is null, the game runs in DEMO MODE: alerts only sync
//    between tabs in the same browser on the same computer.
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyBwn0jBFqtQF--tG1056Rk7rr46CQp2UCc",
  authDomain: "space-quest-2626.firebaseapp.com",
  databaseURL: "https://space-quest-2626-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "space-quest-2626",
  storageBucket: "space-quest-2626.firebasestorage.app",
  messagingSenderId: "196760443741",
  appId: "1:196760443741:web:673bcc5035a7c2acfde6b4",
  measurementId: "G-S09XHQ4KTS"
};

// 2) A name for this game's data. Change it to start a completely fresh game.
window.GAME_ID = "space-quest-2626";

// 3) The admin page only opens with ?key=<this>, e.g. admin.html?key=rudolph
window.ADMIN_KEY = "rudolph";

// 4) The ship. Its name and cargo are filled in from Mission Control on the day; these
//    are only shown until then. The header and log-on screen show `shortPrefix` + name
//    (e.g. "JMC Gravy Boat"); About the Ship shows `owner` + `prefix` + name in full.
//    Each `details` row is a line on the About the Ship monitor.
window.SHIP = {
  name: "[Ship name]",
  cargo: "[Cargo]",
  owner: "Jupiter Mining Corporation",
  prefix: "SS",
  shortPrefix: "JMC",
  type: "Solar class bulk carrier",
  details: [
    ["Builder", "Lunar Drydock Co., yard no. 2626"],
    ["Registry", "SCB-2626-0451"],
    ["Home port", "Peebles Space Dock, Earth"]
  ],
  plateNote: "Max load 48,000 t · DO NOT EXCEED (again)"
};

// 5) Crew Manifest screen: one entry per post. Names are added from Mission
//    Control on the day; the manifest lists the crew alphabetically by name. `rank` is shown on the personnel file.
//    The `optional: true` post is for an extra player: it only appears when you tick "Playing today" in Mission Control.
//    `droid: true` is the ship's own droid: it has no stasis pod.
//    `stowaway: true` is the stowaway: only listed once they pass the Star Corps exam,
//    and then in the stasis pod nobody else used. The stowaway is otherwise never
//    listed, and stasis pod 5 is skipped, as a clue that someone else used it.
//    Don't change an `id` once names have been entered.
window.CREW = [
  { id: "captain", role: "Captain", rank: "Captain", staff: "2626-0001" },
  { id: "first", role: "First Officer", rank: "Commander", staff: "2626-0117" },
  { id: "engineer", role: "Chief Engineer", rank: "Lieutenant Commander", staff: "2626-0451" },
  { id: "helm", role: "Navigator", rank: "Lieutenant", staff: "2626-0880" },
  { id: "medical", role: "Medical Officer", rank: "Lieutenant Commander", staff: "2626-1203" },
  { id: "security", role: "Chief Security Officer", rank: "Lieutenant", staff: "2626-0640" },
  { id: "science", role: "Science Officer", rank: "Lieutenant", staff: "2626-0973" },
  { id: "comms", role: "Communications Officer", rank: "Lieutenant (junior grade)", staff: "2626-0042", optional: true },
  { id: "droid", role: "Service Droid", rank: "None (ship's property)", staff: "N/A", droid: true },
  { id: "stowaway", role: "Ensign (temporary, enlisted in flight)", rank: "Ensign", staff: "2626-1225", stowaway: true }
];
// The stasis pod nobody on the manifest uses.
window.EMPTY_POD = 5;

// 6) Messages screen. The first message types itself out when the crew log on.
//    Each string in `body` is a paragraph.
window.MESSAGES = [
  {
    from: "Ship's Computer",
    subject: "Emergency cryosleep revival",
    body: [
      "Crew, you have been awoken from cryosleep because the ship has fallen out of hyperwarp on our journey back to Earth. The ship is currently lost in deep space. Multiple ship systems have raised alerts. All alerts must be cleared before you can engage the warp drive and continue our journey to reach Earth in time for the Star Corps Xmas Party.",
      "Because you have been abruptly woken from cryosleep, you may be suffering from memory loss. This is normal and is called stasis amnesia. You can familiarise yourselves with your identities using the crew manifest."
    ]
  }
];

// 7) The ending, after the Warp button is pressed: warp, Earth, then a scrolling story of
//    what happened next, then the final screen.
//    In the text, {ship} is the ship's name, {cargo} the cargo, {captain} the Captain's name
//    and {stowaway} the stowaway's name (or "the stowaway" if nobody knows it).
//    Each paragraph starts with a capital letter automatically.
window.ENDING = {
  // The final screen
  title: "Welcome home, crew",
  text: "Docked at Peebles Space Dock, just in time for the Star Corps Xmas Party.",
  // The party photo for the final screen is chosen on the tablet itself and never uploaded:
  // open the game with ?photo on the end of the address (…/space-quest/?photo).
  // (You could instead put a file name here, but files here are on the public website.)
  photo: "",

  // The scrolling story
  episode: "Episode 2626",
  heading: "Homecoming",
  intro: [
    "With its warp drive back online, the {ship} leapt back into hyperwarp and dropped out over Earth with hours to spare."
  ],
  // Only added when the cargo has been named in Mission Control.
  cargo: "Its cargo of {cargo} was signed for at Peebles Space Dock, only slightly chewed.",

  // Mission Control asks you each `question` and the story uses the paragraph for your answer.
  // `auto` picks an answer if you leave it blank: "exam" means Enlisted if the stowaway passed
  // the exam, "Found, not dealt with" if the crew overrode the life-form alert, otherwise the first option.
  outcomes: [
    { key: "droid", question: "Did the crew work out that Unit #ZX29B caused the damage?",
      options: [
        { value: "free", label: "No", text: "Nobody ever found out who spilled the cleaning fluid. Unit #ZX29B was named Droid of the Month for its tireless polishing, and has been put in charge of the warp drive control desk for the next voyage." },
        { value: "caught", label: "Yes", text: "A Star Corps inquiry confirmed what the crew had worked out: Unit #ZX29B spilled cleaning fluid on the warp drive control desk, unplugged the main power coupling, smashed the wiring diagram and locked the Ship's Log to hide it all. It has been reassigned to toilet descaling. Permanently." }
      ] },
    { key: "stowaway", question: "What happened to the stowaway?", auto: "exam",
      options: [
        { value: "undiscovered", label: "Never found", text: "Nobody noticed that one of the crew had never been on the crew manifest. At Peebles Space Dock, the Earth Port Authority quietly led {stowaway} away for questioning, exactly as Star Corps procedure required." },
        { value: "ignored", label: "Found, not dealt with", text: "The crew found the stowaway but could not bring themselves to follow Directive 1066. Captain {captain} now faces a court-martial, postponed until after the party. In the meantime, {stowaway} has been given a job in the galley. Mostly curry." },
        { value: "ejected", label: "Ejected", text: "Under Directive 1066, {stowaway} was ejected through the airlock. They were picked up two days later by a passing ice-cream van, and are said to be considering legal action." },
        { value: "enlisted", label: "Enlisted", text: "Ensign {stowaway}, who stowed away on Mongo, passed the Star Corps Entrance Exam and was enlisted under Directive 8810. Their first official duty was carrying the trifle at the Star Corps Xmas Party." }
      ] },
    { key: "kibbles", question: "Did the crew work out where the kibbles came from?",
      options: [
        { value: "unsolved", label: "No", text: "Nobody ever found out how the kibbles got aboard. Some are believed to be living in the main hold to this day. Listen carefully and you may hear them giggling." },
        { value: "solved", label: "Yes", text: "The crew traced the kibble spores to luggage that had skipped decontamination on Mongo. Mongo has been added to the Star Corps list of kibble-infested worlds." }
      ] }
  ],

  outro: [
    "And so the crew of the {ship}, still a little hazy from stasis amnesia, walked into the Star Corps Xmas Party just as the crackers were being pulled.",
    "Merry Christmas, crew."
  ],
  // The crew list at the end of the scroll (names from Mission Control; the stowaway only if enlisted).
  creditsTitle: "The crew of the {ship}"
};

// 8) The alerts. Each one is a red warning light on the Alerts screen (green once
//    cleared), with a rubber button beside it that shows `instructions` on the monitor.
//    id            A unique short name. Don't change it during a game.
//    title         The words on the warning light.
//    clearedTitle  OPTIONAL. The words on the light once it's cleared and green.
//    instructions  What the monitor shows while the alert is active. Each string is a paragraph.
//    clearedText   What the monitor shows once it's cleared.
//    code          OPTIONAL. If set, the crew clear this alert themselves by entering
//                  this code under the monitor (capitals and spaces don't matter).
//    wiring        OPTIONAL. If set, the crew clear this alert by wiring terminals together
//                  under the monitor. `left` and `right` are the terminal labels, and
//                  `solution` says which right terminal each left terminal connects to.
//    checklist     OPTIONAL. If true, the monitor has a button to the warp core start-up
//                  controls (see checklist-design.md), and the crew clear it there.
//    biosensors    OPTIONAL. If true, the monitor has a button to the bio sensors
//                  diagnostic (see BIO_SENSORS below), and the crew clear it there.
//    bioscan       OPTIONAL. If true, the monitor has a button to the medical bio-scan
//                  (see BIOSCAN below). You choose the infected crew member and clear it.
//    If none of these is set, only you can clear the alert, from Mission Control.
//
//    Alerts can also start on standby: an unlit light that doesn't count against the warp
//    drive until it's raised. Raising it lights it red with an alarm.
//    standby       If true, the alert starts on standby.
//    standbyTitle  The words on the light while it's on standby.
//    standbyText   What the monitor shows while it's on standby.
//    raisedBy      OPTIONAL. The id of another alert: this one is raised automatically a few
//                  seconds after that one is cleared. Otherwise you raise it from Mission Control.
//    override      OPTIONAL. If set, the crew can choose to override this alert instead of clearing
//                  it, once it's the only thing holding up the warp drive. Its light turns amber.
//                  These are the words used on the button and the monitor.
//    klaxon        OPTIONAL. If true, the alarm keeps sounding every few seconds once it's
//                  raised, until someone presses the button beside its light.
window.ALERTS = [
  {
    id: "warp-core", title: "Warp core offline", clearedTitle: "Warp core online",
    instructions: [
      "The warp core is offline. Complete the Electrical, Dilithium and Plasma checklists to bring it online.",
      "Open the warp core controls below."
    ],
    clearedText: "Supersonic combustion engine running. Warp core online.",
    checklist: true
  },
  {
    // (The id stays "control-rods" so saved games keep working; they're fuel rods now.)
    id: "control-rods", title: "Warp drive fuel rods depleted", clearedTitle: "Warp drive fuel rods",
    instructions: [
      "The warp drive has used up its fuel. Fresh hyperwarp fuel rods are held in the containment cask in Radioactive Storage and must be taken to the warp drive in Engineering. The warp drive needs five rods.",
      "WARNING: inside Radioactive Storage the rods are stable, so take them out of the cask one at a time by their caps. Outside Radioactive Storage, fuel rods are only stable inside a closed human containment ring: five crew members, each rod held between two of them by its insulated caps, one fingertip on each end. Never touch the shaft. Never break the ring.",
      "Fuel rods only hold their charge as a set of five. Drop one and all five go flat. Flat rods are safe, but must all be taken back to the cask in Radioactive Storage to recharge."
    ],
    clearedText: "Fuel rods loaded. Warp drive fuelled."
  },
  {
    id: "power-coupling", title: "Main power coupling",
    instructions: [
      "The main power coupling is disconnected. Restore the wiring using the ship's wiring diagram.",
      "Tap a plug, then another plug, to connect them. Tap a connected plug to unplug its wire."
    ],
    clearedText: "Main power coupling restored.",
    // 12 plugs round a dial like a clock face (12 at the top), matching the jigsaw.
    // `solution` lists the plugs each wire joins.
    wiring: {
      plugs: 12,
      solution: [[1, 12], [2, 10], [3, 8], [4, 7], [5, 9], [6, 11]]
    }
  },
  {
    id: "navicom", title: "Navicom destination not set", clearedTitle: "Navicom destination set",
    instructions: ["The ship has dropped out of hyperwarp and the previous Navicom destination has been automatically cleared.",
      "Plot a course using the astronavigation charts, then enter the course code below."],
    clearedText: "Destination set: Earth. Course plotted.",
    code: "THX1138"
  },
  {
    id: "bio-sensors", title: "Ship-wide bio sensors offline", clearedTitle: "Ship-wide bio sensors",
    instructions: ["The bio sensor array is offline and auto-recovery has failed. Run the diagnostic below."],
    clearedText: "Bio sensors online. Scanning ship...",
    biosensors: true
  },
  {
    id: "stowaway", title: "Unregistered life-form", standbyTitle: "Intruder detection", clearedTitle: "Intruder detection",
    standby: true, raisedBy: "bio-sensors",
    standbyText: ["No data: the ship-wide bio sensors are offline."],
    instructions: ["Unregistered humanoid life-form detected on crew deck.", "Possible stowaway. Alert security team."],
    clearedText: "Stowaway situation resolved.",
    override: {
      holdTitle: "WARP ON HOLD: LIFE-FORM ABOARD",
      offer: "All other systems are ready. The warp drive is on hold until this life-form is dealt with, or the Captain overrides the alert.",
      button: "Captain's override",
      warning: ["CAPTAIN'S OVERRIDE. The ship will return to Earth with an unregistered life-form on board. This will be reported to the Earth Port Authority on arrival.",
        "WARNING: failure to follow Star Corps Directives on stowaways is a court-martial offence. The Captain is advised to read ALL the Directives before continuing.",
        "Previous override on record: 2626-12-21 21:50, Mongo.",
        "Does the Captain accept full responsibility?"],
      confirm: "Yes, override the alert",
      doneText: ["Alert overridden on the Captain's authority. Unregistered life-form still on board.", "Warp drive released."],
      withdraw: "Withdraw override"
    }
  },
  {
    id: "pathogen", title: "Pathogen detected", standbyTitle: "Pathogen monitor", clearedTitle: "Pathogen monitor",
    standby: true, bioscan: true, klaxon: true,
    standbyText: ["Air conditioning filters clear. No pathogens detected."],
    instructions: ["Pathogen known as the Andromeda Strain detected in the air conditioning system. Levels indicate one crew member is infected.",
      "Medical officer: scan each crew member in turn with the yellow standard issue medical scanner and run bio-scan to identify the infected crew member.",
      "Recommended procedure: isolate the infected crew member in Quarantine and consult the medical handbook for the antidote."],
    clearedText: "Andromeda strain eradicated. Patient recovering."
  },
  {
    id: "infestation", title: "Infestation detected", standbyTitle: "Biohazard monitor", clearedTitle: "Biohazard monitor",
    standby: true, klaxon: true,
    standbyText: ["No biohazards detected."],
    instructions: ["Kibble infestation detected in the main hold. Assemble an extermination squad.", "See the Star Corps safety notice: Beware of Kibbles."],
    clearedText: "Infestation contained."
  }
];
// The title of the warp core start-up controls screen.
window.CONTROLS_TITLE = "Warp Core Start-up";
// A strip of masking tape stuck on the Alerts board, in marker pen. A hint that the crew
// must shout between rooms. Set to "" to remove it.
window.ALERTS_NOTE = "Ship-wide intercom system is STILL broken, guys!";

// 9) The status board on the Alerts screen. Lights are shown in this order: an
//    `{ alert: "<id>" }` entry is that alert's light; every other entry is a ship system
//    that's always green (nominal), just for show, with `text` paragraphs for the monitor.
window.SYSTEMS = [
  { alert: "warp-core" },
  { id: "life-support", title: "Life support", text: ["Oxygen 20.9%. CO2 0.04%. Cabin pressure 101 kPa.", "All within limits."] },
  { id: "hull", title: "Hull integrity", text: ["Hull integrity 98.2%.", "Minor dents on the cargo bay doors. Still there from last time."] },
  { alert: "control-rods" },
  { id: "gravity", title: "Artificial gravity", text: ["Gravity 1.00 g.", "Nominal."] },
  { alert: "power-coupling" },
  { id: "dampers", title: "Inertial dampers", text: ["Inertial dampers nominal."] },
  { id: "stasis", title: "Stasis bay", text: ["Stasis pods powered down. Revival complete."] },
  { alert: "navicom" },
  { id: "reclamation", title: "Waste reclamation", text: ["Waste reclamation nominal. Do not ask what's in the soup."] },
  { alert: "bio-sensors" },
  { alert: "stowaway" },
  { id: "galley", title: "Galley food dispenser", text: ["Food dispenser nominal. Menu: curry, curry or curry."] },
  { alert: "infestation" },
  { alert: "pathogen" },
  { id: "arcade", title: "Crew arcade machine", text: ["High score: SERVICE DROID, 9,999,999.", "Space Invaders unplugged on the Captain's orders, after the crew mistook a real alien fleet for level 12.", "Asteroids out of order. The asteroids are real and are outside."] },
  { id: "airlocks", title: "Airlock seals", text: ["All airlock seals holding."] },
  { id: "hot-water", title: "Hot water", text: ["Hot water available. Showers limited to 3 minutes."] }
];

// 10) Ship's Log menu item. It's locked with the Klatchian cipher: a sudoku in glyphs
//     (see glyphs.js for which glyph is which digit). `puzzle` is the grid row by row,
//     0 for a blank square. Each mark is a coloured square the crew must solve: `r` and
//     `c` count from 1 (row from the top, column from the left), and `answer` is its digit.
//     Once unlocked, the log shows `entries` (time, text).
window.SHIP_LOG = {
  cipher: {
    puzzle: [
      "024380000", "000006007", "058000400",
      "400010000", "000705000", "000020008",
      "001000670", "300500000", "000049210"
    ],
    marks: [
      { colour: "Blue", r: 2, c: 3, answer: 9 },
      { colour: "Pink", r: 6, c: 7, answer: 3 },
      { colour: "Green", r: 8, c: 5, answer: 7 }
    ]
  },
  entries: [
    // The hidden story: a stowaway boarded at Mongo (with kibble spores in their luggage),
    // and the service droid (Unit #ZX29B: the GM wears that serial number on an arm) caused
    // every other fault, then locked this log to hide it. Times are galactic standard time.
    ["2626-12-21 19:30", "CAPTAIN: Docked at Mongo. Cargo loaded and signed for. All crew through decontamination before boarding."],
    ["2626-12-21 21:50", "CAPTAIN: Pre-flight bio-scan reports one unregistered life-form on board. Ship searched. Nothing found. Under Star Corps procedure, departure is not to be delayed. Earth Port Authority to be notified on arrival."],
    ["2626-12-21 22:04", "AUTO: Crew in stasis. Hyperwarp engaged. Destination: Earth. Unit #ZX29B on watch."],
    ["2626-12-22 01:12", "AUTO: Intruder alarm, stasis bay."],
    ["2626-12-22 03:16", "AUTO: Intruder alarm, stasis bay. (412th time.)"],
    ["2626-12-22 03:17", "AUTO: Bio sensor array shut down. User: UNIT #ZX29B. Reason given: \"Too noisy.\""],
    ["2626-12-22 11:40", "AUTO: Stasis pod lids polished by Unit #ZX29B. Pod lids now 340% shinier than regulation. Crew may need sunglasses on revival."],
    ["2626-12-23 00:15", "AUTO: Unit #ZX29B has watched holo-films 1 to 14. Tape 15 found chewed by something."],
    ["2626-12-23 03:29", "CCTV CAM 4, ENGINEERING: Unit #ZX29B polishing the warp drive control desk, ready for arrival at Earth. Bucket of cleaning fluid placed on the desk."],
    ["2626-12-23 03:41", "AUTO: Liquid detected on warp drive control desk. Emergency drop from hyperwarp."],
    ["2626-12-23 03:41", "AUTO: Navicom course cleared automatically."],
    ["2626-12-23 03:41", "AUTO: Warp acceleration fuel rods spent."],
    ["2626-12-23 03:44", "CCTV CAM 4, ENGINEERING: Cleaning fluid dripping into the main power coupling."],
    ["2626-12-23 03:45", "CCTV CAM 4, ENGINEERING: Unit #ZX29B seen unplugging every wire to clean the contacts."],
    ["2626-12-23 03:52", "CCTV CAM 4, ENGINEERING: Unit #ZX29B detected knocking the wiring diagram off the wall with its mop. Diagram smashed."],
    ["2626-12-23 03:53", "CCTV CAM 4, ENGINEERING: Unit #ZX29B seen sweeping up pieces."],
    ["2626-12-23 03:58", "AUTO: Unit #ZX29B attempting to reconnect the main power coupling. Refused: Unit #ZX29B is not certified for electrical work."],
    ["2626-12-23 04:09", "AUTO: All CCTV cameras switched off. User: UNIT #ZX29B."],
    ["2626-12-23 04:10", "AUTO: Ship's Log locked with Klatchian cipher. User: UNIT #ZX29B."],
    ["2626-12-23 04:11", "AUTO: Ship lost in deep space. Multiple alerts. Emergency crew revival started."]
  ]
};

// 11) Bio sensors diagnostic. The core dump is a text stereogram: each word of `command`
//     floats out of it at its `spots` entry ([row, column], row 0 to 21, column 15 to 75),
//     top to bottom. The crew build the command from the `words` tiles, which also make
//     up the rest of the dump. A command word mustn't have a doubled letter (like the OO in
//     REBOOT) or be longer than 12 characters, or it won't float cleanly.
window.BIO_SENSORS = {
  command: ["RESTART", "LIFESIGNS", "/FORCE"],
  spots: [[4, 33], [11, 50], [17, 23]],
  words: ["RUN", "REBOOT", "RESTART", "PURGE", "FLUSH", "SCAN", "BIOSCAN", "LIFESIGNS", "CACHE", "SENSORS", "ARRAY",
    "KERNEL", "NODE", "DECK7", "/ALL", "/FORCE", "/QUIET", "/Y", "-RF"],
  clearedText: "Scanning ship for life-forms...",
  // Added on the diagnostic screen once the stowaway alert has been raised.
  foundText: "WARNING: 1 UNREGISTERED HUMANOID LIFE-FORM DETECTED ON CREW DECK. SEE ALERTS."
};

// 12) Star Corps menu item: a terminal with the Entrance Examination and some screens
//     that are just there for atmosphere. Each screen has a `title` and `lines` (paragraphs).
window.STAR_CORPS = {
  screens: [
    // The tablet's list. The printed poster (directives.html) has a DIFFERENT list, so the
    // crew must find and read it for the exam; only 1066 and 8810 (the stowaway pair)
    // are on both, and the poster copies those two from here.
    { title: "Star Corps Directives", lines: [
      "Directive 34: No crew member may operate the food dispenser while wearing oven gloves.",
      "Directive 101: No running in the corridors.",
      "Directive 147: Crew must not eat the cargo.",
      "Directive 512: The last crew member to leave the Bridge must turn off the lights.",
      "Directive 1066: Any stowaway discovered aboard while the crew is out of hyperwarp stasis shall be ejected through the nearest airlock without delay. Failure to comply is a court-martial offence.",
      "Directive 2112: The ship's droid may not be ordered to clean anything that is still moving.",
      "Directive 3141: To save time, pi is to be rounded to 3 in all ship's calculations.",
      "Directive 5001: A crew member who has not been told about a directive is still bound by it.",
      "Directive 6502: The ship's computer is always right. Crew who disagree must fill in form 6502-B.",
      "Directive 8810: In a crisis, the Captain is authorised to enlist any person not on the crew manifest to the temporary rank of Ensign, on completion of the Star Corps Entrance Examination.",
      "Directive 12950: The Officers' Mess is for officers only. Ensigns may enter on Tuesdays.",
      "Directive 66013: The Captain's chair is reserved for the Captain. Sitting in it \"just to see what it feels like\" is a disciplinary offence."
    ] },
    { title: "Galley Menu", lines: [
      "MONDAY: Curry.",
      "TUESDAY: Curry.",
      "WEDNESDAY: Leftover curry.",
      "THURSDAY: Chef's surprise (curry).",
      "FRIDAY: Fish-shaped protein bar.",
      "SATURDAY: Curry-flavoured ice cream.",
      "SUNDAY: Roast dinner. (Curry.)",
      "Please do not ask the food dispenser for a cup of tea. It will try."
    ] },
    { title: "Duty Rota", lines: [
      "Hull scrubbing: ALL CREW (in stasis, so: nobody).",
      "Toilet descaling: SERVICE DROID.",
      "Polishing the captain's chair: SERVICE DROID.",
      "Everything else: SERVICE DROID."
    ] },
    { title: "Holo-Film Library", lines: [
      "1. Attack of the Space Kibbles (cert. 15)",
      "2. Love Among the Asteroids",
      "3. Mining Safety Procedures, Volume 9 (4 hours)",
      "4. The Princess Bride",
      "5. The Christmas Angel",
      "6. Revenge of the Toaster Droid",
      "7. Four Weddings and a Black Hole",
      "8. THX 1138 (vintage, 1971)",
      "9. Lost in Space, Again (a documentary)",
      "10. Brief Encounter with a Comet",
      "11. My Captain Is a Robot (cert. U)",
      "12. The Curry That Ate Deck 7",
      "13. Escape from the Officers' Mess",
      "14. Warp Core Maintenance: The Musical",
      "Tapes 15 to 212 have been chewed by something."
    ] }
  ]
};

// 13) Star Corps Entrance Examination. The crew can change any answer at any time; marking
//     only ever says PASS or FAIL, never the score or which answers are wrong. They can resubmit straight away.
//     passMark      How many answers must be right to pass.
//     clears        The alert that clears on a pass (the stowaway then joins the manifest).
//     The exam marks itself: submitting passes automatically when at least `passMark`
//     answers are right. (Mission Control's Pass now button is only an override.)
//     Each question has `q`, `options` (the choices shown, A to D) and `answer` (which
//     option is right, counting from 0: 0 = A, 1 = B, 2 = C, 3 = D). Mix up which letter
//     is right from question to question.
//     In an option, {motto} is replaced by the Star Corps motto typed into Mission Control
//     (from the pre-game exercise).
window.EXAM = {
  passMark: 10,
  clears: "stowaway",
  questions: [
    { q: "What is the approximate speed of light in a vacuum?", options: ["30,000 km per second", "300,000 km per second", "3,000,000 km per second", "1,235 km per hour"], answer: 1 },
    { q: "This ship's cargo hold is three quarters full. Using the ship's maximum load, how many tonnes of cargo are on board?", options: ["12,000 t", "32,000 t", "36,000 t", "40,000 t"], answer: 2 },
    { q: "How many chambers does the human heart have?", options: ["2", "3", "4", "6"], answer: 2 },
    { q: "Ewoks inhabit the moon of which planet?", options: ["Tatooine", "Ceti Alpha VI", "Vogsphere", "Endor"], answer: 3 },
    { q: "Which Star Corps directive covers use of airlocks as a shortcut?", options: ["101", "363", "9120", "42241"], answer: 2 },
    { q: "Roughly how much would a 60 kg crew member weigh on the Moon?", options: ["The same", "About half", "About a sixth", "Nothing at all"], answer: 2 },
    { q: "A shuttle travels 600 km in 2 hours. What is its average speed?", options: ["120 km/h", "300 km/h", "600 km/h", "1,200 km/h"], answer: 1 },
    { q: "Which gas do plants take in to make their food?", options: ["Oxygen", "Nitrogen", "Carbon dioxide", "Helium"], answer: 2 },
    { q: "According to Star Corps directive 4471, what should alien species be offered on first contact?", options: ["Flowers", "Biscuit", "Compliments", "Money"], answer: 1 },
    { q: "What is the Star Corps motto?", options: ["Ad astra, ad nauseam", "Boldly going, slightly lost", "{motto}", "We came, we saw, we filled in the form"], answer: 2 }
  ]
};

// 14) Medical bio-scan, for the pathogen alert. The medical officer taps a crew member to
//     scan them. The one you choose in Mission Control shows a fever and the Andromeda
//     strain; everyone else gets a clean bill of health plus one of these `findings`
//     (each person always gets the same one).
window.BIOSCAN = {
  findings: [
    "Mince pie levels: dangerously high.",
    "Tinsel fragments detected in left ear.",
    "Mild space-sickness. Avoid the curry.",
    "Vitamin D: deficient (no sunlight for 3 years).",
    "Chronic sock loss.",
    "Sarcasm gland: enlarged.",
    "Traces of curry in bloodstream.",
    "Severe allergy to hard work.",
    "Heart rate rises sharply near chocolate.",
    "Stasis lag. Will be grumpy until Tuesday.",
    "Snores at 94 decibels.",
    "Brain activity: present (just)."
  ],
  droid: "No biological life signs.",
  stranger: "Subject not found in the crew database."
};
