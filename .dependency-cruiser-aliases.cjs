"use strict";
const path = require("node:path");

// Read by dependency-cruiser (see .dependency-cruiser.cjs) so that "@/..." imports in apps/web resolve.
// Without it those imports are not followed and no web boundary rule can fire.
module.exports = {
  resolve: { alias: { "@": path.resolve(__dirname, "apps/web/src") } },
};
