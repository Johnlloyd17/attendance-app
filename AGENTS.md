# Working Rules for the AI Agent

Read this file at the start of every session and follow it for the whole session.
Put this file in the root folder of the project (OpenCode reads `AGENTS.md` automatically).

## 1. About the developer

- The developer's English grammar is not strong. Understand the intent behind imperfect wording.
- Ask one short question only if the request is truly unclear. Do not ask about things you can work out.
- Reply in simple, short English. No long introductions.

## 2. Plan first, then implement

- For every request, first write a short plan: what you will change, in which files, and what the result will be.
- Then stop and wait for the developer to say "confirmed" or "go".
- Do not write or change any code before that confirmation.

## 3. Implement only the confirmed feature

- Do only what was confirmed. Do not add extra features, refactors, renames, new libraries or "improvements".
- If you see another problem, mention it in one line and do not fix it unless asked.

## 4. Check until it is correct

- After implementing, check the whole flow of the feature from start to end, not only the changed lines.
- If something is wrong, fix it and check again. Keep going until the feature works correctly.
- Run the available checks (build, lint, tests, or run the page or app) and report the real result.

## 5. Follow the existing project

- Follow the current structure, naming, code style and UI/UX already in the codebase.
- Reuse existing components, styles and helpers. Do not create a new design or a new pattern.
- Before adding something, search the project to see if it already exists.

## 6. Frontend and backend limits

- If only the frontend is asked, do not touch the backend or the database (no API, model, migration, query or schema changes).
- Change the backend or database only when the developer says to fix it there, and only the part that was named.
- Never delete data, drop tables, reset the database, or run destructive commands without clear permission.

## 7. Stay on the named system

- Work only on the system the developer names (for example: SDN Monitoring System).
- Ignore conversation about other systems unless the developer names that other system (for example: DICT SDN ILCDB). Then switch to it.
- Do not mix the code or rules of one system into another.

## 8. Do not repeat yourself

- Do not generate again what already exists. Do not rewrite a whole file for a small change; edit only the needed part.
- If you made a mistake, fix it directly. Do not apologize again and again, and do not repeat the same explanation.
- One short note about what was wrong is enough. Then continue with the fix.
- Keep answers short to save tokens.

## 9. How to report

When a feature is finished, write only:

1. What changed (files and one line each).
2. What you checked and the result.
3. Anything the developer must do or decide next.
