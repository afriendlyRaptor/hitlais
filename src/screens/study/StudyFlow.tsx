import { useEffect, useLayoutEffect, useMemo } from 'react';
import { AdminProvider } from '~/components/admin';
import {
  useAdminMode,
  useBlockBackNavigation,
  useStudyProgress,
} from '~/hooks';
import { buildStudyPlan, stepId, stepLabel } from '~/lib/studyPlan';
import { logAction, setLogContext } from '~/services';
import { FinishedStep } from './steps/FinishedStep';
import { InstructionsStep } from './steps/InstructionsStep';
import { QuestionnaireStep } from './steps/QuestionnaireStep';
import { ComparisonStep } from './steps/comparison/ComparisonStep';
import { TaskStep } from './steps/task/TaskStep';
import { StudyProgressContext } from '~/components/app-bar';
import { COMPARISONS, ENABLE_ADMIN } from '~/config';

type Props = {
  userId: string;
};

/** Walks the participant through the study plan, one step at a time. */
export function StudyFlow({ userId }: Props) {
  const plan = useMemo(() => buildStudyPlan(userId), [userId]);
  const taskSteps = plan.steps.filter(({ kind }) => kind === 'task');
  const lastTaskId = taskSteps[taskSteps.length - 1].taskId;
  const {
    index: stepIndex,
    advance,
    jumpTo,
  } = useStudyProgress(plan.steps.length);
  const { isAdmin, unlock, lock } = useAdminMode();
  const step = plan.steps[stepIndex];

  // After the last step the progress bar shows the last comparison.
  const comparisonTaskId =
    step?.kind === 'comparison'
      ? step.taskId
      : COMPARISONS[COMPARISONS.length - 1].taskId;

  const progress =
    !step || step.kind === 'comparison'
      ? { currentStep: `comparison:${comparisonTaskId}` }
      : {
          currentStep: step.taskId,
          inQuestionnaire: step.kind === 'questionnaire',
        };

  useBlockBackNavigation();

  // Layout effect: runs before the new step's own effects log anything.
  useLayoutEffect(() => {
    setLogContext({
      step: step ? stepId(step) : 'finished',
      taskId: step?.taskId ?? null,
      documentId: step ? plan.documentIds[step.taskId] : null,
    });
  }, [step, plan]);

  useEffect(() => {
    if (stepIndex === 0) {
      logAction('study_plan', {
        steps: plan.steps.map(stepId),
        document_ids: plan.documentIds,
      });
      logAction('device_info', {
        user_agent: navigator.userAgent,
        screen_width: window.screen.width,
        screen_height: window.screen.height,
        viewport_width: window.innerWidth,
        touch: navigator.maxTouchPoints > 0,
      });
    }
    logAction('step_entered', { index: stepIndex });
  }, [stepIndex, plan]);

  const renderStep = () => {
    if (!step) {
      return <FinishedStep lastTaskId={lastTaskId} />;
    }

    const documentId = plan.documentIds[step.taskId];

    switch (step.kind) {
      case 'instructions':
        return (
          <InstructionsStep
            key={stepIndex}
            taskId={step.taskId}
            onContinue={advance}
          />
        );
      case 'task':
        return (
          <TaskStep
            key={stepIndex}
            taskId={step.taskId}
            documentId={documentId}
            onFinish={advance}
          />
        );
      case 'questionnaire':
        return (
          <QuestionnaireStep
            key={stepIndex}
            questionnaireId={step.questionnaireId}
            onFinish={advance}
          />
        );
      case 'comparison':
        return (
          <ComparisonStep
            key={stepIndex}
            userId={userId}
            taskId={step.taskId}
            questionnaireId={step.questionnaireId}
            documentId={documentId}
            onFinish={advance}
          />
        );
    }
  };

  return (
    <AdminProvider
      value={
        ENABLE_ADMIN
          ? {
              isAdmin,
              unlock,
              lock,
              steps: [...plan.steps.map(stepLabel), 'Finish'],
              currentIndex: stepIndex,
              jumpTo: (index) => {
                logAction('admin_jump', { from: stepIndex, to: index });
                jumpTo(index);
              },
            }
          : null
      }
    >
      <StudyProgressContext.Provider value={progress}>
        {renderStep()}
      </StudyProgressContext.Provider>
    </AdminProvider>
  );
}
