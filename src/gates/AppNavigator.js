import React, { useEffect, useRef, useState, useMemo } from 'react';
// Neural Navigation Sync: v2.6.8-STORY_AI
import { View, StyleSheet, TouchableOpacity, Text, ActivityIndicator, Animated, useWindowDimensions, Image } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';
import HomeScreen from '../legacy/HomeScreen';
import DiscoverExploreScreen from '../screens/DiscoverExploreScreen';
import ProfileScreen from '../screens/ProfileScreen';
import CameraScreen from '../screens/CameraScreen';
import StoryViewerScreen from '../screens/StoryViewerScreen';
import InboxScreen from '../legacy/InboxScreen';
import LoginScreen from '../screens/LoginScreen';
import SignUpScreen from '../screens/SignUpScreen';
import OnboardingScreen from '../screens/OnboardingScreen';
import EditProfileScreen from '../screens/EditProfileScreen';
import MusicPickerScreen from '../screens/MusicPickerScreen';
import ChatThreadScreen from '../screens/ChatThreadScreen';
import HelpCenterScreen from '../screens/HelpCenterScreen';
import HelpArticleScreen from '../screens/HelpArticleScreen';
import LegalManifestScreen from '../screens/LegalManifestScreen';
import VideoCallScreen from '../screens/VideoCallScreen';
import JoinLiveScreen from '../screens/JoinLiveScreen';
import LiveRoomScreen from '../screens/LiveRoomScreen';
import LiveSummaryScreen from '../screens/LiveSummaryScreen';
import PrivacySettingsScreen from '../screens/PrivacySettingsScreen';
import BlockedNodesScreen from '../screens/BlockedNodesScreen';
import FrequencyNodesScreen from '../screens/FrequencyNodesScreen';
import NeuralHandshakeScreen from '../screens/NeuralHandshakeScreen';
import StudioScreen from '../screens/StudioScreen';
import CreatorPortalScreen from '../screens/CreatorPortalScreen';
import ArtistPortalScreen from '../screens/ArtistPortalScreen';
import ArtistProgramScreen from '../screens/ArtistProgramScreen';
import BigPayoutScreen from '../screens/BigPayoutScreen';
import CreatorAnalyticsScreen from '../screens/CreatorAnalyticsScreen';
import CreatorAcademyScreen from '../screens/CreatorAcademyScreen';
import CoursePlayerScreen from '../screens/CoursePlayerScreen';
import BloggerProgramScreen from '../screens/BloggerProgramScreen';
import BloggerDashboardScreen from '../screens/BloggerDashboardScreen';
import NewScreen from '../v2/NewScreen';
import FrequencyPulseScreen from '../screens/FrequencyPulseScreen';
import ArtistRadioMainScreen from '../screens/ArtistRadioScreen';
import { useRadioStore } from '../store/useRadioStore';
import ArtistDetailScreen from '../screens/ArtistDetailScreen';
import WalletScreen from '../screens/WalletScreen';
import AppleMusicLinkScreen from '../screens/AppleMusicLinkScreen';
import LegalViewerScreen from '../screens/LegalViewerScreen';
import VibeRewardsScreen from '../screens/VibeRewardsScreen';
import FanTippingScreen from '../screens/FanTippingScreen';
import BrandSponsorshipsScreen from '../screens/BrandSponsorshipsScreen';
import ConnectBankScreen from '../screens/ConnectBankScreen';
import TwinAIScreen from '../screens/TwinAIScreen';
import TwinWorldGameEngine from '../screens/AIGameForgeScreen';
import UpdateCommandCenterScreen from '../updates/SoftwareUpdateScreen';
import SoftwareUpdateDetailScreen from '../updates/SoftwareUpdateDetailScreen';
import GamerDashboard from '../screens/GamerDashboard';
import TwinMapScreen from '../screens/TwinMapScreen';
import TwinMapArenaScreen from '../screens/TwinMapArenaScreen';
import TwinMapSubmitScreen from '../screens/TwinMapSubmitScreen';
import TwinMapCrewsScreen from '../screens/TwinMapCrewsScreen';
import GamerTournamentsScreen from '../screens/GamerTournamentsScreen';
import OwnerScreen from '../screens/OwnerScreen';
import SystemsStatusScreen from '../screens/SystemsStatusScreen';
import StartupLoadingScreen from '../screens/StartupLoadingScreen';
import VideoDetailScreen from '../screens/VideoDetailScreen';
import NeuralSecurityScreen from '../screens/NeuralSecurityScreen';
import NeuralExchangeScreen from '../screens/NeuralExchangeScreen';
import ReferralGateScreen from '../screens/ReferralGateScreen';
import CoinStoreScreen from '../screens/CoinStoreScreen';
import CoinsScreen from '../screens/CoinsScreen';
import WalletHistoryScreen from '../screens/WalletHistoryScreen';
import PostEditScreen from '../screens/PostEditScreen';
import StoryAIScreen from '../screens/StoryAIScreen';
import StageScreen from '../screens/StageScreen';
import AIToolsScreen from '../screens/AIToolsScreen';
import KidMeScreen from '../screens/KidMeScreen';
import FutureYouGeneratorScreen from '../screens/FutureYouGeneratorScreen';
import TwinEmojisScreen from '../screens/TwinEmojisScreen';
import GetVerifiedScreen from '../screens/GetVerifiedScreen';
import AISelfCreatorScreen from '../screens/AISelfCreatorScreen';
import WealthLeaderboardScreen from '../screens/WealthLeaderboardScreen';
import LikedVideosScreen from '../screens/LikedVideosScreen';
import NodeListScreen from '../screens/NodeListScreen';
import RadioSubmitScreen from '../screens/RadioSubmitScreen';
import CloudGamingScreen from '../screens/CloudGamingScreen';
import MoviePlayerScreen from '../screens/MoviePlayerScreen';
import CloudRigWebViewScreen from '../screens/CloudRigWebViewScreen';
import OwnerHubScreen from '../screens/OwnerHubScreen';
import TwinShortScreen from '../screens/TwinShortScreen';
import TwinLiveCreatorProgramScreen from '../screens/TwinLiveCreatorProgramScreen';
import ShortsCreatorsProgramScreen from '../screens/ShortsCreatorsProgramScreen';
import ShortsMilestoneWatcher from '../components/shorts/ShortsMilestoneWatcher';
import ArtistMilestoneWatcher from '../components/artist/ArtistMilestoneWatcher';
import InstantPayClaimWatcher from '../components/wallet/InstantPayClaimWatcher';
import TwinLiveScreen from '../screens/TwinLiveScreen';
import PromoteVideoScreen from '../screens/PromoteVideoScreen';
import { useAuthStore, compareVersions } from '../store/useAuthStore';
import { useNotificationStore } from '../store/useNotificationStore';
import { useCallStore } from '../store/useCallStore';
import { useChatStore } from '../store/useChatStore';
import { useThemeStore } from '../store/useThemeStore';
import { Colors, Spacing } from '../utils/theme';
import { supabase } from '../utils/supabase';
import IncomingCallModal from '../components/IncomingCallModal';
import RadioMiniPlayer from '../components/RadioMiniPlayer';

import { SOFTWARE_VERSION } from '../config/softwareVersion';
import { getMainTabBarBottom, MAIN_TAB_BAR_HEIGHT, MAIN_TAB_LABELS } from '../constants/mainTabBar';
import { useTabBarStore } from '../store/useTabBarStore';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAudioPlayer } from 'expo-audio';
import { NeuralBlur } from '../components/NeuralBlur';
import { useHapticStore } from '../services/hapticService';
import { LinearGradient } from 'expo-linear-gradient';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

const renderTabNavItem = ({
  label,
  isFocused,
  vibeColor,
  scale,
  onPress,
  children,
  badge,
}) => (
  <TouchableOpacity onPress={onPress} style={styles.tabItemV2} activeOpacity={0.85}>
    <Animated.View style={[styles.tabIconColumn, { transform: [{ scale }] }]}>
      {children}
      {badge}
      <Text style={[styles.tabLabel, isFocused && { color: vibeColor }]} numberOfLines={1}>
        {label}
      </Text>
      {isFocused && (
        <Animated.View style={[styles.navActiveDot, { backgroundColor: vibeColor, transform: [{ scale }] }]} />
      )}
    </Animated.View>
  </TouchableOpacity>
);

const CustomTabBar = ({ state, descriptors, navigation }) => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const user = useAuthStore(state => state?.user);
  const profile = useAuthStore(state => state?.profile);
  const navColor = useThemeStore(state => state?.navColor);
  const vibeColor = useThemeStore(state => state?.vibeColor);
  const unreadCount = useNotificationStore(state => state?.unreadCount ?? 0);
  const fetchNotifications = useNotificationStore(state => state?.fetchNotifications);
  const subscribeToNotifications = useNotificationStore(state => state?.subscribeToNotifications);

  const avatarUri = useMemo(() => {
    const uri = profile?.avatar_url || profile?.avatar;
    if (!uri) return 'https://ucfzkreczbzfqvjnelwk.supabase.co/storage/v1/object/public/system_assets/twin_placeholder.png';
    const baseUrl = uri.includes('?') ? uri.split('?')[0] : uri;
    const timestamp = profile?.updated_at ? new Date(profile.updated_at).getTime() : Date.now();
    return `${baseUrl}?t=${timestamp}`;
  }, [profile?.avatar_url, profile?.avatar, profile?.updated_at]);

  const isWide = windowWidth > 600;
  const DOCK_MARGIN = isWide ? (windowWidth - 600) / 2 : 20;
  const dockWidth = isWide ? 600 : windowWidth - DOCK_MARGIN * 2;
  const isFan = profile?.fan_mode_active || false;
  const tabWidth = dockWidth / (isFan ? state.routes.length : state.routes.length + 1); // +1 for the central button unless fan
  const translateX = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const tabScaleAnims = useRef(state.routes.map(() => new Animated.Value(1))).current;
  const cameraScale = useRef(new Animated.Value(1)).current;
  const dockVisibility = useRef(new Animated.Value(1)).current;
  const hiddenByScroll = useTabBarStore((s) => s.hiddenByScroll);
  const resetTabBar = useTabBarStore((s) => s.resetTabBar);

  // Dimensional Shift SFX
  const shiftPlayer = useAudioPlayer('https://ucfzkreczbzfqvjnelwk.supabase.co/storage/v1/object/public/system_assets/dimensional_shift.mp3');

  useEffect(() => {
    resetTabBar();
  }, [state.index, resetTabBar]);

  useEffect(() => {
    Animated.spring(dockVisibility, {
      toValue: hiddenByScroll ? 0 : 1,
      friction: 9,
      tension: 85,
      useNativeDriver: true,
    }).start();
  }, [hiddenByScroll, dockVisibility]);

  useEffect(() => {
    // Neural Pulse Badge Animation
    if (unreadCount > 0) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.2, duration: 800, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [unreadCount]);

  useEffect(() => {
    let targetIndex = state.index;
    if (!isFan && state.index >= 2) targetIndex += 1;

    Animated.spring(translateX, {
      toValue: targetIndex * tabWidth,
      useNativeDriver: true,
      friction: 8,
      tension: 60
    }).start();
  }, [state.index, isFan]);

  const subscriptionRef = useRef(null);

  useEffect(() => {
    if (user && !subscriptionRef.current) {
      fetchNotifications(user.id);
      subscriptionRef.current = subscribeToNotifications(user.id);
      
      return () => {
        if (subscriptionRef.current) {
          subscriptionRef.current.unsubscribe();
          subscriptionRef.current = null;
        }
      };
    }
  }, [user]);

  const pressTab = (routeName, scale) => {
    useHapticStore.getState().trigger('light');
    shiftPlayer.play();
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.8, duration: 100, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
    navigation.navigate(routeName);
  };

  return (
    <Animated.View
      style={[
        styles.tabBarWrapperV2,
        {
          bottom: getMainTabBarBottom(insets),
          left: DOCK_MARGIN,
          right: DOCK_MARGIN,
          width: dockWidth,
          borderColor: vibeColor + '22',
          opacity: dockVisibility,
          transform: [
            {
              translateY: dockVisibility.interpolate({
                inputRange: [0, 1],
                outputRange: [110, 0],
              }),
            },
          ],
        },
      ]}
      pointerEvents={hiddenByScroll ? 'none' : 'box-none'}
    >
      <NeuralBlur intensity={25} tint="dark" style={styles.tabBarBlurV2}>
        <Animated.View style={[styles.slidingIndicatorV2, { width: tabWidth, transform: [{ translateX }] }]}>
          <LinearGradient colors={[vibeColor + '33', vibeColor + '11']} start={{x: 0, y: 0}} end={{x: 1, y: 1}} style={styles.pillGradient} />
        </Animated.View>

        {state.routes.slice(0, 2).map((route, index) => {
          const isFocused = state.index === index;
          const scale = tabScaleAnims[index];
          return (
            <React.Fragment key={route.key}>
              {renderTabNavItem({
                label: MAIN_TAB_LABELS[route.name] || route.name,
                isFocused,
                vibeColor,
                scale,
                onPress: () => pressTab(route.name, scale),
                children: (
                  <Ionicons
                    name={route.name === 'Home' ? (isFocused ? 'home' : 'home-outline') : (isFocused ? 'compass' : 'compass-outline')}
                    size={20}
                    color={isFocused ? vibeColor : 'rgba(255,255,255,0.4)'}
                  />
                ),
              })}
            </React.Fragment>
          );
        })}

        {!isFan && (
          renderTabNavItem({
            label: MAIN_TAB_LABELS.Camera,
            isFocused: false,
            vibeColor,
            scale: cameraScale,
            onPress: () => {
              useHapticStore.getState().trigger('resonance');
              shiftPlayer.play();
              Animated.sequence([
                Animated.timing(cameraScale, { toValue: 0.88, duration: 100, useNativeDriver: true }),
                Animated.spring(cameraScale, { toValue: 1, friction: 4, useNativeDriver: true }),
              ]).start();
              navigation.navigate('Camera', { initialMode: 'STORY 2.0' });
            },
            children: (
              <View style={styles.cameraHubContainer}>
                <LinearGradient colors={[vibeColor, '#7B2FFF', vibeColor]} start={{x: 0, y: 0}} end={{x: 1, y: 1}} style={styles.cameraHubGradient}>
                  <Ionicons name="camera" size={26} color="#fff" />
                </LinearGradient>
                <View style={[styles.cameraHubGlow, { backgroundColor: vibeColor, shadowColor: vibeColor }]} />
              </View>
            ),
          })
        )}

        {state.routes.slice(2).map((route, index) => {
          const actualIndex = index + 2;
          const isFocused = state.index === actualIndex;
          const scale = tabScaleAnims[actualIndex];
          return (
            <React.Fragment key={route.key}>
              {renderTabNavItem({
                label: MAIN_TAB_LABELS[route.name] || route.name,
                isFocused,
                vibeColor,
                scale,
                onPress: () => pressTab(route.name, scale),
                badge:
                  route.name === 'Inbox' && unreadCount > 0 ? (
                    <Animated.View style={[styles.tabBadgeV2, { backgroundColor: vibeColor, transform: [{ scale: pulseAnim }] }]}>
                      <Text style={styles.tabBadgeTextV2}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                    </Animated.View>
                  ) : null,
                children:
                  route.name === 'Profile' ? (
                    <Image source={{ uri: avatarUri, cache: 'force-cache' }} style={[styles.avatar, { borderColor: isFocused ? vibeColor : 'transparent', borderWidth: 1.5 }]} />
                  ) : (
                    <Ionicons
                      name={route.name === 'Inbox' ? (isFocused ? 'chatbubble-ellipses' : 'chatbubble-ellipses-outline') : (isFocused ? 'person' : 'person-outline')}
                      size={20}
                      color={isFocused ? vibeColor : 'rgba(255,255,255,0.4)'}
                    />
                  ),
              })}
            </React.Fragment>
          );
        })}
      </NeuralBlur>
    </Animated.View>
  );
};

export const AppTabs = () => (
  <Tab.Navigator tabBar={props => <CustomTabBar {...props} />} screenOptions={{ headerShown: false }}>
    <Tab.Screen name="Home" component={HomeScreen} />
    <Tab.Screen name="Discover" component={DiscoverExploreScreen} />
    <Tab.Screen name="Inbox" component={InboxScreen} />
    <Tab.Screen name="Profile" component={ProfileScreen} />
  </Tab.Navigator>
);

export const AuthStack = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="Login" component={LoginScreen} />
    <Stack.Screen name="SignUp" component={SignUpScreen} />
    <Stack.Screen name="Onboarding" component={OnboardingScreen} />
    <Stack.Screen name="TwinAI" component={TwinAIScreen} />
    <Stack.Screen name="VideoDetail" component={VideoDetailScreen} />
  </Stack.Navigator>
);

const dimensionalShiftInterpolator = ({ current, next, layouts }) => {
  const progress = Animated.add(
    current.progress,
    next ? next.progress : 0
  );

  return {
    cardStyle: {
      transform: [
        {
          scale: progress.interpolate({
            inputRange: [0, 1, 2],
            outputRange: [0.95, 1, 0.95],
          }),
        },
      ],
      opacity: progress.interpolate({
        inputRange: [0, 1, 2],
        outputRange: [0, 1, 0],
      }),
    },
    overlayStyle: {
      opacity: current.progress.interpolate({
        inputRange: [0, 1],
        outputRange: [0, 0.3],
      }),
    },
  };
};

const MainStack = () => {
  const { isUpToDate, profile, user } = useAuthStore();
  const { isDark } = useThemeStore();
  
  // Existing users skip the cinematic and route straight to MainTabs feed
  // Fresh signups see the cinematic ONCE immediately after Onboarding
  const isFreshSignup = useAuthStore(state => state.isFreshSignup);
  const initialRoute = (profile && !isFreshSignup) || compareVersions(SOFTWARE_VERSION.version, "2.7.0") < 0 ? "MainTabs" : "NewExperience";

  return (
    <View style={{ flex: 1, backgroundColor: isDark ? '#000' : '#050816' }}>
      {user?.id ? (
        <>
          <ShortsMilestoneWatcher />
          <ArtistMilestoneWatcher />
          <InstantPayClaimWatcher />
        </>
      ) : null}
      <Stack.Navigator 
        screenOptions={{ 
          headerShown: false,
          cardStyleInterpolator: dimensionalShiftInterpolator,
          transitionSpec: {
            open: { animation: 'spring', config: { stiffness: 1000, damping: 50, mass: 3, overshootClamping: true, restDisplacementThreshold: 0.01, restSpeedThreshold: 0.01 } },
            close: { animation: 'spring', config: { stiffness: 1000, damping: 50, mass: 3, overshootClamping: true, restDisplacementThreshold: 0.01, restSpeedThreshold: 0.01 } },
          }
        }} 
        initialRouteName={initialRoute}
      >
        <Stack.Screen name="NewExperience" component={NewScreen} />
        <Stack.Screen name="MainTabs" component={AppTabs} />
        <Stack.Screen name="UserProfile" component={ProfileScreen} />
        <Stack.Screen name="Camera" component={CameraScreen} />
        <Stack.Screen name="EditProfile" component={EditProfileScreen} />
        <Stack.Screen name="ChatThread" component={ChatThreadScreen} />
        <Stack.Screen name="MusicPicker" component={MusicPickerScreen} options={{ presentation: 'modal' }} />
        <Stack.Screen name="PromoteVideo" component={PromoteVideoScreen} options={{ presentation: 'modal' }} />
        <Stack.Screen name="HelpCenter" component={HelpCenterScreen} />
        <Stack.Screen name="HelpArticle" component={HelpArticleScreen} />
        <Stack.Screen name="LegalManifest" component={LegalManifestScreen} />
        <Stack.Screen name="VideoCall" component={VideoCallScreen} options={{ presentation: 'fullScreenModal', animationEnabled: true, gestureEnabled: false }} />
        <Stack.Screen name="JoinLive" component={JoinLiveScreen} options={{ presentation: 'fullScreenModal', animationEnabled: true, gestureEnabled: false }} />
        <Stack.Screen name="LiveRoom" component={LiveRoomScreen} options={{ presentation: 'fullScreenModal', animationEnabled: true, gestureEnabled: false }} />
        <Stack.Screen name="LiveSummary" component={LiveSummaryScreen} options={{ presentation: 'fullScreenModal', animationEnabled: true, gestureEnabled: false }} />
        <Stack.Screen name="CreatorPortal" component={CreatorPortalScreen} />
        <Stack.Screen name="ArtistProgram" component={ArtistProgramScreen} />
        <Stack.Screen name="ArtistPortal" component={ArtistPortalScreen} />
        <Stack.Screen name="BigPayout" component={BigPayoutScreen} />
        <Stack.Screen name="CreatorAnalytics" component={CreatorAnalyticsScreen} />
        <Stack.Screen name="CreatorAcademy" component={CreatorAcademyScreen} />
        <Stack.Screen name="CreatorMonetization" component={WalletScreen} />
        <Stack.Screen name="CoursePlayer" component={CoursePlayerScreen} />
        <Stack.Screen name="FrequencyPulse" component={FrequencyPulseScreen} />
        <Stack.Screen name="ArtistRadio" component={ArtistRadioMainScreen} />
        <Stack.Screen name="RadioSubmit" component={RadioSubmitScreen} />
        <Stack.Screen name="ArtistDetail" component={ArtistDetailScreen} />
        <Stack.Screen name="VibeRewards" component={VibeRewardsScreen} />
        <Stack.Screen name="FanTipping" component={FanTippingScreen} />
        <Stack.Screen name="BrandSponsorships" component={BrandSponsorshipsScreen} />
        <Stack.Screen name="ConnectBank" component={ConnectBankScreen} />
        <Stack.Screen name="TwinAI" component={TwinAIScreen} />
        <Stack.Screen name="UpdateCommandCenter" component={UpdateCommandCenterScreen} />
        <Stack.Screen name="SoftwareUpdate" component={UpdateCommandCenterScreen} />
        <Stack.Screen name="SoftwareUpdateDetail" component={SoftwareUpdateDetailScreen} />
        <Stack.Screen name="GamerDashboard" component={GamerDashboard} />
        <Stack.Screen name="TwinMap" component={TwinMapScreen} options={{ presentation: 'fullScreenModal', animationEnabled: true }} />
        <Stack.Screen name="TwinMapArena" component={TwinMapArenaScreen} options={{ presentation: 'modal', animationEnabled: true }} />
        <Stack.Screen name="TwinMapSubmit" component={TwinMapSubmitScreen} options={{ presentation: 'modal', animationEnabled: true }} />
        <Stack.Screen name="TwinMapCrews" component={TwinMapCrewsScreen} options={{ presentation: 'modal', animationEnabled: true }} />
        <Stack.Screen name="GamerTournaments" component={GamerTournamentsScreen} />
        <Stack.Screen
          name="AIGameForge"
          component={TwinWorldGameEngine}
          options={{ presentation: 'fullScreenModal', animationEnabled: true }}
        />
        <Stack.Screen name="Owner" component={OwnerScreen} />
        <Stack.Screen name="PrivacySettings" component={PrivacySettingsScreen} />
        <Stack.Screen name="BlockedNodes" component={BlockedNodesScreen} />
        <Stack.Screen name="FrequencyNodes" component={FrequencyNodesScreen} />
        <Stack.Screen name="NeuralHandshake" component={NeuralHandshakeScreen} />
        <Stack.Screen name="CreatorStudio" component={StudioScreen} />
        <Stack.Screen name="BloggerProgram" component={BloggerProgramScreen} />
        <Stack.Screen name="BloggerDashboard" component={BloggerDashboardScreen} />
        <Stack.Screen name="StoryViewer" component={StoryViewerScreen} options={{ presentation: 'transparentModal', headerShown: false, animationEnabled: true, cardStyle: { backgroundColor: 'transparent' } }} />
        <Stack.Screen name="Wallet" component={WalletScreen} />
        <Stack.Screen name="AppleMusicLink" component={AppleMusicLinkScreen} options={{ presentation: 'fullScreenModal', animationEnabled: true }} />
        <Stack.Screen name="LegalViewer" component={LegalViewerScreen} />
        <Stack.Screen name="SystemsStatus" component={SystemsStatusScreen} />
        <Stack.Screen name="VideoDetail" component={VideoDetailScreen} />
        <Stack.Screen name="NeuralSecurity" component={NeuralSecurityScreen} />
        <Stack.Screen name="NeuralExchange" component={NeuralExchangeScreen} />
        <Stack.Screen name="ReferralGate" component={ReferralGateScreen} />
        <Stack.Screen name="StoryAI" component={StoryAIScreen} />
        <Stack.Screen name="CoinStore" component={CoinStoreScreen} />
        <Stack.Screen name="Coins" component={CoinsScreen} />
        <Stack.Screen name="WalletHistory" component={WalletHistoryScreen} />
        <Stack.Screen name="PostEdit" component={PostEditScreen} />
        <Stack.Screen name="Stage" component={StageScreen} options={{ presentation: 'fullScreenModal', animationEnabled: true }} />
        <Stack.Screen name="AITools" component={AIToolsScreen} options={{ presentation: 'fullScreenModal', animationEnabled: true }} />
        <Stack.Screen name="AISelfCreator" component={AISelfCreatorScreen} options={{ presentation: 'fullScreenModal', animationEnabled: true }} />
        <Stack.Screen name="KidMeAIVideo" component={KidMeScreen} options={{ presentation: 'fullScreenModal', animationEnabled: true }} />
        <Stack.Screen name="FutureYouGenerator" component={FutureYouGeneratorScreen} options={{ presentation: 'fullScreenModal', animationEnabled: true }} />
        <Stack.Screen name="TwinEmojis" component={TwinEmojisScreen} options={{ presentation: 'fullScreenModal', animationEnabled: true }} />
        <Stack.Screen name="GetVerified" component={GetVerifiedScreen} options={{ presentation: 'modal', animationEnabled: true }} />
        <Stack.Screen name="WealthLeaderboard" component={WealthLeaderboardScreen} />
        <Stack.Screen name="LikedVideos" component={LikedVideosScreen} />
        <Stack.Screen name="NodeList" component={NodeListScreen} />
        <Stack.Screen name="TwinCredit" component={CoinsScreen} />
        <Stack.Screen name="CloudGaming" component={CloudGamingScreen} />
        <Stack.Screen name="MoviePlayer" component={MoviePlayerScreen} options={{ presentation: 'fullScreenModal', animationEnabled: true }} />
        <Stack.Screen name="CloudRigWebView" component={CloudRigWebViewScreen} options={{ presentation: 'fullScreenModal', animationEnabled: true }} />
        <Stack.Screen name="OwnerHub" component={OwnerHubScreen} options={{ presentation: 'fullScreenModal', animationEnabled: true }} />
        <Stack.Screen name="TwinShort" component={TwinShortScreen} />
        <Stack.Screen name="TwinLiveCreatorProgram" component={TwinLiveCreatorProgramScreen} />
        <Stack.Screen name="ShortsCreatorsProgram" component={ShortsCreatorsProgramScreen} />
        <Stack.Screen name="TwinLive" component={TwinLiveScreen} options={{ presentation: 'fullScreenModal', animationEnabled: true, gestureEnabled: false }} />
      </Stack.Navigator>
    </View>
  );
};

import { useEconomicSetup } from '../hooks/useEconomicSetup';

const AppNavigator = () => {
  useEconomicSetup();
  const session = useAuthStore(state => state?.session);
  const loading = useAuthStore(state => state?.loading ?? false);
  const isOnboarded = useAuthStore(state => state?.isOnboarded);
  const isUpToDate = useAuthStore(state => state?.isUpToDate);
  const skipUpdate = useAuthStore(state => state?.skipUpdate);
  const profile = useAuthStore(state => state?.profile);
  const remoteConfig = useAuthStore(state => state?.remoteConfig);
  const subscribeToCalls = useCallStore(state => state?.subscribeToCalls);
  const fetchChats = useChatStore(state => state?.fetchChats);
  const subscribeToMessages = useChatStore(state => state?.subscribeToMessages);
  const subscribeToTyping = useChatStore(state => state?.subscribeToTyping);
  const subscribeToPresence = useChatStore(state => state?.subscribeToPresence);

  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const isOwner = session?.user?.id === '6c845bf5-cccf-4f3e-a155-8b8c60cab073' || profile?.username?.toLowerCase() === 'kendall';

  // Mandatory Gate: Only block if remoteConfig explicitly forces it AND we aren't skipping for this session
  // Also block if local isUpToDate is false, but allow v2.8.5 to bypass registry noise
  const isMandatoryUpdate = (remoteConfig?.forceUpdate || (!isUpToDate && SOFTWARE_VERSION.version !== '2.8.5')) && !skipUpdate;

  if (__DEV__) {
    console.log(`[Neural Gate] Parity Audit:`, { 
      client: SOFTWARE_VERSION.version, 
      upToDate: isUpToDate
    });
  }

  useEffect(() => {
    if (session?.user?.id) {
      const subscription = subscribeToCalls(session.user.id);
      return () => { subscription.unsubscribe(); };
    }
  }, [session?.user?.id]);

  useEffect(() => {
    if (!session?.user?.id) return;
    const userId = session.user.id;
    fetchChats(userId);
    const msgSub = subscribeToMessages(userId);
    const typingSub = subscribeToTyping(userId);
    const presenceCh = subscribeToPresence(userId);
    return () => {
      msgSub?.unsubscribe?.();
      typingSub?.unsubscribe?.();
      if (presenceCh) supabase.removeChannel(presenceCh);
    };
  }, [session?.user?.id]);

  useEffect(() => {
    const checkMaintenance = async () => {
      try {
        const { data } = await supabase.from('system_config').select('maintenance_mode, global_vibe').single();
        if (data) {
          setMaintenanceMode(data.maintenance_mode);
          if (data.global_vibe) {
            useThemeStore.setState({ vibeColor: data.global_vibe });
          }
        }
      } catch (e) {
        console.log('[Maintenance Check Failed]:', e);
      }
    };
    
    checkMaintenance();

    const channel = supabase
      .channel('system_config_changes')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'system_config' }, payload => {
        if (payload.new) {
          if (payload.new.maintenance_mode !== undefined) {
            setMaintenanceMode(payload.new.maintenance_mode);
          }
          if (payload.new.global_vibe) {
            useThemeStore.setState({ vibeColor: payload.new.global_vibe });
          }
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (loading) {
    return <StartupLoadingScreen />;
  }

  if (maintenanceMode && !isOwner) {
    return (
      <View style={{ flex: 1, backgroundColor: '#050816', justifyContent: 'center', alignItems: 'center', padding: 30 }}>
        <LinearGradient colors={['#FF3399', '#7B2FFF']} style={StyleSheet.absoluteFillObject} start={{x:0,y:0}} end={{x:1,y:1}} />
        <NeuralBlur intensity={60} tint="dark" style={StyleSheet.absoluteFillObject} />
        
        <Ionicons name="pulse" size={80} color="#00FFCC" style={{ marginBottom: 20 }} />
        <Text style={{ color: '#fff', fontSize: 24, fontWeight: '900', letterSpacing: 4, textAlign: 'center' }}>SYSTEM LOCKDOWN</Text>
        <Text style={{ color: '#00FFCC', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginTop: 10, textAlign: 'center' }}>NEURAL MATRIX UNDERGOING CALIBRATION</Text>
        <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12, fontWeight: '600', marginTop: 20, textAlign: 'center', lineHeight: 20 }}>
          The Twin World dimensional portal is currently undergoing scheduled optimization. Standard access is restricted.
        </Text>
      </View>
    );
  }

  if (isMandatoryUpdate) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="SoftwareUpdate" component={UpdateCommandCenterScreen} />
        <Stack.Screen name="SoftwareUpdateDetail" component={SoftwareUpdateDetailScreen} />
      </Stack.Navigator>
    );
  }

  if (!session) return <AuthStack />;

  if (!isOnboarded) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      </Stack.Navigator>
    );
  }

  return (
    <>
      <MainStack />
      <IncomingCallModal />
      <RadioMiniPlayer />
    </>
  );
};

const styles = StyleSheet.create({
  tabBarWrapperV2: { position: 'absolute', height: MAIN_TAB_BAR_HEIGHT, borderRadius: 35, overflow: 'visible', backgroundColor: 'transparent', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', zIndex: 100 },
  tabBarBlurV2: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5 },
  tabItemV2: { flex: 1, height: '100%', justifyContent: 'center', alignItems: 'center', zIndex: 2 },
  tabIconColumn: { alignItems: 'center', justifyContent: 'center' },
  tabLabel: {
    color: 'rgba(255,255,255,0.38)',
    fontSize: 7,
    fontWeight: '900',
    letterSpacing: 0.8,
    marginTop: 3,
  },
  slidingIndicatorV2: { position: 'absolute', height: 58, borderRadius: 29, zIndex: 1, padding: 4, top: 6 },
  pillGradient: { flex: 1, borderRadius: 21, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  navActiveDot: { width: 4, height: 4, borderRadius: 2, position: 'absolute', bottom: 6 },
  cameraHubContainer: { width: 54, height: 54, justifyContent: 'center', alignItems: 'center' },
  cameraHubGradient: { width: 52, height: 52, borderRadius: 26, justifyContent: 'center', alignItems: 'center', zIndex: 2, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.2)' },
  cameraHubGlow: { position: 'absolute', width: 60, height: 60, borderRadius: 30, backgroundColor: '#FF3399', opacity: 0.4, shadowColor: '#FF3399', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 1, shadowRadius: 20, zIndex: 1 },
  tabBadgeV2: { position: 'absolute', top: -6, right: -10, backgroundColor: '#FF3399', minWidth: 16, height: 16, borderRadius: 8, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4, borderWidth: 1.5, borderColor: '#000' },
  tabBadgeTextV2: { color: '#fff', fontSize: 8, fontWeight: '900' },
  avatar: { width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)' }
});

export default AppNavigator;
