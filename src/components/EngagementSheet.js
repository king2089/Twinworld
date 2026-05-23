import i18n from '../i18n';
import React, { useEffect } from 'react';
import { DEFAULT_AVATAR } from '../constants/media';
import { 
  View, 
  StyleSheet, 
  Text, 
  TouchableOpacity, 
  TouchableWithoutFeedback,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
  Modal,
  Alert,
  useWindowDimensions,
  Share,
  Animated as RNAnimated
} from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withTiming 
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import NeuralMenuIcon from './NeuralMenuIcon';
import SafeAvatar from './SafeAvatar';
import * as Haptics from 'expo-haptics';
import { Colors, Spacing, Typography, BorderRadius } from '../utils/theme';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useVideoStore } from '../store/useVideoStore';
import { useWalletStore } from '../store/useWalletStore';
import { FEED_GIFTS } from '../config/coinPacks';
import { economicService } from '../services/economicService';
import { supabase } from '../utils/supabase';
import { useNavigation } from '@react-navigation/native';
import { COIN_PACKS } from '../config/coinPacks';
import { useStripe } from '@stripe/stripe-react-native';

const GIFTS = FEED_GIFTS;

const EngagementSheet = ({ visible, onClose, title, type, videoId, videoOwnerId, onCommentAdded }) => {
  const { width, height } = useWindowDimensions();
  const navigation = useNavigation();
  const { colors, isDark } = useTheme();
  const { user, profile } = useAuthStore();
  const coins = useWalletStore((s) => s?.coins ?? 0);
  const sendGift = useWalletStore((s) => s?.sendGift);
  const fetchWallet = useWalletStore((s) => s?.fetchWallet);
  const { purchaseCoins } = useWalletStore();
  const { fetchComments, addComment, deleteComment, updateComment, likeComment, unlikeComment, addReply, deleteVideo } = useVideoStore();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  
  const [comments, setComments] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [newComment, setNewComment] = React.useState('');
  const [isPosting, setIsPosting] = React.useState(false);
  const [editingId, setEditingId] = React.useState(null);
  const [editText, setEditText] = React.useState('');
  const [replyingTo, setReplyingTo] = React.useState(null);
  const [likedComments, setLikedComments] = React.useState(new Set());
  const [giftingLoading, setGiftingLoading] = React.useState(false);
  const [currentType, setCurrentType] = React.useState(type);

  const [animationGift, setAnimationGift] = React.useState(null);
  const scaleAnim = React.useRef(new RNAnimated.Value(0.3)).current;
  const pulseAnim = React.useRef(new RNAnimated.Value(0.8)).current;
  const fadeAnim = React.useRef(new RNAnimated.Value(1)).current;
  const floatAnim = React.useRef(new RNAnimated.Value(0)).current;
  const textFadeAnim = React.useRef(new RNAnimated.Value(0)).current;
  const textTranslateAnim = React.useRef(new RNAnimated.Value(10)).current;

  const triggerSentAnimation = (gift) => {
    setAnimationGift(gift);
    scaleAnim.setValue(0.3);
    pulseAnim.setValue(0.8);
    fadeAnim.setValue(1);
    floatAnim.setValue(0);
    textFadeAnim.setValue(0);
    textTranslateAnim.setValue(10);

    RNAnimated.parallel([
      RNAnimated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
      RNAnimated.timing(pulseAnim, {
        toValue: 1.6,
        duration: 1000,
        useNativeDriver: true,
      }),
      RNAnimated.timing(fadeAnim, {
        toValue: 0,
        duration: 1000,
        useNativeDriver: true,
      }),
      RNAnimated.timing(floatAnim, {
        toValue: -50,
        duration: 1200,
        useNativeDriver: true,
      }),
      RNAnimated.sequence([
        RNAnimated.delay(300),
        RNAnimated.parallel([
          RNAnimated.timing(textFadeAnim, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
          RNAnimated.timing(textTranslateAnim, {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
        ])
      ])
    ]).start(() => {
      setTimeout(() => {
        setAnimationGift(null);
        onClose();
      }, 800);
    });
  };

  useEffect(() => {
    setCurrentType(type);
  }, [type]);

  const handleMenuAction = async (action) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (action === 'delete') {
      Alert.alert(
        "Purge Vibe?",
        "This vibration will be permanently removed from the collective manifest. This action cannot be undone.",
        [
          { text: "Cancel", style: "cancel" },
          { 
            text: "Delete", 
            style: "destructive",
            onPress: async () => {
              const success = await deleteVideo(videoId, user.id);
              if (success) {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                onClose();
              } else {
                Alert.alert("Neural Drift", "Failed to purge the vibration. Please try again.");
              }
            }
          }
        ]
      );
    } else if (action === 'promote') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        "AI Broadcast Boost",
        "Twin AI will optimize this video for feed visibility. Boost range: 10,000 extra nodes. Confirm promotion?",
        [
          { text: "Cancel", style: "cancel" },
          { 
            text: "Boost Vibe", 
            onPress: () => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
              Alert.alert("Synergy Complete", "Your vibe has been boosted in the Discovery Feed!");
              onClose();
            }
          }
        ]
      );
    } else if (action === 'gift') {
      setCurrentType('gifts');
      if (user?.id) fetchWallet?.(user.id);
    }
  };

  const slideY = useSharedValue(height);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible && currentType === 'comments' && videoId) {
      loadComments();
      
      // 🚀 Neural Realtime Handshake: Subscribing to the collective vibration
      const channel = supabase
        .channel(`video-comments-${videoId}`)
        .on('postgres_changes', { 
          event: '*', 
          schema: 'public', 
          table: 'comments',
          filter: `video_id=eq.${videoId}`
        }, (payload) => {
          if (payload.eventType === 'INSERT') {
            // Neural Pulse: New vibration detected
            loadComments(); // Reload to get profile data
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          } else if (payload.eventType === 'DELETE') {
            setComments(prev => prev.filter(c => c.id !== payload.old.id));
          } else if (payload.eventType === 'UPDATE') {
            setComments(prev => prev.map(c => c.id === payload.new.id ? { ...c, ...payload.new } : c));
          }
        })
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
    
    if (visible && currentType === 'gifts' && user?.id) {
      fetchWallet(user.id);
    }
  }, [visible, videoId, currentType, type, user?.id, fetchWallet]);

  const attemptRecharge = async (pack) => {
    try {
      const rechargeResult = await economicService.recharge({
        userId: user.id,
        pack,
        purchaseCoins,
        stripe: { initPaymentSheet, presentPaymentSheet },
      });

      if (rechargeResult.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert('Recharge Successful', `You manifested ${pack.coins} Twin Coins!`);
      }
    } catch (e) {
      Alert.alert('Recharge Failed', e.message || 'Could not process payment inline.');
    }
  };

  const attemptRechargeAndSend = async (gift) => {
    const pack = COIN_PACKS.find(p => p.coins >= gift.price) || COIN_PACKS[0];

    try {
      const rechargeResult = await economicService.recharge({
        userId: user.id,
        pack,
        purchaseCoins,
        stripe: { initPaymentSheet, presentPaymentSheet },
      });

      if (rechargeResult.canceled) return;

      if (rechargeResult.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        handleSendGift(gift, true);
      }
    } catch (e) {
      Alert.alert('Recharge Failed', e.message || 'Could not process payment inline.');
    }
  };

  const goRecharge = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      'Quick Recharge',
      'Select a Twin Coin pack to recharge instantly without leaving the feed.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: `100 TC ($0.99)`, onPress: () => attemptRecharge(COIN_PACKS[0]) },
        { text: `500 TC ($4.99)`, onPress: () => attemptRecharge(COIN_PACKS[1]) },
      ]
    );
  };

  const handleSendGift = async (gift, isRetry = false) => {
    if (!user?.id || !videoOwnerId) return;

    try {
      setGiftingLoading(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      const result = await economicService.sendGift({
        senderId: user.id,
        receiverId: videoOwnerId,
        coinAmount: gift.price,
        giftName: gift.name,
        sendGiftFn: sendGift,
        currentCoins: coins,
      });

      if (result.needsRecharge) {
        const suggestedPack = COIN_PACKS.find(p => p.coins >= gift.price) || COIN_PACKS[0];
        Alert.alert(
          'Neural Balance Low',
          `You need Twin Coins to send this vibration. Quick recharge ${suggestedPack.coins} Coins for $${suggestedPack.price}?`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: `Buy for $${suggestedPack.price}`, onPress: () => attemptRechargeAndSend(gift) },
          ],
        );
        return;
      }

      if (!result.success) {
        throw new Error(result.error || 'Gift failed');
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (!isRetry) {
        triggerSentAnimation(gift);
      } else {
        onClose();
      }
    } catch (err) {
      console.error('Gifting error:', err);
      Alert.alert('Neural Failure', err.message || 'Failed to transmit gift.');
    } finally {
      setGiftingLoading(false);
    }
  };

  const handleShareAction = async (item) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    // Neural Referral Integration: Append sender ID for dimension tracking
    const refParam = user?.id ? `?ref=${user.id}` : '';
    const shareUrl = videoId 
      ? `https://twinmobile.tech/video/${videoId}${refParam}`
      : `https://twinmobile.tech/@${user?.user_metadata?.username || 'user'}${refParam}`;
    
    try {
      if (item.label === 'Delete Vibe') {
        Alert.alert(
          "Purge Vibe?",
          "This vibration will be permanently removed from the collective manifest. This action cannot be undone.",
          [
            { text: "Cancel", style: "cancel" },
            { 
              text: "Delete", 
              style: "destructive",
              onPress: async () => {
                const success = await deleteVideo(videoId, user.id);
                if (success) {
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  onClose();
                } else {
                  Alert.alert("Neural Drift", "Failed to purge the vibration. Please try again.");
                }
              }
            }
          ]
        );
        return;
      }

      if (item.label === 'Save') {
        const { saveVideo } = useVideoStore.getState();
        await saveVideo(videoId, user.id);
        onClose();
        return;
      }

      if (item.label === 'Copy Link') {
        // Handle Copy Link specifically if needed, but Share.share is fine too
      }
      
      const result = await Share.share({
        message: `Check this out on Twin World: ${shareUrl}`,
        url: shareUrl,
        title: 'Twin World'
      });
      if (result.action === Share.sharedAction) {
        const { shareVideo } = useVideoStore.getState();
        shareVideo(videoId, user?.id);
      }
      onClose();
    } catch (error) {
      console.error('Share failed:', error);
    }
  };

  const loadComments = async () => {
    setLoading(true);
    const data = await fetchComments(videoId);
    setComments(data || []);
    setLoading(false);
  };

  const handleAddComment = async () => {
    if (!newComment.trim() || !user || isPosting) return;
    
    setIsPosting(true);
    const commentText = newComment;
    
    const optimisticComment = {
      id: 'temp-' + Date.now().toString(),
      content: commentText,
      created_at: new Date().toISOString(),
      parent_id: replyingTo?.id || null,
      like_count: 0,
      profiles: {
        username: user.user_metadata?.username || user.email?.split('@')[0] || 'me',
        avatar_url: user.user_metadata?.avatar_url || null
      }
    };
    
    setComments(prev => [optimisticComment, ...prev]);
    setNewComment('');

    try {
      let savedComment;
      if (replyingTo) {
        savedComment = await addReply(videoId, user.id, replyingTo.id, commentText);
        setReplyingTo(null);
      } else {
        savedComment = await addComment(videoId, user.id, commentText);
      }

      if (savedComment) {
        setComments(prev => prev.map(c => c.id === optimisticComment.id ? savedComment : c));
        if (onCommentAdded) onCommentAdded();
        
        // 🚀 Neural Push Notification for Comments
        if (videoOwnerId && videoOwnerId !== user.id) {
          notificationService.sendPushNotification(
            videoOwnerId,
            'New Synergy Comment',
            `@${user.user_metadata?.username || user.email?.split('@')[0] || 'someone'} commented on your vibe`,
            { type: 'comment', videoId, actorId: user.id }
          ).catch(e => console.log('[Neural Link] Comment Push Error:', e));
        }
      } else {
        setComments(prev => prev.filter(c => c.id !== optimisticComment.id));
        Alert.alert('Error', 'Failed to synchronize vibration.');
      }
    } catch (err) {
      console.error('Comment error:', err);
      setComments(prev => prev.filter(c => c.id !== optimisticComment.id));
    } finally {
      setIsPosting(false);
    }
  };

  useEffect(() => {
    if (visible) {
      slideY.value = withSpring(0, { damping: 18, stiffness: 120 });
      backdropOpacity.value = withTiming(1, { duration: 300 });
    } else {
      slideY.value = withTiming(height, { duration: 300 });
      backdropOpacity.value = withTiming(0, { duration: 250 });
    }
  }, [visible, height]);

  const animatedBackdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value
  }));

  const animatedSheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: slideY.value }]
  }));

  const isWide = width > 600;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={StyleSheet.absoluteFill}>
        <TouchableWithoutFeedback onPress={onClose}>
          <Animated.View style={[styles.backdrop, animatedBackdropStyle]} />
        </TouchableWithoutFeedback>
        
        <Animated.View 
          style={[
            styles.sheetContainer, 
            animatedSheetStyle,
            { 
              width: isWide ? 500 : '100%',
              alignSelf: 'center',
              bottom: isWide ? 40 : 0,
              height: height * 0.65,
            }
          ]}
        >
          <BlurView intensity={isDark ? 80 : 60} tint={isDark ? "dark" : "light"} style={[styles.blur, { borderRadius: isWide ? 32 : 0, borderTopLeftRadius: 32, borderTopRightRadius: 32 }]}>
            <View style={[styles.header, { borderBottomColor: colors.border }]}>
              <View style={[styles.dragHandle, { backgroundColor: colors.textMuted + '44' }]} />
              <View style={styles.titleRow}>
                <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
                <TouchableOpacity onPress={onClose} style={[styles.closeButton, { backgroundColor: colors.surfaceElevated }]}>
                  <Ionicons name="close" size={18} color={colors.textPrimary} />
                </TouchableOpacity>
              </View>
            </View>

            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
               {currentType === 'comments' ? (
                 <View style={styles.flex}>
                   {loading ? (
                     <View style={styles.loadingContainer}><ActivityIndicator size="large" color={colors.primary} /></View>
                   ) : (
                     <ScrollView contentContainerStyle={styles.scrollContent}>
                       {comments.map((comment) => (
                         <View key={comment.id} style={styles.commentItem}>
                           <SafeAvatar 
                             uri={comment.profiles?.avatar_url || 
                                  comment.user?.avatar_url || 
                                  comment.avatar_url || 
                                  comment.profile_picture} 
                             style={styles.commentAvatarImage} 
                           />
                           <View style={styles.commentBody}>
                             <View style={styles.commentHeader}>
                               <Text style={[styles.commentUser, { color: colors.textPrimary }]}>{comment.profiles?.username}</Text>
                               <Text style={styles.commentTime}>{new Date(comment.created_at).toLocaleDateString()}</Text>
                             </View>
                             <Text style={[styles.commentText, { color: colors.textSecondary }]}>{comment.content}</Text>
                           </View>
                         </View>
                       ))}
                     </ScrollView>
                   )}
                   <View style={[styles.inputWrapper, { borderTopColor: colors.border, backgroundColor: isDark ? '#050505' : '#fff' }]}>
                     <View style={[styles.inputContainer, { backgroundColor: colors.surfaceElevated }]}>
                       <TextInput style={[styles.input, { color: colors.textPrimary }]} placeholder="Add a vibration..." placeholderTextColor={colors.textMuted} value={newComment} onChangeText={setNewComment} multiline />
                       <TouchableOpacity style={[styles.sendButton, { backgroundColor: colors.primary }]} onPress={handleAddComment} disabled={isPosting}>
                         <Ionicons name="arrow-up" size={20} color="#fff" />
                       </TouchableOpacity>
                     </View>
                   </View>
                 </View>
               ) : currentType === 'gifts' ? (
                 <View style={styles.flex}>
                   <View style={styles.giftHeader}>
                     <Text style={[styles.balanceLabel, { color: colors.textMuted }]}>{i18n.t('your_balance')}</Text>
                     <Text style={[styles.balanceValue, { color: '#00CCFF' }]}>{coins.toLocaleString()} TC</Text>
                   </View>
                   <ScrollView contentContainerStyle={styles.giftScroll}>
                     <View style={styles.giftGrid}>
                       {GIFTS.map((gift) => (
                         <TouchableOpacity key={gift.id} style={[styles.giftItem, { borderColor: gift.color + '33', width: (width - 70) / 3 }]} onPress={() => handleSendGift(gift)} disabled={giftingLoading}>
                           <LinearGradient colors={[gift.color + '22', gift.color + '11']} style={styles.giftIconContainer}>
                             <MaterialCommunityIcons name={gift.icon} size={32} color={gift.color} />
                           </LinearGradient>
                           <Text style={[styles.giftName, { color: '#fff' }]}>{gift.name}</Text>
                           <View style={styles.giftPriceRow}>
                             <Ionicons name="flash" size={12} color="#FFCC00" /><Text style={styles.giftPrice}>{gift.price} TC</Text>
                           </View>
                         </TouchableOpacity>
                       ))}
                     </View>
                   </ScrollView>
                   <TouchableOpacity style={styles.rechargeBtn} onPress={goRecharge}>
                     <Text style={styles.rechargeBtnText}>{i18n.t('recharge_wallet')}</Text>
                   </TouchableOpacity>
                 </View>
               ) : currentType === 'more_menu' ? (
                 <View style={styles.menuContainer}>
                   {[
                     ...(user?.id === videoOwnerId ? [{ 
                       name: 'trash-can-outline', 
                       label: 'Delete Vibe', 
                       color: '#FF3333', 
                       desc: 'Permanently remove from feed',
                       action: 'delete' 
                     }] : []),
                     { 
                       name: 'rocket-launch-outline', 
                       label: 'AI Promote Boost', 
                       color: '#00CCFF', 
                       desc: 'Boost visibility via Twin AI algorithm',
                       action: 'promote' 
                     },
                     { 
                       name: 'gift', 
                       label: 'Send Gift', 
                       color: '#FFCC00', 
                       desc: 'Support this creator with Twin Credits',
                       action: 'gift' 
                     }
                   ].map((item, index) => (
                     <TouchableOpacity 
                       key={index} 
                       style={[styles.menuOption, { backgroundColor: colors.surfaceElevated }]}
                       onPress={() => handleMenuAction(item.action)}
                     >
                       <LinearGradient colors={[item.color + '22', item.color + '05']} style={styles.menuIconContainer}>
                         <MaterialCommunityIcons name={item.name} size={24} color={item.color} />
                       </LinearGradient>
                       <View style={styles.menuOptionText}>
                         <Text style={[styles.menuOptionLabel, { color: '#fff' }]}>{item.label}</Text>
                         <Text style={[styles.menuOptionDesc, { color: colors.textMuted }]}>{item.desc}</Text>
                       </View>
                       <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                     </TouchableOpacity>
                   ))}
                 </View>
               ) : (
                 <ScrollView contentContainerStyle={styles.shareContent}>
                   <View style={styles.shareGrid}>
                     {[
                       { name: 'whatsapp', label: 'WhatsApp', color: '#25D366' },
                       { name: 'instagram', label: 'Story', color: '#E1306C' },
                       { name: 'send-circle-outline', label: 'Message', color: colors.primary },
                       { name: 'link-variant', label: 'Copy Link', color: colors.textPrimary },
                       ...(user?.id === videoOwnerId ? [{ name: 'trash-can-outline', label: 'Delete Vibe', color: '#FF3B30' }] : []),
                       { name: 'shield-star-outline', label: 'Save', color: '#34C759' },
                       { name: 'dots-horizontal-circle-outline', label: 'More', color: colors.textMuted },
                     ].map((item, index) => (
                       <TouchableOpacity 
                         key={index} 
                         style={[styles.shareOption, { width: (width - 96) / 3 }]}
                         onPress={() => handleShareAction(item)}
                       >
                         <LinearGradient colors={[item.color + '22', item.color + '11']} style={styles.shareIcon}>
                           {item.label === 'More' ? <NeuralMenuIcon size={24} color={item.color} /> : <MaterialCommunityIcons name={item.name} size={24} color={item.color} />}
                         </LinearGradient>
                         <Text style={[styles.shareLabel, { color: colors.textSecondary }]}>{item.label}</Text>
                       </TouchableOpacity>
                     ))}
                   </View>
                 </ScrollView>
               )}
             </KeyboardAvoidingView>
          </BlurView>
        </Animated.View>
      </View>
      {animationGift && (
        <View style={styles.animationOverlay}>
          <BlurView intensity={90} tint="dark" style={styles.animationBlur}>
            <View style={styles.animationContent}>
              <RNAnimated.View style={[styles.glowRing, { transform: [{ scale: pulseAnim }], opacity: fadeAnim }]} />
              
              <RNAnimated.View style={[styles.animatedIconBox, { transform: [{ translateY: floatAnim }, { scale: scaleAnim }] }]}>
                <LinearGradient colors={[animationGift.color + '55', animationGift.color + '22']} style={styles.animatedIconGradient}>
                  <MaterialCommunityIcons name={animationGift.icon} size={64} color={animationGift.color} />
                </LinearGradient>
              </RNAnimated.View>

              <RNAnimated.View style={{ opacity: textFadeAnim, transform: [{ translateY: textTranslateAnim }] }}>
                <Text style={styles.successTitle}>TRANSMITTED!</Text>
                <Text style={styles.successSubtitle}>
                  {animationGift.name} ({animationGift.price} TC)
                </Text>
              </RNAnimated.View>
            </View>
          </BlurView>
        </View>
      )}
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheetContainer: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' },
  blur: { flex: 1, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  header: { alignItems: 'center', paddingTop: 12, paddingBottom: 16, borderBottomWidth: 1 },
  dragHandle: { width: 36, height: 4, borderRadius: 2, marginBottom: 16 },
  titleRow: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20 },
  title: { fontSize: 16, fontWeight: '900', letterSpacing: 2 },
  closeButton: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { padding: 20 },
  commentItem: { flexDirection: 'row', marginBottom: 20 },
  commentAvatar: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  commentAvatarImage: { width: 40, height: 40, borderRadius: 20, marginRight: 12, backgroundColor: '#111' },
  avatarInitial: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  commentBody: { flex: 1 },
  commentHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  commentUser: { fontWeight: 'bold', fontSize: 14 },
  commentTime: { color: 'rgba(255,255,255,0.3)', fontSize: 11 },
  commentText: { fontSize: 14, lineHeight: 20 },
  inputWrapper: { padding: 20, borderTopWidth: 1 },
  inputContainer: { flexDirection: 'row', alignItems: 'center', borderRadius: 24, paddingLeft: 16, paddingRight: 4, paddingVertical: 4 },
  input: { flex: 1, minHeight: 40, paddingRight: 10 },
  sendButton: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  giftHeader: { padding: 20, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  balanceLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 8 },
  balanceValue: { fontSize: 32, fontWeight: '900' },
  giftScroll: { padding: 20 },
  giftGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 15, justifyContent: 'center' },
  giftItem: { alignItems: 'center', padding: 12, borderRadius: 20, borderWidth: 1, backgroundColor: 'rgba(255,255,255,0.03)' },
  giftIconContainer: { width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  giftName: { fontSize: 11, fontWeight: 'bold', textAlign: 'center', marginBottom: 4 },
  giftPriceRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  giftPrice: { color: '#FFCC00', fontSize: 12, fontWeight: 'bold' },
  rechargeBtn: { margin: 20, height: 56, borderRadius: 28, backgroundColor: '#00CCFF', justifyContent: 'center', alignItems: 'center' },
  rechargeBtnText: { color: '#000', fontWeight: '900', letterSpacing: 2 },
  shareContent: { padding: 24 },
  shareGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 24, justifyContent: 'center' },
  shareOption: { alignItems: 'center' },
  shareIcon: { width: 64, height: 64, borderRadius: 32, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  shareLabel: { fontSize: 12, fontWeight: '600' },
  menuContainer: { padding: 20, gap: 16 },
  menuOption: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  menuIconContainer: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  menuOptionText: { flex: 1 },
  menuOptionLabel: { fontSize: 15, fontWeight: '900', letterSpacing: 0.5, marginBottom: 4 },
  menuOptionDesc: { fontSize: 12, opacity: 0.8 },
  animationOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  animationBlur: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  animationContent: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  glowRing: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  animatedIconBox: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 15,
    elevation: 8,
  },
  animatedIconGradient: {
    width: '100%',
    height: '100%',
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  successTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 3,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  successSubtitle: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 8,
  },
});

export default EngagementSheet;
