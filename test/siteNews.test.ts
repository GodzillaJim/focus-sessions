// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { onlyCurrentNews } from '../site/news';

const page = fs.readFileSync(path.join(__dirname, '..', 'site', 'index.html'), 'utf8');

describe('news on the landing page', () => {
  it('says 1.0 is here while a 1.0 version is the newest', () => {
    for (const version of ['1.0.0', '1.0.3'])
      expect(onlyCurrentNews(page, version)).toContain('Version 1.0 is here.');
  });

  it('says nothing before 1.0 is out, or once it is old news', () => {
    for (const version of ['0.4.2', '1.1.0', '1.10.0', '2.0.0', '11.0.0'])
      expect(onlyCurrentNews(page, version)).not.toContain('Version 1.0 is here.');
  });

  it('takes out nothing else', () => {
    const without = onlyCurrentNews(page, '0.4.2');
    expect(without).toContain('<h2>Get Focus Sessions</h2>');
    expect(without.match(/Download for Windows/g)).toHaveLength(2);
    expect(without).not.toContain('data-news');
  });
});
