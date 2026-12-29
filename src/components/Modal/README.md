# Modal

Native `<dialog>` presented through a React portal to `document.body`. Existing
consumers keep their JSX and change only the import to this component. The 19
migrated uses cover `open`, `title`, `width`, `footer={null}`, `className`,
`centered`, `closable`, `keyboard`, `maskClosable`, `maskStyle`, `onCancel`, and
`data-testid`. `visible` is supported as a legacy alias; `open` takes precedence.
This is a compatibility subset, not the complete Ant API (no static methods).
Dialogs are centered by default; pass `centered={false}` to opt out.

Modal styles use app-owned `app-modal*` classes. The local stylesheet supplies
baseline geometry in a CSS layer, so existing theme and component overrides
still win. Browser defaults live in `src/assets/css/base.scss`; no global library
stylesheet is required. Existing `!important` overrides remain unchanged.

## Operation flows

- V3 exchange opens allowance dialogs from inside `ConfirmOperation`. Each dialog
  uses its own portal and native modal layer. The parent stays mounted and inert
  while a child is active; closing the child returns focus to its opener.
- Send and Send V1 keep submit/sign/pending/result states inside one confirmation.
- Exchange V1 keeps allowance and transaction stages inside one dialog.
- Staking closes its options dialog and opens a sibling operation-status dialog.
- Wallet connection and operation-progress dialogs disable Escape where their
  existing consumers request `keyboard={false}`.

Only the top dialog handles dismissal. Native Escape/default close is prevented;
`onCancel` requests closure from the controlled parent. The scroll lock is shared
across open dialogs and released after the final one closes. Scrollbar padding
compensates only a measured width increase, so stable gutters are not counted
twice. Content mounts on
first open and remains mounted while hidden unless `destroyOnClose` is set.
Focus initially goes to the dialog content, avoiding an automatic focus on a
transaction confirmation action. Explicit autofocus is respected.

Floating notifications retain a stable portal host moved into the active dialog,
so they remain interactive despite native dialog inertness. Moving between layers
does not remount the notification or restart its timer.

Verified in browser: nested allowance closure via button/Escape, focus restoration,
parent form-state preservation, scroll-lock lifetime, interactive error messages,
wallet Escape lock, and 390px mobile sizing. Compared against Ant with the same
content: width, height, position, padding, background and radius match.
No wallet transaction is required by these checks.
