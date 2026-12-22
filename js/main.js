/* The site (home, portfolio, résumé, contact), the project pages and the journey through the cell. */
site: {
  const $ = i => document.getElementById(i), W = window.Cell, B = document.body, N = STOPS.length, coarse = matchMedia("(pointer:coarse)").matches;
  const store = { get() { try { return JSON.parse(localStorage.getItem("amruth-cell")) || {}; } catch (e) { return {}; } }, set(v) { try { localStorage.setItem("amruth-cell", JSON.stringify(v)); } catch (e) { } } };
  const seen = new Set((store.get().seen || []).filter(id => STOPS.some(s => s.id === id))); let ready = false, failed = false, near = -1, tt, waiting = false;
  const toast = (t, ms = 4200) => { const e = $("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => e.classList.remove("on"), ms); };
  const links = s => s.links ? `<p class="row">${s.links.map((l, i) => `<a class="btn${i ? "" : " hot"}" href="${l[1]}" target="_blank" rel="noopener">${l[0]}</a>`).join("")}</p>` : "";
  /* photos: each row shares its width by shape, so nothing is cropped. A new photo works without an entry here; SIZE only stops the page jumping while it loads. */
  const SIZE = {"antman":[837,416],"brain":[707,612],"crm1":[1280,1048],"crm2":[800,600],"electron":[688,668],"futury":[1600,1068],"genetic":[464,348],"group":[1180,788],"gym":[1404,1020],"hack":[1280,720],"hackwin":[720,412],"hackall":[720,412],"immuno":[1137,640],"lab":[1280,1280],"night":[1280,960],"recomp1":[900,1948],"recomp2":[900,1948],"sens1":[1152,1536],"sens2":[1280,960],"sens3":[1280,854],"stipend":[1280,854],"team":[1280,960],"yt1":[1280,720],"yt2":[1184,666],"yt3":[1280,720]};
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches, ROWS = { 3: [1, 2], 4: [2, 2], 5: [1, 2, 2], 6: [1, 2, 2, 1] };
  let BASE = ""; const img = (n, alt) => { const [w, h] = SIZE[n] || [3, 2]; return n === "gym" ? `<video src="${BASE}img/gym.mp4" poster="${BASE}img/gymstill.jpg" width="${w}" height="${h}" muted loop playsinline preload="metadata"${still ? "" : " autoplay"}></video>` : `<img src="${BASE}img/${n}.jpg" alt="${alt.replace(/"/g, "&quot;")}" width="${w}" height="${h}" loading="lazy">`; };
  const fig = p => { const [w, h] = SIZE[p[0]] || [3, 2]; return `<figure style="--r:${(100 * w / h).toFixed(2)}">${p[2] ? `<a href="${p[2]}" target="_blank" rel="noopener" class="ph vid" aria-label="Watch on YouTube: ${p[1].replace(/"/g, "&quot;")}">${img(p[0], "")}</a>` : `<button class="ph" data-full="${p[0]}" aria-label="Enlarge photo: ${p[1].replace(/"/g, "&quot;")}">${img(p[0], "")}</button>`}<figcaption>${p[1]}</figcaption></figure>`; };
  const pics = s => { if (!s.pics) return ""; let k = 0; return `<div class="pics">${(ROWS[s.pics.length] || [s.pics.length]).map(n => `<div class="prow">${s.pics.slice(k, k += n).map(fig).join("")}</div>`).join("")}</div>`; };
  addEventListener("load", e => { const f = e.target.closest && e.target.closest(".prow figure"); if (f && e.target.naturalWidth && !SIZE[(f.querySelector("[data-full]") || {dataset: {}}).dataset.full]) f.style.setProperty("--r", 100 * e.target.naturalWidth / e.target.naturalHeight); }, true);
  addEventListener("pointermove", e => { const p = e.pointerType === "mouse" && e.target.closest && e.target.closest(".ph,.cards a,.gfx svg,.proj"); if (!p || still) return; const r = p.getBoundingClientRect(); p.style.setProperty("--tx", ((e.clientX - r.left) / r.width - .5).toFixed(3)); p.style.setProperty("--ty", ((e.clientY - r.top) / r.height - .5).toFixed(3)); }, { passive: true });
  addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-full]"); if (!b) return; $("fullImg").src = `img/${b.dataset.full}.jpg`; $("fullCap").textContent = $("fullImg").alt = b.closest("figure").querySelector("figcaption").textContent; $("full").showModal(); });
  $("full").onclick = () => $("full").close();
  const cards = s => s.cards ? `<div class="cards">${s.cards.map(c => `<a href="https://www.thecellcommunity.com/post/${c[3]}" target="_blank" rel="noopener"><img src="${BASE}img/${c[0]}.jpg" alt="" loading="lazy"><b>${c[1]}</b><span>${c[2]}</span></a>`).join("")}</div>` : "";
  const gfx = s => window.GFX && GFX[s.id] ? `<figure class="gfx">${GFX[s.id]()}</figure>` : "";

  /* the stops, as a list down the side. On a phone it folds into one button */
  $("chain").innerHTML = `<button id="chainBtn" class="btn" aria-expanded="false" aria-controls="chainList" aria-label="Stops"><b id="chainN">${STOPS[0].title}</b></button><ol id="chainList">${STOPS.map((s, i) => `<li><button data-i="${i}" style="--c:${s.color}" aria-label="Stop ${i + 1}, ${s.organelle}: ${s.title}"><span>${s.title}</span><i></i></button></li>`).join("")}</ol>`;
  const stopBtns = [...$("chainList").querySelectorAll("button")], fold = v => { $("chain").classList.toggle("open", v); $("chainBtn").setAttribute("aria-expanded", v); };
  const progress = () => STOPS.forEach((s, i) => stopBtns[i].classList.toggle("seen", seen.has(s.id))); progress();
  $("chain").onclick = e => { if (e.target.closest("#chainBtn")) return fold(!$("chain").classList.contains("open")); const b = e.target.closest("button[data-i]"); if (b) { b.blur(); fold(false); go(+b.dataset.i); } };
  addEventListener("pointerdown", e => { if (!(e.target.closest && e.target.closest("#chain"))) fold(false); });
  $("labels").innerHTML = STOPS.map((s, i) => `<button tabindex="-1" data-i="${i}" style="--c:${s.color}">${s.organelle}<small>${s.title}</small></button>`).join(""); const tags = [...$("labels").children];
  $("labels").onclick = e => { const b = e.target.closest("button"); if (b) go(+b.dataset.i); };
  const label = $("nextStop").firstElementChild, sub = $("nextStop").lastElementChild; let travelling = null;
  function button() { const going = W.st.auto != null; if (going === travelling) return; travelling = going; const at = going ? W.st.auto : near, end = !going && at === N - 1; $("nextStop").disabled = going; $("nextStop").classList.toggle("going", going); label.textContent = going ? "On the way" : end ? "Contact me" : "Next stop"; sub.textContent = going ? STOPS[at].title : end ? "That was the whole journey" : STOPS[(at + 1) % N].title; }
  function go(i) { last = i; W.goTo(i); fill(i, true); travelling = null; button(); }
  let last = 0; const next = () => { if (W.st.auto != null) return; if (last === N - 1) { show("site"); return jump("contact"); } go(last + 1); };
  $("nextStop").onclick = next;

  /* the card shows a stop's photos (or its drawing) while the name is still on its way there; the text and the button follow on arrival */
  const shots = s => (s.pics || []).slice(0, 3).map(p => p[0]).concat((s.cards || []).slice(0, 3).map(c => c[0])), src = n => `img/${n === "gym" ? "gymstill" : n}.jpg`;
  function fill(i, going) {
    const s = STOPS[i], n = shots(s), c = $("card"); if (c.dataset.id !== s.id) { c.hidden = true; void c.offsetWidth; c.dataset.id = s.id; $("cOrg").textContent = s.organelle; $("cTitle").textContent = s.title; $("cCell").textContent = s.cell; c.style.setProperty("--c", s.color); $("cPics").className = n.length ? "" : "drawn"; $("cPics").innerHTML = n.length ? n.map(k => { const [w, h] = SIZE[k] || [3, 2]; return `<img src="${src(k)}" alt="" width="${w}" height="${h}" style="--r:${(w / h).toFixed(3)}">`; }).join("") : GFX[s.id](); }
    $("cTry").textContent = done[s.id] || s.try || ""; $("cTry").hidden = going || !s.try; $("cCell").hidden = $("cOpen").hidden = going; $("cPics").disabled = going; c.classList.toggle("tries", !!s.try); c.hidden = false;
    const nx = STOPS[i + 1]; if (nx) shots(nx).forEach(k => { new Image().src = src(k); });
  }
  const done = {}, outcome = (id, t) => { done[id] = t; if (near >= 0 && STOPS[near].id === id) $("cTry").textContent = t; }; // what the experiment at a stop showed
  function onNear(i) {
    near = i; stopBtns.forEach((b, k) => { b.classList.toggle("here", k === i); k === i ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current"); }); if (i < 0 && W.st.auto == null) $("card").hidden = true; $("sig").hidden = !(i >= 0 && STOPS[i].id === "tucan"); if (i < 0) return;
    last = i; travelling = null; button(); const s = STOPS[i]; fill(i, false); $("chainN").textContent = s.title; const half = i >= STOPS.findIndex(x => x.id === "tuda"); if (half && !lit) toast("Halfway. The cell starts to glow green."); stain(half);
    if (!seen.has(s.id)) { seen.add(s.id); store.set({ ...store.get(), seen: [...seen] }); progress(); }
  }
  /* one page per project or chapter. It has its own address, so it can be shared and the Back button closes it */
  const swimming = () => B.classList.contains("swim"), PAGE = id => { const p = PROJECTS.find(x => x.id === id), s = STOPS.find(x => x.id === id); return s || p ? { ...s, ...p } : null; };
  const slug = id => (PROJECTS.find(p => p.id === id) || {}).slug || SLUGS[id], href = id => slug(id) ? `work/${slug(id)}.html" data-page="${id}` : "#" + id;
  const url = (h, push) => { try { history[push ? "pushState" : "replaceState"](push ? { page: 1 } : history.state, "", h || location.pathname + location.search); } catch (e) { /* some viewers block this */ } };
  const pageHTML = s => `<header><small>${s.when}</small><h2 id="pTitle">${s.title}</h2></header>${s.problem ? `<dl class="facts"><div><dt>Problem</dt><dd>${s.problem}</dd></div><div><dt>My role</dt><dd>${s.role}</dd></div><div><dt>Result</dt><dd>${s.result}</dd></div></dl>` : ""}<div class="two"><div class="txt">${s.body.map(b => `<p>${b}</p>`).join("")}${links(s)}</div><div>${gfx(s)}<p class="bio"><b>${s.organelle}</b>${s.cell}</p></div></div>${s.steps ? `<section class="how"><h3>How it went</h3><ol>${s.steps.map(([a, b]) => `<li><b>${a}</b>${b}</li>`).join("")}</ol></section>` : ""}${s.limits ? `<p class="lim"><b>Keep in mind</b>${s.limits}</p>` : ""}${s.learned ? `<p class="lim got"><b>What I learned</b>${s.learned}</p>` : ""}${cards(s)}${pics(s)}`;
  function open(id, how) {
    const s = PAGE(id), p = $("panel"); if (!s) return; const j = swimming(), k = PROJECTS.findIndex(x => x.id === id), nx = j ? null : k >= 0 ? PROJECTS[(k + 1) % PROJECTS.length] : null;
    W.st.paused = true; p.style.setProperty("--c", s.color);
    $("pBody").innerHTML = pageHTML(s) + `${j ? `<button class="btn next">${last === N - 1 ? "Contact me" : "Next stop: " + STOPS[last + 1].title}</button>` : nx ? `<button class="btn next">Next project: ${PAGE(nx.id).title}</button>` : ""}${slug(id) ? `<button class="btn own" data-url="https://amruthbarun.github.io/work/${slug(id)}.html">Share this page</button>` : ""}`;
    const sh = $("pBody").querySelector(".own"); if (sh) sh.onclick = async () => { const u = sh.dataset.url, t = PAGE(id).title + " | Amruth Arun Belawadi"; try { if (coarse && navigator.share) return await navigator.share({ title: t, url: u }); } catch (e) { if (e && e.name === "AbortError") return; }
      let ok = false; try { await navigator.clipboard.writeText(u); ok = true; } catch (e) { const x = document.createElement("textarea"); x.value = u; x.style.cssText = "position:fixed;opacity:0"; $("pBody").append(x); x.select(); try { ok = document.execCommand("copy"); } catch (e2) { } x.remove(); }
      sh.textContent = ok ? "Link copied" : "Link: " + u.replace("https://", ""); setTimeout(() => sh.textContent = "Share this page", 2600); };
    const b = $("pBody").querySelector(".next"); if (b) b.onclick = () => { if (nx) return open(nx.id, "swap"); shut(); next(); };
    if (how !== "none") url("#" + id, how !== "swap" && !p.open); if (!p.open) p.showModal(); p.scrollTop = 0; awake();
  }
  const shut = () => { if ($("panel").open) $("panel").close(); };
  $("panel").addEventListener("close", () => { W.st.paused = false; awake(); let back = false; try { back = history.state && history.state.page; } catch (e) { } if (!PAGE(location.hash.slice(1))) return; if (back && !swimming()) history.back(); else { try { history.replaceState(null, "", swimming() ? "#journey" : "#portfolio"); } catch (e) { } } });
  $("pClose").onclick = shut; $("panel").onclick = e => { if (e.target === $("panel")) shut(); };
  $("cOpen").onclick = $("cPics").onclick = () => near >= 0 && open(STOPS[near].id);

  /* the 3D only runs when it can be seen */
  let heroSeen = true, dark = false; function awake() { W.st.on = swimming() ? !(coarse && $("panel").open) : heroSeen && !dark && !$("panel").open; if (!heroSeen || dark) $("aa").textContent = ""; }

  /* keys on the journey: Space, Enter or Right for the next stop, E to open, Esc to leave */
  addEventListener("keydown", e => { if (!swimming() || $("panel").open || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return; const btn = e.target.closest && e.target.closest("button,a"); if (e.code === "ArrowRight" || !btn && (e.code === "Space" || e.code === "Enter")) { e.preventDefault(); next(); } else if (e.code === "ArrowLeft" && last > 0 && W.st.auto == null) { e.preventDefault(); go(last - 1); } else if (e.code === "KeyE" && near >= 0) open(STOPS[near].id); else if (e.code === "Escape") { show("site"); jump("top"); } });
  const cv = $("gl"); addEventListener("pointermove", e => hover(e), { passive: true });
  for (const t of ["selectstart", "contextmenu"]) document.addEventListener(t, e => { if (swimming() && !(e.target.closest && e.target.closest("dialog")) && e.cancelable) e.preventDefault(); });
  /* fluorescence comes on by itself from halfway, the MSc stop, where the cell starts making green fluorescent protein. Sound is always on during the journey */
  let lit = false; function stain(v) { if (v === lit) return; lit = v; B.classList.toggle("dark", v); W.stain(v); }

  /* the name on the first screen: point at a letter to see its amino acid */
  let mouse = null; const hover = e => mouse = heroSeen && e.target.closest && !e.target.closest("a,button") ? [e.clientX, e.clientY] : null; addEventListener("pointerdown", hover);
  function nameTag(proj) { let best = null, bd = 1e9; const v = W.beads[0].m.position.clone(); for (const b of W.beads) { const [x, y] = proj(b.m.position, v), [x2] = proj(W.beads[1].m.position, v), r = Math.abs(proj(W.beads[0].m.position, v)[0] - x2) * .6 || 40; b.near = false; if (!mouse) continue; const d = Math.hypot(mouse[0] - x, mouse[1] - y); if (d < r && d < bd) { bd = d; best = b; } } if (best) best.near = true; const c = best && best.c, a = c && AA[c], t = c ? `${c} is ${a[0]}. Codon ${a[1]}.` : ""; if ($("aa").textContent !== t) { $("aa").textContent = t; } }

  /* signal trace at the receptor */
  const sc = $("sig").getContext("2d"), trace = new Array(130).fill(0); let peak = 0, st0 = 0;
  function signal(t) { if (t - st0 < .04) return; st0 = t; peak *= .955; trace.push(peak * (1 - Math.exp(-peak * 9)) + Math.random() * .03); trace.shift(); sc.clearRect(0, 0, 520, 150); sc.fillStyle = "#1d1435"; sc.beginPath(); sc.roundRect(0, 0, 520, 150, 28); sc.fill(); sc.strokeStyle = "#ffb01f"; sc.lineWidth = 6; sc.lineJoin = "round"; sc.beginPath(); trace.forEach((y, i) => sc.lineTo(20 + i * 3.7, 126 - y * 92)); sc.stroke(); sc.fillStyle = "#fff"; sc.font = (innerWidth < 820 ? "600 34px" : "600 22px") + " Figtree, sans-serif"; sc.fillText(peak < .03 ? "Waiting for levodopa" : "Levodopa signal", 24, 44); }

  const hooks = {
    near: onNear,
    bind: n => { peak = 1; outcome("tucan", "Bound. The receptor opened and the signal jumped."); },
    part: (n, k) => { if (k === 4) { outcome("tuda", "Circuit complete. The cell now makes green fluorescent protein."); } },
    cut: (n, t) => { if (n === t) outcome("futury", "All the textile is digested. Feedstock ready."); },
    tick(st, proj) {
      if (st.mode === "intro") { nameTag(proj); } else if ($("aa").textContent) $("aa").textContent = "";
      if (!$("sig").hidden) signal(st.t); if (st.mode === "swim") button();
      const spots = W.spots(), v = W._dbg().H.clone(), H = W._dbg().H; tags.forEach((el, i) => { const s = spots[i], d = s.p.distanceTo(H); v.copy(s.p); v.y += s.y; const up = v.clone(), [x, y, ok] = proj(up, up), show = st.mode === "swim" && st.blend > .9 && ok && d < 105 && i !== near && x > -60 && x < innerWidth + 60 && y > 70 && y < innerHeight - 90; el.style.display = show ? "" : "none"; if (show) { el.style.transform = `translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${Math.max(.72, Math.min(1.1, 48 / d)).toFixed(2)})`; el.style.opacity = d > 85 ? .55 : 1; el.style.zIndex = 200 - (d | 0); } });
    }
  };

  /* the site and the journey */
  const slow = () => still ? "auto" : "smooth";
  function show(m) {
    if (m === "swim") { if (failed) return; if (!ready) { waiting = true; return; } }
    waiting = false; const was = swimming(); B.classList.toggle("swim", m === "swim"); B.classList.toggle("site", m !== "swim"); $("aa").textContent = ""; mouse = null;
    if (m === "swim") { scrollTo(0, 0); W.sound(true); W.beads.forEach(b => b.near = false); W.swim(); travelling = null; button(); url("#journey"); if (!store.get().told) { store.set({ ...store.get(), told: 1 }); toast(coarse ? "Tap Next stop and I'll take you through my life, one organelle at a time." : "Press Next stop and I'll take you through my life, one organelle at a time.", 6500); } }
    else if (was) { stain(false); fold(false); W.rest(); requestAnimationFrame(() => dispatchEvent(new Event("scroll"))); } awake();
  }
  function jump(id, how) { const el = $(id + "S"); if (!el) return; url(id === "top" ? "" : "#" + id); if (id === "top") scrollTo({ top: 0, behavior: how || slow() }); else el.scrollIntoView({ behavior: how || slow() }); }
  $("read2").onclick = () => { show("site"); jump("portfolio", "auto"); };
  function route() { const h = { swim: "journey", read: "portfolio", gel: "timeline", work: "portfolio" }[location.hash.slice(1)] || location.hash.slice(1); if (h === "journey") return show("swim"); if (swimming()) show("site"); if (PAGE(h)) return open(h, "none"); if (h && $(h + "S")) $(h + "S").scrollIntoView(); }
  addEventListener("popstate", () => { const id = location.hash.slice(1); if (PAGE(id)) return open(id, "none"); if ($("panel").open) return shut(); route(); });

  /* the pages */
  const T0 = 2021.6, T1 = 2028.1, pos = y => (y - T0) / (T1 - T0) * 100, GROUPS = { all: "All", business: "Business", research: "Research", building: "Building" };
  const thumb = (p, s) => p.thumb ? [].concat(p.thumb).map(n => { const [w, h] = SIZE[n]; return `<img src="img/${n}.jpg" alt="" width="${w}" height="${h}" loading="lazy">`; }).join("") : GFX[s.id]();
  const codons = w => [...w].map(c => `<span style="--c:${KIND[AA[c][2]]}"><b>${c}</b></span>`).join("");
  const HOME = `
  <section id="topS" class="hero"><div class="stage"><div class="flat" aria-hidden="true">${["AMRUTH", "ARUN", "BELAWADI"].map(w => `<span class="pep">${codons(w)}</span>`).join("")}</div>
    <div class="say"><h1><span class="vh">Amruth Arun Belawadi. </span>I work where life science meets business.</h1><p>I'm a synthetic biology master's student at TU Darmstadt, exploring how science becomes business. Open to roles from late 2027, with India high on my list.</p><p class="row"><a class="btn hot" href="#portfolio">See my work</a><a class="btn jr" href="#journey">Take the journey</a></p></div></div></section>
  <section id="portfolioS" class="folio"><div class="head"><h2>Portfolio</h2><div class="pick" role="group" aria-label="Show projects about">${Object.entries(GROUPS).map(([k, v]) => `<button class="btn" data-pick="${k}" aria-pressed="${k === "all"}">${v}</button>`).join("")}</div></div>
    <div class="grid" id="grid">${PROJECTS.map(p => { const s = PAGE(p.id); return `<a class="proj" href="${href(p.id)}" data-g="${p.groups.join(" ")}" style="--c:${s.color}"><span class="shot">${thumb(p, s)}</span><span class="what"><small>${p.groups.map((g, i) => i ? GROUPS[g].toLowerCase() : GROUPS[g]).join(" and ")}</small><b>${s.title}</b><span>${p.line}</span></span></a>`; }).join("")}</div><p class="vh" id="count" role="status"></p></section>
  <section id="resumeS" class="cv"><div class="head"><h2>Résumé</h2><a class="me" href="#contact" aria-label="Contact Amruth"><img src="img/me.jpg" alt="Amruth" width="200" height="200"></a></div><p class="row dl"><a class="btn hot" href="Amruth-Arun-Belawadi-CV.pdf" target="_blank" rel="noopener">Download my CV (PDF)</a></p>
    ${RESUME.map(([t, c, rows]) => `<div class="cat${/skills/i.test(t) ? " sk" : ""}" style="--c:${c}"><h3>${t}</h3><ul>${rows.map(([w, a, b, id, n]) => { const x = `<i>${w}</i><span><b>${a}</b>${b ? `<span>${b}</span>` : ""}${n ? `<small>${n}</small>` : ""}</span>`; return `<li>${id ? `<a href="${/^http/.test(id) ? id + '" target="_blank" rel="noopener' : href(id)}">${x}</a>` : `<div>${x}</div>`}</li>`; }).join("")}</ul></div>`).join("")}</section>
  <section id="timelineS" class="gel"><h2>My life as a gel</h2><p>The same résumé as a timeline. Each lane is a kind of work, each band is a chapter, and time runs downwards. Tap a band to read it.</p><div id="gelT"><div id="gelStage"><div class="lamp" aria-hidden="true"></div><div class="slab"><div class="yrs">${[2022, 2023, 2024, 2025, 2026, 2027, 2028].map(y => `<i style="top:${pos(y)}%">${y}</i>`).join("")}</div>${LANES.map((l, k) => `<div class="lane"><h3>${l}</h3><div>${STOPS.filter(s => s.lane === k && !["home", "gym"].includes(s.id)).map(s => `<button data-id="${s.id}" style="top:${pos(s.from)}%;height:${s.to ? pos(s.to) - pos(s.from) : 0}%;z-index:${s.to ? 1 : 2};--c:${s.color}"><span>${s.title.replace("Biotech", "Bio&shy;tech").replace("immunoth", "immuno&shy;th")}</span></button>`).join("")}</div></div>`).join("")}<div class="glass back" aria-hidden="true"></div><div class="glass front" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="wash" aria-hidden="true"></div></div><p id="gelStep" aria-hidden="true"></p></div></div></section>
  <footer id="contactS"><h2>Working where science meets business?</h2><p>I'm still exploring the business side of pharma, biotech and medtech, and I'm open to roles from late 2027. India is high on my list, but nothing is fixed yet.</p><p class="row"><a class="btn hot" href="mailto:amruthbarun@gmail.com">amruthbarun@gmail.com</a><a class="btn" href="https://www.linkedin.com/in/amrutharunbelawadi" target="_blank" rel="noopener">Message me on LinkedIn</a><a class="btn" href="Amruth-Arun-Belawadi-CV.pdf" target="_blank" rel="noopener">Download my CV</a><a class="btn jr" href="#journey">Take the journey</a></p></footer>`;
  $("site").innerHTML = HOME; // index.html already holds this text for search engines and visitors without JavaScript; build.py writes it there
  /* the gel: scrolling takes off the glass, turns on the UV, then lets the bromide run down and light the bands */
  { const S = $("timelineS"), T = $("gelT"), G = $("gelStage"), bands = [...S.querySelectorAll(".lane button")], ease = x => x * x * (3 - 2 * x), seg = (p, a, b) => ease(Math.max(0, Math.min(1, (p - a) / (b - a)))), set = (k, v) => S.style.setProperty(k, v.toFixed(3)); let cur = -1, want = 0, raf = 0;
    const steps = [[.03, "Scroll to take the gel out of its glass"], [.2, "Off comes the front plate"], [.4, "Now the back plate"], [.6, "Lights off, UV on"], [.93, "Ethidium bromide slips into the DNA and glows"], [2, "There it is. Tap a band to read it."]];
    const draw = () => { raf = 0; cur = cur < 0 || Math.abs(want - cur) < .0008 ? want : cur + (want - cur) * .22; const p = cur, u = seg(p, .47, .6), blink = p > .49 && p < .505 || p > .525 && p < .537 ? .25 : 1, w = Math.max(0, Math.min(1, (p - .62) / .3));
      set("--a", seg(p, .03, .22)); set("--b", seg(p, .22, .42)); set("--dk", seg(p, .4, .56)); set("--uv", u * blink); set("--w", w); set("--wo", Math.min(1, w * 12) * Math.min(1, (1 - w) * 12));
      bands.forEach(b => { const g = Math.max(0, Math.min(1, (w * 112 - parseFloat(b.style.top)) / 9)); b.style.setProperty("--g", g.toFixed(3)); b.style.pointerEvents = g > .6 ? "" : "none"; });
      $("gelStep").textContent = steps.find(s => p < s[0])[1]; if (cur !== want) raf = requestAnimationFrame(draw); };
    const read = () => { if (swimming()) return; const r = T.getBoundingClientRect(), top = parseFloat(getComputedStyle(G).top) || 0; want = Math.max(0, Math.min(1, (top - r.top) / Math.max(1, r.height - G.offsetHeight))); B.classList.toggle("ingel", r.top < 90 && r.bottom > innerHeight * .7); raf = raf || requestAnimationFrame(draw); };
    if (still) S.classList.add("done"); else { const fit = () => { G.style.top = Math.min(12, innerHeight - G.offsetHeight) + "px"; read(); }; addEventListener("scroll", read, { passive: true }); addEventListener("resize", fit); new ResizeObserver(fit).observe(G);
      S.addEventListener("focusin", e => { if (e.target.matches(".lane button") && want < .95) scrollTo(0, scrollY + T.getBoundingClientRect().bottom - innerHeight); }); } }

  /* links and filters */
  addEventListener("click", e => { const w = e.target.closest && e.target.closest("a[data-page]"); if (w && !(e.metaKey || e.ctrlKey || e.shiftKey)) { e.preventDefault(); return open(w.dataset.page); } const a = e.target.closest && e.target.closest('a[href^="#"]'); if (a) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); const h = a.hash.slice(1); return h === "journey" ? show("swim") : PAGE(h) ? open(h) : GROUPS[h] ? ($("count").textContent = pick(h) + " projects shown", jump("portfolio")) : jump(h); } const b = e.target.closest && e.target.closest("[data-id]"); if (b) open(b.dataset.id); });
  /* TUcanSense takes two columns, but only when the rows still come out even */
  const wide = () => { const on = [...$("grid").children].filter(a => !a.hidden), n = getComputedStyle($("grid")).gridTemplateColumns.split(" ").length, t = on.find(a => a.href.includes("tucansense")); on.forEach(a => a.classList.remove("wide")); if (t && n > 1 && (on.length + 1) % n === 0) t.classList.add("wide"); };
  function pick(g) { const all = [...$("grid").children], on = all.filter(a => g === "all" || a.dataset.g.split(" ").includes(g)); all.forEach(a => a.hidden = !on.includes(a)); wide(); document.querySelectorAll("[data-pick]").forEach(b => b.setAttribute("aria-pressed", b.dataset.pick === g)); return on.length; }
  pick("all"); addEventListener("resize", wide); document.querySelector(".pick").onclick = e => { const b = e.target.closest("[data-pick]"); if (b) $("count").textContent = pick(b.dataset.pick) + " projects shown"; };
  /* scrolling down from home fades the cell to black. The words and buttons switch to light partway, then move to the middle once the name has faded */
  const say = document.querySelector(".say"), stage = say.parentNode; let lift = 0;
  const dusk = () => { if (swimming()) return; const p = Math.min(1, Math.max(0, scrollY / (innerHeight * .55))), k = Math.max(0, (p - .6) / .4), r = document.documentElement.style; r.setProperty("--p", p.toFixed(3)); say.classList.toggle("light", p > .4); r.setProperty("--lift", (-lift * k * k * (3 - 2 * k)).toFixed(1) + "px"); if (dark !== (p === 1)) { dark = p === 1; awake(); } };
  const lay = () => { lift = Math.max(0, (stage.clientHeight - say.offsetHeight) / 2 - parseFloat(getComputedStyle(stage).paddingBottom)); dusk(); };
  addEventListener("scroll", dusk, { passive: true }); addEventListener("resize", lay); document.fonts.ready.then(lay); lay();
  let away = true; new IntersectionObserver(x => { const e = x[x.length - 1]; heroSeen = e.isIntersecting; if (!heroSeen) away = true; else if (away && e.intersectionRatio >= .5 && !swimming()) { away = false; W.gather && W.gather(); } awake(); }, { threshold: [0, .5] }).observe($("topS"));

  /* the menu marks the section on screen; at the bottom of the page that is Contact */
  const menu = ["portfolio", "resume", "timeline", "contact"].map(id => $(id + "S")), mark = () => { if (swimming()) return; const end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4; let on = ""; for (const e of menu) if (e.getBoundingClientRect().top < innerHeight * .45) on = e.id.slice(0, -1); if (end && scrollY > 0) on = "contact"; if (on === "timeline") on = "resume"; document.querySelectorAll("#bar nav a").forEach(a => a.hash === "#" + on ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")); };
  addEventListener("scroll", mark, { passive: true }); addEventListener("resize", mark); mark();

  if (location.search === "?build") { // build.py reads the finished pages from here
    BASE = "../"; const all = {}; for (const id of [...PROJECTS.map(p => p.id), ...Object.keys(SLUGS)]) { const s = PAGE(id); all[slug(id)] = { id, title: s.title, line: s.line || s.body[0], color: s.color, img: [].concat(s.thumb || []).concat((s.pics || []).map(p => p[0]))[0], html: pageHTML(s) }; }
    const o = document.createElement("textarea"); o.id = "out"; o.textContent = JSON.stringify({ home: HOME, order: PROJECTS.map(p => p.slug), pages: all }); document.body.append(o); break site;
  }
  route(); if (location.hash === "#journey" || location.hash === "#swim") waiting = true;
  const jr = document.querySelectorAll(".jr"); W.load($("gl"), hooks).then(() => { ready = true; B.classList.add("ready"); awake(); if (waiting) show("swim"); }).catch(e => { failed = true; console.warn("3D could not start:", e); B.classList.add("no3d"); jr.forEach(a => a.hidden = true); });
}
