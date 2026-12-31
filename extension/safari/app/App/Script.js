// ViewController.swift calls this once Safari has told it whether the extension is on.
function show(enabled) {
  document.body.className = enabled ? 'on' : 'off';
}

document.querySelector('button').addEventListener('click', () => {
  webkit.messageHandlers.controller.postMessage('open-settings');
});
