// The bundled kit's skills, served through the SDK's Skills extension (FR-SKL-01..03, NFR-SEC-01).
// Loading is strict: any skill the catalog can't serve is an error, and the server doesn't start.
import { join } from 'node:path';
import type { SkillCatalog } from '@modelcontextprotocol/server/ext/skills';
import { loadSkills } from '@modelcontextprotocol/server/ext/skills/node';

export type SkillsLoad = { ok: true; catalog: SkillCatalog } | { ok: false; message: string };

/** Load `<kit>/skills` as a catalog with `skill://jsdd/<skill>/<path>` URIs. */
export async function loadBundledSkills(kit: string): Promise<SkillsLoad> {
  try {
    const catalog = await loadSkills(join(kit, 'skills'), {
      prefix: 'jsdd',
      strict: true,
      // stdout carries only JSON-RPC, so warnings go to stderr.
      onWarning: (w) => process.stderr.write(`jsdd-mcp: skill warning: ${w.path}: ${w.message}\n`),
    });
    return { ok: true, catalog };
  } catch (e) {
    // Under strict loading nothing is skipped, so the SDK's "(skill skipped)" note would mislead.
    const reason = (e as Error).message.replaceAll(' (skill skipped)', '').replace(/\.?\s*$/, '');
    return {
      ok: false,
      message: `jsdd-mcp: a bundled skill can't be served: ${reason}. Reinstall jsdd-mcp, or rebuild it with npm run build.`,
    };
  }
}
