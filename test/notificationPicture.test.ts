import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { notificationIcon } from '../electron/main/notificationPicture';

const build = path.join(__dirname, '..', 'build');

describe('notificationIcon', () => {
  it('is the picture drawn for the theme', () => {
    expect(notificationIcon('climbing', false)).toBe('notifications/climbing-light.png');
    expect(notificationIcon('summit', true)).toBe('notifications/summit-dark.png');
  });

  it('is the hourglass without a picture, as for the Timer', () => {
    expect(notificationIcon(undefined, true)).toBe('hour_glass.png');
  });

  it('exists for every picture and theme, and ships with the app', () => {
    for (const picture of ['climbing', 'resting', 'summit'] as const) {
      for (const dark of [false, true]) {
        expect(fs.existsSync(path.join(build, notificationIcon(picture, dark)))).toBe(true);
      }
    }
    const { extraResources } = JSON.parse(
      fs.readFileSync(path.join(build, '..', 'electron-builder.json'), 'utf8'),
    );
    expect(extraResources).toContainEqual({
      from: 'build/notifications',
      to: 'icons/notifications',
    });
  });
});
