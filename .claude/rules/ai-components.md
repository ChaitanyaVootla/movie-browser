---
paths:
  - "src/components/features/ai/**/*.tsx"
  - "src/components/features/ai/**/*.ts"
---

# AI Assistant Components

## Modular Structure

`src/components/features/ai/` (14 files):

**Core:**
- `assistant-floaty.tsx` - Main orchestrator (state, mobile drawer)
- `types.ts` - Shared types (FloatyState, PromptConfig, etc.)
- `prompts.ts` - Prompt generation functions
- `index.ts` - Re-exports

**Views:**
- `idle-circle.tsx` - Floating bubble (idle state)
- `minimal-view.tsx` - Collapsed chat with prompt pills
- `expanded-chat.tsx` - Full chat view
- `mobile-chat-drawer.tsx` - Vaul drawer for mobile

**Chat UI:**
- `chat-tags.tsx` - Tag-based message UI
- `rich-message-content.tsx` - Rich content rendering
- Reply text in all three views (minimal, expanded via `rich-message-content.tsx`, mobile drawer) goes through ONE cleaner, `toChatText` in `src/lib/ai/parse-media-tags.ts` (tags out, markdown flattened, quotes in prose kept). Don't add a per-view replace chain again; the three used to drift (one stripped every `"`, another kept markdown when a reply had no tags)
- `poster-card-large.tsx` - Large poster cards in chat
- `media-chip.tsx` - Compact media chips
- `tune-tag-text.ts` / `tune-tag.ts` / `tune-tag-slot.tsx` / `tune-pill.tsx` - `[TUNE:…]` tag: strip from text (eager, no imports), validate + pill + `recs-tune` bridge (lazy). See `ai-agent.md` → `[TUNE:…]` contract

**Entry points:**
- `cue-entry.tsx` - `CueEntryButton` (+ `openCue`) — the ONE way a surface opens Cue (`ai-chat-trigger`, `cue_taste_entry` analytics, optional `prefill`)
- `use-chat-trigger.ts` - floaty's `ai-chat-trigger` listener (send vs prefill) + `useFocusOnSignal`

**Utilities:**
- `ai-icon.tsx` - Animated AI icon component
- `ai-animations.tsx` - Animation variants

## State Flow

```
idle → active (user interacts) → expanded (user expands)
  ↑__________________________|  (X / Escape — dismiss)
```

**Control conventions (June 2026, do not regress):** X always dismisses to the
idle bubble and never clears the conversation; "New conversation" (RotateCcw,
shown only when messages exist) is the sole destructive action. Minimal view:
Send · Expand · X. Expanded header: New · Collapse · X. Mobile drawer header:
New · ChevronDown.

## Prompt Functions

```typescript
import { getContextualPrompts, IDLE_PROMPTS } from "./prompts";

// Context-aware prompts based on current page
const prompts = getContextualPrompts(pageContext);

// Random idle prompts for the bubble
const idlePrompt = pickRandom(IDLE_PROMPTS);
```

## Mobile Behavior

- Uses Vaul drawer on mobile
- Idle bubble positioned above MobileBottomNav:
  `bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))]`
- Auto-closes when clicking poster cards for navigation
- Virtual keyboard: Android handled by `interactive-widget=resizes-content`
  (root layout viewport export) — drawer `max-height: 92dvh` tracks the
  keyboard natively and Vaul `repositionInputs` MUST stay disabled there
  (`repositionInputs={IS_IOS}` — re-enabling it on Android re-creates the
  keyboard-height gap, Jun 12 2026); iOS handled by Vaul `repositionInputs`
  (drawer) and `useKeyboardInset()` (desktop floating views). Input focus:
  in `onAnimationEnd`, only when the conversation is empty (existing
  messages = user wants to read them, not the keyboard).
  See `.claude/rules/pwa-mobile.md`.

## Analytics Integration

AI components track user intent via `useAnalytics` hook (client-side):

| Component | Event | When |
|-----------|-------|------|
| `idle-circle.tsx` | `ai_chat_open` | User clicks/taps the floating bubble |
| `expanded-chat.tsx` | `ai_chat_submit` | User sends a message (Enter or button) |
| `minimal-view.tsx` | `ai_chat_submit` | User sends a message in compact view |

This is separate from server-side `trackAIUsage()` (which tracks tokens/cost per invocation). Client tracking captures user *intent to chat* before server processing.

Pattern: import `useAnalytics`, destructure the convenience method, call it inside the existing handler *before* the action (non-blocking).

## Adding New Prompts

Edit `prompts.ts`:

```typescript
export function getMovieDetailPrompts(title: string, aiQuestions?: string[]) {
  const prompts = [
    { label: "Is it worth watching?", prompt: `Should I watch ${title}?` },
    // ... add more
  ];
  // Include AI-generated questions if available
  if (aiQuestions?.length) {
    prompts.push(...aiQuestions.map((q) => ({ label: truncateForButton(q), prompt: q })));
  }
  return prompts;
}
```
