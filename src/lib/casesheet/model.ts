// buildCaseSheetModel (SPEC §8.1) — pure: data + options → blocks of lines.
import { buildBriefModel } from './brief';
import {
  diagnosisBlock,
  dispositionBlock,
  eventsBlock,
  investigationsBlock,
  labsTrendBlock,
  planBlock,
  treatmentBlock,
} from './clinical';
import { makeCtx } from './context';
import { headerBlock, historyBlock, oeBlock, wtHtBlock } from './header';
import { ioBlock, monitoringBlock, printTable } from './monitoring';
import type {
  Block,
  CaseSheetData,
  CaseSheetModel,
  CaseSheetOptions,
  SheetSettings,
} from './types';

export function buildCaseSheetModel(
  data: CaseSheetData,
  options: CaseSheetOptions,
  settings: SheetSettings,
): CaseSheetModel {
  if (options.format === 'brief') return buildBriefModel(data, options, settings);
  const c = makeCtx(data, options, settings);
  const blocks = [
    headerBlock(c),
    wtHtBlock(c),
    historyBlock(c),
    oeBlock(c),
    diagnosisBlock(c),
    investigationsBlock(c),
    labsTrendBlock(c),
    treatmentBlock(c),
    monitoringBlock(c),
    ioBlock(c),
    eventsBlock(c),
    planBlock(c),
    dispositionBlock(c),
  ].filter((b): b is Block => b !== null);
  return { blocks, printTable: printTable(c) };
}
