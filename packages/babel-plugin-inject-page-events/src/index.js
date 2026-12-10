const fs = require('fs')
const path = require('path')
const { name, version } = require('../package.json')

const webpackPluginName = '@mpxjs/webpack-plugin'

function checkWebpackPluginVersion ({ filename, root, cwd }) {
  const paths = [filename && path.dirname(filename), root, cwd].filter(Boolean)
  let manifestPath
  try {
    manifestPath = require.resolve(`${webpackPluginName}/package.json`, { paths })
  } catch (error) {
    if (error.code === 'MODULE_NOT_FOUND') return
    throw error
  }

  const { version: webpackPluginVersion } = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  if (webpackPluginVersion !== version) {
    throw new Error(
      `${name}@${version} 与 ${webpackPluginName}@${webpackPluginVersion}（${manifestPath}）版本不一致。` +
      '请在当前项目中将两个包安装为同一完整版本（包括预发布后缀），更新锁文件后重新构建。'
    )
  }
}

module.exports = ({ parse }) => {
  const sideEffectHookNameMap = [
    'onPullDownRefresh',
    'onReachBottom',
    'onShareAppMessage',
    'onShareTimeline',
    'onAddToFavorites',
    'onPageScroll',
    'onTabItemTap',
    'onSaveExitState'
  ].reduce((obj, item) => {
    obj[item] = true
    return obj
  }, {})

  const Page = 'createPage'
  return {
    name: 'injectPageEvents',
    visitor: {
      CallExpression (path, state) {
        const callee = path.node.callee
        const name = callee && callee.name
        if (name === Page) {
          state.isPage = true
          return
        }
        if (sideEffectHookNameMap[name]) {
          state.sideEffectHooks.add(name)
        }
      },
      Program: {
        enter (path, state) {
          state.sideEffectHooks = new Set()
          state.isPage = false
        },
        exit (path, state) {
          if (state.isPage && state.sideEffectHooks.size) {
            checkWebpackPluginVersion(state.file.opts)
            let pageEventsFun = ''
            state.sideEffectHooks.forEach((item, idx) => {
              pageEventsFun += `${item}: function(e) { return this.__mpxProxy.callHook('__${item}__', [e]) }`
              if (idx + 1 !== state.sideEffectHooks.size) pageEventsFun += ','
            })
            const code = `global._i.e = {${pageEventsFun}};`
            const newAst = parse(code, {
              filename: state.filename
            })
            path.unshiftContainer('body', newAst.program.body)
          }
        }
      }
    }
  }
}
