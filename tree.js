// Страница древа: тот же навигатор, что в карточке, только крупно и со всей цепочкой до Рюрика.
// Клик по любому — шаг к нему; слева карточка.
window.TREE = (() => {
  const U = window.KINUI, {P, esc, fullName, resolveId} = U;
  const view = document.getElementById("view");
  const back = document.getElementById("back-to-river");
  const origin = new URLSearchParams(location.search);
  const search = document.getElementById("tree-search");
  const q = document.getElementById("q");
  const matches = document.getElementById("tree-matches");
  const status = document.getElementById("tree-search-status");
  const results = document.getElementById("tree-results");
  const hashId = () => {
    const id = resolveId(location.hash.slice(1));
    return Object.prototype.hasOwnProperty.call(P, id) ? id : null;
  };
  let cur = null;

  function syncBack(id) {
    const params = new URLSearchParams();
    if (origin.has("y")) params.set("y", origin.get("y"));
    params.set("p", id);
    if (!params.has("y") && P[id].s?.length) params.set("y", P[id].s[0][1]);
    back.href = "index.html?" + params;
  }
  function mark(id) {
    if (!id || !P[id]) return;
    if (location.hash.slice(1) !== id) history.replaceState(null, "", "#" + id);
    if (id === cur) return;
    cur = id;
    syncBack(id);
    const title = U.isRurik(id) ? "Древо Рюриковичей" : "Древо · " + P[id].n;
    document.querySelector("header h1").textContent = title;
    document.title = title;
    view.innerHTML = window.KINTREE.html(id, true);
    view.classList.remove("in"); void view.offsetWidth; view.classList.add("in");
    setTimeout(draw, 450); // после появления рядов
    requestAnimationFrame(draw);
  }
  const focus = id => { window.CARD.open(id); };
  // древо целиком в экран, без прокрутки: линии меряются в натуральном размере, потом всё уменьшается
  function draw() {
    const kt = view.querySelector(".kt"); if (!kt) return;
    kt.style.transform = ""; kt.style.marginBottom = "";
    window.KINTREE.lines(view);
    const top = view.getBoundingClientRect().top + scrollY, foot = document.querySelector(".foot").offsetHeight;
    const h = kt.offsetHeight, w = kt.scrollWidth, availH = innerHeight - top - foot - 30;
    const style = getComputedStyle(view);
    const availW = view.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    if (innerWidth < 700) { const me = kt.querySelector(".ktn.self"); if (me) { const r = me.getBoundingClientRect(), v = view.getBoundingClientRect(); view.scrollLeft += r.left + r.width / 2 - v.left - v.width / 2; } return; } // телефон: древо листается вбок, без сжатия
    const k = Math.min(1, availH / h, availW / w);
    if (k < 1) {
      kt.style.transform = `scale(${k})`;
      kt.style.transformOrigin = w > availW ? "0 0" : "50% 0";
      kt.style.marginBottom = (h * k - h) + "px";
    }
  }

  const normalizeName = name => name.toLowerCase().replace(/ё/g, "е").replace(/[()]/g, " ").replace(/\s+/g, " ").trim();
  const people = Object.entries(P).map(([id, p]) => ({id, names: [p.n, fullName(id), ...(p.a || [])].map(normalizeName)}));
  function choose(id) {
    matches.hidden = true;
    q.value = fullName(id);
    q.focus({preventScroll: true});
    focus(id);
  }
  search.addEventListener("submit", e => {
    e.preventDefault();
    const name = normalizeName(q.value);
    if (!name) { matches.hidden = true; return; }
    const exact = people.filter(p => p.names.includes(name));
    const found = exact.length ? exact : people.filter(p => p.names.some(n => n.includes(name)));
    if (found.length === 1) { choose(found[0].id); return; }
    results.innerHTML = found.map(({id}) => {
      const p = P[id], story = p.story ? `Повесть «${p.story}»` : "";
      const detail = [p.d || U.B[p.b]?.n, U.years(id), story].filter(Boolean).join(" · ");
      return `<li><button type="button" data-person="${id}"><b>${esc(fullName(id))}</b><small>${esc(detail)}</small></button></li>`;
    }).join("");
    matches.hidden = false;
    status.textContent = found.length ? "Выберите человека" : "Совпадений не найдено";
  });
  results.addEventListener("click", e => {
    const button = e.target.closest("button[data-person]");
    if (button) choose(button.dataset.person);
  });
  q.addEventListener("input", () => { matches.hidden = true; });
  addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (!matches.hidden) {
      e.preventDefault();
      matches.hidden = true;
      q.focus({preventScroll: true});
    } else if (document.activeElement !== q) window.CARD.close();
  });
  addEventListener("resize", draw);
  addEventListener("hashchange", () => {
    const id = hashId();
    if (!id) return;
    if (id === cur) mark(id);
    else focus(id);
  });

  setTimeout(() => { const id = hashId() || "yaroslav_mudry"; innerWidth < 700 ? mark(id) : focus(id); }, 0);
  return {focus, mark: id => mark(id)};
})();
