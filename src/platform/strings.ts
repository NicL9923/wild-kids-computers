import { defineStrings } from '../core/strings/defineStrings.ts';

/**
 * Words that depend on the device, and the privacy statement the parent corner shows. Guided
 * Access is how iPhone and iPad hold a child in one app, in place of the desktop's kiosk lock.
 */
export const strings = defineStrings('platform', {
  guidedHeading: { text: 'Keep your child in the app' },
  guidedAbout: { text: 'Turn on Guided Access in Settings. Then triple-click the side or top button.' },
  guidedTitle: { text: 'Keep a child in the app', silent: 'parent' },
  guidedSteps: {
    text: 'iPhone and iPad hold a child in one app with Guided Access. Turn it on in Settings, Accessibility, Guided Access. Then open Wild Kids and triple-click the side, top, or Home button.',
    silent: 'parent',
  },
  forgotPinIos: {
    text: 'Open the Settings app, tap Wild Kids, and turn on Remove parent PIN. Then open Wild Kids again. Profiles, settings, and pictures stay.',
    silent: 'parent',
  },
  privacyTitle: { text: 'Privacy', silent: 'parent' },
  privacyStatement: {
    text: "Wild Kids collects nothing and sends nothing. There are no accounts, ads, or tracking, and the app never uses the internet. Profiles, progress, and pictures stay on this device until you delete them here or remove the app. A picture or backup leaves only when a grown-up saves, shares, or prints it. The device's own backup may include the app's data.",
    silent: 'parent',
  },
});
