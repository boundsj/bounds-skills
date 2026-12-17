import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { SectionCard } from "./cards";
import { paper, sec } from "./theme";

/** A scene and how long it runs, in seconds. */
export type Part = { seconds: number; Scene: () => React.ReactNode };

/** One feature: a black card names it, then its scene plays. */
export type Section = Part & { title: string; subtitle?: string };

/** The whole video: an intro, one carded section per feature, and an outro. */
export type Program = { intro: Part; sections: Section[]; outro: Part };

type Placed = { from: number; to: number; Scene: () => React.ReactNode };
type Card = { from: number; eyebrow: string; title: string; subtitle?: string };
export type Timeline = { scenes: Placed[]; cards: Card[]; seconds: number };

const CARD_SECONDS = 2;
const CARD_OVERLAP = 0.4;

/**
 * Places every scene and card in seconds. Each section opens on a black card that covers the cut:
 * the card fades in over the last CARD_OVERLAP seconds of one scene and out over the first
 * CARD_OVERLAP seconds of the next. The outro overlaps the last section by the same amount.
 */
export function buildTimeline({ intro, sections, outro }: Program): Timeline {
  const scenes: Placed[] = [{ from: 0, to: intro.seconds, Scene: intro.Scene }];
  const cards: Card[] = [];
  let end = intro.seconds;
  for (const [index, section] of sections.entries()) {
    const cardFrom = end - CARD_OVERLAP;
    cards.push({ from: cardFrom, eyebrow: String(index + 1).padStart(2, "0"), title: section.title, subtitle: section.subtitle });
    const from = cardFrom + CARD_SECONDS - CARD_OVERLAP;
    end = from + section.seconds;
    scenes.push({ from, to: end, Scene: section.Scene });
  }
  const outroFrom = end - CARD_OVERLAP;
  scenes.push({ from: outroFrom, to: outroFrom + outro.seconds, Scene: outro.Scene });
  return { scenes, cards, seconds: outroFrom + outro.seconds };
}

/** Plays a built timeline on white paper, with each section's card over the cut into it. */
export function TimelineView({ timeline }: { timeline: Timeline }) {
  return (
    <AbsoluteFill style={{ background: paper }}>
      {timeline.scenes.map(({ from, to, Scene }) => (
        <Sequence key={from} from={sec(from)} durationInFrames={sec(to - from)}>
          <Scene />
        </Sequence>
      ))}
      {timeline.cards.map((card) => (
        <Sequence key={card.title} from={sec(card.from)} durationInFrames={sec(CARD_SECONDS)}>
          <SectionCard eyebrow={card.eyebrow} title={card.title} subtitle={card.subtitle} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}
