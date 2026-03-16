export default {
  displayName: 'frontend',
  preset: '../../jest.preset.js',
  testEnvironment: 'jsdom',
  transform: {
    '^.+\\.[tj]sx?$': [
      'ts-jest',
      {
        tsconfig: {
          jsx: 'react-jsx',
          module: 'commonjs',
          esModuleInterop: true,
          allowJs: true,
          strict: true,
          moduleResolution: 'node',
        },
      },
    ],
  },
  transformIgnorePatterns: ['node_modules/(?!(socket\\.io-client|engine\\.io-client)/)'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx'],
  coverageDirectory: '../../coverage/apps/frontend',
  moduleNameMapper: {
    '\\.(scss|css)$': 'identity-obj-proxy',
    '^@sciente/shared$': '<rootDir>/../../libs/shared/src/index.ts',
  },
};
