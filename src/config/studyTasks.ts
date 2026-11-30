export type StudyTaskConfig = {
  /** Heading of the instruction screen, so a new task is noticed. */
  title: string;
  /** Shown above the text while working on the task. */
  description: string;
  /** Shown on the instruction screen before the task starts. `{{image:file.png}}` inserts an image from public/instructions/. */
  instructions: string;
  /** Show the score chart and the version history. */
  showScore: boolean;
  timeLimitSeconds?: number;
};

export const studyTasks: Record<string, StudyTaskConfig> = {
  taskA: {
    title: 'Task A',
    description: '',
    instructions: `
In the next roughly 20 minutes you will have the opportunity to test a new way of creating summaries. Your feedback and experience are very valuable for the further development of this project.

On the next page a text and a summary will be presented to you. Clicking on the text will allow you to select sentences.
{{image:select_notSelect.png}}
    The selected sentences will be given to an automatic summarization tool, which generates a new summary. The green flash indicates that the automatic summary was completed.

Your challenge is to create the best possible summary by selecting sentences.
Will you be able to improve upon the starting summary?
You can submit your summary at any time if you think it's the best you can do.

You can return to previous versions using the history.
{{image:history.png}}

You can try your luck by choosing a random selection.
{{image:selection_controlls.png}}
After you have completed the challenge a short questionnaire will ask you about your experience.

{{image:competition.png}}

Good Luck!!!
`,
    showScore: false,
    timeLimitSeconds: 1200, // 20 min
  },

  taskB: {
    title: 'Task B',
    description: ``,

    instructions: `
In your next task, a score is shown in addition to the summary. The score rates
the generated summary. The different versions are also shown in a graph. You
can click a point in the graph to open that version.

{{image:score.png}}

Use this score as extra guidance to improve your sentence selection, and with
it the summary, step by step.

Try to create the best summary you can within the time limit. Once you are
happy with the result, you can submit your summary at any time.
    `,

    showScore: true,
    timeLimitSeconds: 1200, // 20 min
  },

  taskC: {
    title: 'Task C',
    description: ``,
    instructions: `
You are almost done! In your last task you will have less time.

Improve the summary shown by choosing important sentences from the original
document.

Try to create the best summary you can within the time limit. Once you are
happy with the result, you can submit your summary at any time.
`,
    showScore: false,
    timeLimitSeconds: 300, // 5 min
  },
};

export function getStudyTask(taskId: string): StudyTaskConfig {
  const task = studyTasks[taskId];

  if (!task) {
    throw new Error(`Unknown study task "${taskId}"`);
  }

  return task;
}
