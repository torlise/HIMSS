"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const paths = {
    search: "M20.7 20.7 16 16 M18 10.6a7.4 7.4 0 1 1-14.8 0 7.4 7.4 0 0 1 14.8 0",
    bookmark: "M6.5 3.5h11a1 1 0 0 1 1 1v16l-6.5-4-6.5 4v-16a1 1 0 0 1 1-1Z",
    copy: "M8 10a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2ZM16 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2",
    link: "m9 15 6-6m-4-2 2-2a4.3 4.3 0 1 1 6 6l-3 3m-3 3-2 2a4.3 4.3 0 0 1-6-6l3-3",
    stars: "M10 4q1.3 8.6 8 9-6.7.8-8 8-1-7.4-8-8 7-1 8-9ZM18 2v6m-3-3h6m-2 12v4m-2-2h4",
    messages: "M4.5 4h11a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9l-5.5 4v-4a1.8 1.8 0 0 1-1-1.8V6a2 2 0 0 1 2-2Zm16.5 5v11l-4-2h-5M7 8h6m-6 3h3",
    office: "M2 21h20M5 21V4a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v17m0-12h4v12M8.5 7h.5m3 0h.5M8.5 11h.5m3 0h.5M9 21v-5h3v5",
    previous: "m15 5-7 7 7 7", next: "m9 5 7 7-7 7", down: "m5 9 7 7 7-7", x: "m6 6 12 12M6 18 18 6",
    edit: "M12.5 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M17 4l3 3m-9 8-4 1 1-4 9-9a2.2 2.2 0 0 1 3 3Z",
    book: "M12 6Q8 3 2 4.5v14Q8 17 12 20q4-3 10-1.5v-14Q16 3 12 6Zm0 0v14",
    info: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 16v-4m0-4h.01",
    download: "M12 3v12m-5-5 5 5 5-5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"
  };
  function icon(name) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("class", "icon icon-" + name);
    const p = document.createElementNS(s.namespaceURI, "path");
    p.setAttribute("d", paths[name]);
    s.append(p);
    return s;
  }
  document.querySelectorAll("[data-i]").forEach(i => i.replaceWith(icon(i.dataset.i)));
  const span = (cls, text = "") => {
    const e = document.createElement("span");
    e.className = cls;
    e.textContent = text;
    return e;
  };
  const store = {
    get(k, fallback) {
      try {return JSON.parse(localStorage.getItem("emram." + k)) ?? fallback;} catch {return fallback;}
    },
    put(k, v) {
      try {localStorage.setItem("emram." + k, JSON.stringify(v));return true;} catch {return false;}
    }
  };
  const small = matchMedia("(max-width:820px)");
  const firstId = questions[0].id, lastId = questions[questions.length - 1].id;
  $("question-range").textContent = `第 ${firstId}–${lastId} 題`;
  const byId = new Map(questions.map(q => [q.id, q]));
  const favorites = new Set([].concat(store.get("saved", [])).filter(n => byId.has(n)));
  const unassigned = "未填";
  const answerLabel = "顧問回覆：";
  const norm = s => String(s).normalize("NFKC").toLowerCase().trim();
  const terms = new Map(questions.map(q => [q.id, norm([q.title,q.en,q.zh,q.ai,q.dept || unassigned].join(" "))]));
  const departmentCounts = new Map();
  for (const q of questions) {
    const name = q.dept || unassigned;
    departmentCounts.set(name, (departmentCounts.get(name) || 0) + 1);
  }
  for (const [name,count] of [...departmentCounts].sort(([a,x],[b,y]) =>
    a===unassigned ? 1 : b===unassigned ? -1 : y-x || a.localeCompare(b,"zh-TW"))) {
    $("department").add(new Option(name + "（" + count + "）",name));
  }

  let rows = [], selected = null, draft = false, opened = false, savedOnly = false, repliedOnly = false;
  let toastTimer;
  function toast(text) {
    clearTimeout(toastTimer);
    $("toast").textContent = text;
    $("toast").hidden = false;
    toastTimer = setTimeout(() => $("toast").hidden = true, 2100);
  }
  function filtered() {
    const key = norm($("search").value);
    const id = key.match(/^(?:第\s*|#\s*|q\s*)?0*(\d+)\s*題?$/)?.[1];
    const department = $("department").value;
    const keywords = key.split(/\s+/);
    return questions.filter(q => {
      if (department && (q.dept || unassigned) !== department) return false;
      if (savedOnly && !favorites.has(q.id)) return false;
      if (repliedOnly && !q.ai.includes(answerLabel)) return false;
      if (id) return id.length === 1 ? String(q.id).startsWith(id) : q.id === Number(id);
      return !key || keywords.every(word => terms.get(q.id).includes(word));
    });
  }
  function rowButton(q) {
    const row = document.createElement("button");
    row.type = "button"; row.className = "item"; row.dataset.id = q.id;
    const details = span("item-text"), meta = span("item-meta",q.dept || unassigned);
    if (q.ai.includes(answerLabel)) {
      const badge = span("replied","顧問回覆");
      badge.prepend(icon("messages")); meta.append(badge);
    }
    if (favorites.has(q.id)) {
      const saved = icon("bookmark");
      saved.classList.add("saved"); meta.append(saved);
    }
    details.append(span("item-title",q.title),meta);
    row.append(span("item-id",q.id),details,icon("next"));
    row.setAttribute("aria-label","第 "+q.id+" 題，"+q.title+"，"+(q.dept||unassigned)+(q.ai.includes(answerLabel)?"，有顧問回覆":""));
    return row;
  }
  function drawList() {
    const list = $("list");
    const scroll = list.scrollTop;
    const active = document.activeElement?.dataset.id;
    list.replaceChildren(...rows.map(rowButton));
    list.scrollTop = scroll;
    if (active) list.querySelector('[data-id="'+active+'"]')?.focus({preventScroll:true});
    list.hidden = !rows.length;
    $("no-results").hidden = !!rows.length;
    const noSaved = savedOnly && !favorites.size;
    $("no-results").querySelector("h2").textContent = noSaved ? "還沒有收藏的條文" : "查無符合的條文";
    $("no-results").querySelector("p").textContent = noSaved ? "開啟條文後，點選書籤即可收藏到這部裝置。" : `請確認題號在 ${firstId} 到 ${lastId} 之間，或調整關鍵字及篩選條件。`;
    $("counter").textContent = rows.length+" 題";
    $("favorites").setAttribute("aria-pressed",savedOnly);
    $("fav-count").textContent = favorites.size;
    $("fav-count").hidden = !favorites.size;
    $("answered").setAttribute("aria-pressed",repliedOnly);
    $("department").parentElement.classList.toggle("filtered",!!$("department").value);
    $("reset").hidden = !($("search").value || $("department").value || savedOnly || repliedOnly);
    $("clear").hidden = !$("search").value;
    $("shortcut").hidden = !!$("search").value;
    $("export").querySelector("span").textContent = "匯出"+(rows.length===questions.length?"全部":"篩選結果")+" "+rows.length+" 題的中英文草稿（CSV）";
  }
  function markRow(reveal=false) {
    const list = $("list");
    list.querySelector("[aria-current]")?.removeAttribute("aria-current");
    const btn = list.querySelector('[data-id="'+selected+'"]');
    if (!btn) return;
    if (opened || !small.matches) btn.setAttribute("aria-current","true");
    if (reveal && !list.hidden && list.clientHeight) {
      const r = btn.getBoundingClientRect(), v=list.getBoundingClientRect();
      if (r.bottom>v.bottom || r.top<v.top) list.scrollTop += r.top - v.top - (v.height-r.height)/2;
    }
  }
  function draftText(id, value) {
    const para = $(id);
    para.replaceChildren();
    for (const part of value.split(/(\[[^\]]+\])/g)) {
      if (!part.startsWith("[")) {para.append(part);continue;}
      const mark=document.createElement("mark");mark.textContent=part;para.append(mark);
    }
  }
  function displayTab() {
    for (const key of ["source","draft"]) {
      const active = key === (draft ? "draft" : "source");
      $(key).hidden = !active;
      $(key+"-tab").setAttribute("aria-selected",active);
      $(key+"-tab").tabIndex = active ? 0 : -1;
    }
    $("reading").scrollTop = 0;
    $("reader").scrollTop = 0;
    $("article").scrollTop = 0;
  }
  function saveState() {
    for (const id of ["save","save-mobile"]) {
      const saved=favorites.has(selected);
      $(id).setAttribute("aria-pressed",saved);
      $(id).title = saved?"取消收藏本題":"收藏本題";
      $(id).setAttribute("aria-label",$(id).title);
    }
  }
  function displayMode() {
    const phoneDetail = small.matches && opened;
    document.body.classList.toggle("open",opened);
    for (const id of ["back","share-mobile","save-mobile"]) $(id).hidden=!phoneDetail;
    document.title = (selected && (!small.matches || opened) ? "第 "+selected+" 題 · "+byId.get(selected).title+" | " : "") + "HIMSS EMRAM 條文查詢";
  }
  function readQuestion(reveal=false) {
    const q=byId.get(selected);
    $("none").hidden=!!q;
    $("article").hidden=!q;
    displayMode();
    markRow(reveal);
    if (!q) return;
    $("number").textContent="第 "+q.id+" 題";
    for(const field of ["title","dept","vghtc","en","zh"]) $(field).textContent=q[field] || unassigned;
    const pos=q.ai.indexOf(answerLabel);
    $("ai").textContent=(pos<0?q.ai:q.ai.slice(0,pos)).trim();
    $("response").hidden=pos<0;
    $("no-reply").hidden=pos>=0;
    $("reply").textContent=pos<0?"":q.ai.slice(pos+answerLabel.length).trim();
    for(const k of ["draftZh","draftEn"]) draftText(k,q[k]);
    const ix=rows.indexOf(q);
    const at=document.createElement("strong");at.textContent=ix+1;
    $("position").replaceChildren(at," / "+rows.length);
    $("prev").disabled = ix<=0;
    $("next").disabled = ix>=rows.length-1;
    displayTab();
    saveState();
  }

  // A single history entry for a reading session keeps Back useful after many questions.
  const linkHash = () => "#q="+selected+(draft?"&tab=comment":"");
  function route(push=false) {
    const path=location.pathname+location.search+(opened && selected ? linkHash() : "");
    try {
      if (push) history.pushState({fromDirectory:true},"",path);
      else history.replaceState(opened?history.state:null,"",path);
    } catch { /* Local files and embedded views may limit history access. */ }
  }
  function openQuestion(id) {
    if (!rows.some(q => q.id===id)) return;
    const push=!opened;
    opened=true; selected=id;
    route(push);
    readQuestion(true);
    if(small.matches) $("title").focus({preventScroll:true});
  }
  function readRoute() {
    const returning = opened;
    const params=new URLSearchParams(location.hash.slice(1)), id=Number(params.get("q"));
    opened=byId.has(id);
    if (opened) {
      if (!rows.some(q=>q.id===id)) {
        resetControls();
        rows=filtered();drawList();
      }
      selected=id; draft=params.get("tab")==="comment";
    }
    readQuestion(true);
    if (returning && !opened && small.matches) $("list").querySelector('[data-id="'+selected+'"]')?.focus({preventScroll:true});
  }
  function filterList() {
    rows=filtered();selected=rows[0]?.id??null;opened=false;
    $("list").scrollTop=0;drawList();readQuestion();route();
  }
  function resetControls() {
    savedOnly=repliedOnly=false;
    $("search").value="";$("department").value="";
  }
  function reset() {resetControls();filterList();}
  $("search").addEventListener("input",filterList);
  $("department").addEventListener("change",filterList);
  $("clear").onclick=()=>{$("search").value="";filterList();$("search").focus();};
  $("search-form").onsubmit=e=>{e.preventDefault();if (rows.length) {$("search").blur();openQuestion(rows[0].id);}};
  $("favorites").onclick=()=>{savedOnly=!savedOnly;filterList();};
  $("answered").onclick=()=>{repliedOnly=!repliedOnly;filterList();};
  $("reset").onclick=reset;
  document.querySelector(".reset-all").onclick=reset;
  $("list").onclick=e=>{
    const item=e.target.closest(".item");
    if(item)openQuestion(+item.dataset.id);
  };
  function step(delta) {
    const target=rows[rows.findIndex(q=>q.id===selected)+delta];
    if (target) openQuestion(target.id);
  }
  $("prev").onclick=()=>step(-1);$("next").onclick=()=>step(1);
  $("back").onclick=()=>{
    if(history.state?.fromDirectory && location.hash) history.back();
    else {opened=false;route();readQuestion(true);}
  };
  window.addEventListener("popstate",readRoute);
  small.addEventListener("change",()=>{displayMode();markRow(true);});
  for (const key of ["source","draft"]) {
    const tab=$(key+"-tab");
    tab.onclick=()=>{
      draft=key==="draft";displayTab();
      if(opened)route();
    };
    tab.onkeydown=e=>{
      if(["ArrowRight","ArrowLeft","Home","End"].includes(e.key)){
        e.preventDefault();
        const other=$(e.key==="Home"?"source-tab":e.key==="End"?"draft-tab":draft?"source-tab":"draft-tab");
        other.focus();other.click();
      }
    };
  }
  function toggleSave() {
    if(!selected)return;
    const removed=favorites.delete(selected);
    if(!removed) favorites.add(selected);
    const stored=store.put("saved",[...favorites]);
    toast(removed?"已取消收藏":stored?"已加入這部裝置的收藏":"已加入本次瀏覽的收藏");
    if (savedOnly && removed) {
      const ix=rows.findIndex(q=>q.id===selected);
      rows=filtered();
      selected=rows[Math.min(ix,rows.length-1)]?.id??null;
      if (!selected) opened=false;
      drawList();readQuestion(true);route();
    } else {saveState();drawList();markRow();}
  }
  $("save").onclick=$("save-mobile").onclick=toggleSave;

  async function copy(text, success) {
    try {await navigator.clipboard.writeText(text);toast(success);}
    catch {
      const dialog=$("fallback"), area=dialog.querySelector("textarea");
      area.value=text;dialog.showModal();area.focus();area.select();
    }
  }
  $("fallback").querySelector("button").onclick=()=>$("fallback").close();
  $("share").onclick=$("share-mobile").onclick=()=>{
    const u=new URL(location.href);u.hash=linkHash();
    copy(u.href,"已複製第 "+selected+" 題連結");
  };
  for (const b of document.querySelectorAll("button.copy")) {
    b.title=b.getAttribute("aria-label") || b.textContent;
    b.onclick=()=>copy(byId.get(selected)[b.dataset.key],b.dataset.key.startsWith("draft")?"已複製草稿，請核實並替換方括號內容":"已複製條文內容");
  }
  $("export").onclick=()=>{
    const matrix=[["題號","主責單位","題意摘要","中榮主責部門","建議中文草稿（待核實）","Suggested English Comment (draft for verification)"],
      ...rows.map(q=>[q.id,q.dept,q.title,q.vghtc,q.draftZh,q.draftEn])];
    const csv=matrix.map(row=>row.map(cell=>'"'+String(cell).replace(/"/g,'""')+'"').join(",")).join("\r\n");
    const u=URL.createObjectURL(new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");a.href=u;a.download="HIMSS-EMRAM-Comment-"+rows.length+".csv";
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);
  };
  const fontOptions=[...document.querySelectorAll("#font-menu button")];
  function size(n){
    document.documentElement.dataset.size=n;
    for(const opt of fontOptions)opt.setAttribute("aria-pressed",opt.dataset.size===String(n));
  }
  function showFonts(show) {
    $("font-menu").hidden=!show;
    $("font-btn").setAttribute("aria-expanded",show);
  }
  $("font-btn").onclick=()=>showFonts($("font-menu").hidden);
  for(const b of fontOptions)b.onclick=()=>{
    size(b.dataset.size);store.put("size",b.dataset.size);showFonts(false);$("font-btn").focus();
  };
  document.addEventListener("click",e=>{if(!e.target.closest(".sizes"))showFonts(false);});
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"&&!$("font-menu").hidden){showFonts(false);$("font-btn").focus();}
    if(e.key==="/"&&!e.altKey&&!e.ctrlKey&&!e.metaKey && !(small.matches&&opened) && !e.target.matches("input,select,textarea")){
      e.preventDefault();$("search").focus();
    }
  });
  size(store.get("size","0"));
  rows=filtered();selected=rows[0]?.id??null;
  drawList();readRoute();
})();
