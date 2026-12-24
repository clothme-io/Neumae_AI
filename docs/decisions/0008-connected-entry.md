# ADR 0008 — Account-first navigation

Status: Accepted for the connected frontend preview (24 December 2026).

The root URL is a public landing page. Signup creates a new fictional pending identity and the local verification transition precedes onboarding. A workspace-linked onboarding preference determines the destination; existing seeded identities have an explicit starter experience. A workspace switch opens that workspace's product, while Explore Labs can explicitly use eligible community and public research with the existing scope. Product navigation is contextual; workspace management remains available separately. Public registry links and the design-system workshop's direct route remain available.

New demo identities, chats, workspace changes and onboarding choices are in memory only and reset on sign-out, identity change or refresh. Seeded identities demonstrate returning-user login; real authentication, account persistence, chat inference, household safeguards, cloud deployment and Living Model services remain pending. No production security claims are made.
