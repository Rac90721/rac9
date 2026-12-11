module.exports = {
  // scss 文件走 standard-scss（postcss-scss，支持 // 注释）；
  // .vue 文件显式指定 postcss-html（SFC 模板/样式解析）
  extends: ['stylelint-config-standard-scss'],
  overrides: [
    {
      files: ['*.vue', '**/*.vue'],
      customSyntax: 'postcss-html',
    },
  ],
  rules: {
    'selector-class-pattern': null,
    // 小数透明度（rgba(..., 0.85)）与 Vant 源码同风格，关闭百分比强制
    'alpha-value-notation': null,
    // rgba 逗号写法与 Vant 源码同风格，关闭现代语法强制
    'color-function-notation': null,
    'at-rule-no-unknown': [
      true,
      {
        ignoreAtRules: [
          'tailwind',
          'apply',
          'variants',
          'responsive',
          'screen',
          'use',
          'forward',
          'mixin',
          'include',
          'function',
          'return',
          'if',
          'else',
          'each',
          'extend',
        ],
      },
    ],
    // standard-scss 实际生效的是 scss/ 前缀版规则，@tailwind 等工具指令需同时放行
    'scss/at-rule-no-unknown': [
      true,
      {
        ignoreAtRules: [
          'tailwind',
          'apply',
          'variants',
          'responsive',
          'screen',
          'use',
          'forward',
          'mixin',
          'include',
          'function',
          'return',
          'if',
          'else',
          'each',
          'extend',
        ],
      },
    ],
    'no-descending-specificity': null,
    // scoped 样式 + v-bind 语法兼容
    'function-no-unknown': [true, { ignoreFunctions: ['v-bind', 'constant', 'env'] }],
    // Vue scoped 深度选择器
    'selector-pseudo-class-no-unknown': [true, { ignorePseudoClasses: ['deep', 'global', 'slotted'] }],
  },
}
