import Foundation
import React
import ActivityKit

@objc(UploadActivityModule)
class UploadActivityModule: NSObject, URLSessionDelegate, URLSessionTaskDelegate {

  private var currentActivity: Any? = nil
  private var backgroundSession: URLSession!

  override init() {
    super.init()
    let config = URLSessionConfiguration.background(withIdentifier: "com.twinworld.upload")
    backgroundSession = URLSession(configuration: config, delegate: self, delegateQueue: nil)
  }

  @objc
  func startActivity(_ uploadId: String, fileName: String) {
    if #available(iOS 16.1, *) {
      guard ActivityAuthorizationInfo().areActivitiesEnabled else {
        print("[UploadActivity] Live Activities are not enabled on this device.")
        return
      }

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
        print("[UploadActivity] Started Live Activity: \(activity.id)")
      } catch {
        print("[UploadActivity] Failed to start Live Activity: \(error.localizedDescription)")
      }
    }
  }

  @objc
  func updateActivity(_ progress: Double, status: String) {
    if #available(iOS 16.1, *) {
      guard let activity = currentActivity as? Activity<UploadActivityAttributes> else {
        print("[UploadActivity] No active Live Activity to update.")
        return
      }

      Task {
        await activity.update(
          ActivityContent(
            state: .init(progress: progress, status: status),
            staleDate: nil
          )
        )
        print("[UploadActivity] Updated progress: \(Int(progress * 100))%")
      }
    }
  }

  @objc
  func endActivity(_ status: String) {
    if #available(iOS 16.1, *) {
      guard let activity = currentActivity as? Activity<UploadActivityAttributes> else {
        print("[UploadActivity] No active Live Activity to end.")
        return
      }

      Task {
        await activity.end(
          ActivityContent(
            state: .init(progress: 1.0, status: status),
            staleDate: nil
          ),
          dismissalPolicy: .after(.now + 4)
        )
        print("[UploadActivity] Ended Live Activity with status: \(status)")
        currentActivity = nil
      }
    }
  }

  private var activeResolvers: [Int: RCTPromiseResolveBlock] = [:]
  private var activeRejecters: [Int: RCTPromiseRejectBlock] = [:]

  @objc
  func startBackgroundUpload(_ uploadUrl: String, fileUri: String, token: String, contentType: String, resolver: @escaping RCTPromiseResolveBlock, rejecter: @escaping RCTPromiseRejectBlock) {
    guard let url = URL(string: uploadUrl), let fileUrl = URL(string: fileUri.replacingOccurrences(of: "file://", with: "")) else {
      print("[UploadActivity] Invalid URL or File URI")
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

  func urlSession(_ session: URLSession, task: URLSessionTask, didSendBodyData bytesSent: Int64, totalBytesSent: Int64, totalBytesExpectedToSend: Int64) {
    let progress = Double(totalBytesSent) / Double(totalBytesExpectedToSend)
    // Scale progress between 0.15 and 0.85 to match JS logic
    let scaledProgress = 0.15 + (progress * 0.70)
    
    // Throttle updates if necessary, but ActivityKit handles some coalescing
    updateActivity(scaledProgress, status: "Uploading...")
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
    if let error = error {
      print("[UploadActivity] Background upload failed: \(error.localizedDescription)")
      endActivity("Upload Failed")
      activeRejecters[task.taskIdentifier]?("UPLOAD_ERROR", error.localizedDescription, error)
    } else {
      print("[UploadActivity] Background upload completed successfully")
      // We don't call endActivity here immediately because JS might still have finalizing steps (e.g., DB insert)
      // JS will call endActivity when everything is done.
      updateActivity(0.85, status: "Processing...")
      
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
  static func requiresMainQueueSetup() -> Bool {
    return false
  }
}
