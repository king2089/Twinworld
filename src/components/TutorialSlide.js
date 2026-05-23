import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const TutorialSlide = ({ tutorial, compact = false }) => {
  if (!tutorial) return null;

  const heroSize = compact ? 72 : 100;
  const iconSize = compact ? 36 : 48;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.content, compact && styles.contentCompact]}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.heroRing, { borderColor: tutorial.borderColor, shadowColor: tutorial.iconColor, width: heroSize, height: heroSize, borderRadius: heroSize / 2 }]}>
        <LinearGradient
          colors={[tutorial.borderColor + '44', 'transparent']}
          style={StyleSheet.absoluteFill}
        />
        <Ionicons name={tutorial.icon} size={iconSize} color={tutorial.iconColor} />
      </View>

      <Text style={[styles.title, compact && styles.titleCompact]}>{tutorial.title}</Text>
      <Text style={styles.subtitle}>{tutorial.subtitle}</Text>
      <Text style={styles.desc}>{tutorial.desc}</Text>

      <View style={[styles.bulletBox, { borderColor: tutorial.borderColor + '55' }]}>
        {(tutorial.bullets || []).map((line, i) => (
          <View key={i} style={styles.bulletRow}>
            <View style={[styles.bulletDot, { backgroundColor: tutorial.iconColor }]} />
            <Text style={styles.bulletText}>{line}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingHorizontal: 28, paddingTop: 24, paddingBottom: 32, alignItems: 'center' },
  contentCompact: { paddingTop: 16, paddingBottom: 20 },
  heroRing: {
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 2,
    backgroundColor: 'rgba(0,0,0,0.35)',
    shadowOpacity: 0.9,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 0 },
  },
  title: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 2,
    textAlign: 'center',
    marginBottom: 4,
  },
  titleCompact: { fontSize: 20 },
  subtitle: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 3,
    textAlign: 'center',
    marginBottom: 12,
  },
  desc: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 20,
  },
  bulletBox: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.25)',
    padding: 16,
    gap: 10,
  },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  bulletDot: { width: 6, height: 6, borderRadius: 3, marginTop: 6 },
  bulletText: {
    flex: 1,
    color: 'rgba(255,255,255,0.88)',
    fontSize: 13,
    lineHeight: 19,
  },
});

export default TutorialSlide;
