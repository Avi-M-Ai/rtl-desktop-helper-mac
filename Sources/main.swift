import AppKit
import WebKit

// RTL Desktop Helper for macOS — a self-contained native app that opens ChatGPT
// with the Hebrew right-to-left payload injected before any page script runs.
// This is the macOS counterpart to the Windows helper; instead of attaching to
// the official app over a Chromium debug pipe (unavailable on the native macOS
// ChatGPT app), it hosts ChatGPT in its own WKWebView and injects the same payload.

private let chatGPTURL = URL(string: "https://chatgpt.com/")!

// A recent desktop Safari user agent so ChatGPT serves the full web app.
private let desktopUserAgent =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 " +
    "(KHTML, like Gecko) Version/17.4 Safari/605.1.15"

final class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate {
    private var window: NSWindow!
    private var webView: WKWebView!

    func applicationDidFinishLaunching(_ notification: Notification) {
        let configuration = WKWebViewConfiguration()

        // A persistent data store keeps the ChatGPT session across launches,
        // so the user signs in only once.
        configuration.websiteDataStore = .default()

        // Inject the RTL payload at document start, into every frame, so the
        // page comes up right-to-left from the first paint.
        if let payload = loadPayload() {
            let script = WKUserScript(
                source: payload,
                injectionTime: .atDocumentStart,
                forMainFrameOnly: false)
            configuration.userContentController.addUserScript(script)
        }

        webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        webView.customUserAgent = desktopUserAgent

        let contentRect = NSRect(x: 0, y: 0, width: 1200, height: 820)
        window = NSWindow(
            contentRect: contentRect,
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false)
        window.title = "RTL Desktop Helper"
        window.center()
        window.setFrameAutosaveName("RTLHelperMainWindow")
        window.contentView = webView
        window.makeKeyAndOrderFront(nil)

        webView.load(URLRequest(url: chatGPTURL))
        NSApp.activate(ignoringOtherApps: true)
    }

    private func loadPayload() -> String? {
        guard let url = Bundle.main.url(forResource: "payload", withExtension: "js") else {
            return nil
        }
        return try? String(contentsOf: url, encoding: .utf8)
    }

    // Keep popups (for example OAuth sign-in windows) inside the same web view
    // so they share the logged-in session instead of failing to open.
    func webView(
        _ webView: WKWebView,
        createWebViewWith configuration: WKWebViewConfiguration,
        for navigationAction: WKNavigationAction,
        windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
        if let url = navigationAction.request.url {
            webView.load(URLRequest(url: url))
        }
        return nil
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return true
    }
}

let application = NSApplication.shared
let delegate = AppDelegate()
application.delegate = delegate
application.setActivationPolicy(.regular)
application.run()
