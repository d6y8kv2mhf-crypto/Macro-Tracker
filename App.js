const $ = (id) => document.getElementById(id);
const todayISO = () => new Date().toISOString().slice(0, 10);
const toNum = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

// Reliable calorie math:
function calFromMacros(p, c, f) {
  return (toNum(p) * 4) + (toNum(c) * 4) + (toNum(f) * 9);
}

const STORAGE_KEY = "macro_tracker_v3";

function loadState() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
  catch { return {}; }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function ensureState(state) {
  state.days ||= {};
  state.targets ||= { cal: 2200, p: 180, c: 200, f: 70 };
  state.favorites ||= [];
  return state;
}

function ensureDay(state, date) {
  state.days[date] ||= { entries: [] };
  return state;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#039;");
}

function calcTotals(entries) {
  return entries.reduce((acc, e) => {
    acc.cal += e.cal; acc.p += e.p; acc.c += e.c; acc.f += e.f;
    return acc;
  }, { cal: 0, p: 0, c: 0, f: 0 });
}

// --- Bind UI ---
const datePick = $("datePick");
const todayLabel = $("todayLabel");

const tCal = $("tCal"), tP = $("tP"), tC = $("tC"), tF = $("tF");
const saveTargetsBtn = $("saveTargetsBtn");

const favGrid = $("favGrid");
const openFavEditorBtn = $("openFavEditorBtn");
const closeFavEditorBtn = $("closeFavEditorBtn");
const seedDefaultsBtn = $("seedDefaultsBtn");

const favEditor = $("favEditor");
const favName = $("favName"), favCal = $("favCal"), favP = $("favP"), favC = $("favC"), favF = $("favF"), favServing = $("favServing");
const saveFavBtn = $("saveFavBtn");
const favList = $("favList");
const favEmpty = $("favEmpty");

const fName = $("fName"), fCal = $("fCal"), fP = $("fP"), fC = $("fC"), fF = $("fF");
const addBtn = $("addBtn");
const quickAdd100pBtn = $("quickAdd100pBtn");

const totCal = $("totCal"), totP = $("totP"), totC = $("totC"), totF = $("totF");
const remCal = $("remCal"), remP = $("remP"), remC = $("remC"), remF = $("remF");

const entryList = $("entryList");
const emptyState = $("emptyState");
const clearDayBtn = $("clearDayBtn");

let state = ensureState(loadState());
let activeDate = todayISO();
state = ensureDay(state, activeDate);

function addEntry(entry) {
  state.days[activeDate].entries.unshift({
    name: entry.name || "Food",
    cal: toNum(entry.cal),
    p: toNum(entry.p),
    c: toNum(entry.c),
    f: toNum(entry.f),
    ts: Date.now()
  });
  saveState(state);
  renderAll();
}

function renderTargets() {
  tCal.value = state.targets.cal;
  tP.value = state.targets.p;
  tC.value = state.targets.c;
  tF.value = state.targets.f;
}

function renderTotals() {
  const entries = state.days[activeDate].entries;
  const totals = calcTotals(entries);
  const targets = state.targets;

  totCal.textContent = `Cal: ${totals.cal}`;
  totP.textContent = `P: ${totals.p}g`;
  totC.textContent = `C: ${totals.c}g`;
  totF.textContent = `F: ${totals.f}g`;

  remCal.textContent = `Left: ${Math.max(0, targets.cal - totals.cal)}`;
  remP.textContent = `Left: ${Math.max(0, targets.p - totals.p)}g`;
  remC.textContent = `Left: ${Math.max(0, targets.c - totals.c)}g`;
  remF.textContent = `Left: ${Math.max(0, targets.f - totals.f)}g`;
}

function renderEntries() {
  const entries = state.days[activeDate].entries;
  entryList.innerHTML = "";

  if (!entries.length) {
    emptyState.style.display = "block";
    return;
  }
  emptyState.style.display = "none";

  entries.forEach((e, idx) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <div class="row">
        <div>
          <div><strong>${escapeHtml(e.name)}</strong></div>
          <div class="small muted">${e.cal} cal • P ${e.p}g • C ${e.c}g • F ${e.f}g</div>
        </div>
        <button data-idx="${idx}" style="max-width:90px;">Delete</button>
      </div>
    `;
    li.querySelector("button").addEventListener("click", () => {
      state.days[activeDate].entries.splice(idx, 1);
      saveState(state);
      renderAll();
    });
    entryList.appendChild(li);
  });
}

function renderFavoritesGrid() {
  favGrid.innerHTML = "";
  const favs = state.favorites.slice(0, 8);

  if (!favs.length) {
    const div = document.createElement("div");
    div.className = "small muted";
    div.textContent = "No favorites yet. Tap “Add common presets” or “Edit favorites”.";
    favGrid.appendChild(div);
    return;
  }

  favs.forEach((f) => {
    const btn = document.createElement("button");
    btn.className = "favBtn";
    btn.innerHTML = `
      <div class="name">${escapeHtml(f.name)}</div>
      <div class="meta">${f.cal} cal • P ${f.p}g • C ${f.c}g • F ${f.f}g${f.serving ? " • " + escapeHtml(f.serving) : ""}</div>
    `;
    btn.addEventListener("click", () => {
      addEntry({ name: f.name, cal: f.cal, p: f.p, c: f.c, f: f.f });
    });
    favGrid.appendChild(btn);
  });
}

function renderFavoritesList() {
  favList.innerHTML = "";
  const favs = state.favorites;

  if (!favs.length) {
    favEmpty.style.display = "block";
    return;
  }
  favEmpty.style.display = "none";

  favs.forEach((f, idx) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <div class="row">
        <div>
          <div><strong>${escapeHtml(f.name)}</strong> <span class="muted small">${f.serving ? "• " + escapeHtml(f.serving) : ""}</span></div>
          <div class="small muted">${f.cal} cal • P ${f.p}g • C ${f.c}g • F ${f.f}g</div>
        </div>
        <div class="btnRow" style="max-width:200px;">
          <button data-edit="${idx}">Edit</button>
          <button data-del="${idx}" class="danger">Del</button>
        </div>
      </div>
    `;

    li.querySelector(`[data-del="${idx}"]`).addEventListener("click", () => {
      state.favorites.splice(idx, 1);
      saveState(state);
      renderAll();
    });

    li.querySelector(`[data-edit="${idx}"]`).addEventListener("click", () => {
      const item = state.favorites[idx];
      favName.value = item.name;
      favCal.value = item.cal;
      favP.value = item.p;
      favC.value = item.c;
      favF.value = item.f;
      favServing.value = item.serving || "";
      saveFavBtn.dataset.editIndex = String(idx);
      favEditor.style.display = "block";
      window.scrollTo(0, document.body.scrollHeight);
    });

    favList.appendChild(li);
  });
}

function renderAll() {
  state = ensureState(state);
  state = ensureDay(state, activeDate);

  datePick.value = activeDate;
  todayLabel.textContent = `Tracking: ${activeDate}`;

  renderTargets();
  renderTotals();
  renderFavoritesGrid();
  renderFavoritesList();
  renderEntries();
}

// --- Auto-calories wiring (Macros -> Calories) ---
// Only auto-fills calories if the user hasn't typed calories manually.
function wireAutoCalories(calEl, pEl, cEl, fEl) {
  const recalc = () => {
    const p = pEl.value, c = cEl.value, f = fEl.value;
    if (!calEl.value || calEl.dataset.auto === "1") {
      calEl.value = calFromMacros(p, c, f);
      calEl.dataset.auto = "1";
    }
  };

  [pEl, cEl, fEl].forEach(el => el.addEventListener("input", recalc));

  calEl.addEventListener("input", () => {
    calEl.dataset.auto = "0";
  });
}

// --- Events ---
saveTargetsBtn.addEventListener("click", () => {
  state.targets = {
    cal: toNum(tCal.value),
    p: toNum(tP.value),
    c: toNum(tC.value),
    f: toNum(tF.value)
  };
  saveState(state);
  renderAll();
});

addBtn.addEventListener("click", () => {
  addEntry({
    name: fName.value.trim() || "Food",
    cal: fCal.value,
    p: fP.value,
    c: fC.value,
    f: fF.value
  });
  fName.value = "";
  fCal.value = fP.value = fC.value = fF.value = "";
});

quickAdd100pBtn.addEventListener("click", () => {
  // 25g protein quick helper ≈ 100 calories (protein-only estimate)
  addEntry({
    name: "Quick protein add (+25g P)",
    p: 25,
    cal: 100,
    c: 0,
    f: 0
  });
});

datePick.addEventListener("change", () => {
  activeDate = datePick.value || todayISO();
  renderAll();
});

clearDayBtn.addEventListener("click", () => {
  state.days[activeDate].entries = [];
  saveState(state);
  renderAll();
});

openFavEditorBtn.addEventListener("click", () => {
  favEditor.style.display = favEditor.style.display === "none" ? "block" : "none";
});

closeFavEditorBtn.addEventListener("click", () => {
  favEditor.style.display = "none";
  delete saveFavBtn.dataset.editIndex;
});

saveFavBtn.addEventListener("click", () => {
  const newFav = {
    name: (favName.value || "").trim() || "Favorite",
    cal: toNum(favCal.value),
    p: toNum(favP.value),
    c: toNum(favC.value),
    f: toNum(favF.value),
    serving: (favServing.value || "").trim()
  };

  const editIndex = saveFavBtn.dataset.editIndex;
  if (editIndex !== undefined) {
    state.favorites[Number(editIndex)] = newFav;
    delete saveFavBtn.dataset.editIndex;
  } else {
    state.favorites.unshift(newFav);
  }

  saveState(state);

  favName.value = "";
  favCal.value = favP.value = favC.value = favF.value = "";
  favServing.value = "";

  renderAll();
});

seedDefaultsBtn.addEventListener("click", () => {
  const defaults = [
    { name: "Whey shake (water)", p: 24, c: 3, f: 1, serving: "1 scoop" },
    { name: "Greek yogurt cup", p: 20, c: 8, f: 0, serving: "1 cup" },
    { name: "Egg muffins", p: 24, c: 4, f: 6, serving: "2 muffins" },
    { name: "Jerky", p: 12, c: 3, f: 1, serving: "1 oz" },
    { name: "String cheese", p: 7, c: 1, f: 6, serving: "1 stick" },
    { name: "Protein oat square", p: 10, c: 18, f: 6, serving: "1 square" }
  ].map(d => ({ ...d, cal: calFromMacros(d.p, d.c, d.f) }));

  const existingNames = new Set(state.favorites.map(f => f.name.toLowerCase()));
  defaults.forEach(d => {
    if (!existingNames.has(d.name.toLowerCase())) state.favorites.push(d);
  });

  saveState(state);
  renderAll();
});

// Init
renderAll();

// Wire auto-calories on both forms
wireAutoCalories(fCal, fP, fC, fF);
wireAutoCalories(favCal, favP, favC, favF);
