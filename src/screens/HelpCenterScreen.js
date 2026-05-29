import i18n from '../i18n';
import React, { useState, useRef, useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  ScrollView, 
  TouchableOpacity, 
  TextInput,
  ActivityIndicator,
  Image,
  Dimensions,
  Animated,
  StatusBar,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useTheme } from '../hooks/useTheme';
import { Spacing, Typography, BorderRadius } from '../utils/theme';
import { supabase } from '../utils/supabase';
import * as Haptics from 'expo-haptics';

const { width } = Dimensions.get('window');


const CategoryCard = ({ item, isSelected, onPress }) => {
  return (
    <TouchableOpacity 
      style={[
        styles.categoryCard, 
        { 
          backgroundColor: isSelected ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)',
          borderColor: isSelected ? '#00CCFF' : 'rgba(255,255,255,0.05)'
        }
      ]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={[styles.categoryIcon, { backgroundColor: isSelected ? '#00CCFF22' : 'rgba(255,255,255,0.05)' }]}>
        <MaterialCommunityIcons name={item.icon} size={24} color={isSelected ? '#00CCFF' : 'rgba(255,255,255,0.4)'} />
      </View>
      <Text style={[styles.categoryTitle, { color: isSelected ? '#fff' : 'rgba(255,255,255,0.6)' }]}>{item.title}</Text>
    </TouchableOpacity>
  );
};

const HelpCenterScreen = ({ navigation }) => {
  const { colors, isDark } = useTheme();
  const [search, setSearch] = useState('');
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState(null);
  
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  const categories = [
    { id: 'monetization', icon: 'wallet-outline', title: 'Monetization' },
    { id: 'collabs', icon: 'account-group-outline', title: 'Collaborations' },
    { id: 'identity', icon: 'fingerprint', title: 'Artist Identity' },
    { id: 'security', icon: 'shield-check-outline', title: 'Neural Security' },
  ];

  const trending = Platform.OS === 'ios' 
    ? ["Big Payout Logic", "Apple Music Sync", "Blogger Multiplier", "Creative Nodes"]
    : ["Big Payout Logic", "Blogger Multiplier", "Creative Nodes", "Neural Synthesis"];

  useEffect(() => {
    fetchArticles();
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 800, useNativeDriver: true })
    ]).start();
  }, []);

  const fetchArticles = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('help_center_articles')
        .select('*')
        .eq('is_published', true)
        .order('sort_order', { ascending: true });

      if (error) throw error;
      setArticles(data || []);
    } catch (e) {
      console.error('Fetch failed', e);
    } finally {
      setLoading(false);
    }
  };

  const filteredArticles = articles.filter((a) => {
    const title = (a?.title || '').toLowerCase();
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || title.includes(query);
    const matchesCategory = selectedCategory ? a?.category === selectedCategory : true;
    return matchesSearch && matchesCategory;
  });

  const selectedCategoryMeta = selectedCategory
    ? categories.find((c) => c.id === selectedCategory)
    : null;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={['#000', '#0a0a0a', '#000']}
        style={StyleSheet.absoluteFill}
      />
      
      {/* Atmosphere Glow */}
      <View style={[styles.atmosphere, { backgroundColor: '#00CCFF', top: -100, left: -100, opacity: 0.15 }]} />
      <View style={[styles.atmosphere, { backgroundColor: '#FF3399', bottom: -100, right: -100, opacity: 0.15 }]} />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <BlurView intensity={20} tint="dark" style={styles.backBlur}>
              <Ionicons name="chevron-back" size={24} color="#fff" />
            </BlurView>
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>{i18n.t('support_hub')}</Text>
            <View style={styles.statusRow}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText}>{i18n.t('twinworld_network_stable')}</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.headerAction}>
            <Ionicons name="notifications-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
            
            {/* Neural Search */}
            <View style={styles.searchContainer}>
              <LinearGradient
                colors={['#00CCFF', '#FF3399']}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 0}}
                style={styles.searchGradient}
              >
                <View style={styles.searchInner}>
                  <Ionicons name="search" size={20} color="rgba(255,255,255,0.6)" />
                  <TextInput
                    placeholder="Search neural archives..."
                    placeholderTextColor="rgba(255,255,255,0.4)"
                    style={styles.searchInput}
                    value={search}
                    onChangeText={setSearch}
                  />
                  {search.length > 0 && (
                    <TouchableOpacity onPress={() => setSearch('')}>
                      <Ionicons name="close-circle" size={18} color="rgba(255,255,255,0.4)" />
                    </TouchableOpacity>
                  )}
                </View>
              </LinearGradient>
            </View>

            {/* Trending */}
            <View style={styles.trendingSection}>
              <Text style={styles.sectionHeader}>{i18n.t('trending_pulses')}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.trendingScroll}>
                {trending.map((topic, i) => (
                  <TouchableOpacity 
                    key={i} 
                    style={styles.trendingPill}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setSearch(topic);
                    }}
                  >
                    <Ionicons name="flash-outline" size={14} color="#FF3399" />
                    <Text style={styles.trendingText}>{topic}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Category Grid */}
            <Text style={styles.sectionHeader}>{i18n.t('categories')}</Text>
            <View style={styles.categoryGrid}>
              {categories.map((cat) => (
                <CategoryCard 
                  key={cat.id} 
                  item={cat} 
                  isSelected={selectedCategory === cat.id}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    setSelectedCategory(cat.id === selectedCategory ? null : cat.id);
                  }}
                />
              ))}
            </View>

            {/* AI Assistant Section */}
            <TouchableOpacity 
              style={styles.aiCard}
              onPress={() => navigation.navigate('TwinAI', { mode: 'support' })}
            >
              <LinearGradient
                colors={['rgba(0, 204, 255, 0.1)', 'rgba(255, 51, 153, 0.1)']}
                style={styles.aiGradient}
              >
                <View style={styles.aiAvatarContainer}>
                  <Image source={require('../assets/twinworldlogo.png')} style={styles.aiAvatar} />
                  <View style={styles.aiPulse} />
                </View>
                <View style={styles.aiContent}>
                  <Text style={styles.aiTitle}>{i18n.t('twin_ai_support')}</Text>
                  <Text style={styles.aiDesc}>{i18n.t('synchronize_your_frequency_with_our_sent')}</Text>
                </View>
                <Ionicons name="chevron-forward" size={24} color="#00CCFF" />
              </LinearGradient>
            </TouchableOpacity>

            {/* Articles */}
            <Text style={styles.sectionHeader}>
              {selectedCategoryMeta ? `${selectedCategoryMeta.title} ARCHIVES` : 'POPULAR QUESTIONS'}
            </Text>
            <View style={styles.articleList}>
              {loading ? (
                <ActivityIndicator color="#00CCFF" style={{ marginTop: 20 }} />
              ) : filteredArticles.length === 0 ? (
                <Text style={styles.emptyArticles}>
                  {search.trim()
                    ? 'No articles match your search.'
                    : 'No articles in this category yet.'}
                </Text>
              ) : (
                filteredArticles.map((article) => {
                  const preview = typeof article?.content === 'string'
                    ? article.content
                    : '';
                  return (
                    <TouchableOpacity 
                      key={article.id} 
                      style={styles.articleItem}
                      onPress={() => navigation.navigate('HelpArticle', { article })}
                    >
                      {Platform.OS === 'android' ? (
                        <View style={[styles.articleBlur, styles.articleBlurSolid]}>
                          <View style={styles.articleInfo}>
                            <Text style={styles.articleTitle}>{article.title || 'Untitled'}</Text>
                            <Text style={styles.articlePreview} numberOfLines={1}>
                              {preview ? `${preview.slice(0, 60)}…` : 'Open to read'}
                            </Text>
                          </View>
                          <Ionicons name="arrow-forward-circle-outline" size={24} color="rgba(255,255,255,0.2)" />
                        </View>
                      ) : (
                        <BlurView intensity={10} tint="dark" style={styles.articleBlur}>
                          <View style={styles.articleInfo}>
                            <Text style={styles.articleTitle}>{article.title || 'Untitled'}</Text>
                            <Text style={styles.articlePreview} numberOfLines={1}>
                              {preview ? `${preview.slice(0, 60)}…` : 'Open to read'}
                            </Text>
                          </View>
                          <Ionicons name="arrow-forward-circle-outline" size={24} color="rgba(255,255,255,0.2)" />
                        </BlurView>
                      )}
                    </TouchableOpacity>
                  );
                })
              )}
            </View>

          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  safeArea: { flex: 1 },
  atmosphere: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  backButton: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden' },
  backBlur: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerTitleContainer: { alignItems: 'center' },
  headerTitle: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 6 },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#00FF99' },
  statusText: { color: 'rgba(255,255,255,0.4)', fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  headerAction: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { padding: 24, paddingBottom: 60 },
  searchContainer: { marginBottom: 32 },
  searchGradient: { padding: 1.5, borderRadius: 20 },
  searchInner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0a0a0a',
    borderRadius: 19,
    paddingHorizontal: 16,
    height: 54,
  },
  searchInput: { flex: 1, marginLeft: 12, color: '#fff', fontSize: 16 },
  trendingSection: { marginBottom: 32 },
  sectionHeader: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 16 },
  trendingScroll: { flexDirection: 'row' },
  trendingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginRight: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  trendingText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 32 },
  categoryCard: {
    width: (width - 60) / 2,
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
  },
  categoryIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  categoryTitle: { fontSize: 12, fontWeight: '800', textAlign: 'center' },
  aiCard: { borderRadius: 24, overflow: 'hidden', marginBottom: 32, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  aiGradient: { flexDirection: 'row', alignItems: 'center', padding: 20 },
  aiAvatarContainer: { width: 60, height: 60, borderRadius: 30, overflow: 'hidden', borderWidth: 1, borderColor: '#00CCFF' },
  aiAvatar: { width: '100%', height: '100%' },
  aiPulse: {
    position: 'absolute',
    ...StyleSheet.absoluteFillObject,
    borderRadius: 30,
    backgroundColor: '#00FF99',
    opacity: 0.2,
  },
  aiContent: { flex: 1, marginLeft: 16 },
  aiTitle: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 1 },
  aiDesc: { color: 'rgba(255,255,255,0.5)', fontSize: 11, lineHeight: 16, marginTop: 4 },
  articleList: { gap: 12, marginBottom: 40 },
  articleItem: { borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  articleBlur: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  articleBlurSolid: { backgroundColor: 'rgba(0,0,0,0.45)' },
  articleInfo: { flex: 1, marginRight: 12 },
  articleTitle: { color: '#fff', fontSize: 15, fontWeight: '700' },
  articlePreview: { color: 'rgba(255,255,255,0.4)', fontSize: 12, marginTop: 4 },
  emptyArticles: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 24,
    lineHeight: 20,
  },
  supportBtn: { borderRadius: 20, overflow: 'hidden' },
  supportBtnGradient: { height: 60, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12 },
  supportBtnText: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 1 },
});

export default HelpCenterScreen;
