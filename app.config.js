const fs = require('fs');
const path = require('path');

/**
 * Reads one variable from the project's .env file.
 *
 * Parsed by hand so the config does not depend on when the Expo CLI happens to
 * load environment variables while evaluating the app config.
 */
function readFromEnvFile(name) {
  const envPath = path.resolve(__dirname, '.env');
  if (!fs.existsSync(envPath)) return undefined;

  const content = fs.readFileSync(envPath, 'utf8');

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const separator = line.indexOf('=');
    if (separator === -1) continue;

    if (line.slice(0, separator).trim() !== name) continue;

    // Strip surrounding quotes, if any
    const value = line
      .slice(separator + 1)
      .trim()
      .replace(/^["']|["']$/g, '');

    return value || undefined;
  }
  return undefined;
}

/**
 * Dynamic app configuration.
 *
 * Receives the static values from app.json as `config` and appends the
 * react-native-maps plugin with the Android Google Maps API key. The key comes
 * from an environment variable or the .env file, so it never enters version
 * control.
 */
module.exports = ({ config }) => {
  const androidGoogleMapsApiKey =
    process.env.GOOGLE_MAPS_API_KEY_ANDROID || readFromEnvFile('GOOGLE_MAPS_API_KEY_ANDROID');

  if (!androidGoogleMapsApiKey) {
    // Without a key nothing is written into the native manifest and the map
    // renders as an empty grey surface.
    console.warn(
      '[app.config] GOOGLE_MAPS_API_KEY_ANDROID is not set – the map will not load. ' +
        'See .env.example.',
    );
  }

  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      ...(androidGoogleMapsApiKey ? [['react-native-maps', { androidGoogleMapsApiKey }]] : []),
    ],
  };
};
