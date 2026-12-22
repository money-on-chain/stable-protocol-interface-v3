# AppNotification

`AppNotification` is a semantic, theme-aware notification component designed for consistent messaging across the dApp. It replaces the need for external alert components such as Ant Design’s `Alert`, providing full control over styling, behavior, and integration with the application’s design system.

This documentation is a **work in progress** and will be expanded as the component reaches its final implementation.

---

## ✨ Overview

The component supports:

- Notification types (`neutral`, `info`, `success`, `warning`, `error`, `brand`)
- Optional icons
- Optional title
- Rich HTML or JSX content
- Customizable action buttons or links
- Dismiss button
- Auto-close with configurable timeout
- Compact mode for dense layouts

It integrates with the shared `NotificationProvider` and `GlobalNotificationCenter`.

---

## 📦 Basic Usage (Draft)

```tsx
import { AppNotification } from "./AppNotification";

<AppNotification
    type="success"
    title="Transaction confirmed"
    content="Your tokens were successfully sent."
/>;
```

---

## 🎨 Notification Types

```ts
export type AppNotificationType =
    | "neutral"
    | "info"
    | "success"
    | "warning"
    | "error"
    | "brand";
```

### Type descriptions

- **neutral** – Non-critical, low-importance contextual information.
- **info** – Informational messages requiring attention but not urgent.
- **success** – Indicates a successful action or confirmed transaction.
- **warning** – Highlights potential issues that may require caution.
- **error** – Represents failed operations or blocking issues.
- **brand** – Used for protocol/product announcements or branded messages.

---

## 🧩 Props (Draft)

| Prop          | Type                      | Description                                    |
| ------------- | ------------------------- | ---------------------------------------------- |
| `type`        | `AppNotificationType`     | Semantic and visual style of the notification. |
| `icon`        | `ReactNode`               | Icon displayed on the left.                    |
| `title`       | `ReactNode`               | Optional title.                                |
| `content`     | `ReactNode`               | Main message content.                          |
| `actions`     | `AppNotificationAction[]` | Buttons/links shown under the content.         |
| `dismissible` | `boolean`                 | Shows a close button if enabled.               |
| `autoClose`   | `number`                  | Auto-dismiss after N milliseconds.             |
| `compact`     | `boolean`                 | Reduces padding and font sizes.                |
| `style`       | `CSSProperties`           | Inline style overrides.                        |
| `className`   | `string`                  | Custom class names.                            |

---

## 🧭 Examples (Draft)

### With actions

```tsx
<AppNotification
    type="warning"
    title="High slippage detected"
    content="Proceed with caution."
    actions={[
        { key: "review", label: "Review settings", onClick: handleReview },
        { key: "docs", label: "Learn more", href: "/docs/slippage" },
    ]}
/>
```

### Auto-closing

```tsx
<AppNotification type="info" content="Settings updated" autoClose={5000} />
```

---

## 🧱 Styling Notes

The component relies on theme variables such as:

- `--notification-[type]-background`
- `--notification-[type]-text`
- `--notification-[type]-filter`

A full design pass will be added when the visual implementation is finalized.

---

## 🚧 Pending Work

- Confirm final layout and spacing
- Add icons per type
- Accessibility notes (keyboard handling, ARIA roles)
- Unit tests and interaction edge cases

---

## 📜 Internal Use

This component is part of the mimLABS interface system and is not intended for standalone distribution.

## Application integration

There is one `NotificationProvider`, mounted in `src/index.tsx` above `WalletProvider`. It covers routed pages and wallet-owned account/connection modals, including content rendered through React portals. Do not add providers in individual project layouts: that would create isolated queues.

ROC, Flipmoney, and MOC (also used by MOC V1) each mount one `GlobalNotificationCenter` below the header. Layout-specific protocol/price/veto alerts use stable notification IDs and the shared `AppNotification` center delivery mode. MOC V1 retains its own price-provider validity check. RPC errors use the same inline `RpcErrorAlert` as ROC and Flipmoney.

The center remains an in-page region. Transient errors use the separate floating viewport described below. Notifications, modals, and layout containers now use app-owned components.

### Floating errors

Use `notify({ placement: "toast", type: "error", role: "alert", title, content,
dismissible: true, autoCloseAfterMs: 10000 })` for transient wallet and staking
errors. The root provider renders these once in `NotificationToastViewport`, using
a non-modal native popover above dialogs (with fixed positioning as a fallback).
It does not take focus or block interaction with the page. Protocol notices keep
the default `placement: "center"` and appear only below the header.

Clipboard confirmations use `CopyButton` tooltips rather than notifications.

## Notification lifecycle and local history

The provider remains compatible with existing `notify()` and `AppNotification`
consumers. Center-delivered AppNotification entries represent active states.
`dismiss`, `markRead` and `resolve` are separate actions: hiding or reading never
marks a network healthy or completes an operation. Source unmount resolves its
state entry. Network/protocol states are not persisted.

Structured `record` data opts events into browser-local history. Plain-text legacy
toasts receive records automatically. JSX and callbacks are never serialized.
Storage is separated by project, configured chain and connected account, limited
to 100 events / 30 days. Persisted snapshots contain facts and read state only;
routes, pending-action flags and callbacks are session-only, including when
reading older records. Reloading does not restore active toasts or their actions. Corrupt or unavailable storage falls back to memory.
There is no indexer or backend integration for notifications.

## Active notices and history

Active notices sit at the lower right; history opens at the upper right below
the menu. Native popover hosts stay inside the active dialog's inertness boundary.
While history is open, the active surface shows one compact notice and an overflow
count; the history height is bounded to reserve space below. Expanding that batch
closes history and expands locally upward. Existing timer instances remain mounted
through all display changes, so no expiration is restarted. Passive overflow
notices expire even before being expanded.

Compact mode shows the newest active group, with one or two inset backing cards
and a “+N notifications” label when more remain. Both the label and the exposed
backing cards expand the
**active notices in place**, inside a bounded scrollable container with a collapse
control. Expansion animates height briefly, respects reduced motion and pauses
expiration while the active list is being consulted. Collapsing preserves the
remaining lifetime of notices that stay in the compact set.

Messages with `requiresAction` or actions have no automatic timeout, even if a
caller supplies one. Passive notices retain their configured timeout; hover,
keyboard focus and expanded consultation pause it. A small countdown and receding
bottom edge communicate expiration, not transaction progress.

The bell opens the history panel. It is a single list with soft background/font
changes for unread entries, relative times and contextual actions. Clicking an
entry marks it read, without resolving pending work. “Mark all as read” is a
secondary text action. No filter tabs, unread dots or checkmark controls.

## Operation grouping

Supply `groupId` to update one operation/context instead of creating a duplicate.
The latest update moves the group to the front, refreshes its presentation and
updates the same history record. Independent events without group IDs stay
separate. Group revisions may retrigger attention when appropriate.

## Approval recovery pilot

The shared Allowance component records submitted approval hashes, account, route
and status independently of the modal. OperationRecovery reconciles receipts on
mount, focus and every five seconds. Missing receipts and RPC errors remain
pending. Pending entries are not expired by history retention; terminal records
expire after 30 days. Confirmations update the same group and history entry.

Recovery restores receipt tracking and a link to review the operation, not its
form values or an executable continuation. It never replays a signature after
reload. Other transaction flows have not been migrated to persistent tracking.

## Surface attention

`attention: true` plus `requiresAction: true` highlights `attentionTarget`, a live
HTMLElement. Without a target, the current app modal is used if available. A
noninteractive gradient edge is added temporarily and removed at completion,
cancellation or resolution. It preserves the surface styling; repeated requests
on one target restart one edge. Reduced motion uses a brief static highlight.
No global screen glow or sound is used.

## Development playground and validation

“DEV · Notificaciones” is available only in Vite development and excluded from
production builds. It includes every severity, history-only entries, attention,
global states, simultaneous notices, grouped updates, an inbox opener and nested
modal controls. Examples simulate operations without wallet requests.

Unit checks: `node --experimental-strip-types --test
src/components/Notifications/{notificationPolicy,toastGroups,storage}.test.js`.
Also validate scoped ESLint, TypeScript and a Vite production build. Interactive
checks cover expansion in place, paused countdowns, exclusive history/toast
views, read-versus-resolve semantics, nested dialogs and the surface glow. Real
wallet sequencing is outside this component verification.

Floating notices use one low-contrast surface with a shared, integrated expansion
footer. Severity is carried by a softly tinted background, a narrow leading accent,
colored icons and expiry edges: neutral gray, information blue, success green,
warning amber and error red. Primary text retains the theme foreground contrast. Actions use a compact soft fill aligned with the message,
without pill outlines. Native default icons use SVG masks for reliable contrast
on both themes. These styles are scoped to the floating surface.

Light-mode notification surfaces use stronger secondary text and link colors,
plus a tinted unread background. The changes are scoped to notifications; shared
project theme tokens stay unchanged. Development theme preview buttons do not
write preferences and reset on reload. Interactive checks covered light-mode
history/action legibility, clicking exposed backing cards, and independent primary
actions that do not expand the stack.

Cached completed approval outcomes never recreate actionable startup alerts. Only
pending transaction receipts are rechecked against the network before a new
outcome is emitted. Current state sources can independently emit fresh alerts on
mount. No callbacks or old workflow actions are reconstructed after reload.

Regression coverage includes informational snapshot restoration, exclusion of
session action fields from storage, and scope-isolated clearing. Browser checks
verified reload removes old actions/pending labels and inline confirmation can be
cancelled with Escape without deleting records.
