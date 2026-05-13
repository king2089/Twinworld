const https = require('https');

const CLIENT_ID = '3f6b8eb3e7f04893b83f487bb923a375';
const CLIENT_SECRET = 'fca144dd80c4456885a9519b4cf388e5';
const ARTIST_ID = '0TnOYISbd1XYRBk9myaseg';

function post(url, headers, body) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const options = {
      method: 'POST',
      headers: headers,
    };
    const req = https.request(urlObj, options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function get(url, headers) {
  return new Promise((resolve, reject) => {
    const options = {
      method: 'GET',
      headers: headers,
    };
    https.get(url, options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

async function run() {
  const encodedCreds = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64');
  const tokenData = await post(
    'https://accounts.spotify.com/api/token',
    {
      Authorization: `Basic ${encodedCreds}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    'grant_type=client_credentials'
  );

  const token = tokenData.access_token;
  const albumsData = await get(
    `https://api.spotify.com/v1/artists/${ARTIST_ID}/albums?limit=5&market=US`,
    { Authorization: `Bearer ${token}` }
  );

  console.log('--- Artist Albums ---');
  albumsData.items.forEach(album => {
    console.log(JSON.stringify({
      name: album.name,
      release_date: album.release_date,
      total_tracks: album.total_tracks,
      type: album.album_type
    }, null, 2));
  });
}

run();
