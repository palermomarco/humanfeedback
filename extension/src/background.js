// The toolbar button puts content.js into the page the user is looking at; content.js starts or stops the overlay.
const api = globalThis.browser ?? globalThis.chrome;

api.action.onClicked.addListener(async (tab) => {
  try {
    // Only the Chrome manifest asks for `storage`: its store wants an agreement before the first use.
    if (api.storage && !(await api.storage.local.get('agreed')).agreed) {
      await api.tabs.create({ url: api.runtime.getURL('consent.html') });
      return;
    }
    const [result] = await api.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    // Firefox does not reject: a page that takes no script gives no result, a script error is in the result.
    if (!result) throw new Error('No frame accepted the script');
    if (result.error) throw result.error;
  } catch (error) {
    // Browser pages, extension stores and some viewers refuse scripts: say so on the button of that tab.
    console.warn('humanfeedback:', error);
    await api.action.setBadgeText({ tabId: tab.id, text: '!' });
    await api.action.setTitle({ tabId: tab.id, title: api.i18n.getMessage('cannotRun') });
  }
});
