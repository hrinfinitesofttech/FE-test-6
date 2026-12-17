import { downloadCsv } from '../../shared/listKit';

export const BASE = '/hr/wage-sheet';

export const rupees = (n: any) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
/** 9.5 hours -> "9:30" */
export const hm = (hours: any) => {
  const total = Math.round(Number(hours || 0) * 60);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};
export const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
export const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', weekday: 'short' });
export const thisMonth = () => new Date().toLocaleDateString('en-CA').slice(0, 7);

const COLUMNS: [string, (r: any) => string | number][] = [
  ['Employee', (r) => r.name], ['Department', (r) => r.department], ['Rate / day', (r) => r.dailyRate],
  ['Rate / hour', (r) => r.hourRate], ['Days', (r) => r.presentDays], ['Normal hours', (r) => hm(r.normalHours)],
  ['OT hours', (r) => hm(r.otHours)], ['Total hours', (r) => hm(r.totalHours)], ['Normal pay', (r) => r.normalPay],
  ['OT pay', (r) => r.otPay], ['Total salary', (r) => r.gross], ['Kharchi', (r) => r.kharchi], ['Other deduction', (r) => r.deduction],
  ['Addition', (r) => r.addition], ['Previous balance', (r) => r.carried], ['To pay', (r) => r.net],
];

export function exportSheet(month: string, rows: any[]) {
  downloadCsv(`wage_sheet_${month}.csv`, [
    [...COLUMNS.map((c) => c[0]), 'Paid'],
    ...rows.map((r) => [...COLUMNS.map((c) => c[1](r)), r.paid ? `${r.paid.amount} (${r.paid.mode} ${r.paid.date})` : '']),
  ]);
}

const esc = (v: any) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

function printPage(title: string, body: string, landscape = false) {
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.write(`<!doctype html><title>${esc(title)}</title><style>
    @page{size:A4 ${landscape ? 'landscape' : 'portrait'};margin:10mm}
    body{font:11px Arial,sans-serif;color:#111;margin:0}h2{margin:0 0 2px;font-size:16px}p{margin:0 0 8px}
    table{width:100%;border-collapse:collapse;margin-bottom:10px}th,td{border:1px solid #888;padding:3px 5px;text-align:left}
    th{background:#eee}.n{text-align:right;white-space:nowrap}.sign{margin-top:36px;display:flex;justify-content:space-between}
    .logo{height:14mm;width:auto;display:block;margin-bottom:4px}
  </style><img class="logo" src="${window.location.origin}/login/uma-logo.png" alt="UMA Techno Fab" /><h2>UMA TECHNO FAB</h2>${body}<script>window.onload=()=>window.print()</script>`);
  w.document.close();
  return true;
}

export function printSheet(month: string, rows: any[]) {
  const total = (key: string) => rows.reduce((s, r) => s + Number(r[key] || 0), 0);
  const line = (r: any, i: number) => `<tr><td>${i + 1}</td><td>${esc(r.name)}</td><td class="n">${r.dailyRate}</td><td class="n">${r.presentDays}</td>
    <td class="n">${hm(r.normalHours)}</td><td class="n">${hm(r.otHours)}</td><td class="n">${hm(r.totalHours)}</td><td class="n">${rupees(r.gross)}</td>
    <td class="n">${rupees(r.kharchi)}</td><td class="n">${rupees(r.addition - r.deduction + r.carried)}</td><td class="n"><b>${rupees(r.paid ? r.paid.amount : Math.max(0, r.net))}</b></td><td style="width:90px"></td></tr>`;
  return printPage(`Wage sheet ${month}`, `<p>Wage sheet — ${esc(monthName(month))}</p><table><tr><th>#</th><th>Employee</th><th>Rate/day</th><th>Days</th>
    <th>Normal hrs</th><th>OT hrs</th><th>Total hrs</th><th>Salary</th><th>Kharchi</th><th>Other +/-</th><th>To pay</th><th>Signature</th></tr>
    ${rows.map(line).join('')}<tr><th colspan="4">Total</th><th class="n">${hm(total('normalHours'))}</th><th class="n">${hm(total('otHours'))}</th>
    <th class="n">${hm(total('totalHours'))}</th><th class="n">${rupees(total('gross'))}</th><th class="n">${rupees(total('kharchi'))}</th><th></th>
    <th class="n">${rupees(rows.reduce((s, r) => s + (r.paid ? r.paid.amount : Math.max(0, r.net)), 0))}</th><th></th></tr></table>`, true);
}

export function printSlip(month: string, r: any) {
  const money = [
    [`Normal time ${hm(r.normalHours)}`, r.normalPay], [`Overtime ${hm(r.otHours)}`, r.otPay], ['Total salary', r.gross],
    ['Less: kharchi', r.kharchi], ['Less: other deduction', r.deduction], ['Add: other', r.addition], ['Previous balance', r.carried],
  ];
  return printPage(`Salary slip ${r.name} ${month}`, `<p>Salary slip — ${esc(monthName(month))}</p>
    <p><b>${esc(r.name)}</b> ${esc(r.department)} · ${rupees(r.dailyRate)} per day (${rupees(r.hourRate)} per hour) · ${r.presentDays} days</p>
    <table><tr><th>Date</th><th>IN</th><th>OUT</th><th>Normal</th><th>OT</th><th>Amount</th></tr>
    ${(r.days || []).map((d: any) => `<tr><td>${esc(shortDate(d.date))}</td><td>${esc(d.checkIn)}</td><td>${esc(d.checkOut)}</td><td class="n">${hm(d.normalHours)}</td><td class="n">${hm(d.otHours)}</td><td class="n">${rupees(d.amount)}</td></tr>`).join('')}</table>
    <table>${money.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${rupees(v)}</td></tr>`).join('')}
    <tr><th>${r.paid ? `Paid (${esc(r.paid.mode)}, ${esc(r.paid.date)})` : 'To pay'}</th><th class="n">${rupees(r.paid ? r.paid.amount : r.net)}</th></tr></table>
    <div class="sign"><span>Employee signature</span><span>Authorised signature</span></div>`);
}
