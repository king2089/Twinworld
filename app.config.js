/**
 * Expo config — supports EAS file env for iOS Firebase (TestFlight push).
 * @see scripts/setup-ios-firebase-eas.sh
 */
const appJson = require('./app.json');

module.exports = () => {
  const expo = appJson.expo;
  const iosGoogleServices =
    process.env.GOOGLE_SERVICES_INFOPLIST ||
    process.env.GOOGLE_SERVICE_INFO_PLIST ||
    expo.ios?.googleServicesFile;

  return {
    ...expo,
    ios: {
      ...expo.ios,
      googleServicesFile: iosGoogleServices,
    },
  };
};
