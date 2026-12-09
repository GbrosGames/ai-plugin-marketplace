---
name: raise-altitude
description: "Reframe a task around the outcome it serves: a 3-rung prompt ladder from task to decision to self-running system. Use when the user invokes raise-altitude or raise-altitude-prompt, or asks for the goal behind a task."
---

# Raise altitude

Target: the prompt or task supplied with the invocation, or the immediately preceding user task when unambiguous. Otherwise ask for it.
Language: the one the user requested; otherwise the language of their request.

## 1. Find the goal beyond the goal
Ask "what should happen after this is done?" up to three times, until you reach an outcome the user would actually measure. Show the chain in one line: task → result → outcome.
If the context doesn't reveal the outcome, ask one question rather than invent it.
Stop climbing when the outcome becomes too vague to verify ("make money", "be better"). The top rung must have an observable success signal.

## 2. Check fit
Altitude suits outcome-driven work: operations, reliability, analysis, decision support. A good sign: the work would normally need meetings. It suits creative work poorly, where the artifact itself is the point. If the fit is poor, say so in one line and hand off to `prompt-kit:enhance`.

## 3. Build the ladder
Three rungs, each a copy-ready prompt in its own block:
- **Rung 1 · Task:** the original request, tightened.
- **Rung 2 · Decision:** produce what the next person needs in order to act, e.g. the three most urgent decisions with arguments for and against each, not just the report.
- **Rung 3 · System:** design a durable process that achieves the outcome continuously, validate it against past data, and run it alongside the current process for a defined trial period before anything is replaced.

For each rung give: success signal, what is out of scope, and the cost/risk delta versus rung 1 (one line each).

## 4. Loop-readiness (rung 3)
List what the model needs to run without the user in the loop, and mark each item available / unknown / missing for the known environment:
- data access: which sources, through which connectors
- reproduction: environments, machines, test accounts
- mappings between artifacts (e.g. app versions → commits, invoices → orders)
- a verification signal the model can run itself (tests, metrics, reconciliations)
- an escalation rule: when a human must decide
The missing items are the user's to-do list and usually the real unlock. Changing the workflow often comes before changing the prompt.

## 5. Guardrails
- Never widen the original authorizations. Rung 3 proposes and runs in parallel. It doesn't replace the existing process or take irreversible actions without the user's sign-off.
- One outcome per ladder. Don't stack adjacent goals.

## Output
Goal chain (one line), fit verdict (one line), the three rung prompts with signal/scope/delta, the loop-readiness table, then ask which rung to run. Don't execute the task in this turn.

Related: after a rung is chosen, `prompt-kit:enhance` deepens its execution and `prompt-kit:assemble-crew` adds cross-field range.