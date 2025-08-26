import { dirname, resolve } from 'path';
import TerserPlugin from 'terser-webpack-plugin';
import { fileURLToPath } from 'url';
import type { Configuration } from 'webpack';
import { BundleAnalyzerPlugin } from 'webpack-bundle-analyzer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const isDevelopment = process.env.NODE_ENV !== 'production';
const isAnalyze = process.env.ANALYZE === 'true';

const config: Configuration = {
  entry: {
    main: './src/index.ts',
    /** Code splitting for performance dashboard (lazy loaded) */
    'performance-dashboard': {
      import: './src/components/PerformanceDashboard.ts',
      dependOn: 'shared'
    },
    shared: ['./src/utils/event-emitter.ts', './src/config.ts']
  },
  context: resolve(__dirname, '../client'),
  devtool: isDevelopment ? 'eval-source-map' : 'source-map',
  mode: isDevelopment ? 'development' : 'production',

  resolveLoader: {
    modules: [resolve(__dirname, 'node_modules'), 'node_modules']
  },

  module: {
    rules: [
      {
        test: /\.ts$/,
        loader: 'ts-loader',
        options: {
          configFile: 'tsconfig.build.json',
          transpileOnly: isDevelopment,
          compilerOptions: {
            /** Enable source maps for better debugging */
            sourceMap: true,
            /** Optimize for production */
            ...(isDevelopment
              ? {}
              : {
                  removeComments: true,
                  declaration: false,
                  declarationMap: false
                })
          }
        },
        exclude: /node_modules/
      }
    ]
  },

  resolve: {
    extensions: ['.ts', '.js'],
    alias: {
      '@': resolve(__dirname, '../client/src'),
      '@components': resolve(__dirname, '../client/src/components'),
      '@utils': resolve(__dirname, '../client/src/utils'),
      '@services': resolve(__dirname, '../client/src/services')
    }
  },

  output: {
    filename: isDevelopment ? '[name].js' : '[name].[contenthash:8].js',
    chunkFilename: isDevelopment ? '[name].chunk.js' : '[name].[contenthash:8].chunk.js',
    path: resolve(__dirname, '../dist'),
    clean: {
      keep: /\.(html|css|css\.map)$/
    },
    publicPath: '/',
    /** Enable modern JS features for better performance */
    environment: {
      arrowFunction: true,
      bigIntLiteral: false,
      const: true,
      destructuring: true,
      dynamicImport: true,
      forOf: true,
      module: false
    }
  },

  optimization: {
    minimize: !isDevelopment,
    minimizer: [
      new TerserPlugin({
        terserOptions: {
          compress: {
            drop_console: !isDevelopment,
            drop_debugger: !isDevelopment,
            pure_funcs: isDevelopment ? [] : ['console.log', 'console.info']
          },
          mangle: {
            safari10: true
          },
          format: {
            comments: false
          }
        },
        extractComments: false
      })
    ],

    /** Split chunks for better caching */
    splitChunks: {
      chunks: 'all',
      cacheGroups: {
        vendor: {
          test: /[\\/]node_modules[\\/]/,
          name: 'vendors',
          chunks: 'all',
          priority: 10
        },
        utils: {
          test: /[\\/]src[\\/]utils[\\/]/,
          name: 'utils',
          chunks: 'all',
          priority: 5,
          minSize: 0
        },
        components: {
          test: /[\\/]src[\\/]components[\\/]/,
          name: 'components',
          chunks: 'all',
          priority: 5,
          minSize: 0
        }
      }
    },

    /** Runtime chunk for better long-term caching */
    runtimeChunk: {
      name: 'runtime'
    },

    // Tree shaking
    usedExports: true,
    sideEffects: false
  },

  /** Performance budgets */
  performance: {
    maxEntrypointSize: 250000, // 250KB
    maxAssetSize: 250000,
    hints: isDevelopment ? false : 'warning'
  },

  plugins: [
    /** Bundle analyzer for production builds */
    ...(isAnalyze
      ? [
          new BundleAnalyzerPlugin({
            analyzerMode: 'static',
            openAnalyzer: false,
            reportFilename: 'bundle-report.html'
          })
        ]
      : [])
  ],

  /** Development server configuration */
  ...(isDevelopment
    ? {
        devServer: {
          static: {
            directory: resolve(__dirname, '../dist')
          },
          compress: true,
          port: 3000,
          hot: true,
          open: true,
          historyApiFallback: true
        }
      }
    : {})
};

export default config;
