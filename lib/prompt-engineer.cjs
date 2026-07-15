#!/usr/bin/env node
'use strict';
/*
 * prompt-engineer.cjs — an autonomous prompt-evolution engine.
 *
 * When a system writes prompts for itself, nothing keeps them good unless you build the discipline in.
 * This is that discipline:
 *   SCORE     — every prompt gets six 0–10 dimensions (specificity, depth, generativity,
 *               self-evolution, originality, grounding) and an average
 *   GATE      — register() REFUSES a prompt below the rubric floor (throws with the rubric attached);
 *               the bar is enforced, not suggested
 *   FLAG      — an anti-pattern scan catches comfort-zone repetition, grandiosity-without-action,
 *               obesity, and self-congratulation
 *   VERSION   — approved prompts are auto-versioned + indexed (append-only JSONL)
 *   TRACE     — a parent→child genealogy records which prompt spawned which
 *   SURFACE   — the next prompt to run is ranked by quality × a recency bonus
 *
 * Pure Node, zero dependencies, fail-open on disk writes. Categories, patterns, triggers, the floor,
 * and what counts as "grounding" are all constructor options; the defaults are neutral and generic.
 */
const fs = require('fs');
const path = require('path');

const safe = (fn, d) => { try { return fn(); } catch { return d; } };
const nowISO = () => new Date().toISOString();

// Neutral defaults — override any of these via the constructor.
const DEFAULT_CATEGORIES = ['analysis', 'generation', 'reasoning', 'extraction', 'planning', 'creative', 'meta', 'evaluation'];
const DEFAULT_PATTERNS = ['recursive_deepener', 'collision_engine', 'adversarial_mirror', 'constraint_inverter', 'role_interview', 'lens_shift', 'infinite_zoom', 'negative_space', 'temporal_braid'];
const DEFAULT_TRIGGERS = ['gap_detected', 'plateau', 'follow_up', 'integration', 'insight', 'scheduled', 'on_demand'];
// What "grounding" means: prompts that reference the resources you actually care about score higher.
const DEFAULT_GROUNDING_REFS = ['dataset', 'schema', 'metric', 'log', 'index', 'document', 'api', 'test', 'config', 'report'];

class PromptEngine {
  /**
   * @param {object} opts
   * @param {string} [opts.dataDir]  where the index/logs live (default ./data or $PROMPT_ENGINEER_DATA_DIR)
   * @param {number} [opts.rubricFloor=7]  minimum rubric average to accept a prompt
   * @param {string[]} [opts.categories] @param {string[]} [opts.patterns] @param {string[]} [opts.triggers]
   * @param {string[]} [opts.groundingRefs]  tokens that, when referenced, raise the grounding score
   */
  constructor(opts = {}) {
    const envDir = process.env.PROMPT_ENGINEER_DATA_DIR;
    this.dataDir = opts.dataDir ? path.resolve(opts.dataDir) : (envDir ? path.resolve(envDir) : path.join(__dirname, '..', 'data'));
    this.rubricFloor = opts.rubricFloor != null ? opts.rubricFloor : 7.0;
    this.categories = opts.categories || DEFAULT_CATEGORIES;
    this.patterns = opts.patterns || DEFAULT_PATTERNS;
    this.triggers = opts.triggers || DEFAULT_TRIGGERS;
    this.groundingRefs = opts.groundingRefs || DEFAULT_GROUNDING_REFS;
    safe(() => fs.mkdirSync(path.join(this.dataDir, 'prompts'), { recursive: true }));
  }

  get _index() { return path.join(this.dataDir, 'prompt-index.jsonl'); }
  get _genLog() { return path.join(this.dataDir, 'generation-log.md'); }
  get _genealogy() { return path.join(this.dataDir, 'genealogy.txt'); }
  get _softLog() { return path.join(this.dataDir, 'soft-failures.jsonl'); }
  _softFail(where, e) { safe(() => fs.appendFileSync(this._softLog, JSON.stringify({ ts: nowISO(), where, error: String(e && e.message || e) }) + '\n')); }

  // ── SCORE: the 6-dimension quality rubric ───────────────────────────────────────────────────────
  score(promptText) {
    const t = String(promptText || '').toLowerCase();
    const words = t.split(/\s+/).filter(Boolean).length;

    const actionVerbs = (t.match(/\b(identify|build|write|execute|run|compare|measure|create|ingest|query|log|track|observe|evaluate|extract|classify|summarize|rank)\b/g) || []).length;
    const specificity = Math.min(10, Math.round(actionVerbs / 2 + 3));

    const depthCues = (t.match(/\b(recursive|meta|beyond|deeper|layer|level|inside|underneath|subsurface|second-order)\b/g) || []).length;
    const depthPotential = Math.min(10, Math.round(depthCues / 1.5 + 4));

    const openQuestions = (t.match(/\?/g) || []).length;
    const generativity = Math.min(10, Math.round(openQuestions / 2 + 4));

    const selfEvolution = /\b(v[0-9]\.[0-9]|evolve|iterate|update|revision|refine)\b/.test(t) ? 8 : 4;

    const origCues = (t.match(/\b(novel|coin|invent|no existing|unprecedented|original|new framework|never been)\b/g) || []).length;
    const originality = Math.min(10, Math.round(origCues + 4));

    const refs = this.groundingRefs.filter(f => t.includes(f)).length;
    const grounding = Math.min(10, Math.round(refs + 2));

    const dims = { specificity, depthPotential, generativity, selfEvolution, originality, grounding };
    const avg = Math.round(((specificity + depthPotential + generativity + selfEvolution + originality + grounding) / 6) * 10) / 10;
    return {
      ...dims, avg, words,
      passes: specificity >= 7 && depthPotential >= 8 && generativity >= 7 && selfEvolution >= 6 && originality >= 7 && grounding >= 6,
    };
  }

  // ── FLAG: anti-pattern detection over recent history ────────────────────────────────────────────
  checkAntiPatterns(newPromptText, newCategory, newPattern) {
    const issues = [];
    const recent = this.listRecent(10);
    const sameCat = recent.filter(p => p.category === newCategory).length;
    if (sameCat >= 4) issues.push(`comfort-zone: ${sameCat}/10 recent prompts already in category "${newCategory}"`);
    const samePattern = recent.filter(p => p.primary_pattern === newPattern).length;
    if (newPattern && samePattern >= 4) issues.push(`comfort-zone: pattern "${newPattern}" used ${samePattern}/10 recently`);

    const actions = (String(newPromptText).toLowerCase().match(/\b(identify|build|write|execute|run|compare|measure|create|ingest|query|log|track|observe|evaluate|extract|classify|summarize|rank)\b/g) || []).length;
    if (actions < 5) issues.push(`grandiosity: only ${actions} action verbs (need >= 5)`);

    const words = String(newPromptText).split(/\s+/).filter(Boolean).length;
    if (words > 3000) issues.push(`obesity: ${words} words (split into parent + children)`);

    const assertions = (String(newPromptText).match(/\b(?:I|we) (?:am|are) (?!not\b)/g) || []).length;
    const adversarial = (String(newPromptText).match(/\b(but what if|steelman|argue against|counter[- ]|might not)\b/gi) || []).length;
    if (assertions > 3 && adversarial === 0) issues.push(`self-congratulatory: ${assertions} assertions, 0 adversarial challenges`);
    return issues;
  }

  // ── Registry helpers ────────────────────────────────────────────────────────────────────────────
  listAll() {
    return safe(() => {
      if (!fs.existsSync(this._index)) return [];
      return fs.readFileSync(this._index, 'utf8').trim().split('\n').filter(Boolean)
        .map(l => safe(() => JSON.parse(l), null)).filter(Boolean);
    }, []);
  }
  listRecent(n = 10) { return this.listAll().slice(-n); }

  // ── GATE + VERSION: register a new prompt (throws below the floor) ───────────────────────────────
  register(opts) {
    const { name, category, content, trigger, primary_pattern, secondary_patterns, parent_id, intention, rubricOverride } = opts || {};
    if (!this.categories.includes(category)) throw new Error(`bad category: ${category} (allowed: ${this.categories.join(', ')})`);
    if (!this.triggers.includes(trigger)) throw new Error(`bad trigger: ${trigger} (allowed: ${this.triggers.join(', ')})`);

    const rubric = this.score(content);
    const antipatterns = this.checkAntiPatterns(content, category, primary_pattern);
    if (rubric.avg < this.rubricFloor && !rubricOverride) {
      const err = new Error(`rubric floor not met: avg ${rubric.avg} < ${this.rubricFloor}. Rewrite, or pass {rubricOverride:true} only to test the rubric itself.`);
      err.code = 'RUBRIC_FLOOR'; err.rubric = rubric;
      throw err;
    }

    const id = `p-${Date.now().toString(36)}-${(this.listAll().length + 1)}`;
    const slug = String(name || 'prompt').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const rel = path.join('prompts', category, `${slug}_v1.md`);
    const fullPath = path.join(this.dataDir, rel);
    safe(() => fs.mkdirSync(path.dirname(fullPath), { recursive: true }));

    const header = [
      `<!-- prompt-engineer self-authored prompt -->`,
      `<!-- id: ${id} -->`, `<!-- category: ${category} -->`, `<!-- trigger: ${trigger} -->`,
      `<!-- primary_pattern: ${primary_pattern || 'n/a'} -->`,
      `<!-- parent_id: ${parent_id || 'root'} -->`, `<!-- generated: ${nowISO()} -->`,
      `<!-- rubric_avg: ${rubric.avg} | passes: ${rubric.passes} -->`,
      `<!-- antipatterns: ${antipatterns.length ? antipatterns.join('; ') : 'none'} -->`, '',
    ].join('\n');
    safe(() => fs.writeFileSync(fullPath, header + String(content || '')));

    const entry = {
      id, name, slug, category, trigger,
      primary_pattern: primary_pattern || null, secondary_patterns: secondary_patterns || [],
      parent_id: parent_id || null, path: rel.replace(/\\/g, '/'), intention: intention || '',
      generated: nowISO(), rubric, antipatterns, executed: [], children: [],
    };
    safe(() => fs.appendFileSync(this._index, JSON.stringify(entry) + '\n'));
    this._logGeneration(entry);
    if (parent_id) this._recordGenealogy(parent_id, id);
    return entry;
  }

  _logGeneration(e) {
    const md = [
      `## ${e.generated} — ${e.name} (${e.id})`,
      `- **Category:** ${e.category}  **Trigger:** ${e.trigger}  **Pattern:** ${e.primary_pattern || 'n/a'}`,
      `- **Parent:** ${e.parent_id || 'root'}`,
      `- **Rubric avg:** ${e.rubric.avg} (passes: ${e.rubric.passes})`,
      `- **Anti-patterns:** ${e.antipatterns.length ? e.antipatterns.join('; ') : 'none'}`,
      `- **Path:** \`${e.path}\``, '',
    ].join('\n');
    try { fs.appendFileSync(this._genLog, md); } catch (err) { this._softFail('logGeneration', err); }
  }

  // ── TRACE: parent→child genealogy ───────────────────────────────────────────────────────────────
  _recordGenealogy(parentId, childId) {
    try { fs.appendFileSync(this._genealogy, `${parentId} -> ${childId}\n`); } catch (e) { this._softFail('genealogy.edge', e); }
    const all = this.listAll();
    const parent = all.find(e => e.id === parentId);
    if (parent) {
      parent.children = parent.children || [];
      if (!parent.children.includes(childId)) {
        parent.children.push(childId);
        try { fs.writeFileSync(this._index, all.map(e => JSON.stringify(e)).join('\n') + '\n'); } catch (e) { this._softFail('genealogy.index', e); }
      }
    }
  }

  // ── SURFACE: the next prompt to run, by quality × recency ────────────────────────────────────────
  surfaceOne() {
    const unexecuted = this.listAll().filter(e => !e.executed || e.executed.length === 0);
    if (!unexecuted.length) return null;
    const now = Date.now();
    const scoreOf = (e) => {
      const rubric = (e.rubric && typeof e.rubric.avg === 'number') ? e.rubric.avg : 6.0;
      const ageDays = Math.max(0, (now - safe(() => new Date(e.generated).getTime(), now)) / 86400000);
      const recencyBonus = Math.min(1.5, 1.5 / (1 + ageDays / 7));
      return rubric + recencyBonus;
    };
    return unexecuted.slice().sort((a, b) => scoreOf(b) - scoreOf(a))[0];
  }

  markExecuted(id, outcome) {
    const all = this.listAll();
    const e = all.find(x => x.id === id);
    if (!e) return false;
    e.executed = e.executed || [];
    e.executed.push({ ts: nowISO(), outcome: outcome || '' });
    return safe(() => { fs.writeFileSync(this._index, all.map(x => JSON.stringify(x)).join('\n') + '\n'); return true; }, false);
  }

  stats() {
    const all = this.listAll();
    const byCategory = {}, byTrigger = {};
    for (const e of all) { byCategory[e.category] = (byCategory[e.category] || 0) + 1; byTrigger[e.trigger] = (byTrigger[e.trigger] || 0) + 1; }
    return {
      total: all.length,
      executed: all.filter(e => e.executed && e.executed.length).length,
      by_category: byCategory, by_trigger: byTrigger,
      avg_rubric: all.length ? +(all.reduce((s, e) => s + (e.rubric && e.rubric.avg || 0), 0) / all.length).toFixed(2) : null,
    };
  }
}

module.exports = { PromptEngine, DEFAULT_CATEGORIES, DEFAULT_PATTERNS, DEFAULT_TRIGGERS, DEFAULT_GROUNDING_REFS };

// ── CLI ───────────────────────────────────────────────────────────────────────────────────────
if (require.main === module) {
  const [, , cmd, ...rest] = process.argv;
  const pe = new PromptEngine();
  if (cmd === 'stats') console.log(JSON.stringify(pe.stats(), null, 2));
  else if (cmd === 'next') console.log(JSON.stringify(pe.surfaceOne(), null, 2));
  else if (cmd === 'score') console.log(JSON.stringify(pe.score(rest.join(' ')), null, 2));
  else if (cmd === 'list') console.log(JSON.stringify(pe.listAll(), null, 2));
  else console.log('Usage: node lib/prompt-engineer.cjs [stats|next|score <text>|list]');
}
