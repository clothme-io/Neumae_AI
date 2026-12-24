# ADR 0002: Shared UI foundations

Status: implemented in UI-03, provisional visual design choices pending final sign-off.

- Move primitive styles into `@neumae/ui/styles.css`; applications consume shared components instead of duplicating base controls.
- Preserve the approved monochromatic palette. Strengthen interactive control outlines (3:1 token-level contrast target), keep subtle lines decorative, and retain textual status labels.
- Provisional fonts: Geist Sans and Geist Mono, self-hosted by the Next.js application using the Geist package (OFL-1.1). No remote font calls.
- Use native semantic inputs, selects, checkboxes, progress and tables. Use Radix Dialog and Tabs (MIT) for interaction semantics and focus behavior. These are the primitives underlying many shadcn/ui patterns; no claim that the shadcn CLI generated these components.
- Adopt the in-app interactive design system workshop as the requested equivalent to Storybook for this phase. No additional documentation server is necessary.
- Use Playwright and axe-core (MPL-2.0, development-only) for interaction and targeted automated accessibility audits. Automated checks do not certify compliance.
- Domain-specific content stays in its domain. Workshop examples are pure local UI state, not production data or auth. No business operations, server mutations or cloud calls.
