import React from 'react';

/** "Design [STG-01] (1d)" or "Acme — PRJ-1 · SS Tank" is shown as a name with a smaller second line. */
export function splitOption(label: string): [string, string] {
  const tag = label.match(/^(.+?)\s*((?:\[[^\]]+\])(?:\s*\([^)]*\))?)$/);
  if (tag) return [tag[1], tag[2].replace(/[[\]()]/g, ' ').trim().replace(/\s{2,}/g, ' • ')];
  const parts = label.split(/\s+(?:—|·|•|\|)\s+/);
  return parts.length > 1 ? [parts[0], parts.slice(1).join(' • ')] : [label, ''];
}

/** The two lines of one row in every dropdown of the ERP. */
export function OptionText({ label, description }: { label: string; description?: string }) {
  const [main, sub] = description ? [label, description] : splitOption(label);
  return (
    <span className="min-w-0 flex-1">
      <span className="erp-dd-main">{main}</span>
      {sub && <span className="erp-dd-sub">{sub}</span>}
    </span>
  );
}
