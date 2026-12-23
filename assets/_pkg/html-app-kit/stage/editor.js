// The stage of the suite of contract-editor: loads the editor the address names, opens a text in it and keeps everything it says.
(function () {
  'use strict';
  var E = window.shtukEditors, q = new URLSearchParams(location.search), element = document.getElementById('stage'), view = null;
  var stage = window.stage = {
    changes: [], opened: [], pictures: [], ran: 0,
    open: function (options) {
      var entry = { id: q.get('id'), title: q.get('id'), package: q.get('package'), file: q.get('script') };
      return (E.get(entry.id) ? Promise.resolve(E.get(entry.id)) : E.load(entry, '/')).then(function (editor) {
        stage.features = editor.features; stage.title = editor.title;
        return editor.mount(element, Object.assign({}, options, {
          label: 'Text of the page',
          change: function (markdown) { stage.changes.push(markdown); },
          open: function (href) { stage.opened.push(href); },
          picture: function (src) { stage.pictures.push(src); return null; },
          keep: function (file) { return Promise.resolve('/files/' + file.name); },
        }));
      }).then(function (made) { view = stage.view = made; });
    },
    markdown: function () { return view.markdown(); },
    left: function () { return element.childNodes.length; },
  };
  parent.postMessage({ type: 'ready' }, '*');
})();
