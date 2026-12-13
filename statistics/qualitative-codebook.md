# Qualitative codebook: learner-reported learning process

## Purpose and scope

This codebook is for comparing what participants report about the learning process in the reactive and proactive support conditions. It is designed for the open-ended responses in `sessions.csv`:

- Q2 (`qualitative_q2`): what taught the participant most and what was less informative.
- Q3 (`qualitative_q3`): perceived usefulness of AI guidance.
- Q4 (`qualitative_q4`): helpfulness and use of simulation controls.
- Q5 (`qualitative_q5`): likes, frustrations, and confusing aspects.

Q1 concerns prior knowledge and should be summarized separately, not coded as a learning-process outcome. Q6 is optional; use it only as supplementary material and keep it separate from the primary Q2–Q5 summaries.

These are participants' perceptions, not direct evidence that a feature caused learning. Use codes to describe recurring themes and compare their prevalence across conditions; do not treat code counts as objective measures of learning.

## Coding unit and rules

1. The unit is one participant's response to one question. Apply each code at most once to that response, even if the idea appears multiple times. Use a short excerpt or memo to record which part supports the code; do not split responses into multiple units for counting or reliability.
2. Apply multiple codes when a response expresses multiple distinct ideas. Do not assign a code just because a feature is mentioned; the definition's criterion must be met.
3. Code only what the participant states. Do not infer the participant's intent, understanding, or condition-specific cause.
4. A blank answer is **missing**, not a negative response. Statements that a feature was not used are coded as such, not as evidence it was ineffective.
5. Apply evaluation codes to the feature being evaluated. A participant can describe a control as useful and also confusing; apply both if both judgments are explicit.
6. Preserve the original language in the coding record. Translate only when needed for analysis, and keep the original alongside any translation.
7. Where possible, hide condition labels from coders until coding is complete.

## Codes

### Learning elements mentioned (Q2–Q5; Q6 supplementary)

| Code | Definition and include when | Do not use when |
| --- | --- | --- |
| `LE_VISUAL_SIMULATION` | A diagram, animation, or visual trajectory is said to teach, illustrate, or help explain the phenomenon. | The participant only says a simulation was fun, without linking it to learning; use `PROCESS_ENGAGEMENT` if applicable. |
| `LE_CONTROLLED_EXPLORATION` | Changing a setting, manipulating a control, or comparing runs is said to help the participant discover or understand an effect. | A control is merely named without a learning or exploration claim. |
| `LE_AI_GUIDANCE` | A hint or AI guidance is explicitly credited with helping learning, identifying a missing idea, or moving the participant forward. | Code the nature of the guidance without claiming it helped; use the relevant `GUIDE_*` code instead. |
| `LE_EXPLANATION` | An explanation, introduction, or account of the physical mechanism is said to help learning. | The response refers only to the equation or calculation; use `LE_FORMULA_CALCULATION`. |
| `LE_FORMULA_CALCULATION` | The formula, numerical exercise, or calculation is identified as helpful or uninformative for learning. | The response only names a formula as prior knowledge. |
| `LE_ASSESSMENT_QUESTION` | A test question or exercise (not the simulation manipulation itself) is said to help or hinder learning. | The participant refers to changing simulation values; use `LE_CONTROLLED_EXPLORATION`. |
| `LE_VARIETY` | The variety or sequence of activity types is explicitly described as educationally useful or unhelpful. | A participant merely lists different parts of the activity. |
| `LE_NONE_OR_LITTLE` | The participant explicitly reports that nothing, or very little, taught them. | The participant says one feature was less informative but names another useful feature; code those specific features instead. |
| `LE_OTHER` | A learning element is clearly identified but does not fit another code in this family. Record a short memo. | The response is too vague to identify an element; use `UNSPECIFIED`. |

### AI guidance experience (Q3; also Q5 or Q6 if guidance is discussed)

| Code | Definition and include when | Do not use when |
| --- | --- | --- |
| `GUIDE_HELPFUL_PROMPT` | Guidance is said to be useful as a hint, prompt, or nudge that supports the participant without simply supplying the answer. | The participant says it gave the answer; use `GUIDE_TOO_DIRECT`. |
| `GUIDE_EXPLANATORY` | Guidance is said to explain a concept, clarify feedback, or identify what was missing. | The participant only says it prompted them without explaining; use `GUIDE_HELPFUL_PROMPT` if helpful. |
| `GUIDE_UNCLEAR` | Guidance is described as vague, confusing, hard to interpret, or not clearly connected to the task. | The complaint is specifically about repetitive guidance; use `GUIDE_REPETITIVE` (and `GUIDE_UNCLEAR` only if both are stated). |
| `GUIDE_REPETITIVE_OR_STUCK` | Guidance is described as repeating itself, getting stuck, or failing to respond usefully after repeated attempts. | A single unclear hint with no claim of repetition or being stuck. |
| `GUIDE_TOO_DIRECT` | Guidance is said to reveal, give away, or overly specify the answer. | The participant merely says it helped them reach an answer. |
| `GUIDE_INCONSISTENT_OR_JUMPING` | Guidance is described as making an unsupported conceptual jump, being inconsistent, or misinterpreting the participant's response. | The participant says only that it was unclear, with no inconsistency or jump described. |
| `GUIDE_INSUFFICIENT_OR_NOT_REVISITABLE` | The participant explicitly wanted more guidance, deeper explanation, or a way to see guidance again. | General requests for more course content that are not about guidance. |
| `GUIDE_NOT_HELPFUL` | The participant explicitly says guidance did not help, was not useful, or caused frustration without a more specific explanation. Add a more specific `GUIDE_*` code if warranted. | No guidance was used or received; use `GUIDE_NOT_USED_OR_NOT_RECEIVED`. |
| `GUIDE_NOT_USED_OR_NOT_RECEIVED` | The participant explicitly reports not using, not seeing, or not receiving guidance. | The participant used guidance but found it ineffective; use `GUIDE_NOT_HELPFUL`. |

### Simulation controls (Q4; also Q2, Q5, or Q6 if controls are discussed)

| Code | Definition and include when | Do not use when |
| --- | --- | --- |
| `CONTROL_TREADMILL` | The treadmill, belt direction/speed, or ball trajectory controls are specifically mentioned. | The response refers only to formula sliders; use `CONTROL_PARAMETER_SLIDERS`. |
| `CONTROL_PARAMETER_SLIDERS` | The formula-scene sliders or changing physical parameters are specifically mentioned. | The response refers only to treadmill controls. |
| `CONTROL_OTHER_OR_UNSPECIFIED` | A control or simulation interaction is discussed but the specific one cannot be identified. | The response is too vague to establish that controls are meant. |
| `CONTROL_USEFUL_FOR_OBSERVATION` | Controls are said to help observe, compare, or understand the effect of changing a variable. | The controls are described as enjoyable without a learning/observation claim; use `PROCESS_ENGAGEMENT` if applicable. |
| `CONTROL_UNHELPFUL_OR_CONFUSING` | Controls are explicitly described as unhelpful, confusing, or not informative. | The participant simply says they did not use a control; use `CONTROL_NOT_USED`. |
| `CONTROL_NOT_USED` | The participant explicitly says they did not use or did not notice a control. | The participant used it but found it unhelpful. |
| `CONTROL_IMPROVEMENT_REQUEST` | A concrete change to the controls or their presentation is requested (for example, clearer labeling or more informative visualization). Record the requested change in a memo. | A general request for more explanation not specifically about control design. |

### Reported process and affect (Q2–Q5; Q6 supplementary)

| Code | Definition and include when | Do not use when |
| --- | --- | --- |
| `PROCESS_ACTIVE_EXPLORATION` | The participant explicitly describes trying settings, comparing outcomes, or exploring independently. | They only say a feature was helpful without describing exploration; use the relevant `LE_*` code. |
| `PROCESS_REASONING_OR_UNDERSTANDING` | The participant explicitly describes understanding, reasoning about, or connecting a physical concept or relationship. | They only report enjoyment or completion. |
| `PROCESS_ENGAGEMENT_OR_INTEREST` | The participant explicitly reports increased engagement, curiosity, enjoyment, or sustained interest. | “Useful” refers only to task utility, with no engagement or interest claim. |
| `PROCESS_CONFUSION_OR_DIFFICULTY` | The participant reports not understanding, being unsure what to do, or finding the material too difficult or advanced. | A specific guidance or control issue is the only issue stated; add the specific code and use this only if general difficulty is also explicit. |
| `PROCESS_FRUSTRATION_OR_DISENGAGEMENT` | The participant explicitly reports frustration, discouragement, boredom, or disengagement. | The response only identifies a feature as less useful without an affective reaction. |

### Overall evaluation and suggested changes (Q5; Q6 supplementary)

| Code | Definition and include when | Do not use when |
| --- | --- | --- |
| `ACTIVITY_POSITIVE_EVALUATION` | A clear positive judgment of the activity as a whole is expressed. | Praise is clearly limited to one feature; code that feature instead. |
| `ACTIVITY_NEGATIVE_EVALUATION` | A clear negative judgment of the activity as a whole is expressed. | Criticism is limited to one feature; code that feature instead. |
| `IMPROVEMENT_CONTENT_OR_EXPLANATION` | A request for more, clearer, or better-sequenced conceptual explanation or learning content. | The request is specifically about AI guidance or controls; use `GUIDE_INSUFFICIENT_OR_NOT_REVISITABLE` or `CONTROL_IMPROVEMENT_REQUEST` as appropriate. |
| `IMPROVEMENT_ACCESSIBILITY_OR_LEVEL` | A request to make the activity more accessible or better matched to learners with little prior physics knowledge. | General difficulty is reported without a proposed change; use `PROCESS_CONFUSION_OR_DIFFICULTY`. |
| `IMPROVEMENT_OTHER` | A concrete suggested change does not fit another improvement code. Record a short memo. | The response expresses dissatisfaction without suggesting a change. |
| `UNSPECIFIED` | A response contains an evaluative statement that cannot be assigned more specifically. Preserve a memo explaining why. | A blank response; mark it missing. |

## Coding workflow and agreement

1. Two coders review this draft and independently pilot it on the same small set of responses that includes both conditions and varied comments. Discuss ambiguities, revise definitions, and freeze a version before the main coding.
2. Independently code the same responses for the reliability check. With this pilot's small dataset, double-coding all available Q2–Q5 responses is practical and preferable if feasible.
3. Treat each code as a binary decision (present/absent) for each response. Calculate Cohen's kappa per code where the data contain enough positive and negative decisions; also report raw agreement and code prevalence because kappa can be unstable for rare codes.
4. If agreement is low (use the course guidance of κ ≤ 0.6 as a signal to review), clarify or merge ambiguous codes, then independently recode using the revised version. Keep a record of the codebook version and changes.
5. After reliability is assessed, resolve disagreements through discussion and create one consensus-coded dataset for summaries. Do not calculate reliability on consensus labels.

## Suggested summaries

- Report the number of participants mentioning each code and its denominator (participants who answered that question) separately by condition. Because coding is multi-label, percentages need not sum to 100%.
- Use the participant, not the number of text segments, as the unit for condition-level percentages: a code is present if it appears at least once in that participant's response to the question.
- Show a few short, de-identified examples to illustrate themes, preserving original wording where possible.
- Treat condition differences as descriptive with this sample size. Do not claim that a coded theme caused a learning gain; combine themes with interaction logs and scores only as exploratory evidence.

## Coding record template

| participant_key | condition (hidden during coding if possible) | question | codes | supporting excerpt / coder memo |
| --- | --- | --- | --- | --- |
| pseudonym | hidden | Q2–Q5 | one or more code IDs | short excerpt and ambiguity/context |

Store the key-to-pseudonym mapping separately from the coded analysis file.
