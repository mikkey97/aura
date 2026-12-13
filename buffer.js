/* ===== "Finish early" buffer for assignments =====
   Moves an assignment's date 1 or 2 days before the real due date (your own deadline),
   and keeps the real due date in the details, e.g. "Real due: Fri, Feb 20".
   Exams always keep their real date. Applies to syllabus imports and to "Add assignment".
   The 0 / 1 / 2 choice is remembered on each device. */
(function () {
  const KEY = "aura.buffer";
  const get = () => { let r = null; try { r = localStorage.getItem(KEY); } catch (_) {} const v = Number(r); return r !== null && (v === 0 || v === 2) ? v : 1; };
  const set = v => { try { localStorage.setItem(KEY, String(v)); } catch (_) {} document.querySelectorAll("select[data-buffer]").forEach(s => s.value = String(v)); };
  const pad = n => String(n).padStart(2, "0");
  function shift(iso, days) { const [y, m, d] = iso.split("-").map(Number); const t = new Date(y, m - 1, d - days); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; }
  function nice(iso) { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }); }
  const applies = (type, due) => !!due && /^\d{4}-\d{2}-\d{2}$/.test(due) && type !== "exam";
  function note(details, realDue) { const tag = `Real due: ${nice(realDue)}`; return details ? `${tag} · ${details}` : tag; }

  /* Used by the Gemini connection (aura-cloud.js) to adjust what it found before you review it. */
  function applyToSyllabus(text) {
    const n = get(); if (!n) return text;
    let j; try { const t = String(text || "").trim().replace(/^```(?:json)?/i, "").replace(/```$/, ""); j = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)); } catch (_) { return text; }
    if (!j || !Array.isArray(j.items)) return text;
    j.items.forEach(it => { if (applies(it.type, it.due)) { it.details = note(it.details || "", it.due); it.due = shift(it.due, n); } });
    return JSON.stringify(j);
  }
  window.AuraBuffer = { days: get, applyToSyllabus };

  const selectHTML = () => `<select data-buffer aria-label="Finish early"><option value="0">On the due date</option><option value="1">1 day early</option><option value="2">2 days early</option></select>`;

  /* Syllabus uploader: a "Finish early" choice next to the semester start date */
  function addToUploader() {
    const start = document.getElementById("sy-start"); if (!start || document.getElementById("buf-sy")) return !!start;
    const lab = document.createElement("label"); lab.id = "buf-sy"; lab.innerHTML = `Finish early (not exams)${selectHTML()}`;
    (start.closest("label") || start).after(lab);
    const sel = lab.querySelector("select"); sel.value = String(get()); sel.addEventListener("change", () => set(Number(sel.value)));
    return true;
  }

  /* "Add assignment" form: same choice under the due date, plus a live hint */
  function addToForm() {
    const due = document.getElementById("af-due"), form = document.getElementById("as-form"), type = document.getElementById("af-type");
    if (!due || !form || document.getElementById("buf-af")) return !!due;
    const lab = document.createElement("label"); lab.id = "buf-af"; lab.innerHTML = `Finish early (not exams)${selectHTML()}`;
    (due.closest("label") || due).after(lab);
    const hint = document.createElement("div"); hint.className = "lbl"; hint.id = "buf-hint"; hint.style.margin = "4px 0";
    lab.after(hint);
    const sel = lab.querySelector("select"); sel.value = String(get());
    const editing = () => { try { return !!asEditing; } catch (_) { return false; } };
    const refresh = () => {
      const n = Number(sel.value), d = due.value, t = type ? type.value : "";
      lab.style.display = editing() ? "none" : "";
      hint.textContent = editing() || !n || !applies(t, d) ? (t === "exam" && d && !editing() ? "Exams keep their real date." : "")
        : `Saved as ${nice(shift(d, n))} (real due ${nice(d)} goes in the details).`;
    };
    sel.addEventListener("change", () => { set(Number(sel.value)); refresh(); });
    due.addEventListener("input", refresh); if (type) type.addEventListener("change", refresh);
    new MutationObserver(() => { if (!form.hidden) { sel.value = String(get()); refresh(); } }).observe(form, { attributes: true, attributeFilter: ["hidden"] });
    // Runs before AURA's own save (capture phase), only for new assignments.
    document.addEventListener("submit", e => {
      if (e.target !== form || editing()) return;
      const n = Number(sel.value), d = due.value, t = type ? type.value : "";
      if (!n || !applies(t, d)) return;
      const cs = document.getElementById("af-course"), nc = document.getElementById("af-newcourse"), nm = document.getElementById("af-name");
      const course = cs ? (cs.value === "__new" ? (nc ? nc.value.trim() : "") : cs.value) : "x";
      if (!course || !(nm && nm.value.trim())) return;   // AURA will ask for a class and name; don't shift yet
      const det = document.getElementById("af-details");
      if (det) det.value = note(det.value.trim(), d);
      due.value = shift(d, n);
      setTimeout(refresh, 0);
    }, true);
    refresh();
    return true;
  }

  let tries = 0; const t = setInterval(() => { const a = addToUploader(), b = addToForm(); if ((a && b) || ++tries > 60) clearInterval(t); }, 500);
})();
