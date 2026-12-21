'use strict';

const $ = selector => document.querySelector(selector);
const catalog = Array.isArray(window.PRODUCTS) ? window.PRODUCTS : [];
const query = $('#query');
const category = $('#category');
const products = $('#products');
const modal = $('dialog');

function el(tag, className, text) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text) item.textContent = text;
  return item;
}

function icon(name, className) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', '#' + name);
  svg.append(use);
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.setAttribute('class', className);
  return svg;
}

function version(file) {
  return file?.version ? String(file.version).replace(/^(?!v)/i, 'V') : '';
}

function size(bytes) {
  if (!bytes) return '';
  return bytes < 1048576 ? Math.ceil(bytes / 1024) + ' KB' : (bytes / 1048576).toFixed(1) + ' MB';
}

// Local files stay relative so repository subpaths and file:// previews both work.
function resource(path) {
  if (!path) return null;
  if (/^https:\/\//i.test(path)) {
    try { return { external: true, url: new URL(path).href }; } catch { return null; }
  }
  if (/[\\:]|(^|\/)\.\.(\/|$)/.test(path)) return null;
  if (/^(?:\.\/)?(?:assets|files)\//.test(path)) return { url: path };
  return null;
}

function fileRow(product, type) {
  const data = product[type];
  const target = resource(data?.url);
  const label = type === 'spec' ? '产品规格书' : '上位机软件';
  const row = el(target ? 'a' : 'div', 'file ' + type);
  const badge = el('span', 'type');
  badge.append(icon(type === 'spec' ? 'pdf' : 'monitor'));
  const info = el('span', 'info');
  info.append(el('span', '', label));
  row.append(badge, info);
  if (!target) {
    row.classList.add('pending');
    row.append(el('span', 'tag', '待上传'));
    return row;
  }
  row.href = target.url;
  if (target.external) {
    row.target = '_blank';
    row.rel = 'noopener noreferrer';
  } else {
    row.download = '';
  }
  const ext = target.url.split(/[?#]/)[0].match(/\.([a-z\d]{2,5})$/i)?.[1].toUpperCase();
  const meta = [version(data), ext, size(data.bytes)].filter(Boolean).join('  ·  ');
  info.append(el('small', '', meta || '外部链接'));
  const action = el('span', 'action');
  action.append(icon(target.external ? 'external' : 'download'));
  row.append(action);
  row.title = (target.external ? '打开 ' : '下载 ') + (product.model || product.name) + ' ' + label + (product.sample ? '（示例）' : '') + ' ' + meta;
  row.setAttribute('aria-label', row.title);
  return row;
}

function fileGroup(product) {
  const files = el('div', 'files');
  files.append(fileRow(product, 'spec'), fileRow(product, 'software'));
  return files;
}

function picture(product) {
  const path = resource(product.image);
  if (!path) return icon('box', 'placeholder');
  const image = el('img');
  image.alt = product.name;
  image.addEventListener('error', () => image.replaceWith(icon('box', 'placeholder')), { once: true });
  image.src = path.url;
  return image;
}

function show(title, body) {
  $('#dialogTitle').textContent = title;
  $('#content').replaceChildren(body);
  modal.showModal();
  modal.scrollTop = 0;
}

function detail(product) {
  const body = document.createDocumentFragment();
  const image = picture(product);
  if (image.tagName === 'IMG') image.className = 'large';
  const meta = [product.category, product.updated && '更新于 ' + product.updated].filter(Boolean);
  body.append(image, el('p', '', meta.join('   ·   ')), fileGroup(product));
  if (product.sample) body.append(el('p', '', '示例产品，规格书为演示模板。'));
  else if (product.notes) body.append(el('p', '', product.notes));
  show(product.name + '  ' + product.model, body);
}

function card(product) {
  const box = el('article', 'card');
  const photo = el('button', 'photo');
  photo.setAttribute('aria-label', '查看 ' + (product.model || product.name) + ' 产品详情');
  const zoom = el('span', 'zoom');
  zoom.append(icon('expand'));
  photo.append(picture(product), zoom);
  if (product.sample) photo.append(el('span', 'sample', '示例'));
  photo.onclick = () => detail(product);
  const identity = el('div', 'identity');
  identity.append(el('h3', '', product.name), el('p', 'model', product.model || product.category));
  box.append(photo, identity, fileGroup(product));
  return box;
}

const normalize = value => value.normalize('NFKC').toLowerCase().replace(/[\s_–-]+/g, '');
function render() {
  const filter = normalize(query.value);
  const visible = catalog.filter(p =>
    (!category.value || p.category === category.value) &&
    normalize([p.model, p.name, p.category].join(' ')).includes(filter)
  );
  $('#heading').textContent = filter ? '搜索结果' : category.value ? '筛选结果' : '全部产品';
  $('#categoryLabel').textContent = category.value || '全部分类';
  $('#count').textContent = visible.length;
  $('#empty').hidden = visible.length > 0;
  if (!catalog.length) {
    $('#empty h3').textContent = window.PRODUCTS ? '暂无产品' : '产品资料加载失败，请稍后重试';
    $('#reset').hidden = true;
  }
  $('#clear').hidden = !query.value;
  $('kbd').hidden = !!query.value;
  products.replaceChildren(...visible.map(card));
}

function setView(view) {
  if (view !== 'list') view = 'grid';
  products.classList.toggle('list', view === 'list');
  document.querySelectorAll('[data-view]').forEach(button => {
    button.setAttribute('aria-pressed', button.dataset.view === view);
  });
}

function updates() {
  const entries = catalog.flatMap(p => {
    const changes = p.history?.length ? p.history : [{
      date: p.updated,
      note: p.sample ? '发布示例规格书模板' : (p.notes || '更新产品资料'),
      spec: version(p.spec), software: version(p.software)
    }];
    return changes.map(change => ({ ...change, product: p }));
  });
  entries.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const body = document.createDocumentFragment();
  if (!entries.length) body.append(el('p', '', '暂无更新记录'));
  for (const entry of entries) {
    const p = entry.product;
    const log = el('article', 'log');
    const versions = [entry.spec && '规格书 ' + entry.spec, entry.software && '上位机 ' + entry.software];
    log.append(el('time', '', entry.date), el('h3', '', p.name + '  ' + p.model + (p.sample ? '（示例）' : '')),
      el('p', '', [entry.note, versions.filter(Boolean).join(' · ')].filter(Boolean).join('\n')));
    body.append(log);
  }
  show('更新记录', body);
}

$('#year').textContent = new Date().getFullYear();
const last = catalog.map(p => p.updated).filter(Boolean).sort().pop();
if (last) $('#latest').textContent = '最近更新  ' + last;
const categories = new Set(catalog.map(p => p.category).filter(Boolean));
for (const name of categories) category.add(new Option(name, name));
$('.category').hidden = !categories.size;
category.onchange = render;
query.oninput = render;
$('#reset').onclick = () => { query.value = category.value = ''; render(); query.focus(); };
$('#clear').onclick = () => { query.value = ''; render(); query.focus(); };
$('#history').onclick = updates;
$('#help').onclick = () => show('下载帮助', $('#instructions').content.cloneNode(true));
$('#close').onclick = () => modal.close();
modal.onclick = event => {
  if (event.target !== modal) return;
  const r = modal.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) modal.close();
};
document.addEventListener('keydown', event => {
  if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !modal.open && event.target !== query) {
    event.preventDefault();
    query.focus();
  }
});
document.querySelectorAll('[data-view]').forEach(button => {
  button.onclick = () => {
    setView(button.dataset.view);
    try { localStorage.setItem('lear.products.view', button.dataset.view); } catch {}
  };
});
try { setView(localStorage.getItem('lear.products.view')); } catch {}
render();
