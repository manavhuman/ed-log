import type { Visit } from '../../db/types';
import type { News2Context } from '../../lib/calc/news2';
import { ageInYears } from '../../lib/calc/vitals';

export function news2Context(visit: Visit): News2Context {
  return { scale: visit.news2Scale, ageYears: ageInYears(visit.age), pregnant: visit.pregnant };
}
