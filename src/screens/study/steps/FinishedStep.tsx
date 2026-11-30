import { useEffect, useState } from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import { StepHeader, StepLayout } from '~/components/study';
import { logAction } from '~/services';

const CONFETTI_COLORS = ['#ffc107', '#ff7043', '#26c6da', '#ec407a', '#7e57c2'];
const CONFETTI_COUNT = 24;

/** Random score from 70.0 to 90.0. */
function getRandomScore() {
  return (700 + Math.floor(Math.random() * 201)) / 10;
}

/** Counts from 0 up to `target`, slowing down smoothly towards the end. */
function useCountUp(target: number, durationMs = 2500) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    const start = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const progress = Math.min((now - start) / durationMs, 1);

      setValue(target * (1 - (1 - progress) ** 3));

      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };

    frame = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(frame);
  }, [target, durationMs]);

  return value;
}

export function FinishedStep() {
  const [score] = useState(getRandomScore);
  const displayedScore = useCountUp(score);

  useEffect(() => {
    logAction('final_score_shown', { score });
  }, [score]);

  return (
    <StepLayout>
      <Box
        sx={{
          textAlign: 'center',
          '@keyframes popIn': {
            '0%': { opacity: 0, transform: 'scale(0.4)' },
            '70%': { transform: 'scale(1.15)' },
            '100%': { opacity: 1, transform: 'scale(1)' },
          },
          '@keyframes confettiFall': {
            '0%': { opacity: 1, transform: 'translateY(0) rotate(0deg)' },
            '100%': { opacity: 0, transform: 'translateY(460px) rotate(540deg)' },
          },
        }}
      >
        <StepHeader
          title="Thank you!"
          description="You have successfully completed the study! 
        Thank you for your effort.
        You may now close this window."
        />

        {/* Transparent area that clips the falling confetti */}
        <Box sx={{ position: 'relative', overflow: 'hidden', py: 2 }}>
          {Array.from({ length: CONFETTI_COUNT }, (_, i) => (
            <Box
              key={i}
              sx={{
                position: 'absolute',
                top: -20,
                left: `${(i * 37) % 100}%`,
                width: 8,
                height: 14,
                borderRadius: '2px',
                bgcolor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                pointerEvents: 'none',
                animation: `confettiFall ${3 + (i % 5) * 0.6}s linear ${(i % 7) * 0.4}s infinite`,
              }}
            />
          ))}

          <Box sx={{ position: 'relative', zIndex: 1 }}>
            <EmojiEventsIcon
              sx={{
                fontSize: 72,
                color: 'warning.main',
                animation: 'popIn 0.8s ease-out both',
              }}
            />

            <Typography variant="h4" sx={{ fontWeight: 800 }}>
              Congratulations!
            </Typography>

            <Typography variant="h6" color="text.secondary" sx={{ mt: 1 }}>
              You have reached a score of {score.toFixed(1)} out of 100!
            </Typography>

            {/* Score ring. The CSS transition is off so the count-up animates smoothly. */}
            <Box sx={{ position: 'relative', display: 'inline-flex', my: 4 }}>
              <CircularProgress
                variant="determinate"
                value={100}
                size={180}
                thickness={4}
                sx={{ color: 'divider' }}
              />
              <CircularProgress
                variant="determinate"
                value={displayedScore}
                size={180}
                thickness={4}
                sx={{
                  position: 'absolute',
                  left: 0,
                  '& .MuiCircularProgress-circle': { transition: 'none' },
                }}
              />
              <Box
                sx={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Typography variant="h3" sx={{ fontWeight: 800 }}>
                  {displayedScore.toFixed(1)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  out of 100
                </Typography>
              </Box>
            </Box>
          </Box>
        </Box>
      </Box>

      {/* Small print, pinned to the bottom left so it is easy to overlook */}
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{
          position: 'fixed',
          left: 16,
          bottom: 12,
          maxWidth: 320,
          textAlign: 'left',
          opacity: 0.8,
        }}
      >
        Note: This score is randomly generated for fun. It is not based on your
        answers or your performance and has no scientific meaning.
      </Typography>
    </StepLayout>
  );
}
