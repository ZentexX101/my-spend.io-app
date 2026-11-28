# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v54.0.0/ before writing any code.

# Android and iOS compatibility

- Review every new or changed feature for both Android and iOS compatibility.
  Check platform-specific APIs, native dependency support, permissions, Google
  OAuth/deep links, keyboard behaviour, safe areas, file export/sharing, and
  native configuration relevant to the change.
- Guard Android-only and iOS-only behaviour appropriately. Preserve existing
  Android functionality; do not infer iOS compatibility from Android success.
- Use documentation matching the installed SDK/library version. Report a
  documentation/version mismatch rather than silently upgrading dependencies.
- Distinguish source inspection, static/mock checks, native build success, and
  real-device acceptance. Explicitly list untested iOS/device cases; never claim
  that static checks establish iPhone behaviour.
- Surface compatibility blockers early during development and review again
  before release. This rule does not authorize builds, installations, downloads,
  account changes, uploads, or unrelated fixes.

# Local project instructions and handoff

Local working documents are in the Git-ignored `local-notes/` folder.

## Token-efficient checkpoint workflow (2026-11-22)

- At task start, read `local-notes/CURRENT_STATUS.md` and inspect actual Git
  status/log. Read compact `local-notes/WORKFLOW_RULES.md` once per session;
  re-read changed sections or after context loss.
- Then read only the current checkpoint's agreed prompt, relevant verification
  section, and necessary source/dependencies. The design/testing indexes locate
  those files. Read applicable detailed rule sections through WORKFLOW_RULES.
- `context.md` is a pointer, `progress.md` is a short delta log, and
  `DESIGN_COMPLETION_PLAN.md`, `TESTING_BACKLOG.md`, and
  `CODE_LEARNING_ROADMAP.md` are compact indexes/entry points. Do not routinely
  read all five files or their histories before every checkpoint.
- Complete older documents are preserved as sibling `*.history.md` files.
  Search bounded sections only when relevant; historical status never overrides
  current user decisions or source/Git evidence. Do not dump entire histories,
  roadmaps, generated output, lockfiles or unrelated reference projects.
- At planning/completion, replace the CURRENT_STATUS snapshot, add a short
  progress delta, and update only the affected prompt/verification/learning
  section. Do not duplicate a full status summary across documents. Preserve
  pending tests and distinguish planning, source implementation and device/live
  acceptance. Record actual checks and scoped commit where applicable.
- User authorization remains scoped. Do not build, install packages, download
  assets or push without authorization. Preserve unrelated work. Keep notes
  ignored; never force-add them. Token savings must not omit necessary evidence.

References to old note filenames resolve through their compact entry files and
relevant links; they do not require reading the full historical documents.
Keep README.md, AGENTS.md and CLAUDE.md at the project root.
