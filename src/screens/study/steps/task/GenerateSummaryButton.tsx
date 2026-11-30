import { Box, Button, CircularProgress } from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { pillSx } from '~/components/common';

type Props = {
  isAnalyzing: boolean;
  onClick: () => void;
};

/** Round button in the middle of the screen that turns the selection into a summary. */
export function GenerateSummaryButton({ isAnalyzing, onClick }: Props) {
  return (
    <Box
      sx={{
        position: 'fixed',
        // Small screens: bottom right, above the Next button.
        left: { xs: 'auto', md: '50%' },
        right: { xs: 8, md: 'auto' },
        top: { xs: 'auto', md: '50%' },
        bottom: { xs: 104, md: 'auto' },
        transform: { xs: 'none', md: 'translate(-50%, -50%)' },
      }}
    >
      <Button
        variant="contained"
        onClick={onClick}
        disabled={isAnalyzing}
        sx={{
          ...pillSx,
          width: { xs: 44, md: 50 },
          height: { xs: 44, md: 80 },
          minWidth: 40,
          padding: 0,
          boxShadow: 4,
          fontSize: '1.05rem',
        }}
        aria-label={isAnalyzing ? 'Generating summary' : 'Generate summary'}
      >
        {isAnalyzing ? (
          <CircularProgress size={22} color="inherit" />
        ) : (
          <ArrowForwardIcon />
        )}
      </Button>
    </Box>
  );
}
