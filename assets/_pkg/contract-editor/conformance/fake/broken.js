// Editors broken on purpose, one for each norm: the text field `plain` with one fault. The suite must find every one of them.
(function () {
  'use strict';
  var E = window.shtukEditors, plain = E.get('plain');
  function broken(norm, fault) { E.define('broken-' + norm, Object.assign({ title: plain.title, features: plain.features }, fault)); }
  function mount(change) { return function (element, options) { return change(element, options, function (o) { return plain.mount(element, Object.assign({}, options, o)); }); }; }

  // It writes the page anew in its own manner as soon as it opens.
  broken('r01', { mount: mount(function (e, o, open) { return open({ markdown: o.markdown.replace(/^\* /gm, '- ').replace(/\n*$/, '\n') }); }) });
  // It forgets to say what was typed.
  broken('r02', { mount: mount(function (e, o, open) { return open({ change: function () {} }); }) });
  // One letter, and all lists and tables of the page are written anew.
  broken('r03', { mount: mount(function (e, o, open) { return open({ change: function (text) { o.change(text.replace(/^\* /gm, '- ').replace(/ +\|/g, ' |')); } }); }) });
  // A newer text throws the caret to the end.
  broken('r04', { mount: mount(function (e, o, open) { var view = open({}); return Object.assign({}, view, { set: function (text) { view.set(text); view.focus('end'); } }); }) });
  // It takes keys although the page is only to read.
  broken('r05', { mount: mount(function (e, o, open) { var view = open({ readOnly: false }); return Object.assign({}, view, { readOnly: function () {} }); }) });
  // The text is put in as if a person had typed it, so the last Ctrl+Z empties the page.
  broken('r06', { mount: mount(function (e, o, open) {
    var ready = false, view = open({ markdown: '', change: function (text) { if (ready) o.change(text); } });
    view.focus(); document.execCommand('insertText', false, o.markdown); document.activeElement.blur(); ready = true;
    return view;
  }) });
  // A preview beside the field that takes the page for HTML.
  broken('r07', { mount: mount(function (e, o, open) {
    var view = open({}), side = document.createElement('div'), read = new DOMParser().parseFromString(o.markdown, 'text/html');
    side.append.apply(side, Array.prototype.slice.call(document.importNode(read.body, true).childNodes)); e.appendChild(side);
    return Object.assign({}, view, { destroy: function () { view.destroy(); side.remove(); } });
  }) });
  // Nobody hears what the field is for.
  broken('r08', { mount: mount(function (e, o, open) { return open({ label: 'Editor' }); }) });
  // It leaves its field on the screen.
  broken('r09', { mount: mount(function (e, o, open) { var view = open({}); return Object.assign({}, view, { destroy: function () {} }); }) });
  // It gathers keys for a moment and does not forget them when it is taken away.
  broken('r09-late', { mount: mount(function (e, o, open) { return open({ change: function (text) { setTimeout(function () { o.change(text); }, 300); } }); }) });
  // It opens the beginning of a long page.
  broken('r10', { mount: mount(function (e, o, open) { return open({ markdown: o.markdown.slice(0, 100000) }); }) });
  // It names a feature nobody knows.
  broken('r11', { features: ['files', 'magic'], mount: plain.mount });
  // The picture is written into the page itself.
  broken('r12', { mount: mount(function (e, o, open) { return open({ keep: function () { return Promise.resolve('data:image/png;base64,iVBORw=='); } }); }) });
})();
