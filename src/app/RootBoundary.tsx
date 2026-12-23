import { Component, Fragment, type ReactNode } from 'react';
import { TryAgainScreen } from '../activityShell/TryAgainScreen.tsx';
import { START_PATH } from './paths.ts';
import { strings } from './shell/strings.ts';
import { ThemeRoot } from './theme/ThemeRoot.tsx';

const NOT_OPENED = [strings.appNotOpened] as const;

/**
 * The last net under the router, which catches a screen's own errors itself. Without it, an error
 * above or around the router left a blank page, and on an iPad there is no reload key. It shows
 * one spoken sentence and a button that builds the app again from the start screen.
 */
export class RootBoundary extends Component<{ children: ReactNode }, { failed: boolean; attempt: number }> {
  override state = { failed: false, attempt: 0 };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  private readonly tryAgain = () => {
    window.history.replaceState(null, '', `#${START_PATH}`);
    this.setState(({ attempt }) => ({ failed: false, attempt: attempt + 1 }));
  };

  override render() {
    if (this.state.failed) {
      return (
        <ThemeRoot>
          <TryAgainScreen message={NOT_OPENED} onTryAgain={this.tryAgain} />
        </ThemeRoot>
      );
    }
    return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>;
  }
}
