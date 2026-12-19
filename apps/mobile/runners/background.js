// Background Runner entry. The runner is a separate JavaScript context with
// no access to the web view, the encrypted vault database or the Keychain /
// Keystore. It therefore records only the operating-system wake time used by
// S14 measurement; real watch checks run as catch-up when the app is active.
addEventListener('lifeosBackgroundTick', (resolve, reject) => {
  try {
    CapacitorKV.set('lifeos.background.lastTick', new Date().toISOString());
    resolve();
  } catch (error) {
    reject(error);
  }
});
