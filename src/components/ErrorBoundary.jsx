/* ErrorBoundary — Week 5 QC Minor-1: a failed lazy chunk (offline, or a
 * stale page after a Pages redeploy asking for an old hashed chunk) must
 * not unmount the whole app. The fallback explains what happened and
 * offers a reload (which fetches the current HTML/chunks) instead of a
 * white screen. A rejected React.lazy() stays rejected, so an in-place
 * retry cannot recover it — reload is the honest fix here. */
import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    const { title, message, onBackToSetup } = this.props
    return (
      <section className="panel-card load-error" role="alert">
        <h3>{title ?? 'This part of the app failed to load'}</h3>
        <p className="panel-note">
          {message ??
            'A piece of the app could not be downloaded (network drop, or this page is stale after a redeploy). The rest of the app is unaffected.'}
        </p>
        <div className="load-error-actions">
          <button
            type="button"
            className="btn primary"
            onClick={() => window.location.reload()}
          >
            Reload page
          </button>
          {onBackToSetup ? (
            <button type="button" className="btn ghost" onClick={onBackToSetup}>
              Back to setup
            </button>
          ) : null}
        </div>
      </section>
    )
  }
}
