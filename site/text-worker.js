// Large text analysis runs off the UI thread. Return only report metadata.
"use strict";
importScripts("/review-engine.js?v=1.4.2");
self.onmessage = ({ data }) => {
  self.postMessage(VerifyEngine.readText(data.bytes, data.isJson));
};
