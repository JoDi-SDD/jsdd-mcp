// The server's tools. Each one asks the bundled kit through the adapter in kit.ts and returns the
// kit's own answer: no rule is worked out here (constitution P1).
import { fromJsonSchema, type CallToolResult, type McpServer } from '@modelcontextprotocol/server';
import { askKit, type KitContext, type KitJson } from './kit.ts';

const READ_ONLY = { readOnlyHint: true, openWorldHint: false };

/** The kit's JSON document. What `data` holds is described by the kit, under the name in `schema`. */
const KIT_ANSWER = fromJsonSchema<Record<string, unknown>>({
  type: 'object',
  properties: {
    schema: { type: 'string', description: "Name and version of the kit's format for data" },
    data: { type: 'object' },
    warnings: { type: 'array', items: { type: 'string' } },
  },
  required: ['schema', 'data', 'warnings'],
});

function success(answer: KitJson): CallToolResult {
  return { structuredContent: answer, content: [{ type: 'text', text: JSON.stringify(answer) }] };
}

function failure(what: string, message: string): CallToolResult {
  return { isError: true, content: [{ type: 'text', text: `Could not get ${what}: ${message}` }] };
}

function namesCommand(text: unknown): boolean {
  return typeof text === 'string' && text.includes('/jsdd:');
}

function neutralStep(entry: unknown): unknown {
  if (typeof entry !== 'object' || entry === null) return entry;
  const step: Record<string, unknown> = { ...entry };
  if (namesCommand(step.next)) delete step.next;
  // Without an action, a reason is a person's own text (why a spec is parked), and stays.
  if (step.action && namesCommand(step.reason)) delete step.reason;
  return step;
}

/**
 * The status answer without the kit's next-step texts that name one client's slash command
 * (constitution P4). Each such step still has its neutral `action`: the skill and the spec.
 */
export function neutralNextSteps(answer: KitJson): KitJson {
  const { next } = answer.data;
  if (typeof next !== 'object' || next === null) return answer;
  const lists = Object.entries(next).map(([name, list]) => [name, Array.isArray(list) ? list.map(neutralStep) : list]);
  return { ...answer, data: { ...answer.data, next: Object.fromEntries(lists) } };
}

export function registerTools(server: McpServer, ctx: KitContext): void {
  server.registerTool(
    'get_status',
    {
      title: 'Get project status',
      description:
        "Get the project's spec board: every spec with its status, progress, claims and validity, what can be worked on next, " +
        'and the requirement coverage totals. Use it to see where the project stands or to choose what to do next. ' +
        'In data.next, action names the skill to follow and the spec to follow it for.',
      outputSchema: KIT_ANSWER,
      annotations: READ_ONLY,
    },
    async () => {
      const r = await askKit(ctx, ['status', '--json']);
      return r.ok ? success(neutralNextSteps(r.answer)) : failure('the project status', r.message);
    },
  );
}
