// Note kinds and how the case sheet prints them — SPEC §5.3 Notes, §8.2 Events. Pure.
import type { NoteKind } from '../../db/types';

export const NOTE_KINDS: { value: NoteKind; label: string }[] = [
  { value: 'note', label: 'Note' },
  { value: 'review', label: 'Review' },
  { value: 'event', label: 'Event' },
  { value: 'adverse', label: 'Adverse event' },
];

/** As the case sheet prints it: adverse `⚠️ …`, review `Review: …`, others plain (SPEC §8.2). */
export function noteText(kind: NoteKind, text: string): string {
  switch (kind) {
    case 'adverse':
      return `⚠️ ${text}`;
    case 'review':
      return `Review: ${text}`;
    case 'note':
    case 'event':
      return text;
  }
}
