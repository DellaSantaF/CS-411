import { useState } from 'react';
import { qualitativeMaxLength, qualitativeQuestions, requiredQualitativeCount, type QuestionnaireProgress, type QuestionnaireSubmission } from '../shared/questionnaire.ts';
import './evaluation.css';

const pairs = [['obstructive', 'supportive'], ['complicated', 'easy'], ['inefficient', 'efficient'], ['confusing', 'clear'], ['boring', 'exciting'], ['not interesting', 'interesting'], ['conventional', 'inventive'], ['usual', 'leading edge']];
export function Evaluation({ progress, onChange, onSubmit }: { progress: QuestionnaireProgress; onChange: (value: QuestionnaireProgress) => void; onSubmit: (submission: QuestionnaireSubmission) => Promise<void> }) {
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  function goToPage(page: QuestionnaireProgress['page']) {
    setError('');
    onChange({ ...progress, page });
    window.scrollTo(0, 0);
  }
  function continueToFeedback() {
    const missing = progress.answers.filter(answer => answer === null).length;
    if (missing) {
      setError(`Please tick a circle in every line (${missing} missing).`);
      return;
    }
    goToPage('qualitative');
  }
  async function submit() {
    const qualitativeAnswers = progress.qualitativeAnswers.map(answer => answer.trim());
    if (qualitativeAnswers.slice(0, requiredQualitativeCount).some(answer => !answer)) {
      setError('Please answer each question marked with an asterisk.');
      return;
    }
    setError(''); setSubmitting(true);
    try { await onSubmit({ answers: progress.answers as number[], qualitativeAnswers }); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save your answers. Please try again.'); }
    finally { setSubmitting(false); }
  }
  if (progress.page === 'done') return <section className="evaluation"><h2>Thank you for your participation!</h2><p>Your answers have been recorded. You can now close this page.</p></section>;
  return <section className="evaluation"><h2>{progress.page === 'qualitative' ? 'Qualitative feedback' : 'User Experience Questionnaire'}</h2>
    {progress.page === 'instructions' ? <>
      <p>For the assessment of the learning experience, please fill out the following questionnaire. The questionnaire consists of pairs of contrasting attributes that may apply to the learning experience. The circles between the attributes represent gradations between the opposites. You can express your agreement with the attributes by ticking the circle that most closely reflects your impression.</p>
      <div className="evaluation-example" aria-label="Example"><strong>EXAMPLE</strong><div className="evaluation-row"><span>attractive</span><div className="evaluation-dots" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => <span key={i} className={`evaluation-example-dot ${i === 1 ? 'selected' : ''}`} />)}</div><span>unattractive</span></div><p>This response would mean that you rate the learning experience as more attractive than unattractive.</p></div>
      <p>Please decide spontaneously. Don’t think too long about your decision to make sure that you convey your original impression.</p>
      <p>Sometimes you may not be completely sure about your agreement with a particular attribute or you may find that the attribute does not apply completely to the particular learning experience. Nevertheless, please tick a circle in every line.</p>
      <p>It is your personal opinion that counts. Please remember: there is no wrong or right answer!</p>
      <div className="evaluation-actions"><button onClick={() => goToPage('questions')}>Next</button></div>
    </> : progress.page === 'questions' ? <>
      <p>Please assess the product now by ticking one circle per line.</p>
      <div className="evaluation-items">{pairs.map(([left, right], index) => <div className="evaluation-row" key={left}><span>{left}</span><div className="evaluation-dots" role="radiogroup" aria-label={`${left} to ${right}`}>{Array.from({ length: 7 }, (_, i) => <label key={i} className="evaluation-choice"><input type="radio" name={`evaluation-${index}`} value={i + 1} checked={progress.answers[index] === i + 1} onChange={() => { const answers = [...progress.answers]; answers[index] = i + 1; onChange({ ...progress, answers }); }} aria-label={`${i + 1} of 7`} /><span /></label>)}</div><span>{right}</span></div>)}</div>
      {error && <p role="alert" className="evaluation-error">{error}</p>}
      <div className="evaluation-actions"><button onClick={continueToFeedback}>Next</button></div>
    </> : <form onSubmit={event => { event.preventDefault(); void submit(); }}>
      <fieldset className="evaluation-fields" disabled={submitting}>
        <p><span className="evaluation-error">*</span> These questions are mandatory.</p>
        {qualitativeQuestions.map(({ prompt }, index) => {
          const required = index < requiredQualitativeCount;
          return <label className="evaluation-question" key={prompt}>
            <span>{prompt}{required && <span className="evaluation-error" aria-hidden="true"> *</span>}</span>
            <textarea rows={3} required={required} maxLength={qualitativeMaxLength} value={progress.qualitativeAnswers[index]} onChange={event => {
              const qualitativeAnswers = [...progress.qualitativeAnswers];
              qualitativeAnswers[index] = event.currentTarget.value;
              onChange({ ...progress, qualitativeAnswers });
            }} />
          </label>;
        })}
      </fieldset>
      {error && <p role="alert" className="evaluation-error">{error}</p>}
      <div className="evaluation-actions">
        <button type="submit" disabled={submitting}>{submitting ? 'Submitting...' : 'Submit and end participation'}</button>
      </div>
    </form>}
  </section>;
}
