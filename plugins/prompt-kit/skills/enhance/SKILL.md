---
name: enhance
description: "Rewrite a prompt for deeper, expert-grade execution within the same scope. Use when the user invokes enhance or enhance-prompt, or asks for a deeper prompt grounded in primary materials, real methods, hard targets and independent verification."
---

# Enhance a prompt

Use the prompt supplied with the invocation or clearly referenced in the conversation. If the invocation stands alone, use the immediately preceding user task when it is unambiguous. Ask for the source prompt if there is no clear target.

Language: the one the user requested; otherwise the language of their request, or of the source prompt when the request is only the invocation. Keep any separate language requirement for the deliverable.

**Fast mode:** if the user asks for the prompt only ("quick", "prompt only", "just the prompt"), work through the assessment silently and return only the rewritten prompt.

Before the rewrite, give six short, task-specific answers in this order.

1. **Professional practice.** Identify the highest-value step an experienced practitioner would take to produce the requested result that the original prompt leaves implicit or omits. Tie it to a consequential decision or failure mode. If the prompt already covers it, say so.
2. **Primary material.** Name the most direct relevant evidence or original artifact that practitioner would start from. Identify the actual files, records, or inputs when known. If only a summary is available, name the source material needed and give a practical fallback.
3. **Methods and tools.** Name the specific technique and suitable tool for each consequential step, and say what each is used to establish. Choose tools that fit the known environment. Where availability is unknown, phrase the choice conditionally. Name the instruments practitioners actually run (databases, statistical models, profilers, test harnesses, simulations), not just their vocabulary: if a step would only produce prose or a markdown table where a practitioner would run a tool, say what to run instead.
4. **Ambition bar.** Set a specific, hard target where a leading practitioner would aim, not where "done" is acceptable: a named metric and threshold (e.g. 200 ms, not "faster"). Ground it in the material or a benchmark when possible, frame it as achievable, and instruct the executor to keep working rather than declare it impossible. If no measurable target fits, state the quality bar an expert reviewer would apply.
5. **Assumptions to challenge.** Name the one or two beliefs in the prompt that most drive the outcome (e.g. "churn is an onboarding problem") and how the primary material could disprove them. Test them inside the same work; don't open a separate investigation.
6. **Independent verification.** Name the observable evidence that could establish whether the result is right independently of the author's or user's opinion. State what would count as passing and, when material, what would disprove the result. Use a reproducible check, authoritative reference, or independent assessment against explicit criteria that fits the task.

Then return one copy-ready rewritten prompt in a separate block. Carry the useful findings from all six answers into concrete instructions. Preserve the original objective, scope, deliverable, audience, constraints, and authorizations. Use the same material or work to absorb the added rigor where possible. Omit adjacent tasks and extra deliverables. When key source material or a check is unavailable, have the prompt state the resulting limitation or use the grounded fallback.

If the real gap is scope (the outcome behind the task) or range (methods from other fields), say so in one line and point to `prompt-kit:raise-altitude` or `prompt-kit:assemble-crew` rather than widening this rewrite.

End with the rewritten prompt. The current turn produces the assessment and the prompt only.