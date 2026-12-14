import type { NotificationPicture } from '../../src/features/timer/commands';

/**
 * The picture beside a notification's text, in the icons folder: the climber in the
 * theme's colours (drawn by scripts/notificationArt.mjs), or the app's hourglass.
 */
export function notificationIcon(picture: NotificationPicture | undefined, dark: boolean): string {
  if (!picture) return 'hour_glass.png';
  return `notifications/${picture}-${dark ? 'dark' : 'light'}.png`;
}
