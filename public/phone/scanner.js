// Camera QR scanner helper (Phase 3). Uses html5-qrcode from CDN.
const QRScan = {
  _scanner: null,
  async start(elementId, onText, onError) {
    if (!window.Html5Qrcode) throw new Error("QR scanner library not loaded.");
    this.stop();
    const scanner = new Html5Qrcode(elementId);
    this._scanner = scanner;
    await scanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 220, height: 220 } },
      (text) => { onText && onText(text); },
      () => { /* ignore scan misses */ }
    );
    return scanner;
  },
  async stop() {
    if (this._scanner) {
      try { await this._scanner.stop(); } catch (e) {}
      try { this._scanner.clear(); } catch (e) {}
      this._scanner = null;
    }
  }
};
