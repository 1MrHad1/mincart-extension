"use strict";(()=>{chrome.action.onClicked.addListener(e=>{e.id&&chrome.scripting.executeScript({target:{tabId:e.id},files:["dist/content.js"]})});})();
