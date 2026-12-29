/**
 * Keeps a line of news only while the version it is about is the newest:
 * `<p data-news="1.0">` shows for 1.0.0 and 1.0.1, not before and not from 1.1.
 */
export const onlyCurrentNews = (html: string, version: string): string =>
  html.replace(/\s*<p\b[^>]*\bdata-news="([\d.]+)"[^>]*>[\s\S]*?<\/p>/g, (line, about: string) =>
    version.startsWith(`${about}.`) ? line : '',
  );
