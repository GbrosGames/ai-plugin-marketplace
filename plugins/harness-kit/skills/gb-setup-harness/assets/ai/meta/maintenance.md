# Maintaining instructions and skills

- Edit `AGENTS.md` and `.agents/skills/`. The other instruction files and skill folders are copies, listed in `harness.json`; the `gb-sync-harness` skill regenerates them. If this repository does not hold the `gb-` skills yet, they come with the `harness-kit` plugin.
- Skills listed in `skills-lock.json` come from elsewhere. Update them with `npx skills update`, never by hand.
- Each file in `.ai` covers one topic, and each fact has one home. Other files link to it.
- A new or removed file changes `index.md` in the same commit: the file, and when to read it.
- Write what the code cannot show: reasons, limits, traps, and what goes wrong. Link to code instead of copying it.
- Name the project file that holds a version. Do not repeat the number.
- Keep a file under about 300 lines. Split it when readers need only half.
- When a change makes a document wrong, fix the document in the same commit.
- Add tools that developers need to `harness.json`, so that `gb-check-setup` looks for them.
