const { composePlugins, withNx } = require('@nx/webpack');
const CopyPlugin = require('copy-webpack-plugin');
const path = require('path');

module.exports = composePlugins(withNx(), (config) => {
  config.plugins = config.plugins || [];
  config.plugins.push(
    new CopyPlugin({
      patterns: [
        {
          from: path.join(__dirname, 'src/database/migrations'),
          to: 'migrations',
        },
      ],
    })
  );
  return config;
});
