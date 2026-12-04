import { Box, useMediaQuery, useTheme } from '@mui/material';
import { DrawerAppBar } from '~/components/app-bar';
import {
  HistoryButton,
  NextTaskButton,
  ScoreDisplayPanel,
  SelectionControls,
  SentenceText,
  SummaryBox,
  SummaryDrawer,
  TaskTimer,
} from '~/components/summary';
import { ConfirmDialog } from '~/components/common';
import { DocumentGate } from '~/components/study';
import { getStudyTask, TOKEN_LIMIT } from '~/config';
import { useTaskSession } from '~/hooks';
import { GenerateSummaryButton } from './GenerateSummaryButton';
import { useEffect, useRef, useState } from 'react';
import { logAction } from '~/services';
import type { HistoryEntry } from '~/types';

type Props = {
  taskId: string;
  documentId: string;
  onFinish: () => void;
};

/** One summarizing task: pick sentences on the left, see the summary on the right. */
export function TaskStep({ taskId, documentId, onFinish }: Props) {
  const { description, instructions, showScore, timeLimitSeconds } =
    getStudyTask(taskId);
  const session = useTaskSession(taskId, documentId);
  const { selection, history } = session;
  const [timeUp, setTimeUp] = useState(false);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const generatedFor = useRef(selection.selected);

  const generate = () => {
    generatedFor.current = selection.selected;
    session.generate();
  };

  const restore = (entry: HistoryEntry) => {
    if (session.isAnalyzing) {
      return;
    }
    // a restored version is not a new selection, so it must not auto-generate
    generatedFor.current = entry.selected;
    session.restore(entry);
  };

  const historyPanel = {
    entries: history.entries,
    activeId: history.activeId,
    onRestore: restore,
    showScore,
  };

  // generate shortly after the selection stops changing
  useEffect(() => {
    const changed = selection.selected !== generatedFor.current;
    if (!changed || session.isAnalyzing || selection.selected.length === 0) {
      return;
    }
    const timer = setTimeout(generate, 1000);
    return () => clearTimeout(timer);
    // `generate` is recreated every render; only these two values should restart the timer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection.selected, session.isAnalyzing]);

  return (
    <>
      <DrawerAppBar taskInfo={{ description, instructions }} />{' '}
      {timeLimitSeconds != null && (
        <TaskTimer
          taskId={taskId}
          seconds={timeLimitSeconds}
          onExpire={() => setTimeUp(true)}
        />
      )}
      <Box
        sx={{
          display: 'grid',

          // Left content | button space | right content (text only on small screens)
          gridTemplateColumns: isMobile
            ? '1fr'
            : 'minmax(0, 1fr) 20px minmax(0, 1fr)',

          columnGap: 3,
          alignItems: 'start',
          p: isMobile ? 2 : 4,
          pr: isMobile ? 6 : 4, // keeps the text clear of the summary tabs
        }}
      >
        {/* Sentence selection */}
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ display: 'block', mb: 3, fontWeight: 700 }}>
            Click sentences to select them:
          </Box>

          <DocumentGate
            isLoading={session.isLoading}
            error={session.error}
            onRetry={session.reload}
          >
            <SentenceText
              paragraphs={session.paragraphs}
              selected={selection.selected}
              onToggle={selection.toggleSentence}
            />
            <SelectionControls
              canClear={selection.selected.length > 0}
              canSelect={session.paragraphs.length > 0}
              tokensUsed={selection.selectedTokenCount}
              tokenLimit={TOKEN_LIMIT}
              onClear={selection.clearAll}
              onSelectFirst={selection.selectFirstTokens}
              onSelectRandom={selection.selectRandomTokens}
            />
          </DocumentGate>
        </Box>

        {!isMobile && (
          <>
            {/* Reserved middle column */}
            <Box sx={{ width: 80 }} />

            {/* Summary */}
            <Box
              sx={{
                position: 'sticky',
                top: 100,
                alignSelf: 'flex-start',

                // Scrolls on its own and stays clear of the floating bottom controls
                maxHeight: 'calc(100vh - 100px)',
                overflowY: 'auto',
                p: 0.5,
                pb: 15,
              }}
            >
              <SummaryBox
                summary={session.summary}
                isLoading={session.isAnalyzing}
              />
              {showScore && (
                <ScoreDisplayPanel
                  history={history.entries}
                  activeId={history.activeId}
                  onSelect={restore}
                />
              )}
              <HistoryButton {...historyPanel} />
            </Box>
          </>
        )}
      </Box>
      {!isMobile && (
        <GenerateSummaryButton
          isAnalyzing={session.isAnalyzing}
          onClick={generate}
        />
      )}{' '}
      <NextTaskButton
        disabled={!session.summary.trim() || session.isAnalyzing}
        onConfirm={onFinish}
      />
      {isMobile && (
        <SummaryDrawer
          summary={session.summary}
          isAnalyzing={session.isAnalyzing}
          {...historyPanel}
        />
      )}
      <ConfirmDialog
        open={timeUp}
        id="time-up-dialog"
        title="Time is up"
        description="Time for this task is up. Your current summary will be submitted."
        // a summary that is still being generated is part of the submission
        confirmLabel={session.isAnalyzing ? 'Finishing your summary…' : 'Next'}
        confirmDisabled={session.isAnalyzing}
        onConfirm={() => {
          logAction('time_up_dialog_confirm', { open: false });
          onFinish();
        }}
      />
    </>
  );
}
