/* ==========================================================================
   DEMO DATA — invented sample records, used ONLY in demonstration mode,
   which runs in its own separate database. Never written to real data.
   ========================================================================== */
(function (root) {
  'use strict';
  const E = root.FinanceEngine;
  const { D, Commands: C } = E;

  function build(today) {
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    let s = E.emptyState();
    const run = (fn) => { const r = fn(s, E.ledger(s, { today })); s = E.applyChangeSet(s, r.cs); return r; };
    const start = D.addDays(D.monthStart(D.addMonths(D.month(today), -4)), 0);
    run(st => C.initialize(st, { date: start, balances: { wealthfront: 905000, checking: 18000, chase: 42000, apple: 31000, discover: 0 },
      limits: { chase: 980000, apple: 650000, discover: 300000 }, statementDays: { chase: 13, apple: 30, discover: 30 }, dueDays: { chase: 8, apple: 28, discover: 25 } }));
    const rent = run(st => C.addCommitment(st, { date: start, name: 'Rent through May (demo)', amount: 69500 * 8, dueDate: D.addDays(today, 3), schedule: { amount: 69500, day: 1 }, notes: 'Sample commitment' }));
    run(st => C.addCommitment(st, { date: D.addDays(start, 20), name: 'Japan trip (demo)', amount: 320000, dueDate: `${Number(today.slice(0, 4)) + 1}-05-08` }));
    run(st => C.sharedExpense(st, { date: D.addDays(start, 35), name: 'Airbnb (demo)', total: 160000, myShare: 80000, person: 'Sample Brother', theirShare: 80000, mode: 'reserve', dueDate: D.addDays(today, 18) }, E.ledger(st, { today })));
    run(st => C.addDebt(st, { date: D.addDays(start, 40), person: 'Sample Friend', direction: 'owe', amount: 26250, description: 'Concert tickets (demo)' }));
    const cats = ['cat_groceries', 'cat_restaurants', 'cat_transportation', 'cat_subscriptions', 'cat_shopping', 'cat_entertainment', 'cat_food'];
    for (let d = D.addDays(start, 1); d <= today; d = D.addDays(d, 1)) {
      const dayIdx = D.diff(d, start);
      if (dayIdx % 14 === 4) run(st => C.income(st, { date: d, to: 'wealthfront', amount: 54000 + Math.round(rnd() * 6000), incomeKind: 'earned', description: 'Campus job paycheck (demo)' }));
      if (d.slice(8) === '01' && dayIdx > 0) {
        const L = E.ledger(s, { today });
        const v = L.commitments.find(c => c.id === rent.id);
        if (v && v.remaining > 0) run((st, L2) => C.payCommitment(st, { id: rent.id, date: d, from: 'wealthfront', amount: 69500, description: 'Rent (demo)' }, L2));
      }
      if (dayIdx % 14 === 6) run(st => C.transfer(st, { date: d, from: 'wealthfront', to: 'checking', amount: 12000, description: 'Move money for spending (demo)' }, null));
      if (rnd() < 0.55) {
        const acc = ['checking', 'chase', 'apple', 'chase', 'checking', 'discover'][Math.floor(rnd() * 6)];
        const amt = 600 + Math.round(rnd() * 5200);
        run((st, L) => C.expense(st, { date: d, from: acc, amount: amt, categoryId: cats[Math.floor(rnd() * cats.length)], description: 'Sample purchase (demo)' }, L));
      }
      if (d.slice(8) === '12' || d.slice(8) === '27') {
        const L = E.ledger(s, { today });
        for (const card of ['chase', 'apple', 'discover']) {
          const owed = L.balances[card];
          if (owed > 0) run((st, L2) => C.payCard(st, { date: d, from: 'wealthfront', to: card, amount: Math.min(owed, Math.round(owed * 0.8)), description: 'Card payment (demo)' }, L2));
        }
      }
    }
    s.goals = [
      { id: 'goal_demo1', name: 'Year-end savings (demo)', target: 800000, targetDate: `${today.slice(0, 4)}-12-31`, mode: 'wealthfront', manual: 0, notes: '' },
      { id: 'goal_demo2', name: 'Emergency fund (demo)', target: 300000, targetDate: `${Number(today.slice(0, 4)) + 1}-06-30`, mode: 'manual', manual: 125000, notes: '' },
    ];
    return s;
  }
  root.DemoData = { build };
})(typeof window !== 'undefined' ? window : globalThis);
