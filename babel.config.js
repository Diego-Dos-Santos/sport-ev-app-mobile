// babel.config.js
// Configuración de Babel para Expo con Expo Router

module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      ['module-resolver', {
        root: ['./'],
        alias: {
          '@': './',
          '@sport-ev/lib': './shared/lib',
          '@sport-ev/types': './shared/types',
          '@sport-ev/ui': './shared/ui',
        },
      }],
    ],
  };
};
