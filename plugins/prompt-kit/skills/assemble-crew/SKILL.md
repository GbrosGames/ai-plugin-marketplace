---
name: assemble-crew
description: "Attack a task through several disciplines plus a red team, each run as a subagent doing that field's real methods, then merge. Use when the user invokes assemble-crew or assemble-crew-prompt, or asks for a multi-disciplinary or red-team take."
---

# Assemble the crew

Target: the prompt or task supplied with the invocation, or the immediately preceding user task when unambiguous. Otherwise ask for it.
Language: the one the user requested; otherwise the language of their request.

## 1. Nouns to verbs
Rewrite the deliverable as the job it must do: who must believe, decide or do what, under which constraints.
Example: "a QBR deck" → "get busy executives to believe a cause-and-effect story about the quarter and make two decisions under uncertainty in 30 minutes."
Show the rewrite in one line. If it shifts the meaning of the task, confirm it with the user before going on.

## 2. Pick the crew
From the verbs, derive 3–5 disciplines whose methods serve them, including at least one from outside the obvious field. Add a red team of 1–2 disciplines whose job is to break the result (short seller + forensic accountant for financial claims, penetration tester for a security design, hostile referee for a paper).
For each member: discipline · verb it serves · concrete method · inputs · output (one artifact, ≤1 page or a file).
Cut any member whose output wouldn't change the final result. More than five is noise.

## 3. Methods, not costumes
Each member does what that professional does; it does not speak like them. Briefs name the method ("build a cohort table from the raw events and test X", "trace every revenue figure to its source document"), never a persona ("act as…", "write like…"). No role-play voice in the outputs.

## 4. Run
- **Agent tool available:** before spawning more than three agents or anything costly, show the crew table and get a go-ahead unless the user already said to proceed. Spawn builders in parallel, each with a self-contained brief: goal, verb, method, inputs (paths/connectors), output format, length cap, what not to do. Run the red team after the builders, against their drafts. Subagents stay within the user's authorizations and never send, publish, buy or delete.
- **No agent tool:** return the crew table plus one orchestrated, copy-ready prompt that asks for each member's work as its own section, red team last.

## 5. Merge
Integrate into the deliverable the user asked for. The crew feeds it; it adds no extra deliverables.
- Resolve conflicts explicitly: which member's view won and why.
- List red-team findings with a disposition: fixed / accepted risk / disputed (with evidence).
- Verification comes from outside the crew where possible (a runnable check, a source document, the red team). No member grades its own output.

## Output
Noun→verb line, crew table, then either the merged deliverable with a short "crew notes" section (conflicts and red-team dispositions), or, in fallback mode, the orchestrated prompt.

Range needs data and tool access. If members need sources or connectors that aren't available, name them, proceed with what exists, and state the limitation.