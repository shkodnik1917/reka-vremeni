// Render the people and offices for the currently selected political stream.
window.FLOW_VIEW = (() => {
  const F = window.FLOWS, U = window.KINUI, esc = U.esc;
  const bar = document.getElementById("flowbar");
  const selectInput = document.getElementById("flow-select");
  const yearInput = document.getElementById("flow-year");
  const periodBar = document.getElementById("flow-period");
  const who = document.getElementById("flow-rulers");
  const layer = document.getElementById("flow-lives");
  const formatYear = y => y < 0 ? -y + " до н. э." : String(y);
  let periodKey = null, selectedEvent = null;

  const names = Object.values(F.catalog).sort((a, b) => a.name.localeCompare(b.name, "ru"));
  selectInput.insertAdjacentHTML("beforeend", names.map(flow =>
    `<option value="${flow.id}">${esc(flow.name)}</option>`).join(""));
  selectInput.addEventListener("change", () => window.RIVERAPI.focus(selectInput.value || null));
  bar.querySelector("form").addEventListener("submit", e => {
    e.preventDefault();
    if (yearInput.value) window.RIVERAPI.toYear(Math.max(+yearInput.min, Math.min(+yearInput.max, +yearInput.value)));
    yearInput.blur();
  });
  yearInput.addEventListener("blur", () => {
    if (window.RIVERAPI.focusId) yearInput.value = Math.round(window.RIVERAPI.nowYear());
  });
  layer.addEventListener("keydown", e => {
    if (![" ", "Enter"].includes(e.key)) return;
    const target = e.target.closest("[data-p], [data-ev]");
    if (!target) return;
    e.preventDefault();
    if (target.dataset.p) window.CARD.open(target.dataset.p);
    else window.RIVERAPI.goTo(target.dataset.ev);
  });

  function select(id, [from, to]) {
    selectInput.value = id || "";
    periodBar.hidden = !id;
    yearInput.min = Math.ceil(from);
    yearInput.max = Math.floor(to);
    bar.style.setProperty("--current-flow", id ? F.catalog[id].color : "var(--gold)");
    periodKey = null;
  }

  function now(id, y) {
    if (!id) return;
    const year = Math.round(y), key = id + "|" + year;
    if (key === periodKey) return;
    periodKey = key;
    if (document.activeElement !== yearInput) yearInput.value = year;
    const people = F.rulers(id, year);
    who.innerHTML = people.length ? people.map(r => {
      const dates = r.from === r.to ? formatYear(r.from) : formatYear(r.from) + "–" + formatYear(r.to);
      const detail = [r.office, dates, r.note].filter(Boolean).join(" · ");
      return `<button type="button" data-p="${r.id}" style="--ruler:${U.col(r.id)}" title="${esc(detail)}"><b>${esc(U.P[r.id].n)}</b> <span>${esc(r.office)}</span></button>`;
    }).join("") : "<span>Для этого года в подборке нет правителя</span>";
  }

  function active(title) {
    if (title === selectedEvent) return;
    selectedEvent = title;
    layer.querySelectorAll(".life-event").forEach(node => node.classList.toggle("on", node.dataset.ev === title));
  }

  function treeUrl(id) {
    const params = new URLSearchParams(), A = window.RIVERAPI;
    if (A) {
      const y = A.nowYear();
      if (Number.isFinite(y)) params.set("y", Math.round(y));
      if (A.focusId) params.set("flow", A.focusId);
    }
    const query = params.toString();
    return "tree.html" + (query ? "?" + query : "") + (id ? "#" + encodeURIComponent(id) : "");
  }

  function rise(value) {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
  }

  function extent(row, byTitle, yToPx, low, high) {
    const {id, p} = row;
    if (!row.native || p.story) return null;
    const {by, y: died} = p;
    const records = row.roles.filter(({event}) => !event.story &&
      (by == null || event.y >= by) && (died == null || event.y < died + 1))
      .map(({event}) => ({y: byTitle.get(event.t).py, year: event.y}));
    const clip = y => Math.max(low, Math.min(high, y));
    const birth = by == null ? low : clip(yToPx(by));
    const death = died == null ? high : Math.max(clip(yToPx(died)),
      ...records.filter(a => Math.floor(a.year) === died).map(a => a.y));
    const lifeY = y => Math.min(death, Math.max(birth, clip(y)));
    const offices = row.office.map(r => ({lo: lifeY(yToPx(r.from)), hi: lifeY(yToPx(r.to))}));
    const dates = [...records.map(a => a.y), ...offices.flatMap(o => [o.lo, o.hi])];
    if (by != null) dates.push(birth);
    if (died != null) dates.push(death);
    if (!dates.length) return null;
    let start = Math.min(...dates), end = Math.max(...dates);
    let point = null;
    if (start === end) {
      const year = Math.round(row.office[0]?.from ?? records[0]?.year ?? by ?? died);
      point = clip(yToPx(year));
      start = clip(yToPx(year - .5));
      end = clip(yToPx(year + .5));
    }
    if (end <= start) return null;
    const color = U.col(id);
    return {id, name: p.n, color, person: true, start, end, point, records, offices,
      rank: window.FAME?.[id]?.w || 1, taper: Math.min(52, (end - start) / 4)};
  }

  function influence(row, y) {
    const edge = rise(Math.min(y - row.start, row.end - y) / row.taper);
    const record = row.records.reduce((best, act) => Math.max(best, rise(1 - Math.abs(act.y - y) / 45)), 0);
    const reign = row.offices.reduce((best, office) => {
      const distance = Math.max(0, office.lo - y, y - office.hi);
      return Math.max(best, rise(1 - distance / (office.lo === office.hi ? 13 : 22)));
    }, 0);
    return edge * (2 + row.rank * 2 + 21 * reign + 9 * record);
  }

  function prepare(id, people, items, low, high, yToPx) {
    const cards = items.filter(it => it.side !== "E");
    const byTitle = new Map(cards.map(it => [it.t, it]));
    const rows = people.map(row => extent(row, byTitle, yToPx, low, high)).filter(Boolean)
      .sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
    const levels = new Set();
    const mark = (y, row) => { if (y >= row.start && y <= row.end) levels.add(y); };
    rows.forEach(row => {
      const {start, end, taper} = row;
      for (const y of [start, start + taper / 4, start + taper / 2, start + taper,
        end - taper, end - taper / 2, end - taper / 4, end]) levels.add(y);
      if (row.point != null) levels.add(row.point);
      row.offices.forEach(o => [o.lo - 22, o.lo, o.hi, o.hi + 22].forEach(y => mark(y, row)));
      row.records.forEach(a => [a.y - 45, a.y, a.y + 45].forEach(y => mark(y, row)));
    });
    cards.forEach(it => levels.add(it.py));

    const cache = new Map();
    const fallback = {...F.catalog[id], id, parent: null};
    function bands(y) {
      if (cache.has(y)) return cache.get(y);
      const present = rows.filter(p => y >= p.start && y <= p.end);
      const weights = present.map(p => influence(p, y));
      const total = weights.reduce((a, b) => a + b, 0);
      let f = 0;
      const result = present.map((p, i) => {
        const f0 = f;
        f = Math.min(1, f + weights[i] / (total || 1));
        return {id: p.id, name: p.name, color: p.color, person: true, f0, f1: f};
      });
      result.push({...fallback, f0: total ? 1 : 0, f1: 1});
      cache.set(y, result);
      return result;
    }
    return {cards, levels, bands, start: low, end: high};
  }

  function draw(model, height, geom) {
    const title = selectedEvent;
    selectedEvent = null;
    layer.innerHTML = "";
    layer.toggleAttribute("hidden", !model);
    if (!model) return;
    layer.setAttribute("width", layer.parentNode.clientWidth);
    layer.setAttribute("height", height);
    layer.innerHTML = model.cards.map(it => {
      const y = it.py, meet = geom.rx + geom.rw + 9;
      const bands = model.bands(y);
      let references = 0;
      const links = Object.entries(F.entries[it.t].people).filter(([id]) => U.P[id]).map(([id, role]) => {
        const band = bands.find(b => b.person && b.id === id);
        const x = band ? geom.rx + geom.rw * (band.f0 + band.f1) / 2 : meet - ++references * 9;
        return {id, role, x: Math.max(geom.rx + 4, x), reference: !band};
      });
      if (!links.length) return "";
      return `<g class="life-event${it.story ? " fictional" : ""}" role="button" tabindex="0" aria-label="${esc(it.t)}" data-ev="${esc(it.t)}" style="--event-color:${it.color || "#f0cd78"}">
        <title>${esc(it.t + " · " + links.map(({id, role}) => U.P[id].n + " — " + role).join(", "))}</title>
        ${links.map(({id, role, x, reference}, i) => {
          const mid = (x + meet) / 2, bend = Math.min(12, i * 3);
          const dot = reference
            ? `<circle class="river-reference" data-p="${id}" cx="${x}" cy="${y}" r="4"><title>${esc(U.P[id].n + " · " + role)}</title></circle>`
            : `<circle cx="${x}" cy="${y}" r="3"/>`;
          return `<path d="M${x},${y}Q${mid},${y - bend} ${meet},${y}"/>${dot}`;
        }).join("")}
        <path d="M${meet},${y}H${geom.cx}"/><circle cx="${meet}" cy="${y}" r="3.4"/>
      </g>`;
    }).join("");
    active(title);
  }

  return {select, now, prepare, draw, active, treeUrl};
})();
