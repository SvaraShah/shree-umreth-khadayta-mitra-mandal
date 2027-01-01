import { Component } from 'react';
import { AdminErrorFallback } from './AdminErrorFallback.jsx';

/**
 * Prevents unexpected runtime exceptions inside admin subtrees from breaking navigation chrome.
 */
export class AdminErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, prevResetKey: props.resetKey };
    this.handleRetry = this.handleRetry.bind(this);
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  static getDerivedStateFromProps(props, state) {
    if (props.resetKey !== state.prevResetKey) {
      return {
        hasError: false,
        prevResetKey: props.resetKey,
      };
    }
    return null;
  }

  handleRetry() {
    this.setState({ hasError: false });
  }

  render() {
    if (this.state.hasError) {
      return <AdminErrorFallback onRetry={this.handleRetry} />;
    }
    return this.props.children;
  }
}
