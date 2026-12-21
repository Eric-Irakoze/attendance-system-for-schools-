const assert = require("node:assert/strict");
const { MAX_ADMIN_COUNT, canCreateAdmin } = require("../adminLimit");

assert.equal(MAX_ADMIN_COUNT, 2);
assert.equal(canCreateAdmin(1), true);
assert.equal(canCreateAdmin(2), false);
assert.equal(canCreateAdmin(0), true);

console.log("admin-limit checks passed");
