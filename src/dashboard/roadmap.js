/* 로드맵 탭(페이즈 탭형): 상단 페이즈 버튼 → 선택한 페이즈 하나만 표시(페이즈 간 스크롤 제거).
 * 스테이지를 누르면 learn.html이 별도 창(팝업)으로 열린다.
 * 데이터: window.ROADMAP, window.ROADMAP_PLAN / 진도: window.IP.store (learn.html과 키 공유)
 */
(function () {
  const store = window.IP.store;
  const PRIO_LABEL = { 1: "최우선", 2: "중요", 3: "후순위" };
  const SHORT = { db: "DB", algo: "알고리즘", cs: "CS", arch: "아키텍처", java: "Java/Kotlin" };
  const PHASE_KEY = "cp_roadmap_phase";

  let counters = [];
  let activePhaseId = (() => {
    try {
      return localStorage.getItem(PHASE_KEY) || null;
    } catch (_) {
      return null;
    }
  })();

  const topicKey = (st, i) => `${st.id}/t${i}`;
  const handsKey = (st, i) => `${st.id}/h${i}`;
  const gateKey = (ph, i) => `${ph.id}/gate${i}`;

  function stageKeys(st) {
    const k = [];
    (st.topics || []).forEach((_, i) => k.push(topicKey(st, i)));
    (st.handsOn || []).forEach((_, i) => k.push(handsKey(st, i)));
    return k;
  }
  function phaseKeys(ph) {
    const k = [];
    (ph.stages || []).forEach((st) => k.push(...stageKeys(st)));
    (ph.gate || []).forEach((_, i) => k.push(gateKey(ph, i)));
    return k;
  }
  const countDone = (keys) => keys.filter((k) => store.isDone(k)).length;
  function phaseCount(ph) {
    const k = phaseKeys(ph);
    return { done: countDone(k), total: k.length };
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  const refresh = () => counters.forEach((fn) => fn());

  function progressBar() {
    const wrap = el("div", "bar");
    const fill = el("div", "bar-fill");
    wrap.appendChild(fill);
    return { wrap, fill };
  }

  function checkRow(key, mainText, extraClass) {
    const row = el("label", "rm-item" + (extraClass ? " " + extraClass : "") + (store.isDone(key) ? " done" : ""));
    const cb = el("input");
    cb.type = "checkbox";
    cb.checked = store.isDone(key);
    cb.addEventListener("change", () => {
      store.setDone(key, cb.checked);
      row.classList.toggle("done", cb.checked);
      refresh();
    });
    const body = el("div", "rm-item-body");
    body.appendChild(el("span", "rm-item-t", mainText));
    row.append(cb, body);
    return row;
  }

  // 스테이지 = learn.html을 별도 창(팝업)으로 여는 행
  function buildStageRow(ph, st) {
    const a = el("a", "rm-srow" + (st.star ? " star" : ""));
    a.href = `learn.html?phase=${encodeURIComponent(ph.id)}&stage=${encodeURIComponent(st.id)}`;
    a.target = "_blank";
    a.rel = "noopener";

    // 일반 클릭 → 별도 학습 '창'(팝업 윈도우). Ctrl/⌘/Shift/가운데 클릭은 기본(새 탭) 허용.
    a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
      e.preventDefault();
      const features = "popup=yes,width=1040,height=940,left=140,top=60";
      const w = window.open(a.href, "codeprep-learn", features);
      if (w) {
        try { w.opener = null; } catch (_) {}
        w.focus();
      } else {
        window.open(a.href, "_blank");
      }
    });

    a.appendChild(el("span", "rm-srow-num", `S${st.num}`));
    const mid = el("span", "rm-srow-mid");
    mid.appendChild(el("span", "rm-srow-name", st.title + (st.star ? " ⭐" : "")));
    if (st.estimate) mid.appendChild(el("span", "rm-srow-est", "⏱ " + st.estimate));
    a.appendChild(mid);

    const cnt = el("span", "rm-srow-count");
    a.appendChild(cnt);
    a.appendChild(el("span", "rm-srow-open", "열기 ↗"));

    const keys = stageKeys(st);
    counters.push(() => {
      const done = countDone(keys);
      cnt.textContent = `${done}/${keys.length}`;
      a.classList.toggle("done", keys.length > 0 && done === keys.length);
    });
    return a;
  }

  function buildGate(ph) {
    if (!ph.gate || !ph.gate.length) return null;
    const box = el("section", "rm-gate");
    box.appendChild(el("div", "rm-gate-title", "🚩 통과 기준 — 다 체크되면 다음 페이즈로"));
    ph.gate.forEach((g, i) => box.appendChild(checkRow(gateKey(ph, i), g, "gate")));
    return box;
  }

  function buildPhase(ph) {
    const section = el("section", "rm-phase prio-bd-" + ph.priority);
    const head = el("div", "rm-phase-head");
    head.appendChild(el("span", "rm-phase-emoji", ph.emoji || "📌"));
    head.appendChild(el("h2", null, ph.title));
    if (ph.track) head.appendChild(el("span", "rm-track", ph.track));
    head.appendChild(el("span", `prio prio-${ph.priority}`, PRIO_LABEL[ph.priority] || ""));
    if (ph.estimate) head.appendChild(el("span", "rm-phase-est", ph.estimate));
    const pcnt = el("span", "rm-phase-count");
    head.appendChild(pcnt);
    section.appendChild(head);

    if (ph.summary) section.appendChild(el("p", "rm-phase-summary", ph.summary));
    const { wrap, fill } = progressBar();
    section.appendChild(wrap);

    const list = el("div", "rm-srow-list");
    (ph.stages || []).forEach((st) => list.appendChild(buildStageRow(ph, st)));
    section.appendChild(list);

    const gate = buildGate(ph);
    if (gate) section.appendChild(gate);

    const keys = phaseKeys(ph);
    counters.push(() => {
      const done = countDone(keys);
      pcnt.textContent = `${done}/${keys.length}`;
      fill.style.width = (keys.length ? (done / keys.length) * 100 : 0) + "%";
    });
    return section;
  }

  // 상단 페이즈 탭
  function buildPhaseTabs(phases) {
    const nav = el("div", "rm-ptabs");
    phases.forEach((ph) => {
      const btn = el("button", "rm-ptab prio-bd-" + ph.priority + (ph.id === activePhaseId ? " active" : ""));
      btn.type = "button";
      btn.appendChild(el("span", "rm-ptab-emoji", ph.emoji || "📌"));
      btn.appendChild(el("span", "rm-ptab-name", SHORT[ph.id] || ph.title));
      const badge = el("span", "rm-ptab-count");
      btn.appendChild(badge);
      counters.push(() => {
        const { done, total } = phaseCount(ph);
        badge.textContent = `${done}/${total}`;
        btn.classList.toggle("complete", total > 0 && done === total);
      });
      btn.addEventListener("click", () => {
        if (activePhaseId === ph.id) return;
        activePhaseId = ph.id;
        try { localStorage.setItem(PHASE_KEY, ph.id); } catch (_) {}
        render();
        document.getElementById("roadmap-view").scrollIntoView({ block: "start" });
      });
      nav.appendChild(btn);
    });
    return nav;
  }


  // ----- 날짜별 계획 패널 (ROADMAP_PLAN.daily) -----
  const TRACK = {
    algo: { label: "코테", cls: "algo" },
    spring: { label: "스프링", cls: "spring" },
    cs: { label: "CS", cls: "cs" },
    review: { label: "복습", cls: "review" },
  };
  const DOW = ["일", "월", "화", "수", "목", "금", "토"];
  const planKey = (date, i) => `plan/${date}/${i}`;
  function todayStr() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  function dateLabel(date) {
    const [y, m, d] = date.split("-").map(Number);
    return `${m}/${d} ${DOW[new Date(y, m - 1, d).getDay()]}`;
  }
  function stagePhase(stageId) {
    for (const ph of window.ROADMAP || []) if ((ph.stages || []).some((s) => s.id === stageId)) return ph.id;
    return null;
  }
  function openLearn(href) {
    const w = window.open(href, "codeprep-learn", "popup=yes,width=1040,height=940,left=140,top=60");
    if (w) {
      try { w.opener = null; } catch (_) {}
      w.focus();
    } else window.open(href, "_blank");
  }

  function buildDailyItem(day, it, i, isPast) {
    const key = planKey(day.date, i);
    const row = el("label", "rm-item dp-item" + (store.isDone(key) ? " done" : ""));
    const cb = el("input");
    cb.type = "checkbox";
    cb.checked = store.isDone(key);
    const t = TRACK[it.track] || { label: it.track, cls: "" };
    const tag = el("span", "dp-tag dp-" + t.cls, t.label);
    const body = el("div", "rm-item-body");
    const txt = el("span", "rm-item-t", it.text);
    body.append(tag, txt);
    const late = el("span", "dp-late", "밀림");
    late.hidden = !(isPast && !cb.checked);
    body.appendChild(late);
    if (it.stage) {
      const ph = stagePhase(it.stage);
      if (ph) {
        const a = el("a", "dp-open", "학습 창 ↗");
        a.href = `learn.html?phase=${encodeURIComponent(ph)}&stage=${encodeURIComponent(it.stage)}`;
        a.target = "_blank";
        a.rel = "noopener";
        a.addEventListener("click", (e) => {
          e.stopPropagation();
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
          e.preventDefault();
          openLearn(a.href);
        });
        body.appendChild(a);
      }
    }
    cb.addEventListener("change", () => {
      store.setDone(key, cb.checked);
      // 개념 줄을 끝내면 로드맵의 같은 토픽도 체크(해제는 로드맵에서 직접)
      if (cb.checked) (it.refs || []).forEach((r) => store.setDone(r, true));
      row.classList.toggle("done", cb.checked);
      late.hidden = !(isPast && !cb.checked);
      refresh();
    });
    row.append(cb, body);
    return row;
  }

  function buildDaily() {
    const plan = window.ROADMAP_PLAN;
    const days = plan && plan.daily;
    if (!days || !days.length) return null;
    const today = todayStr();
    // 오늘이 범위 밖이면: 시작 전 → 첫날, 끝난 뒤 → 마지막 날을 펼친다
    let focus = days.find((d) => d.date === today);
    if (!focus) focus = today < days[0].date ? days[0] : days[days.length - 1];

    const box = el("section", "rm-plan dp");
    const head = el("div", "dp-head");
    head.appendChild(el("span", "dp-title", plan.dailyTitle || "📅 날짜별 계획"));
    const cnt = el("span", "rm-phase-count");
    head.appendChild(cnt);
    box.appendChild(head);

    const allKeys = [];
    let lateTotal = 0;
    const lateEl = el("div", "dp-late-sum");

    const list = el("div", "dp-days");
    days.forEach((day) => {
      const isPast = day.date < today;
      const isToday = day.date === today;
      const det = el("details", "dp-day" + (isToday ? " today" : "") + (isPast ? " past" : ""));
      if (day === focus) det.open = true;
      const sum = el("summary", "dp-sum");
      sum.appendChild(el("span", "dp-date", dateLabel(day.date) + (isToday ? " · 오늘" : "")));
      if (day.note) sum.appendChild(el("span", "dp-note", day.note));
      const dcnt = el("span", "dp-dcnt");
      sum.appendChild(dcnt);
      det.appendChild(sum);
      const keys = day.items.map((_, i) => planKey(day.date, i));
      allKeys.push(...keys);
      day.items.forEach((it, i) => det.appendChild(buildDailyItem(day, it, i, isPast)));
      counters.push(() => {
        if (!keys.length) { dcnt.textContent = ""; return; }
        const done = countDone(keys);
        dcnt.textContent = `${done}/${keys.length}`;
        det.classList.toggle("complete", done === keys.length);
      });
      list.appendChild(det);
    });
    box.appendChild(lateEl);
    box.appendChild(list);

    counters.push(() => {
      const done = countDone(allKeys);
      cnt.textContent = `${done}/${allKeys.length}`;
      lateTotal = 0;
      days.forEach((day) => {
        if (day.date < today) day.items.forEach((_, i) => { if (!store.isDone(planKey(day.date, i))) lateTotal++; });
      });
      lateEl.textContent = lateTotal ? `⏰ 밀린 항목 ${lateTotal}개 — 지난 날짜를 펼쳐서 끝내세요(일요일이 보충일).` : "";
      lateEl.hidden = !lateTotal;
    });
    return box;
  }

  // ----- 전체 계획 패널 -----
  function buildPlan() {
    const plan = window.ROADMAP_PLAN;
    if (!plan) return null;
    const box = el("section", "rm-plan");
    const head = el("button", "rm-plan-head");
    head.type = "button";
    const chev = el("span", "rm-chevron", "▸");
    head.append(chev, el("span", null, "🗺 전체 학습 계획 (주차별 · CodePrep 활용)"));
    box.appendChild(head);
    const body = el("div", "rm-plan-body");
    body.hidden = true;
    if (plan.overview) body.appendChild(el("p", "rm-line", plan.overview));

    if (plan.weekly && plan.weekly.length) {
      body.appendChild(el("div", "rm-sub-title", "주차별 플랜 (상시: 🟩 알고리즘 1문제/일 · ☕ Java/Kotlin 심화 1개념/일)"));
      const t = el("table", "rm-plan-tbl");
      const h2 = el("tr");
      ["주차", "평일 메인", "주말 실습", "알고리즘"].forEach((h) => h2.appendChild(el("th", null, h)));
      t.appendChild(h2);
      plan.weekly.forEach((w) => {
        const tr = el("tr");
        tr.appendChild(el("td", "rm-plan-k", w.week));
        tr.appendChild(el("td", null, w.main));
        tr.appendChild(el("td", null, w.weekend));
        tr.appendChild(el("td", null, w.algo));
        t.appendChild(tr);
      });
      body.appendChild(t);
      (plan.extend || []).forEach((line) => body.appendChild(el("p", "rm-line muted", line)));
    }
    if (plan.codeprep && plan.codeprep.length) {
      body.appendChild(el("div", "rm-sub-title", "CodePrep 활용법"));
      plan.codeprep.forEach((c) => {
        body.appendChild(el("div", "rm-cp-t", c.title));
        const ul = el("ul", "rm-selfcheck");
        (c.items || []).forEach((it) => ul.appendChild(el("li", null, it)));
        body.appendChild(ul);
      });
    }
    box.appendChild(body);
    head.addEventListener("click", () => {
      body.hidden = !body.hidden;
      chev.textContent = body.hidden ? "▸" : "▾";
    });
    return box;
  }

  function render() {
    const root = document.getElementById("roadmap-view");
    root.innerHTML = "";
    counters = [];

    const phases = (window.ROADMAP || []).slice();
    if (!phases.length) return;
    if (!activePhaseId || !phases.some((p) => p.id === activePhaseId)) activePhaseId = phases[0].id;

    // 전체 진행률
    const overall = el("div", "overall");
    const top = el("div", "overall-top");
    top.appendChild(el("span", null, "전체 진행률"));
    const pct = el("span", null, "0%");
    pct.id = "overall-pct";
    top.appendChild(pct);
    overall.appendChild(top);
    const { wrap, fill } = progressBar();
    overall.appendChild(wrap);
    overall.appendChild(el("div", "rm-tip", "위 페이즈 버튼으로 분야를 고르면 그 페이즈만 보여요(스크롤 없이 전환). 스테이지를 누르면 별도 학습 창이 뜨고, 학습 후 '✅ 학습 완료'·'📋 Claude 퀴즈용 복사'를 쓰세요."));
    root.appendChild(overall);

    const allKeys = [];
    phases.forEach((ph) => allKeys.push(...phaseKeys(ph)));
    counters.push(() => {
      const done = countDone(allKeys);
      const total = allKeys.length;
      pct.textContent = `${total ? Math.round((done / total) * 100) : 0}% (${done}/${total})`;
      fill.style.width = (total ? (done / total) * 100 : 0) + "%";
    });

    const daily = buildDaily();
    if (daily) root.insertBefore(daily, overall);

    const plan = buildPlan();
    if (plan) root.appendChild(plan);

    // 페이즈 탭 + 선택된 페이즈 하나만
    root.appendChild(buildPhaseTabs(phases));
    const active = phases.find((p) => p.id === activePhaseId);
    root.appendChild(buildPhase(active));

    refresh();
  }

  window.IP = window.IP || {};
  window.IP.roadmap = { render };
})();
