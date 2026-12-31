// The toolbar button puts content.js into the page the user is looking at; content.js starts or stops the overlay.
const api = globalThis.browser ?? globalThis.chrome;

api.action.onClicked.addListener(async (tab) => {
  try {
    const [result] = await api.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    if (result?.error) throw result.error; // Firefox reports a script error here instead of rejecting
  } catch (error) {
    // Browser pages, extension stores and some viewers refuse scripts: say so on the button of that tab.
    console.warn('humanfeedback:', error);
    await api.action.setBadgeText({ tabId: tab.id, text: '!' });
    await api.action.setTitle({ tabId: tab.id, title: api.i18n.getMessage('cannotRun') });
  }
});
