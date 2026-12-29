// Large text analysis runs off the UI thread. Return only report metadata.
"use strict";
const ENGINE = "/review-engine.js?v=cd01d4e2";
const policy = self.trustedTypes?.createPolicy("verify", {
  createScriptURL(address) {
    if (address !== ENGINE) throw new TypeError("Refused " + address);
    return address;
  },
});
importScripts(policy ? policy.createScriptURL(ENGINE) : ENGINE);
self.onmessage = ({ data }) => {
  self.postMessage(VerifyEngine.readText(data.bytes, data.isJson, undefined, data.legacy));
};
