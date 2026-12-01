import type { Questionnaire } from '~/types';

export const LIKERT_POINTS = 5;
export const LIKERT_LOW_LABEL = 'Strongly disagree';
export const LIKERT_HIGH_LABEL = 'Strongly agree';

const likertHint = `Please rate the following statements from 1 (${LIKERT_LOW_LABEL.toLowerCase()}) to ${LIKERT_POINTS} (${LIKERT_HIGH_LABEL.toLowerCase()}).`;

const taskQuestionnaire: Questionnaire = {
  title: 'Questions about the task',
  description: likertHint,
  items: [
    {
      id: 'startSummaryQuality',
      type: 'likert',
      question: 'The summary shown at the start was already of good quality.',
    },
    {
      id: 'easeOfSelection',
      type: 'likert',
      question:
        'It was easy for me to identify relevant sentences in the original document.',
    },
    {
      id: 'unexpectedChanges',
      type: 'likert',
      question:
        'When I selected or deselected a sentence, the summary changed in ways I did not expect.',
    },
    {
      id: 'enoughTime',
      type: 'likert',
      question: 'I had enough time to complete the task.',
    },
    {
      id: 'mentalDemand',
      type: 'likert',
      question: 'The task was mentally demanding.',
    },
    {
      id: 'userReadsQuestion',
      type: 'likert',
      question: 'For this question, please choose number 5.',
    },
    {
      id: 'waitingDisruption',
      type: 'likert',
      question: 'Waiting for the summary to be generated disrupted my work.',
    },
    {
      id: 'trust',
      type: 'likert',
      question: 'I trust the summaries this tool produces.',
    },
    {
      id: 'unsupportedInformation',
      type: 'likert',
      question:
        'I noticed information in the summary that was not in the original document.',
    },
    {
      id: 'humanEfficiency',
      type: 'likert',
      question:
        'Using this tool was faster than writing a summary from scratch would have been.',
    },
    {
      id: 'betterWriteMyself',
      type: 'likert',
      question: 'It would have been easier for me to write a summary myself.',
    },
    {
      id: 'humanGeneration',
      type: 'likert',
      question: 'In general, humans write better summaries than this tool.',
    },
    {
      id: 'ownership',
      type: 'likert',
      question: 'I feel the final summary is my own work.',
    },
    {
      id: 'summarySatisfaction',
      type: 'likert',
      question: 'I am satisfied with the quality of my final summary.',
    },
    {
      id: 'futureUse',
      type: 'likert',
      question: 'I would use a tool like this for my own work.',
    },
    {
      id: 'selectionStrategy',
      type: 'text',
      question: 'How did you decide which sentences to select?',
      required: true,
    },
    {
      id: 'difficulties',
      type: 'text',
      question: 'What was especially difficult when improving the summary?',
      required: true,
    },
    {
      id: 'comments',
      type: 'text',
      question: 'Do you have any other comments about the task?',
    },
  ],
};

const scoreTaskQuestionnaire: Questionnaire = {
  ...taskQuestionnaire,
  items: [
    ...taskQuestionnaire.items.slice(0, 4),
    {
      id: 'scoreHelped',
      type: 'likert',
      question:
        'The score shown helped me judge the quality of the generated summaries.',
    },
    {
      id: 'scoreSpeed',
      type: 'likert',
      question: 'The score helped me create a good summary faster.',
    },
    {
      id: 'scoreInfluence',
      type: 'likert',
      question: 'The score influenced which sentences I chose.',
    },
    {
      id: 'scoreCoherant',
      type: 'likert',
      question:
        'The changes in the score after I adjusted my sentence selection made sense to me.',
    },
    {
      id: 'scoreMaximized',
      type: 'likert',
      question:
        'I deliberately tried different sentence selections to get the highest score possible.',
    },
    {
      id: 'scoreSensible',
      type: 'likert',
      question:
        'I had the impression that a higher score really meant a better summary.',
    },
    {
      id: 'scoreWanted',
      type: 'likert',
      question:
        'I would like to see a score like this in future summarization tasks too.',
    },

    ...taskQuestionnaire.items.slice(4),
  ],
};

const comparisonQuestionnaire: Questionnaire = {
  title: 'Compare summaries',
  description: 'Read both summaries, then choose the one you think is better.',
  items: [
    {
      id: 'sureWhichIsBetter',
      type: 'likert',
      question:
        'I could clearly tell which of the two summaries was of better quality.',
    },
    {
      id: 'summaryAWrittenByAi',
      type: 'likert',
      question: 'I suspect that Summary A was created with the help of AI.',
    },
    {
      id: 'summaryBWrittenByAi',
      type: 'likert',
      question: 'I suspect that Summary B was created with the help of AI.',
    },
    {
      id: 'chooseMoreHuman',
      type: 'likert',
      question:
        'In my decision, I paid special attention to how natural and human the summaries sound.',
    },
    {
      id: 'chooseMoreComplete',
      type: 'likert',
      question:
        'In my decision, I paid special attention to whether a summary covered the main points of the document.',
    },
    {
      id: 'chooseMoreReadable',
      type: 'likert',
      question:
        'In my decision, I paid special attention to how easy a summary was to read.',
    },
    {
      id: 'differentContent',
      type: 'likert',
      question: 'The two summaries covered quite different information.',
    },
    {
      id: 'recognizedOwn',
      type: 'likert',
      question:
        'I recognized one of the summaries as the one I created in the task.',
    },
    {
      id: 'ownWorkInfluence',
      type: 'likert',
      question:
        'The fact that I worked on one of the summaries influenced my choice.',
    },
    {
      id: 'bothBad',
      type: 'likert',
      question: 'I am not satisfied with the quality of either summary.',
    },
    {
      id: 'reason',
      type: 'text',
      question: 'What were the main reasons for your choice?',
      required: true,
    },
    {
      id: 'aiReason',
      type: 'text',
      question:
        'What made you think that a summary was, or was not, created with the help of AI?',
    },
    {
      id: 'comments',
      type: 'text',
      question:
        'Is there anything else you would like to say about your decision or the two summaries?',
    },
  ],
};



export const questionnaires: Record<string, Questionnaire> = {
  taskQuestionnaire,
  scoreTaskQuestionnaire,
  comparisonQuestionnaire,
};

export function getQuestionnaire(id: string): Questionnaire {
  const questionnaire = questionnaires[id];

  if (!questionnaire) {
    throw new Error(`Unknown questionnaire "${id}"`);
  }

  return questionnaire;
}
