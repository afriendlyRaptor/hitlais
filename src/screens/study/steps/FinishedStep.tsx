import { StepHeader, StepLayout } from '~/components/study';

export function FinishedStep() {
  return (
    <StepLayout>
      <StepHeader
        title="Thank you!"
        description="You have successfully completed the study! 
        Thank you for your effort.
        You can now close this window."
      />
    </StepLayout>
  );
}
