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
You have about 20 minutes to try a new way of creating summaries. Your feedback
and experience are very valuable for the further development of this project.

On the following pages you will complete a task and then rate how effective
and useful the tools provided to you were.

During the task, a text is shown on the left half of the screen. You can
select sentences from it by clicking on them.
{{image:select_notSelect.png}}

A summary is then generated automatically from the selected sentences.
This summary is shown on the right side.

Below the summary, you can use the history to go back to an earlier version.
{{image:history.png}}

At the bottom of the page there are buttons for selecting sentences
automatically. You can also clear your selection here.
{{image:selection_controlls.png}}

Your task is to improve the quality of the generated summary by choosing
important sentences from the text. You can change your sentence selection as
often as you like.

Try to create the best summary you can within the time limit. Once you are
happy with the result, you can submit your summary at any time.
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
