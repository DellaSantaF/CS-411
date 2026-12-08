import type { AssessmentPhase } from './contracts.ts';

export const assessmentRubric = [
  {
    title: 'Where is the force vector?',
    maxPoints: 2,
    criteria: [
      '1 point: the arrow starts on the car.',
      '1 point: the arrow points horizontally to the right. Arrow length does not matter.',
    ],
  },
  {
    title: 'Calculate the electric force.',
    maxPoints: 2,
    criteria: [
      '2 points: sets up Coulomb’s law with both charges, k, and separation squared in the denominator, then substitutes the given values in the correct places. Ignore arithmetic and rounding differences.',
      '1 point: shows the right Coulomb relationship but has exactly one essential factor missing or misplaced (for example, one charge), or uses the separation without squaring it.',
      '0 points: does not show a recognizable Coulomb-force setup, or has multiple essential factors missing.',
      'If no working is shown, award full credit only when the final value is clearly consistent with about 0.216 N; do not use percentage bands.',
    ],
  },
  {
    title: 'What does spin change?',
    maxPoints: 3,
    criteria: [
      '1 point: says the spinning sphere follows a deflected or curved path compared with the non-spinning sphere.',
      '1 point: identifies spin or rotation as producing the additional force.',
      '1 point: explains the force through differing airflow or pressure around the sphere, or names the Magnus effect.',
    ],
  },
  {
    title: 'What affects the force of the spinning sphere?',
    maxPoints: 4,
    criteria: [
      'Award 1 point for each distinct relevant quantity: spin/rotation (or lift coefficient), fluid density, relative speed, and sphere size/cross-sectional area.',
      'Accept clear equivalent wording; do not award multiple points for synonyms of the same quantity.',
    ],
  },
  {
    title: 'Calculate the force due to spin.',
    maxPoints: 2,
    criteria: [
      '2 points: sets up the Magnus-force relationship with the relevant given quantities, including speed squared, and substitutes them in the correct places. Unused values need not be discussed. Ignore arithmetic and rounding differences.',
      '1 point: shows the right Magnus-force relationship but has exactly one relevant factor missing or misplaced, or uses speed without squaring it.',
      '0 points: does not show a recognizable Magnus-force setup, or has multiple essential factors missing.',
      'If no working is shown, award full credit only when the final value is clearly consistent with about 85.7 N; do not use percentage bands.',
    ],
  },
  {
    title: 'Keep the force constant.',
    maxPoints: 3,
    criteria: [
      '1 point: gives a speed factor of 0.5 (the speed is halved).',
      '1 point: recognizes that density increases by a factor of four.',
      '1 point: explains that force scales with density times speed squared, so halving speed offsets the fourfold density increase.',
    ],
  },
] as const;

export const assessmentMaxPoints = assessmentRubric.map(question => question.maxPoints);
export const assessmentTotalPoints = assessmentMaxPoints.reduce((total, points) => total + points, 0);

export function isAssessmentPhase(value: unknown): value is AssessmentPhase {
  return value === 'pretest' || value === 'posttest';
}
