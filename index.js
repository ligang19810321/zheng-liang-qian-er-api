const { startServer } = require("./src/server");

startServer().catch((error) => {
  console.error("Application bootstrap failed:", error.message);
  process.exit(1);
});
