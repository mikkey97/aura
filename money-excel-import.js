/* ==========================================================================
   EXCEL IMPORTER — reads Monthly_Budget.xlsx (SheetJS workbook object) and
   proposes candidate records. Nothing is imported automatically: every item
   carries an explanation, uncertain items start unticked, and the person
   edits and confirms in the review screen.
   ========================================================================== */
(function (root) {
  'use strict';
  const E = root.FinanceEngine;
  const { Money: M, D } = E;

  function sheetTools(ws, X) {
    const cells = [];
    for (const addr of Object.keys(ws)) {
      if (addr[0] === '!') continue;
      const c = ws[addr];
      const rc = X.utils.decode_cell(addr);
      cells.push({ addr, r: rc.r, c: rc.c, v: c.v, f: c.f, t: c.t });
    }
    const at = (r, c) => { const cell = ws[X.utils.encode_cell({ r, c })]; return cell ? { addr: X.utils.encode_cell({ r, c }), v: cell.v, f: cell.f, t: cell.t } : null; };
    const find = (re, opts = {}) => cells
      .filter(x => typeof x.v === 'string' && re.test(x.v.trim()))
      .filter(x => (opts.col == null || x.c === opts.col) && (opts.minRow == null || x.r >= opts.minRow) && (opts.maxRow == null || x.r <= opts.maxRow))
      .sort((a, b) => a.r - b.r || a.c - b.c)[0] || null;
    const num = cell => (cell && typeof cell.v === 'number' ? cell.v : null);
    return { cells, at, find, num };
  }

  const dayNum = v => { const m = String(v || '').match(/(\d{1,2})/); const n = m ? Number(m[1]) : null; return n && n >= 1 && n <= 31 ? n : null; };
  const formulaNote = cell => (cell && cell.f ? `Formula in ${cell.addr}: =${cell.f}` : cell ? `Value typed in ${cell.addr}` : '');

  function extract(wb, X, today) {
    const name = wb.SheetNames.find(n => /mike/i.test(n)) || wb.SheetNames[0];
    const ws = wb.Sheets[name];
    const T = sheetTools(ws, X);
    const items = [];
    const ignored = [];
    let n = 0;
    const add = (it) => items.push({ key: `imp${++n}`, include: false, ...it });
    const title = (T.find(/MONTHLY BUDGET/i) || {}).v || '';
    const periodMatch = title.match(/(JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER)\s+(\d{4})/i);
    const period = periodMatch ? `${periodMatch[1][0]}${periodMatch[1].slice(1).toLowerCase()} ${periodMatch[2]}` : 'the workbook month';

    // ---- Cash accounts (starting balances of the sheet's month) ----
    const sav = T.find(/SAVINGS ACCOUNT/i);
    if (sav) {
      const sb = T.find(/^Starting Balance$/i, { col: sav.c, minRow: sav.r });
      const cell = sb && T.at(sb.r, sb.c + 2);
      if (T.num(cell) != null) add({ kind: 'balance', target: 'wealthfront', label: 'Wealthfront Savings balance', amount: M.fromFloat(cell.v), cell: cell.addr, source: formulaNote(cell),
        flag: `This is the ${period} starting balance, not necessarily today’s balance. Enter your current Wealthfront balance before importing.` });
    }
    const chk = T.find(/CHECKING ACCOUNT/i);
    if (chk) {
      const sb = T.find(/^Starting Balance$/i, { col: chk.c, minRow: chk.r });
      const cell = sb && T.at(sb.r, sb.c + 2);
      if (T.num(cell) != null) add({ kind: 'balance', target: 'checking', label: 'Checking balance', amount: M.fromFloat(cell.v), cell: cell.addr, source: formulaNote(cell),
        flag: `This is the ${period} starting balance. The sheet’s income rows were labeled “all income → Checking”, which no longer matches how you are paid. Enter today’s balance.` });
    }

    // ---- Credit cards ----
    const cards = [
      { id: 'chase', head: /CHASE FREEDOM$/i, total: /Chase Freedom Total/i },
      { id: 'apple', head: /APPLE CARD$/i, total: /Apple Card Total/i },
      { id: 'discover', head: /DI?S?COVER CARD$|DICOVER CARD/i, total: /Discover Total/i },
    ];
    for (const cd of cards) {
      const tot = T.find(cd.total);
      if (!tot) continue;
      const owed = T.at(tot.r, tot.c + 2), limit = T.at(tot.r, tot.c + 1);
      if (T.num(owed) != null) {
        const extra = owed.f && /\+\s*12\b/.test(String((T.find(cd.head) && T.at(T.find(/^Starting Balance$/i, { col: tot.c, minRow: T.find(cd.head).r }).r, tot.c + 2) || {}).f || '')) ? ' The starting balance formula adds a hard-coded $12 — check whether that is still owed.' : '';
        add({ kind: 'balance', target: cd.id, label: `${E.accName(cd.id)} outstanding balance`, amount: M.fromFloat(owed.v), cell: owed.addr, source: formulaNote(owed),
          flag: `Outstanding balance at the start of ${period} plus any purchases listed on the sheet. Use your current statement balance.${extra}` });
      }
      if (T.num(limit) != null) add({ kind: 'limit', target: cd.id, label: `${E.accName(cd.id)} credit limit`, amount: M.fromFloat(limit.v), cell: limit.addr, source: formulaNote(limit), include: true, flag: 'Credit limit. It never counts as money you have.' });
      else ignored.push(`${E.accName(cd.id)}: no credit limit found on the sheet.`);
    }

    // ---- Statement dates ----
    const st = T.find(/Statement Dates/i);
    if (st) {
      for (let r = st.r + 1; r < st.r + 10; r++) {
        const nm = T.at(r, st.c), dt = T.at(r, st.c + 1);
        if (!nm || typeof nm.v !== 'string' || /^name$/i.test(nm.v)) continue;
        const id = /chase/i.test(nm.v) ? 'chase' : /apple/i.test(nm.v) ? 'apple' : /discover/i.test(nm.v) ? 'discover' : null;
        const day = dayNum(dt && dt.v);
        if (id && day) add({ kind: 'statementDay', target: id, label: `${E.accName(id)} statement day`, day, cell: dt.addr, source: `“${dt.v}” in ${dt.addr}`, include: true, flag: 'Day of the month the statement closes.' });
      }
    }

    // ---- Planned expenses inside the savings calculation (D35–D37) ----
    if (sav) {
      const stop = T.find(/Total Credit Card Spending|CURRENT BALANCE/i, { col: sav.c, minRow: sav.r }) || { r: sav.r + 12 };
      for (let r = sav.r + 2; r < stop.r; r++) {
        const lab = T.at(r, sav.c), val = T.at(r, sav.c + 2);
        if (!lab || typeof lab.v !== 'string' || /starting balance|description/i.test(lab.v) || T.num(val) == null || val.v >= 0) continue;
        const nm = lab.v.trim();
        let flag = 'Planned expense the sheet subtracts from savings. Confirm the amount still to be paid.';
        let label = nm;
        if (/airbnb/i.test(nm)) { label = 'Airbnb (your half)'; flag = 'The sheet reserves half of the Airbnb total (=-H41/2). If you will pay the full amount up front, reserve the full total and record the other half as money owed to you instead.'; }
        if (/japan/i.test(nm)) { label = 'Japan trip'; const plan = T.find(/^Japan\s+with/i); const pc = plan && T.at(plan.r, plan.c + 2); flag = `The savings section uses ${M.format(M.fromFloat(-val.v))}${T.num(pc) != null ? `, but the PLAN table lists ${M.format(M.fromFloat(pc.v))} with flights` : ''}. Choose the figure you want reserved.`; }
        if (/rent/i.test(nm)) { label = 'Rent & house expenses until December'; flag = 'From the school-year table: rent formula =L23*M23+695+695+695 leaves one month of rent (−$695) plus electricity & Wi-Fi 4 × $33 (−$132). Confirm what is still unpaid.'; }
        add({ kind: 'commitment', label, name: label, amount: M.fromFloat(-val.v), dueDate: '', cell: val.addr, source: formulaNote(val), flag });
      }
    }

    // ---- Monthly must-pay bills ----
    const must = T.find(/MONTHLY MUST PAY/i);
    if (must) {
      for (let r = must.r + 2; r < must.r + 10; r++) {
        const nm = T.at(r, must.c), amt = T.at(r, must.c + 2), dt = T.at(r, must.c + 3);
        if (!nm || typeof nm.v !== 'string' || T.num(amt) == null) continue;
        const day = dayNum(dt && dt.v);
        const due = day ? D.nextDay(today, day) : '';
        add({ kind: 'commitment', label: `${nm.v.trim()} (monthly bill)`, name: nm.v.trim(), amount: M.fromFloat(amt.v), dueDate: due || '', cell: amt.addr, source: `${M.format(M.fromFloat(amt.v))} on the ${dt ? dt.v : '?'}`,
          flag: `A monthly bill. This app does not charge bills automatically; importing reserves the next payment (due ${due ? D.pretty(due) : 'date unknown'}). ${/myself/i.test(nm.v) ? 'The label “Myself” is unclear — it may be a transfer to yourself rather than a bill.' : ''}${/rent/i.test(nm.v) ? 'Rent may already be included in “Rent & house expenses” above — import only one of them.' : ''}` });
      }
    }

    // ---- Debts ----
    const debt = T.find(/DEBT/i, { minRow: 20 });
    if (debt) {
      const end = T.find(/TOTAL DEBT/i, { minRow: debt.r }) || { r: debt.r + 10 };
      for (let r = debt.r + 2; r < end.r; r++) {
        const nm = T.at(r, debt.c), val = T.at(r, debt.c + 2);
        if (!nm || typeof nm.v !== 'string' || T.num(val) == null) continue;
        const notes = [T.at(r, debt.c + 3), T.at(r, debt.c + 4)].filter(x => x && x.v).map(x => String(x.v)).join(' · ');
        const v = M.fromFloat(val.v);
        let flag = v < 0 ? 'Negative on your sheet, so by your convention this person owes you.' : 'Positive on your sheet, so by your convention you owe this money.';
        if (/airbnb/i.test(nm.v)) flag = `Unclear: listed as a positive $${(v / 100).toFixed(2)} under “Owe me”, with the note “${notes}”. If Harris owes you half, import ${M.format(Math.round(Math.abs(v) / 2))} as owed to you, or leave it out and use a shared expense.`;
        add({ kind: 'debt', label: `Debt — ${nm.v.trim()}`, person: nm.v.trim(), direction: v < 0 ? 'owed' : 'owe', amount: Math.abs(v), cell: val.addr, source: `${formulaNote(val)}${notes ? ` · Note: ${notes}` : ''}`, flag });
      }
    }

    // ---- Savings goal ----
    const goal = T.find(/SAVING GOALS/i);
    if (goal) {
      const g = T.find(/^GOAL$/i, { minRow: goal.r, maxRow: goal.r + 3 });
      const cell = g && T.at(g.r, g.c + 1);
      if (T.num(cell) != null) add({ kind: 'goal', label: 'End-of-year Wealthfront savings goal', name: 'End of year savings', amount: M.fromFloat(cell.v), targetDate: `${today.slice(0, 4)}-12-31`, cell: cell.addr, source: formulaNote(cell), include: true,
        flag: 'Tracked against your Wealthfront balance. Goals never reduce the central balance. (The sheet compared it with D41, which subtracted planned trips and card balances, so it showed −$199.78.)' });
    }

    // ---- Things deliberately not imported ----
    const refund = T.find(/^Refund$/i);
    if (refund) { const v = T.at(refund.r, refund.c + 1); ignored.push(`“Refund” ${v && typeof v.v === 'number' ? M.format(M.fromFloat(v.v)) : ''} in the school-year budget looks like expected income. Projected income is never added to the central balance, so it is not imported. Record it as a deposit when it arrives.`); }
    ignored.push('“Hard Weekly Limit” has no value on the sheet.');
    ignored.push('The other person’s budget sheet and the travel bucket list were not read.');

    return { sheet: name.trim(), period, items, ignored };
  }

  /** Turn reviewed items into one combined change set. */
  function buildImport(state, items, { asOf, mode }) {
    const C = E.Commands;
    let s = mode === 'replace' ? E.emptyState() : state;
    const puts = {};
    const mergeCs = cs => {
      for (const [store, recs] of Object.entries(cs.put || {})) {
        const m = new Map((puts[store] || []).map(r => [r.id, r]));
        for (const r of recs) m.set(r.id, r);
        puts[store] = [...m.values()];
      }
    };
    const run = (fn) => { const r = fn(s, E.ledger(s, { today: asOf })); mergeCs(r.cs); s = E.applyChangeSet(s, r.cs); };
    const chosen = items.filter(i => i.include);
    const hasOpening = id => s.transactions.some(t => t.account === id && (t.type === 'opening' || t.type === 'adjustment')) || s.transactions.some(t => t.from === id || t.to === id);

    // Balances: opening entries for empty accounts, corrections otherwise.
    const openings = {};
    for (const it of chosen.filter(i => i.kind === 'balance')) {
      if (!Number.isSafeInteger(it.amount)) throw new E.FinError(`Check the amount for ${it.label}`);
      if (hasOpening(it.target)) { if (E.ledger(s, { today: asOf }).balances[it.target] !== it.amount) run((st, L) => C.setBalance(st, { date: asOf, account: it.target, newBalance: it.amount, note: `Excel import (${it.cell})` }, L)); }
      else openings[it.target] = it.amount;
    }
    const limits = {}, statementDays = {};
    for (const it of chosen.filter(i => i.kind === 'limit')) limits[it.target] = it.amount;
    for (const it of chosen.filter(i => i.kind === 'statementDay')) statementDays[it.target] = it.day;
    if (Object.keys(openings).length || Object.keys(limits).length || Object.keys(statementDays).length || !E.settingsOf(s).initialized)
      run(st => C.initialize(st, { date: asOf, balances: openings, limits, statementDays }));
    for (const it of chosen.filter(i => i.kind === 'commitment')) {
      if (!it.amount || it.amount <= 0) throw new E.FinError(`Check the amount for ${it.label}`);
      run(st => C.addCommitment(st, { date: asOf, name: it.name, amount: it.amount, dueDate: it.dueDate || null, notes: `Imported from Excel ${it.cell}` }));
    }
    for (const it of chosen.filter(i => i.kind === 'debt')) {
      if (!it.amount || it.amount <= 0) throw new E.FinError(`Check the amount for ${it.label}`);
      run(st => C.addDebt(st, { date: asOf, person: it.person, direction: it.direction, amount: it.amount, description: 'Imported from Excel', notes: it.source }));
    }
    const goals = chosen.filter(i => i.kind === 'goal').map(it => ({ id: E.uid('goal'), name: it.name, target: it.amount, targetDate: it.targetDate, mode: 'wealthfront', manual: 0, notes: 'Imported from Excel' }));
    if (goals.length) { mergeCs({ put: { goals } }); s = E.applyChangeSet(s, { put: { goals } }); }
    // In replace mode the caller swaps the whole database for `finalState`.
    if (mode === 'replace') {
      const ui = state.meta.find(m => m.id === 'ui');
      if (ui) s = { ...s, meta: s.meta.map(m => (m.id === 'ui' ? ui : m)) };
    }
    return { cs: { put: puts, del: {} }, finalState: s };
  }

  root.ExcelImporter = { extract, buildImport };
})(typeof window !== 'undefined' ? window : globalThis);
