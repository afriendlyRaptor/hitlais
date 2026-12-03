import { useEffect, useLayoutEffect, useMemo } from 'react';
import { AdminProvider } from '~/components/admin';
import {
  useAdminMode,
  useBlockBackNavigation,
  usePersistedState,
  useStudyProgress,
} from '~/hooks';
import { numberCodec } from '~/lib/storage';
import { buildStudyPlan, stepId, stepLabel } from '~/lib/studyPlan';
import { logAction, setLogContext } from '~/services';
import { FinishedStep } from './steps/FinishedStep';
import { InstructionsStep } from './steps/InstructionsStep';
import { QuestionnaireStep } from './steps/QuestionnaireStep';
import { ComparisonStep } from './steps/comparison/ComparisonStep';
import { TaskStep } from './steps/task/TaskStep';
import { StudyProgressContext } from '~/components/app-bar';
import { ENABLE_ADMIN, storageKeys } from '~/config';

type Props = {
  userId: string;
};

/** Walks the participant through the study plan, one step at a time. */
export function StudyFlow({ userId }: Props) {
  // 0 = first attempt; "Try again" on the finish page starts the next one
  const [run, setRun] = usePersistedState(storageKeys.run, numberCodec);
  const plan = useMemo(() => buildStudyPlan(userId, run), [userId, run]);
  const taskSteps = plan.steps.filter(({ kind }) => kind === 'task');
  const lastTaskId = taskSteps[taskSteps.length - 1].taskId;
  const {
    index: stepIndex,
    advance,
    jumpTo,
  } = useStudyProgress(plan.steps.length);
  const { isAdmin, unlock, lock } = useAdminMode();
  const step = plan.steps[stepIndex];

  const progress = { currentStep: step ? stepId(step) : 'finished' };

  // Back to the last task with a new document and a clean start.
  const retry = () => {
    logAction('retry_started', { run: run + 1 });
    [
      storageKeys.selection,
      storageKeys.history,
      storageKeys.activeEntry,
      storageKeys.timerStart,
    ].forEach((key) => localStorage.removeItem(key(lastTaskId)));
    setRun(run + 1);
    jumpTo(
      plan.steps.findIndex(
        ({ kind, taskId }) => kind === 'task' && taskId === lastTaskId
      )
    );
  };

  useBlockBackNavigation();

  // Every step starts at the top, not where the previous page was scrolled to.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [stepIndex]);

  // Layout effect: runs before the new step's own effects log anything.
  useLayoutEffect(() => {
    setLogContext({
      step: step ? stepId(step) : 'finished',
      taskId: step?.taskId ?? null,
      documentId: step ? plan.documentIds[step.taskId] : null,
      run,
    });
  }, [step, plan, run]);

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
      return <FinishedStep lastTaskId={lastTaskId} onRetry={retry} />;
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
            // retries only repeat the task, then show the finish page again
            onFinish={run > 0 ? () => jumpTo(plan.steps.length) : advance}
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
