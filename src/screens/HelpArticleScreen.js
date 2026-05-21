import i18n from '../i18n';
import React, { useState } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  ScrollView, 
  TouchableOpacity,
  Share,
  Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Markdown from 'react-native-markdown-display';
import { useTheme } from '../hooks/useTheme';
import { Spacing, Typography, BorderRadius } from '../utils/theme';
import { supabase } from '../utils/supabase';

const HelpArticleScreen = ({ route, navigation }) => {
  const { article } = route.params;
  const { colors, isDark } = useTheme();
  const [feedback, setFeedback] = useState(null);

  const handleFeedback = async (isHelpful) => {
    setFeedback(isHelpful);
    // In a real app, you'd send this to Supabase
    // await supabase.from('help_article_feedback').insert({ article_id: article.id, is_helpful: isHelpful });
    Alert.alert('Thank you!', 'Your feedback helps us improve Twin World for everyone.');
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Check out this help article from Twin World: ${article.title}\n\n${article.content.substring(0, 100)}...`,
        title: article.title
      });
    } catch (error) {
      console.error(error.message);
    }
  };

  const markdownStyles = {
    body: {
      color: colors.textPrimary,
      fontSize: 16,
      lineHeight: 24,
    },
    heading1: {
      color: colors.textPrimary,
      fontSize: 24,
      fontWeight: 'bold',
      marginVertical: 10,
    },
    heading2: {
      color: colors.textPrimary,
      fontSize: 20,
      fontWeight: 'bold',
      marginVertical: 8,
    },
    link: {
      color: colors.primary,
    },
    bullet_list: {
      color: colors.textPrimary,
    },
    ordered_list: {
      color: colors.textPrimary,
    },
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="close" size={28} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>{i18n.t('help_article')}</Text>
        <TouchableOpacity onPress={handleShare} style={styles.backButton}>
          <Ionicons name="share-outline" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>{article.title}</Text>
        
        <View style={styles.markdownContainer}>
          <Markdown style={markdownStyles}>
            {article.content}
          </Markdown>
        </View>

        <View style={[styles.feedbackSection, { borderTopColor: colors.border }]}>
          <Text style={[styles.feedbackTitle, { color: colors.textPrimary }]}>{i18n.t('was_this_helpful')}</Text>
          <View style={styles.feedbackButtons}>
            <TouchableOpacity 
              style={[
                styles.feedbackBtn, 
                { backgroundColor: colors.surface },
                feedback === true && { backgroundColor: colors.primary + '33', borderColor: colors.primary }
              ]}
              onPress={() => handleFeedback(true)}
            >
              <Ionicons name="thumbs-up-outline" size={20} color={feedback === true ? colors.primary : colors.textSecondary} />
              <Text style={[styles.feedbackBtnText, { color: feedback === true ? colors.primary : colors.textSecondary }]}>{i18n.t('yes')}</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[
                styles.feedbackBtn, 
                { backgroundColor: colors.surface },
                feedback === false && { backgroundColor: '#ff453a22', borderColor: '#ff453a' }
              ]}
              onPress={() => handleFeedback(false)}
            >
              <Ionicons name="thumbs-down-outline" size={20} color={feedback === false ? '#ff453a' : colors.textSecondary} />
              <Text style={[styles.feedbackBtnText, { color: feedback === false ? '#ff453a' : colors.textSecondary }]}>{i18n.t('no')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity 
          style={[styles.relatedCTA, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => navigation.goBack()}
        >
          <Text style={[styles.relatedText, { color: colors.textSecondary }]}>{i18n.t('still_need_help')}</Text>
          <Text style={[styles.relatedAction, { color: colors.primary }]}>{i18n.t('browse_more_articles')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    height: 60,
    borderBottomWidth: 0.5,
  },
  headerTitle: {
    fontSize: Typography.md,
    fontWeight: '600',
    flex: 1,
    textAlign: 'center',
  },
  backButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: Spacing.xl,
    paddingBottom: 60,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: Spacing.xl,
  },
  markdownContainer: {
    minHeight: 200,
  },
  feedbackSection: {
    marginTop: 40,
    paddingTop: 30,
    borderTopWidth: 0.5,
    alignItems: 'center',
  },
  feedbackTitle: {
    fontSize: Typography.md,
    fontWeight: '600',
    marginBottom: Spacing.lg,
  },
  feedbackButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  feedbackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  feedbackBtnText: {
    marginLeft: 8,
    fontWeight: '600',
  },
  relatedCTA: {
    marginTop: 40,
    padding: 20,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  relatedText: {
    fontSize: Typography.sm,
    marginBottom: 4,
  },
  relatedAction: {
    fontSize: Typography.md,
    fontWeight: 'bold',
  },
});

export default HelpArticleScreen;
