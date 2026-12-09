import { useEffect, useRef, useState } from 'react';
import { Box, Button, CircularProgress, Typography } from '@mui/material';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import { largePillSx } from '~/components/common';
import { StepHeader, StepLayout } from '~/components/study';
import { useTaskHistory } from '~/hooks';
import { logAction } from '~/services';
import { submitScore, type HighscoreResult } from '~/server/highscore';

const CONFETTI_COLORS = ['#ffc107', '#ff7043', '#26c6da', '#ec407a', '#7e57c2'];
const CONFETTI_COUNT = 24;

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

/** Trophy, result text and an animated score ring (0-100) with confetti. */
function ScoreCard({ score }: { score: number }) {
  const displayedScore = useCountUp(score);

  useEffect(() => {
    logAction('final_score_shown', { score });
  }, [score]);

  return (
    <Box
      sx={{
        position: 'relative',
        overflow: 'hidden',
        py: 2,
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
          Well done!
        </Typography>

        <Typography variant="h6" color="text.secondary" sx={{ mt: 1 }}>
          Your final summary scored {score.toFixed(1)} in ROUGE-L.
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
              ROUGE-L
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

/** Saves the score as the new highscore if it beats the old one, then shows the result. */
function Highscore({ score }: { score: number }) {
  const [result, setResult] = useState<HighscoreResult | null>(null);
  const submitted = useRef(false);

  useEffect(() => {
    // Only submit once, even if React runs this effect twice in development.
    if (submitted.current) {
      return;
    }
    submitted.current = true;

    submitScore(score)
      .then(setResult)
      .catch((error) => console.error('Highscore failed:', error));
  }, [score]);

  if (!result) {
    return null;
  }

  return (
    <Typography variant="h6" sx={{ fontWeight: 700 }}>
      {result.isNewHighscore
        ? 'You have set a new highscore!'
        : `The current highscore is: ${result.highscore.toFixed(1)}`}
    </Typography>
  );
}

type Props = {
  /** The last task of the study; its final summary provides the score. */
  lastTaskId: string;
  /** Starts the task again with a new document. */
  onRetry: () => void;
};

export function FinishedStep({ lastTaskId, onRetry }: Props) {
  // The submitted summary's ROUGE-L score (already scaled to 0-100).
  const { active } = useTaskHistory(lastTaskId);
  const score = active?.score;

  return (
    <StepLayout>
      <Box sx={{ textAlign: 'center' }}>
        <StepHeader
          title="Thank you!"
          description="You have successfully completed the study! 
        Thank you for your effort.
        You can now close this window."
        />

        {score !== undefined && (
          <>
            <ScoreCard score={score} />
            <Highscore score={score} />

            <Typography color="text.secondary" sx={{ mt: 2, mb: 2 }}>
              Can you do better? Try again and improve your score.
            </Typography>
            <Button variant="contained" onClick={onRetry} sx={largePillSx}>
              Try again
            </Button>

            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: 'block', mt: 4 }}
            >
              Note: ROUGE-L (0 to 100) automatically compares your last summary
              with a reference summary. It is a rough measure of text overlap
              and says nothing about your ability.
            </Typography>
          </>
        )}
      </Box>
    </StepLayout>
  );
}
