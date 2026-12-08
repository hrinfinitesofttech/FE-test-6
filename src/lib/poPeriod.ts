/**
 * Start and end date of a customer PO. They are kept as two lines of the PO's remarks, which every server version
 * stores, so they work without a database change.
 */
const LINE = /^(Start|End) Date: (\d{4}-\d{2}-\d{2})\s*$/;

export function readPeriod(remarks?: string): { startDate: string; endDate: string; remarks: string } {
  let startDate = '';
  let endDate = '';
  const rest: string[] = [];
  for (const line of String(remarks || '').split('\n')) {
    const found = line.trim().match(LINE);
    if (!found) rest.push(line);
    else if (found[1] === 'Start') startDate = found[2];
    else endDate = found[2];
  }
  return { startDate, endDate, remarks: rest.join('\n').trim() };
}

export function withPeriod(remarks: string, startDate: string, endDate: string): string {
  return [startDate && `Start Date: ${startDate}`, endDate && `End Date: ${endDate}`, readPeriod(remarks).remarks]
    .filter(Boolean)
    .join('\n');
}
