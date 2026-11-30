import { Typography } from '@mui/material';
import { InstructionText } from '~/components/common';
import { StepHeader, StepLayout } from '~/components/study';
import { getStudyTask } from '~/config';

type Props = {
  taskId: string;
  onContinue: () => void;
};

export function InstructionsStep({ taskId, onContinue }: Props) {
  const { title, instructions, timeLimitSeconds } = getStudyTask(taskId);

  return (
    <StepLayout onSubmit={onContinue}>
      <StepHeader title={title} />

      <InstructionText text={instructions} />

      {timeLimitSeconds != null && (
        <Typography sx={{ mt: 3, fontWeight: 600 }}>
          Challenge time: {Math.round(timeLimitSeconds / 60)} minutes
        </Typography>
      )}
    </StepLayout>
  );
}
