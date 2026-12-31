import SafariServices

// Safari needs a principal class. The extension sends no native messages, so there is nothing to answer.
class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {
    func beginRequest(with context: NSExtensionContext) {
        context.completeRequest(returningItems: nil)
    }
}
