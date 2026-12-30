import { Component } from 'react';
import { AdminErrorFallback } from './AdminErrorFallback.jsx';

/**
 * Prevents unexpected runtime exceptions inside admin subtrees from breaking navigation chrome.
 */
export class AdminErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
    this.handleRetry = this.handleRetry.bind(this);
  }

  static getDerivedStateFromError() {
    return { hasError: true };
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
