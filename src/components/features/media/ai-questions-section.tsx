/**
 * "Ask Cue": suggested questions for the site's AI assistant, as ONE unframed
 * row of the standard chips (DESIGN.md -> Components -> Chips; Title, person
 * and search pages -> Ask Cue). A short muted label led by the assistant's
 * chat glyph (the one its idle bubble uses), then the chips: one scrolling
 * line on phones, wrapping on wider screens. It sits right under Deep dive,
 * the two making the page's "curiosities". Clicking a chip opens the
 * assistant with that question (unchanged).
 *
 * It used to sit in a glowing outlined panel with a spark icon, a heading and an
 * "Opens AI chat" hint, the questions in a grid of bordered buttons, and a
 * phone-only "See more" that hid half of them.
 */

"use client";

import { MessageCircle } from "lucide-react";

interface AIQuestionsSectionProps {
  questions: string[];
  title: string;
  year?: string;
  tmdbId: number;
  className?: string;
}

/**
 * Dispatch a custom event to trigger the AI chat with a specific question.
 * The AssistantFloaty listens for this event.
 * Appends movie context so the AI knows which movie the question is about.
 */
function triggerAIChat(question: string, title: string, year: string | undefined, tmdbId: number) {
  // Append movie context to the question for the AI agent
  const contextSuffix = year
    ? ` [About: ${title} (${year}), TMDB ID: ${tmdbId}]`
    : ` [About: ${title}, TMDB ID: ${tmdbId}]`;

  const event = new CustomEvent("ai-chat-trigger", {
    detail: { message: question + contextSuffix },
  });
  window.dispatchEvent(event);
}

export function AIQuestionsSection({ questions, title, year, tmdbId, className }: AIQuestionsSectionProps) {
  if (!questions?.length) return null;

  return (
    <section className={className} aria-labelledby={`ask-cue-${tmdbId}`}>
      <div className="flex flex-col gap-2 md:flex-row md:items-baseline md:gap-4">
        <h2
          id={`ask-cue-${tmdbId}`}
          className="flex shrink-0 items-center gap-1.5 px-4 text-sm font-medium text-muted-foreground md:pl-8 md:pr-0 lg:pl-12"
        >
          <MessageCircle aria-hidden className="size-4 shrink-0" />
          <span>
            Ask Cue<span className="sr-only"> about {title}</span>
          </span>
        </h2>
        {/* Phones: one line that scrolls to the screen edge. md+: wraps. */}
        <ul className="flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-hide md:flex-wrap md:overflow-visible md:pl-0 md:pr-8 lg:pr-12">
          {questions.map((question, index) => (
            <li key={index} className="shrink-0 md:shrink">
              <button
                type="button"
                onClick={() => triggerAIChat(question, title, year, tmdbId)}
                className="inline-flex min-h-10 items-center whitespace-nowrap rounded-full bg-muted px-3 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground md:min-h-8 md:whitespace-normal"
              >
                {question}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
