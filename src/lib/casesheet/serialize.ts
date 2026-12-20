// Serializers (SPEC §8.1): WhatsApp text and print HTML, plus a parser for the preview.
import type { CaseSheetModel, Line, PrintTable } from './types';

const waLine = (l: Line) =>
  l.map((s) => (s.bold ? `*${s.text}*` : s.strike ? `~${s.text}~` : s.text)).join('');

/** Blocks separated by one blank line; table style as a triple-backtick block. */
export function toWhatsApp(model: CaseSheetModel): string {
  return model.blocks
    .map((b) =>
      b.kind === 'lines'
        ? b.lines.map(waLine).join('\n')
        : `${waLine(b.title)}\n\`\`\`\n${b.rows.join('\n')}\n\`\`\``,
    )
    .join('\n\n');
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const htmlLine = (l: Line) =>
  l
    .map((s) => {
      const t = escapeHtml(s.text);
      return s.bold ? `<strong>${t}</strong>` : s.strike ? `<s>${t}</s>` : t;
    })
    .join('');

function tableHtml(t: PrintTable): string {
  const head = t.head.map((h) => `<th scope="col">${escapeHtml(h)}</th>`).join('');
  const rows = t.rows
    .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`)
    .join('');
  return `<table class="hourly"><caption>Hourly observations</caption><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
}

/** Print / PDF body: every block as a paragraph, then the full hourly table. */
export function toPrintHtml(model: CaseSheetModel): string {
  const blocks = model.blocks
    .map((b) =>
      b.kind === 'lines'
        ? `<p>${b.lines.map(htmlLine).join('<br>')}</p>`
        : `<p>${htmlLine(b.title)}</p><pre>${escapeHtml(b.rows.join('\n'))}</pre>`,
    )
    .join('');
  return `<article class="caseSheet">${blocks}${model.printTable ? tableHtml(model.printTable) : ''}</article>`;
}

export type WaToken =
  { kind: 'text'; text: string; bold?: boolean; strike?: boolean } | { kind: 'mono'; text: string };

/**
 * Splits WhatsApp text into styled runs for the on-screen preview: ```mono```, *bold*,
 * ~strike~ (markers must hug non-space text, as in WhatsApp).
 */
export function parseWhatsApp(text: string): WaToken[] {
  const out: WaToken[] = [];
  const parts = text.split(/```\n?([\s\S]*?)\n?```/);
  parts.forEach((part, i) => {
    if (i % 2 === 1) {
      out.push({ kind: 'mono', text: part });
      return;
    }
    const re = /\*(\S(?:[^*\n]*\S)?)\*|~(\S(?:[^~\n]*\S)?)~/g;
    let last = 0;
    for (let m = re.exec(part); m; m = re.exec(part)) {
      if (m.index > last) out.push({ kind: 'text', text: part.slice(last, m.index) });
      if (m[1] !== undefined) out.push({ kind: 'text', text: m[1], bold: true });
      else out.push({ kind: 'text', text: m[2]!, strike: true });
      last = m.index + m[0].length;
    }
    if (last < part.length) out.push({ kind: 'text', text: part.slice(last) });
  });
  return out;
}
