# Affiliate Shield

A [Devvit Web](https://developers.reddit.com/docs/capabilities/devvit-web/devvit_web_overview) moderation app that detects affiliate and tracking links in posts and comments, then takes configurable moderator actions automatically or on demand.

Built with React 19, Tailwind CSS 4, Hono, and TypeScript.

## Features

### Link detection

- Scans plain URLs, Markdown links, bare domains (Amazon, eBay, etc.), and HTML body content
- Detects obfuscated links (`[dot]`, `hxxps://`, etc.)
- Supports multiple affiliate **network categories**: Amazon, eBay, known affiliate networks, URL shorteners, and generic tracking query parameters
- App-wide global blocklist plus subreddit-specific custom domains
- **Confidence scoring** (`low`, `medium`, `high`) with a configurable minimum threshold before enforcement
- **Sensitivity modes**: networks only, standard, strict (more tracking params)
- Optional short-URL resolution (`bit.ly`, `amzn.to`, `t.co`, etc.) before scanning
- Deduplicates the same URL when extracted from Markdown or punctuation variants
- Optional **clean link mode** — strips affiliate params and can include cleaned URLs in warning comments

### Automatic scanning (triggers)

| Trigger | Behavior |
| --- | --- |
| `onPostSubmit` | Scan new post submissions |
| `onCommentSubmit` | Scan new comment submissions |
| `onCommentCreate` | Scan newly created comments |
| `onPostUpdate` | Scan edited posts |
| `onCommentUpdate` | Scan edited comments |
| `onPostCreate` | Scan posts when created |
| `onPostReport` | Scan posts when reported |
| `onCommentReport` | Scan comments when reported |
| `onAutomoderatorFilterPost` | Scan posts caught by AutoModerator |
| `onAutomoderatorFilterComment` | Scan comments caught by AutoModerator |
| `onModAction` | Clears action dedup when moderators approve content |
| `onAppInstall` | Sends welcome mod mail and optional historical backfill scan |
| `onAppUpgrade` | Acknowledges app upgrades |

Each automatic scan respects eligibility rules (karma, account age, mod/approved exclusions, allow lists) and can be toggled via settings.

### Moderation actions

When affiliate links are found, the app can:

| Action | Description |
| --- | --- |
| **Report** | Report content to the mod queue |
| **Remove** | Remove content (with optional explanatory comment) |
| **Spam** | Mark as spam |
| **Lock** | Lock post or comment |
| **Warn** | Post a distinguished warning reply |
| **None** | Scan only, no enforcement |

Separate actions can be configured for **posts**, **comments**, and **link-only posts**.

Additional moderation behavior:

- **Compliance presets** — quick policy bundles (strict commerce, report only, warn first, links banned)
- **Human-in-the-loop** — downgrades remove/spam/lock to report so mods review first
- **Strike escalation** — repeat offenders escalate from warn → report → remove
- **Strike decay** — strikes reset after a configurable number of days
- **Dedup window** — prevents re-actioning the same content within N minutes
- **Mod mail notifications** on matches
- **Webhook notifications** (Discord/Slack) on matches
- **Retry queue** — failed moderation actions are retried automatically

### Mod menu actions

**Post menu (moderators)**

- Scan for affiliate links
- Scan all comments on post
- Scan post thread (deep) — post + all nested comments
- Appeal & whitelist domain — approve content and temp-whitelist matched domain (30 days)
- Approve content — undo a removal

**Comment menu (moderators)**

- Scan for affiliate links
- Appeal & whitelist domain
- Approve content
- Clear author strikes

**Post / comment menu (all users)**

- Self-check links — scan without taking action (shows toast result)

**Subreddit menu (moderators)**

- Scan recent posts — bulk scan using the configured hour window

### Scheduled tasks

| Task | Schedule | Description |
| --- | --- | --- |
| `scanRecentPosts` | Daily at 04:00 UTC | Scans recent posts within the bulk scan window |
| `weeklyDigest` | Mondays at 09:00 UTC | Sends mod mail (and webhook if configured) with weekly stats |
| `processRetries` | Every 15 minutes | Processes queued moderation retries |

### Splash dashboard

The inline splash screen provides:

- Public rules text and link to community wiki (if configured)
- Link to **app settings** via `navigateTo`
- **Link self-check** — paste text/URLs to test detection without enforcement
- Moderation overview: total scans, matches, actions, weekly activity
- Top affiliate domains (bar chart)
- Recent activity feed with confidence badges
- Optional privacy mode — hide detailed stats when `showPublicStats` is off

Scan history is stored in Redis (audit log, domain stats, strike records).

---

## Subreddit settings

All settings are configured per subreddit under **Community app settings**.

### General

| Setting | Type | Default | Description |
| --- | --- | --- | --- |
| **Enable Affiliate Shield** | boolean | `true` | Master on/off switch |
| **Public rules text** | string | See below | Shown on the splash screen |
| **Community rules/wiki URL** | string | `""` | Optional link on splash (via `navigateTo`) |
| **Show detailed stats on splash** | boolean | `true` | When off, only aggregate counts are shown |

Default public rules text: *"This community uses Affiliate Shield to detect affiliate links in posts and comments."*

### Auto-scanning

| Setting | Type | Default | Description |
| --- | --- | --- | --- |
| **Automatically scan new posts** | boolean | `true` | `onPostSubmit`, `onPostCreate` |
| **Automatically scan new comments** | boolean | `true` | `onCommentSubmit`, `onCommentCreate` |
| **Automatically scan edits** | boolean | `true` | `onPostUpdate`, `onCommentUpdate` |
| **Scan when reported** | boolean | `true` | `onPostReport`, `onCommentReport` |
| **Enable daily scheduled scan** | boolean | `true` | Daily cron backfill of recent posts |
| **Bulk scan hours** | number | `24` | Hours of recent posts for scheduled/bulk scans (1–168) |

### Detection

| Setting | Type | Default | Description |
| --- | --- | --- | --- |
| **Compliance preset** | select | `custom` | See [Compliance presets](#compliance-presets) |
| **Detection sensitivity** | select | `standard` | `networks_only`, `standard`, or `strict` |
| **Affiliate networks to detect** | multiSelect | All five | Amazon, eBay, affiliate networks, shorteners, tracking params |
| **Minimum confidence to take action** | select | `medium` | `low`, `medium`, or `high` |
| **Additional affiliate domains** | string | `""` | Comma-separated custom blocklist |
| **Allowed domains whitelist** | string | `""` | Comma-separated domains to ignore |
| **Resolve short URLs before scanning** | boolean | `false` | Follows short links before detection |

### Actions

| Setting | Type | Default | Description |
| --- | --- | --- | --- |
| **Post action** | select | `report` | Action for affiliate links in posts |
| **Comment action** | select | `report` | Action for affiliate links in comments |
| **Link-only post action** | select | `report` | Action when the post is only an affiliate URL |
| **Human-in-the-loop** | boolean | `false` | Downgrade remove/spam/lock → report |
| **Include cleaned URLs in warnings** | boolean | `false` | Append de-affiliated URLs to warning comments |

### Eligibility & exclusions

| Setting | Type | Default | Description |
| --- | --- | --- | --- |
| **Allowed usernames** | string | `""` | Comma-separated users always exempt (no `u/`) |
| **Skip moderators** | boolean | `true` | Do not enforce on mod content |
| **Skip approved submitters** | boolean | `false` | Do not enforce on approved users |
| **Minimum karma** | number | `0` | Only enforce at/above this karma (`0` = off) |
| **Minimum account age (days)** | number | `0` | Only enforce on accounts this old (`0` = off) |

### Strike escalation

| Setting | Type | Default | Description |
| --- | --- | --- | --- |
| **Enable strike escalation** | boolean | `false` | Escalate repeat offenders |
| **Strike threshold** | number | `3` | Strikes before automatic removal (1–20) |
| **Strike decay days** | number | `90` | Days until strikes reset (`0` = never) |

Escalation path when enabled: below threshold − 1 → warn; at threshold − 1 → report; at threshold → remove.

### Notifications & messaging

| Setting | Type | Default | Description |
| --- | --- | --- | --- |
| **Send mod mail on matches** | boolean | `false` | Mod mail with match details and confidence |
| **Webhook URL** | string | `""` | Discord/Slack webhook for match notifications |
| **Weekly mod digest** | boolean | `true` | Weekly stats via mod mail (+ webhook if set) |
| **Custom report reason** | string | `""` | Override default report reason |
| **Custom warning/removal comment** | string | See below | Bot comment text on warn/remove |
| **Post explanatory comment on remove** | boolean | `false` | Reply when removing content |
| **Distinguish bot warning comments** | boolean | `true` | Mod-distinguish warning replies |
| **Sticky bot warning comments** | boolean | `false` | Sticky warning replies |

Default removal comment: *"Affiliate links are not allowed in this community. Please repost without affiliate tracking parameters."*

### Advanced

| Setting | Type | Default | Description |
| --- | --- | --- | --- |
| **Dedup window (minutes)** | number | `60` | Cooldown before same content can be actioned again |

### Compliance presets

When preset is not **Custom**, these fields are overridden:

| Preset | Sensitivity | Post / comment / link action | Human-in-the-loop | Min confidence |
| --- | --- | --- | --- | --- |
| **Strict commerce** | Strict | Remove / remove / spam | Off | Medium |
| **Report only** | Standard | Report / report / report | On | Low |
| **Warn first** | Standard | Warn / warn / warn | Off | Medium |
| **Links banned** | Strict | Remove / remove / remove | Off | Low |

---

## Development

Requires **Node.js 22+**.

```bash
npm install
npm run dev          # Playtest on Reddit (default subreddit: affiliate_shield_dev)
npm run build        # Build client and server
npm run type-check   # TypeScript check
npm run lint         # ESLint
npm run test         # Unit tests (affiliate link detection)
npm run deploy       # Type-check, lint, and upload
npm run launch       # Deploy and publish for review
npm run login        # Log CLI into Reddit
```

## Project structure

```
src/
  client/           # Splash dashboard (React, inline entrypoint)
  server/
    core/           # Scan pipeline, moderation, settings, audit log, strikes
    routes/         # API, triggers, menu, scheduler, settings validation
  shared/           # Detection logic, types, compliance presets, tests
devvit.json         # App config: settings, triggers, menu, scheduler
```

## Author

Developed by **[JPrime](https://github.com/jprimeai)** — [jprimeai/reddit-mod-app-affiliate-shield](https://github.com/jprimeai/reddit-mod-app-affiliate-shield)

## License

BSD-3-Clause
