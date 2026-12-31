// A window with WebKit's own web extension runtime (WKWebExtension; private and incomplete before macOS 15.4),
// driven by check.mjs: one JSON command per line on stdin, one JSON answer per line on stdout. It is not Safari.
#import <WebKit/WebKit.h>
#import <objc/runtime.h>

// The classes are not in the headers of the macOS 14 SDK, so they are declared here and found by name.
@protocol Runtime
- (id)initWithResourceBaseURL:(NSURL *)url error:(NSError **)error;
- (id)initForExtension:(id)extension;
- (id)initWithConfiguration:(id)configuration;
- (NSArray *)errors;
- (NSSet *)requestedPermissions;
- (void)setPermissionStatus:(NSInteger)status forPermission:(NSString *)permission;
- (BOOL)loadExtensionContext:(id)context error:(NSError **)error;
- (void)setDelegate:(id)delegate;
- (void)didOpenWindow:(id)window;
- (void)didFocusWindow:(id)window;
- (void)didOpenTab:(id)tab;
- (void)didActivateTab:(id)tab previousActiveTab:(id)previous;
- (void)performActionForTab:(id)tab;
- (id)actionForTab:(id)tab;
- (WKWebView *)_backgroundWebView;
- (void)_setResourceLoadDelegate:(id)delegate;
- (void)_evaluateJavaScriptWithoutUserGesture:(NSString *)code completionHandler:(void (^)(id, NSError *))done;
- (NSString *)badgeText;
- (NSString *)label;
- (id)nonPersistentConfiguration;
- (void)setWebExtensionController:(id)controller;
- (void)_setWebExtensionController:(id)controller;
@end

static Class find(NSString *name) { return NSClassFromString(name) ?: NSClassFromString([@"_" stringByAppendingString:name]); }
static void answer(NSDictionary *value) {
    NSData *line = [NSJSONSerialization dataWithJSONObject:value options:0 error:nil];
    printf("%.*s\n", (int)line.length, (const char *)line.bytes);
    fflush(stdout);
}

// WebKit writes to this pasteboard, never to the user's clipboard.
static NSPasteboard *pasteboard;
static NSPasteboard *(*originalNamed)(id, SEL, NSString *);
static NSPasteboard *named(id self, SEL command, NSString *name) {
    return [name isEqualToString:NSPasteboardNameGeneral] ? pasteboard : originalNamed(self, command, name);
}
static NSPasteboard *general(id self, SEL command) { return pasteboard; }

@interface Tab : NSObject
@property WKWebView *webView;
@end
@interface Driver : NSObject <WKNavigationDelegate, WKDownloadDelegate>
@property NSWindow *window;
@property Tab *tab;
@property NSMutableArray<Tab *> *tabs;
@property id<Runtime> controller, context;
@property NSString *folder;
@property NSMutableArray *prompts, *requests, *downloads; // each only grows
@property NSMapTable *destinations;
@end
static Driver *driver;

@implementation Tab
- (WKWebView *)webViewForWebExtensionContext:(id)context { return self.webView; }
- (WKWebView *)mainWebViewForWebExtensionContext:(id)context { return self.webView; }
- (NSArray *)webViewsForWebExtensionContext:(id)context { return @[self.webView]; }
- (id)windowForWebExtensionContext:(id)context { return driver; }
- (NSURL *)urlForWebExtensionContext:(id)context { return self.webView.URL; }
- (BOOL)isSelectedForWebExtensionContext:(id)context { return self == driver.tab; }
@end

@implementation Driver
// The one window of the browser, and the delegate of the extension controller.
- (NSArray *)tabsForWebExtensionContext:(id)context { return self.tabs; }
- (id)activeTabForWebExtensionContext:(id)context { return self.tab; }
- (NSArray *)webExtensionController:(id)controller openWindowsForExtensionContext:(id)context { return @[self]; }
- (id)webExtensionController:(id)controller focusedWindowForExtensionContext:(id)context { return self; }
- (void)webExtensionController:(id)controller promptForPermissionToAccessURLs:(NSSet *)urls inTab:(id)tab forExtensionContext:(id)context completionHandler:(void (^)(NSSet *, NSDate *))done {
    [self.prompts addObject:@"site access"];
    done(NSSet.set, nil);
}

- (void)webView:(WKWebView *)view decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))decide {
    decide(action.shouldPerformDownload ? WKNavigationActionPolicyDownload : WKNavigationActionPolicyAllow);
}
- (void)webView:(WKWebView *)view navigationAction:(WKNavigationAction *)action didBecomeDownload:(WKDownload *)download { download.delegate = self; }
- (void)download:(WKDownload *)download decideDestinationUsingResponse:(NSURLResponse *)response suggestedFilename:(NSString *)name completionHandler:(void (^)(NSURL *))done {
    // Its own folder: two downloads of one day have the same name.
    NSString *folder = [self.folder stringByAppendingPathComponent:NSUUID.UUID.UUIDString];
    [NSFileManager.defaultManager createDirectoryAtPath:folder withIntermediateDirectories:YES attributes:nil error:nil];
    [self.destinations setObject:[folder stringByAppendingPathComponent:name] forKey:download];
    done([NSURL fileURLWithPath:[self.destinations objectForKey:download]]);
}
- (void)downloadDidFinish:(WKDownload *)download { [self.downloads addObject:@{@"path": [self.destinations objectForKey:download]}]; }
- (void)download:(WKDownload *)download didFailWithError:(NSError *)error resumeData:(NSData *)data { [self.downloads addObject:@{@"error": error.description}]; }

// Every request of the tabs and of the background page, to any host, also one that fails.
- (void)webView:(WKWebView *)view resourceLoad:(id)load didSendRequest:(NSURLRequest *)request { [self.requests addObject:request.URL.absoluteString]; }

- (void)start:(NSString *)extensionFolder {
    NSError *error;
    id<Runtime> extension;
    if ([find(@"WKWebExtension") instancesRespondToSelector:@selector(initWithResourceBaseURL:error:)]) {
        extension = [(id<Runtime>)[find(@"WKWebExtension") alloc] initWithResourceBaseURL:[NSURL fileURLWithPath:extensionFolder isDirectory:YES] error:&error];
    }
    self.context = [(id<Runtime>)[find(@"WKWebExtensionContext") alloc] initForExtension:extension];
    // What Safari does when the user turns the extension on. Access to sites is not part of it.
    for (NSString *permission in extension.requestedPermissions) [self.context setPermissionStatus:3 forPermission:permission];
    id configuration = [(id)find(@"WKWebExtensionControllerConfiguration") nonPersistentConfiguration];
    self.controller = [(id<Runtime>)[find(@"WKWebExtensionController") alloc] initWithConfiguration:configuration];
    [self.controller setDelegate:self];
    BOOL loaded = [self.controller loadExtensionContext:self.context error:&error];
    if (loaded) { [self.controller didOpenWindow:self]; [self.controller didFocusWindow:self]; }
    NSMutableArray *errors = [NSMutableArray array];
    for (NSError *each in extension.errors) [errors addObject:each.localizedDescription];
    if (error) [errors addObject:error.localizedDescription];
    answer(@{@"loaded": @(loaded), @"errors": errors, @"permissions": [extension.requestedPermissions.allObjects sortedArrayUsingSelector:@selector(compare:)] ?: @[],
        @"webkit": [NSBundle bundleForClass:WKWebView.class].infoDictionary[@"CFBundleVersion"] ?: @""});
}

- (void)open:(NSString *)url {
    WKWebViewConfiguration *configuration = [WKWebViewConfiguration new];
    // One storage for every tab of this run, nothing on disk.
    configuration.websiteDataStore = self.tab ? self.tab.webView.configuration.websiteDataStore : WKWebsiteDataStore.nonPersistentDataStore;
    if ([configuration respondsToSelector:@selector(setWebExtensionController:)]) [(id<Runtime>)configuration setWebExtensionController:self.controller];
    else [(id<Runtime>)configuration _setWebExtensionController:self.controller];
    Tab *previous = self.tab;
    self.tab = [Tab new];
    self.tab.webView = [[WKWebView alloc] initWithFrame:NSMakeRect(0, 0, 1280, 800) configuration:configuration];
    self.tab.webView.navigationDelegate = self;
    [self.tabs addObject:self.tab];
    self.window.contentView = self.tab.webView;
    [self.controller didOpenTab:self.tab];
    [self.controller didActivateTab:self.tab previousActiveTab:previous];
    [self.tab.webView loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:url]]];
    answer(@{});
}

- (void)run:(NSDictionary *)command {
    NSString *name = command[@"do"], *value = command[@"value"];
    if ([name isEqualToString:@"start"]) [self start:value];
    else if ([name isEqualToString:@"open"]) [self open:value];
    else if ([name isEqualToString:@"press"]) { [self.context performActionForTab:self.tab]; answer(@{}); }
    else if ([name isEqualToString:@"button"]) {
        id<Runtime> action = [self.context actionForTab:self.tab];
        answer(@{@"badge": action.badgeText ?: @"", @"label": action.label ?: @"", @"prompts": self.prompts});
    } else if ([name isEqualToString:@"pasteboard"]) answer(@{@"text": [pasteboard stringForType:NSPasteboardTypeString] ?: @""});
    else if ([name isEqualToString:@"download"]) answer(@{@"finished": self.downloads});
    else if ([name isEqualToString:@"requests"]) answer(@{@"urls": self.requests});
    else if ([name isEqualToString:@"picture"]) {
        [self.tab.webView takeSnapshotWithConfiguration:nil completionHandler:^(NSImage *image, NSError *error) {
            NSBitmapImageRep *bitmap = [NSBitmapImageRep imageRepWithData:image.TIFFRepresentation];
            answer(@{@"written": @([[bitmap representationUsingType:NSBitmapImageFileTypeJPEG properties:@{NSImageCompressionFactor: @0.9}] writeToFile:value atomically:YES])});
        }];
    } else if ([name isEqualToString:@"eval"]) {
        void (^done)(id, NSError *) = ^(id result, NSError *error) { answer(@{@"value": result ?: NSNull.null, @"error": error.description ?: @""}); };
        // evaluateJavaScript counts as a click of the user.
        if ([command[@"as"] isEqualToString:@"no gesture"]) [(id<Runtime>)self.tab.webView _evaluateJavaScriptWithoutUserGesture:value completionHandler:done];
        else {
            WKWebView *view = [command[@"as"] isEqualToString:@"background"] ? [self.context _backgroundWebView] : self.tab.webView;
            if (view) [view evaluateJavaScript:value completionHandler:done];
            else answer(@{@"error": @"no background page"});
        }
    }
}
@end

// Every web view reports its requests from the start, also the background page, which WebKit itself makes.
static WKWebView *(*originalInit)(id, SEL, CGRect, WKWebViewConfiguration *);
static WKWebView *observed(id self, SEL command, CGRect frame, WKWebViewConfiguration *configuration) {
    WKWebView *view = originalInit(self, command, frame, configuration);
    [(id<Runtime>)view _setResourceLoadDelegate:driver];
    return view;
}

int main(int argc, char **argv) {
    @autoreleasepool {
        pasteboard = [NSPasteboard pasteboardWithUniqueName];
        originalNamed = (void *)method_setImplementation(class_getClassMethod(NSPasteboard.class, @selector(pasteboardWithName:)), (IMP)named);
        method_setImplementation(class_getClassMethod(NSPasteboard.class, @selector(generalPasteboard)), (IMP)general);
        originalInit = (void *)method_setImplementation(class_getInstanceMethod(WKWebView.class, @selector(initWithFrame:configuration:)), (IMP)observed);
        NSApplication *app = NSApplication.sharedApplication;
        app.activationPolicy = NSApplicationActivationPolicyAccessory; // no Dock icon, and it does not take the focus
        for (NSString *prefix in @[@"", @"_"]) {
            Protocol *tab = NSProtocolFromString([prefix stringByAppendingString:@"WKWebExtensionTab"]);
            Protocol *window = NSProtocolFromString([prefix stringByAppendingString:@"WKWebExtensionWindow"]);
            if (tab) class_addProtocol(Tab.class, tab);
            if (window) class_addProtocol(Driver.class, window);
        }
        driver = [Driver new];
        driver.folder = @(argv[1]);
        driver.tabs = [NSMutableArray array];
        driver.prompts = [NSMutableArray array];
        driver.requests = [NSMutableArray array];
        driver.downloads = [NSMutableArray array];
        driver.destinations = [NSMapTable strongToStrongObjectsMapTable];
        driver.window = [[NSWindow alloc] initWithContentRect:NSMakeRect(-4000, -4000, 1280, 800) styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
        [driver.window orderBack:nil];
        dispatch_async(dispatch_get_global_queue(0, 0), ^{
            char *line = NULL; size_t size = 0; ssize_t length;
            while ((length = getline(&line, &size, stdin)) > 0) {
                NSDictionary *command = [NSJSONSerialization JSONObjectWithData:[NSData dataWithBytes:line length:length] options:0 error:nil];
                dispatch_async(dispatch_get_main_queue(), ^{ [driver run:command]; });
            }
            dispatch_async(dispatch_get_main_queue(), ^{ [pasteboard releaseGlobally]; exit(0); });
        });
        [app run];
    }
}
