const { defineConfig } = require('@vue/cli-service')

module.exports = defineConfig({
  transpileDependencies: true,
  devServer: {
    proxy: {
      '/api': {
        target: 'https://final-gs-africa.test',
        changeOrigin: true,
        secure: false
      }
    }
  },
  pwa: {
    name: 'GS Africa',
    themeColor: '#1a5f4a',
    msTileColor: '#143d32',
    appleMobileWebAppCapable: 'yes',
    appleMobileWebAppStatusBarStyle: 'black-translucent',
    iconPaths: {
      faviconSVG: null,
      favicon32: 'img/icons/favicon-32x32.png',
      favicon16: 'img/icons/favicon-16x16.png',
      appleTouchIcon: 'img/icons/apple-touch-icon-152x152.png',
      maskIcon: 'img/icons/safari-pinned-tab.svg',
      msTileImage: 'img/icons/msapplication-icon-144x144.png'
    },
    manifestOptions: {
      name: 'GS Africa',
      short_name: 'GS Africa',
      description: 'Greenstone Africa customer portal',
      background_color: '#f4f7f5'
    },
    workboxOptions: {
      skipWaiting: true,
      clientsClaim: true
    }
  }
})
