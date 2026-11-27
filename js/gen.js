/* 无限变式生成器：同结构、随机数据，保证数字“算得整”且合理 */
const Gen = (() => {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const r2 = v => Math.round(v * 100) / 100;
  let seq = 0;

  // 专题一：分段用电与热效率
  function energy() {
    for (let k = 0; k < 2000; k++) {
      const Pk = pick([1000, 1100, 1200, 1500, 1800, 2000]);
      const Pc = pick([600, 750, 800, 900, 1000, 1200]);
      const mode = pick(['kettleOff', 'cookerFirst']);
      const t1 = pick([5, 6, 10, 12]);                     // 两台同时工作的时长
      const t2 = pick([5, 6, 10, 12, 15, 20, 24, 30]);     // 电饭煲独占时长
      const Wov = (Pk + Pc) * t1 / 60, Wal = Pc * t2 / 60; // 单位 W·h
      if (!Number.isInteger(Wov) || !Number.isInteger(Wal) || Wov % 10 || Wal % 10) continue;
      const m = pick([1, 1.2, 1.5, 1.6, 1.8, 2]), T0 = pick([10, 15, 20, 25, 30]);
      const Q = 4200 * m * (100 - T0), Wk = Pk * t1 * 60, eta = Q / Wk;
      if (eta < 0.72 || eta > 0.97) continue;
      let pulse = Math.random() < 0.35 ? pick([1200, 1600, 2000, 3000, 3200]) : 0;
      if (pulse && ((Wov * pulse) % 1000 || (Wal * pulse) % 1000)) pulse = 0;

      const kwh = w => (w / 1000).toFixed(2);
      const amt = w => pulse ? `指示灯闪烁 ${w * pulse / 1000} 次` : `电能表增加 ${kwh(w)} kW·h`;
      const water = `装 ${m} L、${T0} ℃ 的水`;
      const stem = (pulse ? `电能表标有“${pulse} imp/(kW·h)”。` : '') + (mode === 'kettleOff'
        ? `电热水壶（${water}）与电饭煲同时开始加热。${t1} min 后水烧开（100 ℃），水壶断电，这段时间${amt(Wov)}；电饭煲又单独加热 ${t2} min，${amt(Wal)}。`
        : `电饭煲先单独加热 ${t2} min，${amt(Wal)}；随后电热水壶（${water}）也开始加热，两台一起工作 ${t1} min 后水烧开（100 ℃），这段时间${amt(Wov)}。`)
        + '两台电器功率不变，期间无其他用电器。（c水 = 4.2×10³ J/(kg·℃)）';
      const total = t1 + t2;
      const mt = w => pulse ? `${w * pulse / 1000} 次` : `+${kwh(w)}`;
      const figure = mode === 'kettleOff'
        ? { kind: 'timeline', total, rows: [{ name: '水壶', from: 0, to: t1, color: COLOR.kettle }, { name: '电饭煲', from: 0, to: total, color: COLOR.cooker }], meter: [{ from: 0, to: t1, text: mt(Wov) }, { from: t1, to: total, text: mt(Wal) }], shade: [{ from: 0, to: t1 }] }
        : { kind: 'timeline', total, rows: [{ name: '水壶', from: t2, to: total, color: COLOR.kettle }, { name: '电饭煲', from: 0, to: total, color: COLOR.cooker }], meter: [{ from: 0, to: t2, text: mt(Wal) }, { from: t2, to: total, text: mt(Wov) }], shade: [{ from: t2, to: total }] };

      const steps = [];
      if (pulse) steps.push({ type: 'num', q: '电饭煲独占那段用电 = ?', unit: 'kW·h', answer: Wal / 1000, traps: [{ v: pulse / (Wal * pulse / 1000), msg: '算反了：电能 = 闪烁次数 ÷ 每 kW·h 闪烁次数。' }], explain: `${Wal * pulse / 1000} ÷ ${pulse} = ${kwh(Wal)} kW·h` });
      const cookerOv = Pc * t1 / 60; // 重叠段电饭煲用电 W·h
      steps.push({ type: 'num', q: '电饭煲的功率 P饭 = ?', unit: 'W', answer: Pc, traps: [{ v: Wal / t2, msg: `时间要用小时：${t2} min = ${t2}/60 h。` }, { v: Pc / 1000, msg: '单位要 W，不是 kW。' }], explain: `独占段：${kwh(Wal)} kW·h ÷ (${t2}/60 h) = ${Pc / 1000} kW = ${Pc} W` });
      steps.push({ type: 'num', q: '水壶的功率 P壶 = ?', unit: 'W', answer: Pk, traps: [{ v: Pk + Pc, msg: '重叠段的电能是两台一起用的，不能全算给水壶。' }, { v: Pk / 1000, msg: '单位要 W，不是 kW。' }], explain: `重叠 ${t1} min 电饭煲用 ${Pc / 1000} × ${t1}/60 = ${r2(cookerOv / 1000)} kW·h；水壶用 ${kwh(Wov)} − ${r2(cookerOv / 1000)} = ${r2(Pk * t1 / 60 / 1000)} kW·h；P壶 = ${Pk} W` });
      steps.push({ type: 'num', q: '水壶的热效率 η = ?', unit: '%', answer: eta * 100, abs: 0.6, traps: [{ v: Q / (Wov * 3600) * 100, msg: '效率只能用水壶自己的电能，不能用重叠段总电能。' }], explain: `Q = 4.2×10³ × ${m} × ${100 - T0} = ${Q} J；W壶 = ${Wk} J；η = ${(eta * 100).toFixed(1)}%` });
      return {
        id: `gen-e-${++seq}`, type: 'steps', stars: 2, title: '随机变式 · 分段用电', skills: ['同时工作', '功率与电能', '效率'],
        stem, figure, steps,
        explain: '<p>口诀：先画时间线，再找独占段；功率往外推，重叠做减法。</p>'
      };
    }
  }

  // 专题二：开关、档位与短路
  function circuit() {
    for (let k = 0; k < 2000; k++) {
      const topo = pick(['or', 'and']);
      const R1 = pick([40, 44, 48.4, 55, 60.5]);
      const Ph = Math.round(48400 / R1);
      const form = pick(['r1', 'total']);
      let R2, table, stepR2, Pl;
      if (form === 'r1') {
        const n = pick([1, 1, 3]);
        Pl = Ph / ((n + 1) ** 2);
        if (Math.round(Pl * 2) !== Pl * 2) continue;
        R2 = n * R1;
        const U1 = 220 / (n + 1);
        table = `武火时 <b>R₁ 的功率</b>为 ${Ph} W，文火时 <b>R₁ 的功率</b>为 ${Pl} W。`;
        stepR2 = { type: 'num', q: 'R₂ = ?', unit: 'Ω', answer: R2, traps: [{ v: 48400 / Pl, msg: '这是用文火 R₁ 功率直接算 U²/P，文火时 R₁ 两端不是 220 V。' }, { v: 48400 / Pl - R1, msg: '文火时给的是 R₁ 的功率，不是整机功率，不能用 U²/P 求总电阻。' }], explain: `文火 R₁ 功率是武火的 1/${(n + 1) ** 2} → 电压变 1/${n + 1} = ${r2(U1)} V；R₂ 分 ${r2(220 - U1)} V，串联电流相同 → R₂ = ${n}R₁ = ${r2(R2)} Ω` };
      } else {
        Pl = pick([200, 220, 242, 250, 275, 400, 440, 484, 500, 550]);
        const Rt = 48400 / Pl;
        if (Rt < R1 * 1.3 || Math.round(Rt * 10) !== Rt * 10) continue;
        R2 = r2(Rt - R1);
        table = `武火时<b>整机功率</b>为 ${Ph} W，文火时<b>整机功率</b>为 ${Pl} W。`;
        stepR2 = { type: 'num', q: 'R₂ = ?', unit: 'Ω', answer: R2, traps: [{ v: Rt, msg: `${Rt} Ω 是总电阻，要减去 R₁。` }], explain: `R总 = 220² ÷ ${Pl} = ${Rt} Ω，R₂ = ${Rt} − ${R1} = ${R2} Ω` };
      }
      const T0 = pick([50, 60, 65, 70, 80]), V0 = pick([0.2, 0.25, 0.3, 0.5]);
      const temp = pick([T0 - 10, T0, T0 + 10]), vol = r2(pick([V0 - 0.1, V0, V0 + 0.1]));
      if (vol <= 0) continue;
      const s2 = temp < T0, s3 = vol > V0;
      const by = topo === 'or' ? (s2 || s3) : (s2 && s3);
      const mode = by ? '武火' : '文火';
      const reason = `${temp} ℃ ${s2 ? '低于' : '不低于'} ${T0} ℃ → S₂ ${s2 ? '闭合' : '断开'}；${vol} L ${s3 ? '大于' : '不大于'} ${V0} L → S₃ ${s3 ? '闭合' : '断开'}；${topo === 'or' ? '各自并联：任一闭合就短路 R₂' : '串联后并联：两个都闭合才短路 R₂'} → ${mode}。`;
      const stem = `煎药壶电路如图，电源 220 V，S₁ 闭合。S₂、S₃ <b>${topo === 'or' ? '分别并联在 R₂ 两端' : '先串联、再并联在 R₂ 两端'}</b>。温度低于 ${T0} ℃ 时 S₂ 闭合，水量大于 ${V0} L 时 S₃ 闭合，否则断开。${table}`;
      return {
        id: `gen-c-${++seq}`, type: 'steps', stars: 2, title: '随机变式 · 开关档位', skills: ['功率电压', '开关逻辑', '读表补全'],
        stem, figure: { kind: 'circuit', topo },
        steps: [
          { type: 'num', q: 'R₁ = ?', unit: 'Ω', answer: R1, traps: [{ v: 48400 / Pl, msg: '这是用文火功率算的。要用武火那一档：只有那时 R₁ 两端恰好 220 V。' }], explain: `武火只有 R₁：R₁ = 220² ÷ ${Ph} = ${R1} Ω` },
          stepR2,
          {
            type: 'single', q: `温度 ${temp} ℃、水量 ${vol} L 时，煎药壶处于？`,
            options: ['武火', '文火', '不加热'].map(t => ({ t, ok: t === mode, why: reason })),
            explain: reason
          }
        ],
        explain: '<p>口诀：开关并电阻，闭合就短路；只剩 R₁ 是武火，串上 R₂ 变文火。</p>'
      };
    }
  }

  return { energy, circuit };
})();
