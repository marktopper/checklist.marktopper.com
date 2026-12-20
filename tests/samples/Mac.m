#import <Cocoa/Cocoa.h>
#import <mach-o/utils.h>
#import <mach-o/dyld.h>

int main(int argc, char **argv) {
    @autoreleasepool {
        if (argc != 2) return 2;
        NSApplication *app = NSApplication.sharedApplication;
        [app setActivationPolicy:NSApplicationActivationPolicyProhibited];
        NSScreen *screen = NSScreen.mainScreen;
        if (!screen) return 3;
        NSRect bounds = screen.visibleFrame;
        NSWindow *window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0,0,320,160)
            styleMask:NSWindowStyleMaskTitled | NSWindowStyleMaskResizable
            backing:NSBackingStoreBuffered defer:NO];
        window.title = @"Pocket notes";
        NSTextField *draft = [[NSTextField alloc] initWithFrame:NSMakeRect(24,62,272,32)];
        draft.placeholderString = @"Write a note";
        [window.contentView addSubview:draft];
        NSString *file = @"PrivateDraft.plist";
        BOOL saving = strcmp(argv[1],"save")==0;
        NSDictionary *previous = [NSDictionary dictionaryWithContentsOfFile:file];
        if (saving) {
            draft.stringValue = @"Draft";
            // Simulate an old position on a display that is no longer available.
            [window setFrameOrigin:NSMakePoint(NSMaxX(bounds)+100,NSMaxY(bounds)+100)];
            NSDictionary *record = @{@"frame":NSStringFromRect(window.frame),@"draft":draft.stringValue};
            if (![record writeToFile:file atomically:YES]) return 4;
        } else {
            if (!previous) return 5;
            NSRect frame = NSRectFromString(previous[@"frame"]);
            frame.origin.x = MAX(NSMinX(bounds),MIN(NSMaxX(bounds)-frame.size.width,frame.origin.x));
            frame.origin.y = MAX(NSMinY(bounds),MIN(NSMaxY(bounds)-frame.size.height,frame.origin.y));
            [window setFrame:frame display:NO];
            draft.stringValue = previous[@"draft"];
        }
        const char *arch = macho_arch_name_for_mach_header(_dyld_get_image_header(0));
        if (!arch) return 6;
        NSDictionary *observation = @{@"arch":[NSString stringWithUTF8String:arch],
            @"restored":@(previous != nil),@"visible":@(NSContainsRect(bounds,window.frame)),
            @"notes":draft.stringValue};
        NSData *data = [NSJSONSerialization dataWithJSONObject:observation options:0 error:nil];
        [NSFileHandle.fileHandleWithStandardOutput writeData:data];
    }
    return 0;
}
