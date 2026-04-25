import { defineManifest } from "@crxjs/vite-plugin";

export default defineManifest({
  manifest_version: 3,
  name: "Deadline.",
  version: "0.3.0",
  description: "An ambient focus layer for Chrome that keeps your deadline visible and your distractions honest.",
  permissions: ["tabs", "storage", "notifications", "idle", "alarms", "scripting", "activeTab"],
  optional_permissions: ["bookmarks"],
  host_permissions: ["<all_urls>"],
  background: {
    service_worker: "src/background/main.ts",
    type: "module"
  },
  action: {
    default_title: "Deadline.",
    default_popup: "src/popup/index.html",
    default_icon: {
      "16": "icons/icon-16.png",
      "32": "icons/icon-32.png",
      "48": "icons/icon-48.png",
      "128": "icons/icon-128.png"
    }
  },
  options_page: "src/dashboard/index.html",
  icons: {
    "16": "icons/icon-16.png",
    "32": "icons/icon-32.png",
    "48": "icons/icon-48.png",
    "128": "icons/icon-128.png"
  },
  commands: {
    _execute_action: {
      suggested_key: {
        default: "Alt+Shift+F"
      }
    },
    toggle_widget: {
      suggested_key: {
        default: "Alt+Shift+W"
      },
      description: "Toggle floating Deadline timer"
    }
  },
  web_accessible_resources: [
    {
      resources: ["src/popup/index.html", "assets/*", "icons/*"],
      matches: ["<all_urls>"]
    }
  ],
  content_scripts: [
    {
      matches: ["<all_urls>"],
      js: ["src/content/main.ts"],
      run_at: "document_idle"
    }
  ]
});
