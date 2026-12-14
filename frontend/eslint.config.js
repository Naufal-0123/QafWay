import vue from 'eslint-plugin-vue'
import globals from 'globals'
export default [
  ...vue.configs['flat/essential'],
  { files: ['src/**/*.{js,vue}'], languageOptions: { globals: { ...globals.browser } },
    rules: { 'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }], 'no-undef': 'error', 'vue/multi-word-component-names': 'off', 'vue/no-unused-vars': 'warn', 'vue/no-unused-components': 'warn' } },
]
