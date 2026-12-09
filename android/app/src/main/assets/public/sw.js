/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "75f6a7772329e927c207fedbabf8fbf5"
  }, {
    "url": "pwa-512x512.png",
    "revision": "1fbb65359c02ebe14785e29013f8e622"
  }, {
    "url": "pwa-192x192.png",
    "revision": "78fcc7c74f45ee2222603ca634dc5dc6"
  }, {
    "url": "index.html",
    "revision": "32726585deb053e3bd4e9611a7508c8a"
  }, {
    "url": "icon.svg",
    "revision": "11642e8e2640eac7f3be9244f3a5a64b"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "d369a939c15cc241c590477c28917674"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/web-DZB3kdLB.js",
    "revision": null
  }, {
    "url": "assets/web-D1CUb_1B.js",
    "revision": null
  }, {
    "url": "assets/web-D-hrSH85.js",
    "revision": null
  }, {
    "url": "assets/index-L37i4XSt.css",
    "revision": null
  }, {
    "url": "assets/index-CQgl5N2Y.js",
    "revision": null
  }, {
    "url": "assets/aistudio/file_0000000051d482118685804195454cb1_a2df186f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/file_00000000067c821187e2e263ee70cb7f_bc476e43.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "d369a939c15cc241c590477c28917674"
  }, {
    "url": "icon.svg",
    "revision": "11642e8e2640eac7f3be9244f3a5a64b"
  }, {
    "url": "pwa-192x192.png",
    "revision": "78fcc7c74f45ee2222603ca634dc5dc6"
  }, {
    "url": "pwa-512x512.png",
    "revision": "1fbb65359c02ebe14785e29013f8e622"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "75f6a7772329e927c207fedbabf8fbf5"
  }, {
    "url": "manifest.webmanifest",
    "revision": "b4ffb7847c06546752ed6c7a848fe27f"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
