// The kit's own texts, made safe for the agent that asked. Some of them tell a person how to force a
// release, tick without a check, or accept a changed check, or name one client's slash command.
// Those pieces are taken out; every other word stays the kit's (constitution P4, spec 008 R8 and R14).

/** In plain text, anything that names a workaround or a slash command. */
const WORKAROUND = /\/jsdd:|--force|--manual|--accept|\bjsdd freeze\b/;
/** Split points: line ends, `; `, `, or ` and `, then `, with each backtick span kept in one piece. */
const SEPARATOR = /^(\n|; |, (or|then) )$/;
const TOKENS = /`[^`\n]*`|\n|; |, (?:or|then) |[^]/g;

/** A backtick span counts only when it is a kit command: any other is the project's own. */
function showsWorkaround(piece: string): boolean {
  const spans = piece.match(/`[^`\n]*`/g) ?? [];
  return WORKAROUND.test(piece.replace(/`[^`\n]*`/g, '``')) || spans.some((s) => /^`(jsdd |\/jsdd:)/.test(s) && WORKAROUND.test(s));
}

/** One kit text without the pieces that show a way around a rule. Empty when nothing is left. */
export function safeText(text: string): string {
  const pieces: Array<{ before: string; text: string }> = [{ before: '', text: '' }];
  for (const token of text.match(TOKENS) ?? []) {
    if (SEPARATOR.test(token)) pieces.push({ before: token, text: '' });
    else pieces[pieces.length - 1].text += token;
  }
  const kept = pieces.filter((p) => !showsWorkaround(p.text));
  return kept.map((p, i) => (i === 0 ? p.text : p.before + p.text)).join('').trimEnd();
}

/** A kit document with safe errors and warnings. `data` is the project's own content, and stays. */
export function safeDocument(document: Record<string, unknown>): Record<string, unknown> {
  const safe = { ...document };
  if (Array.isArray(document.warnings)) {
    safe.warnings = document.warnings.map((w: unknown) => (typeof w === 'string' ? safeText(w) : w)).filter((w) => w !== '');
  }
  if (Array.isArray(document.errors)) {
    safe.errors = document.errors.map((e: unknown) => {
      const message = (e as { message?: unknown } | null)?.message;
      return typeof message === 'string' ? { ...(e as object), message: safeText(message) || 'refused by the kit' } : e;
    });
  }
  return safe;
}
