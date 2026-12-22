import js from '@eslint/js'
import ts from 'typescript-eslint'
import hooks from 'eslint-plugin-react-hooks'
import config from './.eslintrc.cjs'
export default ts.config(
  { ignores: ['dist', 'node_modules', '.tmp', 'test-results', '*.cjs'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  { files: ['**/*.{ts,tsx}'], plugins: { 'react-hooks': hooks }, ...config },
)
