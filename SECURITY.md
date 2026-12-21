# Security

The shop's security documents live with the API, in
[GLOWOUT_GH_BACKEND/docs/security](https://github.com/Henry-dev-dotcom/GLOWOUT_GH_BACKEND/tree/main/docs/security):
security rules, login rules, data rules, the threat map and the launch checklist.

What this repository is responsible for:

- `vercel.json` sends the Content-Security-Policy, HSTS and the other security headers. If a new
  feature loads anything from another site (a script, font, frame or API), add that exact address
  to the policy and check the browser console for "Content Security Policy" errors.
- No inline scripts: put startup code in a file under `public/assets`, so the policy can stay strict.
- Never render user text as HTML (`dangerouslySetInnerHTML`), and never keep secrets in `VITE_*`
  variables: everything in them is public.
- The session is an httpOnly cookie: the shop never reads or stores a token.
- `npm test` replays the holes found so far (`test/security.test.js`). CI runs it on every push.

To report a security problem, email the store owner rather than opening a public issue.
