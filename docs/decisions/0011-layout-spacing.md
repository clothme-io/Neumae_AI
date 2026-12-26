# ADR 0011 — Responsive layout spacing (UI-19)

Status: Accepted (founder-approved UI-19 direction)

## Decision

Extend the existing 4px scale in `packages/tokens/src/theme.css` and use responsive semantic layout tokens for related cards, columns, panel interiors, page sections, and form fields. Both applications inherit the same values independently of color theme. The approved Foundation hero typography, 68px hero-to-tabs gap, and 44px tabs-to-content gap are preserved. Cloud hero styling is also unchanged.

| Semantic spacing                  | Desktop | Tablet | Mobile |
| --------------------------------- | ------: | -----: | -----: |
| Public section heading to content |    48px |   40px |   32px |
| Public card padding               |    32px |   28px |   24px |
| Workspace section gap             |    40px |   32px |   28px |
| Column gap                        |    32px |   24px |   20px |
| Stacked card gap                  |    28px |   24px |   20px |
| Panel padding                     |    28px |   24px |   20px |
| Workspace grid gap                |    20px |   16px |   16px |

Tablet uses widths up to 1050px; mobile up to 760px. Component-specific narrow-screen overrides may further constrain padding to avoid overflow. Preserve compact navigation, tables, input controls, playground and workbench internals, and the Personal chat layout. This is a visual refinement only: no new routes, business logic, authentication changes, backend or infrastructure claims.

## Validation

The UI-19 browser tests assert computed spacing in both themes at desktop, tablet and mobile widths, preserve existing hero spacing, and exercise the authenticated Labs and onboarding flows. Existing accessibility and journey tests remain applicable. Review representative rendered screens before merging.
