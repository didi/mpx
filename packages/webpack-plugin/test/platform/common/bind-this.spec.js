const { transform: bindThis, transformSimple } = require('../../../lib/template-compiler/bind-this')
const { trimBlankRow } = require('../../../lib/utils/string')
const { renderHelperDefs } = require('../../../../core/src/platform/builtInMixins/renderHelperMixin')

function collectRenderData (input, data) {
  const { code } = bindThis(input, {
    needCollect: true,
    renderReduce: true,
    ignoreMap: { _i: true, tools: true }
  })
  const { _i, _c, _sc } = renderHelperDefs
  const renderData = {}
  const target = Object.assign({ __mpxProxy: { renderData } }, data)
  // eslint-disable-next-line no-new-func
  const render = new Function('_i', '_c', '_sc', 'tools', code)
  render.call(target, _i.bind(target), _c.bind(target), _sc.bind(target), Math)
  return renderData
}

describe('render function simplify should correct', function () {
  it('keeps dependencies skipped by else-if tests', function () {
    const input = 'if (ok) { user.name } else if (user) {} else if (title) {} title;'
    const data = { ok: true, user: { name: 'Amy' }, title: 'hello' }
    expect(collectRenderData(input, data)).toEqual({ ok: true, 'user.name': 'Amy', title: 'hello' })
  })

  it('keeps unconditional reads after short-circuited expressions', function () {
    const data = { a: 1, b: 2 }
    expect(collectRenderData('true || a; false && b; a; b;', data)).toEqual(data)
  })

  it('keeps dynamic callees when arguments are duplicated or local', function () {
    const input = 'price; tools[format](price); _i(list, function (item) { tools[mode](item) });'
    const data = { price: -1, format: 'abs', list: [1], mode: 'floor' }
    expect(collectRenderData(input, data)).toEqual(data)
  })

  it('collects the parent for literal keys unsupported by getByPath', function () {
    const input = 'flags[true] ? yes : no; values[null]; prices[1.5];'
    const data = { flags: { true: true }, yes: 1, values: { null: 2 }, prices: { 1.5: 3 } }
    expect(collectRenderData(input, data)).toEqual(data)
    expect(transformSimple(input, {}).code).toBe('_sc("flags");\n_sc("yes");\n_sc("no");\n_sc("values");\n_sc("prices");')
  })

  it('collects propKeys before removing redundant prop expressions', function () {
    const result = bindThis('user; this._p(user.name);', { needCollect: true, renderReduce: true })
    expect(result.code).toBe('_sc("user");')
    expect(result.propKeys).toEqual(['user'])
  })

  it('should normal delete is correct', function () {
    const input = `
      global.currentInject.render = function (_i, _c, _r, _sc) {
        a;
        if (a) {}

        b;
        c;
        a ? b : c

        a && b;

        d;
        e;
        a ? d : e
        d;
        e;
        
        f;
        g;
        if (f + g) {}
        
        obj1;
        obj1.a;
        
        obj2;
        obj2.a.b;

        obj3;
        String(obj3).b.c;
        this._p(obj3)
        String(obj3,'123').b.c
        !!!String(obj3).b.c;
        _i(obj3, function() {})

        obj5
        !obj5
        !!obj5
        !!!!!!!obj5

        name;
        nameage;
        name.age
        
        handlerName;
        ({tap:[["handler",true, 123]],click:[["handler",handlerName]]});
  
        aName;
        ({
          open: true,
          str: 'str',
          name: aName
        });
      }`
    const res = bindThis(input, { needCollect: true, renderReduce: true }).code
    const output = `
global.currentInject.render = function (_i, _c, _r, _sc) {
  if (_sc("a")) {}

  _sc("b");
  _sc("c");

  _sc("a") ? "" : "";
  _sc("a") && _sc("b");

  _sc("d");

  _sc("e");

  _sc("a") ? "" : "";

  if (_sc("f") + _sc("g")) {}

  _sc("obj1");

  _sc("obj2");

  _i(_sc("obj3"), function () {});

  _sc("obj5");

  _sc("name");

  _sc("nameage");

  _sc("handlerName");

  ({
    tap: [["handler", true, 123]],
    click: [["handler", ""]]
  });

  _sc("aName");

  ({
    open: true,
    str: 'str',
    name: ""
  });
};`
    expect(trimBlankRow(res)).toBe(trimBlankRow(output))
  })

  it('should computed delete is correct', function () {
    const input = `
      global.currentInject.render = function (_i, _c, _r, _sc) {
        a.b
        if (a['b']) {}
        c;
        a[c];
        c.d;
        a.b[c.d];

        e1[0].name;
        e2["a.b.c"]
        f1["a.b.c"]["d"]
        f2["a"]["b.c.d"]
        g1.a["b.c"].d
        g2.a["b"].c.d
        g3.a["b"]["c.d"].e
      }`
    const res = bindThis(input, { needCollect: true, renderReduce: true }).code
    const output = `
global.currentInject.render = function (_i, _c, _r, _sc) {
  if (_c("a.b")) {}

  _sc("a")[_sc("c")];
  _c("a.b")[_c("c.d")];

  _c("e1[0].name");
  _sc("e2")["a.b.c"];
  _sc("f1")["a.b.c"]["d"];
  _c("f2.a")["b.c.d"];
  _c("g1.a")["b.c"].d;
  _c("g2.a.b.c.d");
  _c("g3.a.b")["c.d"].e;
};`
    expect(trimBlankRow(res)).toBe(trimBlankRow(output))
  })

  it('should expression delete is correct', function () {
    const input = `
      global.currentInject.render = function (_i, _c, _r, _sc) {
        // 逻辑运算          
        obj3 || ''
        obj3 && obj3.b
        obj4
        obj4 || 123 || ''
        '456' || obj4 || ''
        '' || 123 || obj4
        obj5 || 123 || ''
        obj5

        obj6
        obj6 || (obj7 || '')
        
        a1;
        b1;
        c1;
        a1 || b1 || c1;
        
        a2;
        b2;
        a2 || b2 || '';
        
        a3;
        c3
        a3 || ''
        a3 || '' || c3
        
        a4
        a4 || '' || ''
        
        a5
        b5
        c5
        a5 && b5
        if (a5 && b5) {}
        if (a5 ? b5 : c5) {}

        a6 ? b6 : c6 // b6 c6只出现一次，不会被删除
        
        b7
        a7 ? b7.name : c7

        obj8
        obj8 + 'rpx'
        'height:' + obj8 + 'rpx'
        'height' + ':' + obj8
        
        obj9
        obj10
        obj11
        obj12
        obj9 || (obj10 || obj11 && obj12)
        obj12 || ''

        obj13;
        obj14;
        _i([obj13, obj14], function() {});
      }`
    const res = bindThis(input, { needCollect: true, renderReduce: true }).code
    const output = `
global.currentInject.render = function (_i, _c, _r, _sc) {
  // 逻辑运算          
  _sc("obj3") || '';
  _sc("obj3") && _c("obj3.b");

  _sc("obj4");
  '' || 123 || _sc("obj4");
  _sc("obj5") || 123 || '';
  
  _sc("obj6");
  _sc("obj6") || _sc("obj7") || '';

  _sc("a1");
  _sc("b1");

  _sc("c1");

  _sc("a1") || _sc("b1") || _sc("c1");

  _sc("a2");
  _sc("b2");

  _sc("a2") || _sc("b2") || '';

  _sc("a3");
  _sc("c3");

  _sc("a3") || '' || _sc("c3");

  _sc("a4");

  _sc("b5");

  _sc("c5");

  _sc("a5") && _sc("b5");

  if (_sc("a5") && _sc("b5")) {}

  if (_sc("a5") ? _sc("b5") : _sc("c5")) {}
  
  _sc("a6") ? _sc("b6") : _sc("c6"); // b6 c6只出现一次，不会被删除

  _sc("b7");
  _sc("a7") ? "" : _sc("c7");

  _sc("obj8");
  "" + 'rpx';
  'height:' + "" + 'rpx';
  'height' + ':' + "";
  
  _sc("obj9");

  _sc("obj10");

  _sc("obj11");

  _sc("obj12");

  _sc("obj9") || _sc("obj10") || _sc("obj11") && _sc("obj12");

  _i([_sc("obj13"), _sc("obj14")], function () {});
};`
    expect(trimBlankRow(res)).toBe(trimBlankRow(output))
  })

  it('should backtrack variable deletion is correct', function () {
    const input = `
    global.currentInject.render = function (_i, _c, _r, _sc) {
      a
      {
        c
        {
          b
        }
        aa // 分割线
        {
          a
          b
          c
          d
        }
        b
      }
      b
    }
    `
    const res = bindThis(input, { needCollect: true, renderReduce: true }).code
    const output = `
global.currentInject.render = function (_i, _c, _r, _sc) {
  _sc("a");

  {
    _sc("c");

    {}

    _sc("aa"); // 分割线


    {
      _sc("d");
    }
  }

  _sc("b");

};`
    expect(trimBlankRow(res)).toBe(trimBlankRow(output))
  })

  it('should scope var is correct', function () {
    const input = `
      global.currentInject.render = function (_i, _c, _r, _sc) {
        this._i(list, function (item, index) {
          item;
          index;
          item.a ? "" : item.b;
          item.a || "";
          item.a || item.b;
        });
      }
    `
    const res = bindThis(input, { needCollect: false, renderReduce: true }).code
    const output = `
global.currentInject.render = function (_i, _c, _r, _sc) {
  this._i(this.list, function (item, index) {
    item.a ? "" : "";
    item.a || item.b;
  });
};`
    expect(trimBlankRow(res)).toBe(trimBlankRow(output))
  })

  it('should propKeys is correct', function () {
    const input = `
      global.currentInject.render = function (_i, _c, _r, _sc) {
        this._p(a);
        this._p(a + b);
        this._p(a && c);
        this._p(a || d);
        this._p(name.b.c && name2.b);
      }
    `
    const res = bindThis(input, { renderReduce: true })
    const output = ['a', 'b', 'c', 'd', 'name', 'name2']
    expect(res.propKeys.join('')).toBe(output.join(''))
  })

  it('should needCollect config is correct', function () {
    const input = `
      global.currentInject.render = function (_i, _c, _r, _sc) {
        name;
        !name;
        !!name;
        !!!!!!!name;
        
        name2;
        name3;
        name3[name2];
        
        name4 && name4.length;
        name4['length']
        !name4.length;
        
        name5;
        this._p(name5);
        
        name6;
        name7;
        name6 + name7;
        name6 + '123';
        '123' + name7;
        '123' + name7 + name6;
        name6 + '123' + name7 + name6;
         
      }
    `
    const res = bindThis(input, { needCollect: false, renderReduce: true }).code
    const output = `
global.currentInject.render = function (_i, _c, _r, _sc) {
  this.name;

  this.name3[this.name2];

  this.name4 && this.name4.length;
  this.name4['length'];

  this.name5;

  this.name6;
  this.name7;
  "" + "";
  "" + '123';
  '123' + "";
  '123' + "" + "";
  "" + '123' + "" + "";
};`
    expect(trimBlankRow(res)).toBe(trimBlankRow(output))
  })

  it('should wxs is correct', function () {
    const input = `
      global.currentInject.render = function (_i, _c, _r, _sc) {
        a;
        tools.hexToRgba(a);

        b;
        tools.hexToRgba(b, 1);

        0 ? tools(c) : 1;
        0 ? tools(c, 1) : 1;
        c;

        tools(d, tools(e))
        tools(d, tools(e, 1))
        d;
        e;
        
        a1;a2;a3;a4;a5;a6;
        tools(a1) ? a2 || ((a3 || a4) && a5) : a6;
        a7;a8;a9;a10;
        (a7 + '') ? a8['a'] : ({name: a9 + a10})
      }
    `
    const res = bindThis(input, {
      needCollect: true,
      renderReduce: true,
      ignoreMap: {
        _i: true,
        _c: true,
        _r: true,
        tools: '../tools.wxs'
      }
    }).code
    const output = `
global.currentInject.render = function (_i, _c, _r, _sc) {
  _sc("a");

  _sc("b");

  0 ? "" : 1;
  0 ? "" : 1;
  _sc("c");

  tools(_sc("d"), tools(_sc("e")));
  tools(_sc("d"), tools(_sc("e"), 1));

  _sc("a2");
  _sc("a3");
  _sc("a4");
  _sc("a5");
  _sc("a6");
  tools(_sc("a1")) ? _sc("a2") || (_sc("a3") || _sc("a4")) && _sc("a5") : "";

  _sc("a8");
  _sc("a9");
  _sc("a10");
  _sc("a7") + '' ? "" : {
    name: "" + ""
  };
};`
    expect(trimBlankRow(res)).toBe(trimBlankRow(output))
  })
})
