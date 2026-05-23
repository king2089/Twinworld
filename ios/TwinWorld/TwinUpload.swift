import Foundation
import React
import ActivityKit

@objc(TwinUpload)
class TwinUpload: NSObject, URLSessionDelegate, URLSessionTaskDelegate {

  @objc static let backgroundSessionIdentifier = "com.twinworld.upload"

  private static let uploadManager: TwinUpload = TwinUpload(shared: true)

  private var currentActivity: Any? = nil
  private var backgroundSession: URLSession!
  private var backgroundCompletionHandler: (() -> Void)?

  private var activeResolvers: [Int: RCTPromiseResolveBlock] = [:]
  private var activeRejecters: [Int: RCTPromiseRejectBlock] = [:]

  override init() {
    super.init()
  }

  private init(shared: Bool) {
    super.init()
    let config = URLSessionConfiguration.background(withIdentifier: Self.backgroundSessionIdentifier)
    backgroundSession = URLSession(configuration: config, delegate: self, delegateQueue: nil)
  }

  @objc static func setBackgroundCompletionHandler(_ handler: @escaping () -> Void) {
    uploadManager.backgroundCompletionHandler = handler
    _ = uploadManager.backgroundSession
  }

  @objc
  func startUpload(_ fileUri: String, uploadUrl: String, metadata: [String: Any], resolver: @escaping RCTPromiseResolveBlock, rejecter: @escaping RCTPromiseRejectBlock) {
    Self.uploadManager.startUploadInternal(fileUri, uploadUrl: uploadUrl, metadata: metadata, resolver: resolver, rejecter: rejecter)
  }

  private func startUploadInternal(_ fileUri: String, uploadUrl: String, metadata: [String: Any], resolver: @escaping RCTPromiseResolveBlock, rejecter: @escaping RCTPromiseRejectBlock) {
    let token = metadata["token"] as? String ?? ""
    let contentType = metadata["contentType"] as? String ?? "video/mp4"
    let fileName = metadata["fileName"] as? String ?? "New Vibe"
    let uploadId = metadata["uploadId"] as? String ?? UUID().uuidString

    if #available(iOS 16.2, *) {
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

    guard let url = URL(string: uploadUrl), let fileUrl = fileURL(from: fileUri) else {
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

  private func fileURL(from uri: String) -> URL? {
    if uri.hasPrefix("file://") {
      return URL(string: uri)
    }
    return URL(fileURLWithPath: uri)
  }

  func updateActivity(_ progress: Double, status: String) {
    if #available(iOS 16.2, *) {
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
    if #available(iOS 16.2, *) {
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
    guard totalBytesExpectedToSend > 0 else { return }
    let progress = Double(totalBytesSent) / Double(totalBytesExpectedToSend)
    let scaledProgress = 0.15 + (progress * 0.70)
    updateActivity(scaledProgress, status: "Uploading...")
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
    if let error = error {
      print("[TwinUpload] Background upload failed: \(error.localizedDescription)")
      updateActivity(0.0, status: "Upload Failed")
      activeRejecters[task.taskIdentifier]?("UPLOAD_ERROR", error.localizedDescription, error)
    } else {
      print("[TwinUpload] Background upload completed successfully")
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

  func urlSessionDidFinishEvents(forBackgroundURLSession session: URLSession) {
    DispatchQueue.main.async {
      self.backgroundCompletionHandler?()
      self.backgroundCompletionHandler = nil
    }
  }

  @objc
  func finalizeActivity(_ status: String) {
    Self.uploadManager.endActivity(status)
  }

  @objc
  static func requiresMainQueueSetup() -> Bool {
    return false
  }
}
