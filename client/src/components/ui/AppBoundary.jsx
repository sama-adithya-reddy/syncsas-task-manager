import { Component } from 'react';

export default class AppBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert" className="card mx-auto mt-16 max-w-md space-y-4 p-6">
        <h1 className="text-xl font-semibold">TaskFlow could not display this page</h1>
        <p>Unsaved changes may be lost. Reload to try again.</p>
        <button className="rounded-lg bg-brand-600 px-4 py-2 text-white" onClick={() => location.reload()}>
          Reload page
        </button>
        <a className="ml-4 text-brand-700 underline" href="/">
          Open home
        </a>
      </main>
    );
  }
}
