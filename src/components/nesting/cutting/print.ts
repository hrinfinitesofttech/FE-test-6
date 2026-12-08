const esc = (v: any) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

/** Delivery challan of external job work, in a print window. */
export function printChallan(d: any, job: any) {
  const rows = [
    ...d.lines.map((l: any) => [l.partName, l.drawingNumber || '-', `${l.qty} pcs`]),
    ...d.materialReturned.map((m: any) => [`Your material returned: ${m.sheetNo}`, m.size, `${m.qty} pcs (${m.weightKg} kg)`]),
  ];
  const win = window.open('', '_blank', 'width=800,height=900');
  if (!win) return;
  win.document.write(`<!doctype html><title>${esc(d.number)}</title>
  <style>body{font:13px Arial;margin:32px;color:#111}h1{margin:0;font-size:20px}table{width:100%;border-collapse:collapse;margin-top:16px}
  th,td{border:1px solid #555;padding:6px 8px;text-align:left}.row{display:flex;justify-content:space-between;margin-top:12px;gap:24px}
  .sign{margin-top:70px;display:flex;justify-content:space-between}</style>
  <h1>UMA Techno Fab</h1><div>Delivery Challan — Cutting Job Work</div>
  <div class="row"><div><b>To:</b> ${esc(job.party)}<br>${esc(job.address)}<br>${job.gstin ? `GSTIN: ${esc(job.gstin)}` : ''}</div>
  <div><b>Challan:</b> ${esc(d.number)}<br><b>Date:</b> ${esc(String(d.date).split('-').reverse().join('-'))}<br><b>Job:</b> ${esc(job.number)}<br>${d.vehicleNo ? `<b>Vehicle:</b> ${esc(d.vehicleNo)}` : ''}</div></div>
  <table><tr><th>#</th><th>Description</th><th>Drawing / size</th><th>Quantity</th></tr>
  ${rows.map((r, i) => `<tr><td>${i + 1}</td>${r.map((c: any) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>
  ${d.remarks ? `<p>${esc(d.remarks)}</p>` : ''}
  <div class="sign"><div>Receiver's signature<br>${esc(d.receivedBy)}</div><div>For UMA Techno Fab<br>${esc(d.issuedBy)}</div></div>`);
  win.document.close();
  win.focus();
  win.print();
}
