/**
 * Which status an application may move to, as a directed graph. Reviewers can move freely
 * between review stages, including to correct a mistake. "Withdrawn" is the student's own
 * decision, so nothing leads out of it.
 */
const REVIEW_STAGES = ['Under Review', 'Shortlisted', 'Interview Scheduled', 'Waitlisted', 'Accepted', 'Rejected'];

const TRANSITIONS = new Map([
  ['Draft', new Set(['Submitted', 'Withdrawn'])],
  ['Submitted', new Set([...REVIEW_STAGES, 'Withdrawn'])],
  ...REVIEW_STAGES.map((stage) => [
    stage,
    new Set([
      ...REVIEW_STAGES.filter((other) => other !== stage),
      ...(stage === 'Rejected' ? [] : ['Withdrawn']),
    ]),
  ]),
  ['Withdrawn', new Set()],
]);

export const isClubStatus = (status) => TRANSITIONS.has(status);

export const canMove = (from, to) => TRANSITIONS.get(from)?.has(to) ?? false;
