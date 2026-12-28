// The bundled kit's skills, served through the SDK's Skills extension (FR-SKL-01..03, NFR-SEC-01).
// Loading is strict: any skill the catalog can't serve is an error, and the server doesn't start.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { SkillCatalog } from '@modelcontextprotocol/server/ext/skills';
import { loadSkills } from '@modelcontextprotocol/server/ext/skills/node';

export type SkillsLoad = { ok: true; catalog: SkillCatalog } | { ok: false; message: string };

const PREFIX = 'jsdd';

/**
 * What the SDK's strict loading doesn't report: it takes only a folder holding a SKILL.md for a
 * skill, so any other folder is left out silently. Undefined when every folder is served.
 */
function unservedProblem(skillsDir: string, catalog: SkillCatalog): string | undefined {
  const served = new Set(catalog.entries.map((e) => e.uri));
  const unserved = readdirSync(skillsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.')) // the SDK leaves out dot names too
    .map((d) => d.name)
    .filter((name) => !served.has(`skill://${PREFIX}/${encodeURIComponent(name)}/SKILL.md`));
  if (unserved.length) return unserved.map((name) => `${name}: no SKILL.md is served from this folder`).join('; ');
  return served.size === 0 ? 'no skills found in the bundled kit' : undefined;
}

function refusal(reason: string): SkillsLoad {
  return {
    ok: false,
    message: `jsdd-mcp: a bundled skill can't be served: ${reason}. Reinstall jsdd-mcp, or rebuild it with npm run build.`,
  };
}

/** Load `<kit>/skills` as a catalog with `skill://jsdd/<skill>/<path>` URIs. */
export async function loadBundledSkills(kit: string): Promise<SkillsLoad> {
  const skillsDir = join(kit, 'skills');
  try {
    const catalog = await loadSkills(skillsDir, {
      prefix: PREFIX,
      strict: true,
      // stdout carries only JSON-RPC, so warnings go to stderr.
      onWarning: (w) => process.stderr.write(`jsdd-mcp: skill warning: ${w.path}: ${w.message}\n`),
    });
    const problem = unservedProblem(skillsDir, catalog);
    return problem ? refusal(problem) : { ok: true, catalog };
  } catch (e) {
    // Under strict loading nothing is skipped, so the SDK's "(skipped)" notes would mislead.
    return refusal((e as Error).message.replaceAll(/ \((skill )?skipped\)/g, '').replace(/\.?\s*$/, ''));
  }
}
