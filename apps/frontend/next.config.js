//@ts-check

const { composePlugins, withNx } = require('@nx/next');

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  nx: {
    svgr: false,
  },
  reactStrictMode: true,
  transpilePackages: ['@sciente/shared'],
};

const plugins = [withNx];

module.exports = composePlugins(...plugins)(nextConfig);
