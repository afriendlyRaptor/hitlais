import { useEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  Drawer,
  IconButton,
  Typography,
  alpha,
  type Theme,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import HistoryIcon from '@mui/icons-material/History';
import SubjectIcon from '@mui/icons-material/Subject';
import { logAction } from '~/services';
import { HistoryList, type HistoryPanel } from './HistoryList';
import { SummaryBox } from './SummaryBox';
import { ScoreDisplayPanel } from './score/ScoreDisplayPanel';

type Props = HistoryPanel & {
  summary: string;
  isAnalyzing: boolean;
};

type View = 'summary' | 'history';

const tabSx = {
  writingMode: 'vertical-rl',
  gap: 0.5,
  width: 40,
  minWidth: 0,
  px: 0,
  py: 1.5,
  borderRadius: '12px 0 0 12px',
  textTransform: 'none',
  fontWeight: 600,
} as const;

/** Green pulse that tells the participant a new summary is waiting. */
const newSummarySx = (theme: Theme) => ({
  '@keyframes pulse': {
    '0%': {
      boxShadow: `0 0 0 0 ${alpha(theme.palette.success.main, 0.7)}`,
    },
    '100%': {
      boxShadow: `0 0 0 14px ${alpha(theme.palette.success.main, 0)}`,
    },
  },
  animation: 'pulse 1.2s infinite',
});

/**
 * Small screens: the summary and the version history slide in from the right.
 * Two tabs on the right edge open them; the summary tab lights up when a new
 * version was generated while it was closed.
 */
export function SummaryDrawer({ summary, isAnalyzing, ...history }: Props) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>('summary');
  const [hasNew, setHasNew] = useState(false);
  const versionCount = useRef(history.entries.length);

  useEffect(() => {
    const summaryVisible = open && view === 'summary';

    if (history.entries.length > versionCount.current && !summaryVisible) {
      setHasNew(true);
    }
    versionCount.current = history.entries.length;
  }, [history.entries.length, open, view]);

  const handleOpen = (next: View) => {
    logAction(`${next}_drawer_toggled`, { open: true });
    setView(next);
    setOpen(true);

    if (next === 'summary') {
      setHasNew(false);
    }
  };

  const handleClose = () => {
    logAction(`${view}_drawer_toggled`, { open: false });
    setOpen(false);
  };

  return (
    <>
      <Box
        sx={{
          position: 'fixed',
          right: 0,
          top: '45%',
          transform: 'translateY(-50%)',
          zIndex: 1100,
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
        }}
      >
        <Button
          variant="contained"
          color={hasNew ? 'success' : 'primary'}
          onClick={() => handleOpen('summary')}
          sx={[tabSx, hasNew && newSummarySx]}
        >
          <SubjectIcon fontSize="small" />
          Summary
        </Button>

        <Button
          variant="outlined"
          onClick={() => handleOpen('history')}
          sx={[tabSx, { bgcolor: 'background.paper' }]}
        >
          <HistoryIcon fontSize="small" />
          History
        </Button>
      </Box>

      <Drawer
        anchor="right"
        open={open}
        onClose={handleClose}
        sx={{
          '& .MuiDrawer-paper': {
            boxSizing: 'border-box',
            width: 'min(85vw, 480px)',
            p: 2,
          },
        }}
      >
        <IconButton
          aria-label="Close"
          onClick={handleClose}
          sx={{ alignSelf: 'flex-end', mb: 1 }}
        >
          <CloseIcon />
        </IconButton>

        <Box>
          {view === 'summary' ? (
            <>
              <SummaryBox summary={summary} isLoading={isAnalyzing} />
              {history.showScore && (
                <ScoreDisplayPanel
                  history={history.entries}
                  activeId={history.activeId}
                  onSelect={history.onRestore}
                />
              )}
            </>
          ) : (
            <>
              <Typography variant="h5">History</Typography>
              <HistoryList open {...history} />
            </>
          )}
        </Box>
      </Drawer>
    </>
  );
}
