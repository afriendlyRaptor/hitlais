import { createContext, Fragment, useContext } from 'react';
import { Box, Tooltip } from '@mui/material';
import { STUDY_BLOCKS, COMPARISONS, studyTasks } from '~/config';

type Progress = {
  /** Id of the current step, e.g. `task:taskA`, or `finished` after the last step. */
  currentStep?: string;
};

/** Provided by StudyFlow, read by the app bar on every step. */
export const StudyProgressContext = createContext<Progress>({});

const INSTRUCTIONS_TIME_SECONDS = 60;
const QUESTIONNAIRE_TIME_SECONDS = 120;

export function StudyProgress() {
  const { currentStep } = useContext(StudyProgressContext);

  // `duration` sets the length of the line after a point (the finish point has none).
  const steps = [
    ...STUDY_BLOCKS.flatMap((block) => [
      {
        id: `instructions:${block.taskId}`,
        label: 'Instructions',
        duration: INSTRUCTIONS_TIME_SECONDS,
      },
      {
        id: `task:${block.taskId}`,
        label: `Task ${block.taskId}`,
        duration: studyTasks[block.taskId]?.timeLimitSeconds ?? 300,
      },
      {
        id: `questionnaire:${block.taskId}`,
        label: 'Questionnaire',
        duration: QUESTIONNAIRE_TIME_SECONDS,
      },
    ]),
    ...COMPARISONS.map((comparison) => ({
      id: `comparison:${comparison.taskId}`,
      label: 'Final comparison',
      duration: QUESTIONNAIRE_TIME_SECONDS,
    })),
    { id: 'finished', label: 'Finished', duration: 0 },
  ];

  const currentIndex = steps.findIndex((step) => step.id === currentStep);

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        width: 'min(40vw, 560px)',
      }}
    >
      {steps.map((step, index) => {
        const completed = currentIndex >= index;

        return (
          <Fragment key={`${step.id}-${index}`}>
            <Tooltip title={step.label}>
              <Box
                sx={{
                  width: 12,
                  height: 12,
                  flexShrink: 0,
                  borderRadius: '50%',
                  bgcolor: completed ? 'white' : 'transparent',
                  border: '2px solid',
                  borderColor: completed ? 'white' : 'rgba(255,255,255,0.5)',
                  boxSizing: 'border-box',
                  cursor: 'default',
                }}
              />
            </Tooltip>

            {index < steps.length - 1 && (
              <Tooltip title={`~${Math.ceil(step.duration / 60)} min`}>
                <Box
                  sx={{
                    flex: `${step.duration} 1 0`,
                    minWidth: 12,
                    height: 3,
                    mx: 0.5,
                    borderRadius: 2,
                    bgcolor:
                      index < currentIndex ? 'white' : 'rgba(255,255,255,0.3)',
                    cursor: 'default',
                  }}
                />
              </Tooltip>
            )}
          </Fragment>
        );
      })}
    </Box>
  );
}
