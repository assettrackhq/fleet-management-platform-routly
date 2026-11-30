---
title: "Signing in"
description: "Sign in with email and password or single sign-on, and what to do when you cannot."
sidebar_position: 1
---

# Signing in

## Getting an account

There is no registration form. An administrator creates your account and you
receive an invitation. If you have no login yet, ask your fleet administrator.

## Signing in with email and password

1. Open the sign-in page.
2. Enter your email address and password.
3. Choose sign in.

The form checks the shape of the address before sending anything, and the
password must be at least 8 characters long. A wrong address or password shows
an error on the form; nothing else happens.

After a successful sign-in you land on the dashboard map.

## Signing in with single sign-on

Some fleets connect their own identity provider. In that case the sign-in page
shows an extra button with the provider's name. Choose it and the browser
takes you to the provider; when you finish there you return to `/dashboard`.

If there is no such button, single sign-on is not configured for your fleet
and you sign in with email and password.

## Signing out

Use the sign-out control in the header account area. Every page except the
sign-in page requires a session, so signing out returns you to the sign-in
page.

## Your signed-in sessions

The profile page lists your sessions. If you see a session you do not
recognise, end it there and change your password.

## If you cannot sign in

- Wrong password: check the error on the form and try again.
- No account or a deactivated account: only an administrator can fix this.
- Empty fleet after signing in: a basic user without any access grants sees
  no vehicles. Ask an administrator to grant you vehicles or groups.
- Single sign-on button missing or failing: your fleet's provider
  configuration is a server setting, so report it to your administrator.

## Source files

- `apps/frontend/src/components/auth/LoginView.tsx`
- `apps/frontend/src/components/auth/SsoButton.tsx`
- `apps/frontend/src/routes/_authenticated.tsx`
- `apps/frontend/src/hooks/useAuthProviders.ts`
- `apps/frontend/src/lib/auth-client.ts`

## Related

- [Profile and preferences](./profile.md)
- [Access: users and grants](./access-grants.md)
