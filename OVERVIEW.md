# Better Selector

Better Selector adds block-level hover actions and text-selection popups to Paseo assistant replies and GenUI cards, with one-click quoting into the active composer and 1:1 high-fidelity PNG screenshot capture.

## How it works

When you rest the pointer on a paragraph, heading, list, code block, table, blockquote, or GenUI card for 500ms, Better Selector tints the active block with a subtle theme-aware highlight and reveals a floating pill toolbar at the top-right corner of the block. Selecting text across one or multiple blocks immediately dismisses the hover state and opens a selection toolbar above the selection range.

The toolbar separates copy/quote actions on the left from screenshot capture on the right, and adapts automatically to Paseo light, dark, and custom themes (such as Catppuccin) via host CSS variables.

## Setup

Better Selector requires Paseo 0.19.0 or later and works in Paseo Desktop and Web clients. No external accounts, tokens, or third-party services are required.

Open Settings > Plugins > Better Selector to configure:

- Enable or disable Block Hover and Selection Popup independently.
- Toggle individual action buttons (Text, Markdown, Copy Code, Quote, Screenshot).
- Toggle automatic vertical scroll expansion when capturing screenshots of scrollable code blocks and tables.

## Capabilities, data access, and limitations

- Copy plain text, structured Markdown, or raw code block source to the system clipboard.
- Append block or selection quotes (`> ...`) directly to the matching agent composer draft and focus the input cursor at the end.
- Capture 2x high-DPI PNG screenshots into the system clipboard using offscreen DOM visual cloning, inline computed styles, and SVG foreignObject rendering, with automatic fallback to a Canvas card layout.
- Coexists cleanly with Better Paseo and GenUI without claiming timeline transformers or renderers.
- All text formatting and PNG rendering happen locally inside the client. No chat content leaves your machine.
- Floating DOM toolbars operate on Web and Desktop clients; iOS and Android native clients render the settings screen as a safe no-op.

In Settings → Plugins → Better Selector, choose Follow Paseo (Auto), 简体中文, or English. Auto uses Simplified Chinese for Chinese app locales and English otherwise. Changes take effect immediately.
