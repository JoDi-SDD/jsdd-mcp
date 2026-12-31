// The server's tools. Each one asks the bundled kit through the adapter in kit.ts and returns the
// kit's own answer: no rule is worked out here (constitution P1).
import { fromJsonSchema, type CallToolResult, type McpServer } from '@modelcontextprotocol/server';
import { askKit, type KitAnswer, type KitContext, type KitJson } from './kit.ts';
import { checkLimit } from './project.ts';

const READ_ONLY = { readOnlyHint: true, openWorldHint: false };
// A check can run any command of the project.
const RUNS_CHECKS = { readOnlyHint: false, destructiveHint: true, openWorldHint: true };
const CHANGES_CLAIMS = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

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

interface TaskArgs {
  spec: string;
  task: string;
}

// The forms the kit reads (`8` is 008, `t2` is T2). Whether the spec or task exists, the kit decides.
const SPEC = { type: 'string', pattern: '^[0-9]+$', description: 'Spec ID, such as 003' };
const TASK = { type: 'string', pattern: '^[Tt]*[0-9]+$' };

const CLAIM_ARGS = fromJsonSchema<Partial<TaskArgs> & Pick<TaskArgs, 'spec'>>({
  type: 'object',
  properties: { spec: SPEC, task: { ...TASK, description: 'Task ID, such as T2. Leave it out for the next task that can start' } },
  required: ['spec'],
  additionalProperties: false,
});

const TASK_ARGS = fromJsonSchema<TaskArgs>({
  type: 'object',
  properties: { spec: SPEC, task: { ...TASK, description: 'Task ID, such as T2' } },
  required: ['spec', 'task'],
  additionalProperties: false, // no way to force a release or to tick with a note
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
  return { isError: true, content: [{ type: 'text', text: `Could not ${what}: ${message}` }] };
}

/** The result of a call that the kit may refuse: its data goes with the refusal, as text too. */
function verdict(what: string, r: KitAnswer): CallToolResult {
  if (r.ok) return success(r.answer);
  const failed = failure(what, r.message);
  if (!r.answer) return failed;
  const { structuredContent, content } = success(r.answer);
  return { ...failed, structuredContent, content: [...failed.content, ...content] };
}

/** What `bin/jsdd done` answered. The kit decides; two of its refusals get the server's own words. */
function tickVerdict(spec: string, task: string, r: KitAnswer): CallToolResult {
  const what = `tick ${spec} ${task}`;
  if (r.ok) return verdict(what, r);
  const { ticked, check } = (r.answer?.data ?? {}) as { ticked?: unknown; check?: { kind?: unknown } | null };
  if (ticked === true) {
    const result = verdict(what, r);
    const text = `${spec} ${task} is ticked, but its claim isn't marked done yet: call tick_task again (${r.message})`;
    return { ...result, content: [{ type: 'text', text }, ...result.content.slice(1)] };
  }
  if (check?.kind === 'manual' || check?.kind === 'none') {
    return verdict(what, { ...r, message: 'a person must check this task and tick it; it has no check that can be run' });
  }
  return verdict(what, r);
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
      return r.ok ? success(neutralNextSteps(r.answer)) : failure('get the project status', r.message);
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
      return r.ok ? success(r.answer) : failure('get the requirement coverage', r.message);
    },
  );

  server.registerTool(
    'claim_task',
    {
      title: 'Claim a task',
      description:
        "Claim a task of a spec for this session, before working on it, so that no other session works on it too. " +
        'Without task it claims the next task that can start; data.task says which. ' +
        'data.outcome is claimed, or already_yours when this session held the task before this call, perhaps for another helper. ' +
        'If it is refused, the error says who holds the task or what it waits on.',
      inputSchema: CLAIM_ARGS,
      outputSchema: KIT_ANSWER,
      annotations: CHANGES_CLAIMS,
    },
    async ({ spec, task }) =>
      verdict(
        task ? `claim ${spec} ${task}` : `claim the next task of ${spec}`,
        await askKit(ctx, ['claim', spec, task ?? 'next', '--json'], { kind: 'change' }),
      ),
  );

  server.registerTool(
    'release_claim',
    {
      title: 'Release a task claim',
      description:
        'Give up a task that this session claimed and will not finish, so that another session can claim it. ' +
        "It works only on this session's own claims: a claim of a session that is gone needs a person.",
      inputSchema: TASK_ARGS,
      outputSchema: KIT_ANSWER,
      annotations: CHANGES_CLAIMS,
    },
    async ({ spec, task }) => verdict(`release ${spec} ${task}`, await askKit(ctx, ['release', spec, task, '--json'], { kind: 'change' })),
  );

  server.registerTool(
    'tick_task',
    {
      title: 'Tick a task',
      description:
        "Finish a task that this session claimed: runs the task's own check command in the project, and ticks the task only if it passes. " +
        "This is the only way to tick a task; never edit its box. The check can take minutes. " +
        'If it fails, the error has its exit code and the end of its output, and the task stays claimed: fix the work and call this again. ' +
        'A task with a manual check needs a person.',
      inputSchema: TASK_ARGS,
      outputSchema: KIT_ANSWER,
      annotations: RUNS_CHECKS,
    },
    async ({ spec, task }, { mcpReq }) => {
      const limit = ctx.checkLimit ?? checkLimit({});
      if (!limit.ok) return failure(`tick ${spec} ${task}`, limit.message);
      const options = { kind: 'check', timeoutMs: limit.ms, signal: mcpReq.signal } as const;
      return tickVerdict(spec, task, await askKit(ctx, ['done', spec, task, '--json'], options));
    },
  );
}
