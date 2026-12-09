---
name: improve
description: "Diagnose what a prompt or task is missing and apply the right prompt-kit technique: enhance (depth), raise-altitude (scope / outcome) or assemble-crew (range across disciplines). Use when the user asks to improve, sharpen, strengthen, upgrade or review a prompt without naming a technique, or invokes prompt-kit."
---

# Improve a prompt

Target: the prompt or task supplied with the invocation, or the immediately preceding user task when unambiguous. Otherwise ask for it.
Language: the one the user requested; otherwise the language of their request.

## 1. Diagnose the gap
Check the target against three gaps, in this order:

| Gap | Signs | Technique |
|---|---|---|
| **Scope** | The task is a means to an outcome the prompt never names; the result would only feed a meeting, report or decision; the user asks "why" or "what's the point". | `raise-altitude` |
| **Range** | The result must survive several kinds of scrutiny (financial, legal, technical, audience); one field's lens would miss failure modes; the user wants a red team or a multi-disciplinary take. | `assemble-crew` |
| **Depth** | Scope is right, but execution would be shallow: no primary material, vague targets, no real methods or tools, no independent check. | `enhance` |

Default to **enhance** when no gap stands out. If the prompt is already strong on all three, say so and name the single biggest remaining improvement instead of rewriting.

## 2. Show the verdict
One line: chosen technique and the reason, tied to something specific in the prompt.

## 3. Apply it
Load and follow the chosen skill in full (`prompt-kit:enhance`, `prompt-kit:raise-altitude` or `prompt-kit:assemble-crew`). Fast-mode requests ("quick", "prompt only") pass through.

## 4. Sequencing
Run one technique per turn unless the user asked for more. When two gaps apply, the order is: raise-altitude first (the user picks a rung), then assemble-crew or enhance on the chosen rung. End by naming the next technique worth applying, in one line.
