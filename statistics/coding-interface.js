const questionInfo = {
  Q2: {
    title: 'Learning gains',
    prompt: 'Which part of the learning experience taught the participant most? What did they find less informative?',
  },
  Q3: {
    title: 'AI guidance',
    prompt: 'How useful did the participant find the tips in the guidance pop-ups? Did they help understanding?',
  },
  Q4: {
    title: 'Simulation controls',
    prompt: 'How helpful were the simulation controls? Which ones did the participant use most, and why?',
  },
  Q5: {
    title: 'General feedback',
    prompt: 'What did the participant like, and what did they find frustrating or confusing?',
  },
};

const codeDefinitions = [
  { id: 'LE_VISUAL_SIMULATION', group: 'Learning elements', applies: ['Q2', 'Q4', 'Q5'], description: 'Visuals, diagrams, animations, or trajectories are said to teach or explain.' },
  { id: 'LE_CONTROLLED_EXPLORATION', group: 'Learning elements', applies: ['Q2', 'Q4', 'Q5'], description: 'Changing settings or comparing runs is said to help discover or understand an effect.' },
  { id: 'LE_AI_GUIDANCE', group: 'Learning elements', applies: ['Q2', 'Q3', 'Q4', 'Q5'], description: 'AI guidance is explicitly credited with helping learning or moving the participant forward.' },
  { id: 'LE_EXPLANATION', group: 'Learning elements', applies: ['Q2', 'Q4', 'Q5'], description: 'An explanation or account of the physical mechanism is said to help learning.' },
  { id: 'LE_FORMULA_CALCULATION', group: 'Learning elements', applies: ['Q2', 'Q4', 'Q5'], description: 'The formula, numerical exercise, or calculation is identified as helpful or uninformative.' },
  { id: 'LE_ASSESSMENT_QUESTION', group: 'Learning elements', applies: ['Q2', 'Q4', 'Q5'], description: 'A test question or exercise is said to help or hinder learning.' },
  { id: 'LE_VARIETY', group: 'Learning elements', applies: ['Q2', 'Q4', 'Q5'], description: 'The variety or sequence of activity types is explicitly described as educationally useful or unhelpful.' },
  { id: 'LE_NONE_OR_LITTLE', group: 'Learning elements', applies: ['Q2', 'Q4', 'Q5'], description: 'The participant explicitly says that nothing or very little taught them.' },
  { id: 'LE_OTHER', group: 'Learning elements', applies: ['Q2', 'Q3', 'Q4', 'Q5'], description: 'A clearly identified learning element not covered by another learning-element code.' },
  { id: 'GUIDE_HELPFUL_PROMPT', group: 'AI guidance experience', applies: ['Q3', 'Q5'], description: 'Guidance was useful as a hint or nudge without simply supplying the answer.' },
  { id: 'GUIDE_EXPLANATORY', group: 'AI guidance experience', applies: ['Q3', 'Q5'], description: 'Guidance explained a concept, clarified feedback, or identified what was missing.' },
  { id: 'GUIDE_UNCLEAR', group: 'AI guidance experience', applies: ['Q3', 'Q5'], description: 'Guidance was vague, confusing, or not clearly connected to the task.' },
  { id: 'GUIDE_REPETITIVE_OR_STUCK', group: 'AI guidance experience', applies: ['Q3', 'Q5'], description: 'Guidance repeated itself, got stuck, or failed to respond usefully after repeated attempts.' },
  { id: 'GUIDE_TOO_DIRECT', group: 'AI guidance experience', applies: ['Q3', 'Q5'], description: 'Guidance revealed or overly specified the answer.' },
  { id: 'GUIDE_INCONSISTENT_OR_JUMPING', group: 'AI guidance experience', applies: ['Q3', 'Q5'], description: 'Guidance made an unsupported conceptual jump, was inconsistent, or misinterpreted the response.' },
  { id: 'GUIDE_INSUFFICIENT_OR_NOT_REVISITABLE', group: 'AI guidance experience', applies: ['Q3', 'Q5'], description: 'The participant wanted more guidance, deeper explanation, or a way to revisit guidance.' },
  { id: 'GUIDE_NOT_HELPFUL', group: 'AI guidance experience', applies: ['Q3', 'Q5'], description: 'The participant explicitly said guidance did not help or was not useful.' },
  { id: 'GUIDE_NOT_USED_OR_NOT_RECEIVED', group: 'AI guidance experience', applies: ['Q3', 'Q5'], description: 'The participant explicitly said they did not use, see, or receive guidance.' },
  { id: 'CONTROL_TREADMILL', group: 'Simulation controls', applies: ['Q2', 'Q4', 'Q5'], description: 'Treadmill, belt direction/speed, or ball-trajectory controls are mentioned.' },
  { id: 'CONTROL_PARAMETER_SLIDERS', group: 'Simulation controls', applies: ['Q2', 'Q4', 'Q5'], description: 'Formula-scene sliders or changing physical parameters are mentioned.' },
  { id: 'CONTROL_OTHER_OR_UNSPECIFIED', group: 'Simulation controls', applies: ['Q2', 'Q4', 'Q5'], description: 'A control is discussed but the specific one cannot be identified.' },
  { id: 'CONTROL_USEFUL_FOR_OBSERVATION', group: 'Simulation controls', applies: ['Q2', 'Q4', 'Q5'], description: 'Controls helped observe, compare, or understand the effect of changing a variable.' },
  { id: 'CONTROL_UNHELPFUL_OR_CONFUSING', group: 'Simulation controls', applies: ['Q2', 'Q4', 'Q5'], description: 'Controls were explicitly called unhelpful, confusing, or not informative.' },
  { id: 'CONTROL_NOT_USED', group: 'Simulation controls', applies: ['Q2', 'Q4', 'Q5'], description: 'The participant explicitly said they did not use or notice a control.' },
  { id: 'CONTROL_IMPROVEMENT_REQUEST', group: 'Simulation controls', applies: ['Q2', 'Q4', 'Q5'], description: 'A concrete change to controls or their presentation was requested.' },
  { id: 'PROCESS_ACTIVE_EXPLORATION', group: 'Reported process and affect', applies: ['Q2', 'Q3', 'Q4', 'Q5'], description: 'The participant describes trying settings, comparing outcomes, or exploring independently.' },
  { id: 'PROCESS_REASONING_OR_UNDERSTANDING', group: 'Reported process and affect', applies: ['Q2', 'Q3', 'Q4', 'Q5'], description: 'The participant describes understanding, reasoning about, or connecting a physical concept.' },
  { id: 'PROCESS_ENGAGEMENT_OR_INTEREST', group: 'Reported process and affect', applies: ['Q2', 'Q3', 'Q4', 'Q5'], description: 'The participant reports engagement, curiosity, enjoyment, or sustained interest.' },
  { id: 'PROCESS_CONFUSION_OR_DIFFICULTY', group: 'Reported process and affect', applies: ['Q2', 'Q3', 'Q4', 'Q5'], description: 'The participant reports not understanding, uncertainty about what to do, or excessive difficulty.' },
  { id: 'PROCESS_FRUSTRATION_OR_DISENGAGEMENT', group: 'Reported process and affect', applies: ['Q2', 'Q3', 'Q4', 'Q5'], description: 'The participant reports frustration, discouragement, boredom, or disengagement.' },
  { id: 'ACTIVITY_POSITIVE_EVALUATION', group: 'Overall evaluation and improvements', applies: ['Q5'], description: 'A clear positive judgment of the activity as a whole.' },
  { id: 'ACTIVITY_NEGATIVE_EVALUATION', group: 'Overall evaluation and improvements', applies: ['Q5'], description: 'A clear negative judgment of the activity as a whole.' },
  { id: 'IMPROVEMENT_CONTENT_OR_EXPLANATION', group: 'Overall evaluation and improvements', applies: ['Q5'], description: 'A request for clearer, more, or better-sequenced conceptual explanation or content.' },
  { id: 'IMPROVEMENT_ACCESSIBILITY_OR_LEVEL', group: 'Overall evaluation and improvements', applies: ['Q5'], description: 'A request to better match the activity to learners with little prior physics knowledge.' },
  { id: 'IMPROVEMENT_OTHER', group: 'Overall evaluation and improvements', applies: ['Q5'], description: 'A concrete suggested change not covered by another improvement code.' },
  { id: 'UNSPECIFIED', group: 'Other / unclear', applies: ['Q2', 'Q3', 'Q4', 'Q5'], description: 'An evaluative statement that cannot be assigned more specifically; explain in the memo.' },
];

const sessionsInput = document.querySelector('#sessions-file');
const codingInput = document.querySelector('#coding-file');
const questionFilter = document.querySelector('#question-filter');
const statusFilter = document.querySelector('#status-filter');
const workspace = document.querySelector('#workspace');
const fileStatus = document.querySelector('#file-status');
const participantLabel = document.querySelector('#participant-label');
const conditionLabel = document.querySelector('#condition-label');
const questionTitle = document.querySelector('#question-title');
const questionPrompt = document.querySelector('#question-prompt');
const responseText = document.querySelector('#response-text');
const codeContainer = document.querySelector('#codes');
const progress = document.querySelector('#progress');
const position = document.querySelector('#position');
const coderInput = document.querySelector('#coder');
const excerptInput = document.querySelector('#excerpt');
const memoInput = document.querySelector('#memo');
const reviewedInput = document.querySelector('#reviewed');
const showConditionInput = document.querySelector('#show-condition');
const defaultCoderInput = document.querySelector('#default-coder');
const previousButton = document.querySelector('#previous-button');
const nextButton = document.querySelector('#next-button');
const codingStatus = document.querySelector('#coding-status');

let participants = [];
let currentItems = [];
let currentIndex = 0;
let records = {};
let localStorageKey = '';
let autosaveAvailable = true;

function setFileStatus(message, isError = false) {
  fileStatus.textContent = message;
  fileStatus.classList.toggle('error', isError);
}

function setCodingStatus(message, isError = false) {
  codingStatus.textContent = message;
  codingStatus.classList.toggle('error', isError);
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const input = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field.length === 0) {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i++;
      row.push(field);
      if (row.some(value => value.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (quoted) throw new Error('CSV contains an unclosed quoted field.');
  row.push(field);
  if (row.some(value => value.length > 0)) rows.push(row);
  if (rows.length < 2) throw new Error('CSV must contain a header and at least one data row.');
  const headers = rows[0].map(header => header.trim());
  return rows.slice(1).map(values => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ''])));
}

function encodeCsv(rows) {
  const quote = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
  return '\uFEFF' + rows.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n';
}

function keyFor(participantKey, question) {
  return `${participantKey}::${question}`;
}

function hashText(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

function getItem(question, participantKey) {
  const participant = participants.find(person => person.participant_key === participantKey);
  if (!participant) return null;
  const response = participant[`qualitative_${question.toLowerCase()}`] ?? '';
  if (!response.trim()) return null;
  return { participantKey, condition: participant.condition, question, response };
}

function getRecord(item) {
  const key = keyFor(item.participantKey, item.question);
  if (!records[key]) {
    records[key] = {
      codes: [],
      coder: defaultCoderInput.value.trim(),
      reviewed: false,
      excerpt: '',
      memo: '',
    };
  }
  return records[key];
}

function isReviewed(item) {
  return records[keyFor(item.participantKey, item.question)]?.reviewed === true;
}

function setUpItems() {
  const question = questionFilter.value;
  const items = participants
    .map(person => getItem(question, person.participant_key))
    .filter(Boolean);
  const filter = statusFilter.value;
  currentItems = items.filter(item => {
    return filter === 'all' || (filter === 'reviewed' ? isReviewed(item) : !isReviewed(item));
  });
  currentIndex = Math.min(currentIndex, Math.max(0, currentItems.length - 1));
  render();
}

function renderCodeOptions(item, record) {
  codeContainer.replaceChildren();
  const applicable = codeDefinitions.filter(definition => definition.applies.includes(item.question));
  const groups = new Map();
  for (const definition of applicable) {
    if (!groups.has(definition.group)) groups.set(definition.group, []);
    groups.get(definition.group).push(definition);
  }
  for (const [group, definitions] of groups) {
    const section = document.createElement('section');
    section.className = 'code-group';
    const heading = document.createElement('h4');
    heading.textContent = group;
    section.append(heading);
    for (const definition of definitions) {
      const label = document.createElement('label');
      label.className = 'code-option';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = record.codes.includes(definition.id);
      checkbox.setAttribute('aria-label', definition.id);
      checkbox.addEventListener('change', () => {
        const selected = new Set(record.codes);
        if (checkbox.checked) selected.add(definition.id);
        else selected.delete(definition.id);
        record.codes = [...selected];
        saveCurrentRecord(item, record);
      });
      const content = document.createElement('span');
      const code = document.createElement('code');
      code.textContent = definition.id;
      const description = document.createElement('small');
      description.textContent = definition.description;
      content.append(code, description);
      label.append(checkbox, content);
      section.append(label);
    }
    codeContainer.append(section);
  }
}

function render() {
  const question = questionFilter.value;
  const allForQuestion = participants
    .map(person => getItem(question, person.participant_key))
    .filter(Boolean);
  const reviewedCount = allForQuestion.filter(isReviewed).length;
  progress.textContent = `${reviewedCount} / ${allForQuestion.length} reviewed for ${question}`;
  if (participants.length === 0) {
    workspace.hidden = true;
    return;
  }
  workspace.hidden = false;
  if (currentItems.length === 0) {
    participantLabel.textContent = 'No responses match this filter.';
    conditionLabel.hidden = true;
    questionTitle.textContent = questionInfo[question].title;
    questionPrompt.textContent = questionInfo[question].prompt;
    responseText.textContent = '';
    codeContainer.replaceChildren();
    coderInput.value = '';
    excerptInput.value = '';
    memoInput.value = '';
    reviewedInput.checked = false;
    position.textContent = '0 responses';
    previousButton.disabled = true;
    nextButton.disabled = true;
    return;
  }
  const item = currentItems[currentIndex];
  const record = getRecord(item);
  participantLabel.textContent = `Participant ${item.participantKey}`;
  conditionLabel.textContent = `Condition: ${item.condition || 'not recorded'}`;
  conditionLabel.hidden = !showConditionInput.checked;
  questionTitle.textContent = questionInfo[item.question].title;
  questionPrompt.textContent = questionInfo[item.question].prompt;
  responseText.textContent = item.response;
  coderInput.value = record.coder || defaultCoderInput.value.trim();
  excerptInput.value = record.excerpt;
  memoInput.value = record.memo;
  reviewedInput.checked = record.reviewed;
  position.textContent = `Response ${currentIndex + 1} of ${currentItems.length}`;
  previousButton.disabled = currentIndex === 0;
  nextButton.disabled = currentIndex >= currentItems.length - 1;
  renderCodeOptions(item, record);
}

function saveCurrentRecord(item, record) {
  record.coder = coderInput.value.trim();
  record.excerpt = excerptInput.value;
  record.memo = memoInput.value;
  record.reviewed = reviewedInput.checked;
  persistRecords();
  if (statusFilter.value !== 'all') setUpItems();
  else render();
}

function persistRecords() {
  if (!localStorageKey || !autosaveAvailable) return;
  try {
    localStorage.setItem(localStorageKey, JSON.stringify(records));
    setCodingStatus('Autosaved in this browser. Download the CSV to keep a separate backup.');
  } catch (error) {
    autosaveAvailable = false;
    setCodingStatus(`Browser autosave failed: ${error.message}. Download the coding CSV before closing this page.`, true);
  }
}

function restoreLocalRecords() {
  try {
    const stored = localStorage.getItem(localStorageKey);
    if (!stored) return 0;
    const parsed = JSON.parse(stored);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Saved coding data has an invalid format.');
    const validKeys = new Set(participants.flatMap(person => ['Q2', 'Q3', 'Q4', 'Q5'].map(question => keyFor(person.participant_key, question))));
    for (const [key, record] of Object.entries(parsed)) {
      const question = key.split('::').pop();
      if (!validKeys.has(key) || !record || !Array.isArray(record.codes)
        || record.codes.some(code => !codeDefinitions.some(definition => definition.id === code && definition.applies.includes(question)))) {
        throw new Error('Saved coding data does not match this dataset or codebook.');
      }
    }
    records = { ...records, ...parsed };
    return Object.values(parsed).filter(record =>
      record.reviewed || record.codes.length || record.coder || record.excerpt || record.memo).length;
  } catch (error) {
    autosaveAvailable = false;
    setFileStatus(`Could not restore browser autosave: ${error.message}. You can still import a coding CSV.`, true);
    return 0;
  }
}

function downloadCoding() {
  const includeCondition = showConditionInput.checked;
  const rows = [[
    'participant_key', 'condition', 'question', 'response', 'coder', 'reviewed', 'codes', 'supporting_excerpt', 'memo',
  ]];
  for (const person of participants) {
    for (const question of ['Q2', 'Q3', 'Q4', 'Q5']) {
      const item = getItem(question, person.participant_key);
      if (!item) continue;
      const record = getRecord(item);
      rows.push([
        item.participantKey,
        includeCondition ? item.condition : '',
        item.question,
        item.response,
        record.coder,
        record.reviewed ? 'true' : 'false',
        record.codes.join('|'),
        record.excerpt,
        record.memo,
      ]);
    }
  }
  const blob = new Blob([encodeCsv(rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'qualitative-coding.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  setCodingStatus(`Downloaded coding for ${participants.length} participants. ${includeCondition ? 'Condition included.' : 'Condition omitted for blind coding; join it later by participant key.'}`);
}

async function loadSessions(file) {
  if (recordsHaveChanges() && !window.confirm('Loading a new sessions.csv will replace the current in-memory coding. Export a backup first if needed. Continue?')) return;
  const rows = parseCsv(await file.text());
  const required = ['participant_key', 'condition', 'qualitative_q2', 'qualitative_q3', 'qualitative_q4', 'qualitative_q5'];
  const headers = new Set(Object.keys(rows[0] ?? {}));
  const missing = required.filter(header => !headers.has(header));
  if (missing.length) throw new Error(`sessions.csv is missing required columns: ${missing.join(', ')}`);
  const keys = new Set();
  const loaded = rows.map(row => ({
    participant_key: row.participant_key.trim(),
    condition: row.condition.trim(),
    qualitative_q2: row.qualitative_q2,
    qualitative_q3: row.qualitative_q3,
    qualitative_q4: row.qualitative_q4,
    qualitative_q5: row.qualitative_q5,
  })).filter(person => {
    if (!person.participant_key) throw new Error('A sessions.csv row is missing participant_key.');
    if (keys.has(person.participant_key)) throw new Error(`Duplicate participant_key in sessions.csv: ${person.participant_key}`);
    keys.add(person.participant_key);
    return true;
  });
  participants = loaded;
  records = {};
  const datasetFingerprint = loaded
    .map(person => [person.participant_key, person.qualitative_q2, person.qualitative_q3, person.qualitative_q4, person.qualitative_q5].join('\u001f'))
    .sort()
    .join('\u001e');
  localStorageKey = `cs411-qualitative-coding-v1-${hashText(datasetFingerprint)}`;
  autosaveAvailable = true;
  const restored = restoreLocalRecords();
  codingInput.disabled = false;
  currentIndex = 0;
  setUpItems();
  const responseCount = participants.reduce((sum, person) =>
    sum + ['qualitative_q2', 'qualitative_q3', 'qualitative_q4', 'qualitative_q5'].filter(field => person[field].trim()).length, 0);
  setFileStatus(`Loaded ${participants.length} participants and ${responseCount} nonblank Q2–Q5 responses. Restored ${restored} local coding records.`);
  setCodingStatus(autosaveAvailable ? 'Coding changes autosave in this browser. Download the CSV regularly as a backup.' : 'Browser autosave is unavailable; download the coding CSV regularly.');
}

async function importCoding(file) {
  if (!participants.length) throw new Error('Load sessions.csv before importing coding.');
  const rows = parseCsv(await file.text());
  const required = ['participant_key', 'question', 'codes'];
  const headers = new Set(Object.keys(rows[0] ?? {}));
  const missing = required.filter(header => !headers.has(header));
  if (missing.length) throw new Error(`Coding CSV is missing required columns: ${missing.join(', ')}`);
  const participantKeys = new Set(participants.map(person => person.participant_key));
  const prepared = rows.map((row, index) => {
    const participantKey = row.participant_key.trim();
    const question = row.question.trim();
    if (!participantKeys.has(participantKey) || !['Q2', 'Q3', 'Q4', 'Q5'].includes(question)) {
      throw new Error(`Coding CSV row ${index + 2} has an unknown participant or question.`);
    }
    const item = getItem(question, participantKey);
    if (!item) throw new Error(`Coding CSV row ${index + 2} has no matching response in sessions.csv.`);
    const codes = row.codes ? row.codes.split(/[|;]/).map(code => code.trim()).filter(Boolean) : [];
    for (const code of codes) {
      if (!codeDefinitions.some(definition => definition.id === code && definition.applies.includes(question))) {
        throw new Error(`Unknown or inapplicable code "${code}" on coding CSV row ${index + 2}.`);
      }
    }
    return {
      key: keyFor(participantKey, question),
      value: {
        codes: [...new Set(codes)],
        coder: row.coder ?? '',
        reviewed: String(row.reviewed).toLowerCase() === 'true',
        excerpt: row.supporting_excerpt ?? row.excerpt ?? '',
        memo: row.memo ?? '',
      },
    };
  });
  for (const entry of prepared) records[entry.key] = entry.value;
  persistRecords();
  currentIndex = 0;
  setUpItems();
  setFileStatus(`Imported ${prepared.length} coding rows.`);
}

function recordsHaveChanges() {
  return Object.values(records).some(record => record.reviewed || record.codes.length || record.excerpt || record.memo);
}

sessionsInput.addEventListener('change', async () => {
  const file = sessionsInput.files?.[0];
  if (!file) return;
  try {
    await loadSessions(file);
  } catch (error) {
    setFileStatus(error.message, true);
  }
});

codingInput.addEventListener('change', async () => {
  const file = codingInput.files?.[0];
  if (!file) return;
  try {
    await importCoding(file);
  } catch (error) {
    setFileStatus(error.message, true);
  } finally {
    codingInput.value = '';
  }
});

questionFilter.addEventListener('change', () => {
  currentIndex = 0;
  setUpItems();
});

statusFilter.addEventListener('change', () => {
  currentIndex = 0;
  setUpItems();
});

showConditionInput.addEventListener('change', render);
defaultCoderInput.addEventListener('input', () => {
  if (currentItems.length) {
    const record = getRecord(currentItems[currentIndex]);
    if (!record.coder) {
      coderInput.value = defaultCoderInput.value;
      saveCurrentRecord(currentItems[currentIndex], record);
    }
  }
});

for (const input of [coderInput, excerptInput, memoInput]) {
  input.addEventListener('input', () => {
    if (currentItems.length) saveCurrentRecord(currentItems[currentIndex], getRecord(currentItems[currentIndex]));
  });
}

reviewedInput.addEventListener('change', () => {
  if (currentItems.length) saveCurrentRecord(currentItems[currentIndex], getRecord(currentItems[currentIndex]));
});

previousButton.addEventListener('click', () => {
  currentIndex = Math.max(0, currentIndex - 1);
  render();
});

nextButton.addEventListener('click', () => {
  currentIndex = Math.min(currentItems.length - 1, currentIndex + 1);
  render();
});

document.querySelector('#export-button').addEventListener('click', downloadCoding);
