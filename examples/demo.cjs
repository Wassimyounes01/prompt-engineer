'use strict';
// demo.cjs — the whole prompt-evolution loop, deterministic and with NO API key.
//   1. register a strong prompt → it passes the 6-dim rubric and is saved + versioned
//   2. register a weak prompt   → it's REJECTED at the floor (register throws with the rubric)
//   3. register a child prompt  → parent→child genealogy is recorded
//   4. print stats + the next prompt to run
//
// Run: node examples/demo.cjs

const path = require('path');
// Isolate demo state BEFORE requiring the lib (data paths resolve at construction).
process.env.PROMPT_ENGINEER_DATA_DIR = path.join(require('os').tmpdir(), 'prompt-engineer-demo-' + process.pid);
const { PromptEngine } = require('../lib/prompt-engineer.cjs');

const pe = new PromptEngine({ rubricFloor: 7 });

// A strong prompt: concrete actions, depth cues, open questions, an evolve marker, novelty, grounding.
const strong = `Identify the dataset, extract the schema, measure each metric, compare against the log,
evaluate the index, build the report, write the findings, and rank the results. How does this recursive,
meta layer go deeper, level by level, inside and underneath? What second-order patterns emerge? How do we
iterate and evolve this? Is this a novel, original, unprecedented framework? What if it fails?`;

const parent = pe.register({
  name: 'schema audit sweep', category: 'analysis', trigger: 'scheduled',
  primary_pattern: 'recursive_deepener', intention: 'audit the dataset schema for drift',
  content: strong,
});
console.log(`1. PASS   → ${parent.id}  rubric avg ${parent.rubric.avg}  passes=${parent.rubric.passes}`);
console.log(`   dims: ${JSON.stringify(parent.rubric)}`);

// A weak prompt: grand, no concrete action, self-congratulatory.
try {
  pe.register({
    name: 'be amazing', category: 'creative', trigger: 'on_demand',
    content: 'We are the best. We are unstoppable. We are brilliant. We are visionary.',
  });
  console.log('2. (unexpected) weak prompt was accepted');
} catch (e) {
  console.log(`2. REJECT → ${e.code}: avg ${e.rubric.avg} < floor 7  (anti-patterns caught the grandiosity + self-congratulation)`);
}

// A child prompt, linked to the parent → genealogy.
const child = pe.register({
  name: 'drift remediation plan', category: 'planning', trigger: 'follow_up',
  primary_pattern: 'constraint_inverter', parent_id: parent.id,
  intention: 'plan the fix for any drift the parent found',
  content: strong.replace('audit', 'remediate'),
});
console.log(`3. CHILD  → ${child.id}  parent=${child.parent_id}  (genealogy edge written)`);

console.log('\n4. stats:', JSON.stringify(pe.stats()));
const next = pe.surfaceOne();
console.log(`   next to run: ${next ? next.id + ' (' + next.name + ', score-ranked by quality × recency)' : 'none'}`);
