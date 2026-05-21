#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(TwinUpload, NSObject)

RCT_EXTERN_METHOD(startUpload:(NSString *)fileUri uploadUrl:(NSString *)uploadUrl metadata:(NSDictionary *)metadata resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(finalizeActivity:(NSString *)status)

@end
