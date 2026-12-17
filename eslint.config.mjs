import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: [
      'dist/**/*',
      'src/**/*',
      'server.ts',
      'vite.config.ts',
      'BooksOS-*/**/*',
      'public/**/*',
    ],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
