#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(UploadActivityModule, NSObject)

RCT_EXTERN_METHOD(startActivity:(NSString *)uploadId fileName:(NSString *)fileName)
RCT_EXTERN_METHOD(updateActivity:(double)progress status:(NSString *)status)
RCT_EXTERN_METHOD(endActivity:(NSString *)status)
RCT_EXTERN_METHOD(startBackgroundUpload:(NSString *)uploadUrl fileUri:(NSString *)fileUri token:(NSString *)token contentType:(NSString *)contentType resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)

@end
