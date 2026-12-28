type SummaryRow = {
  number: string;
  recipient: string;
  purpose: string;
  project: string;
  director: string;
  amount: string;
  status: string;
};

const htmlEntities: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => htmlEntities[character]!);
}

/** Browser print preserves Unicode names and supports Save as PDF without adding a font dependency. */
export function printBulkVoucherSummary(title: string, rows: SummaryRow[]) {
  const popup = window.open("", "_blank", "width=1100,height=800");
  if (!popup) {
    throw new Error("Allow the summary window to open, then try again.");
  }

  popup.opener = null;

  const headers = [
    "PV number",
    "Pay to / purpose",
    "Project",
    "Director",
    "Amount",
    "Status",
  ]
    .map((label) => `<th>${label}</th>`)
    .join("");

  const bodyRows = rows
    .map(
      (row) =>
        `<tr><td>${escapeHtml(row.number)}</td><td>${escapeHtml(row.recipient)}<small>${escapeHtml(row.purpose)}</small></td><td>${escapeHtml(row.project)}</td><td>${escapeHtml(row.director)}</td><td>${escapeHtml(row.amount)}</td><td>${escapeHtml(row.status)}</td></tr>`,
    )
    .join("");

  popup.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>body{font:12px Arial,sans-serif;color:#203f68;margin:30px}h1{font-size:22px}table{border-collapse:collapse;width:100%}th,td{padding:10px;text-align:left;border-bottom:1px solid #dce5f1;vertical-align:top;overflow-wrap:anywhere}th{background:#f3f6fa;font-size:10px}small{display:block;color:#70829d;margin-top:4px}@page{size:A4 landscape;margin:12mm}</style></head><body><h1>${escapeHtml(title)}</h1><p>Submission summary from Estuary. This confirms submission, not payment completion.</p><table><thead><tr>${headers}</tr></thead><tbody>${bodyRows}</tbody></table></body></html>`,
  );
  popup.document.close();
  popup.focus();
  popup.setTimeout(() => popup.print(), 150);
}