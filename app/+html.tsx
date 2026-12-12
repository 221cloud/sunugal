import { ScrollViewStyleReset, useServerDocumentContext } from "expo-router/html";
import type { PropsWithChildren } from "react";

// Web-only root document. Keep the generated Expo head/body nodes for SDK 58.
export default function Root({ children }: PropsWithChildren) {
  const { headNodes, bodyNodes, htmlAttributes, bodyAttributes } = useServerDocumentContext();

  return (
    <html lang="fr" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="theme-color" content="#087B5D" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Sunugal" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="manifest" href="/sunugal/manifest.webmanifest" />
        <link rel="apple-touch-icon" sizes="1024x1024" href="/sunugal/icon.png" />
        <link rel="icon" type="image/png" href="/sunugal/icon.png" />
        <title>Sunugal</title>
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: responsiveBackground }} />
        <script dangerouslySetInnerHTML={{ __html: serviceWorkerRegistration }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

const serviceWorkerRegistration = "if (\"serviceWorker\" in navigator) {\n  window.addEventListener(\"load\", function () {\n    navigator.serviceWorker\n      .register(\"/sunugal/sw.js\", { scope: \"/sunugal/\" })\n      .then(function () { return navigator.serviceWorker.ready; })\n      .then(function (registration) {\n        var worker = registration.active;\n        if (!worker) return;\n        var urls = performance.getEntriesByType(\"resource\").map(function (entry) { return entry.name; });\n        worker.postMessage({ type: \"CACHE_URLS\", urls: urls });\n      })\n      .catch(function (error) { console.error(\"Sunugal offline setup failed:\", error); });\n  });\n}";

const responsiveBackground = `
body { background-color: #F7F3E9; }
`;
