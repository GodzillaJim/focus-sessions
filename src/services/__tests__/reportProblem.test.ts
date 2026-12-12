import { afterEach, describe, expect, it, vi } from 'vitest';
import pkg from '../../../package.json';
import { reportProblem } from '../reportProblem';

describe('reportProblem', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete (window as { electronAPI?: unknown }).electronAPI;
  });

  it('asks the main process, which attaches the versions and the log', () => {
    const report = vi.fn().mockResolvedValue(undefined);
    (window as { electronAPI?: unknown }).electronAPI = { reportProblem: report };
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    reportProblem();
    expect(report).toHaveBeenCalledOnce();
    expect(open).not.toHaveBeenCalled();
  });

  it("opens a new issue in the app's own repository in a plain browser", () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    reportProblem();
    expect(open.mock.calls[0][0]).toBe(`${pkg.bugs.url}/new?labels=bug`);
  });
});
