import { parseQuery, parseUrl, parseUrlQuery } from '../src/url'

describe('url utils', () => {
  test('parseUrl separates the URL components and preserves double slashes in the path', () => {
    const url = 'https://didi.com:8080/api//list?id=1#top'
    expect(parseUrl(url)).toEqual({
      fullUrl: url,
      baseUrl: 'https://didi.com:8080/api//list',
      protocol: 'https:',
      hostname: 'didi.com',
      port: '8080',
      host: 'didi.com:8080',
      path: '/api//list',
      search: '?id=1',
      hash: '#top'
    })
  })

  test.each([
    ['/api//list', '', '', '/api//list'],
    ['/proxy/https://didi.com/list', '', '', '/proxy/https://didi.com/list'],
    ['didi.com/api//list', '', 'didi.com', '/api//list'],
    ['//didi.com/api//list', '', 'didi.com', '/api//list'],
    ['git+ssh://didi.com', 'git+ssh:', 'didi.com', '']
  ])('parseUrl only recognizes a protocol or // prefix at the start of %s', (url, protocol, host, path) => {
    expect(parseUrl(url)).toMatchObject({ protocol, host, path })
  })

  test('parseUrlQuery keeps raw json query value when noDecode is true', () => {
    const data = {
      a: 1,
      b: 2
    }
    const { path, queryObj } = parseUrlQuery('/pages/detail?data=' + JSON.stringify(data) + '&id=1', true)

    expect(path).toBe('/pages/detail')
    expect(queryObj.data).toBe(JSON.stringify(data))
    expect(queryObj.id).toBe('1')
  })

  test('parseQuery keeps comma in query value', () => {
    expect(parseQuery('?a=1,b=2&c=3')).toEqual({
      a: '1,b=2',
      c: '3'
    })
  })

  test('parseQuery keeps encoded child url query value', () => {
    expect(parseQuery('?redirectUrl=https%3A%2F%2Fdidi.com%3Fa%3D1%26b%3D2')).toEqual({
      redirectUrl: 'https://didi.com?a=1&b=2'
    })
  })
})
