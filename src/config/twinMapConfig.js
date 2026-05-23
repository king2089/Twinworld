/** Twin Map product constants (MVP). */

export const TWIN_MAP_DEFAULT_REGION = {
  latitude: 39.8283,
  longitude: -98.5795,
  latitudeDelta: 45,
  longitudeDelta: 45,
};

export const TWIN_MAP_LAYERS = {
  ALL: 'all',
  CREATORS_TERRITORY: 'creators_territory',
  ARTISTS_TERRITORY: 'artists_territory',
  CREATOR: 'creator',
  ARTIST: 'artist',
};

export const TWIN_MAP_TERRITORY_MODES = {
  CREATOR: 'creator',
  ARTIST: 'artist',
};

export const TWIN_MAP_PRODUCT = {
  name: 'Twin Map',
  codename: 'Creators Territory · Artists Territory',
  monetizationPitch:
    'Claim colored blocks on the live map. New revenue layers — territory rent, crew wars, and arena prizes.',
};

export const MAP_SCORE_WEIGHTS = {
  views: 1,
  likes: 5,
};

export const MONETIZATION_BOOST_DAYS = 14;

export const TWIN_MAP_FEATURE_PROGRESS = {
  schema: 10,
  realMap: 15,
  creatorArena: 15,
  artistBroadcast: 10,
  creatorsTerritory: 15,
  artistsTerritory: 10,
  crewsSoon: 5,
  monetization: 10,
  admin: 5,
  notifications: 5,
};
