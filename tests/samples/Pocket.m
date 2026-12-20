// A disposable simulator application. No network, accounts or permissions.
#import <UIKit/UIKit.h>
@interface Pocket : UIViewController
@property(nonatomic,strong) UITextField *draft;
@property(nonatomic,strong) UIButton *save;
@property(nonatomic,strong) UILabel *selection;
@property(nonatomic,strong) UIScrollView *scroll;
@property(nonatomic,strong) NSMutableDictionary *facts;
@end
@implementation Pocket
- (void)viewDidLoad {
    [super viewDidLoad];
    self.view.backgroundColor = UIColor.systemBackgroundColor;
    self.facts = NSMutableDictionary.new;
    self.draft = UITextField.new;
    self.draft.borderStyle = UITextBorderStyleRoundedRect;
    self.draft.placeholder = @"New note";
    self.draft.accessibilityLabel = @"New note";
    self.save = [UIButton buttonWithType:UIButtonTypeSystem];
    [self.save setTitle:@"Save note" forState:UIControlStateNormal];
    [self.save addTarget:self action:@selector(storeNote) forControlEvents:UIControlEventTouchUpInside];
    self.selection = UILabel.new;
    self.selection.text = @"No selection";
    self.scroll = UIScrollView.new;
    self.scroll.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
    for (NSInteger i=1; i<=60; i++) {
        UILabel *row = [[UILabel alloc] initWithFrame:CGRectMake(0,(i-1)*44,180,44)];
        row.text = [NSString stringWithFormat:@"Note %ld",(long)i];
        [self.scroll addSubview:row];
    }
    self.scroll.contentSize = CGSizeMake(180,2640);
    for (UIView *v in @[self.selection,self.draft,self.save,self.scroll]) [self.view addSubview:v];
}
- (void)storeNote {
    self.selection.text = self.draft.text;
    self.draft.text = @"";
}
- (void)viewDidLayoutSubviews {
    [super viewDidLayoutSubviews];
    CGRect safe = CGRectInset(self.view.safeAreaLayoutGuide.layoutFrame,16,12);
    CGFloat x = safe.origin.x, y = safe.origin.y, width = MAX(0,safe.size.width);
    BOOL split = width>=700;
    CGFloat inset = split ? 210 : 0;
    self.selection.frame = CGRectMake(x+inset,y,width-inset,44);
    self.draft.frame = CGRectMake(x+inset,y+50,width-inset,44);
    self.save.frame = CGRectMake(x+inset,y+100,130,44);
    self.scroll.frame = CGRectMake(x,split?y:y+150,split?200:width,MAX(0,safe.size.height-(split?0:150)));
}
- (void)record {
    NSData *encoded = [NSJSONSerialization dataWithJSONObject:self.facts options:0 error:nil];
    NSString *dir = NSSearchPathForDirectoriesInDomains(NSDocumentDirectory,NSUserDomainMask,YES).firstObject;
    [encoded writeToFile:[dir stringByAppendingPathComponent:@"pocket.json"] atomically:YES];
}
- (void)requestRotation {
    UIWindowScene *scene = self.view.window.windowScene;
    BOOL portrait = self.view.bounds.size.width < self.view.bounds.size.height;
    UIInterfaceOrientationMask mask = portrait ? UIInterfaceOrientationMaskLandscapeRight : UIInterfaceOrientationMaskPortrait;
    UIWindowSceneGeometryPreferencesIOS *preference = [[UIWindowSceneGeometryPreferencesIOS alloc] initWithInterfaceOrientations:mask];
    [scene requestGeometryUpdateWithPreferences:preference errorHandler:^(NSError *error) {
        self.facts[@"rotationError"] = @(error.code);
        [self record];
    }];
}
- (void)viewDidAppear:(BOOL)animated {
    [super viewDidAppear:animated];
    if (self.facts.count) return;
    self.draft.text = @"First note";
    [self.save sendActionsForControlEvents:UIControlEventTouchUpInside];
    self.draft.text = @"Draft";
    self.scroll.contentOffset = CGPointMake(0,132);
    self.facts[@"before"] = [self snapshot];
    [self record];
    if (self.traitCollection.userInterfaceIdiom == UIUserInterfaceIdiomPad)
        [self performSelector:@selector(requestRotation) withObject:nil afterDelay:0.6];
}
- (NSDictionary *)snapshot {
    CGRect frame = self.view.safeAreaLayoutGuide.layoutFrame;
    NSUInteger obscured = 0;
    for (UIView *v in @[self.draft,self.save]) {
        CGPoint mid = CGPointMake(CGRectGetMidX(v.frame),CGRectGetMidY(v.frame));
        UIView *hit = [self.view hitTest:mid withEvent:nil];
        if (!CGRectContainsRect(frame,v.frame) || !(hit==v || [hit isDescendantOfView:v])) obscured++;
    }
    return @{@"width":@(self.view.bounds.size.width),@"height":@(self.view.bounds.size.height),
             @"top":@(frame.origin.y),@"bottom":@(self.view.bounds.size.height-CGRectGetMaxY(frame)),
             @"draft":self.draft.text,@"selected":self.selection.text,@"obscured":@(obscured),
             @"scroll":@(self.scroll.contentOffset.y)};
}
- (void)viewWillTransitionToSize:(CGSize)size withTransitionCoordinator:(id<UIViewControllerTransitionCoordinator>)coordinator {
    [super viewWillTransitionToSize:size withTransitionCoordinator:coordinator];
    [coordinator animateAlongsideTransition:nil completion:^(id<UIViewControllerTransitionCoordinatorContext> context) {
        if (self.facts[@"before"]) {
            self.facts[@"after"] = [self snapshot];
            [self record];
        }
    }];
}
@end
@interface PocketScene : UIResponder <UIWindowSceneDelegate>
@property(nonatomic,strong) UIWindow *window;
@end
@implementation PocketScene
- (void)scene:(UIScene *)scene willConnectToSession:(UISceneSession *)session options:(UISceneConnectionOptions *)options {
    self.window = [[UIWindow alloc] initWithWindowScene:(UIWindowScene *)scene];
    self.window.rootViewController = Pocket.new;
    [self.window makeKeyAndVisible];
}
@end
@interface PocketApp : UIResponder <UIApplicationDelegate>
@end
@implementation PocketApp
- (UISceneConfiguration *)application:(UIApplication *)application configurationForConnectingSceneSession:(UISceneSession *)session options:(UISceneConnectionOptions *)options {
    UISceneConfiguration *config = [[UISceneConfiguration alloc] initWithName:@"Pocket" sessionRole:session.role];
    config.delegateClass = PocketScene.class;
    return config;
}
@end
int main(int argc, char **argv) {
    @autoreleasepool { return UIApplicationMain(argc,argv,nil,NSStringFromClass(PocketApp.class)); }
}
