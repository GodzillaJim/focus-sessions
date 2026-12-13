import { useEffect, useState } from 'react';
import type { ToolRun } from '@/features/timer/types';
import { services } from '@/services/domain';

/** A tool's earlier runs, the last to end first; updates as runs end. */
export function useToolRuns(tool: ToolRun['tool']): ToolRun[] {
  const [runs, setRuns] = useState<ToolRun[]>([]);
  useEffect(() => {
    let current = true;
    const load = () =>
      services.toolRuns.list(tool).then((list) => {
        if (current) setRuns(list);
      });
    void load();
    const unsubscribe = services.toolRuns.onChange(() => void load());
    return () => {
      current = false;
      unsubscribe();
    };
  }, [tool]);
  return runs;
}

/** The time, redrawing as each minute passes: for screens left open for hours. */
export function useMinute(): number {
  const [minute, setMinute] = useState(() => Math.floor(Date.now() / 60_000));
  useEffect(() => {
    const id = setInterval(() => setMinute(Math.floor(Date.now() / 60_000)), 5000);
    return () => clearInterval(id);
  }, []);
  return minute * 60_000;
}
