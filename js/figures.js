/* 图形模块：电路图（SVG，可显示电流动画）与“分段用电时间线” */
const Fig = (() => {
  const pl = pts => pts.map(p => p.join(',')).join(' ');

  // 根据开关状态推算电路工作情况
  function state(o) {
    const topo = o.topo || 'or';            // or：两开关各自并在 R₂ 两端；and：两开关串联后并在 R₂ 两端；single：单开关
    const s1 = o.s1 !== false, s2 = !!o.s2, s3 = !!o.s3, broken = !!o.broken;
    const bypass = topo === 'or' ? (s2 || s3) : topo === 'and' ? (s2 && s3) : s2;
    const on = s1 && (bypass || !broken);
    return { topo, s1, s2, s3, broken, bypass, on, viaR2: on && !bypass };
  }

  // ---------- 电路图 ----------
  function circuit(o) {
    const st = state(o);
    const flow = !!o.flow, inter = !!o.interactive;
    const Y = 180, A = 210, B = 340, BY = 228;
    const base = [], over = [];
    const W = (pts, act) => {
      base.push(`<polyline class="w" points="${pl(pts)}"/>`);
      if (flow && act) over.push(`<polyline class="w-flow" points="${pl(pts)}"/>`);
    };
    const sw = (x1, x2, y, closed, label, id, act) => {
      const ex = closed ? x2 : x2 - 5, ey = closed ? y : y - 17;
      return `<g class="sw${closed ? ' on' : ''}"${inter ? ` data-sw="${id}" tabindex="0" role="button" aria-label="切换${label}"` : ''}>
        <rect class="hit" x="${x1 - 10}" y="${y - 34}" width="${x2 - x1 + 20}" height="46" rx="8"/>
        <line class="blade" x1="${x1}" y1="${y}" x2="${ex}" y2="${ey}"/>
        ${flow && act ? `<line class="w-flow" x1="${x1}" y1="${y}" x2="${x2}" y2="${y}"/>` : ''}
        <circle class="term" cx="${x1}" cy="${y}" r="3.5"/><circle class="term" cx="${x2}" cy="${y}" r="3.5"/>
        <text class="sl" x="${(x1 + x2) / 2}" y="${y - 22}">${label}</text></g>`;
    };
    const res = (x, w, y, label, hot, broken) => `<g class="res${hot && flow ? ' hot' : ''}${broken ? ' broken' : ''}">
        <rect x="${x}" y="${y - 12}" width="${w}" height="24" rx="5"/>
        <text class="rl" x="${x + w / 2}" y="${y + 5}">${broken ? label + ' 断路' : label}</text></g>`;

    const on = st.on;
    // 干路
    W([[55, Y], [30, Y], [30, BY], [187, BY]], on);
    W([[213, BY], [370, BY], [370, Y], [B, Y]], on);
    W([[95, Y], [120, Y]], on);
    W([[180, Y], [A, Y]], on);
    // R₂ 所在支路
    W([[A, Y], [245, Y]], st.viaR2);
    W([[305, Y], [B, Y]], st.viaR2);

    let top = 78; const sws = []; const dots = [[A, Y], [B, Y]];
    if (st.topo === 'or') {
      top = 38;
      const a2 = on && st.s2, a3 = on && st.s3;
      W([[A, Y], [A, 125]], a2 || a3); W([[B, 125], [B, Y]], a2 || a3);
      W([[A, 125], [255, 125]], a2); W([[295, 125], [B, 125]], a2);
      W([[A, 125], [A, 70], [255, 70]], a3); W([[295, 70], [B, 70], [B, 125]], a3);
      sws.push(sw(255, 295, 125, st.s2, 'S₂', 's2', a2), sw(255, 295, 70, st.s3, 'S₃', 's3', a3));
      dots.push([A, 125], [B, 125]);
    } else if (st.topo === 'and') {
      const a = on && st.bypass;
      W([[A, Y], [A, 115], [232, 115]], a); W([[266, 115], [287, 115]], a); W([[321, 115], [B, 115], [B, Y]], a);
      sws.push(sw(232, 266, 115, st.s2, 'S₂', 's2', a), sw(287, 321, 115, st.s3, 'S₃', 's3', a));
    } else {
      const a = on && st.bypass;
      W([[A, Y], [A, 120], [255, 120]], a); W([[295, 120], [B, 120], [B, Y]], a);
      sws.push(sw(255, 295, 120, st.s2, o.label || 'S', 's2', a));
    }
    sws.push(sw(55, 95, Y, st.s1, 'S₁', 's1', on));

    const h = 268 - top;
    return `<svg class="fig-svg circuit" viewBox="0 ${top} 400 ${h}" role="img" aria-label="电路图">
      ${base.join('')}${over.join('')}
      ${dots.map(([x, y]) => `<circle class="node" cx="${x}" cy="${y}" r="3.6"/>`).join('')}
      ${res(120, 60, Y, 'R₁', on, false)}
      ${res(245, 60, Y, 'R₂', st.viaR2, st.broken)}
      ${sws.join('')}
      <g class="src"><circle cx="200" cy="${BY}" r="13"/><text x="200" y="${BY + 5}" class="src-t">~</text>
      <text x="200" y="${BY + 32}" class="src-l">${o.u || 'U = 220 V'}</text></g>
    </svg>`;
  }

  // ---------- 分段用电时间线 ----------
  // o = { total, rows:[{name, from, to, color}], meter:[{from,to,text}], shade:[{from,to,text}], marks:[...] }
  function timeline(o) {
    const x0 = 78, x1 = 384, sx = t => x0 + (x1 - x0) * t / o.total;
    const top = o.shade && o.shade.length ? 28 : 12, rowH = 30;
    let s = '';
    (o.shade || []).forEach(sh => {
      s += `<rect class="tl-shade" x="${sx(sh.from)}" y="${top - 6}" width="${sx(sh.to) - sx(sh.from)}" height="${o.rows.length * rowH + 6}" rx="8"/>
        <text class="tl-shade-t" x="${(sx(sh.from) + sx(sh.to)) / 2}" y="${top - 11}">${sh.text || '同时工作'}</text>`;
    });
    o.rows.forEach((r, i) => {
      const y = top + i * rowH;
      s += `<text class="tl-name" x="${x0 - 10}" y="${y + 15}">${r.name}</text>`;
      s += `<rect class="tl-bar" x="${sx(r.from)}" y="${y + 3}" width="${Math.max(sx(r.to) - sx(r.from), 2)}" height="18" rx="9" fill="${r.color || '#0F9D8A'}"/>`;
      if (r.label) s += `<text class="tl-in" x="${(sx(r.from) + sx(r.to)) / 2}" y="${y + 16}">${r.label}</text>`;
    });
    const ay = top + o.rows.length * rowH + 6;
    s += `<line class="tl-axis" x1="${x0}" y1="${ay}" x2="${x1}" y2="${ay}"/>`;
    const marks = o.marks || [...new Set([0, ...o.meter.map(m => m.to)])];
    marks.forEach(t => {
      s += `<line class="tl-axis" x1="${sx(t)}" y1="${ay - 4}" x2="${sx(t)}" y2="${ay + 4}"/>
        <text class="tl-tick" x="${sx(t)}" y="${ay + 17}">${t}</text>`;
    });
    s += `<text class="tl-tick unit" x="${x0 - 10}" y="${ay + 17}">min</text>`;
    const my = ay + 26;
    o.meter.forEach(m => {
      const a = sx(m.from) + 3, b = sx(m.to) - 3;
      s += `<path class="tl-br" d="M${a},${my} v6 H${b} v-6"/>
        <text class="tl-meter" x="${(a + b) / 2}" y="${my + 22}">${m.text}</text>`;
    });
    const h = my + 30;
    return `<svg class="fig-svg timeline" viewBox="0 0 400 ${h}" role="img" aria-label="用电时间线">
      <text class="tl-cap" x="${x0 - 10}" y="${my + 22}">电能表</text>${s}</svg>`;
  }

  function render(f) {
    if (!f) return '';
    if (f.kind === 'circuit') return circuit(f);
    if (f.kind === 'timeline') return timeline(f);
    return '';
  }

  return { render, circuit, timeline, state };
})();
