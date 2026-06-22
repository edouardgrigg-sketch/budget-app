import { useState, useEffect, useRef } from "react";

const uid = () => "_" + Math.random().toString(36).slice(2, 9);
const fmt = (n, decimals = 0) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n);
const fmtDate = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const today = () => new Date().toISOString().slice(0, 10);

const CATEGORIES = ["bills", "entertainment", "food", "health", "shopping", "transport", "other"];
const FREQ = ["monthly", "yearly", "weekly"];
const CAT_COLOR = { bills: "#818cf8", entertainment: "#f472b6", food: "#fbbf24", health: "#34d399", shopping: "#60a5fa", transport: "#a78bfa", other: "#9ca3af" };
const ASSET_TYPES = ["cash", "investment", "property", "vehicle", "crypto", "other"];
const LIABILITY_TYPES = ["mortgage", "car loan", "student loan", "credit card", "personal loan", "other"];
const ASSET_TYPE_COLOR = { cash: "#34d399", investment: "#60a5fa", property: "#f59e0b", vehicle: "#a78bfa", crypto: "#f472b6", other: "#9ca3af" };
const LIAB_TYPE_COLOR = { mortgage: "#f87171", "car loan": "#fb923c", "student loan": "#fbbf24", "credit card": "#f472b6", "personal loan": "#f87171", other: "#9ca3af" };

const SEED = {
  recurringItems: [
    { id: "rec_1", type: "income", name: "Software Engineer Salary", amount: 4500, frequency: "monthly", category: "other" },
    { id: "rec_2", type: "income", name: "Freelance Web Dev", amount: 800, frequency: "monthly", category: "other" },
    { id: "rec_3", type: "income", name: "Annual Bonus", amount: 5000, frequency: "yearly", category: "other" },
    { id: "rec_4", type: "income", name: "Dividend Income", amount: 150, frequency: "monthly", category: "other" },
    { id: "rec_5", type: "expense", name: "Rent", amount: 1600, frequency: "monthly", category: "bills" },
    { id: "rec_6", type: "expense", name: "Netflix", amount: 15.99, frequency: "monthly", category: "entertainment" },
    { id: "rec_7", type: "expense", name: "Spotify", amount: 10.99, frequency: "monthly", category: "entertainment" },
    { id: "rec_8", type: "expense", name: "Gym Membership", amount: 49.99, frequency: "monthly", category: "health" },
    { id: "rec_9", type: "expense", name: "Phone Bill", amount: 65, frequency: "monthly", category: "bills" },
    { id: "rec_10", type: "expense", name: "Internet", amount: 79.99, frequency: "monthly", category: "bills" },
    { id: "rec_11", type: "expense", name: "Electricity", amount: 134.5, frequency: "monthly", category: "bills" },
    { id: "rec_12", type: "expense", name: "Car Insurance", amount: 120, frequency: "monthly", category: "transport" },
  ],
  expenses: [
    { id: "exp_15", description: "Dog food & treats", amount: 34.99, category: "shopping", created_at: "2026-06-08T11:00:00Z" },
    { id: "exp_13", description: "Dinner with friends", amount: 38.5, category: "food", created_at: "2026-06-10T20:00:00Z" },
    { id: "exp_3", description: "Amazon - headphones", amount: 129.99, category: "shopping", created_at: "2026-06-18T21:00:00Z" },
    { id: "exp_1", description: "Grocery at Trader Joes", amount: 87.45, category: "food", created_at: "2026-06-20T14:30:00Z" },
    { id: "exp_9", description: "Coffee shop", amount: 5.75, category: "food", created_at: "2026-06-21T09:00:00Z" },
  ],
  incomes: [
    { id: "inc_unique_1", name: "Tax Refund", amount: 1200, frequency: "yearly", created_at: "2026-05-15T00:00:00Z" },
    { id: "inc_unique_2", name: "Sold old iPhone", amount: 350, frequency: "yearly", created_at: "2026-04-22T00:00:00Z" },
  ],
  assets: [
    { id: "ast_1", name: "Checking Account", type: "cash", value: 4500 },
    { id: "ast_2", name: "Savings Account", type: "cash", value: 12000 },
    { id: "ast_3", name: "401k", type: "investment", value: 38000 },
  ],
  liabilities: [
    { id: "lib_1", name: "Student Loan", type: "student loan", value: 22000 },
    { id: "lib_2", name: "Credit Card", type: "credit card", value: 1400 },
  ],
};

const KEYS = { recurring: "bpwa_recurring", expenses: "bpwa_expenses", incomes: "bpwa_incomes", assets: "bpwa_assets", liabilities: "bpwa_liabilities" };

function load(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch {} }

function toDailyRate(item) {
  if (item.frequency === "monthly") return item.amount / 30.44;
  if (item.frequency === "yearly") return item.amount / 365;
  if (item.frequency === "weekly") return item.amount / 7;
  return 0;
}

function buildDailyTimeline(recurring, expenses, incomes, netWorth) {
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const start = new Date(now); start.setDate(start.getDate() - 30);
  const dailyRecurringNet = recurring.reduce((s, r) => r.type === "income" ? s + toDailyRate(r) : s - toDailyRate(r), 0);
  const dailyRecurringIncome = recurring.filter(r => r.type === "income").reduce((s, r) => s + toDailyRate(r), 0);
  const dailyRecurringExpense = recurring.filter(r => r.type === "expense").reduce((s, r) => s + toDailyRate(r), 0);
  const oneOffByDate = {};
  expenses.forEach(e => {
    const d = e.created_at.slice(0, 10);
    if (!oneOffByDate[d]) oneOffByDate[d] = { income: 0, expense: 0, items: [] };
    oneOffByDate[d].expense += e.amount;
    oneOffByDate[d].items.push({ label: e.description, amount: -e.amount });
  });
  incomes.forEach(i => {
    const d = i.created_at.slice(0, 10);
    if (!oneOffByDate[d]) oneOffByDate[d] = { income: 0, expense: 0, items: [] };
    oneOffByDate[d].income += i.amount;
    oneOffByDate[d].items.push({ label: i.name, amount: i.amount });
  });
  let running = netWorth - (dailyRecurringNet * 30);
  const startStr = start.toISOString().slice(0, 10);
  expenses.forEach(e => { if (e.created_at.slice(0, 10) < startStr) running -= e.amount; });
  incomes.forEach(i => { if (i.created_at.slice(0, 10) < startStr) running += i.amount; });
  const days = [];
  for (let i = 0; i < 61; i++) {
    const d = new Date(start); d.setDate(d.getDate() + i);
    const dateStr = d.toISOString().slice(0, 10);
    const oneOff = oneOffByDate[dateStr] || { income: 0, expense: 0, items: [] };
    const dayNet = dailyRecurringNet + oneOff.income - oneOff.expense;
    running += dayNet;
    days.push({ date: d, dateStr, isToday: dateStr === now.toISOString().slice(0, 10), isPast: d < now, recurringIncome: dailyRecurringIncome, recurringExpense: dailyRecurringExpense, recurringNet: dailyRecurringNet, items: oneOff.items, dayNet, balance: running });
  }
  return { days, dailyRecurringNet, dailyRecurringIncome, dailyRecurringExpense };
}

// ── Primitives ─────────────────────────────────────────────────────────────────
const inputStyle = { width: "100%", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, color: "#fff", padding: "10px 14px", fontSize: 16, boxSizing: "border-box", outline: "none", fontFamily: "inherit", WebkitAppearance: "none" };

function Field({ label, children }) {
  return <div style={{ marginBottom: 16 }}><div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>{label}</div>{children}</div>;
}
function Btn({ onClick, children, variant = "primary", small }) {
  const bg = { primary: "#8b5cf6", ghost: "rgba(255,255,255,0.06)", danger: "rgba(239,68,68,0.15)" };
  const col = { primary: "#fff", ghost: "rgba(255,255,255,0.5)", danger: "#ef4444" };
  return <button onClick={onClick} style={{ background: bg[variant], color: col[variant], border: "none", borderRadius: 10, cursor: "pointer", padding: small ? "7px 16px" : "12px 22px", fontSize: small ? 13 : 15, fontWeight: 700, fontFamily: "inherit", WebkitTapHighlightColor: "transparent" }}>{children}</button>;
}
function Modal({ title, onClose, children }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(8px)", zIndex: 200, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div style={{ background: "#111118", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "22px 22px 0 0", width: "100%", maxWidth: 560, padding: "20px 22px", paddingBottom: "max(32px, env(safe-area-inset-bottom))", maxHeight: "90vh", overflowY: "auto" }}>
        <div style={{ width: 36, height: 4, background: "rgba(255,255,255,0.15)", borderRadius: 99, margin: "0 auto 22px" }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <span style={{ fontWeight: 800, fontSize: 18, color: "#fff" }}>{title}</span>
          <button onClick={onClose} style={{ background: "rgba(255,255,255,0.07)", border: "none", color: "rgba(255,255,255,0.5)", fontSize: 18, cursor: "pointer", borderRadius: 8, width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center", WebkitTapHighlightColor: "transparent" }}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ExpenseForm({ initial, onSave, onClose }) {
  const [d, setD] = useState(initial || { description: "", amount: "", category: "food", created_at: today() });
  const set = (k, v) => setD(p => ({ ...p, [k]: v }));
  return <>
    <Field label="Description"><input style={inputStyle} value={d.description} onChange={e => set("description", e.target.value)} placeholder="e.g. Coffee shop" /></Field>
    <Field label="Amount"><input style={inputStyle} type="number" inputMode="decimal" value={d.amount} onChange={e => set("amount", e.target.value)} placeholder="0.00" /></Field>
    <Field label="Category"><select style={inputStyle} value={d.category} onChange={e => set("category", e.target.value)}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></Field>
    <Field label="Date"><input style={inputStyle} type="date" value={d.created_at?.slice(0, 10)} onChange={e => set("created_at", e.target.value + "T00:00:00Z")} /></Field>
    <div style={{ display: "flex", gap: 10 }}><Btn onClick={() => onSave({ ...d, amount: parseFloat(d.amount) || 0 })}>Save</Btn><Btn variant="ghost" onClick={onClose}>Cancel</Btn></div>
  </>;
}
function IncomeForm({ initial, onSave, onClose }) {
  const [d, setD] = useState(initial || { name: "", amount: "", frequency: "yearly", created_at: today() });
  const set = (k, v) => setD(p => ({ ...p, [k]: v }));
  return <>
    <Field label="Description"><input style={inputStyle} value={d.name} onChange={e => set("name", e.target.value)} placeholder="e.g. Tax Refund" /></Field>
    <Field label="Amount"><input style={inputStyle} type="number" inputMode="decimal" value={d.amount} onChange={e => set("amount", e.target.value)} placeholder="0.00" /></Field>
    <Field label="Date"><input style={inputStyle} type="date" value={d.created_at?.slice(0, 10)} onChange={e => set("created_at", e.target.value + "T00:00:00Z")} /></Field>
    <div style={{ display: "flex", gap: 10 }}><Btn onClick={() => onSave({ ...d, amount: parseFloat(d.amount) || 0 })}>Save</Btn><Btn variant="ghost" onClick={onClose}>Cancel</Btn></div>
  </>;
}
function RecurringForm({ initial, onSave, onClose }) {
  const [d, setD] = useState(initial || { type: "expense", name: "", amount: "", frequency: "monthly", category: "bills" });
  const set = (k, v) => setD(p => ({ ...p, [k]: v }));
  return <>
    <Field label="Type"><select style={inputStyle} value={d.type} onChange={e => set("type", e.target.value)}><option value="income">Income</option><option value="expense">Expense</option></select></Field>
    <Field label="Name"><input style={inputStyle} value={d.name} onChange={e => set("name", e.target.value)} placeholder="e.g. Rent" /></Field>
    <Field label="Amount"><input style={inputStyle} type="number" inputMode="decimal" value={d.amount} onChange={e => set("amount", e.target.value)} placeholder="0.00" /></Field>
    <Field label="Frequency"><select style={inputStyle} value={d.frequency} onChange={e => set("frequency", e.target.value)}>{FREQ.map(f => <option key={f}>{f}</option>)}</select></Field>
    <Field label="Category"><select style={inputStyle} value={d.category} onChange={e => set("category", e.target.value)}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></Field>
    <div style={{ display: "flex", gap: 10 }}><Btn onClick={() => onSave({ ...d, amount: parseFloat(d.amount) || 0 })}>Save</Btn><Btn variant="ghost" onClick={onClose}>Cancel</Btn></div>
  </>;
}
function AssetForm({ initial, onSave, onClose }) {
  const [d, setD] = useState(initial || { name: "", type: "cash", value: "" });
  const set = (k, v) => setD(p => ({ ...p, [k]: v }));
  return <>
    <Field label="Name"><input style={inputStyle} value={d.name} onChange={e => set("name", e.target.value)} placeholder="e.g. Savings Account" /></Field>
    <Field label="Type"><select style={inputStyle} value={d.type} onChange={e => set("type", e.target.value)}>{ASSET_TYPES.map(t => <option key={t}>{t}</option>)}</select></Field>
    <Field label="Current Value"><input style={inputStyle} type="number" inputMode="decimal" value={d.value} onChange={e => set("value", e.target.value)} placeholder="0.00" /></Field>
    <div style={{ display: "flex", gap: 10 }}><Btn onClick={() => onSave({ ...d, value: parseFloat(d.value) || 0 })}>Save</Btn><Btn variant="ghost" onClick={onClose}>Cancel</Btn></div>
  </>;
}
function LiabilityForm({ initial, onSave, onClose }) {
  const [d, setD] = useState(initial || { name: "", type: "credit card", value: "" });
  const set = (k, v) => setD(p => ({ ...p, [k]: v }));
  return <>
    <Field label="Name"><input style={inputStyle} value={d.name} onChange={e => set("name", e.target.value)} placeholder="e.g. Student Loan" /></Field>
    <Field label="Type"><select style={inputStyle} value={d.type} onChange={e => set("type", e.target.value)}>{LIABILITY_TYPES.map(t => <option key={t}>{t}</option>)}</select></Field>
    <Field label="Amount Owed"><input style={inputStyle} type="number" inputMode="decimal" value={d.value} onChange={e => set("value", e.target.value)} placeholder="0.00" /></Field>
    <div style={{ display: "flex", gap: 10 }}><Btn onClick={() => onSave({ ...d, value: parseFloat(d.value) || 0 })}>Save</Btn><Btn variant="ghost" onClick={onClose}>Cancel</Btn></div>
  </>;
}

function DailyTimeline({ days, dailyRecurringNet }) {
  const scrollRef = useRef(null);
  const todayRef = useRef(null);
  const [selected, setSelected] = useState(null);
  useEffect(() => {
    if (todayRef.current && scrollRef.current) {
      const el = todayRef.current;
      scrollRef.current.scrollLeft = el.offsetLeft - scrollRef.current.offsetWidth / 2 + el.offsetWidth / 2;
    }
  }, []);
  const minBal = Math.min(...days.map(d => d.balance));
  const maxBal = Math.max(...days.map(d => d.balance));
  const range = maxBal - minBal || 1;
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return (
    <div>
      <div style={{ position: "relative", height: 72, marginBottom: 4 }}>
        <svg width="100%" height="72" style={{ position: "absolute", inset: 0 }} preserveAspectRatio="none">
          <defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.25" /><stop offset="100%" stopColor="#8b5cf6" stopOpacity="0" /></linearGradient></defs>
          <path d={days.map((d, i) => { const x = (i / (days.length - 1)) * 100; const y = 72 - ((d.balance - minBal) / range) * 62; return (i === 0 ? `M ${x} ${y}` : `L ${x} ${y}`); }).join(" ") + " L 100 72 L 0 72 Z"} fill="url(#lg)" />
          <path d={days.map((d, i) => { const x = (i / (days.length - 1)) * 100; const y = 72 - ((d.balance - minBal) / range) * 62; return (i === 0 ? `M 0 ${y}` : `L ${x}% ${y}`); }).join(" ")} fill="none" stroke="#8b5cf6" strokeWidth="1.5" />
          {(() => { const ti = days.findIndex(d => d.isToday); if (ti < 0) return null; const x = (ti / (days.length - 1)) * 100; return <line x1={x + "%"} y1="0" x2={x + "%"} y2="72" stroke="rgba(139,92,246,0.6)" strokeWidth="1" strokeDasharray="3,3" />; })()}
        </svg>
      </div>
      <div ref={scrollRef} style={{ overflowX: "auto", display: "flex", gap: 6, paddingBottom: 10, scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}>
        {days.map((d, i) => {
          const color = d.dayNet >= 0 ? "#34d399" : "#f87171";
          const label = d.isToday ? "Today" : (d.date.getDate() === 1 ? months[d.date.getMonth()] : d.date.getDate());
          return (
            <div key={d.dateStr} ref={d.isToday ? todayRef : null} onClick={() => setSelected(selected === i ? null : i)}
              style={{ flexShrink: 0, width: d.isToday ? 76 : 56, borderRadius: 12, cursor: "pointer", WebkitTapHighlightColor: "transparent", background: d.isToday ? "rgba(139,92,246,0.2)" : selected === i ? "rgba(255,255,255,0.07)" : "rgba(255,255,255,0.03)", border: d.isToday ? "1px solid rgba(139,92,246,0.5)" : selected === i ? "1px solid rgba(255,255,255,0.12)" : "1px solid rgba(255,255,255,0.05)", padding: "8px 4px", display: "flex", flexDirection: "column", alignItems: "center", gap: 4, opacity: d.isPast && !d.isToday ? 0.55 : 1 }}>
              <div style={{ fontSize: d.isToday ? 10 : 9, fontWeight: 700, color: d.isToday ? "#a78bfa" : "rgba(255,255,255,0.35)", textTransform: "uppercase" }}>{label}</div>
              <div style={{ fontSize: 10, fontWeight: 800, color, lineHeight: 1 }}>{d.dayNet >= 0 ? "+" : ""}{fmt(d.dayNet, 0)}</div>
              {d.items.length > 0 && <div style={{ width: 4, height: 4, borderRadius: 99, background: color }} />}
            </div>
          );
        })}
      </div>
      {selected !== null && (
        <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 14, padding: 16, marginTop: 4 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: 14, color: "#fff" }}>{days[selected].date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</div>
              <div style={{ fontSize: 12, color: "rgba(255,255,255,0.3)", marginTop: 2 }}>Balance: {fmt(days[selected].balance, 2)}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 10, color: "rgba(255,255,255,0.35)" }}>Day net</div>
              <div style={{ fontWeight: 800, fontSize: 17, color: days[selected].dayNet >= 0 ? "#34d399" : "#f87171" }}>{days[selected].dayNet >= 0 ? "+" : ""}{fmt(days[selected].dayNet, 2)}</div>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: days[selected].items.length ? 12 : 0 }}>
            <div style={{ background: "rgba(52,211,153,0.07)", borderRadius: 10, padding: 10 }}><div style={{ fontSize: 10, color: "#34d399", fontWeight: 700, marginBottom: 3 }}>RECURRING IN</div><div style={{ fontSize: 14, fontWeight: 800, color: "#34d399" }}>+{fmt(days[selected].recurringIncome, 2)}</div></div>
            <div style={{ background: "rgba(248,113,113,0.07)", borderRadius: 10, padding: 10 }}><div style={{ fontSize: 10, color: "#f87171", fontWeight: 700, marginBottom: 3 }}>RECURRING OUT</div><div style={{ fontSize: 14, fontWeight: 800, color: "#f87171" }}>−{fmt(days[selected].recurringExpense, 2)}</div></div>
          </div>
          {days[selected].items.length > 0 && <div>
            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.3)", fontWeight: 700, textTransform: "uppercase", marginBottom: 8 }}>One-offs</div>
            {days[selected].items.map((item, j) => (
              <div key={j} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "6px 0", borderTop: j > 0 ? "1px solid rgba(255,255,255,0.05)" : "none" }}>
                <span style={{ color: "rgba(255,255,255,0.7)" }}>{item.label}</span>
                <span style={{ fontWeight: 700, color: item.amount >= 0 ? "#34d399" : "#f87171" }}>{item.amount >= 0 ? "+" : ""}{fmt(Math.abs(item.amount), 2)}</span>
              </div>
            ))}
          </div>}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [tab, setTab] = useState("home");
  const [recurring, setRecurring] = useState(() => load(KEYS.recurring, SEED.recurringItems));
  const [expenses, setExpenses] = useState(() => load(KEYS.expenses, SEED.expenses));
  const [incomes, setIncomes] = useState(() => load(KEYS.incomes, SEED.incomes));
  const [assets, setAssets] = useState(() => load(KEYS.assets, SEED.assets));
  const [liabilities, setLiabilities] = useState(() => load(KEYS.liabilities, SEED.liabilities));
  const [modal, setModal] = useState(null);
  const [editItem, setEditItem] = useState(null);

  useEffect(() => save(KEYS.recurring, recurring), [recurring]);
  useEffect(() => save(KEYS.expenses, expenses), [expenses]);
  useEffect(() => save(KEYS.incomes, incomes), [incomes]);
  useEffect(() => save(KEYS.assets, assets), [assets]);
  useEffect(() => save(KEYS.liabilities, liabilities), [liabilities]);

  const totalAssets = assets.reduce((a, x) => a + x.value, 0);
  const totalLiabilities = liabilities.reduce((a, x) => a + x.value, 0);
  const netWorth = totalAssets - totalLiabilities;
  const { days, dailyRecurringNet, dailyRecurringIncome, dailyRecurringExpense } = buildDailyTimeline(recurring, expenses, incomes, netWorth);
  const todayData = days.find(d => d.isToday);
  const monthlyRecIncome = recurring.filter(r => r.type === "income").reduce((a, r) => a + (r.frequency === "monthly" ? r.amount : r.frequency === "yearly" ? r.amount / 12 : r.amount * 4.33), 0);
  const monthlyRecExpense = recurring.filter(r => r.type === "expense").reduce((a, r) => a + (r.frequency === "monthly" ? r.amount : r.frequency === "yearly" ? r.amount / 12 : r.amount * 4.33), 0);

  const closeModal = () => { setModal(null); setEditItem(null); };
  const saveExpense = (data) => { if (editItem) setExpenses(p => p.map(e => e.id === editItem.id ? { ...editItem, ...data } : e)); else setExpenses(p => [{ id: uid(), created_at: new Date().toISOString(), ...data }, ...p]); closeModal(); };
  const saveIncome = (data) => { if (editItem) setIncomes(p => p.map(i => i.id === editItem.id ? { ...editItem, ...data } : i)); else setIncomes(p => [{ id: uid(), created_at: new Date().toISOString(), ...data }, ...p]); closeModal(); };
  const saveRecurring = (data) => { if (editItem) setRecurring(p => p.map(r => r.id === editItem.id ? { ...editItem, ...data } : r)); else setRecurring(p => [...p, { id: uid(), ...data }]); closeModal(); };
  const saveAsset = (data) => { if (editItem) setAssets(p => p.map(a => a.id === editItem.id ? { ...editItem, ...data } : a)); else setAssets(p => [...p, { id: uid(), ...data }]); closeModal(); };
  const saveLiability = (data) => { if (editItem) setLiabilities(p => p.map(l => l.id === editItem.id ? { ...editItem, ...data } : l)); else setLiabilities(p => [...p, { id: uid(), ...data }]); closeModal(); };

  const card = { background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 18, padding: 18, marginBottom: 12 };
  const sectionHead = { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 };
  const itemRow = { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "13px 0", borderBottom: "1px solid rgba(255,255,255,0.05)" };
  const pill = (c) => ({ background: c + "18", color: c, fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 99, textTransform: "capitalize", display: "inline-block" });
  const editBtn = { background: "rgba(255,255,255,0.05)", border: "none", color: "rgba(255,255,255,0.4)", fontSize: 12, padding: "6px 12px", borderRadius: 8, cursor: "pointer", fontFamily: "inherit", WebkitTapHighlightColor: "transparent" };
  const delBtn = { background: "rgba(239,68,68,0.1)", border: "none", color: "#ef4444", fontSize: 12, padding: "6px 12px", borderRadius: 8, cursor: "pointer", fontFamily: "inherit", WebkitTapHighlightColor: "transparent" };

  const Home = () => {
    const catTotals = CATEGORIES.map(cat => ({ cat, total: expenses.filter(e => e.category === cat).reduce((a, e) => a + e.amount, 0) })).filter(c => c.total > 0).sort((a, b) => b.total - a.total);
    const totalExp = expenses.reduce((a, e) => a + e.amount, 0);
    return (
      <div>
        <div style={{ paddingTop: 20, paddingBottom: 24 }}>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>Net Worth</div>
          <div style={{ fontSize: 50, fontWeight: 900, color: "#fff", letterSpacing: "-2px", lineHeight: 1 }}>{fmt(netWorth)}</div>
          <div style={{ display: "flex", gap: 16, marginTop: 10 }}>
            <div style={{ fontSize: 13, color: "#34d399" }}>↑ {fmt(totalAssets)} assets</div>
            <div style={{ fontSize: 13, color: "#f87171" }}>↓ {fmt(totalLiabilities)} liabilities</div>
          </div>
        </div>
        {todayData && (
          <div style={{ background: "linear-gradient(135deg, rgba(139,92,246,0.15), rgba(59,130,246,0.08))", border: "1px solid rgba(139,92,246,0.25)", borderRadius: 18, padding: 18, marginBottom: 12 }}>
            <div style={{ fontSize: 11, color: "#a78bfa", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 12 }}>Today's Pulse</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              <div><div style={{ fontSize: 10, color: "rgba(255,255,255,0.35)", marginBottom: 4 }}>Daily in</div><div style={{ fontSize: 17, fontWeight: 800, color: "#34d399" }}>+{fmt(dailyRecurringIncome, 2)}</div></div>
              <div><div style={{ fontSize: 10, color: "rgba(255,255,255,0.35)", marginBottom: 4 }}>Daily out</div><div style={{ fontSize: 17, fontWeight: 800, color: "#f87171" }}>−{fmt(dailyRecurringExpense, 2)}</div></div>
              <div><div style={{ fontSize: 10, color: "rgba(255,255,255,0.35)", marginBottom: 4 }}>Net/day</div><div style={{ fontSize: 17, fontWeight: 800, color: dailyRecurringNet >= 0 ? "#34d399" : "#f87171" }}>{dailyRecurringNet >= 0 ? "+" : ""}{fmt(dailyRecurringNet, 2)}</div></div>
            </div>
          </div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
          {[{ label: "Monthly in", val: monthlyRecIncome, color: "#34d399", sign: "+" }, { label: "Monthly out", val: monthlyRecExpense, color: "#f87171", sign: "−" }, { label: "Monthly net", val: monthlyRecIncome - monthlyRecExpense, color: (monthlyRecIncome - monthlyRecExpense) >= 0 ? "#34d399" : "#f87171", sign: (monthlyRecIncome - monthlyRecExpense) >= 0 ? "+" : "" }, { label: "Annual net", val: (monthlyRecIncome - monthlyRecExpense) * 12, color: (monthlyRecIncome - monthlyRecExpense) >= 0 ? "#34d399" : "#f87171", sign: "" }].map(({ label, val, color, sign }) => (
            <div key={label} style={{ ...card, margin: 0, padding: 16 }}>
              <div style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", marginBottom: 6 }}>{label}</div>
              <div style={{ fontSize: 19, fontWeight: 800, color }}>{sign}{fmt(Math.abs(val))}</div>
            </div>
          ))}
        </div>
        {catTotals.length > 0 && <div style={card}>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 14 }}>Spending Breakdown</div>
          {catTotals.map(({ cat, total }) => (
            <div key={cat} style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 5 }}><span style={{ color: CAT_COLOR[cat], fontWeight: 600, textTransform: "capitalize" }}>{cat}</span><span style={{ color: "rgba(255,255,255,0.6)" }}>{fmt(total)}</span></div>
              <div style={{ background: "rgba(255,255,255,0.06)", borderRadius: 99, height: 4 }}><div style={{ width: (total / totalExp * 100) + "%", background: CAT_COLOR[cat], borderRadius: 99, height: 4 }} /></div>
            </div>
          ))}
        </div>}
      </div>
    );
  };

  const NetWorth = () => {
    const ItemList = ({ items, color, onEdit, onDelete }) => items.map((item, idx) => (
      <div key={item.id} style={{ ...itemRow, ...(idx === items.length - 1 ? { borderBottom: "none" } : {}) }}>
        <div style={{ flex: 1 }}><div style={{ fontSize: 14, fontWeight: 600, color: "#fff" }}>{item.name}</div><div style={{ marginTop: 3 }}><span style={pill(color)}>{item.type}</span></div></div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
          <span style={{ fontWeight: 800, color, fontSize: 15 }}>{fmt(item.value)}</span>
          <button onClick={() => onEdit(item)} style={editBtn}>Edit</button>
          <button onClick={() => onDelete(item.id)} style={delBtn}>✕</button>
        </div>
      </div>
    ));
    return (
      <div>
        <div style={{ paddingTop: 20, paddingBottom: 20 }}>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>Net Worth</div>
          <div style={{ fontSize: 48, fontWeight: 900, color: "#fff", letterSpacing: "-2px", lineHeight: 1 }}>{fmt(netWorth)}</div>
        </div>
        <div style={{ ...card, padding: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
            <div><div style={{ fontSize: 11, color: "#34d399", fontWeight: 700, marginBottom: 4 }}>ASSETS</div><div style={{ fontSize: 20, fontWeight: 800, color: "#34d399" }}>{fmt(totalAssets)}</div></div>
            <div style={{ textAlign: "right" }}><div style={{ fontSize: 11, color: "#f87171", fontWeight: 700, marginBottom: 4 }}>LIABILITIES</div><div style={{ fontSize: 20, fontWeight: 800, color: "#f87171" }}>{fmt(totalLiabilities)}</div></div>
          </div>
          {totalAssets > 0 && <div style={{ display: "flex", borderRadius: 99, overflow: "hidden", height: 6, background: "rgba(255,255,255,0.05)" }}>
            <div style={{ width: (totalAssets / (totalAssets + totalLiabilities) * 100) + "%", background: "#34d399" }} />
            <div style={{ flex: 1, background: "#f87171" }} />
          </div>}
        </div>
        <div style={sectionHead}><div style={{ fontSize: 13, fontWeight: 700, color: "#34d399", textTransform: "uppercase", letterSpacing: "0.08em" }}>Assets</div><Btn small onClick={() => setModal("asset")}>+ Add</Btn></div>
        {assets.length === 0 ? <div style={{ ...card, textAlign: "center", color: "rgba(255,255,255,0.2)", padding: "28px 0" }}>No assets yet</div> : <div style={card}><ItemList items={assets} color="#34d399" onEdit={item => { setEditItem(item); setModal("asset"); }} onDelete={id => setAssets(p => p.filter(a => a.id !== id))} /></div>}
        <div style={sectionHead}><div style={{ fontSize: 13, fontWeight: 700, color: "#f87171", textTransform: "uppercase", letterSpacing: "0.08em" }}>Liabilities</div><Btn small onClick={() => setModal("liability")}>+ Add</Btn></div>
        {liabilities.length === 0 ? <div style={{ ...card, textAlign: "center", color: "rgba(255,255,255,0.2)", padding: "28px 0" }}>No liabilities yet</div> : <div style={card}><ItemList items={liabilities} color="#f87171" onEdit={item => { setEditItem(item); setModal("liability"); }} onDelete={id => setLiabilities(p => p.filter(l => l.id !== id))} /></div>}
      </div>
    );
  };

  const Timeline = () => (
    <div>
      <div style={{ paddingTop: 20, marginBottom: 20 }}>
        <div style={{ fontSize: 24, fontWeight: 900, color: "#fff", letterSpacing: "-0.5px" }}>Daily Movement</div>
        <div style={{ fontSize: 13, color: "rgba(255,255,255,0.3)", marginTop: 4 }}>All recurring spread daily · tap a day to explore</div>
      </div>
      <div style={card}>
        <div style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 14 }}>Daily Rates</div>
        {recurring.map((r, idx) => (
          <div key={r.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: idx < recurring.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none" }}>
            <div><div style={{ fontSize: 13, color: "rgba(255,255,255,0.8)", fontWeight: 600 }}>{r.name}</div><div style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", marginTop: 1, textTransform: "capitalize" }}>{r.frequency}</div></div>
            <div style={{ textAlign: "right" }}><div style={{ fontSize: 13, fontWeight: 700, color: r.type === "income" ? "#34d399" : "#f87171" }}>{r.type === "income" ? "+" : "−"}{fmt(toDailyRate(r), 2)}/day</div><div style={{ fontSize: 11, color: "rgba(255,255,255,0.3)" }}>{fmt(r.amount)}/{r.frequency === "monthly" ? "mo" : r.frequency === "yearly" ? "yr" : "wk"}</div></div>
          </div>
        ))}
        <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 12, marginTop: 4, borderTop: "1px solid rgba(255,255,255,0.07)" }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.5)" }}>Net / day</span>
          <span style={{ fontSize: 16, fontWeight: 900, color: dailyRecurringNet >= 0 ? "#34d399" : "#f87171" }}>{dailyRecurringNet >= 0 ? "+" : ""}{fmt(dailyRecurringNet, 2)}</span>
        </div>
      </div>
      <div style={card}>
        <div style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 14 }}>60-Day View · 30 past → 30 future</div>
        <DailyTimeline days={days} dailyRecurringNet={dailyRecurringNet} />
      </div>
    </div>
  );

  const Expenses = () => (
    <div>
      <div style={{ ...sectionHead, paddingTop: 20 }}><div style={{ fontSize: 24, fontWeight: 900, color: "#fff", letterSpacing: "-0.5px" }}>Expenses</div><Btn small onClick={() => setModal("expense")}>+ Add</Btn></div>
      <div style={card}>
        {expenses.length === 0 && <div style={{ textAlign: "center", color: "rgba(255,255,255,0.2)", padding: "32px 0" }}>No expenses yet</div>}
        {[...expenses].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map((e, idx) => (
          <div key={e.id} style={{ ...itemRow, ...(idx === expenses.length - 1 ? { borderBottom: "none" } : {}) }}>
            <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 14, fontWeight: 600, color: "#fff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.description}</div><div style={{ fontSize: 12, color: "rgba(255,255,255,0.3)", marginTop: 3 }}>{fmtDate(e.created_at)} · <span style={pill(CAT_COLOR[e.category])}>{e.category}</span></div></div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}><span style={{ fontWeight: 800, color: "#f87171", fontSize: 15 }}>{fmt(e.amount)}</span><button onClick={() => { setEditItem(e); setModal("expense"); }} style={editBtn}>Edit</button><button onClick={() => setExpenses(p => p.filter(x => x.id !== e.id))} style={delBtn}>✕</button></div>
          </div>
        ))}
      </div>
    </div>
  );

  const Income = () => (
    <div>
      <div style={{ ...sectionHead, paddingTop: 20 }}><div style={{ fontSize: 24, fontWeight: 900, color: "#fff", letterSpacing: "-0.5px" }}>Income</div><Btn small onClick={() => setModal("income")}>+ Add</Btn></div>
      <div style={card}>
        {incomes.length === 0 && <div style={{ textAlign: "center", color: "rgba(255,255,255,0.2)", padding: "32px 0" }}>No income entries yet</div>}
        {[...incomes].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map((i, idx) => (
          <div key={i.id} style={{ ...itemRow, ...(idx === incomes.length - 1 ? { borderBottom: "none" } : {}) }}>
            <div style={{ flex: 1 }}><div style={{ fontSize: 14, fontWeight: 600, color: "#fff" }}>{i.name}</div><div style={{ fontSize: 12, color: "rgba(255,255,255,0.3)", marginTop: 3 }}>{fmtDate(i.created_at)}</div></div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}><span style={{ fontWeight: 800, color: "#34d399", fontSize: 15 }}>{fmt(i.amount)}</span><button onClick={() => { setEditItem(i); setModal("income"); }} style={editBtn}>Edit</button><button onClick={() => setIncomes(p => p.filter(x => x.id !== i.id))} style={delBtn}>✕</button></div>
          </div>
        ))}
      </div>
    </div>
  );

  const Recurring = () => {
    const recIncome = recurring.filter(r => r.type === "income");
    const recExpense = recurring.filter(r => r.type === "expense");
    const Section = ({ title, items, color }) => (
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 11, color, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>{title}</div>
        <div style={card}>
          {items.length === 0 && <div style={{ color: "rgba(255,255,255,0.2)", padding: "16px 0", fontSize: 13 }}>None yet</div>}
          {items.map((r, idx) => (
            <div key={r.id} style={{ ...itemRow, ...(idx === items.length - 1 ? { borderBottom: "none" } : {}) }}>
              <div style={{ flex: 1 }}><div style={{ fontSize: 14, fontWeight: 600, color: "#fff" }}>{r.name}</div><div style={{ fontSize: 12, color: "rgba(255,255,255,0.3)", marginTop: 3 }}><span style={pill("#6366f1")}>{r.frequency}</span></div></div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                <div style={{ textAlign: "right" }}><div style={{ fontWeight: 800, color, fontSize: 14 }}>{fmt(r.amount)}</div><div style={{ fontSize: 11, color: "rgba(255,255,255,0.3)" }}>{fmt(toDailyRate(r), 2)}/day</div></div>
                <button onClick={() => { setEditItem(r); setModal("recurring"); }} style={editBtn}>Edit</button>
                <button onClick={() => setRecurring(p => p.filter(x => x.id !== r.id))} style={delBtn}>✕</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
    return (
      <div>
        <div style={{ ...sectionHead, paddingTop: 20 }}><div style={{ fontSize: 24, fontWeight: 900, color: "#fff", letterSpacing: "-0.5px" }}>Recurring</div><Btn small onClick={() => setModal("recurring")}>+ Add</Btn></div>
        <Section title="Income" items={recIncome} color="#34d399" />
        <Section title="Expenses" items={recExpense} color="#f87171" />
      </div>
    );
  };

  const TABS = [
    { id: "home", icon: "◈", label: "Home" },
    { id: "networth", icon: "⬡", label: "Worth" },
    { id: "timeline", icon: "⟿", label: "Daily" },
    { id: "expenses", icon: "↓", label: "Expenses" },
    { id: "income", icon: "↑", label: "Income" },
    { id: "recurring", icon: "↻", label: "Recurring" },
  ];

  return (
    <div style={{ background: "#0a0a12", minHeight: "100vh", minHeight: "100dvh", fontFamily: "-apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif", color: "#fff", paddingBottom: "calc(72px + env(safe-area-inset-bottom))" }}>
      <div style={{ maxWidth: 560, margin: "0 auto", padding: "0 16px", paddingTop: "env(safe-area-inset-top)" }}>
        {tab === "home" && <Home />}
        {tab === "networth" && <NetWorth />}
        {tab === "timeline" && <Timeline />}
        {tab === "expenses" && <Expenses />}
        {tab === "income" && <Income />}
        {tab === "recurring" && <Recurring />}
      </div>
      <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "rgba(10,10,18,0.95)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)", borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: 10, paddingBottom: "calc(12px + env(safe-area-inset-bottom))", zIndex: 50 }}>
        <div style={{ display: "flex", justifyContent: "space-around", maxWidth: 560, margin: "0 auto" }}>
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} style={{ background: "none", border: "none", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: "2px 10px", fontFamily: "inherit", WebkitTapHighlightColor: "transparent" }}>
              <div style={{ fontSize: 16, color: tab === t.id ? "#8b5cf6" : "rgba(255,255,255,0.22)" }}>{t.icon}</div>
              <div style={{ fontSize: 9, fontWeight: 700, color: tab === t.id ? "#8b5cf6" : "rgba(255,255,255,0.22)", textTransform: "uppercase", letterSpacing: "0.06em" }}>{t.label}</div>
            </button>
          ))}
        </div>
      </div>
      {modal === "expense" && <Modal title={editItem ? "Edit Expense" : "Add Expense"} onClose={closeModal}><ExpenseForm initial={editItem} onSave={saveExpense} onClose={closeModal} /></Modal>}
      {modal === "income" && <Modal title={editItem ? "Edit Income" : "Add Income"} onClose={closeModal}><IncomeForm initial={editItem} onSave={saveIncome} onClose={closeModal} /></Modal>}
      {modal === "recurring" && <Modal title={editItem ? "Edit Recurring" : "Add Recurring"} onClose={closeModal}><RecurringForm initial={editItem} onSave={saveRecurring} onClose={closeModal} /></Modal>}
      {modal === "asset" && <Modal title={editItem ? "Edit Asset" : "Add Asset"} onClose={closeModal}><AssetForm initial={editItem} onSave={saveAsset} onClose={closeModal} /></Modal>}
      {modal === "liability" && <Modal title={editItem ? "Edit Liability" : "Add Liability"} onClose={closeModal}><LiabilityForm initial={editItem} onSave={saveLiability} onClose={closeModal} /></Modal>}
    </div>
  );
}
