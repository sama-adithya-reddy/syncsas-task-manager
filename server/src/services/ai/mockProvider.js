/**
 * Mock AI provider.
 *
 * This is NOT a language model. It is a deterministic, rule-based generator
 * that inspects keywords in the task title to pick a domain (software,
 * writing, presentation, study, planning, or general) and fills in templates.
 * It exists so the full AI workflow (generate -> review -> edit -> regenerate ->
 * accept/discard) works offline, in tests, and without an API key. The
 * `variant` number selects different templates so "Regenerate" gives a
 * different suggestion.
 */

const DOMAINS = [
  {
    name: 'software',
    keywords: ['bug', 'fix', 'api', 'deploy', 'feature', 'refactor', 'code', 'implement', 'endpoint', 'database', 'app', 'website', 'frontend', 'backend', 'release', 'integrate', 'migration', 'auth', 'ui', 'test'],
    goal: ['deliver a working, tested implementation', 'ship a reliable change without regressions', 'resolve the problem in a maintainable way'],
    approach: [
      'Clarify the requirements and acceptance criteria, implement the change in small steps, cover it with automated tests, and get it reviewed before release.',
      'Reproduce or specify the expected behaviour first, then implement, test edge cases, and document anything other developers need to know.',
      'Break the work into reviewable increments, verify each one locally and in CI, and monitor after deployment.',
    ],
    subtasks: [
      'Clarify requirements and acceptance criteria for {topic}',
      'Review the existing code and identify the affected modules',
      'Design the approach and note edge cases',
      'Implement the core changes for {topic}',
      'Write unit and integration tests',
      'Handle error states and input validation',
      'Run the full test suite and fix failures',
      'Open a pull request and address review feedback',
      'Update documentation and the changelog',
      'Deploy to staging and verify behaviour',
      'Release to production and monitor logs',
      'Reproduce the issue with a minimal test case',
    ],
  },
  {
    name: 'writing',
    keywords: ['report', 'write', 'essay', 'blog', 'article', 'document', 'proposal', 'paper', 'draft', 'documentation', 'readme', 'newsletter', 'thesis'],
    goal: ['produce a clear, well-structured document', 'communicate the key points to the intended audience', 'finish a polished draft ready for review'],
    approach: [
      'Define the audience and purpose, gather sources, outline the structure, write a first draft, then revise for clarity and accuracy.',
      'Collect the facts and data first, agree on an outline, draft section by section, and finish with an editing and proofreading pass.',
      'Start from the key message, support it with evidence, and iterate on the draft with feedback from a reviewer.',
    ],
    subtasks: [
      'Define the audience, purpose and scope of {topic}',
      'Gather research, data and references',
      'Create a structured outline',
      'Write the first draft',
      'Add supporting figures, tables or examples',
      'Revise the draft for clarity and flow',
      'Fact-check numbers and references',
      'Proofread for grammar and formatting',
      'Request feedback from a reviewer',
      'Finalise and share {topic}',
      'Write the introduction and summary',
    ],
  },
  {
    name: 'presentation',
    keywords: ['presentation', 'slides', 'meeting', 'pitch', 'demo', 'workshop', 'talk', 'webinar', 'interview', 'standup'],
    goal: ['deliver a focused, confident session', 'leave the audience with clear takeaways and next steps', 'prepare everything needed for a smooth session'],
    approach: [
      'Decide the objective and key messages, prepare concise material, rehearse with timing, and follow up with action items.',
      'Agree on the agenda with stakeholders, prepare materials and logistics in advance, and send a summary afterwards.',
      'Build the storyline first, design supporting visuals, do a dry run, and collect questions to address.',
    ],
    subtasks: [
      'Define the objective and key messages for {topic}',
      'Draft the agenda or storyline',
      'Prepare slides or supporting material',
      'Collect data, examples or a demo',
      'Confirm attendees, time and meeting link',
      'Rehearse and check timing',
      'Prepare answers to likely questions',
      'Test equipment and screen sharing',
      'Deliver {topic}',
      'Send a summary with action items',
    ],
  },
  {
    name: 'study',
    keywords: ['study', 'learn', 'exam', 'course', 'revise', 'research', 'read', 'practice', 'homework', 'assignment', 'certification', 'lecture', 'tutorial'],
    goal: ['build a solid understanding of the material', 'be well prepared and confident', 'turn the material into lasting knowledge'],
    approach: [
      'Map out the topics, schedule focused study sessions, practise actively with exercises, and review weak areas.',
      'Gather the best resources, study in short focused blocks, test yourself regularly, and summarise what you learned.',
      'Set a clear learning goal, work through material in order, apply it in practice, and revisit difficult topics.',
    ],
    subtasks: [
      'List the topics and learning goals for {topic}',
      'Gather notes, books and online resources',
      'Create a study schedule with milestones',
      'Study the core concepts',
      'Summarise key ideas in your own words',
      'Complete practice exercises or past papers',
      'Review weak areas and mistakes',
      'Make flashcards for quick revision',
      'Do a timed self-assessment',
      'Do a final review before the deadline',
    ],
  },
  {
    name: 'planning',
    keywords: ['plan', 'organize', 'organise', 'event', 'trip', 'party', 'launch', 'campaign', 'move', 'onboard', 'hire', 'budget', 'schedule', 'conference'],
    goal: ['coordinate everything needed for a successful outcome', 'keep the plan on time and on budget', 'make sure nothing important is missed'],
    approach: [
      'Define the goal, budget and timeline, identify stakeholders, book what is needed early, and track progress with a checklist.',
      'Break the plan into phases, assign owners and dates, confirm dependencies, and keep everyone updated.',
      'Start with must-haves and constraints, then fill in details, confirm bookings, and prepare a backup plan.',
    ],
    subtasks: [
      'Define goals, scope and success criteria for {topic}',
      'Set a budget and timeline',
      'Identify stakeholders and responsibilities',
      'Research options and vendors',
      'Book or confirm key resources',
      'Create a detailed checklist',
      'Communicate the plan to everyone involved',
      'Prepare a backup plan for key risks',
      'Run a final check of all arrangements',
      'Review results and capture lessons learned',
    ],
  },
  {
    name: 'general',
    keywords: [],
    goal: ['complete the task to a good standard', 'make steady, visible progress', 'finish on time with a clear result'],
    approach: [
      'Clarify what "done" means, break the work into small steps, work through them in order, and review the result.',
      'Gather what you need up front, focus on the most important part first, and check the outcome against the goal.',
      'Plan the steps, set a time for each, track progress, and wrap up with a short review.',
    ],
    subtasks: [
      'Clarify the goal and what "done" means for {topic}',
      'Gather the information and resources needed',
      'Break the work into smaller steps',
      'Complete the most important part first',
      'Work through the remaining steps',
      'Review the result against the goal',
      'Fix any issues found during review',
      'Share the outcome with anyone affected',
      'Note follow-up actions',
    ],
  },
];

function detectDomain(text) {
  const words = new Set(String(text).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
  let best = DOMAINS[DOMAINS.length - 1];
  let bestScore = 0;
  for (const domain of DOMAINS) {
    const score = domain.keywords.reduce((n, k) => n + (words.has(k) ? 1 : 0), 0);
    if (score > bestScore) {
      best = domain;
      bestScore = score;
    }
  }
  return best;
}

const pick = (list, variant, offset = 0) => list[(variant + offset) % list.length];

const LEADING_VERBS = new Set([
  'prepare', 'write', 'build', 'create', 'plan', 'fix', 'organize', 'organise', 'design', 'launch', 'implement',
  'update', 'review', 'finish', 'complete', 'deliver', 'make', 'draft', 'develop', 'refactor', 'deploy', 'set', 'run',
  'host', 'schedule', 'research', 'migrate', 'test', 'improve', 'publish', 'submit', 'revise', 'record', 'clean',
]);
const PREPOSITIONS = new Set(['for', 'on', 'about', 'with', 'to', 'up', 'in', 'at', 'of', 'the', 'a', 'an', 'my', 'our']);

/**
 * Noun phrase used inside templates: "Prepare investor pitch" -> "the investor pitch".
 * Falls back to the lower-cased title when stripping the verb would read badly.
 */
function topicFrom(title) {
  const t = String(title).trim().replace(/[.!?]+$/, '');
  const words = t.split(/\s+/);
  if (words.length > 1 && LEADING_VERBS.has(words[0].toLowerCase()) && !PREPOSITIONS.has(words[1].toLowerCase())) {
    return `the ${words.slice(1).join(' ')}`;
  }
  return t.charAt(0).toLowerCase() + t.slice(1);
}

function generateDescription({ title, description, category, variant = 0 }) {
  const domain = detectDomain(`${title} ${description || ''} ${category || ''}`);
  const topic = topicFrom(title);
  const lines = [
    `Objective: ${pick(domain.goal, variant)} for "${title.trim()}".`,
    '',
    `Approach: ${pick(domain.approach, variant, 1)}`,
  ];
  if (description && description.trim()) {
    lines.push('', `Context: ${description.trim()}`);
  }
  lines.push(
    '',
    'Definition of done:',
    `- The main outcome of ${topic} is complete and reviewed.`,
    `- ${pick(['Open questions and blockers are resolved or documented.', 'Relevant people have been updated on the result.', 'Any follow-up work is captured as new tasks.'], variant)}`
  );
  return lines.join('\n');
}

function generateSubtasks({ title, description, category, variant = 0, count = 5 }) {
  const domain = detectDomain(`${title} ${description || ''} ${category || ''}`);
  const topic = topicFrom(title);
  const pool = domain.subtasks;
  const n = Math.min(count, pool.length);
  // Variant 0 takes the first n steps; other variants rotate the window so
  // "Regenerate" returns a different selection. Output keeps logical order.
  const start = (variant * 3) % pool.length;
  const indexes = Array.from({ length: n }, (_, i) => (start + i) % pool.length);
  return indexes.sort((a, b) => a - b).map((i) => pool[i].replace('{topic}', topic));
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function createMockProvider({ latencyMs = 0 } = {}) {
  return {
    name: 'mock',
    model: 'mock-rule-based-v1',
    isMock: true,
    async generateDescription(input) {
      if (latencyMs) await wait(latencyMs);
      return generateDescription(input);
    },
    async generateSubtasks(input) {
      if (latencyMs) await wait(latencyMs);
      return generateSubtasks(input);
    },
  };
}

module.exports = { createMockProvider, detectDomain, generateDescription, generateSubtasks, topicFrom };
