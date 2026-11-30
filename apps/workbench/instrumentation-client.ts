// Next runs this file before the app hydrates, so it is the one place that
// lands ahead of react-dom.
//
// WizeLens: React reports every commit to a global hook that react-dom reads
// once, when it loads. Installing it here times each render per component.
// The hook only collects; nothing is sent unless components/wizelens.tsx turns
// the provider on, which it does only when this page's server traces it.

import '@wizeworks/lens-react/install';
