import './styles/tokens.css';
import './styles/shell.css';
import './styles/masthead.css';
import './styles/tabs.css';
import './styles/clock.css';
import './styles/controls.css';
import './styles/views.css';
import './styles/memory.css';
import './styles/state.css';
import './styles/settings.css';

import { bootstrap } from './core/bootstrap.js';
import { createHostAdapter } from './core/host-adapter.js';

function start() {
  const host = createHostAdapter();
  bootstrap({ host });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start, { once: true });
} else {
  start();
}
