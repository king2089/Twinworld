import ActivityKit
import SwiftUI
import WidgetKit

// MARK: - Shared Attributes (must match main app target)

struct UploadWidgetActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var progress: Double
        var status: String
    }

    var uploadId: String
    var fileName: String
}

// MARK: - Live Activity Widget

struct UploadActivityWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: UploadActivityAttributes.self) { context in
            // Lock Screen Banner
            lockScreenView(context: context)
        } dynamicIsland: { context in
            DynamicIsland {
                // Expanded View
                DynamicIslandExpandedRegion(.leading) {
                    HStack(spacing: 6) {
                        Image(systemName: context.state.progress >= 1.0 ? "checkmark.circle.fill" : "icloud.and.arrow.up.fill")
                            .foregroundColor(context.state.progress >= 1.0 ? .green : .cyan)
                            .font(.system(size: 20))
                        
                        VStack(alignment: .leading, spacing: 2) {
                            Text(context.state.status)
                                .font(.system(size: 13, weight: .bold))
                                .foregroundColor(.white)
                            
                            Text(context.attributes.fileName)
                                .font(.system(size: 10, weight: .medium))
                                .foregroundColor(.white.opacity(0.6))
                                .lineLimit(1)
                        }
                    }
                    .padding(.leading, 4)
                }
                
                DynamicIslandExpandedRegion(.trailing) {
                    Text("\(Int(context.state.progress * 100))%")
                        .font(.system(size: 22, weight: .black, design: .monospaced))
                        .foregroundColor(context.state.progress >= 1.0 ? .green : .cyan)
                        .padding(.trailing, 4)
                }
                
                DynamicIslandExpandedRegion(.bottom) {
                    // Progress bar
                    GeometryReader { geo in
                        ZStack(alignment: .leading) {
                            RoundedRectangle(cornerRadius: 2)
                                .fill(Color.white.opacity(0.15))
                                .frame(height: 4)
                            
                            RoundedRectangle(cornerRadius: 2)
                                .fill(
                                    LinearGradient(
                                        colors: context.state.progress >= 1.0
                                            ? [Color.green, Color.green.opacity(0.8)]
                                            : [Color.cyan, Color(red: 0.48, green: 0.18, blue: 1.0)],
                                        startPoint: .leading,
                                        endPoint: .trailing
                                    )
                                )
                                .frame(width: geo.size.width * context.state.progress, height: 4)
                                .shadow(color: context.state.progress >= 1.0 ? .green.opacity(0.6) : .cyan.opacity(0.6), radius: 4, y: 0)
                        }
                    }
                    .frame(height: 4)
                    .padding(.horizontal, 4)
                    .padding(.bottom, 8)
                }
                
            } compactLeading: {
                // Compact Leading (left pill)
                Image(systemName: context.state.progress >= 1.0 ? "checkmark.circle.fill" : "icloud.and.arrow.up.fill")
                    .foregroundColor(context.state.progress >= 1.0 ? .green : .cyan)
                    .font(.system(size: 14))
            } compactTrailing: {
                // Compact Trailing (right pill)
                Text("\(Int(context.state.progress * 100))%")
                    .font(.system(size: 12, weight: .bold, design: .monospaced))
                    .foregroundColor(context.state.progress >= 1.0 ? .green : .cyan)
            } minimal: {
                // Minimal (tiny circle when another activity is active)
                ZStack {
                    Circle()
                        .stroke(Color.white.opacity(0.2), lineWidth: 2)
                    Circle()
                        .trim(from: 0, to: context.state.progress)
                        .stroke(context.state.progress >= 1.0 ? Color.green : Color.cyan, lineWidth: 2)
                        .rotationEffect(.degrees(-90))
                }
                .frame(width: 14, height: 14)
            }
        }
    }

    // MARK: - Lock Screen Banner View
    
    @ViewBuilder
    func lockScreenView(context: ActivityViewContext<UploadActivityAttributes>) -> some View {
        VStack(spacing: 10) {
            HStack {
                Image(systemName: context.state.progress >= 1.0 ? "checkmark.circle.fill" : "icloud.and.arrow.up.fill")
                    .foregroundColor(context.state.progress >= 1.0 ? .green : .cyan)
                    .font(.system(size: 18))
                
                VStack(alignment: .leading, spacing: 2) {
                    Text(context.state.status)
                        .font(.system(size: 14, weight: .bold))
                        .foregroundColor(.white)
                    
                    Text(context.attributes.fileName)
                        .font(.system(size: 11, weight: .medium))
                        .foregroundColor(.white.opacity(0.5))
                        .lineLimit(1)
                }
                
                Spacer()
                
                Text("\(Int(context.state.progress * 100))%")
                    .font(.system(size: 20, weight: .black, design: .monospaced))
                    .foregroundColor(context.state.progress >= 1.0 ? .green : .cyan)
            }
            
            // Progress bar
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    RoundedRectangle(cornerRadius: 3)
                        .fill(Color.white.opacity(0.15))
                        .frame(height: 5)
                    
                    RoundedRectangle(cornerRadius: 3)
                        .fill(
                            LinearGradient(
                                colors: context.state.progress >= 1.0
                                    ? [Color.green, Color.green.opacity(0.8)]
                                    : [Color.cyan, Color(red: 0.48, green: 0.18, blue: 1.0)],
                                startPoint: .leading,
                                endPoint: .trailing
                            )
                        )
                        .frame(width: geo.size.width * context.state.progress, height: 5)
                        .shadow(color: context.state.progress >= 1.0 ? .green.opacity(0.5) : .cyan.opacity(0.5), radius: 6, y: 0)
                }
            }
            .frame(height: 5)
        }
        .padding(16)
        .background(Color.black)
    }
}

// MARK: - Widget Bundle

@main
struct UploadWidgetBundle: WidgetBundle {
    var body: some Widget {
        UploadActivityWidget()
    }
}
