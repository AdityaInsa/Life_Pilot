module.exports = {
  testEnvironment: 'jsdom',
  testMatch: ['**/__tests__/**/*.test.[jt]s?(x)'],
  setupFilesAfterEnv: ['<rootDir>/src/setupTests.js'],
  moduleNameMapper: {
    '\\.(css|less|scss)$': '<rootDir>/src/__tests__/styleMock.cjs',
    '^pdfjs-dist$': '<rootDir>/src/__tests__/styleMock.cjs'
  },
  transform: {
    '^.+\\.[jt]sx?$': [
      'babel-jest',
      {
        presets: [
          ['@babel/preset-env', { targets: { node: 'current' } }],
          ['@babel/preset-react', { runtime: 'automatic' }]
        ],
        plugins: [
          function replaceImportMeta() {
            return {
              visitor: {
                MetaProperty(path) {
                  path.replaceWithSourceString('({ env: {} })');
                }
              }
            };
          }
        ]
      }
    ]
  }
};
