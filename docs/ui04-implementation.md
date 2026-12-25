# UI-04A–F implementation guide

The approved UI-04 plan is implemented as an in-memory Next.js preview. No infrastructure or live identity system is used.

| Stage  | Main routes and functionality                                                                                                                                                        |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| UI-04A | /sign-in, /sign-up, /verify-email, /forgot-password, /reset-password, /two-factor, /passkey, /recover, /sso, /session-expired, /accept-invitation; account profile/security/sessions |
| UI-04B | /onboarding: role-intent selection, configuration, review, completion, back navigation                                                                                               |
| UI-04C | /onboarding/[path]: all nine role-specific routes and views, with structured synthetic preferences                                                                                   |
| UI-04D | /workspaces: directory, organization creation, invitation acceptance, active workspace selection; product-specific dashboards                                                        |
| UI-04E | /workspaces/[workspaceId] and settings, members, permissions, invitations; conditional presentation and read-only views                                                              |
| UI-04F | Typed mock contracts, state transitions, domain tests, browser paths and accessibility smoke checks                                                                                  |

## Try the preview

1. Start at /. Create account with a fictional name and a new @example.test email, the test password `demo-password`, and verification code 123456. Complete onboarding to enter the appropriate product. Or enter alex@example.test (personal owner, organization owner, research member) or jordan@example.test (personal owner, institutional viewer) and the test password to open a seeded account.
2. Use Add experience to start any onboarding path. Select fictional names/preferences.
3. Switch to Northstar Studio as Alex, then use Current workspace to edit assignable roles and create or revoke draft invitations using @example.test addresses.
4. Switch to Research Collective as Alex or Atlas Institute as Jordan and open Current workspace to see read-only management controls.
5. Accept the synthetic invitation using RESEARCH-DEMO. No actual invitation email is sent.
6. Log out, refresh, or log in as another seeded account to discard session changes. The public model registry still works.

The v0.11.1 account-entry refinement removes the identity picker and hides unimplemented security options from normal navigation. Forgot password and legacy security routes explain that backend account services are not yet connected. New registrations exist only in memory.

The UI route is not proof of authorization. User, tenant and workspace IDs in the mock scope are selectors, not credentials. All fixtures are publicly inspectable. No private profile or private dataset should be entered.

## Next milestone

UI-05 public model registry, model release detail and playground. UI-06 will implement full founding contributor applications and review (including researcher, engineer and data contributor evidence); the UI-04 interest path does not grant contributor status.
