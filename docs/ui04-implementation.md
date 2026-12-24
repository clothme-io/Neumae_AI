# UI-04A–F implementation guide

The approved UI-04 plan is implemented as an in-memory Next.js preview. No infrastructure or live identity system is used.

| Stage  | Main routes and functionality                                                                                                                                                        |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| UI-04A | /sign-in, /sign-up, /verify-email, /forgot-password, /reset-password, /two-factor, /passkey, /recover, /sso, /session-expired, /accept-invitation; account profile/security/sessions |
| UI-04B | /onboarding: role-intent selection, configuration, review, completion, back navigation                                                                                               |
| UI-04C | /onboarding/[path]: all nine role-specific routes and views, with structured synthetic preferences                                                                                   |
| UI-04D | /workspaces: directory, organization creation, invitation acceptance, active workspace selection; product-specific directory routes                                                  |
| UI-04E | /workspaces/[workspaceId] and settings, members, permissions, invitations; conditional presentation and read-only views                                                              |
| UI-04F | Typed mock contracts, state transitions, domain tests, browser paths and accessibility smoke checks                                                                                  |

## Try the preview

1. Visit /sign-up or /sign-in. Choose Alex Morgan (personal owner, organization owner, research member) or Jordan Lee (personal owner, institutional viewer). Use only the displayed synthetic credential. Verification code: 123456.
2. Use Add experience to start any onboarding path. Select fictional names/preferences.
3. Open Northstar Studio as Alex to edit assignable roles and create or revoke draft invitations using @example.test addresses.
4. Switch to Research Collective as Alex or Atlas Institute as Jordan to see read-only management controls.
5. Accept the synthetic invitation using RESEARCH-DEMO. No actual invitation email is sent.
6. Sign out, refresh, or change identity to discard session changes. The public model registry still works.

The UI route is not proof of authorization. User, tenant and workspace IDs in the mock scope are selectors, not credentials. All fixtures are publicly inspectable. No private profile or private dataset should be entered.

## Next milestone

UI-05 public model registry, model release detail and playground. UI-06 will implement full founding contributor applications and review (including researcher, engineer and data contributor evidence); the UI-04 interest path does not grant contributor status.
