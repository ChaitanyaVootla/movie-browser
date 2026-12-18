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

**Control conventions (June 2026, updated Dec 2026, do not regress):** X always
dismisses to the idle bubble and never clears the conversation; "New conversation"
(RotateCcw, shown only when messages exist) is the sole destructive action. The
HEADER holds the window controls on every surface: compact New · Speaker · Expand · X,
expanded New · Speaker · Collapse · X, drawer New · Speaker · ChevronDown (all
`ICON_BUTTON`). The INPUT ROW is always input · mic · primary (`ComposerActions`):
the primary disc is voice chat while the box is empty, send once there is text or
while voice chat is on. Don't put window controls back in the input row. Recipes:
DESIGN.md → Components (Cue input row, Cue voice stage, Cue bubble).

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
| `idle-circle.tsx` | `ai_chat_open` | User clicks/taps the floating bubble (main area or the "Talk to Cue" waveform) |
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

## Voice (Dec 2026, `voice/`)

Like other chat apps: the text box always works, plus two buttons in every input row.

- **Mic = dictation** (`VoiceButton`): words stream into the text box as you speak; it stops
  after ~2.5 s of silence or a tap; nothing is sent until the visitor presses send. Typed text
  already in the box is kept (`onDictationStart` / `onDictation` in `assistant-floaty.tsx`).
- **Waveform = voice chat** (the primary disc in `ComposerActions` while the box is empty, and the
  bubble's waveform segment, which opens the chat and starts voice chat in one tap) → `VoiceStage`:
  hands-free.
  The mic stays open; `turn-detector.ts` (pure, tested) decides speech-start (150 ms loud),
  end of turn (1 s quiet) and barge-in (talking over Cue). Barge-in ACCUMULATES 300 ms of loud
  frames (a quiet frame drains at half speed) above max(0.04, 2.5 × Cue's echo floor), learned in
  the first 300 ms of each reply. The first version needed 320 ms UNBROKEN above a fixed 0.06,
  which syllable gaps and the browser's echo cancellation (it ducks your voice while Cue plays)
  made unreachable on a real webcam mic (Dec 2026). The dev voice log (`NEXT_PUBLIC_VOICE_LAB=1`) prints "mic peak / Cue's
  echo / interrupts at" after each reply: tune from those numbers, not from guesses. The fake
  Playwright mic cannot test barge-in. Each turn is one Transcribe session with ~0.7 s of
  pre-roll so the first words are not clipped. **An interruption's audio starts at its ONSET**
  (`TurnDetector.lastBargeOnset` − 350 ms, from a 3 s ring of recent frames), not at the
  moment barge-in is confirmed: confirming takes 0.3-2 s, so a fixed 0.7 s pre-roll lost the
  first 2-3 words of every interruption (Dec 2026). Cue also DUCKS to 25 % from the second loud
  frame (`mayBeInterrupting` → `RobotSpeaker.duck`), so echo cancellation squashes less of the
  visitor's voice. Cue's reply is spoken, then it listens again. End leaves it.
- **Voice chat ends by itself** (`cue-voice.tsx`, only while just listening): 60 s with no
  question heard since Cue last spoke, 10 min in total, or 10 s with the tab hidden. The
  notice line says why. Without these, a TV near a forgotten tab could chat with Cue all day
  and spend the SITE-WIDE Transcribe/Polly daily allowance for everyone (the per-visitor chat
  limits and daily budgets already cap the bill at roughly $3/day). A two-note chime
  (`RobotSpeaker.chime`, made with oscillators, no file) plays when listening starts (mic
  frames during it are ignored) and when it ends.
- **Navigation goes at once.** `useChatStream({ onNavigate })`: a reply that ran `navigate_to`
  changes the page when it finishes (Cue's reply says "Opening Moana 2 now", so a "Go" button
  contradicted it). Mobile uses `navigateFromOverlay`; a typed request closes the drawer, a
  spoken one keeps it open (voice chat lives in it). `pendingNavigation` + its button remain
  only for a surface that passes no `onNavigate`. **The path MUST be canonical (slugged)**:
  `api/ai/chat` runs `canonicalNavigation()` (`server/ai/navigation-canonical.ts`) on
  `extractNavigation`. A slugless `/movie/123` gets the proxy's 308, a 308 mid client-navigation
  loses the RSC header (Cloudflare strips `rsc` without `_rsc`), Next falls back to a FULL page
  load and Cue's chat closes and forgets the conversation (prod, Dec 18 2026).
- **Every chat view renders the same chips.** The compact panel and the mobile drawer strip all
  tags from the text, so any tag kind they do not render as a chip is simply LOST. They showed
  only ratings/watch/person: a cited link (`[SOURCE:url|title]`) appeared as "Here you go:" and
  nothing (prod, Dec 18 2026). They now render trailer and source chips too
  (`minimal-view.test.tsx`). When adding a tag kind, add it to all three views.
- **Speech to text**: Amazon Transcribe streaming THROUGH OUR SERVER, not a presigned
  websocket in the browser (that could stream for hours with nothing able to stop it).
  `server/ai/stt-sessions.ts` + `api/ai/voice/session/**` (create / SSE events / audio chunks /
  end). Caps: 60 s per turn, 8 s idle, 90 s wall clock, per-visitor limits
  (`checkTranscribeRateLimit`), site-wide 2 h/day (`STT_DAILY_SECONDS_BUDGET`). $0.01/min.
  Chrome's built-in Web Speech was dropped: the owner found it inaccurate, and it does not
  exist in Firefox or iOS home-screen apps. `live-transcriber.ts` keeps one upload in flight so
  chunks arrive in order without sequence numbers.
- **Text to speech**: Polly standard via `/api/ai/speak` + a Web Audio effect
  (`robot-audio.ts`); voices in `lib/ai/voice-presets.ts` (default "sassy", owner's pick).
  Caps: 800 chars, per-visitor limits, 300k chars/day (neural counts 4x). **The voice says
  only what the chat text shows**: `toSpokenText` and `toChatText` both start from
  `stripTagsForText` (`nameInlineTags` in `parse-media-tags.ts`): a title/person tag inside a
  sentence becomes its name in both; one standing alone (after a finished sentence, its own
  line, a row of chips) is dropped from both. Before, the voice named every tag, so a
  `[PERSON:…]` after the last sentence was read aloud but only shown as a chip.
- Replies are spoken once, after streaming ends, only if `live` (never restored history);
  turning voice replies on never reads the reply already on screen.
- The mic needs `Permissions-Policy: microphone=(self)` (`next.config.mjs`).
- `voice-lab.tsx` is a DEV-ONLY panel (voices with previews, play latest reply, mic check with
  the device Chrome actually opens + level + event log). Never rendered in production builds,
  and hidden in dev too unless `NEXT_PUBLIC_VOICE_LAB=1` (owner's call, Dec 18 2026). Turn it
  on to read the barge-in numbers below.
- Compact view: the last question shows above the answer, and it has New chat (↻).
- **The stage** (Dec 2026 redesign, "the lamp and the subtitle"): `VoiceStage` in
  `voice-controls.tsx` is a thin wrapper (null unless live; `next/dynamic` loads
  `voice-stage.tsx` + `voice-lamp.tsx` + `voice-stage.module.css`, preloaded on hover/focus
  of the waveform buttons via `preloadVoiceStage`). Size `dock` (strip above the input) or
  `hero` (centred in the body, only when voice starts on an EMPTY conversation in the
  expanded chat or drawer). Each view picks ONE slot in JS; never render two stages.
  The compact panel is always dock. Every view keeps the question and the full reply on
  screen while live (a regression once hid them in the compact panel; the owner wants the
  transcript). The lamp renders `AISparkIcon` itself and animates its `path[data-ray]`
  transforms; never draw glow/halo/beam around it or copy its paths.
- The lamp reads `getLevel()` (mic) and `getOutputLevel()` (Cue's audio, an
  `AnalyserNode` after the compressor in `robot-audio.ts`) in ONE rAF loop that runs only
  while the stage is mounted and the tab is visible, writing DOM styles directly (no React
  state per frame). The hero (empty chat only) captions Cue's reply one sentence at a time
  via `getSpeechProgress()` (`caption.ts`: `splitSentences`, `sentenceAt`), polled every
  150 ms; the dock does not repeat the reply.
  "Thinking" stays up until sound actually plays (fetching Polly takes a moment).
- The stage is NOT `aria-live`; one sr-only `role="status"` announces state changes only.
