#import <WebKit/WebKit.h>
#include <fcntl.h>
#include <sys/stat.h>
#include <unistd.h>

static void finish(id<WKURLSchemeTask> task, NSInteger status) {
    [task didReceiveResponse:[[NSHTTPURLResponse alloc] initWithURL:task.request.URL
        statusCode:status HTTPVersion:@"HTTP/1.1" headerFields:@{@"Cache-Control": @"no-store"}]];
    [task didFinish];
}

#if SHTUK_THIN
// A user-owned Runner config supplies the loopback port and a private capability.
static BOOL modelsDestination(NSString **base, NSString **key) {
    NSDictionary *env = NSProcessInfo.processInfo.environment;
    NSString *path = env[@"SHTUK_RUNNER_CONFIG"];
    if (!path.length) {
        NSString *state = env[@"SHTUK_HOME"];
        path = state.length ? [state stringByAppendingPathComponent:@"runner/config.json"] : [NSHomeDirectory()
            stringByAppendingPathComponent:@".shtukbase/desktop-runner/config.json"];
    }
    int fd = open(path.fileSystemRepresentation, O_RDONLY | O_NOFOLLOW | O_NONBLOCK | O_CLOEXEC);
    if (fd < 0) return NO;
    struct stat st;
    BOOL valid = fstat(fd, &st) == 0 && S_ISREG(st.st_mode) && st.st_uid == getuid() &&
        !(st.st_mode & 077) && st.st_size > 0 && st.st_size <= 128 * 1024;
    NSFileHandle *file = [[NSFileHandle alloc] initWithFileDescriptor:fd closeOnDealloc:YES];
    NSData *data = valid ? [file readDataUpToLength:(NSUInteger)st.st_size error:nil] : nil;
    [file closeFile];
    id config = data ? [NSJSONSerialization JSONObjectWithData:data options:0 error:nil] : nil;
    if (![config isKindOfClass:NSDictionary.class]) return NO;
    id token = config[@"token"], port = config[@"port"] ?: @47381;
    if (![token isKindOfClass:NSString.class] || [token length] != 64 ||
        [token rangeOfCharacterFromSet:[[NSCharacterSet characterSetWithCharactersInString:@"0123456789abcdef"] invertedSet]].location != NSNotFound ||
        ![port isKindOfClass:NSNumber.class] || [port integerValue] < 1 || [port integerValue] > 65535) return NO;
    *base = [NSString stringWithFormat:@"http://127.0.0.1:%ld/v1", (long)[port integerValue]];
    *key = token;
    return YES;
}
#else
static NSString *envValue(NSString *text, NSString *name) {
    for (NSString *raw in [text componentsSeparatedByCharactersInSet:NSCharacterSet.newlineCharacterSet]) {
        NSString *line = [raw stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet];
        if ([line hasPrefix:@"export "]) line = [line substringFromIndex:7];
        NSRange equals = [line rangeOfString:@"="];
        if (equals.location == NSNotFound || [line hasPrefix:@"#"]) continue;
        NSString *key = [[line substringToIndex:equals.location] stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet];
        if (![key isEqualToString:name]) continue;
        NSString *value = [[line substringFromIndex:equals.location + 1] stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet];
        if (value.length >= 2 && ([value hasPrefix:@"\""] || [value hasPrefix:@"'"]) && [value characterAtIndex:0] == [value characterAtIndex:value.length - 1])
            value = [value substringWithRange:NSMakeRange(1, value.length - 2)];
        return value;
    }
    return nil;
}

static BOOL modelsDestination(NSString **base, NSString **key) {
    NSDictionary *env = NSProcessInfo.processInfo.environment;
    NSString *config = env[@"XDG_CONFIG_HOME"] ?: [NSHomeDirectory() stringByAppendingPathComponent:@".config"];
    NSString *path = env[@"SHTUK_ENV_FILE"] ?: [config stringByAppendingPathComponent:@"shtukbase/.env"];
    NSString *values = [NSString stringWithContentsOfFile:path encoding:NSUTF8StringEncoding error:nil];
    NSString *gateway = env[@"SHTUK_LLM_GATEWAY_URL"] ?: envValue(values, @"SHTUK_LLM_GATEWAY_URL");
    NSString *keyName = gateway.length ? @"SHTUK_LLM_GATEWAY_KEY" : @"SHTUK_LLM_API_KEY";
    *key = env[keyName] ?: envValue(values, keyName);
    *base = gateway.length ? gateway : @"https://api.commandcode.ai/provider/v1";
    while ([*base hasSuffix:@"/"]) *base = [*base substringToIndex:[*base length] - 1];
    NSURLComponents *url = [NSURLComponents componentsWithString:*base];
    BOOL location = [url.scheme isEqualToString:@"https"] || ([url.scheme isEqualToString:@"http"] &&
        ![*key length] && [@[@"127.0.0.1", @"localhost"] containsObject:url.host ?: @""]);
    return (gateway.length || [*key length]) && location && url.host.length && !url.user && !url.password &&
        !url.query && !url.fragment
        && (![*key length] || [*key rangeOfCharacterFromSet:NSCharacterSet.controlCharacterSet].location == NSNotFound);
}
#endif

@interface LLMRelay : NSObject<NSURLSessionDataDelegate>
@property(nonatomic, strong) id<WKURLSchemeTask> task;
@property(nonatomic, strong) NSURLSession *session;
@property(nonatomic, strong) NSURLSessionDataTask *upstream;
@property(nonatomic) BOOL stopped;
@end
static NSMutableArray<LLMRelay *> *relays;

@implementation LLMRelay
- (void)URLSession:(NSURLSession *)session dataTask:(NSURLSessionDataTask *)dataTask
    didReceiveResponse:(NSURLResponse *)response completionHandler:(void (^)(NSURLSessionResponseDisposition))done {
    if (!self.stopped) {
        NSHTTPURLResponse *http = (NSHTTPURLResponse *)response;
        NSString *type = [http valueForHTTPHeaderField:@"Content-Type"] ?: @"application/json";
        [self.task didReceiveResponse:[[NSHTTPURLResponse alloc] initWithURL:self.task.request.URL statusCode:http.statusCode
            HTTPVersion:@"HTTP/1.1" headerFields:@{@"Content-Type": type, @"Cache-Control": @"no-store"}]];
    }
    done(NSURLSessionResponseAllow);
}
- (void)URLSession:(NSURLSession *)session dataTask:(NSURLSessionDataTask *)dataTask didReceiveData:(NSData *)data {
    if (!self.stopped) [self.task didReceiveData:data];
}
- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task
    willPerformHTTPRedirection:(NSHTTPURLResponse *)response newRequest:(NSURLRequest *)request
    completionHandler:(void (^)(NSURLRequest *))complete {
    complete(nil);
}
- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task didCompleteWithError:(NSError *)error {
    if (!self.stopped) error ? [self.task didFailWithError:error] : [self.task didFinish];
    self.stopped = YES;
    [relays removeObject:self];
    [self.session finishTasksAndInvalidate];
    self.session = nil;
    self.upstream = nil;
}
@end

void models_start(id<WKURLSchemeTask> task, NSString *path) {
    NSString *verb = [path isEqualToString:@"/llm/v1/models"] ? @"GET" : @"POST";
    if (![task.request.HTTPMethod isEqualToString:verb]) {
        finish(task, 405);
        return;
    }
    NSString *base, *key;
    BOOL available = modelsDestination(&base, &key);
    NSArray *allowed = @[@"/llm/v1/models", @"/llm/v1/chat/completions"];
    if (![allowed containsObject:path]) { finish(task, 404); return; }
    if (!available) { finish(task, 503); return; }
    NSURL *url = [NSURL URLWithString:[base stringByAppendingString:[path substringFromIndex:7]]];
    if (!url) { finish(task, 503); return; }
    NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:url];
    request.HTTPMethod = task.request.HTTPMethod ?: @"GET";
    request.timeoutInterval = 600;
    if (key.length) [request setValue:[@"Bearer " stringByAppendingString:key] forHTTPHeaderField:@"Authorization"];
    [request setValue:@"application/json" forHTTPHeaderField:@"Content-Type"];
    NSData *body = task.request.HTTPBody;
    if (!body && task.request.HTTPBodyStream) {
        NSInputStream *stream = task.request.HTTPBodyStream;
        NSMutableData *buffer = [NSMutableData data];
        uint8_t chunk[16384];
        [stream open];
        NSInteger n;
        while ((n = [stream read:chunk maxLength:sizeof chunk]) > 0) {
            if (buffer.length + n > (16u << 20)) { [stream close]; finish(task, 413); return; }
            [buffer appendBytes:chunk length:n];
        }
        [stream close];
        if (n < 0) { finish(task, 400); return; }
        body = buffer;
    }
    if ([request.HTTPMethod isEqualToString:@"POST"]) {
        if (body.length > (16u << 20)) { finish(task, 413); return; }
        request.HTTPBody = body;
    }
    if (!relays) relays = [NSMutableArray new];
    LLMRelay *relay = [LLMRelay new];
    relay.task = task;
    [relays addObject:relay];
    relay.session = [NSURLSession sessionWithConfiguration:NSURLSessionConfiguration.ephemeralSessionConfiguration
        delegate:relay delegateQueue:NSOperationQueue.mainQueue];
    relay.upstream = [relay.session dataTaskWithRequest:request];
    [relay.upstream resume];
}

void models_stop(id<WKURLSchemeTask> task) {
    for (LLMRelay *relay in [relays copy]) {
        if (relay.task != task) continue;
        relay.stopped = YES;
        [relay.upstream cancel];
        [relays removeObject:relay];
    }
}
