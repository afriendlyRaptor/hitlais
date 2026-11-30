import { useState } from 'react';
import { Button } from '@mui/material';
import { ConfirmDialog, largePillSx } from '~/components/common';
import { logAction } from '~/services';

type Props = {
  disabled?: boolean;
  onConfirm: () => void;
};

/** Floating "Next" button: asks for confirmation, then calls `onConfirm`. */
export function NextTaskButton({ disabled = false, onConfirm }: Props) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleSubmit = () => {
    setConfirmOpen(true);
    logAction('submit_dialog', { open: true });
  };

  const handleCancel = () => {
    setConfirmOpen(false);
    logAction('submit_dialog_cancel', { open: false });
  };

  const handleConfirm = () => {
    setConfirmOpen(false);
    logAction('submit_dialog_confirm', { open: false });
    onConfirm();
  };

  return (
    <>
      <Button
        variant="contained"
        size="large"
        onClick={handleSubmit}
        disabled={disabled}
        sx={{
          ...largePillSx,
          minWidth: { xs: 80, md: 160 },
          px: { xs: 2, md: 4 },
          py: { xs: 1.25, md: 1.75 },
          position: 'fixed',
          right: { xs: 12, md: 24 },
          bottom: { xs: 12, md: 24 },
          zIndex: 1100,
        }}
      >
        Next
      </Button>

      <ConfirmDialog
        open={confirmOpen}
        id="submit-dialog"
        title="Submit"
        description="Are you happy with your summary? You cannot make changes after submitting."
        onCancel={handleCancel}
        onConfirm={handleConfirm}
      />
    </>
  );
}
