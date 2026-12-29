// Ponte verso WebKit, il motore di Safari: apre una pagina in una finestra fuori dallo schermo ed esegue il codice che arriva da Node.
// Una riga JSON per richiesta su stdin, una per risposta su stdout. Lo compila e lo avvia prova-safari.mjs.
import Cocoa
import WebKit

func scrivi(_ o: [String: Any]) {
    guard let d = try? JSONSerialization.data(withJSONObject: o) else { return }
    FileHandle.standardOutput.write(d); FileHandle.standardOutput.write("\n".data(using: .utf8)!)
}

final class Ponte: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    let vista: WKWebView, finestra: NSWindow
    init(largo: Int, alto: Int) {
        let c = WKWebViewConfiguration(), r = NSRect(x: 0, y: 0, width: largo, height: alto)
        c.websiteDataStore = .nonPersistent(); c.mediaTypesRequiringUserActionForPlayback = []
        // errori e avvisi della pagina tornano a Node
        let diario = """
        (() => { const m = (t, a) => window.webkit.messageHandlers.diario.postMessage({ tipo: t, testo: a.map((x) => (x && x.stack ? x.message + ' ' + x.stack : typeof x === 'object' ? JSON.stringify(x) : String(x))).join(' ').slice(0, 1800) });
        for (const t of ['error', 'warn', 'log']) { const v = console[t]; console[t] = (...a) => { m(t, a); v.apply(console, a); }; }
        addEventListener('error', (e) => m('error', [e.message || 'errore di caricamento', e.filename || e.target?.src || '', e.lineno || 0])); addEventListener('unhandledrejection', (e) => m('error', ['promessa rifiutata', e.reason])); })();
        """
        c.userContentController.addUserScript(WKUserScript(source: diario, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        vista = WKWebView(frame: r, configuration: c)
        finestra = NSWindow(contentRect: r, styleMask: [.borderless], backing: .buffered, defer: false)
        super.init()
        c.userContentController.add(self, name: "diario"); vista.navigationDelegate = self
        // la pagina resta attiva anche se la finestra è fuori dallo schermo
        if vista.responds(to: NSSelectorFromString("_setWindowOcclusionDetectionEnabled:")) { vista.setValue(false, forKey: "windowOcclusionDetectionEnabled") }
        finestra.contentView = vista; finestra.setFrameOrigin(NSPoint(x: -20000, y: 200)); finestra.orderBack(nil)
    }
    func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage) { if let b = m.body as? [String: Any] { scrivi(["diario": b]) } }
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) { scrivi(["pagina": w.url?.absoluteString ?? ""]) }
    func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { scrivi(["diario": ["tipo": "error", "testo": "pagina: \(e.localizedDescription)"]]) }
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { scrivi(["diario": ["tipo": "error", "testo": "pagina: \(e.localizedDescription)"]]) }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { scrivi(["diario": ["tipo": "error", "testo": "il processo della pagina si è chiuso"]]) }
    func esegui(_ q: [String: Any]) {
        let n = q["n"] as? Int ?? 0
        if let u = q["apri"] as? String, let url = URL(string: u) { vista.load(URLRequest(url: url)); scrivi(["n": n]); return }
        if let l = q["largo"] as? Int, let a = q["alto"] as? Int { finestra.setContentSize(NSSize(width: l, height: a)); scrivi(["n": n]); return }
        if let f = q["foto"] as? String {
            vista.takeSnapshot(with: nil) { im, e in
                if let t = im?.tiffRepresentation, let b = NSBitmapImageRep(data: t), let d = b.representation(using: .jpeg, properties: [.compressionFactor: 0.88]) { try? d.write(to: URL(fileURLWithPath: f)); scrivi(["n": n]) } else { scrivi(["n": n, "errore": e?.localizedDescription ?? "foto non riuscita"]) }
            }
            return
        }
        vista.callAsyncJavaScript(q["js"] as? String ?? "", arguments: ["a": q["a"] as? String ?? "[]"], in: nil, in: .page) { r in
            switch r {
            case .success(let v): scrivi(["n": n, "v": v as? String ?? "null"])
            case .failure(let e): scrivi(["n": n, "errore": ((e as NSError).userInfo["WKJavaScriptExceptionMessage"] as? String) ?? e.localizedDescription])
            }
        }
    }
}

let arg = CommandLine.arguments, app = NSApplication.shared
app.setActivationPolicy(.accessory)
let ponte = Ponte(largo: Int(arg.count > 1 ? arg[1] : "") ?? 1440, alto: Int(arg.count > 2 ? arg[2] : "") ?? 900)
Thread.detachNewThread {
    while let r = readLine() { if let d = r.data(using: .utf8), let q = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] { DispatchQueue.main.async { ponte.esegui(q) } } }
    DispatchQueue.main.async { app.terminate(nil) } // Node ha chiuso: si chiude anche la finestra
}
app.run()
