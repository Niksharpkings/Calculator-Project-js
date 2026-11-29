'use strict';

const frame = document.getElementById('workspace-frame');
if (frame) {
  frame.addEventListener('load', () => {
    try {
      const doc = frame.contentDocument;
      const { title, panel: panelName } = window.WORKSPACE_CONFIG;
      const navItem = doc.querySelector(`.nav-item[data-panel="${panelName}"]`);
      if (!navItem) throw new Error(`The calculator panel "${panelName}" was not found.`);
      navItem.click();
      document.title = `calculator.project | ${title}`;
      document.querySelector('.workspace-header h1').textContent = title;
      const style = doc.createElement('style');
      style.textContent = `
        .sidebar, .topbar, .welcome-row, .footer { display: none !important; }
        .app-shell { display: block !important; min-height: 0 !important; }
        .main-content { max-width: none !important; padding: 8px 18px 24px !important; }
        .panel, .panel.active { animation: none !important; }
      `;
      doc.head.append(style);
    } catch (error) {
      const message = document.createElement('p');
      message.className = 'workspace-error';
      message.textContent = `Unable to open workspace: ${error.message}`;
      document.querySelector('main').append(message);
    }
  }, { once: true });
  frame.src = '../../index.html';
}
