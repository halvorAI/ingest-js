# Offline quickstart

Signs one agent payment event on your machine and prints the envelope. No network, account or API key.

From the repository root:

```bash
npm ci
npm run build
npm install --prefix examples/offline-quickstart
npm start --prefix examples/offline-quickstart
```

Only the install steps use the network. The script is the snippet in the main [README](../../README.md#record-events-offline), and CI fails if the two differ or if it stops printing one signed event.
