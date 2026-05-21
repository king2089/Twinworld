// Mock data for Twin World 2.0 - TikTok-like feed
// High-quality seed videos for initial experience
export const SEED_VIDEOS = [
  {
    id: 's1',
    uri: 'https://assets.mixkit.co/videos/preview/mixkit-girl-in-neon-lighting-in-the-city-at-night-21210-large.mp4',
    thumbnail: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=400',
    user: {
      id: 'system1',
      username: '@neon.vibes',
      avatar: 'https://i.pravatar.cc/150?u=neon',
      verified: true,
    },
    description: 'City nights in the Twin World 🌌 #cyberpunk #neon #vibes',
    likes: 45200,
    comments: 120,
    shares: 890,
    bookmarks: 450,
    music: { title: 'Neon Dreams', artist: 'SynthWave' },
    views: 125000
  },
  {
    id: 's2',
    uri: 'https://assets.mixkit.co/videos/preview/mixkit-woman-dancing-in-front-of-a-wall-with-colorful-lights-39757-large.mp4',
    thumbnail: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=400',
    user: {
      id: 'system2',
      username: '@dance.matrix',
      avatar: 'https://i.pravatar.cc/150?u=dance',
      verified: true,
    },
    description: 'Movement is medicine 💃✨ #dance #energy #twinworld',
    likes: 89100,
    comments: 450,
    shares: 2300,
    bookmarks: 1200,
    music: { title: 'Kinetic Flow', artist: 'Matrix Audio' },
    views: 890000
  },
  {
    id: 's3',
    uri: 'https://assets.mixkit.co/videos/preview/mixkit-tree-with-yellow-flowers-against-the-blue-sky-40032-large.mp4',
    thumbnail: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400',
    user: {
      id: 'system3',
      username: '@nature.hub',
      avatar: 'https://i.pravatar.cc/150?u=nature',
      verified: true,
    },
    description: 'Golden hour hits different here ☀️🍀 #nature #peace #zen',
    likes: 12400,
    comments: 89,
    shares: 120,
    bookmarks: 340,
    music: { title: 'Golden Skies', artist: 'Nature' },
    views: 45000
  }
];

export const MOCK_DISCOVER = [
  {
    id: 'd1',
    type: 'video',
    thumbnail: 'https://picsum.photos/seed/d1/200/300',
    views: '2.4M',
    duration: '0:32',
  },
  {
    id: 'd2',
    type: 'video',
    thumbnail: 'https://picsum.photos/seed/d2/200/300',
    views: '890K',
    duration: '1:04',
  },
  {
    id: 'd3',
    type: 'video',
    thumbnail: 'https://picsum.photos/seed/d3/200/400',
    views: '3.1M',
    duration: '0:15',
  },
  {
    id: 'd4',
    type: 'video',
    thumbnail: 'https://picsum.photos/seed/d4/200/300',
    views: '450K',
    duration: '0:58',
  },
  {
    id: 'd5',
    type: 'video',
    thumbnail: 'https://picsum.photos/seed/d5/200/350',
    views: '1.7M',
    duration: '0:27',
  },
  {
    id: 'd6',
    type: 'video',
    thumbnail: 'https://picsum.photos/seed/d6/200/280',
    views: '620K',
    duration: '0:43',
  },
  {
    id: 'd7',
    type: 'video',
    thumbnail: 'https://picsum.photos/seed/d7/200/360',
    views: '5.2M',
    duration: '0:18',
  },
  {
    id: 'd8',
    type: 'video',
    thumbnail: 'https://picsum.photos/seed/d8/200/300',
    views: '980K',
    duration: '1:12',
  },
  {
    id: 'd9',
    type: 'video',
    thumbnail: 'https://picsum.photos/seed/d9/200/320',
    views: '340K',
    duration: '0:36',
  },
];

export const MOCK_USERS = [
  {
    id: 'u6',
    username: '@sunsetvibes',
    displayName: 'Sunset Vibes',
    avatar: 'https://i.pravatar.cc/150?img=5',
    followers: '1.2M',
    verified: true,
  },
  {
    id: 'u7',
    username: '@techwithjay',
    displayName: 'Tech With Jay',
    avatar: 'https://i.pravatar.cc/150?img=15',
    followers: '843K',
    verified: false,
  },
  {
    id: 'u8',
    username: '@artstudio',
    displayName: 'Art Studio',
    avatar: 'https://i.pravatar.cc/150?img=22',
    followers: '2.5M',
    verified: true,
  },
  {
    id: 'u9',
    username: '@fitnessqueen',
    displayName: 'Fitness Queen',
    avatar: 'https://i.pravatar.cc/150?img=44',
    followers: '990K',
    verified: true,
  },
];

export const TRENDING_TAGS = [
  { tag: '#fyp', views: '892B' },
  { tag: '#viral', views: '124B' },
  { tag: '#twinworld', views: '45.2M' },
  { tag: '#vibes', views: '38.7M' },
  { tag: '#dance', views: '289B' },
  { tag: '#trending', views: '156B' },
];

export const MY_PROFILE = {
  id: 'me',
  username: '@you',
  displayName: 'You',
  bio: '🍀 Twin World creator | Making waves',
  avatar: 'https://i.pravatar.cc/150?img=47',
  followers: '0',
  following: '0',
  likes: '0',
  verified: false,
  videos: [],
};

export const formatNumber = (num) => {
  if (!num) return '0';
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return String(num);
};
