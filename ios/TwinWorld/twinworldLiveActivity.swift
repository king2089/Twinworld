//
//  twinworldLiveActivity.swift
//  twinworld
//
//  Created by Kendall Gipson on 5/21/26.
//

import ActivityKit
import WidgetKit
import SwiftUI

struct twinworldAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        // Dynamic stateful properties about your activity go here!
        var emoji: String
    }

    // Fixed non-changing properties about your activity go here!
    var name: String
}

struct twinworldLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: twinworldAttributes.self) { context in
            // Lock screen/banner UI goes here
            VStack {
                Text("Hello \(context.state.emoji)")
            }
            .activityBackgroundTint(Color.cyan)
            .activitySystemActionForegroundColor(Color.black)

        } dynamicIsland: { context in
            DynamicIsland {
                // Expanded UI goes here.  Compose the expanded UI through
                // various regions, like leading/trailing/center/bottom
                DynamicIslandExpandedRegion(.leading) {
                    Text("Leading")
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text("Trailing")
                }
                DynamicIslandExpandedRegion(.bottom) {
                    Text("Bottom \(context.state.emoji)")
                    // more content
                }
            } compactLeading: {
                Text("L")
            } compactTrailing: {
                Text("T \(context.state.emoji)")
            } minimal: {
                Text(context.state.emoji)
            }
            .widgetURL(URL(string: "http://www.apple.com"))
            .keylineTint(Color.red)
        }
    }
}

extension twinworldAttributes {
    fileprivate static var preview: twinworldAttributes {
        twinworldAttributes(name: "World")
    }
}

extension twinworldAttributes.ContentState {
    fileprivate static var smiley: twinworldAttributes.ContentState {
        twinworldAttributes.ContentState(emoji: "😀")
     }
     
     fileprivate static var starEyes: twinworldAttributes.ContentState {
         twinworldAttributes.ContentState(emoji: "🤩")
     }
}

#Preview("Notification", as: .content, using: twinworldAttributes.preview) {
   twinworldLiveActivity()
} contentStates: {
    twinworldAttributes.ContentState.smiley
    twinworldAttributes.ContentState.starEyes
}
