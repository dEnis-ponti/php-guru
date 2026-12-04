// webpack.config.js
const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyPlugin = require('copy-webpack-plugin');

module.exports = {
  mode: 'development',
  entry: './src/main.js',           // вход
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: 'bundle.js',          // выходной JS
    publicPath: '/',                // важно!
  },
  devServer: {
    static: {
      directory: path.join(__dirname, 'dist'), // раздача статики
    },
    port: 8080,
    open: true,
    hot: true,
    watchFiles: ['src/lessons/**/*'],
    // Мини-API: roadmap, чат GigaChat, бэкапы, переиндексация (scripts/dev-api.js)
    setupMiddlewares: (middlewares, devServer) => {
      require('./scripts/dev-api').attach(devServer);
      return middlewares;
    },
  },
  module: {
    rules: [
      {
        test: /\.css$/i,
        use: ['style-loader', 'css-loader'],
      },
    ],
  },
  plugins: [
    new HtmlWebpackPlugin({
      template: './src/index.html',
      filename: 'index.html',
    }),
    new CopyPlugin({
      patterns: [
        { from: 'src/lessons', to: 'lessons' },       // уроки code.mu
        { from: 'src/lessons-yt', to: 'lessons-yt' }, // YouTube-курс
        { from: 'src/style.css', to: 'style.css' },   // CSS
      ],
    }),
  ],
};
