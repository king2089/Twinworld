import i18n from '../i18n';
import React, { useEffect } from 'react';
import { 
  View, 
  ScrollView, 
  TouchableOpacity, 
  Text, 
  Image, 
  StyleSheet, 
  Dimensions 
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoStore } from '../store/useVideoStore';
import { useAuthStore } from '../store/useAuthStore';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

const NeuralStoryBar = ({ navigation }) => {
  const { user, profile } = useAuthStore();
  const { followingStories, fetchFollowingStories, isUploading, uploadProgress } = useVideoStore();

  useEffect(() => {
    if (user?.id) {
      fetchFollowingStories(user.id);
    }
  }, [user?.id]);

  const handlePress = (userStories) => {
    const segments = userStories.segments || userStories.stories || [];
    if (!segments.length) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    navigation.navigate('StoryViewer', {
      stories: segments,
      initialStoryId: segments[0].id,
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>THE <Text style={{ color: '#00FF66' }}>{i18n.t('green')}</Text></Text>
        <View style={styles.liveBadge}>
           <View style={styles.liveDot} />
           <Text style={styles.liveText}>{i18n.t('neural')}</Text>
        </View>
      </View>
      
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Current User: Add Story Node */}
        <TouchableOpacity 
          style={styles.storyItem}
          onPress={() => navigation.navigate('Camera')}
          disabled={isUploading}
        >
          <View style={styles.avatarWrapper}>
             {isUploading ? (
               <View style={[styles.addRing, { borderColor: 'transparent', overflow: 'hidden' }]}>
                 <LinearGradient
                  colors={['#00CCFF', '#FF3399']}
                  style={[StyleSheet.absoluteFill, { width: `${uploadProgress}%` }]}
                  start={{x: 0, y: 0}}
                  end={{x: 1, y: 0}}
                 />
               </View>
             ) : (
               <LinearGradient
                colors={['#00FF66', '#009933']}
                style={styles.addRing}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 1}}
               />
             )}
             <View style={styles.avatarContainer}>
               <Image 
                 source={{ uri: profile?.avatar_url || user?.user_metadata?.avatar_url || 'https://via.placeholder.com/150' }} 
                 style={[styles.avatar, isUploading && { opacity: 0.5 }]} 
               />
               {!isUploading && (
                 <View style={styles.addOverlay}>
                    <Ionicons name="add" size={16} color="#fff" />
                 </View>
               )}
               {isUploading && (
                 <View style={styles.uploadOverlay}>
                    <Text style={styles.uploadText}>{Math.round(uploadProgress)}%</Text>
                 </View>
               )}
             </View>
          </View>
          <Text style={styles.username}>{isUploading ? i18n.t('manifesting') : i18n.t('add_story')}</Text>
        </TouchableOpacity>

        {followingStories.map((item, index) => (
          <TouchableOpacity 
            key={item.user_id} 
            style={styles.storyItem}
            onPress={() => handlePress(item)}
          >
            <View style={styles.avatarWrapper}>
               <LinearGradient
                colors={item.allSeen ? ['#333', '#333'] : ['#00FF66', '#00CCFF']}
                style={styles.ring}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 1}}
               />
               <View style={styles.avatarContainer}>
                 <Image 
                   source={{ uri: item.avatar_url || 'https://via.placeholder.com/150' }} 
                   style={styles.avatar} 
                 />
               </View>
            </View>
            <Text style={[styles.username, { color: item.allSeen ? 'rgba(255,255,255,0.4)' : '#fff' }]} numberOfLines={1}>
              {item.username}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: 15,
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 15,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 255, 102, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#00FF66',
    shadowColor: '#00FF66',
    shadowRadius: 5,
    shadowOpacity: 1,
  },
  liveText: {
    color: '#00FF66',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  scrollContent: {
    paddingHorizontal: 15,
    alignItems: 'center',
  },
  storyItem: {
    alignItems: 'center',
    marginRight: 18,
    width: 72,
  },
  avatarWrapper: {
    width: 68,
    height: 68,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  ring: {
    position: 'absolute',
    width: 68,
    height: 68,
    borderRadius: 30, // Stylized squircle/rounded
    opacity: 0.8,
  },
  addRing: {
    position: 'absolute',
    width: 68,
    height: 68,
    borderRadius: 30,
    opacity: 0.3,
    borderWidth: 1,
    borderColor: '#00FF66',
    borderStyle: 'dashed',
  },
  avatarContainer: {
    width: 60,
    height: 60,
    borderRadius: 26,
    backgroundColor: '#000',
    padding: 2,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 24,
  },
  addOverlay: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    left: 0,
    top: 0,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  username: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    textAlign: 'center',
    color: 'rgba(255,255,255,0.6)',
  },
  uploadOverlay: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0, top: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  uploadText: {
    color: '#00CCFF',
    fontSize: 14,
    fontWeight: '900',
  }
});

export default NeuralStoryBar;
