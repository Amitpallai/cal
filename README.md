# Scheduling SaaS

A full-stack appointment scheduling platform inspired by Cal.com. Create event types, manage availability, share booking links, connect calendars, organize teams, and automate meeting scheduling.

Built with **Next.js, TypeScript, React, Prisma, PostgreSQL, and Clerk**.

---

## Table of Contents

1. [Overview](#overview)
2. [Features](#features)
3. [Technology Stack](#technology-stack)
4. [Project Structure](#project-structure)
5. [Requirements](#requirements)
6. [Installation](#installation)
7. [Environment Variables](#environment-variables)
8. [Database Setup](#database-setup)
9. [Running the Project](#running-the-project)
10. [Integrations](#integrations)
11. [Booking Workflow](#booking-workflow)
12. [Security](#security)
13. [Production Deployment](#production-deployment)
14. [Development Commands](#development-commands)
15. [Troubleshooting](#troubleshooting)
16. [Roadmap](#roadmap)

---

## Overview

This project is a modern appointment scheduling application that allows individuals and teams to publish their availability and accept online bookings.

Users can:

- Create and manage event types.
- Configure weekly availability and date-specific overrides.
- Share public booking pages.
- Allow visitors to book available time slots.
- Manage, cancel, confirm, reject, and reschedule bookings.
- Connect Google Calendar and Zoom.
- Create teams and manage team members.
- Configure team scheduling methods.
- Collect additional information through booking questions.
- Track activity through audit logs.
- Integrate with external applications through API keys and webhooks.

The project is designed as a free scheduling platform without subscription plans or paid feature restrictions.

## Features

### 1. Authentication and User Management

- User authentication with Clerk.
- Protected dashboard and settings pages.
- Database user synchronization.
- User-specific scheduling settings.

### 2. Event Type Management

- Create, edit, and delete event types.
- Configure event names, descriptions, and URLs.
- Set meeting durations:
  - 15 minutes
  - 30 minutes
  - 45 minutes
  - 60 minutes
- Configure meeting locations.
- Enable automatic meeting links.
- Configure minimum booking notice.
- Configure booking windows.
- Configure before-and-after booking buffers.
- Configure daily and weekly booking limits.
- Enable recurring bookings.
- Configure recurring booking limits.
- Add custom booking questions.

### 3. Availability Management

- Weekly availability schedules.
- Multiple schedules.
- Default schedule selection.
- Date-specific availability overrides.
- Timezone-aware availability.
- Configurable booking notice.
- Configurable booking window.
- Buffer time before and after appointments.
- Google Calendar busy-time conflict checking.

### 4. Public Booking Pages

Every user can share a public booking URL.

Visitors can:

- View available event types.
- Select a date.
- Choose an available time.
- Enter their name and contact details.
- Answer custom booking questions.
- Submit a booking.
- View booking confirmation and meeting information.

Public booking pages also account for visitor timezones and host availability.

### 5. Booking Management

- View upcoming and past bookings.
- View individual booking details.
- Confirm or reject bookings.
- Cancel bookings.
- Reschedule appointments.
- Manage bookings through secure management links.
- Support recurring bookings.
- Cancel or reschedule recurring appointments.
- Store custom booking question answers.
- Track booking status.

### 6. Calendar Integration

#### Google Calendar

- Google OAuth connection.
- Calendar account information.
- Calendar availability synchronization.
- Busy-time conflict detection.
- Automatic Google Calendar event synchronization.
- Update and delete synchronized events when bookings change.
- Google Meet meeting link support where configured.

#### Microsoft Calendar

The project includes Microsoft Calendar configuration placeholders. Complete OAuth, synchronization, and runtime testing before advertising it as a working integration.

### 7. Video Meeting Integration

#### Zoom

- Zoom OAuth connection.
- Store encrypted Zoom tokens.
- Refresh access tokens.
- Automatically create Zoom meetings for eligible bookings.
- Update meetings when bookings are rescheduled.
- Delete meetings when bookings are cancelled.
- Display Zoom meeting links.

Zoom OAuth and meeting creation should be tested with a real connected account before production use.

#### Google Meet

- Google Meet link generation through the Google Calendar integration, where supported.

### 8. Team Management

- Create teams and workspaces.
- Manage team members.
- Invite members.
- Create team event types.
- Configure team scheduling.
- Support Round Robin scheduling.
- Support Collective scheduling.
- Track team activity through audit logs.

### 9. Routing Forms

- Create routing forms.
- Collect visitor information.
- Route visitors according to configured conditions.
- Direct visitors to appropriate booking destinations.

### 10. Workflows

- Configure booking-related workflows.
- Define workflow triggers and actions supported by the application.
- Execute supported workflow actions when relevant booking events occur.

### 11. API and Webhooks

- API key management.
- Authenticated public API endpoints.
- Webhook configuration.
- Webhook event delivery.
- Webhook retry support.
- Booking-related external integrations.

Protect API keys and webhook secrets carefully.

### 12. Booking Embeds

- Embed booking pages into external websites.
- Share booking experiences outside the main application.

### 13. Analytics

- Booking analytics.
- Booking activity overview.
- Dashboard statistics.

### 14. Audit Logs

- Record supported team and account activities.
- Review activity history.
- Track important actions for accountability.

### 15. Appearance and Preferences

- Light theme.
- Dark theme.
- System theme preference.
- User scheduling preferences.
- Timezone settings.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| Next.js 16 | Full-stack application framework |
| React | User interface |
| TypeScript | Type safety |
| Tailwind CSS | Styling |
| shadcn/ui | UI components |
| Clerk | Authentication |
| PostgreSQL | Relational database |
| Neon | Hosted PostgreSQL |
| Prisma 7 | ORM and database migrations |
| Node.js | Runtime |
| Google Calendar API | Calendar integration |
| Zoom API | Video meeting integration |
| Vercel | Recommended deployment platform |

---

## Project Structure

The following is a high-level representation. Your actual repository may contain additional files and folders.

```text
cal-clone/
│
├── prisma/
│   ├── migrations/
│   └── schema.prisma
│
├── public/
│
├── src/
│   ├── app/
│   │   ├── (dashboard)/
│   │   │   ├── bookings/
│   │   │   ├── event-types/
│   │   │   ├── schedules/
│   │   │   ├── settings/
│   │   │   └── teams/
│   │   │
│   │   ├── [username]/
│   │   │   └── [eventSlug]/
│   │   │
│   │   ├── api/
│   │   │   ├── calendar/
│   │   │   └── zoom/
│   │   │
│   │   ├── manage-booking/
│   │   ├── sign-in/
│   │   └── sign-up/
│   │
│   ├── components/
│   │
│   ├── generated/
│   │   └── prisma/
│   │
│   └── lib/
│       ├── auth.ts
│       ├── prisma.ts
│       ├── google-oauth.ts
│       ├── zoom-oauth.ts
│       ├── zoom-meetings.ts
│       └── calendar-encryption.ts
│
├── .env.example
├── .gitignore
├── next.config.ts
├── package.json
├── prisma7.config.ts
├── tsconfig.json
└── README.md
```

---

## Requirements

Install the following before running the project:

- Node.js 24 or a compatible supported Node.js version.
- npm.
- Git.
- PostgreSQL database (Neon is used for hosted PostgreSQL).
- Clerk application credentials.

Optional integrations require their own developer accounts:

- Google Cloud project for Google Calendar.
- Zoom Marketplace application for Zoom meetings.

---

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/Amitpallai/cal.git
```

### 2. Enter the project directory

```bash
cd cal
```

### 3. Install dependencies

```bash
npm install
```

### 4. Create your environment file

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Open `.env` and configure the required values.

Never commit `.env` to GitHub.

---

## Environment Variables

Use `.env.example` as the authoritative list of environment variable names for your current codebase.

The application uses configuration for the following services:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection URL |
| `DIRECT_URL` | Direct database connection URL |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk public key |
| `CLERK_SECRET_KEY` | Clerk server-side secret |
| `NEXT_PUBLIC_APP_URL` | Application base URL |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `GOOGLE_REDIRECT_URI` | Google OAuth callback URL |
| `ZOOM_CLIENT_ID` | Zoom OAuth client ID |
| `ZOOM_CLIENT_SECRET` | Zoom OAuth client secret |
| `ZOOM_REDIRECT_URI` | Zoom OAuth callback URL |
| `CALENDAR_TOKEN_ENCRYPTION_KEY` | Encryption key for stored calendar integration tokens |

Some additional variables may be required by optional features. Check `.env.example` and the relevant integration configuration before deployment.

### Important security requirements

- Never commit `.env`.
- Never publish OAuth client secrets.
- Never expose database passwords.
- Never expose Clerk secret keys.
- Use HTTPS callback URLs in production.
- Use a strong encryption key in the required format.
- Keep production and development credentials separate.

---

## Database Setup

This project uses PostgreSQL with Prisma.

### Generate Prisma Client

```bash
npx prisma generate
```

### Validate the schema

```bash
npx prisma validate
```

### Format the schema

```bash
npx prisma format
```

### Apply development migrations

```bash
npx prisma migrate dev
```

### Apply production migrations

```bash
npx prisma migrate deploy
```

### Check migration status

```bash
npx prisma migrate status
```

**Important:** Back up your production database before applying migrations. Do not use development migration commands against production unless you understand their effects.

---

## Running the Project

### Development server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

### TypeScript validation

```bash
npx tsc --noEmit
```

### Production build

```bash
npm run build
```

### Production server

```bash
npm run start
```

---

## Integrations

### Google Calendar Setup

1. Create a project in Google Cloud Console.
2. Enable the required Google Calendar APIs.
3. Configure the OAuth consent screen.
4. Create OAuth credentials.
5. Add the application's authorized redirect URI.
6. Configure the Google credentials in `.env`.
7. Start the application.
8. Open Calendar Settings.
9. Connect your Google account.
10. Test availability synchronization and booking event creation.

### Zoom Setup

1. Open the Zoom App Marketplace.
2. Create a General App with OAuth.
3. Configure the OAuth redirect URL.
4. Add the required OAuth scopes.
5. Configure the Zoom credentials in `.env`.
6. Start the application.
7. Open Calendar Settings.
8. Connect your Zoom account.
9. Configure an event type to use Zoom.
10. Test booking creation, rescheduling, and cancellation.

For local OAuth testing, use a stable HTTPS development URL if Zoom rejects a localhost redirect. The redirect URI registered with Zoom must match the application's configured callback URL exactly.

---

## Booking Workflow

The general booking process works as follows:

1. A host creates an event type.
2. The host configures availability and scheduling rules.
3. The host publishes a public booking link.
4. A visitor opens the booking page.
5. The application calculates available time slots.
6. The visitor selects a date and time.
7. The visitor submits booking information.
8. The application validates availability and booking rules.
9. The booking is created in the database.
10. The relevant calendar or meeting integration is processed.
11. The visitor receives the booking result on the application.

Booking management links allow eligible visitors to manage their bookings without accessing the host's dashboard.

---

## Security

Security measures implemented or incorporated into the application include:

- Clerk-based authentication.
- Protected application routes.
- Server-side validation.
- Secure booking management tokens.
- Hashed management tokens.
- Encrypted calendar integration tokens.
- OAuth state validation.
- Database transaction handling for booking creation.
- Booking conflict checks.
- API key authentication.
- Webhook security mechanisms.

Before production launch, verify:

- All secrets have been rotated if exposed.
- Production environment variables are configured securely.
- OAuth redirect URLs use HTTPS.
- Database permissions are appropriately restricted.
- API endpoints enforce authentication and authorization.
- Webhook signatures are verified where applicable.
- Booking management tokens cannot be reused improperly.
- Rate limiting and abuse protection are configured.
- Error messages do not expose sensitive information.
- Backups and recovery procedures are in place.

---

## Production Deployment

Vercel is a recommended hosting option for the Next.js application.

### Deployment steps

1. Push the project to GitHub.
2. Sign in to Vercel.
3. Import the GitHub repository.
4. Configure the production environment variables.
5. Set the production application URL.
6. Configure Google OAuth production redirect URLs.
7. Configure Zoom OAuth production redirect URLs.
8. Deploy the application.
9. Apply production database migrations.
10. Test authentication, bookings, calendar synchronization, and video meetings.

### Production checklist

- [ ] Production domain configured.
- [ ] HTTPS enabled.
- [ ] Clerk production credentials configured.
- [ ] Neon production database configured.
- [ ] Production migrations applied.
- [ ] Google OAuth production callback configured.
- [ ] Zoom OAuth production callback configured.
- [ ] Calendar token encryption configured.
- [ ] Booking creation tested.
- [ ] Booking cancellation tested.
- [ ] Booking rescheduling tested.
- [ ] Calendar synchronization tested.
- [ ] Zoom meeting creation tested.
- [ ] Mobile responsiveness checked.
- [ ] Error handling reviewed.
- [ ] Security checks completed.
- [ ] Database backup strategy configured.

---

## Development Commands

| Command | Description |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Start development server |
| `npm run build` | Create production build |
| `npm run start` | Start production server |
| `npx tsc --noEmit` | Check TypeScript errors |
| `npx prisma generate` | Generate Prisma Client |
| `npx prisma validate` | Validate Prisma schema |
| `npx prisma format` | Format Prisma schema |
| `npx prisma migrate dev` | Run development migrations |
| `npx prisma migrate deploy` | Apply production migrations |
| `npx prisma migrate status` | Check migration status |

---

## Troubleshooting

### Database connection errors

Check:

- `DATABASE_URL` is correct.
- `DIRECT_URL` is correct.
- Neon database is available.
- Network access is allowed.
- Prisma Client has been generated.

### Authentication problems

Check:

- Clerk publishable key.
- Clerk secret key.
- Clerk allowed redirect URLs.
- Production and development credentials.

### Google Calendar connection problems

Check:

- OAuth credentials.
- Redirect URI.
- Required Google API permissions.
- OAuth consent configuration.
- Token encryption configuration.

### Zoom connection problems

Check:

- Zoom OAuth credentials.
- Exact redirect URI matching.
- Required OAuth scopes.
- HTTPS availability.
- OAuth state cookie.
- Token encryption configuration.

### Build errors

Run:

```bash
npx prisma generate
npx tsc --noEmit
npm run build
```

Review the first actual error rather than attempting to fix unrelated warnings.

---

## Roadmap

Potential future improvements:

- [ ] Complete production deployment.
- [ ] Complete end-to-end integration testing.
- [ ] Finish Microsoft Calendar integration.
- [ ] Improve automated testing coverage.
- [ ] Add stronger rate limiting and abuse prevention.
- [ ] Improve monitoring and error reporting.
- [ ] Improve accessibility.
- [ ] Optimize database queries.
- [ ] Improve mobile booking experience.
- [ ] Expand API documentation.
- [ ] Add more scheduling and calendar integrations.

---

## Project Scope

This project is intended to remain a free scheduling platform.

The current project scope intentionally excludes:

- Subscription billing.
- Paid plans and feature restrictions.
- Resend integration.
- Email notification functionality.

---

## Contributing

Contributions and suggestions are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Run TypeScript validation.
5. Run the production build.
6. Submit a pull request.

Please avoid committing environment files, credentials, generated secrets, or private user data.

---

## License

Choose and add an appropriate open-source license before distributing the project. Until a license is added, the repository should not be assumed to grant permission for reuse or redistribution.

---

**Built with Next.js, TypeScript, Prisma, PostgreSQL, and Clerk.**