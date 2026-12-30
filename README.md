<!-- Prompt Engineer — white-label. No personal or company identifiers in this file by design. -->

<p align="center">
  <img src="assets/hero.svg" alt="Prompt Engineer" width="100%">
</p>

<h1 align="center">✍️ Prompt Engineer</h1>

Keep a library of AI instructions and check new drafts before adding them. You can trace a follow-up prompt back to its original and see which writing criteria each one met.

## Which prompt deserves a place in the library?

The demo sets a minimum score of 7. A detailed request to audit a dataset scores 8 and enters the library. A string of self-praise scores 3.5 and is rejected. A follow-up plan then links back to the accepted draft.

- **Review generated instructions** — Inspect the six scores before adding a new draft. A weak specificity score gives the writer a concrete reason to add actions or evidence.
- **Track a family of prompts** — Link a request for repairs to the original audit instructions. A teammate can recover the earlier draft without guessing which file came first.

> [!TIP]
> Run `node examples/demo.cjs` and compare the `PASS`, `REJECT` and `CHILD` lines with the [three sample drafts](examples/demo.cjs).

The score measures features of the writing. Test the resulting answers on real tasks before adopting a prompt.

## Keep regional support prompts tied to their original instructions

After copying the same support prompt into several chats, it becomes hard to tell which version each team adapted. A draft titled “final” may predate the latest returns policy.

**Worked example** — Register an approved base prompt that asks for the policy source, return window and any exceptions. Save a qualifying regional variation with the original ID as its parent. Inspect the new record and follow that ID back to the base. If either draft falls below your chosen writing score, revise it before registration.

**What you gain** — Compare the two instructions side by side, then test both on an item bought exactly at the return deadline. That reveals which wording handles the exception.

**When to keep it simple** — Keep a plain text note for one reusable prompt. A writing score cannot certify policy accuracy.

[Compare related tools](../../../genesis-suite/blob/codex/initial-release/TOOLS.md) · [Test against your current workflow](../../../genesis-suite/blob/codex/initial-release/WORKFLOWS.md)

<details>
<summary><strong>Technical overview</strong></summary>

<p align="center">
  <b>A registry for machine-authored prompts that scores every one against a 6-dimension quality rubric, refuses the ones below the floor, flags comfort-zone and grandiosity anti-patterns, versions them, and tracks parent→child lineage — so a system that writes its own prompts gets measurably better at it.</b><br>
  <sub>Prompt Engineer is the discipline layer for prompts an agent writes for itself. Every prompt is scored on six dimensions (specificity, depth, generativity, self-evolution, originality, grounding), and one below the rubric floor is REJECTED, not saved — the gate is real, not decoration. An anti-pattern scan catches the failure modes of self-authored prompts: repeating the same category, grandiosity with no concrete actions, obesity, and self-congratulation with no adversarial challenge. Approved prompts are auto-versioned, indexed, and linked into a parent→child genealogy, and a surfacing ranker picks the next one to run by quality × recency so good new prompts aren't starved and old great ones don't rot. Pure Node, zero dependencies; categories, patterns, and the rubric floor are all configurable, and a deterministic demo runs the whole loop with no API key.</sub>
</p>

</details>

<p align="center">
<img src="https://img.shields.io/badge/license-MIT-E0A356" alt="MIT">
<img src="https://img.shields.io/badge/node-%3E%3D18-E0A356" alt="node >= 18">
<img src="https://img.shields.io/badge/self--hosted-%240%20to%20run-E0A356" alt="$0 to run">
</p>

<p align="center">
<code>prompt-engineering</code> · <code>prompt-evolution</code> · <code>quality-rubric</code> · <code>self-improvement</code> · <code>genealogy</code> · <code>zero-deps</code>
</p>

---

## Why Prompt Engineer

Let an agent write its own prompts and, with nothing checking, it drifts: the same comfortable category over and over, grand language with no concrete action, walls of text, self-congratulation. Prompt Engineer is the rubric and the gate that stop that. It scores each prompt on six measurable dimensions and enforces a hard floor — a sub-threshold prompt is refused, so the quality bar is a fact of the pipeline, not a hope. It scans recent history for the specific anti-patterns self-authored prompts fall into. It auto-versions what passes, records which prompt descended from which, and surfaces the next-best one to actually run — balancing a young prompt's freshness against a proven one's score so neither starves. The categories, the creative patterns, the trigger vocabulary, and the floor are yours to define; the machinery that keeps a self-improving prompt library honest is provided.

---

## What it does

| Module | What it does | Signal |
|---|---|---|
| **6-dim rubric** | Scores specificity, depth, generativity, self-evolution, originality, grounding; a sub-floor prompt is rejected | the gate is real |
| **anti-pattern scan** | Flags comfort-zone repetition, grandiosity-without-action, obesity, self-congratulation | catch the drift |
| **lineage + surfacer** | Auto-versions, links parent→child genealogy, ranks the next prompt by quality × recency | evolve, don't sprawl |

---

## Architecture

```mermaid
flowchart TD
    W["a machine-authored prompt"] --> SC["SCORE\n6-dim rubric"]
    SC --> G{"avg >= floor?"}
    G -- no --> REJ["REJECT\n(throws w/ rubric)"]
    G -- yes --> AP["anti-pattern scan"]
    AP --> V["version + index"]
    V --> GEN[("genealogy\nparent -> child")]
    V --> SURF["surface next\nquality x recency"]
    classDef acc fill:#4a3617,stroke:#E0A356,color:#fff;
    class SC acc;
    class G acc;
    class SURF acc;
```

---

## Quickstart

```bash
# 1. no install needed — pure Node builtins
node examples/demo.cjs                 # register + score + gate + genealogy, end to end

# 2. score any prompt text from the CLI
node lib/prompt-engineer.cjs score "identify, build, and measure ..."
node lib/prompt-engineer.cjs stats     # library stats
node lib/prompt-engineer.cjs next      # the next prompt to run

# 3. in your code
#   const { PromptEngine } = require('./lib/prompt-engineer.cjs');
#   const pe = new PromptEngine({ dataDir: './data', rubricFloor: 7 });
#   const entry = pe.register({ name, category, content, trigger, primary_pattern, parent_id });
```

> The prompt library (index, generation log, genealogy) persists to ./data as append-only JSONL + Markdown (gitignored, auto-created). Categories, creative patterns, the trigger vocabulary, the rubric floor, and the grounding-reference list are all constructor options — the defaults are neutral and generic. `register()` enforces the floor by throwing on a sub-threshold prompt; the deterministic demo shows a pass, a rejection, and a parent→child link with zero dependencies and no API key.

---

## See it run

<p align="center">
  <img src="assets/product.svg" alt="Prompt Engineer — product shot" width="100%">
</p>

---

## Repository layout

```
prompt-engineer/
├── lib/
│   └── prompt-engineer.cjs  ← the engine: score → gate → version → genealogy → surface
├── examples/
│   └── demo.cjs            ← register, get rejected, link a child; all deterministic
└── data/                   ← prompt index + generation log + genealogy (gitignored, auto-created)
```

---

## Concepts

| Concept | Meaning |
|---|---|
| **6-dim rubric** | Specificity, depth potential, generativity, self-evolution, originality, grounding — every registered prompt is scored on all six. |
| **Hard floor** | register() throws below the floor. A weak prompt is refused at the door, not stored and forgotten. |
| **Anti-pattern scan** | Flags comfort-zone repetition, grandiosity-without-action, obesity, and self-congratulation — the four ways self-authored prompts rot. |
| **Genealogy** | Every revision links parent → child, so you can trace how a prompt line evolved and which branches paid off. |
| **Surfacer** | The next prompt to run is ranked by quality × recency — good and fresh beats good and stale. |
| **Auto-versioning** | Same intent, new text → a new version, never an overwrite. |

---

## Design principles

1. **The gate is real.** A prompt below the rubric floor is refused, not saved. A quality bar you can bypass by default is decoration; this one throws.
2. **Name the failure modes.** Self-authored prompts drift in specific ways — comfort-zone, grandiosity, obesity, self-congratulation. Detect them explicitly instead of hoping.
3. **Evolve, don't sprawl.** Every prompt is versioned and linked to its parent, so a library becomes a genealogy you can reason about rather than a pile of files.
4. **Yours to define.** Categories, patterns, triggers, the floor, and what counts as grounding are all configuration — the machinery is generic, the taxonomy is yours.

---

<p align="center"><sub>Prompt Engineer · score · gate · version · trace lineage · MIT</sub></p>
