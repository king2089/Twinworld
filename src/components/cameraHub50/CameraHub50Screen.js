import i18n from '../../i18n';
import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCameraHub50 } from './useCameraHub50';
import CameraPreviewLayer from './CameraPreviewLayer';
import CameraFilterOverlay from './CameraFilterOverlay';
import CameraHub50Broadcaster from './CameraHub50Broadcaster';
import LiveGoLiveSheet from './LiveGoLiveSheet';
import LiveObsIngestPanel from './LiveObsIngestPanel';
import {
  CAMERA_HUB_TAGLINE,
  CAMERA_HUB_VERSION,
  HUB50_CAPTURE_COLORS,
  buildLensList,
} from './cameraHub50Config';
import { hub50Styles, SCREEN_WIDTH } from './cameraHub50Styles';
import { HUB_50_COLORS } from '../commandCenter/hub50Theme';
import { safeGoBack } from '../../utils/safeNavigationBack';

/**
 * Camera Hub 5.0 — phosphor capture nexus
 * Split preview / chrome / live stack to keep the camera thread off HUD re-renders.
 */
export default function CameraHub50Screen(props) {
  const hub = useCameraHub50(props);
  const insets = useSafeAreaInsets();
  const lenses = useMemo(() => buildLensList(hub.vibe.primary), [hub.vibe.primary]);

  const { orbScale, neuralPulse, recordPulseOn, modeIndicator, modeCount } = hub;
  const tabWidth = SCREEN_WIDTH / modeCount;

  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: orbScale.value * (recordPulseOn.value ? neuralPulse.value : 1) }],
  }));

  const modeIndicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tabWidth * modeIndicator.value }],
  }));

  const maxRecordSec =
    hub.videoDuration === '15s' ? 15 : hub.videoDuration === '60s' ? 60 : 600;

  if (!hub.permission || !hub.micPermission) {
    return (
      <View style={[hub50Styles.container, hub50Styles.permissionGate]}>
        <ActivityIndicator color={HUB_50_COLORS.phosphorCyan} size="large" />
      </View>
    );
  }

  if (!hub.permission.granted || !hub.micPermission.granted) {
    return (
      <View style={[hub50Styles.container, hub50Styles.permissionGate]}>
        <Ionicons name="camera-outline" size={48} color={HUB_50_COLORS.dimText} />
        <Text style={hub50Styles.permissionTitle}>Camera & microphone required</Text>
        <Text style={hub50Styles.permissionBody}>
          Twin World needs access to record, go live, and sync Hub 5.0 capture.
        </Text>
        <TouchableOpacity
          style={hub50Styles.permissionBtn}
          onPress={() => {
            hub.requestPermission();
            hub.requestMicPermission();
          }}
        >
          <Text style={hub50Styles.permissionBtnText}>Grant access</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => safeGoBack(hub.navigation)} style={hub50Styles.permissionBack}>
          <Text style={hub50Styles.permissionBackText}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const indicatorWidth = tabWidth - 40;

  return (
    <View style={hub50Styles.container}>
      <StatusBar hidden />

      <CameraPreviewLayer
        cameraRef={hub.cameraRef}
        isLive={hub.isLive}
        captureActive={hub.captureActive}
        agoraLocalUid={hub.agoraLocalUid}
        cameraType={hub.cameraType}
        flash={hub.flash}
        isRecording={hub.isRecording}
        videoDuration={hub.videoDuration}
        zoom={hub.zoom}
        onCameraReady={() => hub.setIsCameraReady(true)}
      />

      <CameraFilterOverlay
        activeFilter={hub.activeFilter}
        isEnhanced={hub.isEnhanced}
        vibePrimary={hub.vibe.primary}
        vibeSecondary={hub.vibe.secondary}
      />

      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        {!hub.isLive && (
          <View style={[hub50Styles.hub50BrandRow, { paddingTop: insets.top + 4 }]}>
            <View style={hub50Styles.hub50BrandMark} />
            <Text style={hub50Styles.hub50BrandTitle}>HUB {CAMERA_HUB_VERSION}</Text>
            <Text style={hub50Styles.hub50BrandSub}>{CAMERA_HUB_TAGLINE}</Text>
          </View>
        )}

        {!hub.isLive && (
          <View style={[hub50Styles.topActions, { paddingTop: insets.top + 28 }]}>
            {hub.isRecording && hub.cameraMode !== 'LIVE' ? (
              <View style={hub50Styles.recordingHUD}>
                <View style={hub50Styles.recordingProgressBarContainer}>
                  <View
                    style={[
                      hub50Styles.recordingProgressBar,
                      {
                        width: `${Math.min(100, (hub.recordingDuration / maxRecordSec) * 100)}%`,
                        backgroundColor: hub.vibe.primary,
                      },
                    ]}
                  />
                </View>
                <View style={hub50Styles.recordingTimeContainer}>
                  <View style={hub50Styles.recordingDot} />
                  <Text style={hub50Styles.recordingTimeText}>
                    {Math.floor(hub.recordingDuration / 60)
                      .toString()
                      .padStart(2, '0')}
                    :{(hub.recordingDuration % 60).toString().padStart(2, '0')}
                  </Text>
                  <Text style={hub50Styles.recordingTotalTime}>
                    /{' '}
                    {hub.videoDuration === '10m'
                      ? '10:00'
                      : hub.videoDuration === '60s'
                        ? '01:00'
                        : '00:15'}
                  </Text>
                </View>
              </View>
            ) : (
              <>
                <TouchableOpacity onPress={() => safeGoBack(hub.navigation)} style={hub50Styles.closeBtn}>
                  <Ionicons name="close" size={28} color="#fff" />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => hub.navigation.navigate('MusicPicker')}
                  style={hub50Styles.musicPill}
                >
                  <Ionicons name="musical-notes" size={16} color={HUB_50_COLORS.phosphorCyan} />
                  <Text style={hub50Styles.musicText}>
                    {hub.selectedMusic?.title || 'Add sound'}
                  </Text>
                </TouchableOpacity>
                <View style={hub50Styles.topRight}>
                  <View style={{ width: 26 }} />
                </View>
              </>
            )}
          </View>
        )}

        {!hub.isRecording && !hub.isLive && (
          <View
            style={hub50Styles.zoomHUD}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderMove={(evt) => hub.onZoomMove(evt.nativeEvent.locationY)}
          >
            <View style={hub50Styles.zoomTrack}>
              {[1, 2, 3, 4, 5].map((v) => (
                <View key={v} style={hub50Styles.zoomTick} />
              ))}
              <View style={[hub50Styles.zoomThumb, { bottom: hub.zoom * 100 }]}>
                <LinearGradient
                  colors={[HUB_50_COLORS.phosphorCyan, HUB_50_COLORS.phosphorMagenta]}
                  style={StyleSheet.absoluteFill}
                  borderRadius={10}
                />
              </View>
            </View>
            <Text style={hub50Styles.zoomText}>{(1 + hub.zoom * 4).toFixed(1)}x</Text>
          </View>
        )}

        {!hub.isLive && (
          <View style={hub50Styles.rightRail}>
            {!hub.isRecording && (
              <TouchableOpacity onPress={hub.toggleCameraType} style={hub50Styles.sideAction}>
                <MaterialCommunityIcons name="camera-flip" size={26} color={HUB_50_COLORS.phosphorCyan} />
                <Text style={hub50Styles.sideLabel}>{i18n.t('flip')}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={hub.toggleFlash} style={hub50Styles.sideAction}>
              <MaterialCommunityIcons
                name={
                  hub.flash === 'on' ? 'flash' : hub.flash === 'auto' ? 'flash-auto' : 'flash-outline'
                }
                size={26}
                color={hub.flash !== 'off' ? HUB_50_COLORS.phosphorAmber : '#fff'}
              />
              <Text style={hub50Styles.sideLabel}>{i18n.t('flash')}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={hub.toggleTimer} style={hub50Styles.sideAction}>
              <MaterialCommunityIcons
                name={hub.timer > 0 ? 'timer-sand' : 'timer-outline'}
                size={24}
                color={hub.timer > 0 ? HUB_50_COLORS.phosphorMagenta : '#fff'}
              />
              <Text style={hub50Styles.sideLabel}>{hub.timer > 0 ? `${hub.timer}s` : 'Timer'}</Text>
            </TouchableOpacity>
            {hub.isRailExpanded && (
              <>
                <TouchableOpacity
                  onPress={() => hub.setShowFilters(!hub.showFilters)}
                  style={hub50Styles.sideAction}
                >
                  <MaterialCommunityIcons
                    name="view-grid-outline"
                    size={24}
                    color={hub.showFilters ? HUB_50_COLORS.phosphorCyan : '#fff'}
                  />
                  <Text style={hub50Styles.sideLabel}>{i18n.t('lenses')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => hub.setIsEnhanced(!hub.isEnhanced)}
                  style={hub50Styles.sideAction}
                >
                  <MaterialCommunityIcons
                    name="auto-fix"
                    size={24}
                    color={hub.isEnhanced ? HUB_50_COLORS.phosphorMagenta : '#fff'}
                  />
                  <Text style={hub50Styles.sideLabel}>{i18n.t('enhance')}</Text>
                </TouchableOpacity>
              </>
            )}
            <TouchableOpacity
              onPress={() => hub.setIsRailExpanded(!hub.isRailExpanded)}
              style={hub50Styles.sideAction}
            >
              <Ionicons
                name={hub.isRailExpanded ? 'chevron-up' : 'chevron-down'}
                size={24}
                color="#fff"
              />
            </TouchableOpacity>
          </View>
        )}

        {hub.countdown > 0 && (
          <View style={hub50Styles.countdownContainer}>
            <Text style={hub50Styles.countdownText}>{hub.countdown}</Text>
          </View>
        )}

        {hub.showFilters && !hub.isRecording && (
          <View style={hub50Styles.effectsHub}>
            <View style={hub50Styles.hubContainer}>
              <View style={hub50Styles.hubHeader}>
                <View style={[hub50Styles.hubIndicator, { backgroundColor: HUB_50_COLORS.phosphorGreen }]} />
                <Text style={hub50Styles.hubTitle}>NEURAL LENSES · HUB 5.0</Text>
                <TouchableOpacity onPress={() => hub.setShowFilters(false)} style={hub50Styles.hubClose}>
                  <Ionicons name="chevron-down" size={20} color={HUB_50_COLORS.dimText} />
                </TouchableOpacity>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={hub50Styles.effectsRail}
              >
                {lenses.map((f) => (
                  <TouchableOpacity
                    key={f.id}
                    onPress={() => hub.setActiveFilter(f.id)}
                    style={hub50Styles.effectNode}
                  >
                    <View
                      style={[
                        hub50Styles.effectPreview,
                        { backgroundColor: f.color + '15' },
                        hub.activeFilter === f.id && { borderColor: f.color, borderWidth: 2 },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={f.icon}
                        size={28}
                        color={hub.activeFilter === f.id ? f.color : HUB_50_COLORS.dimText}
                      />
                      {f.isAI && (
                        <View style={[hub50Styles.aiBadge, { backgroundColor: f.color }]}>
                          <Text style={hub50Styles.aiBadgeText}>{i18n.t('ai')}</Text>
                        </View>
                      )}
                    </View>
                    <Text
                      style={[
                        hub50Styles.effectLabel,
                        hub.activeFilter === f.id && { color: HUB_50_COLORS.phosphorCyan },
                      ]}
                    >
                      {f.id}
                    </Text>
                    {hub.activeFilter === f.id && (
                      <View
                        style={[hub50Styles.activeDot, { backgroundColor: HUB_50_COLORS.phosphorGreen }]}
                      />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>
        )}

        {!hub.isLive && (
          <View style={[hub50Styles.bottomHUD, { paddingBottom: insets.bottom + 10 }]}>
            {!hub.isRecording && hub.cameraMode === 'CREATE' && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={hub50Styles.durationSelector}
              >
                {['10m', '60s', '15s'].map((d) => (
                  <TouchableOpacity key={d} onPress={() => hub.setVideoDuration(d)}>
                    <Text
                      style={[
                        hub50Styles.durationText,
                        hub.videoDuration === d && hub50Styles.durationActive,
                      ]}
                    >
                      {d}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            <View style={hub50Styles.shutterRow}>
              <TouchableOpacity onPress={hub.pickVideo} style={hub50Styles.uploadContainer}>
                <View style={hub50Styles.galleryPreview}>
                  <Ionicons name="images" size={20} color="#fff" />
                </View>
                <Text style={hub50Styles.uploadText}>{i18n.t('clips')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPressIn={() => {
                  if (!hub.livePreparing) orbScale.value = withSpring(1.15);
                }}
                onPressOut={() => {
                  orbScale.value = withSpring(1);
                }}
                onPress={hub.isRecording ? hub.stopRecording : hub.startRecordingFlow}
                disabled={hub.livePreparing}
                style={[
                  hub50Styles.shutterContainer,
                  {
                    borderColor:
                      hub.cameraMode === 'LIVE'
                        ? HUB_50_COLORS.phosphorMagenta
                        : HUB50_CAPTURE_COLORS.shutterBorder,
                  },
                ]}
              >
                <Animated.View style={[hub50Styles.shutterOuter, orbStyle]}>
                  {hub.livePreparing ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <LinearGradient
                      colors={
                        hub.cameraMode === 'STORY 2.0'
                          ? [HUB_50_COLORS.phosphorMagenta, HUB_50_COLORS.phosphorViolet]
                          : [HUB_50_COLORS.phosphorCyan, HUB_50_COLORS.phosphorMagenta]
                      }
                      style={[hub50Styles.shutterInner, hub.isRecording && hub50Styles.shutterInnerActive]}
                    />
                  )}
                </Animated.View>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => hub.setShowFilters(true)}
                style={hub50Styles.effectsContainer}
              >
                <View style={hub50Styles.effectsPreview}>
                  <LinearGradient
                    colors={[
                      HUB_50_COLORS.phosphorMagenta,
                      HUB_50_COLORS.phosphorViolet,
                      HUB_50_COLORS.phosphorCyan,
                    ]}
                    style={StyleSheet.absoluteFill}
                  />
                  <Ionicons name="sparkles" size={18} color="#fff" />
                </View>
                <Text style={hub50Styles.effectsText}>{i18n.t('effects')}</Text>
              </TouchableOpacity>
            </View>

            {!hub.lockedMode && (
              <View style={hub50Styles.mainModes}>
                <Animated.View
                  style={[
                    hub50Styles.modeIndicator,
                    modeIndicatorStyle,
                    { width: indicatorWidth, left: (tabWidth - indicatorWidth) / 2 },
                  ]}
                />
                {hub.modes.map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[hub50Styles.modeTab, { width: tabWidth }]}
                    onPress={() => hub.setCameraMode(m)}
                  >
                    <Text
                      style={[hub50Styles.modeLabel, hub.cameraMode === m && hub50Styles.modeLabelActive]}
                    >
                      {m}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}

        {hub.cameraMode === 'STORY 2.0' && !hub.isRecording && (
          <View style={hub50Styles.storyBadge}>
            <View style={hub50Styles.storyBadgeInner}>
              <MaterialCommunityIcons name="lightning-bolt" size={16} color={HUB_50_COLORS.phosphorMagenta} />
              <Text style={hub50Styles.storyBadgeText}>{i18n.t('energy_decay_active')}</Text>
            </View>
          </View>
        )}

        {hub.isLive && hub.liveStreamId ? (
          <>
            <LiveObsIngestPanel
              visible={!!hub.muxIngest?.streamKey || hub.isLive}
              rtmpUrl={hub.muxIngest?.rtmpUrl}
              streamKey={hub.muxIngest?.streamKey}
              broadcastMode={
                hub.muxIngest?.hlsUrl
                  ? 'mux_live'
                  : hub.muxIngest?.streamKey
                    ? 'mux_waiting'
                    : 'agora'
              }
            />
            <CameraHub50Broadcaster
              liveStreamId={hub.liveStreamId}
              user={hub.user}
              profile={hub.profile}
              elapsedSeconds={hub.liveSeconds}
              muxHlsActive={!!hub.muxIngest?.hlsUrl}
              liveMeta={hub.liveMeta}
              networkQuality={hub.networkQuality}
              onClose={hub.stopRecording}
              onFlipCamera={hub.toggleCameraType}
            />
          </>
        ) : null}

        <LiveGoLiveSheet
          visible={hub.showGoLiveSheet}
          onClose={() => hub.setShowGoLiveSheet(false)}
          onConfirm={hub.startLiveBroadcasting}
          loading={hub.livePreparing}
        />

        {hub.showFlashOverlay && <View style={hub50Styles.flashOverlay} pointerEvents="none" />}
      </View>
    </View>
  );
}
