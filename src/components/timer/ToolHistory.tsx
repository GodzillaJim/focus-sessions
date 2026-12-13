import React, { useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';
import { useMinute, useToolRuns } from '@/features/timer/hooks/useToolRuns';
import { lastRunText, runDay, runLength } from '@/features/timer/toolRunCopy';
import { formatTime, type AppSettings, type ToolRun } from '@/features/timer/types';

interface ToolHistoryProps {
  tool: ToolRun['tool'];
  timeFormat: AppSettings['timeFormat'];
}

const TITLE: Record<ToolRun['tool'], string> = {
  timer: 'Earlier timers',
  stopwatch: 'Earlier runs',
};

/**
 * When the last run ended, in plain sight for someone who missed it, and a list
 * of the ones before. Keeps its height while empty, so the first run to end
 * doesn't move the timer.
 */
export const ToolHistory: React.FC<ToolHistoryProps> = ({ tool, timeFormat }) => {
  const runs = useToolRuns(tool);
  const now = useMinute();
  const [open, setOpen] = useState(false);
  const at = (time: number) => formatTime(new Date(time), timeFormat);

  const days: { label: string; runs: ToolRun[] }[] = [];
  for (const run of runs) {
    const label = runDay(run.endedAt, now);
    if (days.at(-1)?.label === label) days.at(-1)!.runs.push(run);
    else days.push({ label, runs: [run] });
  }

  return (
    <Box
      sx={{
        minHeight: 32,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        columnGap: 1,
      }}
    >
      {runs.length > 0 && (
        <>
          <Typography variant="body2">{lastRunText(runs[0], now, timeFormat)}</Typography>
          <Button size="small" onClick={() => setOpen(true)}>
            {TITLE[tool]}
          </Button>
        </>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="xs"
        fullWidth
        aria-labelledby={`${tool}-history-title`}
      >
        <DialogTitle id={`${tool}-history-title`} sx={{ pb: 0.5 }}>
          {TITLE[tool]}
        </DialogTitle>
        <DialogContent tabIndex={0}>
          {days.map((day) => (
            <Box component="section" key={day.label} sx={{ mt: 2 }}>
              <Typography
                variant="subtitle2"
                component="h3"
                sx={{ color: 'text.secondary', fontWeight: 600, mb: 0.5 }}
              >
                {day.label}
              </Typography>
              <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
                {day.runs.map((run) => (
                  <Box
                    component="li"
                    key={run.id}
                    sx={{
                      display: 'flex',
                      alignItems: 'baseline',
                      gap: 2,
                      py: 0.75,
                      fontVariantNumeric: 'tabular-nums',
                      borderTop: (t) => `1px solid ${t.tokens.line.subtle}`,
                    }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 124 }}>
                      {run.plannedMs !== null && run.elapsedMs >= run.plannedMs
                        ? 'Ended '
                        : 'Stopped '}
                      {at(run.endedAt)}
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'text.secondary', flex: 1 }}>
                      Started {at(run.startedAt)}
                    </Typography>
                    <Typography variant="body2">{runLength(run)}</Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          ))}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, pt: 1 }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', mr: 'auto' }}>
            Kept for 90 days
          </Typography>
          <Button onClick={() => setOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
