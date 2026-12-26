import { CHAPTERS_PART_1, PART_1_META } from './chaptersPart1';
import { CHAPTERS_PART_2, LABS_PART_2, PART_2_META } from './chaptersPart2';
import { CHAPTERS_PART_3, LABS_PART_3, PART_3_META } from './chaptersPart3';
import { CHAPTERS_PART_4, LABS_PART_4, PART_4_META } from './chaptersPart4';
import {
  CHAPTER_27,
  PART_5_META,
  PRACTICAL_LABS_27,
} from './chaptersPart5Labs';
import { FORMULA_SHEETS, FORMULA_SHEETS_BY_ID } from './formulaSheets';
import {
  getPresetCircuit,
  PRESET_CIRCUITS,
  PRESET_LIST,
  type PresetEntry,
} from './presets';
import { REVISION_TESTS } from './revisionTests';
import type {
  Chapter,
  Flashcard,
  LabChallenge,
  PartMeta,
  RevisionTest,
} from './types';

export * from './types';

export interface TaggedFlashcard extends Flashcard {
  partNumber: number;
}

export const PARTS: PartMeta[] = [
  PART_1_META,
  PART_2_META,
  PART_3_META,
  PART_4_META,
  PART_5_META,
];

export const CHAPTERS: Chapter[] = [
  ...CHAPTERS_PART_1,
  ...CHAPTERS_PART_2,
  ...CHAPTERS_PART_3,
  ...CHAPTERS_PART_4,
  CHAPTER_27,
].sort((a, b) => a.number - b.number);

export const ALL_LABS: LabChallenge[] = [
  ...LABS_PART_2,
  ...LABS_PART_3,
  ...LABS_PART_4,
  ...PRACTICAL_LABS_27,
];

export const ALL_FLASHCARDS: TaggedFlashcard[] = CHAPTERS.flatMap((chapter) =>
  chapter.flashcards.map((card) => ({
    ...card,
    chapterNumber: card.chapterNumber ?? chapter.number,
    partNumber: chapter.partNumber,
  })),
);

export {
  PART_1_META,
  PART_2_META,
  PART_3_META,
  PART_4_META,
  PART_5_META,
  CHAPTERS_PART_1,
  CHAPTERS_PART_2,
  CHAPTERS_PART_3,
  CHAPTERS_PART_4,
  CHAPTER_27,
  LABS_PART_2,
  LABS_PART_3,
  LABS_PART_4,
  PRACTICAL_LABS_27,
  REVISION_TESTS,
  FORMULA_SHEETS,
  FORMULA_SHEETS_BY_ID,
  PRESET_CIRCUITS,
  PRESET_LIST,
  getPresetCircuit,
  type PresetEntry,
};

const CHAPTER_MAP = new Map<number, Chapter>(CHAPTERS.map((c) => [c.number, c]));
const LAB_MAP = new Map<string, LabChallenge>(ALL_LABS.map((l) => [l.id, l]));
const REVISION_TEST_MAP = new Map<string, RevisionTest>(
  REVISION_TESTS.map((t) => [t.id, t]),
);

export function getChapterByNumber(num: number): Chapter | undefined {
  return CHAPTER_MAP.get(num);
}

export function getLabById(id: string): LabChallenge | undefined {
  return LAB_MAP.get(id);
}

export function getLabForChapter(chNum: number): LabChallenge | undefined {
  const ch = CHAPTER_MAP.get(chNum);
  if (ch?.labIds && ch.labIds.length > 0) {
    const linked = LAB_MAP.get(ch.labIds[0]);
    if (linked) return linked;
  }
  return ALL_LABS.find((l) => l.chapterNumber === chNum);
}

export function getLabsForChapter(chNum: number): LabChallenge[] {
  const ch = CHAPTER_MAP.get(chNum);
  if (ch?.labIds && ch.labIds.length > 0) {
    const seen = new Set<string>();
    const out: LabChallenge[] = [];
    for (const id of ch.labIds) {
      const lab = LAB_MAP.get(id);
      if (lab && !seen.has(lab.id)) {
        seen.add(lab.id);
        out.push(lab);
      }
    }
    if (out.length > 0) return out;
  }
  return ALL_LABS.filter((l) => l.chapterNumber === chNum);
}

export function getRevisionTestById(id: string): RevisionTest | undefined {
  return REVISION_TEST_MAP.get(id);
}

export function getPartByNumber(num: number): PartMeta | undefined {
  return PARTS.find((p) => p.number === num);
}

export function getChaptersByPart(partNumber: number): Chapter[] {
  return CHAPTERS.filter((c) => c.partNumber === partNumber);
}

export function getFlashcardsForChapter(chapterNumber: number): TaggedFlashcard[] {
  return ALL_FLASHCARDS.filter((c) => c.chapterNumber === chapterNumber);
}

export function getFlashcardsForPart(partNumber: number): TaggedFlashcard[] {
  return ALL_FLASHCARDS.filter((c) => c.partNumber === partNumber);
}
