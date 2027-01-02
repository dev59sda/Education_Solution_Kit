(function () {
  "use strict";


  function request(method, url, body) {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, false);
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.send(body === undefined ? null : JSON.stringify(body));

    if (xhr.status < 200 || xhr.status >= 300) {
      throw new Error("SQLite request failed: " + xhr.status + " " + xhr.responseText);
    }
    return xhr.responseText ? JSON.parse(xhr.responseText) : {};
  }

  function showError(message) {
    let box = document.getElementById("switStorageError");
    if (!box) {
      box = document.createElement("div");
      box.id = "switStorageError";
      box.style.cssText =
        "position:fixed;z-index:999999;top:0;left:0;right:0;" +
        "padding:16px;background:#8b0000;color:white;font:16px sans-serif";
      document.body.appendChild(box);
    }
    box.textContent = "SWIT SQLITE STORAGE ERROR: " + message;
  }

  try {
    // SQLite is the sole persistent source of truth.
    // Never import old browser storage during normal startup.
    const stored = request("GET", "/api/all");

    const cache = Object.assign(Object.create(null), stored);
    let writeQueue = Promise.resolve();
    let lastWriteError = null;

    function enqueue(path, payload) {
      const task = writeQueue.then(async function () {
        const response = await fetch(path, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        if (!response.ok) {
          throw new Error("SQLite write failed: HTTP " + response.status);
        }

        const result = await response.json();
        if (!result.ok) throw new Error(result.error || "SQLite write failed");
        lastWriteError = null;
      });

      writeQueue = task.catch(function (error) {
        lastWriteError = error;
        showError(error.message);
      });

      return task;
    }

    const sqliteStorage = {
      getItem: function (key) {
        key = String(key);
        return Object.prototype.hasOwnProperty.call(cache, key)
          ? cache[key] : null;
      },

      setItem: function (key, value) {
        key = String(key);
        value = String(value);
        cache[key] = value;
        enqueue("/api/kv", { key: key, value: value });
      },

      removeItem: function (key) {
        key = String(key);
        delete cache[key];
        enqueue("/api/remove", { key: key });
      },

      clear: function () {
        Object.keys(cache).forEach(function (key) {
          delete cache[key];
        });
        enqueue("/api/clear", {});
      },

      key: function (index) {
        return Object.keys(cache)[index] ?? null;
      },

      get length() {
        return Object.keys(cache).length;
      }
    };

    Object.defineProperty(window, "localStorage", {
      configurable: true,
      enumerable: true,
      value: sqliteStorage
    });

    window.SWIT_STORAGE = {
      backend: "SQLite",
      ready: true,
      loadedRecordCount: Object.keys(cache).length,
      flush: async function () {
        await writeQueue;
        if (lastWriteError) throw lastWriteError;
        return true;
      }
    };

    console.info(
      "SWIT SQLite storage ready. Loaded SQLite records:",
      Object.keys(cache).length
    );

  } catch (error) {
    window.SWIT_STORAGE = { backend: "unavailable", ready: false };
    showError(error.message);

    // Do not let application modules run against browser storage.
    document.querySelectorAll('script[src^="js/"]').forEach(function (script) {
      script.remove();
    });

    throw error;
  }
})();
