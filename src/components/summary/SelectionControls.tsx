import { Box, ButtonGroup, Typography } from '@mui/material';
import { LoggedButton } from '~/components/common';

type Props = {
  canClear: boolean;
  canSelect: boolean;
  tokensUsed: number;
  tokenLimit: number;
  onClear: () => void;
  onSelectFirst: () => void;
  onSelectRandom: () => void;
};

/** Floating bar (bottom centre): token usage and the quick-selection actions. */
export function SelectionControls({
  canClear,
  canSelect,
  tokensUsed,
  tokenLimit,
  onClear,
  onSelectFirst,
  onSelectRandom,
}: Props) {
  return (
    <Box
      sx={{
        position: 'fixed',
        bottom: { xs: 12, md: 24 },
        // Small screens: fills the row left of the Next button (12px + 80px + 12px).
        left: { xs: 12, md: '50%' },
        right: { xs: 104, md: 'auto' },
        transform: { xs: 'none', md: 'translateX(-50%)' },
        zIndex: 1100,

        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 0.5,

        p: 0.75,
        borderRadius: '28px',

        backgroundColor: 'background.paper',
        boxShadow: 4,
        border: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Typography
        variant="caption"
        sx={{ fontWeight: 600, color: 'text.secondary', pt: 0.5 }}
      >
        {tokensUsed} / {tokenLimit} tokens used
      </Typography>

      <ButtonGroup
        variant="outlined"
        aria-label="Sentence selection actions"
        sx={{
          width: { xs: '100%', md: 'auto' },
          '& .MuiButton-root': {
            flex: { xs: 1, md: '0 1 auto' },
            minWidth: { xs: 0, md: 120 },
            px: { xs: 0.5, md: 2 },
            py: { xs: 0.75, md: 1.25 },
            border: 'none',
            borderRadius: '999px',
            fontSize: { xs: '0.75rem', md: '0.95rem' },
            lineHeight: { xs: 1.2, md: 1.75 },
            fontWeight: 600,
            textTransform: 'none',
          },
        }}
      >
        <LoggedButton
          logId="clear_all_sentences"
          onClick={onClear}
          disabled={!canClear}
        >
          Clear selection
        </LoggedButton>

        <LoggedButton
          logId="select_first_tokens"
          onClick={onSelectFirst}
          disabled={!canSelect}
        >
          Select first
        </LoggedButton>

        <LoggedButton
          logId="select_random_tokens"
          onClick={onSelectRandom}
          disabled={!canSelect}
        >
          Select random
        </LoggedButton>
      </ButtonGroup>
    </Box>
  );
}
