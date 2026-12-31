class CompressName {
  constructor () {
    this.index = 0
  }

  _generateName () {
    let name = this.index.toString(36)
    // 首字母不能是数字（转化为number不是NaN就是数字）
    if (!isNaN(+name[0])) name = 'a' + name.substring(1)
    this.index = parseInt(name, 36) + 1
    return name
  }
}

const isProductionLikeMode = options => {
  return options.mode === 'production' || !options.mode
}

module.exports = {
  isProductionLikeMode,
  CompressName
}
