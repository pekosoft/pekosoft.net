const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

const source = fs.readFileSync(path.join(__dirname, "../js/system.js"), "utf8");
function load({ entries = [], userAgent = "Chrome/159.0", blocked = false } = {}) {
  const values = new Map(entries);
  const element = { textContent: "", dataset: {} };
  const storage = {
    get length() { return values.size; },
    key(index) { return [...values.keys()][index] ?? null; },
    getItem(key) { return values.get(key) ?? null; },
    setItem() { throw new Error("Storage measurement must not write"); },
    removeItem() { throw new Error("Storage measurement must not delete"); }
  };
  const window = {
    addEventListener() {},
    get localStorage() {
      if (blocked) throw new Error("SecurityError");
      return storage;
    }
  };
  const context = vm.createContext({
    window,
    navigator: { userAgent },
    document: {
      getElementById(id) { return id === "system-local-storage" ? element : null; },
      querySelectorAll() { return []; }
    }
  });
  vm.runInContext(source, context);
  return element.textContent;
}
test("counts keys and values, including UTF-16 surrogate pairs", () => {
  assert.equal(load({entries: [["a", "123"], ["b", "😀"]]}), "14 bytes (0.000%)");
});
test("shows empty storage and exact quota accounting", () => {
  assert.equal(load(), "0 bytes (0.000%)");
  assert.equal(load({entries:[["x", "x".repeat(5242879)]]}), "10,485,760 bytes (100.000%)");
});
test("avoids assuming a Chromium quota on other browsers", () => {
  assert.equal(load({entries:[["key","value"]], userAgent:"Firefox/165.0"}), "16 bytes");
});
test("unavailable storage does not disrupt System", () => {
  assert.equal(load({blocked:true}), "Unavailable");
});
