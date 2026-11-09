/**
 * The click handler, and the whole of the extension's background.
 *
 * It injects the panel into the tab the shopper is looking at, using
 * activeTab, which Chrome grants for that one tab at the moment of the click
 * and takes back afterwards. That is why the extension asks for no host
 * permissions: there is no list of sites it can read, only the tab you just
 * asked it about.
 */
chrome.action.onClicked.addListener((tab) => {
  if (!tab.id) return;
  void chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ['dist/content.js'],
  });
});
