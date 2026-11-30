---
paths:
  - "docs/**"
  - "GLOSSARY.md"
  - ".out-of-scope/**"
---

# Writing this repo's documents

- A hand-written document (one Imprimatur does not generate; the generated ones are listed in `.claude/rules/imprimatur.md`) starts with front matter `type:` (tutorial, how-to, reference or explanation).
- A section changed both in its file and in Imprimatur is a conflict: in this repo run `npm run docs -- sync <repo> --take file|db`. Commit the files as Imprimatur generates them; their contents come by themselves (#721).
