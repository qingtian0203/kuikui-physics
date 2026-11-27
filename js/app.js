/* 主程序：存储、路由、做题引擎、各页面 */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const app = $('#app');
  const KEY = 'kk-physics-v1';
  const K = 'ABCDEFG';
  let uidN = 0; const uid = () => 'u' + (++uidN);

  // ================= 存储（localStorage） =================
  const Store = {
    d: (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })(),
    save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch (e) { } },
    q(id) { return (this.d.q || {})[id]; },
    rec(id, ok) {
      this.d.q = this.d.q || {};
      const r = this.d.q[id] = this.d.q[id] || { tries: 0, right: 0, wrong: 0, streak: 0, last: null };
      r.tries++; if (ok) { r.right++; r.streak++; } else { r.wrong++; r.streak = 0; }
      r.last = ok; r.t = Date.now(); this.save();
    },
    recGen(tid, ok) { this.d.gen = this.d.gen || {}; const g = this.d.gen[tid] = this.d.gen[tid] || { n: 0, ok: 0 }; g.n++; if (ok) g.ok++; this.save(); },
    gen(tid) { return (this.d.gen || {})[tid] || { n: 0, ok: 0 }; },
    reset() { this.d = {}; this.save(); }
  };

  // 题目索引
  const QMAP = {};
  TOPICS.forEach(t => t.levels.forEach((lv, li) => lv.questions.forEach(q => { QMAP[q.id] = { q, t, lv, li }; })));
  const ALL = Object.keys(QMAP);
  const topicIds = t => t.levels.flatMap(lv => lv.questions.map(q => q.id));

  // 题目状态：none 未做 / mastered 已掌握 / fixing 订正中 / redo 待重做
  function status(id) {
    const r = Store.q(id); if (!r) return 'none';
    if (r.last === false) return 'redo';
    if (r.wrong === 0 || r.streak >= 2) return 'mastered';
    return 'fixing';
  }
  const wrongBook = () => ALL.filter(id => { const r = Store.q(id); return r && r.wrong > 0 && status(id) !== 'mastered'; });
  function levelState(t, li) {
    const ids = t.levels[li].questions.map(q => q.id);
    const m = ids.filter(id => status(id) === 'mastered').length;
    const tried = ids.filter(id => status(id) !== 'none').length;
    return { m, n: ids.length, tried, done: m === ids.length, cls: m === ids.length ? 'done' : tried ? 'part' : '' };
  }

  // ================= 小工具 =================
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  function fmt(v) {
    if (!isFinite(v)) return String(v);
    const a = Math.abs(v);
    if (a >= 1e5) { const e = Math.floor(Math.log10(a)); const m = +(v / 10 ** e).toFixed(3); return `${m}×10${String(e).split('').map(d => SUP[d]).join('')}`; }
    return String(+v.toFixed(a < 1 ? 4 : 2));
  }
  function parseNum(s) {
    s = String(s).trim().replace(/[，,\s]/g, '').replace(/。/g, '.').replace(/[－—]/g, '-')
      .replace(/[×xX*]10\^?/g, 'e').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => SUP.indexOf(c)).replace(/[%％]$/, '');
    return s === '' ? NaN : Number(s);
  }
  const numOK = (v, q) => Math.abs(v - q.answer) <= (q.abs != null ? q.abs : Math.abs(q.answer) * (q.tol || 0.01));
  const findTrap = (v, traps) => (traps || []).find(t => Math.abs(v - t.v) <= Math.max(Math.abs(t.v) * 0.015, 0.011));
  const strip = h => h.replace(/<[^>]+>/g, '');
  function diffTag(n) { return `<span class="diff d${n}">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i> ${['', '基础', '进阶', '拔高'][n]}</span>`; }
  function ring(frac, center, label, size) {
    const r = 26, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(1, frac)));
    return `<div class="ring ${size || ''}"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${r}" class="rg-bg"/><circle cx="32" cy="32" r="${r}" class="rg-fg" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}"/></svg><div class="rg-c"><span>${center}</span></div>${label ? `<div class="rg-l">${label}</div>` : ''}</div>`;
  }
  // 折叠按钮：展开/收起文字会切换
  function toggleBtn(target, openText, closeText, expanded) {
    return `<button type="button" class="toggle" data-toggle="${target}" data-open="${openText}" data-close="${closeText}" aria-expanded="${!!expanded}"><span class="tg-t">${expanded ? closeText : openText}</span><span class="tg-c">▾</span></button>`;
  }
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2200); }
  const go = h => { location.hash = '#/' + h; };

  // ================= 全局事件 =================
  document.addEventListener('click', e => {
    const tg = e.target.closest('[data-toggle]');
    if (tg) {
      const box = document.getElementById(tg.dataset.toggle); if (!box) return;
      const open = box.hidden; box.hidden = !open;
      tg.setAttribute('aria-expanded', open);
      tg.querySelector('.tg-t').textContent = open ? tg.dataset.close : tg.dataset.open;
      return;
    }
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    if (act === 'start') { e.preventDefault(); startLevel(a.dataset.t, +a.dataset.l); }
    else if (act === 'redo') { e.preventDefault(); startList(a.dataset.ids.split(','), a.dataset.title || '错题订正'); }
    else if (act === 'quit') { quit(); }
    else if (act === 'reset') { if (confirm('确定清空所有做题记录吗？此操作不能撤销。')) { Store.reset(); route(); toast('已清空'); } }
  });

  // ================= 路由 =================
  window.addEventListener('hashchange', route);
  function route() {
    const [p, a] = location.hash.replace(/^#\/?/, '').split('/');
    window.scrollTo(0, 0);
    document.body.classList.toggle('in-play', p === 'play' || p === 'gen');
    if (p === 'topic') return viewTopic(a);
    if (p === 'play') return Session ? viewPlay() : go('');
    if (p === 'gen') return startGen(a);
    if (p === 'review') return viewReview();
    if (p === 'lab') return viewLab();
    viewHome();
  }

  function topbar(back) {
    const n = wrongBook().length;
    return `<header class="topbar"><div class="tb-in">
      ${back ? `<a class="tb-back" href="${back}" aria-label="返回">‹</a>` : ''}
      <a class="brand" href="#/"><span class="logo">葵</span><span class="brand-t">葵葵的物理通关</span></a>
      <nav class="tb-nav">
        <a href="#/review">错题本${n ? `<b class="badge">${n}</b>` : ''}</a>
        <a href="#/lab">电路实验室</a>
      </nav></div></header>`;
  }

  // ================= 首页 =================
  function recommend() {
    const wb = wrongBook();
    if (wb.some(id => status(id) === 'redo')) return { k: '先订正', t: `错题本里有 ${wb.length} 道题待订正`, attr: `data-act="redo" data-ids="${wb.join(',')}"` };
    for (const t of TOPICS) for (let i = 0; i < t.levels.length; i++) {
      const st = levelState(t, i);
      if (!st.done) return { k: st.tried ? '继续闯关' : '下一步', t: `${t.short} · 第 ${i + 1} 关「${t.levels[i].name}」`, attr: `data-act="start" data-t="${t.id}" data-l="${i}"` };
    }
    return { k: '全部通关！', t: '来几道无限变式保持手感', attr: `href="#/gen/${TOPICS[Math.floor(Math.random() * 2)].id}"` };
  }

  function topicCard(t) {
    const ids = topicIds(t); const m = ids.filter(id => status(id) === 'mastered').length;
    return `<a class="topic-card t-${t.id}" href="#/topic/${t.id}">
      <div class="tc-head"><span class="tc-ico">${t.icon}</span>${ring(m / ids.length, Math.round(m / ids.length * 100) + '<small>%</small>', '', 'sm')}</div>
      <div class="tc-from">来自错题：${t.origin.title}</div>
      <h3>${t.title}</h3><p>${t.subtitle}</p>
      <div class="lv-dots">${t.levels.map((lv, i) => `<span class="lvd ${levelState(t, i).cls}" title="${lv.name}">${i + 1}</span>`).join('<i></i>')}</div>
      <div class="tc-foot"><span>${ids.length} 题 · 4 关</span><span class="tc-go">进入专题 →</span></div>
    </a>`;
  }

  function viewHome() {
    const total = ALL.length, mastered = ALL.filter(id => status(id) === 'mastered').length;
    const done = ALL.filter(id => status(id) !== 'none').length;
    const rec = recommend();
    const wbn = wrongBook().length;
    app.innerHTML = topbar() + `<main class="page home">
      <section class="hero">
        <div class="hero-txt">
          <div class="eyebrow">九年级物理 · 电与热</div>
          <h1>同类题，不再错。</h1>
          <p>从葵葵的 2 道错题出发，拆成 <b>${total} 道阶梯练习</b>：先补基础 → 再拆原题 → 拔高 → 原题重做毕业考。做错的题自动进错题本，<b>连续答对 2 次</b>才算真掌握。</p>
        </div>
        <div class="hero-stat">${ring(mastered / total, `${mastered}<small>/${total}</small>`, '已掌握', 'lg')}
          <div class="hs-mini"><span>已做 <b>${done}</b></span><span>待订正 <b>${wbn}</b></span></div></div>
      </section>
      <a class="next-card" ${rec.attr} role="button" tabindex="0">
        <div><div class="nc-k">${rec.k}</div><div class="nc-t">${rec.t}</div></div><span class="nc-go">开始 →</span>
      </a>
      <h2 class="sec">两个专题</h2>
      <div class="grid2">${TOPICS.map(topicCard).join('')}</div>
      <h2 class="sec">工具</h2>
      <div class="grid3">
        <a class="tool" href="#/review"><span class="tool-i">📕</span><b>错题本</b><span>${wbn ? `${wbn} 道待订正` : '暂无错题'}</span></a>
        <a class="tool" href="#/lab"><span class="tool-i">🔌</span><b>电路实验室</b><span>亲手拨开关，看电流怎么走</span></a>
        <a class="tool" href="#/gen/energy"><span class="tool-i">🎲</span><b>无限变式</b><span>随机出题，刷到手熟</span></a>
      </div>
      <section class="rules card">
        <h3>怎么用最有效</h3>
        <ol>
          <li><b>先看专题页的“原题陷阱”和“方法卡”</b>，弄清当时错在哪。</li>
          <li><b>按关卡顺序做</b>，每关正确率 ≥ 80% 再进下一关。</li>
          <li>计算题是<b>分步走</b>的：每一步答错有一次重试机会，并会告诉你错在哪。</li>
          <li><b>隔一两天</b>回来把错题本清空，最后用“无限变式”检验。</li>
        </ol>
        <button class="link danger" data-act="reset">清空做题记录</button>
      </section>
    </main>`;
  }

  // ================= 专题页 =================
  function viewTopic(id) {
    const t = TOPICS.find(x => x.id === id); if (!t) return go('');
    const ids = topicIds(t); const m = ids.filter(i => status(i) === 'mastered').length;
    const o = t.origin; const trapId = uid();
    const g = Store.gen(t.id);
    const skillRows = t.skills.map(s => {
      const qs = ids.filter(i => (QMAP[i].q.skills || []).includes(s));
      const tried = qs.filter(i => status(i) !== 'none');
      const good = tried.filter(i => Store.q(i).last).length;
      const pct = tried.length ? Math.round(good / tried.length * 100) : 0;
      return `<div class="sk"><span class="sk-n">${s}</span><div class="bar ${pct >= 80 ? 'good' : pct >= 50 ? 'mid' : 'low'}"><i style="width:${tried.length ? pct : 0}%"></i></div><span class="sk-v">${tried.length ? pct + '%' : '未练'}</span></div>`;
    }).join('');
    app.innerHTML = topbar('#/') + `<main class="page topic t-${t.id}">
      <section class="t-hero">
        <div><div class="eyebrow">${t.icon} 专题</div><h1>${t.title}</h1><p>${t.subtitle}</p></div>
        ${ring(m / ids.length, `${m}<small>/${ids.length}</small>`, '已掌握')}
      </section>

      <section class="card origin">
        <div class="card-h"><span class="tag">原错题</span><h2>${o.title}</h2></div>
        <div class="q-stem">${o.stem}</div>
        ${o.figure ? `<figure class="fig">${Fig.render(o.figure)}</figure>` : ''}
        <ol class="opt-static">${o.options.map((x, i) => `<li><b>${K[i]}</b>${x.t}</li>`).join('')}</ol>
        ${toggleBtn(trapId, '看看每个选项的陷阱', '收起陷阱分析', false)}
        <div id="${trapId}" hidden class="trap-box">
          <ul class="trap-list">${o.options.map((x, i) => `<li class="${x.ok ? 'ok' : 'bad'}"><span class="tl-k">${K[i]}</span><div><b>${x.ok ? '✓ 正确' : '✗ 错误'}</b>　${x.why}</div></li>`).join('')}</ul>
          ${t.originFig ? `<figure class="fig">${Fig.render(t.originFig)}<figcaption>原题电路（文火状态：两开关都断开，电流经过 R₁、R₂）</figcaption></figure>` : ''}
        </div>
      </section>

      <div class="grid-m">
        <section class="card method">
          <h2>📐 解题方法</h2>
          <ol class="steps-m">${t.method.map(([h, b]) => `<li><b>${h}</b><span>${b}</span></li>`).join('')}</ol>
          <div class="motto">口诀：${t.motto}</div>
        </section>
        <section class="card traps">
          <h2>⚠️ 易错清单</h2>
          <ul>${t.traps.map(x => `<li>${x}</li>`).join('')}</ul>
        </section>
      </div>

      <h2 class="sec">闯关路线</h2>
      <div class="levels">${t.levels.map((lv, i) => {
        const st = levelState(t, i);
        return `<div class="lv-card ${st.cls}">
          <div class="lv-num">${st.done ? '✓' : i + 1}</div>
          <div class="lv-main">
            <div class="lv-t">${lv.name} ${diffTag(lv.stars)}</div>
            <div class="lv-d">${lv.desc}</div>
            <div class="lv-prog"><div class="bar"><i style="width:${st.m / st.n * 100}%"></i></div><span>${st.m}/${st.n} 掌握</span></div>
          </div>
          <button class="btn ${!st.done ? 'primary' : ''}" data-act="start" data-t="${t.id}" data-l="${i}">${st.done ? '再练' : st.tried ? '继续' : '开始'}</button>
        </div>`;
      }).join('')}</div>

      <div class="grid-m">
        <section class="card skills"><h2>📊 知识点掌握</h2>${skillRows}<p class="note">按每题最近一次作答统计</p></section>
        <a class="card gen-card" href="#/gen/${t.id}">
          <span class="tool-i">🎲</span>
          <div><h2>无限变式练习</h2><p>同样的题型，随机换数据，想刷多少刷多少。${g.n ? `已练 ${g.n} 题，答对 ${g.ok} 题。` : ''}</p></div>
          <span class="nc-go">开始 →</span>
        </a>
      </div>
    </main>`;
  }

  // ================= 做题会话 =================
  let Session = null, primaryFn = null;
  function startLevel(tid, li) {
    const t = TOPICS.find(x => x.id === tid), lv = t.levels[li];
    Session = { mode: 'level', tid, li, title: `${t.short} · ${lv.name}`, list: lv.questions.slice(), idx: 0, results: [] };
    enterPlay();
  }
  function startList(ids, title) {
    const list = ids.filter(id => QMAP[id]).map(id => QMAP[id].q); if (!list.length) return;
    Session = { mode: 'review', title, list, idx: 0, results: [], back: location.hash || '#/' };
    enterPlay();
  }
  function startGen(tid) {
    const t = TOPICS.find(x => x.id === tid); if (!t) return go('');
    Session = { mode: 'gen', tid, title: `${t.short} · 无限变式`, list: [Gen[tid]()], idx: 0, results: [] };
    document.body.classList.add('in-play');
    viewPlay();
  }
  function enterPlay() { if (location.hash === '#/play') viewPlay(); else go('play'); }
  function quit() {
    const s = Session; Session = null;
    if (!s) return go('');
    if (s.mode === 'review') return go(s.back && s.back.includes('review') ? 'review' : '');
    go('topic/' + s.tid);
  }

  function viewPlay() {
    const s = Session;
    app.innerHTML = `<div class="play" id="play">
      <header class="play-head"><div class="ph-in">
        <button class="icon-btn" data-act="quit" aria-label="退出练习">✕</button>
        <div class="ph-mid"><div class="ph-title">${s.title}</div><div class="bar"><i id="phbar"></i></div></div>
        <div class="ph-count" id="phcount"></div>
      </div></header>
      <main class="play-main" id="qwrap"></main>
      <footer class="play-foot" id="pfoot"><div class="pf-in"><button class="btn primary big" id="primary" disabled>提交答案</button></div></footer>
    </div>`;
    $('#primary').onclick = () => primaryFn && primaryFn();
    renderQ();
  }
  function setPrimary(label, enabled, fn) { const b = $('#primary'); if (!b) return; b.textContent = label; b.disabled = !enabled; primaryFn = enabled ? fn : null; }

  function renderQ() {
    const s = Session, q = s.list[s.idx], gen = s.mode === 'gen';
    const tid = gen ? s.tid : QMAP[q.id].t.id;
    $('#play').className = 'play t-' + tid;
    const n = s.list.length;
    $('#phcount').textContent = gen ? `第 ${s.idx + 1} 题 · 对 ${s.results.filter(Boolean).length}` : `${s.idx + 1} / ${n}`;
    $('#phbar').style.width = gen ? '100%' : `${s.idx / n * 100}%`;
    $('#pfoot').hidden = false;
    window.scrollTo(0, 0);
    setPrimary('提交答案', false, null);
    mountQuestion($('#qwrap'), q, {
      setPrimary,
      finish(ok) {
        if (gen) Store.recGen(s.tid, ok); else Store.rec(q.id, ok);
        s.results.push(ok);
        if (!gen) $('#phbar').style.width = `${(s.idx + 1) / n * 100}%`;
        else $('#phcount').textContent = `第 ${s.idx + 1} 题 · 对 ${s.results.filter(Boolean).length}`;
        const last = !gen && s.idx === n - 1;
        setPrimary(last ? '查看成绩' : '下一题 →', true, () => {
          if (last) return renderSummary();
          s.idx++; if (gen) s.list.push(Gen[s.tid]()); renderQ();
        });
      }
    });
  }

  function renderSummary() {
    const s = Session, ok = s.results.filter(Boolean).length, n = s.results.length, rate = ok / n;
    const wrongIds = s.list.filter((q, i) => !s.results[i]).map(q => q.id);
    const msg = rate === 1 ? '全对！这一关稳了 🎉' : rate >= 0.8 ? '很不错！错的题已放进错题本' : '先别急着进下一关，把错题订正一下';
    let nextBtn = '';
    if (s.mode === 'level') {
      const t = TOPICS.find(x => x.id === s.tid);
      if (s.li + 1 < t.levels.length) nextBtn = `<button class="btn ${wrongIds.length ? '' : 'primary'}" data-act="start" data-t="${t.id}" data-l="${s.li + 1}">下一关：${t.levels[s.li + 1].name}</button>`;
    }
    $('#pfoot').hidden = true;
    $('#phbar').style.width = '100%';
    $('#qwrap').innerHTML = `<section class="summary card">
      ${ring(rate, `${ok}<small>/${n}</small>`, '本次答对', 'lg')}
      <h2>${msg}</h2>
      <ol class="res-list">${s.list.map((q, i) => `<li class="${s.results[i] ? 'ok' : 'bad'}"><span class="rl-i">${s.results[i] ? '✓' : '✗'}</span>${q.title}</li>`).join('')}</ol>
      <div class="sum-actions">
        ${wrongIds.length ? `<button class="btn primary" data-act="redo" data-ids="${wrongIds.join(',')}" data-title="马上重做错题">马上重做 ${wrongIds.length} 道错题</button>` : ''}
        ${nextBtn}
        <button class="btn ghost" data-act="quit">${s.mode === 'review' ? '返回' : '返回专题'}</button>
      </div>
    </section>`;
    window.scrollTo(0, 0);
  }

  // ================= 题目渲染 =================
  function mountQuestion(host, q, ctl) {
    const info = QMAP[q.id];
    const src = Session.mode === 'review' && info ? `<span class="chip ghost">${info.t.short} · ${info.lv.name}</span>` : '';
    const hid = uid();
    host.innerHTML = `<article class="q-card">
      <div class="q-meta">${diffTag(q.stars || 1)}${q.boss ? '<span class="chip boss">毕业考</span>' : ''}${q.type === 'multi' ? '<span class="chip warn">多选</span>' : ''}${q.type === 'steps' ? '<span class="chip">分步计算</span>' : ''}${src}</div>
      <h2 class="q-title">${q.title || ''}</h2>
      <div class="q-stem">${q.stem}</div>
      ${q.figure ? `<figure class="fig">${Fig.render(q.figure)}</figure>` : ''}
      <div class="q-body" id="qbody"></div>
      ${q.hint ? `<div class="hint-wrap">${toggleBtn(hid, '💡 需要提示', '收起提示', false)}<div class="hint" id="${hid}" hidden>${q.hint}</div></div>` : ''}
      <div id="qfb"></div>
      <div class="q-skills">${(q.skills || []).map(s => `<span>#${s}</span>`).join('')}</div>
    </article>`;
    const body = $('#qbody', host), fb = $('#qfb', host);
    ({ single: mSingle, multi: mMulti, num: mNum, steps: mSteps })[q.type](q, body, fb, ctl);
  }

  const optHTML = (o, i) => `<button type="button" class="opt" data-i="${i}" aria-pressed="false"><span class="opt-k">${K[i]}</span><span class="opt-t">${o.t}</span><span class="opt-tag"></span></button>`;
  const numHTML = unit => `<div class="num-row"><input type="text" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="输入数字" aria-label="答案"><span class="unit">${unit || ''}</span></div>`;
  const PRAISE = ['答对了！', '漂亮！', '完全正确！', '稳！'];
  function feedback(ok, diag, explain, fig) {
    const id = uid();
    return `<div class="fb ${ok ? 'ok' : 'bad'}" role="status">
      <div class="fb-h"><span class="fb-ico">${ok ? '✓' : '!'}</span><b>${ok ? PRAISE[Math.floor(Math.random() * PRAISE.length)] : '这题先记进错题本'}</b></div>
      ${diag.length ? `<ul class="fb-diag">${diag.map(d => `<li>${d}</li>`).join('')}</ul>` : ''}
      ${explain ? toggleBtn(id, '展开完整解析', '收起完整解析', !ok) + `<div class="explain" id="${id}" ${ok ? 'hidden' : ''}>${explain}${fig ? `<figure class="fig">${Fig.render(fig)}</figure>` : ''}</div>` : ''}
    </div>`;
  }
  const reveal = el => setTimeout(() => {
    // 底部有固定按钮栏，需要把元素滚到按钮栏上方
    const foot = $('#pfoot'), fh = foot && !foot.hidden ? foot.offsetHeight : 0;
    const r = el.getBoundingClientRect(), vh = window.innerHeight;
    const need = r.bottom - (vh - fh - 12);
    if (need > 0) window.scrollBy({ top: Math.min(need, r.top - 80), behavior: 'smooth' });
  }, 60);

  function mSingle(q, body, fb, ctl) {
    let sel = -1;
    body.innerHTML = `<div class="opts">${q.options.map(optHTML).join('')}</div>`;
    const btns = $$('.opt', body);
    btns.forEach(b => b.onclick = () => {
      sel = +b.dataset.i;
      btns.forEach(x => { x.classList.toggle('sel', x === b); x.setAttribute('aria-pressed', x === b); });
      ctl.setPrimary('提交答案', true, submit);
    });
    function submit() {
      const ok = !!q.options[sel].ok;
      btns.forEach((x, i) => { x.disabled = true; if (q.options[i].ok) { x.classList.add('right'); } else if (i === sel) { x.classList.add('wrong'); x.querySelector('.opt-tag').textContent = '你的选择'; } });
      fb.innerHTML = feedback(ok, ok ? [] : [`你选了 <b>${K[sel]}</b>：${q.options[sel].why || ''}`], q.explain, q.explainFig);
      ctl.finish(ok); reveal(fb);
    }
  }

  function mMulti(q, body, fb, ctl) {
    const sel = new Set();
    body.innerHTML = `<p class="ask-note">选出<b>所有</b>正确的选项（漏选、多选都算错）</p><div class="opts multi">${q.options.map(optHTML).join('')}</div>`;
    const btns = $$('.opt', body);
    btns.forEach(b => b.onclick = () => {
      const i = +b.dataset.i; sel.has(i) ? sel.delete(i) : sel.add(i);
      b.classList.toggle('sel', sel.has(i)); b.setAttribute('aria-pressed', sel.has(i));
      ctl.setPrimary(sel.size ? `提交答案（已选 ${[...sel].sort().map(x => K[x]).join('、')}）` : '提交答案', sel.size > 0, submit);
    });
    function submit() {
      const diag = []; let ok = true;
      q.options.forEach((o, i) => {
        const b = btns[i]; b.disabled = true; const tag = b.querySelector('.opt-tag');
        if (o.ok && sel.has(i)) b.classList.add('right');
        else if (o.ok) { ok = false; b.classList.add('missed'); tag.textContent = '漏选'; diag.push(`漏选 <b>${K[i]}</b>：${o.why || ''}`); }
        else if (sel.has(i)) { ok = false; b.classList.add('wrong'); tag.textContent = '错选'; diag.push(`错选 <b>${K[i]}</b>：${o.why || ''}`); }
      });
      fb.innerHTML = feedback(ok, diag, q.explain, q.explainFig);
      ctl.finish(ok); reveal(fb);
    }
  }

  function mNum(q, body, fb, ctl) {
    body.innerHTML = numHTML(q.unit) + '<p class="ask-note">可以写小数或科学计数法，如 5.04e5 或 5.04×10^5</p>';
    const inp = $('input', body); let done = false;
    inp.oninput = () => ctl.setPrimary('提交答案', inp.value.trim() !== '', submit);
    inp.onkeydown = e => { if (e.key === 'Enter' && inp.value.trim()) submit(); };
    function submit() {
      if (done) return;
      const v = parseNum(inp.value);
      if (isNaN(v)) return toast('请输入一个数字，比如 400 或 5.04e5');
      done = true; inp.disabled = true;
      const ok = numOK(v, q);
      $('.num-row', body).classList.add(ok ? 'right' : 'wrong');
      const trap = ok ? null : findTrap(v, q.traps);
      const diag = ok ? [] : [trap ? `你的答案 ${fmt(v)}：${trap.msg}` : `你的答案是 ${fmt(v)}。`, `正确答案：<b>${fmt(q.answer)} ${q.unit || ''}</b>`];
      fb.innerHTML = feedback(ok, diag, q.explain, q.explainFig);
      ctl.finish(ok); reveal(fb);
    }
  }

  // 分步题：每一步可重试一次；所有步骤都“一次做对”才算整题正确
  function mSteps(q, body, fb, ctl) {
    const first = [];
    body.innerHTML = `<ol class="steps">${q.steps.map((st, i) => `<li class="step todo" data-k="${i}">
      <div class="st-q"><span class="st-n">${i + 1}</span><div class="st-qt">${st.q}</div></div>
      <div class="st-body"></div><div class="st-fb"></div></li>`).join('')}</ol>`;
    ctl.setPrimary('请逐步完成上面的小题', false, null);
    mount(0);

    function mount(i) {
      const li = $(`.step[data-k="${i}"]`, body), st = q.steps[i];
      const sb = $('.st-body', li), sf = $('.st-fb', li);
      li.className = 'step cur';
      let tries = 0;
      const ansText = st.type === 'single' ? st.options.find(o => o.ok).t : `${fmt(st.answer)} ${st.unit || ''}`;
      const end = ok => {
        first[i] = ok && tries === 1;
        li.className = 'step done ' + (first[i] ? 'ok' : 'fixed');
        sf.innerHTML = `<div class="st-msg ${first[i] ? 'ok' : 'bad'}">${first[i] ? '✓ 正确' : (ok ? '✓ 第二次做对了（本步不算一次通过，整题会进错题本巩固）' : `✗ 正确答案：<b>${ansText}</b>`)}${st.explain ? `<div class="st-exp">${st.explain}</div>` : ''}</div>`;
        $$('input,button', sb).forEach(x => x.disabled = true);
        if (i + 1 < q.steps.length) { mount(i + 1); reveal($(`.step[data-k="${i + 1}"]`, body)); }
        else {
          const all = first.every(Boolean);
          fb.innerHTML = feedback(all, all ? [] : ['有的步骤没能一次做对，这道题先记进错题本。对照每一步下面的说明再看一遍，下次就稳了。'], q.explain, q.explainFig);
          ctl.finish(all); reveal(fb);
        }
      };
      const wrongOnce = msg => { sf.innerHTML = `<div class="st-msg bad">✗ ${msg}<div class="sub">再试一次（还有 1 次机会）</div></div>`; li.classList.remove('shake'); void li.offsetWidth; li.classList.add('shake'); };

      if (st.type === 'single') {
        sb.innerHTML = `<div class="opts sm">${st.options.map(optHTML).join('')}</div>`;
        $$('.opt', sb).forEach(b => b.onclick = () => {
          const o = st.options[+b.dataset.i]; tries++;
          if (o.ok) { b.classList.add('right'); end(true); }
          else { b.classList.add('wrong'); b.disabled = true; if (tries >= 2) { $$('.opt', sb).forEach((x, j) => st.options[j].ok && x.classList.add('right')); end(false); } else wrongOnce(o.why || '再想想'); }
        });
      } else {
        sb.innerHTML = `<div class="st-row">${numHTML(st.unit)}<button type="button" class="btn primary st-ok" disabled>确定</button></div>`;
        const inp = $('input', sb), okb = $('.st-ok', sb);
        inp.oninput = () => { okb.disabled = inp.value.trim() === ''; };
        const check = () => {
          const v = parseNum(inp.value);
          if (isNaN(v)) return toast('请输入一个数字');
          tries++;
          if (numOK(v, st)) { $('.num-row', sb).className = 'num-row right'; return end(true); }
          const trap = findTrap(v, st.traps);
          if (tries >= 2) { $('.num-row', sb).className = 'num-row wrong'; return end(false); }
          wrongOnce(trap ? trap.msg : `${fmt(v)} 不对。${st.unit === 'W' ? '检查一下时间单位和功率单位。' : '检查一下单位和计算。'}`);
          inp.select();
        };
        okb.onclick = check;
        inp.onkeydown = e => { if (e.key === 'Enter' && inp.value.trim()) check(); };
        setTimeout(() => { if (i > 0) inp.focus({ preventScroll: true }); }, 80);
      }
    }
  }

  // ================= 错题本 =================
  function viewReview() {
    const ids = wrongBook();
    const redo = ids.filter(id => status(id) === 'redo'), fixing = ids.filter(id => status(id) === 'fixing');
    const fixed = ALL.filter(id => { const r = Store.q(id); return r && r.wrong > 0 && status(id) === 'mastered'; });
    const item = id => {
      const { q, t, lv } = QMAP[id], r = Store.q(id);
      return `<li class="wb-item t-${t.id}"><span class="wb-dot"></span><div class="wb-main"><div class="wb-t">${q.title}</div><div class="wb-s">${t.short} · ${lv.name} · 错 ${r.wrong} 次${r.streak ? ` · 连对 ${r.streak} 次` : ''}</div></div><button class="btn sm" data-act="redo" data-ids="${id}" data-title="单题重做">重做</button></li>`;
    };
    const group = (title, list, cls, note) => list.length ? `<section class="wb-group ${cls}"><h2>${title} <span>${list.length}</span></h2>${note ? `<p class="note">${note}</p>` : ''}<ul>${list.map(item).join('')}</ul></section>` : '';
    app.innerHTML = topbar('#/') + `<main class="page review">
      <h1 class="pg-h">📕 错题本</h1>
      <p class="pg-sub">做错的题会进这里。之后<b>连续答对 2 次</b>，才会移到“已掌握”。</p>
      ${ids.length ? `<button class="btn primary big block" data-act="redo" data-ids="${ids.join(',')}" data-title="错题订正">开始订正（${ids.length} 题）</button>` : `<div class="empty card">🎉 目前没有待订正的错题<br><a href="#/">回首页继续闯关</a></div>`}
      ${group('待重做', redo, 'redo', '最近一次做错了')}
      ${group('订正中', fixing, 'fixing', '再答对 1 次就掌握')}
      ${group('已攻克的错题', fixed, 'fixed', '曾经错过，已连续答对 2 次')}
    </main>`;
  }

  // ================= 电路实验室 =================
  const Lab = { topo: 'or', s1: true, s2: false, s3: false, broken: false, R1: 60.5, R2: 110.6 };
  function labCalc(st) {
    const s = Fig.state(st);
    if (!s.on) return { mode: '不加热', I: 0, U1: 0, P1: 0, P: 0, s };
    const R = s.bypass ? Lab.R1 : Lab.R1 + Lab.R2, I = 220 / R;
    return { mode: s.bypass ? '武火' : '文火', I, U1: I * Lab.R1, P1: I * I * Lab.R1, P: 220 * I, s };
  }
  function viewLab() {
    app.innerHTML = topbar('#/') + `<main class="page lab t-circuit">
      <h1 class="pg-h">🔌 电路实验室</h1>
      <p class="pg-sub">直接点电路图里的开关（或下面的按钮），看电流（黄色流动线）怎么走、哪个电阻在发热、R₁ 功率怎么变。</p>
      <div class="lab-grid">
        <section class="card">
          <div class="seg" id="topo" role="tablist">
            <button data-v="or">各自并联（或）</button><button data-v="and">串联后并联（与）</button><button data-v="single">单开关</button>
          </div>
          <figure class="fig lab-fig" id="labfig"></figure>
          <div class="sw-row" id="swrow"></div>
          <label class="chk"><input type="checkbox" id="brk"> 让 R₂ 断路（故障）</label>
          <div class="slider"><div><span>R₁ = 60.5 Ω（原题数据，固定）</span><span>R₂ = <b id="r2v"></b> Ω</span></div><input type="range" min="10" max="300" step="0.1" id="r2" aria-label="R₂ 阻值"></div>
        </section>
        <section class="card">
          <div id="readout"></div>
          <h3 class="lab-h">真值表（当前状态高亮）</h3>
          <div id="truth"></div>
        </section>
      </div>
      <section class="card tasks">
        <h3>动手任务</h3>
        <ol>
          <li>在“各自并联”下，找出所有<b>文火</b>的开关组合。（只有 1 种）</li>
          <li>把 R₂ 调到 <b>60.5 Ω</b>（等于 R₁），文火时 R₁ 功率是武火的几分之一？</li>
          <li>R₂ 默认是 110.6 Ω：文火时 R₁ 功率约 <b>100 W</b>，这就是原题表格的数据。看看此时 R₁ 两端电压是不是 220 V？（484 Ω 陷阱的根源）</li>
          <li>勾选“R₂ 断路”，哪些组合还能加热？是什么档？</li>
          <li>切到“串联后并联”，和任务 1 比较，文火组合多了哪些？</li>
        </ol>
      </section>
    </main>`;
    $('#topo').onclick = e => { const b = e.target.closest('button'); if (b) { Lab.topo = b.dataset.v; labRender(); } };
    $('#labfig').onclick = e => { const g = e.target.closest('[data-sw]'); if (g) { Lab[g.dataset.sw] = !Lab[g.dataset.sw]; labRender(); } };
    $('#labfig').onkeydown = e => { const g = e.target.closest('[data-sw]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); Lab[g.dataset.sw] = !Lab[g.dataset.sw]; labRender(); $(`[data-sw="${g.dataset.sw}"]`).focus(); } };
    $('#swrow').onclick = e => { const b = e.target.closest('button'); if (b) { Lab[b.dataset.sw] = !Lab[b.dataset.sw]; labRender(); } };
    $('#brk').onchange = e => { Lab.broken = e.target.checked; labRender(); };
    const r2 = $('#r2'); r2.value = Lab.R2; r2.oninput = () => { Lab.R2 = +r2.value; labRender(); };
    labRender();
  }
  function labRender() {
    const st = { ...Lab, flow: true, interactive: true };
    $$('#topo button').forEach(b => b.classList.toggle('on', b.dataset.v === Lab.topo));
    $('#labfig').innerHTML = Fig.circuit(st);
    const sws = [['s1', 'S₁ 主开关'], ['s2', Lab.topo === 'single' ? 'S' : 'S₂ 温控'], ...(Lab.topo === 'single' ? [] : [['s3', 'S₃ 水量']])];
    $('#swrow').innerHTML = sws.map(([k, n]) => `<button class="sw-btn ${Lab[k] ? 'on' : ''}" data-sw="${k}" aria-pressed="${Lab[k]}">${n}<b>${Lab[k] ? '闭合' : '断开'}</b></button>`).join('');
    $('#brk').checked = Lab.broken; $('#r2v').textContent = Lab.R2.toFixed(1);
    const c = labCalc(st);
    const P1max = 220 * 220 / Lab.R1;
    $('#readout').innerHTML = `<div class="mode m-${c.mode}">${c.mode}</div>
      <div class="metrics">
        <div><span>电流 I</span><b>${c.I.toFixed(2)} A</b></div>
        <div><span>R₁ 两端电压</span><b>${c.U1.toFixed(1)} V</b></div>
        <div><span>R₁ 功率</span><b>${c.P1.toFixed(1)} W</b></div>
        <div><span>整机功率</span><b>${c.P.toFixed(1)} W</b></div>
      </div>
      <p class="note">${c.mode === '文火' ? `R₁ 功率是武火（${P1max.toFixed(0)} W）的 ${(c.P1 / P1max).toFixed(3)} 倍，R₁ 两端只有 ${c.U1.toFixed(1)} V，不是 220 V。` : c.mode === '武火' ? 'R₂ 被短路，只有 R₁ 接在 220 V 上。' : '电路断开，没有电流。'}</p>`;
    const combos = Lab.topo === 'single' ? [[1, 0], [0, 0]] : [[1, 1], [1, 0], [0, 1], [0, 0]];
    const rows = combos.map(([a, b]) => {
      const cc = labCalc({ ...Lab, s1: true, s2: !!a, s3: !!b });
      const cur = Lab.s1 && !!a === Lab.s2 && (Lab.topo === 'single' || !!b === Lab.s3);
      return `<tr class="${cur ? 'cur' : ''}"><td>${a ? '闭合' : '断开'}</td>${Lab.topo === 'single' ? '' : `<td>${b ? '闭合' : '断开'}</td>`}<td class="m-${cc.mode}">${cc.mode}</td><td>${cc.P1.toFixed(0)} W</td></tr>`;
    }).join('');
    $('#truth').innerHTML = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>${Lab.topo === 'single' ? 'S' : 'S₂'}</th>${Lab.topo === 'single' ? '' : '<th>S₃</th>'}<th>档位</th><th>R₁ 功率</th></tr></thead><tbody>${rows}</tbody></table></div><p class="note">真值表默认 S₁ 闭合${Lab.broken ? '，且 R₂ 断路' : ''}。</p>`;
  }

  route();
})();
