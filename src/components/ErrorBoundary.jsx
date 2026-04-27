import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info)
  }

  handleReload = () => {
    this.setState({ error: null })
    window.location.reload()
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-p50 p-6">
          <div className="max-w-md w-full bg-white rounded-xl shadow-sm border border-g100 p-6 text-center">
            <div className="text-lg font-semibold text-g700 mb-2">Something went wrong</div>
            <div className="text-sm text-g400 mb-4">
              {this.state.error?.message || 'An unexpected error occurred'}
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-p600 text-white text-sm font-medium hover:bg-p700 transition"
            >
              Reload portal
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
