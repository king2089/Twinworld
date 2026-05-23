import ActivityKit
import Foundation

struct UploadActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var progress: Double
        var status: String
    }

    var uploadId: String
    var fileName: String
}
