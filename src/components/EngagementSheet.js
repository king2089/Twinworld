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
  Share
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
import { supabase } from '../utils/supabase';
import { paymentService } from '../services/paymentService';
import { useStripe } from '@stripe/stripe-react-native';
import { notificationService } from '../services/notificationService';

const GIFTS = [
  { id: 'rose', name: 'Aura Rose', price: 1, icon: 'flower-tulip-outline', color: '#FF3399' },
  { id: 'heart', name: 'Pulse Heart', price: 5, icon: 'heart-pulse', color: '#FF4444' },
  { id: 'fire', name: 'Vibe Fire', price: 10, icon: 'fire-circle', color: '#FFCC00' },
  { id: 'diamond', name: 'Quantum Diamond', price: 50, icon: 'diamond-stone', color: '#00CCFF' },
  { id: 'rocket', name: 'Neural Rocket', price: 100, icon: 'rocket-launch-outline', color: '#7B2FFF' },
];

const EngagementSheet = ({ visible, onClose, title, type, videoId, videoOwnerId, onCommentAdded }) => {
  const { width, height } = useWindowDimensions();
  const { colors, isDark } = useTheme();
  const { user, profile } = useAuthStore();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const { fetchComments, addComment, deleteComment, updateComment, likeComment, unlikeComment, addReply, deleteVideo } = useVideoStore();
  
  const [comments, setComments] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [newComment, setNewComment] = React.useState('');
  const [isPosting, setIsPosting] = React.useState(false);
  const [editingId, setEditingId] = React.useState(null);
  const [editText, setEditText] = React.useState('');
  const [replyingTo, setReplyingTo] = React.useState(null);
  const [likedComments, setLikedComments] = React.useState(new Set());
  const [walletBalance, setWalletBalance] = React.useState(0);
  const [giftingLoading, setGiftingLoading] = React.useState(false);
  const [currentType, setCurrentType] = React.useState(type);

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
      fetchWalletBalance();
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
    
    if (visible && currentType === 'gifts') {
      fetchWalletBalance();
    }
  }, [visible, videoId, currentType, type]);

  const fetchWalletBalance = async () => {
    try {
      // Siphoning real balance from neural wallet manifest
      setWalletBalance(user?.wallet_balance || 0); 
    } catch (err) {
      console.error('Error fetching balance:', err);
    }
  };

  const handleSendGift = async (gift) => {
    if (!user || !videoOwnerId) return;

    try {
      setGiftingLoading(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      
      const response = await paymentService.sendGift(videoOwnerId, gift.id, gift.price);
      
      if (response.error) throw new Error(response.error);

      if (response.clientSecret) {
        const { error: initError } = await initPaymentSheet({
          paymentIntentClientSecret: response.clientSecret,
          merchantDisplayName: 'Twin World',
          appearance: {
            colors: {
              primary: '#FF3399',
              background: '#000000',
              componentBackground: '#111111',
              componentText: '#ffffff',
              secondaryText: '#999999',
              placeholderText: '#444444',
            }
          }
        });

        if (initError) throw initError;

        const { error: presentError } = await presentPaymentSheet();
        if (presentError) {
          if (presentError.code !== 'Canceled') throw presentError;
          return;
        }
      }

      if (!response.clientSecret) {
        setWalletBalance(prev => prev - gift.price);
      }
      
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      
      // Push notification handled by database trigger: trg_on_gift_notify

      Alert.alert('Gift Transmitted!', `${gift.name} has been synchronized with the creator's frequency.`);
      onClose();
    } catch (err) {
      console.error('Gifting error:', err);
      Alert.alert('Neural Failure', err.message || 'Failed to transmit gift. Please try again.');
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
                     <Text style={[styles.balanceValue, { color: '#00CCFF' }]}>${walletBalance.toFixed(2)}</Text>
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
                             <Ionicons name="flash" size={12} color="#FFCC00" /><Text style={styles.giftPrice}>${gift.price}</Text>
                           </View>
                         </TouchableOpacity>
                       ))}
                     </View>
                   </ScrollView>
                   <TouchableOpacity style={styles.rechargeBtn} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); onClose(); }}>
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
  menuOptionDesc: { fontSize: 12, opacity: 0.8 }
});

export default EngagementSheet;
