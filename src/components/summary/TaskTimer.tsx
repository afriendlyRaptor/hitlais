import { Box, Typography } from '@mui/material';
import { useTaskCountdown } from '~/hooks';
import { formatClock } from '~/lib/time';

type TaskTimerProps = {
  taskId: string;
  seconds: number;
  onExpire: () => void;
};

const LOW_TIME_THRESHOLD_SECONDS = 30;

/** Floating countdown pill; turns red when little time is left. */
export function TaskTimer({ taskId, seconds, onExpire }: TaskTimerProps) {
  const remaining = useTaskCountdown({ taskId, seconds, onExpire });
  const isLow = remaining <= LOW_TIME_THRESHOLD_SECONDS;

  return (
    <Box
      sx={{
        position: 'fixed',
        // Small screens: top right, below the app bar.
        right: { xs: 16, md: 200 },
        top: { xs: 72, md: 'auto' },
        bottom: { md: 27 },
        zIndex: 1100,

        display: 'flex',
        alignItems: 'center',

        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: isLow ? 'error.main' : 'divider',
        borderRadius: '999px',

        px: 2,
        py: { xs: 0.5, md: 1.25 },

        boxShadow: 4,
      }}
    >
      <Typography
        variant="subtitle1"
        sx={{
          fontVariantNumeric: 'tabular-nums',
          fontWeight: 600,
          color: isLow ? 'error.main' : 'text.primary',
        }}
      >
        {formatClock(remaining)}
      </Typography>
    </Box>
  );
}
