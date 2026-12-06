export const qualitativeQuestions = [
  { title: 'Prior knowledge', prompt: 'Were you familiar with the Magnus Effect prior to this learning experience? If so, what did you know about it?' },
  { title: 'Learning gains', prompt: 'Which part of the learning experience taught you the most? What did you find less informative?' },
  { title: 'AI guidance', prompt: 'How useful did you find the tips in the guidance pop-ups? Do you feel like they helped your understanding? If yes, how? Otherwise, why not?' },
  { title: 'Simulation controls', prompt: 'How helpful were the control elements for the two simulations (treadmill direction/speed, force parameter sliders)? Which ones did you use most and why?' },
  { title: 'General feedback', prompt: 'What did you like about the learning activity? What did you find frustrating or confusing?' },
  { title: 'Optional comment', prompt: 'Do you have anything else you want to say about the overall experience or your participation?' },
];

export const requiredQualitativeCount = qualitativeQuestions.length - 1;
export const qualitativeMaxLength = 5000;

export interface QuestionnaireSubmission {
  answers: number[];
  qualitativeAnswers: string[];
}

export interface QuestionnaireProgress extends Omit<QuestionnaireSubmission, 'answers'> {
  page: 'instructions' | 'questions' | 'qualitative' | 'done';
  answers: (number | null)[];
}
