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

interface CoverageFilters {
  requirements?: string[];
  phase?: number;
  priority?: 'M' | 'S' | 'C' | 'W';
  without_spec?: boolean;
}

/** Only the form of each filter is checked here. What a value means, the kit decides. */
const COVERAGE_FILTERS = fromJsonSchema<CoverageFilters>({
  type: 'object',
  properties: {
    requirements: {
      type: 'array',
      items: { type: 'string', pattern: '^N?FR(-[A-Z0-9]+(-[0-9]+[a-z]?)?)?$' },
      description: 'Requirement IDs (FR-AUTH-01) or groups (FR-AUTH)',
    },
    phase: { type: 'integer', minimum: 0, description: 'The requirements that this phase of PLAN.md names' },
    priority: { type: 'string', enum: ['M', 'S', 'C', 'W'], description: "Must, Should, Could or Won't" },
    without_spec: { type: 'boolean', description: 'Only requirements that no spec covers' },
  },
  additionalProperties: false, // a misspelled filter must not return the full list
});

function coverageArgs(f: CoverageFilters): string[] {
  return [
    ...(f.phase === undefined ? [] : ['--phase', String(f.phase)]),
    ...(f.priority === undefined ? [] : ['--priority', f.priority]),
    ...(f.without_spec ? ['--missing'] : []),
    ...(f.requirements ?? []),
  ];
}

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

  server.registerTool(
    'get_coverage',
    {
      title: 'Get requirement coverage',
      description:
        "Get the project's requirements with the specs that cover each one and its progress, and totals per priority. " +
        'Use it to see what is done or to find requirements that still need a spec. Without filters it returns every requirement. ' +
        'phase and requirements add up: a requirement matching either is included. ' +
        'priority and without_spec then narrow the list, but not the totals.',
      inputSchema: COVERAGE_FILTERS,
      outputSchema: KIT_ANSWER,
      annotations: READ_ONLY,
    },
    async (filters) => {
      const r = await askKit(ctx, ['coverage', '--json', ...coverageArgs(filters)]);
      return r.ok ? success(r.answer) : failure('the requirement coverage', r.message);
    },
  );
}
