import { mountPanel } from './panel.js';

/**
 * Entry point for everything injected into a store page.
 *
 * Nothing here runs until the shopper clicks the toolbar button. The
 * extension asks for no host permissions and registers no content scripts, so
 * on every page they never ask about, it does nothing and sees nothing.
 */
void mountPanel();
