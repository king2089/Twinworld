import Foundation
import React
import ActivityKit

@objc(TwinUpload)
class TwinUpload: NSObject, URLSessionDelegate, URLSessionTaskDelegate {

  private var currentActivity: Any? = nil
  private var backgroundSession: URLSession!

  override init() {
    super.init()
    let config = URLSessionConfiguration.background(withIdentifier: "com.twinworld.upload")
    backgroundSession = URLSession(configuration: config, delegate: self, delegateQueue: nil)
  }

  private var activeResolvers: [Int: RCTPromiseResolveBlock] = [:]
  private var activeRejecters: [Int: RCTPromiseRejectBlock] = [:]

  @objc
  func startUpload(_ fileUri: String, uploadUrl: String, metadata: [String: Any], resolver: @escaping RCTPromiseResolveBlock, rejecter: @escaping RCTPromiseRejectBlock) {
    
    // Extract metadata
    let token = metadata["token"] as? String ?? ""
    let contentType = metadata["contentType"] as? String ?? "video/mp4"
    let fileName = metadata["fileName"] as? String ?? "New Vibe"
    let uploadId = metadata["uploadId"] as? String ?? UUID().uuidString

    // 1. Start the Live Activity natively
    if #available(iOS 16.1, *) {
      if ActivityAuthorizationInfo().areActivitiesEnabled {
        let attributes = UploadActivityAttributes(
          uploadId: uploadId,
          fileName: fileName
        )
        do {
          let activity = try Activity<UploadActivityAttributes>.request(
            attributes: attributes,
            content: ActivityContent(
              state: .init(progress: 0.05, status: "Manifesting..."),
              staleDate: nil
            ),
            pushType: nil
          )
          currentActivity = activity
          print("[TwinUpload] Started Live Activity: \(activity.id)")
        } catch {
          print("[TwinUpload] Failed to start Live Activity: \(error.localizedDescription)")
        }
      }
    }

    // 2. Start the URLSession Background Upload
    guard let url = URL(string: uploadUrl), let fileUrl = URL(string: fileUri.replacingOccurrences(of: "file://", with: "")) else {
      print("[TwinUpload] Invalid URL or File URI")
      rejecter("INVALID_URL", "Invalid URL or File URI", nil)
      return
    }

    var request = URLRequest(url: url)
    request.httpMethod = "POST"
    request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    request.setValue(contentType, forHTTPHeaderField: "Content-Type")

    let task = backgroundSession.uploadTask(with: request, fromFile: fileUrl)
    activeResolvers[task.taskIdentifier] = resolver
    activeRejecters[task.taskIdentifier] = rejecter
    task.resume()
  }

  func updateActivity(_ progress: Double, status: String) {
    if #available(iOS 16.1, *) {
      guard let activity = currentActivity as? Activity<UploadActivityAttributes> else { return }
      Task {
        await activity.update(
          ActivityContent(
            state: .init(progress: progress, status: status),
            staleDate: nil
          )
        )
      }
    }
  }

  func endActivity(_ status: String) {
    if #available(iOS 16.1, *) {
      guard let activity = currentActivity as? Activity<UploadActivityAttributes> else { return }
      Task {
        await activity.end(
          ActivityContent(
            state: .init(progress: 1.0, status: status),
            staleDate: nil
          ),
          dismissalPolicy: .after(.now + 4)
        )
        currentActivity = nil
      }
    }
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, didSendBodyData bytesSent: Int64, totalBytesSent: Int64, totalBytesExpectedToSend: Int64) {
    let progress = Double(totalBytesSent) / Double(totalBytesExpectedToSend)
    // Scale progress between 0.15 and 0.85 to match JS logic
    let scaledProgress = 0.15 + (progress * 0.70)
    
    updateActivity(scaledProgress, status: "Uploading...")
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
    if let error = error {
      print("[TwinUpload] Background upload failed: \(error.localizedDescription)")
      endActivity("Upload Failed")
      activeRejecters[task.taskIdentifier]?("UPLOAD_ERROR", error.localizedDescription, error)
    } else {
      print("[TwinUpload] Background upload completed successfully")
      // Update activity, but let JS handle the final 'endActivity' call if we expose it, or we can just end it here.
      // If JS needs to insert into Supabase, JS might want to end it. Let's just update to 95% and let JS finish.
      updateActivity(0.95, status: "Finalizing...")
      
      if let response = task.response as? HTTPURLResponse {
        activeResolvers[task.taskIdentifier]?([ "status": response.statusCode ])
      } else {
        activeResolvers[task.taskIdentifier]?([ "status": 200 ])
      }
    }
    
    activeResolvers.removeValue(forKey: task.taskIdentifier)
    activeRejecters.removeValue(forKey: task.taskIdentifier)
  }

  @objc
  func finalizeActivity(_ status: String) {
      endActivity(status)
  }

  @objc
  static func requiresMainQueueSetup() -> Bool {
    return false
  }
}
