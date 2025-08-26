export default {
  extends: ['stylelint-config-standard-scss'],
  plugins: [
    'stylelint-scss',
    'stylelint-order',
    'stylelint-high-performance-animation',
    'stylelint-selector-bem-pattern'
  ],
  rules: {
    'order/properties-alphabetical-order': true,
    'scss/load-partial-extension': 'always',
    'scss/load-no-partial-leading-underscore': true,
    'scss/at-mixin-argumentless-call-parentheses': 'always',
    'scss/at-mixin-named-arguments': 'always',
    'scss/at-mixin-parentheses-space-before': 'never',
    'scss/at-rule-no-unknown': true,
    'scss/dollar-variable-colon-space-after': 'always',
    'scss/dollar-variable-colon-space-before': 'never',
    'scss/dollar-variable-no-missing-interpolation': true,
    'scss/function-color-relative': true,
    'scss/function-quote-no-quoted-strings-inside': true,
    'scss/function-unquote-no-unquoted-strings-inside': true,
    'scss/map-keys-quotes': 'always',
    'scss/no-duplicate-mixins': true,
    'scss/no-global-function-names': true,
    'scss/operator-no-newline-after': true,
    'scss/operator-no-newline-before': true,
    'scss/operator-no-unspaced': true,
    'scss/partial-no-import': true,
    'scss/selector-no-redundant-nesting-selector': true,
    'at-rule-no-unknown': null,
    'color-function-notation': 'modern',
    'declaration-block-no-duplicate-properties': true,
    'declaration-block-no-redundant-longhand-properties': true,
    'declaration-block-no-shorthand-property-overrides': true,
    'declaration-no-important': true,
    'function-calc-no-unspaced-operator': true,
    'function-name-case': 'lower',
    'function-url-quotes': 'always',
    'length-zero-no-unit': true,
    'hue-degree-notation': 'number',
    'max-nesting-depth': [
      4,
      {
        ignore: ['blockless-at-rules']
      }
    ],
    'media-feature-name-no-unknown': true,
    'media-feature-name-no-vendor-prefix': true,
    'no-descending-specificity': true,
    'no-duplicate-at-import-rules': true,
    'no-duplicate-selectors': true,
    'no-empty-source': true,
    'no-invalid-double-slash-comments': true,
    'no-unknown-animations': true,
    'property-no-unknown': [
      true,
      {
        ignoreProperties: ['composes']
      }
    ],
    'property-no-vendor-prefix': true,
    'selector-attribute-quotes': 'always',
    'selector-max-attribute': 1,
    'selector-max-class': 4,
    'selector-max-combinators': 3,
    'selector-max-compound-selectors': 4,
    'selector-max-id': 1,
    'selector-id-pattern': null,
    'selector-max-pseudo-class': 3,
    'selector-max-type': 2,
    'selector-max-universal': 1,
    'selector-no-qualifying-type': [
      true,
      {
        ignore: ['attribute', 'class', 'id']
      }
    ],
    'selector-no-vendor-prefix': true,
    'selector-pseudo-class-no-unknown': [
      true,
      {
        ignorePseudoClasses: ['global']
      }
    ],
    'selector-pseudo-element-colon-notation': 'double',
    'selector-pseudo-element-no-unknown': true,
    'selector-type-case': 'lower',
    'selector-type-no-unknown': [
      true,
      {
        ignoreTypes: ['page']
      }
    ],
    'shorthand-property-no-redundant-values': true,
    'string-no-newline': true,
    'time-min-milliseconds': 100,
    'unit-no-unknown': [
      true,
      {
        ignoreUnits: ['x']
      }
    ],
    'value-keyword-case': 'lower',
    'value-no-vendor-prefix': true,
    /** Disable selector-class-pattern to allow BEM naming convention */
    'selector-class-pattern': null
  },
  ignoreFiles: ['node_modules/**/*', 'dist/**/*', '**/*.min.css', '**/*.min.scss'],
  'plugin/no-low-performance-animation-properties': [
    true,
    {
      ignoreProperties: [
        'background-color',
        'border-color',
        'bottom',
        'box-shadow',
        'color',
        'fill',
        'font-weight',
        'left',
        'opacity',
        'right',
        'top',
        'transform',
        'visibility'
      ]
    }
  ],
  /** stylelint-order */
  'order/properties-alphabetical-order': true,
  /** stylelint-selector-bem-pattern - Relaxed for existing codebase */
  'plugin/selector-bem-pattern': true
};
