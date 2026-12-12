"use strict";

const STORAGE_KEY = "okno-v1";
const MAX_PEOPLE = 6;

const GROUPS = [
  ["Europa", [
    ["Warszawa", "Europe/Warsaw"],
    ["Londyn", "Europe/London"],
    ["Dublin", "Europe/Dublin"],
    ["Lizbona", "Europe/Lisbon"],
    ["Paryż", "Europe/Paris"],
    ["Madryt", "Europe/Madrid"],
    ["Berlin", "Europe/Berlin"],
    ["Rzym", "Europe/Rome"],
    ["Amsterdam", "Europe/Amsterdam"],
    ["Bruksela", "Europe/Brussels"],
    ["Zurych", "Europe/Zurich"],
    ["Wiedeń", "Europe/Vienna"],
    ["Praga", "Europe/Prague"],
    ["Bratysława", "Europe/Bratislava"],
    ["Budapeszt", "Europe/Budapest"],
    ["Wilno", "Europe/Vilnius"],
    ["Ryga", "Europe/Riga"],
    ["Tallinn", "Europe/Tallinn"],
    ["Sztokholm", "Europe/Stockholm"],
    ["Oslo", "Europe/Oslo"],
    ["Kopenhaga", "Europe/Copenhagen"],
    ["Helsinki", "Europe/Helsinki"],
    ["Ateny", "Europe/Athens"],
    ["Bukareszt", "Europe/Bucharest"],
    ["Sofia", "Europe/Sofia"],
    ["Zagrzeb", "Europe/Zagreb"],
    ["Belgrad", "Europe/Belgrade"],
    ["Kijów", "Europe/Kyiv"],
    ["Moskwa", "Europe/Moscow"],
    ["Stambuł", "Europe/Istanbul"],
    ["Reykjavík", "Atlantic/Reykjavik"]
  ]],
  ["Ameryka", [
    ["Nowy Jork", "America/New_York"],
    ["Waszyngton", "America/New_York"],
    ["Toronto", "America/Toronto"],
    ["Chicago", "America/Chicago"],
    ["Denver", "America/Denver"],
    ["Los Angeles", "America/Los_Angeles"],
    ["Vancouver", "America/Vancouver"],
    ["Anchorage", "America/Anchorage"],
    ["Honolulu", "Pacific/Honolulu"],
    ["Meksyk", "America/Mexico_City"],
    ["Bogota", "America/Bogota"],
    ["Lima", "America/Lima"],
    ["São Paulo", "America/Sao_Paulo"],
    ["Buenos Aires", "America/Argentina/Buenos_Aires"],
    ["Santiago", "America/Santiago"]
  ]],
  ["Azja i Pacyfik", [
    ["Dubaj", "Asia/Dubai"],
    ["Tel Awiw", "Asia/Jerusalem"],
    ["Karaczi", "Asia/Karachi"],
    ["Delhi", "Asia/Kolkata"],
    ["Dżakarta", "Asia/Jakarta"],
    ["Bangkok", "Asia/Bangkok"],
    ["Singapur", "Asia/Singapore"],
    ["Kuala Lumpur", "Asia/Kuala_Lumpur"],
    ["Hongkong", "Asia/Hong_Kong"],
    ["Szanghaj", "Asia/Shanghai"],
    ["Tajpej", "Asia/Taipei"],
    ["Tokio", "Asia/Tokyo"],
    ["Seul", "Asia/Seoul"],
    ["Perth", "Australia/Perth"],
    ["Sydney", "Australia/Sydney"],
    ["Melbourne", "Australia/Melbourne"],
    ["Auckland", "Pacific/Auckland"]
  ]],
  ["Afryka", [
    ["Kair", "Africa/Cairo"],
    ["Lagos", "Africa/Lagos"],
    ["Nairobi", "Africa/Nairobi"],
    ["Johannesburg", "Africa/Johannesburg"]
  ]],
  ["Uniwersalny", [
    ["UTC", "UTC"]
  ]]
];

const ALIASES = {
  "Europe/Kyiv": ["Europe/Kyiv", "Europe/Kiev"],
  "Europe/Kiev": ["Europe/Kiev", "Europe/Kyiv"],
  "Asia/Kolkata": ["Asia/Kolkata", "Asia/Calcutta"],
  "Asia/Calcutta": ["Asia/Calcutta", "Asia/Kolkata"],
  "America/Argentina/Buenos_Aires": ["America/Argentina/Buenos_Aires", "America/Buenos_Aires"],
  "America/Buenos_Aires": ["America/Buenos_Aires", "America/Argentina/Buenos_Aires"],
  UTC: ["UTC", "Etc/UTC", "Etc/GMT"],
  "Etc/UTC": ["Etc/UTC", "UTC", "Etc/GMT"]
};

const zoneCache = new Map();

function resolveZone(zone) {
  if (!zone || typeof zone !== "string") return null;
  const key = zone.trim();
  if (!key) return null;
  if (zoneCache.has(key)) return zoneCache.get(key);
  const list = ALIASES[key] || [key];
  let found = null;
  for (const candidate of list) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: candidate }).format(0);
      found = candidate;
      break;
    } catch (err) {
      found = null;
    }
  }
  zoneCache.set(key, found);
  return found;
}

function pad(n) {
  return String(n).padStart(2, "0");
}

function partsOf(timeZone, utcMs) {
  const zone = resolveZone(timeZone) || timeZone;
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
  const map = {};
  for (const part of dtf.formatToParts(new Date(utcMs))) {
    if (part.type !== "literal") map[part.type] = part.value;
  }
  let year = +map.year;
  let month = +map.month;
  let day = +map.day;
  let hour = +map.hour;
  const minute = +map.minute;
  const second = +map.second;
  if (hour === 24) {
    hour = 0;
    const shifted = new Date(Date.UTC(year, month - 1, day) + 86400000);
    year = shifted.getUTCFullYear();
    month = shifted.getUTCMonth() + 1;
    day = shifted.getUTCDate();
  }
  return { year, month, day, hour, minute, second };
}

function wallParts(timeZone, utcMs) {
  const p = partsOf(timeZone, utcMs);
  return { year: p.year, month: p.month, day: p.day, hour: p.hour, minute: p.minute };
}

function offsetMinutes(timeZone, utcMs) {
  const p = partsOf(timeZone, utcMs);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - utcMs) / 60000);
}

function utcFromWall(timeZone, year, month, day, hour, minute) {
  const zone = resolveZone(timeZone) || timeZone;
  let utc = Date.UTC(year, month - 1, day, hour, minute, 0);
  for (let i = 0; i < 4; i += 1) {
    const off = offsetMinutes(zone, utc);
    utc = Date.UTC(year, month - 1, day, hour, minute, 0) - off * 60000;
  }
  const matches = (t) => {
    const g = wallParts(zone, t);
    return g.year === year && g.month === month && g.day === day && g.hour === hour && g.minute === minute;
  };
  if (matches(utc)) return utc;
  for (let step = 1; step <= 16; step += 1) {
    for (const dir of [-1, 1]) {
      const t = utc + dir * step * 15 * 60000;
      if (matches(t)) return t;
    }
  }
  return utc;
}

function ymdParts(ymd) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || "");
  if (!match) return null;
  return { year: +match[1], month: +match[2], day: +match[3] };
}

function addDaysYmd(ymd, days) {
  const p = ymdParts(ymd);
  if (!p) return ymd;
  const dt = new Date(Date.UTC(p.year, p.month - 1, p.day + days));
  return dt.getUTCFullYear() + "-" + pad(dt.getUTCMonth() + 1) + "-" + pad(dt.getUTCDate());
}

function weekdayIndex(ymd) {
  const p = ymdParts(ymd);
  if (!p) return 0;
  return new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
}

function isWeekend(ymd) {
  const day = weekdayIndex(ymd);
  return day === 0 || day === 6;
}

function nextWeekdayYmd(ymd) {
  let cur = ymd;
  for (let i = 0; i < 7; i += 1) {
    if (!isWeekend(cur)) return cur;
    cur = addDaysYmd(cur, 1);
  }
  return ymd;
}

function todayYmd(timeZone) {
  const p = wallParts(timeZone, Date.now());
  return p.year + "-" + pad(p.month) + "-" + pad(p.day);
}

function parseMinutes(value) {
  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value || "");
  if (!match) return null;
  const hour = +match[1];
  const minute = +match[2];
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

function minutesToClock(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return pad(h) + ":" + pad(m);
}

function formatDuration(ms) {
  const mins = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return h + " godz. " + m + " min";
  if (h === 1) return "1 godz.";
  if (h) return h + " godz.";
  if (m === 1) return "1 min";
  return m + " min";
}

function formatUtc(mins) {
  const sign = mins >= 0 ? "+" : "−";
  const abs = Math.abs(mins);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m ? "UTC" + sign + h + ":" + pad(m) : "UTC" + sign + h;
}

function formatDiff(mins) {
  if (mins === 0) return "ten sam czas";
  const text = formatDuration(Math.abs(mins) * 60000);
  return mins > 0 ? text + " później" : text + " wcześniej";
}

function civilIndex(p) {
  return Math.round(Date.UTC(p.year, p.month - 1, p.day) / 86400000);
}

function hm(zone, utc) {
  const p = wallParts(zone, utc);
  return pad(p.hour) + ":" + pad(p.minute);
}

function rangeLabel(zone, start, end) {
  const a = wallParts(zone, start);
  const b = wallParts(zone, end);
  const left = pad(a.hour) + ":" + pad(a.minute);
  const right = pad(b.hour) + ":" + pad(b.minute);
  const delta = civilIndex(b) - civilIndex(a);
  if (delta <= 0) return left + "–" + right;
  if (delta === 1) return left + "–" + right + " (następnego dnia)";
  return a.day + "." + pad(a.month) + " " + left + " – " + b.day + "." + pad(b.month) + " " + right;
}

function dayLabel(zone, utc) {
  return new Intl.DateTimeFormat("pl-PL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: resolveZone(zone) || zone
  }).format(new Date(utc));
}

function shortDayLabel(zone, utc) {
  return new Intl.DateTimeFormat("pl-PL", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: resolveZone(zone) || zone
  }).format(new Date(utc));
}

function mergeRanges(ranges) {
  const sorted = ranges.filter((r) => r[1] > r[0]).sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const range of sorted) {
    if (!out.length || range[0] > out[out.length - 1][1]) out.push([range[0], range[1]]);
    else out[out.length - 1][1] = Math.max(out[out.length - 1][1], range[1]);
  }
  return out;
}

function intersectRanges(a, b) {
  const out = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    const start = Math.max(a[i][0], b[j][0]);
    const end = Math.min(a[i][1], b[j][1]);
    if (end > start) out.push([start, end]);
    if (a[i][1] < b[j][1]) i += 1;
    else j += 1;
  }
  return out;
}

function clipRanges(ranges, start, end) {
  return ranges
    .map((r) => [Math.max(r[0], start), Math.min(r[1], end)])
    .filter((r) => r[1] > r[0]);
}

function personError(person) {
  if (!resolveZone(person.zone)) return "Nieznana strefa czasowa.";
  const start = parseMinutes(person.start);
  const end = parseMinutes(person.end);
  if (start == null || end == null) return "Podaj godziny w formacie HH:MM.";
  if (start === end) return "Początek i koniec są takie same.";
  return "";
}

function rawRanges(person, dates, weekends) {
  const zone = resolveZone(person.zone);
  const startMin = parseMinutes(person.start);
  const endMin = parseMinutes(person.end);
  if (!zone || startMin == null || endMin == null || startMin === endMin) return [];
  const ranges = [];
  for (const ymd of dates) {
    if (!weekends && isWeekend(ymd)) continue;
    const p = ymdParts(ymd);
    const start = utcFromWall(zone, p.year, p.month, p.day, Math.floor(startMin / 60), startMin % 60);
    let endUtc;
    if (endMin > startMin) {
      endUtc = utcFromWall(zone, p.year, p.month, p.day, Math.floor(endMin / 60), endMin % 60);
    } else {
      const next = ymdParts(addDaysYmd(ymd, 1));
      endUtc = utcFromWall(zone, next.year, next.month, next.day, Math.floor(endMin / 60), endMin % 60);
    }
    if (endUtc > start) ranges.push([start, endUtc]);
  }
  return mergeRanges(ranges);
}

function computeSchedule(people, refZoneId, anchorYmd, options) {
  const weekends = !options || options.weekends !== false;
  const refZone = resolveZone(refZoneId);
  const anchor = ymdParts(anchorYmd);
  if (!refZone || !anchor) {
    return {
      refZone: refZone || "UTC",
      anchorYmd: anchorYmd,
      windowStart: 0,
      windowEnd: 0,
      people: [],
      overlap: [],
      blocked: true,
      blockMessage: "Nie udało się ustalić dnia albo strefy osi.",
      weekends: weekends
    };
  }
  const windowStart = utcFromWall(refZone, anchor.year, anchor.month, anchor.day, 0, 0);
  const endParts = ymdParts(addDaysYmd(anchorYmd, 2));
  const windowEnd = utcFromWall(refZone, endParts.year, endParts.month, endParts.day, 0, 0);
  const dates = [-1, 0, 1, 2].map((delta) => addDaysYmd(anchorYmd, delta));
  let blocked = false;
  let blockMessage = "";
  const rows = people.map((person) => {
    const error = personError(person);
    if (error) {
      blocked = true;
      blockMessage = (person.name || "Osoba") + ": " + error;
    }
    const resolved = resolveZone(person.zone);
    const ranges = error ? [] : clipRanges(rawRanges(person, dates, weekends), windowStart, windowEnd);
    return {
      id: person.id,
      name: person.name,
      city: person.city,
      zone: person.zone,
      resolvedZone: resolved,
      start: person.start,
      end: person.end,
      error: error,
      ranges: ranges
    };
  });
  let overlap = [];
  if (!blocked && rows.length) {
    overlap = rows[0].ranges;
    for (let i = 1; i < rows.length; i += 1) overlap = intersectRanges(overlap, rows[i].ranges);
    overlap = mergeRanges(overlap);
  }
  return {
    refZone: refZone,
    anchorYmd: anchorYmd,
    windowStart: windowStart,
    windowEnd: windowEnd,
    people: rows,
    overlap: overlap,
    blocked: blocked,
    blockMessage: blockMessage,
    weekends: weekends
  };
}

function modelKey(model) {
  return model.anchorYmd + "|" + model.blocked + "|" + model.overlap.map((range) => range[0] + ":" + range[1]).join(",");
}

function displayName(person) {
  const name = (person.name || "").trim() || "Osoba";
  const city = person.city || person.zone || "strefa";
  return name + " (" + city + ")";
}

function pickHero(ranges, now, windowStart, windowEnd) {
  if (!ranges.length) return null;
  if (now >= windowStart && now <= windowEnd) {
    const upcoming = ranges.find((range) => range[1] > now);
    if (upcoming) return upcoming;
  }
  return ranges[0];
}

function sameClockNeighbor(zone, a, b) {
  const clock = (range) => {
    const s = wallParts(zone, range[0]);
    const e = wallParts(zone, range[1]);
    return [s.hour, s.minute, e.hour, e.minute, civilIndex(s)];
  };
  const left = clock(a);
  const right = clock(b);
  const same = left[0] === right[0] && left[1] === right[1] && left[2] === right[2] && left[3] === right[3];
  return same && Math.abs(left[4] - right[4]) === 1;
}

function present(model, now) {
  const emptyWeekend = !model.weekends && isWeekend(model.anchorYmd) && isWeekend(addDaysYmd(model.anchorYmd, 1));
  const kicker = model.windowStart
    ? dayLabel(model.refZone, model.windowStart) + " – " + dayLabel(model.refZone, model.windowEnd - 1)
    : "";
  if (model.blocked || !model.overlap.length) {
    let message = model.blockMessage || "Brak wspólnych godzin. Rozszerz widełki albo dodaj zmianę nocną.";
    if (!model.blocked && emptyWeekend) {
      message = "Te dwa dni to weekend. Włącz soboty i niedziele albo wybierz dzień roboczy.";
    }
    const lines = ["Wspólne okno", message];
    return {
      kicker: kicker,
      heroText: "",
      heroSub: "",
      slices: [],
      tomorrowSame: false,
      extras: [],
      emptyMessage: message,
      showWeekendButton: emptyWeekend && !model.blocked,
      proposal: lines.join("\n")
    };
  }
  const hero = pickHero(model.overlap, now, model.windowStart, model.windowEnd);
  const others = model.overlap.filter((range) => range !== hero);
  const tomorrowSame = others.length === 1 && sameClockNeighbor(model.refZone, hero, others[0]);
  const slices = model.people.filter((p) => !p.error).map((p) => ({
    label: displayName(p),
    value: rangeLabel(p.resolvedZone || model.refZone, hero[0], hero[1])
  }));
  let countdown = "";
  if (now >= model.windowStart && now <= model.windowEnd) {
    if (model.overlap.every((range) => range[1] <= now)) countdown = "Wspólne godziny w tym terminie już minęły.";
    else if (now < hero[0]) countdown = "Zaczyna się za " + formatDuration(hero[0] - now) + ".";
    else if (now < hero[1]) countdown = "Trwa jeszcze " + formatDuration(hero[1] - now) + ".";
  }
  const duration = formatDuration(hero[1] - hero[0]);
  const heroSub = [duration, countdown, tomorrowSame ? "Następnego dnia powtarza się to samo okno." : ""]
    .filter(Boolean)
    .join(" ");
  const extras = tomorrowSame ? [] : others.map((range) => ({
    label: dayLabel(model.refZone, range[0]),
    value: rangeLabel(model.refZone, range[0], range[1]) + " (" + formatDuration(range[1] - range[0]) + ")"
  }));
  const proposal = buildProposal(model);
  return {
    kicker: kicker,
    heroText: rangeLabel(model.refZone, hero[0], hero[1]),
    heroSub: heroSub,
    slices: slices,
    tomorrowSame: tomorrowSame,
    extras: extras,
    emptyMessage: "",
    showWeekendButton: false,
    proposal: proposal
  };
}

function buildProposal(model) {
  const lines = [];
  lines.push("Wspólne okno — " + dayLabel(model.refZone, model.windowStart));
  lines.push(model.weekends ? "Z weekendami." : "Tylko dni robocze (pn–pt).");
  lines.push("");
  lines.push("Godziny pracy:");
  for (const person of model.people) {
    lines.push("• " + displayName(person) + ": " + person.start + "–" + person.end);
  }
  lines.push("");
  lines.push("Wspólne okna:");
  for (const range of model.overlap) {
    lines.push(dayLabel(model.refZone, range[0]) + ", " + rangeLabel(model.refZone, range[0], range[1]) + " (" + formatDuration(range[1] - range[0]) + ")");
    for (const person of model.people) {
      if (person.error) continue;
      lines.push("  • " + displayName(person) + ": " + rangeLabel(person.resolvedZone, range[0], range[1]));
    }
  }
  return lines.join("\n");
}

function cityByZone(zone) {
  const resolved = resolveZone(zone);
  if (!resolved) return null;
  for (const group of GROUPS) {
    for (const pair of group[1]) {
      if (resolveZone(pair[1]) === resolved) return { city: pair[0], zone: pair[1] };
    }
  }
  return null;
}

function prettyZone(zone) {
  if (!zone) return "Własna strefa";
  return zone.split("/").pop().replace(/_/g, " ");
}

function listHas(city, zone) {
  return GROUPS.some((group) => group[1].some((pair) => pair[0] === city && pair[1] === zone));
}

function optionValue(city, zone) {
  return city + "::" + zone;
}

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function detectZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch (err) {
    return "UTC";
  }
}

function defaultPeople() {
  const local = cityByZone(detectZone()) || { city: prettyZone(detectZone()), zone: detectZone() };
  const otherResolved = resolveZone(local.zone);
  const other = otherResolved === resolveZone("America/New_York")
    ? { city: "Warszawa", zone: "Europe/Warsaw" }
    : { city: "Nowy Jork", zone: "America/New_York" };
  return [
    { id: uid(), name: "Ja", city: local.city, zone: local.zone, start: "09:00", end: "17:00" },
    { id: uid(), name: "Zespół", city: other.city, zone: other.zone, start: "09:00", end: "17:00" }
  ];
}

function defaultState() {
  const people = defaultPeople();
  return {
    people: people,
    refId: people[0].id,
    dateMode: "today",
    date: "",
    weekends: false,
    plans: []
  };
}

function normalizePerson(raw) {
  return {
    id: String(raw.id || uid()),
    name: String(raw.name || "").slice(0, 40),
    city: String(raw.city || "").slice(0, 60),
    zone: String(raw.zone || "").slice(0, 80),
    start: parseMinutes(raw.start) == null ? "09:00" : String(raw.start).slice(0, 8),
    end: parseMinutes(raw.end) == null ? "17:00" : String(raw.end).slice(0, 8)
  };
}

function normalizeState(data) {
  if (!data || !Array.isArray(data.people) || !data.people.length) return null;
  const people = data.people.slice(0, MAX_PEOPLE).map(normalizePerson);
  const ref = people.some((p) => p.id === data.refId) ? data.refId : people[0].id;
  const plans = Array.isArray(data.plans) ? data.plans.slice(0, 12).map((plan) => ({
    id: String(plan.id || uid()),
    title: String(plan.title || "Zestaw").slice(0, 60),
    refZone: String(plan.refZone || ""),
    people: Array.isArray(plan.people) ? plan.people.slice(0, MAX_PEOPLE).map(normalizePerson) : []
  })).filter((plan) => plan.people.length) : [];
  return {
    people: people,
    refId: ref,
    dateMode: data.dateMode === "fixed" ? "fixed" : "today",
    date: typeof data.date === "string" ? data.date : "",
    weekends: Boolean(data.weekends),
    plans: plans
  };
}

let state = null;
let lastModel = null;
let lastHeroKey = "";
let pendingAlert = "";

function showAlert(text) {
  pendingAlert = text || "";
  const el = typeof document !== "undefined" ? document.getElementById("alert") : null;
  if (!el) return;
  if (!text) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  el.hidden = false;
  el.textContent = text;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = normalizeState(JSON.parse(raw));
    if (!parsed) throw new Error("shape");
    return parsed;
  } catch (err) {
    try { localStorage.removeItem(STORAGE_KEY); } catch (ignore) { /* ignore */ }
    showAlert("Zapis w przeglądarce był uszkodzony. Przywrócono ustawienia.");
    return defaultState();
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    showAlert("Nie udało się zapisać zestawu w przeglądarce.");
  }
}

function refPerson() {
  return state.people.find((p) => p.id === state.refId) || state.people[0];
}

function effectiveAnchor() {
  const person = refPerson();
  const zone = resolveZone(person.zone) || "UTC";
  if (state.dateMode === "fixed" && ymdParts(state.date)) return state.date;
  const today = todayYmd(zone);
  return state.weekends ? today : nextWeekdayYmd(today);
}

function currentModel() {
  try {
    const person = refPerson();
    return computeSchedule(state.people, person.zone, effectiveAnchor(), { weekends: state.weekends });
  } catch (err) {
    return {
      refZone: "UTC",
      anchorYmd: effectiveAnchor(),
      windowStart: 0,
      windowEnd: 0,
      people: [],
      overlap: [],
      blocked: true,
      blockMessage: "Nie udało się policzyć godzin.",
      weekends: state.weekends
    };
  }
}

function h(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function fillSelect(select, person) {
  select.replaceChildren();
  for (const group of GROUPS) {
    const og = document.createElement("optgroup");
    og.label = group[0];
    for (const pair of group[1]) {
      const opt = document.createElement("option");
      opt.value = optionValue(pair[0], pair[1]);
      opt.textContent = pair[0];
      og.append(opt);
    }
    select.append(og);
  }
  const custom = document.createElement("option");
  custom.value = "__custom__";
  custom.textContent = "Inna strefa IANA…";
  select.append(custom);
  if (listHas(person.city, person.zone)) select.value = optionValue(person.city, person.zone);
  else select.value = "__custom__";
}

function readPeopleIntoState() {
  const cards = [...document.querySelectorAll(".person")];
  if (!cards.length) return;
  state.people = cards.map((card) => {
    const sel = card.querySelector(".city").value;
    let city = "";
    let zone = "";
    if (sel === "__custom__") {
      zone = card.querySelector(".iana").value.trim();
      city = prettyZone(zone);
    } else {
      const idx = sel.indexOf("::");
      city = sel.slice(0, idx);
      zone = sel.slice(idx + 2);
    }
    return {
      id: card.dataset.id,
      name: card.querySelector(".name").value.slice(0, 40),
      city: city,
      zone: zone,
      start: card.querySelector(".start").value || "09:00",
      end: card.querySelector(".end").value || "17:00"
    };
  });
  if (!state.people.some((p) => p.id === state.refId)) state.refId = state.people[0].id;
}

function renderPeople() {
  const host = document.getElementById("people");
  host.replaceChildren();
  for (const person of state.people) {
    const card = h("article", "person");
    card.dataset.id = person.id;
    const top = h("div", "person-top");
    const nameLabel = h("label", null);
    nameLabel.append(h("span", null, "Imię"));
    const name = document.createElement("input");
    name.className = "name";
    name.maxLength = 40;
    name.value = person.name;
    name.placeholder = "Imię";
    name.autocomplete = "off";
    nameLabel.append(name);
    const remove = h("button", "ghost", "Usuń");
    remove.type = "button";
    remove.addEventListener("click", () => removePerson(person.id));
    top.append(nameLabel, remove);

    const cityLabel = h("label", null);
    cityLabel.append(h("span", null, "Miasto"));
    const select = document.createElement("select");
    select.className = "city";
    fillSelect(select, person);
    cityLabel.append(select);

    const customLabel = h("label", "custom-zone");
    customLabel.append(h("span", null, "Strefa IANA"));
    const iana = document.createElement("input");
    iana.className = "iana";
    iana.spellcheck = false;
    iana.placeholder = "np. Pacific/Chatham";
    iana.value = select.value === "__custom__" ? person.zone : "";
    iana.setAttribute("aria-label", "Identyfikator strefy IANA");
    customLabel.append(iana);
    customLabel.hidden = select.value !== "__custom__";

    const hours = h("div", "hours");
    const startLabel = h("label", null);
    startLabel.append(h("span", null, "Od"));
    const start = document.createElement("input");
    start.type = "time";
    start.className = "start";
    start.required = true;
    start.value = (person.start || "09:00").slice(0, 5);
    startLabel.append(start);
    const endLabel = h("label", null);
    endLabel.append(h("span", null, "Do"));
    const end = document.createElement("input");
    end.type = "time";
    end.className = "end";
    end.required = true;
    end.value = (person.end || "17:00").slice(0, 5);
    endLabel.append(end);
    hours.append(startLabel, endLabel);

    const night = h("p", "night", "Zmiana nocna — przechodzi przez północ.");
    night.hidden = true;
    const hint = h("p", "hint-line");
    hint.hidden = true;

    select.addEventListener("change", () => {
      customLabel.hidden = select.value !== "__custom__";
      if (select.value === "__custom__") iana.focus();
      onPeopleEdited(true);
    });
    for (const field of [name, iana, start, end]) {
      field.addEventListener("input", () => onPeopleEdited(field !== name));
      field.addEventListener("change", () => onPeopleEdited(field !== name));
    }
    card.append(top, cityLabel, customLabel, hours, night, hint);
    host.append(card);
  }
  const add = document.getElementById("add");
  add.disabled = state.people.length >= MAX_PEOPLE;
  add.title = state.people.length >= MAX_PEOPLE ? "Maksymalnie 6 osób" : "";
  document.querySelectorAll(".person .ghost").forEach((btn) => {
    btn.disabled = state.people.length <= 1;
  });
}

function syncRefOptions() {
  const sel = document.getElementById("ref");
  const current = state.refId;
  sel.replaceChildren();
  for (const person of state.people) {
    const opt = document.createElement("option");
    opt.value = person.id;
    const who = person.name.trim() || "Osoba";
    opt.textContent = who + " · " + (person.city || person.zone || "strefa");
    sel.append(opt);
  }
  if (!state.people.some((p) => p.id === current)) state.refId = state.people[0].id;
  sel.value = state.refId;
}

function syncControls() {
  document.getElementById("weekends").checked = state.weekends;
  document.getElementById("day").value = effectiveAnchor();
  syncRefOptions();
}

function clockViews(now) {
  const ref = refPerson();
  const refZone = resolveZone(ref.zone) || "UTC";
  const refOff = offsetMinutes(refZone, now);
  return state.people.map((person) => {
    const zone = resolveZone(person.zone);
    if (!zone) {
      return {
        id: person.id,
        name: person.name.trim() || "Osoba",
        time: "—",
        meta: "Nieznana strefa",
        diff: "",
        badge: "poza pracą",
        on: false
      };
    }
    const off = offsetMinutes(zone, now);
    const weekday = new Intl.DateTimeFormat("pl-PL", { weekday: "long", timeZone: zone }).format(new Date(now));
    const ymd = todayYmd(zone);
    const dates = [addDaysYmd(ymd, -1), ymd];
    const working = !personError(person) && rawRanges(person, dates, true).some((range) => now >= range[0] && now < range[1]);
    const diff = person.id === ref.id ? "czas osi" : formatDiff(off - refOff);
    return {
      id: person.id,
      name: person.name.trim() || "Osoba",
      time: hm(zone, now),
      meta: (person.city || prettyZone(zone)) + " · " + weekday,
      diff: diff + " · " + formatUtc(off),
      badge: working ? "w pracy" : "poza pracą",
      on: working
    };
  });
}

function renderClocks() {
  const host = document.getElementById("clocks");
  const views = clockViews(Date.now());
  if (host.childElementCount !== views.length) {
    host.replaceChildren(...views.map((view) => {
      const card = h("article", "clock");
      card.dataset.id = view.id;
      card.append(
        h("p", "clock-name", view.name),
        h("p", "clock-time", view.time),
        h("p", "clock-meta", view.meta),
        h("p", "clock-diff", view.diff),
        h("p", "clock-badge" + (view.on ? " is-on" : ""), view.badge)
      );
      return card;
    }));
    return;
  }
  host.querySelectorAll(".clock").forEach((card, index) => {
    const view = views[index];
    card.dataset.id = view.id;
    card.querySelector(".clock-name").textContent = view.name;
    card.querySelector(".clock-time").textContent = view.time;
    card.querySelector(".clock-meta").textContent = view.meta;
    card.querySelector(".clock-diff").textContent = view.diff;
    const badge = card.querySelector(".clock-badge");
    badge.textContent = view.badge;
    badge.className = "clock-badge" + (view.on ? " is-on" : "");
  });
}

function updateCardHints() {
  const rows = lastModel ? lastModel.people : [];
  document.querySelectorAll(".person").forEach((card) => {
    const start = card.querySelector(".start").value;
    const end = card.querySelector(".end").value;
    const a = parseMinutes(start);
    const b = parseMinutes(end);
    const night = card.querySelector(".night");
    night.hidden = !(a != null && b != null && b < a);
    const info = rows.find((row) => row.id === card.dataset.id);
    const hint = card.querySelector(".hint-line");
    if (info && info.error) {
      hint.hidden = false;
      hint.textContent = info.error;
      card.querySelector(".start").setAttribute("aria-invalid", "true");
    } else {
      hint.hidden = true;
      hint.textContent = "";
      card.querySelector(".start").removeAttribute("aria-invalid");
    }
  });
}

function renderWeekendNote() {
  const el = document.getElementById("weekend-note");
  const person = refPerson();
  const zone = resolveZone(person.zone) || "UTC";
  const today = todayYmd(zone);
  const anchor = effectiveAnchor();
  if (state.dateMode === "today" && !state.weekends && anchor !== today) {
    const noon = ymdParts(today);
    const anchorNoon = ymdParts(anchor);
    const todayUtc = utcFromWall(zone, noon.year, noon.month, noon.day, 12, 0);
    const anchorUtc = utcFromWall(zone, anchorNoon.year, anchorNoon.month, anchorNoon.day, 12, 0);
    el.hidden = false;
    el.replaceChildren();
    el.append(h("p", null, "Dziś jest weekend (" + dayLabel(zone, todayUtc) + "). Pokazuję " + dayLabel(zone, anchorUtc) + " — najbliższy dzień roboczy."));
    const btn = h("button", "ghost", "Pokaż weekend");
    btn.type = "button";
    btn.addEventListener("click", onShowWeekend);
    el.append(btn);
    return;
  }
  el.hidden = true;
  el.replaceChildren();
}

function renderOutcome(model, scroll) {
  const view = present(model, Date.now());
  const host = document.getElementById("outcome");
  host.replaceChildren();
  if (view.kicker) host.append(h("p", "kicker", view.kicker));
  if (view.emptyMessage) {
    const box = h("div", "empty");
    box.append(h("p", null, view.emptyMessage));
    if (view.showWeekendButton) {
      const btn = h("button", "ghost", "Licz soboty i niedziele");
      btn.type = "button";
      btn.addEventListener("click", () => {
        state.weekends = true;
        syncControls();
        updateView({ scroll: true, persist: true });
      });
      box.append(btn);
    }
    host.append(box);
  } else {
    host.append(h("p", "hero-time", view.heroText));
    host.append(h("p", "hero-sub", view.heroSub));
    const list = h("ul", "slices");
    for (const slice of view.slices) {
      const li = document.createElement("li");
      li.append(h("span", null, slice.label), h("strong", null, slice.value));
      list.append(li);
    }
    host.append(list);
    if (view.extras.length) {
      const extras = h("ul", "extras");
      for (const extra of view.extras) {
        const li = document.createElement("li");
        li.append(h("span", null, extra.label), h("strong", null, extra.value));
        extras.append(li);
      }
      host.append(h("h3", null, "Kolejne okna"), extras);
    }
  }
  document.getElementById("proposal").value = view.proposal;
  renderTimeline(model);
  updateCardHints();
  const scroller = document.getElementById("tl-scroll");
  const left = scroller ? scroller.scrollLeft : 0;
  requestAnimationFrame(() => {
    const node = document.getElementById("tl-scroll");
    if (!node) return;
    if (scroll) {
      const span = model.windowEnd - model.windowStart;
      if (span > 0) {
        const focus = focusUtc(model);
        const pct = (focus - model.windowStart) / span;
        node.scrollLeft = Math.max(0, pct * node.scrollWidth - node.clientWidth * 0.25);
      }
    } else node.scrollLeft = left;
  });
}

function focusUtc(model) {
  const now = Date.now();
  if (now >= model.windowStart && now <= model.windowEnd) return now;
  if (model.overlap.length) return model.overlap[0][0];
  return model.windowStart + 8 * 3600000;
}

function renderTimeline(model) {
  const layout = document.getElementById("tl-layout");
  layout.replaceChildren();
  if (!model.windowStart || model.windowEnd <= model.windowStart) return;
  const names = h("div", "names");
  const scroll = h("div", "tl-scroll");
  scroll.id = "tl-scroll";
  scroll.tabIndex = 0;
  scroll.setAttribute("role", "region");
  scroll.setAttribute("aria-label", "Oś czasu wspólnych godzin, przewijana w bok");
  const canvas = h("div", "canvas");
  const span = model.windowEnd - model.windowStart;
  const pct = (utc) => ((utc - model.windowStart) / span) * 100;

  names.append(h("div", "nm spacer"));
  const hours = h("div", "hours-row");
  const day0 = ymdParts(model.anchorYmd);
  if (!day0) return;
  for (let day = 0; day < 2; day += 1) {
    for (let hour = 0; hour < 24; hour += 6) {
      const ymd = addDaysYmd(model.anchorYmd, day);
      const parts = ymdParts(ymd);
      const utc = utcFromWall(model.refZone, parts.year, parts.month, parts.day, hour, 0);
      if (utc < model.windowStart - 60000 || utc > model.windowEnd + 60000) continue;
      const line = h("span", "gridline");
      line.style.left = pct(utc) + "%";
      canvas.append(line);
      const tick = h("span", "tick", hour === 0 ? shortDayLabel(model.refZone, utc) : pad(hour));
      const left = pct(utc);
      tick.style.left = left + "%";
      if (left < 4) tick.style.transform = "translateX(0)";
      else if (left > 96) tick.style.transform = "translateX(-100%)";
      else tick.style.transform = "translateX(-50%)";
      hours.append(tick);
    }
  }
  canvas.append(hours);

  const rows = [{ label: "Wspólne", ranges: model.overlap, overlap: true }].concat(
    model.people.map((person) => ({
      label: person.name.trim() || "Osoba",
      ranges: person.ranges,
      overlap: false
    }))
  );
  for (const row of rows) {
    names.append(h("div", "nm", row.label));
    const lane = h("div", "lane");
    for (const range of row.ranges) {
      const seg = h("span", row.overlap ? "seg overlap" : "seg");
      const a = Math.max(range[0], model.windowStart);
      const b = Math.min(range[1], model.windowEnd);
      seg.style.left = pct(a) + "%";
      seg.style.width = pct(b) - pct(a) + "%";
      seg.title = rangeLabel(model.refZone, range[0], range[1]);
      lane.append(seg);
    }
    canvas.append(lane);
  }
  const now = h("div", "now");
  now.id = "now-line";
  now.title = "Teraz";
  canvas.append(now);
  scroll.append(canvas);
  layout.append(names, scroll);
  updateNowLine(model);
}

function updateNowLine(model) {
  const line = document.getElementById("now-line");
  if (!line || !model || model.windowEnd <= model.windowStart) return;
  const now = Date.now();
  if (now < model.windowStart || now > model.windowEnd) {
    line.hidden = true;
    return;
  }
  line.hidden = false;
  const span = model.windowEnd - model.windowStart;
  line.style.left = ((now - model.windowStart) / span) * 100 + "%";
}

function renderPlans() {
  const ul = document.getElementById("plans");
  ul.replaceChildren();
  if (!state.plans.length) {
    const li = h("li", "muted-row", "Brak zapisów. Zestaw zostaje tylko w tej przeglądarce.");
    ul.append(li);
    return;
  }
  for (const plan of state.plans) {
    const li = document.createElement("li");
    const title = h("span", null, plan.title);
    const actions = h("div", "plan-actions");
    const open = h("button", null, "Wczytaj");
    open.type = "button";
    open.addEventListener("click", () => applyPlan(plan));
    const del = h("button", "ghost", "Usuń");
    del.type = "button";
    del.addEventListener("click", () => {
      state.plans = state.plans.filter((item) => item.id !== plan.id);
      renderPlans();
      persist();
    });
    actions.append(open, del);
    li.append(title, actions);
    ul.append(li);
  }
}

function updateView(opts) {
  const scroll = Boolean(opts && opts.scroll);
  const doPersist = !opts || opts.persist !== false;
  lastModel = currentModel();
  lastHeroKey = modelKey(lastModel);
  renderClocks();
  renderWeekendNote();
  renderOutcome(lastModel, scroll);
  if (doPersist) persist();
}

function onPeopleEdited(scroll) {
  readPeopleIntoState();
  syncRefOptions();
  updateView({ scroll: scroll, persist: true });
}

function removePerson(id) {
  if (state.people.length <= 1) return;
  readPeopleIntoState();
  state.people = state.people.filter((p) => p.id !== id);
  if (!state.people.some((p) => p.id === state.refId)) state.refId = state.people[0].id;
  renderPeople();
  syncControls();
  updateView({ scroll: true, persist: true });
  document.getElementById("add").focus();
}

function onAdd() {
  if (state.people.length >= MAX_PEOPLE) return;
  readPeopleIntoState();
  const used = new Set(state.people.map((p) => resolveZone(p.zone)));
  const fallbacks = [
    ["Londyn", "Europe/London"],
    ["Berlin", "Europe/Berlin"],
    ["Tokio", "Asia/Tokyo"],
    ["Sydney", "Australia/Sydney"],
    ["Los Angeles", "America/Los_Angeles"]
  ];
  const pick = fallbacks.find((pair) => !used.has(resolveZone(pair[1]))) || ["Londyn", "Europe/London"];
  state.people.push({ id: uid(), name: "", city: pick[0], zone: pick[1], start: "09:00", end: "17:00" });
  renderPeople();
  syncControls();
  updateView({ scroll: true, persist: true });
  const names = document.querySelectorAll(".person .name");
  names[names.length - 1].focus();
}

function onToday() {
  state.dateMode = "today";
  syncControls();
  updateView({ scroll: true, persist: true });
}

function onDay() {
  const value = document.getElementById("day").value;
  if (!ymdParts(value)) return;
  state.dateMode = "fixed";
  state.date = value;
  updateView({ scroll: true, persist: true });
}

function onRef() {
  state.refId = document.getElementById("ref").value;
  syncControls();
  updateView({ scroll: true, persist: true });
}

function onWeekends() {
  state.weekends = document.getElementById("weekends").checked;
  syncControls();
  updateView({ scroll: true, persist: true });
}

function onShowWeekend() {
  state.weekends = true;
  state.dateMode = "today";
  syncControls();
  updateView({ scroll: true, persist: true });
}

async function onCopy() {
  const text = document.getElementById("proposal").value;
  const status = document.getElementById("copy-status");
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch (err) {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.append(area);
    area.select();
    try { ok = document.execCommand("copy"); } catch (ignore) { ok = false; }
    area.remove();
  }
  status.textContent = ok ? "Skopiowano." : "Nie udało się skopiować. Zaznacz tekst ręcznie.";
}

function onSave(event) {
  event.preventDefault();
  readPeopleIntoState();
  const title = document.getElementById("plan-name").value.trim();
  if (!title) return;
  const ref = refPerson();
  state.plans.unshift({
    id: uid(),
    title: title.slice(0, 60),
    refZone: ref.zone,
    people: state.people.map((p) => Object.assign({}, p))
  });
  state.plans = state.plans.slice(0, 12);
  document.getElementById("plan-name").value = "";
  renderPlans();
  persist();
}

function applyPlan(plan) {
  state.people = plan.people.map((p) => normalizePerson(Object.assign({}, p, { id: uid() })));
  const match = state.people.find((p) => p.zone === plan.refZone) || state.people[0];
  state.refId = match.id;
  renderPeople();
  syncControls();
  updateView({ scroll: true, persist: true });
  document.getElementById("wynik").focus();
}

function netStatus() {
  const el = document.getElementById("net");
  if (!el) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    el.hidden = false;
    el.textContent = "Brak połączenia z siecią. Okno i tak działa — wszystko liczy się na tym urządzeniu.";
  } else {
    el.hidden = true;
    el.textContent = "";
  }
}

function tick() {
  renderClocks();
  if (!lastModel) return;
  updateNowLine(lastModel);
  const fresh = currentModel();
  const key = modelKey(fresh);
  if (key !== lastHeroKey) {
    lastHeroKey = key;
    lastModel = fresh;
    renderWeekendNote();
    renderOutcome(fresh, false);
  }
}

function init() {
  state = loadState();
  showAlert(pendingAlert);
  document.getElementById("add").addEventListener("click", onAdd);
  document.getElementById("today").addEventListener("click", onToday);
  document.getElementById("day").addEventListener("change", onDay);
  document.getElementById("ref").addEventListener("change", onRef);
  document.getElementById("weekends").addEventListener("change", onWeekends);
  document.getElementById("copy").addEventListener("click", onCopy);
  document.getElementById("save-form").addEventListener("submit", onSave);
  renderPeople();
  syncControls();
  renderPlans();
  updateView({ scroll: true, persist: false });
  netStatus();
  window.addEventListener("online", netStatus);
  window.addEventListener("offline", netStatus);
  setInterval(tick, 1000);
}

if (typeof document !== "undefined") init();

globalThis.OknoCore = {
  resolveZone: resolveZone,
  utcFromWall: utcFromWall,
  wallParts: wallParts,
  offsetMinutes: offsetMinutes,
  addDaysYmd: addDaysYmd,
  isWeekend: isWeekend,
  nextWeekdayYmd: nextWeekdayYmd,
  computeSchedule: computeSchedule,
  present: present,
  formatDuration: formatDuration,
  rawRanges: rawRanges,
  GROUPS: GROUPS
};
